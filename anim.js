/* Adota, navegável em HTML. Camada de movimento.
 *
 * O renderizador entrega a tela achatada: todo nó é irmão de todo nó, com
 * coordenadas absolutas. Então não dá para escalar um botão e levar o rótulo
 * junto. A primitiva daqui resolve isso: pega todos os nós dentro de um
 * retângulo e anima cada um com a mesma origem de transformação, o centro do
 * grupo. O efeito é idêntico ao de escalar um elemento só.
 *
 * Tempos, da pesquisa que está em NOTAS.md:
 *   toque e micro resposta   140 a 300 ms
 *   confirmação de ação      300 a 500 ms
 *   comemoração              2 a 3 s
 *   conquista rara           3 a 4 s
 * Deu Match fecha em 2 s. Super Match em 3,2 s, porque o peso do evento é
 * outro: ele consome uma cota semanal e muda a posição na fila de uma ONG.
 */

(function (global) {
  'use strict';

  var PARADO = global.matchMedia &&
    global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var MOLA = 'cubic-bezier(0.34, 1.56, 0.64, 1)';   // passa do ponto e volta
  var SAIDA = 'cubic-bezier(0.32, 0.72, 0, 1)';
  var SUAVE = 'cubic-bezier(0.4, 0, 0.2, 1)';

  // --- leitura de nós ----------------------------------------------------
  function cx(el) { return parseFloat(el.style.left) || 0; }
  function cy(el) { return parseFloat(el.style.top) || 0; }
  function cw(el) { return parseFloat(el.style.width) || 0; }
  function ch(el) { return parseFloat(el.style.height) || 0; }

  function pintaveis(tela) {
    var out = [];
    for (var i = 0; i < tela.children.length; i++) {
      var el = tela.children[i];
      if (el.classList.contains('alvo')) continue;
      if (el.classList.contains('festa')) continue;
      if (el.classList.contains('cintilas')) continue;
      if (el.classList.contains('clarao')) continue;
      if (el.classList.contains('onda')) continue;
      out.push(el);
    }
    return out;
  }

  function dentro(el, r) {
    var x = cx(el), y = cy(el), w = cw(el), h = ch(el);
    return x >= r.x - 1 && y >= r.y - 1 && x + w <= r.x + r.w + 1 && y + h <= r.y + r.h + 1;
  }

  function grupo(tela, r) {
    return pintaveis(tela).filter(function (el) { return dentro(el, r); });
  }

  function caixaDe(el) { return { x: cx(el), y: cy(el), w: cw(el), h: ch(el) }; }

  function porNome(tela, nome) {
    return Array.prototype.slice.call(tela.querySelectorAll('[data-n="' + nome + '"]'));
  }

  function porCaixa(tela, x, y, tol) {
    tol = tol || 2;
    return pintaveis(tela).filter(function (el) {
      return Math.abs(cx(el) - x) <= tol && Math.abs(cy(el) - y) <= tol;
    })[0] || null;
  }

  // Devolve o maior texto que começa com o trecho. O tamanho decide porque
  // o mesmo começo aparece duas vezes na tela 13: no rótulo do cabeçalho e
  // no título gigante. Sem isso a animação ia parar no rótulo errado.
  function porTexto(tela, trecho) {
    var t = tela.querySelectorAll('.tx');
    var achado = null, area = -1;
    for (var i = 0; i < t.length; i++) {
      if ((t[i].textContent || '').indexOf(trecho) !== 0) continue;
      var a = cw(t[i]) * ch(t[i]);
      if (a > area) { area = a; achado = t[i]; }
    }
    return achado;
  }

  // --- animar um grupo em torno de um centro comum -----------------------
  function animarGrupo(els, r, quadros, opcoes) {
    var ox = r.x + r.w / 2, oy = r.y + r.h / 2;
    var anims = [];
    els.forEach(function (el) {
      el.style.transformOrigin = (ox - cx(el)) + 'px ' + (oy - cy(el)) + 'px';
      anims.push(el.animate(quadros, opcoes));
    });
    return anims;
  }

  function animar(el, quadros, opcoes) {
    if (!el) return null;
    return el.animate(quadros, opcoes);
  }

  // --- camadas de efeito -------------------------------------------------
  function clarao(tela, cor, pico, ms) {
    var d = document.createElement('div');
    d.className = 'clarao';
    d.style.background = cor;
    tela.appendChild(d);
    var a = d.animate(
      [{ opacity: 0 }, { opacity: pico, offset: 0.12 }, { opacity: 0 }],
      { duration: ms, easing: SUAVE }
    );
    a.addEventListener('finish', function () { d.remove(); });
  }

  function onda(tela, x, y, raio, cor, ms, espessura) {
    var d = document.createElement('div');
    d.className = 'onda';
    d.style.left = (x - raio) + 'px';
    d.style.top = (y - raio) + 'px';
    d.style.width = d.style.height = (raio * 2) + 'px';
    d.style.borderColor = cor;
    d.style.borderWidth = (espessura || 2) + 'px';
    tela.appendChild(d);
    var a = d.animate(
      [{ transform: 'scale(0.18)', opacity: 0.95 },
       { transform: 'scale(1)', opacity: 0 }],
      { duration: ms, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
    a.addEventListener('finish', function () { d.remove(); });
  }

  // --- confete em canvas -------------------------------------------------
  function festa(tela, op) {
    var alt = parseFloat(tela.style.height) || 844;
    var cv = document.createElement('canvas');
    cv.className = 'festa';
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    cv.width = 390 * dpr;
    cv.height = alt * dpr;
    // Sem a medida em CSS o canvas aparece com o tamanho do buffer, ou seja,
    // o dobro em tela retina, e o confete cai fora do aparelho.
    cv.style.width = '390px';
    cv.style.height = alt + 'px';
    tela.appendChild(cv);
    var g = cv.getContext('2d');
    g.scale(dpr, dpr);

    var pecas = [];
    var n = op.n || 50;
    for (var i = 0; i < n; i++) {
      var ang, vel;
      if (op.modo === 'chuva') {
        pecas.push({
          x: Math.random() * 390,
          y: -20 - Math.random() * 260,
          vx: (Math.random() - 0.5) * 1.1,
          vy: 1.6 + Math.random() * 2.6,
          g: 0.035 + Math.random() * 0.03,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.26,
          l: 4 + Math.random() * 6,
          c: op.cores[(Math.random() * op.cores.length) | 0],
          fita: Math.random() < 0.45,
          vida: 1
        });
      } else {
        // Estouro: sai do ponto, com viés para cima, e a gravidade puxa.
        ang = -Math.PI / 2 + (Math.random() - 0.5) * (op.abertura || 2.5);
        vel = (op.forca || 7) * (0.45 + Math.random() * 0.75);
        pecas.push({
          x: op.x, y: op.y,
          vx: Math.cos(ang) * vel,
          vy: Math.sin(ang) * vel,
          g: 0.17 + Math.random() * 0.1,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.42,
          l: 4 + Math.random() * 6,
          c: op.cores[(Math.random() * op.cores.length) | 0],
          fita: Math.random() < 0.5,
          vida: 1
        });
      }
    }

    var inicio = performance.now();
    var dur = op.dur || 1600;
    (function passo(agora) {
      var t = agora - inicio;
      if (t > dur || !cv.isConnected) { cv.remove(); return; }
      var sumindo = Math.max(0, Math.min(1, (dur - t) / 420));
      g.clearRect(0, 0, 390, alt);
      for (var i = 0; i < pecas.length; i++) {
        var p = pecas[i];
        p.vy += p.g;
        p.vx *= 0.995;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        if (p.y > alt + 30) continue;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.globalAlpha = sumindo;
        g.fillStyle = p.c;
        if (p.fita) {
          // Fita: a largura oscila com a rotação, como papel virando.
          g.fillRect(-p.l / 2, -p.l / 5, p.l, Math.max(1, p.l / 2.4 * Math.abs(Math.cos(p.rot))));
        } else {
          g.beginPath();
          g.arc(0, 0, p.l / 2.6, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      requestAnimationFrame(passo);
    })(inicio);
  }

  // --- faíscas -----------------------------------------------------------
  var ESTRELA = 'M12 2 C12.6 8 16 11.4 22 12 C16 12.6 12.6 16 12 22 ' +
                'C11.4 16 8 12.6 2 12 C8 11.4 11.4 8 12 2 Z';

  function faiscas(tela, op) {
    var capa = document.createElement('div');
    capa.className = 'cintilas';
    tela.appendChild(capa);
    for (var i = 0; i < op.n; i++) {
      var a = Math.random() * Math.PI * 2;
      var raio = op.raioMin + Math.random() * (op.raioMax - op.raioMin);
      var tam = op.tamMin + Math.random() * (op.tamMax - op.tamMin);
      var d = document.createElement('div');
      d.className = 'cintila';
      d.style.left = (op.x + Math.cos(a) * raio - tam / 2) + 'px';
      d.style.top = (op.y + Math.sin(a) * raio * (op.achata || 1) - tam / 2) + 'px';
      d.style.width = d.style.height = tam + 'px';
      var cor = op.cores[(Math.random() * op.cores.length) | 0];
      d.innerHTML = '<svg viewBox="0 0 24 24" width="' + tam + '" height="' + tam + '">' +
        '<path d="' + ESTRELA + '" fill="' + cor + '"/></svg>';
      d.style.animationDelay = (Math.random() * op.espalharAtraso) + 'ms';
      d.style.animationDuration = (op.duracao + Math.random() * 900) + 'ms';
      capa.appendChild(d);
    }
    if (op.some) {
      setTimeout(function () {
        capa.style.transition = 'opacity 600ms linear';
        capa.style.opacity = '0';
        setTimeout(function () { capa.remove(); }, 650);
      }, op.some);
    }
    return capa;
  }

  // --- toque -------------------------------------------------------------
  function prepararToque(alvo, disparar) {
    var tela = alvo.parentNode;
    var r = { x: parseFloat(alvo.style.left), y: parseFloat(alvo.style.top),
              w: parseFloat(alvo.style.width), h: parseFloat(alvo.style.height) };
    var pego = null;

    function baixo(e) {
      if (PARADO) return;
      pego = grupo(tela, r);
      animarGrupo(pego, r, [{ transform: 'scale(1)' }, { transform: 'scale(0.967)' }],
        { duration: 140, easing: SAIDA, fill: 'forwards' });
      // Marca d'água do toque, no ponto onde o dedo encostou.
      var cai = alvo.getBoundingClientRect();
      // Sob escala, a distância na tela não é a distância dentro do elemento.
      var escEco = alvo.offsetWidth ? cai.width / alvo.offsetWidth : 1;
      var px = (e.clientX - cai.left) / escEco, py = (e.clientY - cai.top) / escEco;
      var o = document.createElement('span');
      o.className = 'eco';
      o.style.left = px + 'px';
      o.style.top = py + 'px';
      alvo.appendChild(o);
      o.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: 0.4 },
                 { transform: 'translate(-50%,-50%) scale(1)', opacity: 0 }],
        { duration: 520, easing: SUAVE }).addEventListener('finish', function () { o.remove(); });
    }

    function solta() {
      if (!pego) return;
      animarGrupo(pego, r, [{ transform: 'scale(0.967)' }, { transform: 'scale(1)' }],
        { duration: 240, easing: MOLA, fill: 'forwards' });
      pego = null;
    }

    alvo.addEventListener('pointerdown', baixo);
    alvo.addEventListener('pointerup', solta);
    alvo.addEventListener('pointercancel', solta);
    alvo.addEventListener('pointerleave', solta);
    alvo.addEventListener('click', function () {
      setTimeout(disparar, PARADO ? 0 : 90);
    });
  }

  // --- arraste da CTA ----------------------------------------------------
  // O Rafael pediu que toda ação com seta fosse arrastar da esquerda para a
  // direita, como o desbloqueio antigo do iPhone. O medalhão é a alça.
  function prepararArraste(alvo, medalhao, lig, disparar) {
    var tela = alvo.parentNode;
    var r = { x: lig.x, y: lig.y, w: lig.w, h: lig.h };
    var mx = cx(medalhao), mw = cw(medalhao);
    var folga = mx - r.x;
    var curso = r.w - mw - folga * 2;
    if (curso < 30) { prepararToque(alvo, disparar); return; }

    // O que anda junto com o medalhão: ele e o que estiver desenhado em cima.
    var alca = grupo(tela, caixaDe(medalhao));
    // O que esmaece enquanto o dedo anda: rótulo e setas de direção.
    var some = grupo(tela, r).filter(function (el) {
      return alca.indexOf(el) < 0 && el !== porCaixa(tela, r.x, r.y, 1);
    });

    var trilho = document.createElement('div');
    trilho.className = 'trilho-arraste';
    var enchimento = document.createElement('i');
    trilho.appendChild(enchimento);
    // O raio do botão de baixo, para o rastro não sair quadrado nas pontas.
    var fundoCta = porCaixa(tela, r.x, r.y, 1);
    if (fundoCta) {
      var raio = getComputedStyle(fundoCta).borderRadius;
      if (raio && raio !== '0px') trilho.style.setProperty('--raio-cta', raio);
    }
    alvo.appendChild(trilho);

    var arrastando = false, base = 0, prog = 0, disparado = false;

    function por(p) {
      prog = Math.max(0, Math.min(1, p));
      var d = prog * curso;
      alca.forEach(function (el) { el.style.transform = 'translateX(' + d + 'px)'; });
      some.forEach(function (el) { el.style.opacity = String(1 - prog * 0.85); });
      enchimento.style.width = (prog * 100) + '%';
      alvo.classList.toggle('pronto', prog > 0.72);
    }

    function limpar() {
      alca.forEach(function (el) { el.style.transform = ''; });
      some.forEach(function (el) { el.style.opacity = ''; });
    }

    // Volta com mola, do ponto onde estiver até o começo do curso.
    function recuar() {
      var dev = prog, s0 = performance.now();
      (function volta(a) {
        var k = Math.min(1, (a - s0) / 320);
        var e = 1 - Math.pow(2, -9 * k) * Math.cos(k * 13);
        por(dev * (1 - e));
        if (k < 1) requestAnimationFrame(volta); else { por(0); limpar(); }
      })(s0);
    }

    function solta() {
      if (!arrastando) return;
      arrastando = false;
      alvo.classList.remove('arrastando');
      if (prog > 0.72 && !disparado) {
        disparado = true;
        // Fecha o curso sozinho e só então navega.
        var de = prog;
        var t0 = performance.now();
        (function fecha(a) {
          var k = Math.min(1, (a - t0) / 180);
          por(de + (1 - de) * (1 - Math.pow(1 - k, 3)));
          if (k < 1) { requestAnimationFrame(fecha); return; }
          var c = caixaDe(medalhao);
          onda(tela, c.x + curso + c.w / 2, c.y + c.h / 2, 64, 'rgba(255,255,255,0.75)', 420, 2);
          animarGrupo(alca, { x: c.x + curso, y: c.y, w: c.w, h: c.h },
            [{ transform: 'translateX(' + curso + 'px) scale(1)' },
             { transform: 'translateX(' + curso + 'px) scale(1.16)', offset: 0.4 },
             { transform: 'translateX(' + curso + 'px) scale(1)' }],
            { duration: 280, easing: MOLA });
          // Quando a tela recusa (campo faltando, por exemplo), a CTA não
          // pode ficar travada no fim do curso: ela volta e aceita de novo.
          setTimeout(function () {
            if (disparar() === false) { disparado = false; recuar(); }
          }, 180);
        })(t0);
        return;
      }
      recuar();
    }

    alvo.addEventListener('pointerdown', function (e) {
      if (disparado) return;
      arrastando = true;
      base = e.clientX;
      alvo.setPointerCapture(e.pointerId);
      alvo.classList.add('arrastando');
      e.preventDefault();
    });
    alvo.addEventListener('pointermove', function (e) {
      if (!arrastando) return;
      var esc = alvo.getBoundingClientRect().width / r.w;
      por((e.clientX - base) / (curso * esc));
    });
    alvo.addEventListener('pointerup', solta);
    alvo.addEventListener('pointercancel', solta);

    // Quem só clica também passa: o clique seco vale como arraste completo.
    alvo.addEventListener('click', function () {
      if (disparado || prog > 0.02) return;
      disparado = true;
      var de0 = performance.now();
      (function anda(a) {
        var k = Math.min(1, (a - de0) / 340);
        por(1 - Math.pow(1 - k, 3));
        if (k < 1) requestAnimationFrame(anda);
        else {
          var c = caixaDe(medalhao);
          onda(tela, c.x + curso + c.w / 2, c.y + c.h / 2, 64, 'rgba(255,255,255,0.75)', 420, 2);
          setTimeout(disparar, 140);
        }
      })(de0);
    });

    // Dica em repouso: o medalhão cutuca para a direita de vez em quando.
    if (!PARADO) {
      var dica = setInterval(function () {
        if (!alvo.isConnected) { clearInterval(dica); return; }
        if (arrastando || disparado || prog > 0) return;
        animarGrupo(alca, caixaDe(medalhao),
          [{ transform: 'translateX(0)' }, { transform: 'translateX(7px)', offset: 0.45 },
           { transform: 'translateX(0)' }],
          { duration: 820, easing: SUAVE });
        trilho.animate([{ opacity: 0 }, { opacity: 0.16, offset: 0.4 }, { opacity: 0 }],
          { duration: 820, easing: SUAVE });
      }, 2800);
    }
  }

  // --- entrada de tela ---------------------------------------------------
  // Sobe os blocos grandes em sequência curta. Só os de primeiro nível, para
  // não animar cada rótulo separado do cartão que o contém.
  // Nós de ambiente: eles têm vida própria em respirar() e não sobem com os
  // cartões. Pôr os dois movimentos no mesmo nó faz a aurora dar um pulo.
  var AMBIENTE = /^(brilho|feixe|órbita|aurora|luz|véu|conteúdo|corpo|foto de capa)$/i;

  function subirConteudo(tela, atraso) {
    var blocos = pintaveis(tela).filter(function (el) {
      if (AMBIENTE.test(el.getAttribute('data-n') || '')) return false;
      // Quem já ganhou um tempo próprio na comemoração não entra na subida:
      // a segunda animação, com preenchimento para trás, apagaria o nó até
      // a hora dela. Foi o que escondia o SUPER MATCH! até 1,8 s.
      if (el.getAnimations && el.getAnimations().length) return false;
      return cw(el) >= 150 && ch(el) >= 44 && cy(el) > 100 && cy(el) < 900 &&
             !el.classList.contains('grad');
    });
    // Agrupa por faixa vertical: cada cartão vira uma onda só.
    var faixas = [];
    blocos.forEach(function (el) {
      var f = faixas.find(function (q) { return Math.abs(q.y - cy(el)) < 36; });
      if (f) { f.els.push(el); if (cy(el) < f.y) f.y = cy(el); }
      else faixas.push({ y: cy(el), els: [el] });
    });
    faixas.sort(function (a, b) { return a.y - b.y; });

    // Tudo o que mora dentro de um bloco sobe junto com ele. Sem isso um filho
    // pequeno demais para entrar na lista (o anel de score do perfil, por
    // exemplo) fica parado enquanto o cartão sobe 14 px, e durante a entrada
    // ele aparece para fora do cartão, como uma forma solta no desenho.
    var animados = blocos.slice();
    var todos = pintaveis(tela);
    faixas.slice(0, 6).forEach(function (f) {
      f.extras = [];
      for (var k = 0; k < todos.length; k++) {
        var el = todos[k];
        if (animados.indexOf(el) >= 0) continue;
        if (el.getAnimations && el.getAnimations().length) continue;
        if (AMBIENTE.test(el.getAttribute('data-n') || '')) continue;
        for (var j = 0; j < f.els.length; j++) {
          if (dentro(el, caixaDe(f.els[j]))) { f.extras.push(el); animados.push(el); break; }
        }
      }
    });

    faixas.slice(0, 6).forEach(function (f, i) {
      f.els.concat(f.extras).forEach(function (el) {
        el.animate(
          [{ transform: 'translateY(14px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 360, delay: atraso + i * 50, easing: SAIDA, fill: 'backwards' }
        );
      });
    });
  }

  function respirar(tela) {
    // As auroras desfocadas ganham vida própria, bem devagar.
    porNome(tela, 'brilho').forEach(function (el, i) {
      el.animate(
        [{ transform: 'scale(1) translate(0,0)', opacity: 1 },
         { transform: 'scale(1.1) translate(' + (i % 2 ? -10 : 12) + 'px,' + (i % 2 ? 14 : -12) + 'px)', opacity: 0.82 },
         { transform: 'scale(1) translate(0,0)', opacity: 1 }],
        { duration: 7200 + i * 1400, iterations: Infinity, easing: SUAVE }
      );
    });
  }

  // Balões que sobem, balançam e estouram em cacos. É o recurso de festa que
  // os jogos usam quando a recompensa é rara: diferente de confete, ele tem
  // tempo próprio, sobe devagar e termina com um estalo. Exclusivo do Super
  // Match, para a diferença com o Deu Match ser de natureza e não de volume.
  // Látex é translúcido: o balão deixa passar o que está atrás dele. Daí a
  // cor entrar como rgba, e não como hex chapado.
  function rgbaDe(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function baloes(tela, op) {
    if (PARADO) return;
    op = op || {};
    var n = op.n || 9;
    var cores = op.cores || ['#c9a7ff', '#ff6fa6', '#ffc061', '#d2f556', '#5fe3c0'];
    var camada = document.createElement('div');
    camada.className = 'baloes';
    tela.appendChild(camada);

    // Um balão de verdade não solta oito pedaços iguais: solta muitos cacos de
    // tamanhos diferentes, alguns girando como fita. Quanto maior o balão,
    // mais caco ele joga, para o estouro ter peso proporcional.
    function cacos(b, cor, larg) {
      var r = b.getBoundingClientRect(), rc = camada.getBoundingClientRect();
      var escCaco = camada.offsetWidth ? rc.width / camada.offsetWidth : 1;
      var cx0 = (r.left - rc.left) / escCaco + r.width / escCaco / 2;
      var cy0 = (r.top - rc.top) / escCaco + r.height / escCaco / 2;
      var total = Math.round(16 + larg * 0.5);
      for (var k = 0; k < total; k++) {
        var fita = k % 3 === 0;
        var lc = fita ? 4 + Math.random() * 2.5 : 5 + Math.random() * 5;
        var ac = fita ? 11 + Math.random() * 7 : lc;
        var c = document.createElement('i');
        c.className = 'caco';
        c.style.background = k % 7 === 0 ? 'rgba(255,255,255,0.92)' : cor;
        c.style.width = lc + 'px';
        c.style.height = ac + 'px';
        c.style.borderRadius = fita ? '1px' : (k % 2 ? '50%' : '2px');
        c.style.left = (cx0 - lc / 2) + 'px';
        c.style.top = (cy0 - ac / 2) + 'px';
        camada.appendChild(c);
        // Espalha em leque e deixa a gravidade puxar: sobe um pouco, cai depois
        var ang = (Math.PI * 2 * k) / total + Math.random() * 0.6;
        var dist = 34 + Math.random() * 78;
        var dx = Math.cos(ang) * dist;
        var dy = Math.sin(ang) * dist;
        (function (el, dx, dy) {
          // O caco sai para o lado e cai. O empurrão para cima aqui era de
          // 14 px e fazia o estouro inteiro parecer que ainda estava subindo.
          var a = el.animate(
            [{ transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
             { transform: 'translate(' + (dx * 0.62) + 'px,' + (dy * 0.62 - 4) +
               'px) scale(0.92) rotate(' + (Math.random() * 180 - 90) + 'deg)',
               opacity: 1, offset: 0.42 },
             { transform: 'translate(' + dx + 'px,' + (dy + 68 + Math.random() * 50) +
               'px) scale(0.26) rotate(' + (Math.random() * 640 - 320) + 'deg)', opacity: 0 }],
            { duration: 620 + Math.random() * 420, easing: 'cubic-bezier(0.17,0.76,0.3,1)' });
          a.onfinish = function () { if (el.parentNode) el.parentNode.removeChild(el); };
        })(c, dx, dy);
      }
      // O estouro em si: o corpo incha num quadro e some. Sem esse inchaço o
      // balão apenas desaparece e o olho lê como falha de desenho.
      // Só opacidade e `scale` aqui: `transform` continua sob a animação de
      // subida, que tem fill both. Repetir transform neste quadro jogaria o
      // balão de volta para o pé da tela no instante do estouro.
      // Arrebentar é quase instantâneo: o corpo abre e some em um quadro e
      // meio. Esticar esse tempo faz o balão parecer que desinflou.
      var p = b.animate(
        [{ opacity: 1, offset: 0 }, { opacity: 0.7, offset: 0.4 }, { opacity: 0, offset: 1 }],
        { duration: 95, easing: 'ease-out', fill: 'forwards' });
      b.animate([{ scale: '1' }, { scale: '1.45' }],
        { duration: 95, easing: 'ease-out', fill: 'forwards' });
      p.onfinish = function () { if (b.parentNode) b.parentNode.removeChild(b); };
    }

    for (var i = 0; i < n; i++) {
      (function (i) {
        var cor = cores[i % cores.length];
        var larg = 24 + Math.random() * 18;
        var b = document.createElement('div');
        b.className = 'balao';
        b.style.left = (14 + Math.random() * (390 - 28 - larg)) + 'px';
        b.style.width = larg + 'px';
        b.style.height = (larg * 1.14) + 'px';
        b.style.setProperty('--cor', rgbaDe(cor, 0.52 + Math.random() * 0.12));
        b.style.setProperty('--brilho', cor);
        camada.appendChild(b);
        // Cada balão tem o tempo dele, então eles arrebentam espalhados no
        // relógio mesmo chegando na mesma faixa de altura: balão grande sobe
        // mais devagar que balão pequeno, e é essa diferença que dá vida.
        // A faixa de estouro é estreita de propósito: todos arrebentam na
        // mesma região do alto da tela, com 110 px de variação, não cada um
        // numa altura qualquer.
        var alto = (op.ate || 520) + Math.random() * 110;
        var lado = (Math.random() < 0.5 ? -1 : 1) * (16 + Math.random() * 20);
        var dur = 2300 + (larg - 24) * 30 + Math.random() * 500;
        // Balão de hélio sobe em velocidade quase constante e arrebenta no
        // instante em que encosta no teto: ele não para, não flutua parado e
        // não respira antes. Por isso o easing é linear do segundo quadro em
        // diante, e o último quadro ainda está em movimento. O leve estica no
        // fim é o látex cedendo, não uma pausa.
        var a = b.animate(
          [{ transform: 'translate(0,0) scale(0.55)', opacity: 0,
             easing: 'cubic-bezier(0.16,0.9,0.3,1)' },
           { transform: 'translate(' + (lado * 0.6) + 'px,' + (-alto * 0.22) + 'px) scale(1)',
             opacity: 1, offset: 0.14, easing: 'linear' },
           { transform: 'translate(' + (-lado) + 'px,' + (-alto * 0.56) + 'px) scale(1)',
             opacity: 1, offset: 0.5, easing: 'linear' },
           { transform: 'translate(' + (lado * 0.4) + 'px,' + (-alto * 0.88) + 'px) scale(1)',
             opacity: 1, offset: 0.86, easing: 'linear' },
           { transform: 'translate(0,' + (-alto) + 'px) scale(1.06,0.98)', opacity: 1 }],
          { duration: dur,
            delay: (op.atraso || 0) + i * (op.passo || 115),
            easing: 'linear', fill: 'both' });
        a.onfinish = function () { if (b.isConnected) cacos(b, cor, larg); };
      })(i);
    }
    setTimeout(function () {
      if (camada.parentNode) camada.parentNode.removeChild(camada);
    }, (op.atraso || 0) + n * (op.passo || 115) + 7200);
  }

  // Números que contam até o valor, como placar de jogo. Só vale para número
  // puro: qualquer outra coisa fica como está, para não embaralhar texto.
  function contar(el, ms, atraso) {
    if (PARADO || !el) return;
    var bruto = el.textContent;
    var m = bruto.match(/^(\D*)(\d+)(.*)$/);
    if (!m) return;
    var antes = m[1], alvo = parseInt(m[2], 10), depois = m[3];
    if (!(alvo > 0)) return;
    el.textContent = antes + '0' + depois;
    var t0 = null;
    setTimeout(function () {
      if (!el.isConnected) { el.textContent = bruto; return; }
      function passo(t) {
        if (t0 === null) t0 = t;
        var p = Math.min(1, (t - t0) / ms);
        var suave = 1 - Math.pow(1 - p, 3);
        el.textContent = antes + Math.round(alvo * suave) + depois;
        if (p < 1 && el.isConnected) requestAnimationFrame(passo);
        else el.textContent = bruto;
      }
      requestAnimationFrame(passo);
    }, atraso || 0);
  }

  // Golpe de câmera: a tela inteira recua um instante no momento do impacto.
  // É o recurso que os jogos usam para marcar a recompensa grande, e aqui é
  // exclusivo do Super Match, justamente para ele não parecer o Match com
  // mais confete. 1,2% é o bastante para sentir e pouco para cortar borda.
  function soco(tela, atraso) {
    if (PARADO) return;
    setTimeout(function () {
      if (!tela.isConnected) return;
      tela.style.transformOrigin = '50% 38%';
      tela.animate(
        [{ transform: 'scale(1)' },
         { transform: 'scale(1.012)', offset: 0.28 },
         { transform: 'scale(0.997)', offset: 0.62 },
         { transform: 'scale(1)' }],
        { duration: 520, easing: 'cubic-bezier(0.22,1,0.3,1)' });
    }, atraso);
  }

  // --- Deu Match, 2 s ----------------------------------------------------
  function deuMatch(tela) {
    var esq = porCaixa(tela, 88, 84), dir = porCaixa(tela, 178, 84);
    var cEsq = esq && caixaDe(esq), cDir = dir && caixaDe(dir);
    var gEsq = cEsq ? grupo(tela, { x: 84, y: 80, w: 132, h: 140 }) : [];
    var gDir = cDir ? grupo(tela, { x: 174, y: 80, w: 132, h: 140 }) : [];
    var emb = porNome(tela, 'emblema')[0];
    var gEmb = emb ? grupo(tela, caixaDe(emb)) : [];
    var orbitas = porNome(tela, 'órbita');
    var selo = porCaixa(tela, 105, 242);
    var gSelo = selo ? grupo(tela, caixaDe(selo)) : [];
    var titulo = porTexto(tela, 'Deu Match');
    var sub = porTexto(tela, 'Você e a Manguito');

    clarao(tela, 'radial-gradient(circle at 50% 22%, rgba(210,245,86,0.5), transparent 62%)', 0.9, 620);

    // 1. os dois retratos chegam das laterais
    if (gEsq.length) {
      animarGrupo(gEsq, { x: 84, y: 80, w: 132, h: 140 },
        [{ transform: 'translateX(-64px) scale(0.8)', opacity: 0 },
         { transform: 'none', opacity: 1 }],
        { duration: 540, easing: MOLA, fill: 'backwards' });
    }
    if (gDir.length) {
      animarGrupo(gDir, { x: 174, y: 80, w: 132, h: 140 },
        [{ transform: 'translateX(64px) scale(0.8)', opacity: 0 },
         { transform: 'none', opacity: 1 }],
        { duration: 540, delay: 60, easing: MOLA, fill: 'backwards' });
    }

    // 2. as órbitas abrem
    orbitas.forEach(function (el, i) {
      var c = caixaDe(el);
      el.style.transformOrigin = (c.w / 2) + 'px ' + (c.h / 2) + 'px';
      el.animate([{ transform: 'scale(0.55)', opacity: 0 },
                  { transform: 'scale(1)', opacity: 1 }],
        { duration: 780, delay: 260 + i * 90, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' });
    });

    // 3. o emblema carimba no meio
    if (gEmb.length) {
      var ce = caixaDe(emb);
      animarGrupo(gEmb, ce,
        [{ transform: 'scale(0)', opacity: 0 },
         { transform: 'scale(1.22)', opacity: 1, offset: 0.62 },
         { transform: 'scale(1)', opacity: 1 }],
        { duration: 560, delay: 420, easing: MOLA, fill: 'backwards' });
      setTimeout(function () {
        if (!tela.isConnected) return;
        onda(tela, ce.x + ce.w / 2, ce.y + ce.h / 2, 120, 'rgba(210,245,86,0.8)', 760, 2);
      }, 470);
    }

    // 4. confete, ancorado no emblema. Entra depois da onda de choque, não
    //    junto: com os dois no mesmo instante o estouro some atrás do anel.
    setTimeout(function () {
      if (!tela.isConnected) return;
      var c = emb ? caixaDe(emb) : { x: 167, y: 118, w: 56, h: 56 };
      festa(tela, {
        modo: 'estouro', x: c.x + c.w / 2, y: c.y + c.h / 2,
        n: 54, forca: 7.6, abertura: 2.7, dur: 1700,
        cores: ['#d2f556', '#5fe3c0', '#ff9cc8', '#ffc061', '#fff7fa']
      });
    }, 700);

    // 5. selo de estado e título
    if (gSelo.length) {
      animarGrupo(gSelo, caixaDe(selo),
        [{ transform: 'scale(0.86)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 420, delay: 620, easing: MOLA, fill: 'backwards' });
    }
    animar(titulo, [{ transform: 'translateY(16px) scale(0.92)', opacity: 0 },
                    { transform: 'none', opacity: 1 }],
      { duration: 620, delay: 560, easing: MOLA, fill: 'backwards' });
    animar(sub, [{ opacity: 0 }, { opacity: 1 }],
      { duration: 460, delay: 760, easing: SUAVE, fill: 'backwards' });

    // 6. o resto da tela sobe
    subirConteudo(tela, 880);

    // 7. faíscas curtas em volta dos retratos, por último, quando o confete
    //    já está caindo e não disputa mais o olho.
    setTimeout(function () {
      if (!tela.isConnected) return;
      faiscas(tela, {
        x: 195, y: 146, raioMin: 58, raioMax: 132, achata: 0.82,
        n: 14, tamMin: 7, tamMax: 15, duracao: 1500, espalharAtraso: 700, some: 1500,
        cores: ['#d2f556', '#5fe3c0', '#fff7fa']
      });
    }, 1150);

    respirar(tela);
  }

  // --- Super Match, 3,2 s ------------------------------------------------
  // Mais longo e mais alto de propósito. O super match gasta uma das três
  // cotas da semana e muda a posição numa fila real, então a tela precisa
  // pesar mais do que o Deu Match, e não só repetir o mesmo efeito.
  function superMatch(tela) {
    var feixe = porNome(tela, 'feixe')[0];
    var aneis = [porCaixa(tela, 70, 89), porCaixa(tela, 40, 59), porCaixa(tela, 5, 24)]
      .filter(Boolean);
    var crista = porNome(tela, 'crista')[0];
    var gCrista = crista ? grupo(tela, caixaDe(crista)) : [];
    var gEsq = grupo(tela, { x: 84, y: 139, w: 132, h: 140 });
    var gDir = grupo(tela, { x: 174, y: 139, w: 132, h: 140 });
    var emb = porNome(tela, 'emblema')[0];
    var gEmb = emb ? grupo(tela, caixaDe(emb)) : [];
    var titulo = porTexto(tela, 'SUPER');
    var sub = porTexto(tela, 'Você pulou para o topo');
    var salto = porNome(tela, 'salto na fila')[0];
    var pilulaSalto = porNome(tela, 'pílula · 7º PARA 1º')[0];

    clarao(tela, 'radial-gradient(circle at 50% 24%, rgba(201,167,255,0.6), transparent 64%)', 1, 900);

    // 1. o feixe desce pela tela
    if (feixe) {
      feixe.animate([{ transform: 'translateY(-420px)', opacity: 0 },
                     { transform: 'translateY(0)', opacity: 1, offset: 0.55 },
                     { transform: 'translateY(0)', opacity: 1 }],
        { duration: 900, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' });
      feixe.animate([{ opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }],
        { duration: 4800, delay: 900, iterations: Infinity, easing: SUAVE });
    }

    // 2. três anéis concêntricos abrem de dentro para fora
    aneis.forEach(function (el, i) {
      var c = caixaDe(el);
      el.style.transformOrigin = (c.w / 2) + 'px ' + (c.h / 2) + 'px';
      el.animate([{ transform: 'scale(0.3)', opacity: 0 },
                  { transform: 'scale(1.06)', opacity: 1, offset: 0.72 },
                  { transform: 'scale(1)', opacity: 1 }],
        { duration: 1000, delay: 120 + i * 130, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'backwards' });
      // Depois ficam pulsando de leve, cada um no seu tempo.
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.035)' }, { transform: 'scale(1)' }],
        { duration: 3600 + i * 700, delay: 1200, iterations: Infinity, easing: SUAVE });
    });

    // 3. a crista entra e ganha um brilho que varre
    if (gCrista.length) {
      animarGrupo(gCrista, caixaDe(crista),
        [{ transform: 'translateY(-14px) scale(0.9)', opacity: 0 }, { transform: 'none', opacity: 1 }],
        { duration: 520, delay: 180, easing: MOLA, fill: 'backwards' });
      setTimeout(function () {
        if (!tela.isConnected || !crista) return;
        var c = caixaDe(crista);
        var v = document.createElement('div');
        v.className = 'varredura';
        v.style.left = c.x + 'px'; v.style.top = c.y + 'px';
        v.style.width = c.w + 'px'; v.style.height = c.h + 'px';
        v.style.borderRadius = '999px';
        tela.appendChild(v);
        v.animate([{ backgroundPosition: '-160px 0' }, { backgroundPosition: '300px 0' }],
          { duration: 1500, iterations: Infinity, easing: 'linear' });
      }, 900);
    }

    // 4. os retratos se chocam, vindo de muito longe
    animarGrupo(gEsq, { x: 84, y: 139, w: 132, h: 140 },
      [{ transform: 'translateX(-150px) scale(0.62) rotate(-10deg)', opacity: 0 },
       { transform: 'translateX(8px) scale(1.05) rotate(2deg)', opacity: 1, offset: 0.68 },
       { transform: 'none', opacity: 1 }],
      { duration: 760, delay: 200, easing: 'cubic-bezier(0.22,1.2,0.36,1)', fill: 'backwards' });
    animarGrupo(gDir, { x: 174, y: 139, w: 132, h: 140 },
      [{ transform: 'translateX(150px) scale(0.62) rotate(10deg)', opacity: 0 },
       { transform: 'translateX(-8px) scale(1.05) rotate(-2deg)', opacity: 1, offset: 0.68 },
       { transform: 'none', opacity: 1 }],
      { duration: 760, delay: 200, easing: 'cubic-bezier(0.22,1.2,0.36,1)', fill: 'backwards' });

    // 5. o emblema carimba e solta duas ondas de choque
    if (gEmb.length) {
      var ce = caixaDe(emb);
      animarGrupo(gEmb, ce,
        [{ transform: 'scale(0) rotate(-40deg)', opacity: 0 },
         { transform: 'scale(1.3) rotate(6deg)', opacity: 1, offset: 0.6 },
         { transform: 'scale(1) rotate(0)', opacity: 1 }],
        { duration: 680, delay: 520, easing: MOLA, fill: 'backwards' });
      [0, 160].forEach(function (d, i) {
        setTimeout(function () {
          if (!tela.isConnected) return;
          onda(tela, ce.x + ce.w / 2, ce.y + ce.h / 2, 150 + i * 60,
            i ? 'rgba(255,111,166,0.55)' : 'rgba(201,167,255,0.85)', 900 + i * 180, i ? 1 : 2);
        }, 580 + d);
      });
      // Halo que fica respirando depois, para a tela nunca morrer.
      setTimeout(function () {
        if (!tela.isConnected) return;
        animarGrupo(gEmb, ce,
          [{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }, { transform: 'scale(1)' }],
          { duration: 2600, iterations: Infinity, easing: SUAVE });
      }, 1300);
    }

    // 6. o título cresce e pulsa o brilho
    if (titulo) {
      titulo.style.transformOrigin = '50% 50%';
      titulo.animate(
        [{ transform: 'scale(0.42)', opacity: 0 },
         { transform: 'scale(1.1)', opacity: 1, offset: 0.62 },
         { transform: 'scale(1)', opacity: 1 }],
        { duration: 900, delay: 560, easing: MOLA, fill: 'backwards' });
      var brilhoBase = titulo.style.filter;
      setTimeout(function () {
        if (!tela.isConnected) return;
        titulo.animate(
          [{ filter: brilhoBase },
           { filter: brilhoBase.replace(/0\.42/, '0.78').replace(/0\.28/, '0.5') },
           { filter: brilhoBase }],
          { duration: 2400, iterations: Infinity, easing: SUAVE });
      }, 1460);
    }
    animar(sub, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 520, delay: 980, easing: SAIDA, fill: 'backwards' });

    // 7. o confete vem em DOIS tempos, não num bolo só: primeiro o estouro
    //    no emblema, e a chuva bem depois, já com o salto na fila correndo.
    //    Juntos eles viravam uma mancha e um escondia o outro.
    setTimeout(function () {
      if (!tela.isConnected) return;
      var c = emb ? caixaDe(emb) : { x: 167, y: 177, w: 56, h: 56 };
      festa(tela, {
        modo: 'estouro', x: c.x + c.w / 2, y: c.y + c.h / 2,
        n: 64, forca: 9.5, abertura: 3.1, dur: 1900,
        cores: ['#c9a7ff', '#ff6fa6', '#fff7fa', '#ffc061']
      });
    }, 1050);
    setTimeout(function () {
      if (!tela.isConnected) return;
      festa(tela, {
        modo: 'chuva', n: 96, dur: 2600,
        cores: ['#c9a7ff', '#ff6fa6', '#ffc061', '#d2f556', '#fff7fa', '#ff8b84']
      });
    }, 1700);

    // 8. campo de faíscas que fica, de leve, enquanto a tela estiver aberta.
    //    É a camada de ambiente: entra por último, quando nada mais pontua.
    setTimeout(function () {
      if (!tela.isConnected) return;
      faiscas(tela, {
        x: 195, y: 205, raioMin: 70, raioMax: 185, achata: 0.9,
        n: 30, tamMin: 7, tamMax: 19, duracao: 2000, espalharAtraso: 1500,
        cores: ['#c9a7ff', '#ff9cc8', '#fff7fa', '#ffc061']
      });
    }, 2100);

    // 9. o salto na fila: a posição velha fica para trás e a medalha chega
    //    voando. Procuro pelo texto, não por coordenada, porque esse bloco
    //    foi redesenhado e a caixa muda sempre que o conteúdo muda.
    //    Os tempos precisam cair depois do fim da subida dos cartões (passo
    //    10, que termina em 2110): a medalha mora dentro do cartão da fila, e
    //    chegando antes dele ela aparecia sozinha no fundo escuro.
    //    As animações são montadas AQUI, e não dentro de um setTimeout, por
    //    causa de subirConteudo: ele pula quem já tem animação na hora em que
    //    roda. Montadas depois, a medalha subiria junto com o cartão e logo em
    //    seguida sairia voando para voltar, duas entradas para o mesmo nó.
    //    Com fill backwards e delay absoluto, ela fica invisível até a hora.
    var SALTO = 2200;
    if (salto) {
      var antes = porTexto(tela, '7º');
      var medalha = porTexto(tela, '1º');
      var ganho = porTexto(tela, 'SUBIU 6');

      if (antes) {
        var ca = caixaDe(antes);
        var rAntes = { x: ca.x + ca.w / 2 - 18, y: ca.y + ca.h / 2 - 18, w: 36, h: 36 };
        animarGrupo(grupo(tela, rAntes), rAntes,
          [{ transform: 'scale(0.5)', opacity: 0 },
           { transform: 'scale(1)', opacity: 1 }],
          { duration: 380, delay: SALTO, easing: MOLA, fill: 'backwards' });
      }

      if (medalha) {
        var cm = caixaDe(medalha);
        // O raio acompanha a medalha: ela tem 40 px, então 22 de meio raio
        // pega o círculo inteiro e não puxa o rótulo que vem ao lado.
        var r = { x: cm.x + cm.w / 2 - 22, y: cm.y + cm.h / 2 - 22, w: 44, h: 44 };
        var gMed = grupo(tela, r);
        animarGrupo(gMed, r,
          [{ transform: 'translateX(-120px) scale(0.3) rotate(-120deg)', opacity: 0 },
           { transform: 'translateX(6px) scale(1.28) rotate(8deg)', opacity: 1, offset: 0.64 },
           { transform: 'none', opacity: 1 }],
          { duration: 820, delay: SALTO + 260, easing: 'cubic-bezier(0.22,1.3,0.34,1)', fill: 'backwards' });
        // Anel de ouro no instante em que ela encaixa no primeiro lugar
        setTimeout(function () {
          if (!tela.isConnected) return;
          onda(tela, r.x + 22, r.y + 22, 110, 'rgba(255,192,97,0.9)', 760, 2);
          festa(tela, {
            modo: 'estouro', x: r.x + 22, y: r.y + 22,
            n: 26, forca: 6.4, abertura: 2.6, dur: 1200,
            cores: ['#ffc061', '#d2f556', '#fff7fa']
          });
        }, SALTO + 880);
        // Depois ela respira, para o prêmio não morrer na tela
        setTimeout(function () {
          if (!tela.isConnected) return;
          animarGrupo(gMed, r,
            [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
            { duration: 2400, iterations: Infinity, easing: SUAVE });
        }, SALTO + 1400);
      }

      animar(ganho, [{ opacity: 0, transform: 'translateX(-12px)' },
                     { opacity: 1, transform: 'none' }],
        { duration: 420, delay: SALTO + 980, easing: SAIDA, fill: 'backwards' });

      if (pilulaSalto) {
        var cp = caixaDe(pilulaSalto);
        animarGrupo(grupo(tela, cp), cp,
          [{ transform: 'scale(0.6)', opacity: 0 },
           { transform: 'scale(1.18)', opacity: 1, offset: 0.6 },
           { transform: 'scale(1)', opacity: 1 }],
          { duration: 520, delay: SALTO + 820, easing: MOLA, fill: 'backwards' });
      }
    }

    // 10. os cartões sobem antes do salto na fila, não depois. São seis
    //     faixas de 360 ms com 50 ms de passo: a última termina em 2110.
    subirConteudo(tela, 1500);

    // 11. o golpe de câmera, no instante em que os retratos se encontram.
    //     Só o Super Match tem.
    soco(tela, 760);

    // 12. os balões: entram depois do primeiro estouro de confete e estouram
    //     escalonados, para a festa ter uma segunda onda com som próprio.
    setTimeout(function () {
      if (!tela.isConnected) return;
      baloes(tela, { n: 14, passo: 78, ate: 740 });
    }, 1250);

    // 13. segunda camada de faíscas, mais aberta e mais lenta que a primeira,
    //     cobrindo a metade de baixo que antes ficava parada.
    setTimeout(function () {
      if (!tela.isConnected) return;
      faiscas(tela, {
        x: 195, y: 620, raioMin: 120, raioMax: 300, achata: 0.72,
        n: 26, tamMin: 5, tamMax: 14, duracao: 2600, espalharAtraso: 2200,
        cores: ['#ffc061', '#d2f556', '#5fe3c0', '#fff7fa']
      });
    }, 2600);

    // 14. os números do placar contam, como recompensa que vai sendo somada
    contar(porTexto(tela, '96%'), 1100, 2600);

    respirar(tela);
  }

  // --- 05.7 Criando a conta ----------------------------------------------
  // A barra não sobe em velocidade constante: uma barra linear parece falsa,
  // porque trabalho de verdade trava e destrava. Ela avança em degraus, com
  // duas pausas curtas, e o rótulo diz em que etapa está.
  function criandoConta(tela) {
    var trilho = porNome(tela, 'barra de progresso')[0];
    var ench = porNome(tela, 'enchimento')[0];
    var estado = porNome(tela, 'estado')[0];
    var largura = trilho ? caixaDe(trilho).w : 334;

    if (ench) {
      ench.style.width = '0px';
      ench.animate(
        [{ width: '0px' },
         { width: Math.round(largura * 0.34) + 'px', offset: 0.18 },
         { width: Math.round(largura * 0.38) + 'px', offset: 0.33 },
         { width: Math.round(largura * 0.73) + 'px', offset: 0.58 },
         { width: Math.round(largura * 0.77) + 'px', offset: 0.71 },
         { width: largura + 'px' }],
        { duration: 2200, easing: 'cubic-bezier(0.4,0.08,0.3,1)', fill: 'forwards' });
      // O brilho da ponta acompanha o avanço
      ench.animate([{ filter: 'brightness(1)' },
                    { filter: 'brightness(1.25)' },
                    { filter: 'brightness(1)' }],
        { duration: 900, iterations: Infinity, easing: SUAVE });
    }

    if (estado) {
      var passos = ['CONFERINDO O SEU ACESSO', 'CRIANDO O SEU PERFIL', 'PREPARANDO O BARALHO'];
      passos.slice(1).forEach(function (txt, i) {
        setTimeout(function () {
          if (!estado.isConnected) return;
          estado.animate([{ opacity: 1 }, { opacity: 0 }],
            { duration: 150, easing: 'ease-in', fill: 'forwards' });
          setTimeout(function () {
            if (!estado.isConnected) return;
            estado.textContent = txt;
            estado.animate([{ opacity: 0 }, { opacity: 1 }],
              { duration: 200, easing: 'ease-out', fill: 'forwards' });
          }, 160);
        }, 780 + i * 760);
      });
    }

    porNome(tela, 'brilho do emblema').concat(porNome(tela, 'aro interno'))
      .forEach(function (el, i) {
        var c = caixaDe(el);
        el.style.transformOrigin = (c.w / 2) + 'px ' + (c.h / 2) + 'px';
        el.animate([{ transform: 'scale(1)', opacity: 1 },
                    { transform: 'scale(1.08)', opacity: 0.7 },
                    { transform: 'scale(1)', opacity: 1 }],
          { duration: 1600 + i * 300, iterations: Infinity, easing: SUAVE });
      });

    respirar(tela);
  }

  // --- telas de espera ---------------------------------------------------
  function pulsar(tela, nome) {
    // 11.6 Enviando prioridade e 23 Carregando: algo tem que se mexer, senão
    // a tela parece travada enquanto o relógio do protótipo corre.
    porNome(tela, 'aro do retrato').concat(porNome(tela, 'medalhão'))
      .forEach(function (el) {
        var c = caixaDe(el);
        el.style.transformOrigin = (c.w / 2) + 'px ' + (c.h / 2) + 'px';
        el.animate([{ transform: 'scale(1)', opacity: 1 },
                    { transform: 'scale(1.06)', opacity: 0.72 },
                    { transform: 'scale(1)', opacity: 1 }],
          { duration: 1200, iterations: Infinity, easing: SUAVE });
      });
    porNome(tela, 'trilha').forEach(function (el) {
      el.animate([{ opacity: 0.45 }, { opacity: 1 }, { opacity: 0.45 }],
        { duration: 1400, iterations: Infinity, easing: SUAVE });
    });
    if (/^11\.6/.test(nome)) {
      faiscas(tela, {
        x: 195, y: 330, raioMin: 50, raioMax: 140, achata: 1,
        n: 16, tamMin: 6, tamMax: 13, duracao: 1600, espalharAtraso: 1000,
        cores: ['#c9a7ff', '#fff7fa']
      });
    }
  }

  // --- barra de abas -----------------------------------------------------
  function barraDeAbas(tela) {
    var ativa = pintaveis(tela).filter(function (el) {
      return (el.getAttribute('data-n') || '').indexOf('aba · ') === 0;
    })[0];
    if (!ativa) return;
    var c = caixaDe(ativa);
    animarGrupo([ativa], c,
      [{ transform: 'scale(0.82)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }],
      { duration: 420, delay: 140, easing: MOLA, fill: 'backwards' });
  }

  // --- gancho de entrada -------------------------------------------------
  // calmo: a tela já estava em pé e só trocou de tema. Repetir a comemoração
  // aqui faria o Super Match estourar confete toda vez que alguém mexesse na
  // cor, então só o movimento de fundo continua.
  function aoEntrar(tela, nome, calmo) {
    if (PARADO) return;
    if (calmo) { respirar(tela); barraDeAbas(tela); return; }
    if (/^12\s/.test(nome)) { deuMatch(tela); return; }
    if (/^13\s/.test(nome)) { superMatch(tela); return; }
    if (/^05\.7\s/.test(nome)) { criandoConta(tela); return; }
    if (/^(11\.6|23)\s/.test(nome)) { pulsar(tela, nome); }
    if (/^11\.7\s/.test(nome)) {
      porNome(tela, 'brilho do super match').forEach(function (el) {
        var c = caixaDe(el);
        el.style.transformOrigin = (c.w / 2) + 'px ' + (c.h / 2) + 'px';
        el.animate([{ transform: 'scale(0.9)', opacity: 0.5 },
                    { transform: 'scale(1.08)', opacity: 1 },
                    { transform: 'scale(0.9)', opacity: 0.5 }],
          { duration: 1100, iterations: Infinity, easing: SUAVE });
      });
    }
    if (/^01\s/.test(nome)) {
      var marca = tela.querySelector('.marca');
      if (marca) {
        var c = caixaDe(marca);
        marca.style.transformOrigin = (c.w / 2) + 'px ' + (c.h / 2) + 'px';
        marca.animate([{ transform: 'scale(0.7)', opacity: 0 },
                       { transform: 'scale(1.08)', opacity: 1, offset: 0.65 },
                       { transform: 'scale(1)', opacity: 1 }],
          { duration: 760, easing: MOLA, fill: 'backwards' });
      }
    }
    subirConteudo(tela, 60);
    barraDeAbas(tela);
    respirar(tela);
  }

  global.AdotaAnim = {
    prepararToque: prepararToque,
    prepararArraste: prepararArraste,
    aoEntrar: aoEntrar,
    festa: festa,
    faiscas: faiscas,
    PARADO: PARADO
  };
})(window);
