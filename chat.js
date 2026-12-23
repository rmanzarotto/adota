/* Adota, navegável em HTML. A conversa com a ONG.
 *
 * O Figma desenha cinco balões parados. Aqui a conversa anda: as respostas
 * rápidas e a barra de mensagem escrevem de verdade, a ONG responde, a coluna
 * cresce e a tela acompanha.
 *
 * O desenho não muda: cada balão novo é uma cópia de um balão que já existe
 * na tela, com o texto trocado e a altura remedida.
 */

(function (global) {
  'use strict';

  var D = global.ADOTA;
  var TELA = '36 · Processo · Conversa com a ONG';

  var falas = null;          // a conversa viva
  var esperando = false;     // a ONG está digitando
  var usados = {};           // resposta rápida já usada

  var LH = 21;               // entrelinha dos balões, lida do próprio Figma
  var FOLGA_BALAO = 42;      // altura do balão menos a altura do texto
  var FOLGA_LINHA = 10;      // espaço entre uma linha e a seguinte

  // --- medida, a mesma régua do renderizador -------------------------------
  var _cv = null;
  function medir(tx, ff, fst, sz, ls) {
    if (!_cv) _cv = document.createElement('canvas').getContext('2d');
    _cv.font = global.AdotaRender.peso(fst) + ' ' + sz + 'px "' + ff + '", system-ui, sans-serif';
    var w = _cv.measureText(tx).width;
    if (ls) w += (ls[0] === '%' ? sz * ls[1] / 100 : ls[1]) * tx.length;
    return Math.ceil(w);
  }
  function linhasDe(a, tx, larg) {
    var palavras = String(tx).split(/\s+/);
    var n = 1, atual = '';
    for (var i = 0; i < palavras.length; i++) {
      var teste = atual ? atual + ' ' + palavras[i] : palavras[i];
      if (atual && medir(teste, a.ff, a.fst, a.sz, a.ls) > larg) { n++; atual = palavras[i]; }
      else atual = teste;
    }
    return n;
  }

  function filhos(nos, i) {
    var fora = nos[i][1], out = [];
    for (var j = i + 1; j < nos.length; j++) {
      var a = nos[j][1];
      if (a.x >= fora.x - 0.5 && a.y >= fora.y - 0.5 &&
          a.x + a.w <= fora.x + fora.w + 0.5 && a.y + a.h <= fora.y + fora.h + 0.5) out.push(j);
      else break;
    }
    return out;
  }
  function clonar(v) { return JSON.parse(JSON.stringify(v)); }

  // --- a conversa de partida, lida uma vez do próprio Figma ----------------
  function iniciar() {
    if (falas) return;
    falas = [];
    var nos = (D.telas[TELA] || {}).nos || [];
    for (var i = 0; i < nos.length; i++) {
      var n = nos[i][1].n || '';
      if (!/^linha · (eu|ong)$/.test(n)) continue;
      var fs = filhos(nos, i);
      var txs = fs.filter(function (j) { return nos[j][1].tx !== undefined; });
      if (txs.length < 2) continue;
      falas.push({
        quem: /eu/.test(n) ? 'eu' : 'ong',
        tx: nos[txs[0]][1].tx,
        hora: nos[txs[1]][1].tx
      });
    }
  }

  // A hora anda junto com a conversa, senão toda resposta nova nasce às 14:09.
  function proximaHora() {
    var ultima = falas.length ? falas[falas.length - 1].hora : '14:09';
    var p = String(ultima).split(':');
    var m = (parseInt(p[0], 10) || 14) * 60 + (parseInt(p[1], 10) || 0) + 1 + Math.floor(Math.random() * 2);
    var h = Math.floor(m / 60) % 24, mm = m % 60;
    return h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  // --- o que a ONG responde -------------------------------------------------
  // Não é conversa de verdade: é um repertório curto, ligado ao que a pessoa
  // perguntou, para o protótipo não responder bobagem.
  var REPERTORIO = [
    { quando: /remarc|outro dia|outro hor|adiar/i,
      diz: 'Consigo remarcar sim. Tenho quinta às 10h e sábado às 9h, as duas no abrigo.' },
    { quando: /filho|crian|neto/i,
      diz: 'Pode trazer. A visita acontece no quintal e a Manguito já convive com crianças lá.' },
    { quando: /gato|outro animal|cachorro em casa|já tenho/i,
      diz: 'Sem problema. Traga a carteira de vacinação dele e a gente faz a apresentação com calma.' },
    { quando: /document|rg|cpf|comprovante/i,
      diz: 'Na entrevista leve um documento com foto e o comprovante de residência. O resto já está na sua ficha.' },
    { quando: /valor|custa|taxa|pagar|doa/i,
      diz: 'A adoção não tem custo. Doação é à parte e sempre voluntária, com prestação de contas no app.' },
    { quando: /endere|onde|local|chegar/i,
      diz: 'Ficamos na Rua Cardeal Arcoverde, 1200, em Pinheiros. Tem portão verde, pode tocar o interfone.' },
    { quando: /obrigad|valeu|combinado|at[ée] /i,
      diz: 'Que bom. Qualquer coisa antes de terça, é só chamar por aqui.' },
    { quando: /castr|vacin|sa[úu]de|vermi/i,
      diz: 'Ela está castrada, vacinada e vermifugada. A carteirinha vai junto no dia da adoção.' }
  ];
  var GENERICA = [
    'Anotei aqui. Levo a sua pergunta para a equipe e respondo ainda hoje.',
    'Boa pergunta. Na entrevista de terça a gente vê isso com calma, pode ser?',
    'Entendi. Vou confirmar com a cuidadora da Manguito e te falo.'
  ];
  var vezG = 0;
  function resposta(pergunta) {
    for (var i = 0; i < REPERTORIO.length; i++) {
      if (REPERTORIO[i].quando.test(pergunta)) return REPERTORIO[i].diz;
    }
    return GENERICA[(vezG++) % GENERICA.length];
  }

  // --- remontagem da coluna -------------------------------------------------
  function dados(nome, base) {
    if (nome !== TELA) return base;
    iniciar();
    var tela = base || D.telas[TELA];
    var nos = tela.nos.slice();

    // Moldes: a primeira linha de cada lado, com balão, texto e hora.
    var molde = {};
    var primeiros = [], ultimoFim = 0;
    for (var i = 0; i < nos.length; i++) {
      var n = nos[i][1].n || '';
      if (!/^linha · (eu|ong)$/.test(n)) continue;
      var lado = /eu/.test(n) ? 'eu' : 'ong';
      var fs = filhos(nos, i);
      var txs = fs.filter(function (j) { return nos[j][1].tx !== undefined; });
      if (!molde[lado] && txs.length >= 2) {
        molde[lado] = {
          linha: clonar(nos[i][1]),
          balao: clonar(nos[fs[0]][1]),
          texto: clonar(nos[txs[0]][1]),
          hora: clonar(nos[txs[1]][1])
        };
      }
      primeiros.push(i);
      ultimoFim = Math.max(ultimoFim, i, fs.length ? fs[fs.length - 1] : i);
    }
    if (!molde.eu || !molde.ong || !primeiros.length) return tela;

    var inicio = primeiros[0];
    var y0 = nos[inicio][1].y;

    // Tudo que vem depois da última linha de mensagem anda junto com a coluna.
    var depois = nos.slice(ultimoFim + 1);
    var antes = nos.slice(0, inicio);

    var saida = [], y = y0;
    falas.forEach(function (f, k) {
      var m = molde[f.quem];
      var nLinhas = linhasDe(m.texto, f.tx, m.texto.w);
      var altTx = nLinhas * LH;
      var altBalao = altTx + FOLGA_BALAO;

      var linha = clonar(m.linha); linha.y = y; linha.h = altBalao;
      var balao = clonar(m.balao); balao.y = y; balao.h = altBalao;
      var texto = clonar(m.texto); texto.y = y + 13; texto.h = altTx; texto.tx = f.tx;
      var hora = clonar(m.hora); hora.y = y + 13 + altTx + 4; hora.tx = f.hora;
      if (f.digitando) {
        texto.tx = 'digitando…';
        hora.tx = '';
      }
      saida.push(['r', linha], ['r', balao], ['t', texto], ['t', hora]);
      y += altBalao + FOLGA_LINHA;
      void k;
    });

    var dy = (y - FOLGA_LINHA) - (nos[ultimoFim] ? nos[ultimoFim][1].y + nos[ultimoFim][1].h : y);
    // O fim da última linha antiga é a régua: tudo depois desce esse tanto.
    var fimAntigo = 0;
    primeiros.forEach(function (i) { fimAntigo = Math.max(fimAntigo, nos[i][1].y + nos[i][1].h); });
    dy = (y - FOLGA_LINHA) - fimAntigo;

    var novos = antes.concat(saida).concat(depois.map(function (no) {
      var a = clonar(no[1]);
      if (a.y !== undefined) a.y += dy;
      return [no[0], a];
    }));

    // A coluna que embrulha as mensagens e o conteúdo crescem junto.
    var altura = Math.max(tela.h, tela.h + dy);
    for (var z = 0; z < novos.length; z++) {
      var a = novos[z][1];
      var nn = a.n || '';
      if (z === 0) { a.h = altura; continue; }
      if (nn === 'conteúdo') { a.h = a.h + dy; continue; }
      // A moldura de 350 de largura que embrulha a conversa inteira.
      if (!nn && a.w === 350 && a.x === 20 && a.y <= y0 && a.h > 200) a.h += dy;
    }

    // A barra de mensagem fica colada embaixo, não no fim do rolo.
    for (var b = 0; b < novos.length; b++) {
      var ab = novos[b][1];
      if ((ab.n || '') !== 'barra de mensagem') continue;
      var deb = filhos(novos, b);
      var alvoY = altura - 86;
      var dyb = alvoY - ab.y;
      if (dyb) {
        ab.y += dyb;
        deb.forEach(function (j) { novos[j][1].y += dyb; });
      }
      break;
    }

    return { h: altura, nos: novos };
  }

  // --- respostas rápidas, barra de mensagem --------------------------------
  function dizer(texto, remontar) {
    var t = String(texto || '').trim();
    if (!t || esperando) return;
    falas.push({ quem: 'eu', tx: t, hora: proximaHora() });
    esperando = true;
    remontar();
    descer();
    // A ONG não responde no mesmo instante: isso é o que faz a conversa
    // parecer conversa, e dá tempo de ler o que acabou de ser enviado.
    setTimeout(function () {
      falas.push({ quem: 'ong', tx: 'digitando…', hora: '', digitando: true });
      remontar();
      descer();
      setTimeout(function () {
        falas.pop();
        falas.push({ quem: 'ong', tx: resposta(t), hora: proximaHora() });
        esperando = false;
        remontar();
        descer();
      }, 1500);
    }, 650);
  }

  function descer() {
    var vp = document.querySelector('.viewport');
    if (!vp) return;
    setTimeout(function () {
      vp.scrollTo({ top: vp.scrollHeight, behavior: global.AdotaAnim && global.AdotaAnim.PARADO ? 'auto' : 'smooth' });
    }, 40);
  }

  function colar(telaEl, nome, base, remontar) {
    if (nome !== TELA) return;
    var nos = base.nos;

    // Respostas rápidas: cada uma só serve uma vez, senão a conversa vira eco.
    for (var i = 0; i < nos.length; i++) {
      var n = nos[i][1].n || '';
      if (n.indexOf('responder · ') !== 0) continue;
      (function (a, texto) {
        if (usados[texto]) {
          var el = null, todos = telaEl.querySelectorAll('.no');
          for (var k = 0; k < todos.length; k++) {
            if (parseFloat(todos[k].style.left) === a.x && parseFloat(todos[k].style.top) === a.y) {
              el = todos[k]; break;
            }
          }
          if (el) el.style.opacity = '0.4';
        }
        var alvo = document.createElement('div');
        alvo.className = 'alvo';
        alvo.style.left = a.x + 'px';
        alvo.style.top = (a.y - 3) + 'px';
        alvo.style.width = a.w + 'px';
        alvo.style.height = Math.max(44, a.h + 6) + 'px';
        alvo.setAttribute('data-vivo', 'responder');
        telaEl.appendChild(alvo);
        global.AdotaAnim.prepararToque(alvo, function () {
          if (usados[texto]) return;
          usados[texto] = true;
          dizer(texto, remontar);
        });
      })(nos[i][1], n.replace('responder · ', ''));
    }

    // Barra de mensagem: campo de verdade e botão de enviar.
    var iBarra = -1, iTexto = -1, iBotao = -1;
    for (var j = 0; j < nos.length; j++) {
      var nj = nos[j][1].n || '';
      if (nj === 'barra de mensagem') iBarra = j;
      else if (nj === 'botão · enviar') iBotao = j;
      else if (iBarra >= 0 && iTexto < 0 && nos[j][1].tx !== undefined) iTexto = j;
    }
    if (iBarra < 0 || iTexto < 0) return;

    var exemplo = nos[iTexto][1];
    var elExemplo = null, tx = telaEl.querySelectorAll('.no.tx');
    for (var q = 0; q < tx.length; q++) {
      if (parseFloat(tx[q].style.left) === exemplo.x && parseFloat(tx[q].style.top) === exemplo.y) {
        elExemplo = tx[q]; break;
      }
    }
    if (elExemplo) elExemplo.style.display = 'none';

    var ent = document.createElement('input');
    ent.type = 'text';
    ent.className = 'campo-real campo-chat';
    ent.id = 'adota-mensagem';
    ent.placeholder = exemplo.tx;
    ent.setAttribute('aria-label', 'Escreva uma mensagem para a ONG');
    ent.setAttribute('autocomplete', 'off');
    ent.setAttribute('maxlength', '180');
    ent.style.left = exemplo.x + 'px';
    ent.style.top = exemplo.y + 'px';
    ent.style.width = exemplo.w + 'px';
    ent.style.height = exemplo.h + 'px';
    ent.style.lineHeight = exemplo.h + 'px';
    ent.style.fontFamily = exemplo.ff + ', sans-serif';
    ent.style.fontSize = exemplo.sz + 'px';
    ent.style.color = (exemplo.f && exemplo.f[0] && exemplo.f[0].c) || '#fff7fa';
    telaEl.appendChild(ent);

    function enviar() {
      var t = ent.value.trim();
      if (!t) { ent.focus(); return; }
      ent.value = '';
      dizer(t, remontar);
    }
    ent.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); enviar(); }
    });

    if (iBotao >= 0) {
      var ab = nos[iBotao][1];
      var bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'alvo botao-nu';
      bt.style.left = ab.x + 'px';
      bt.style.top = ab.y + 'px';
      bt.style.width = ab.w + 'px';
      bt.style.height = ab.h + 'px';
      bt.setAttribute('aria-label', 'Enviar a mensagem');
      telaEl.appendChild(bt);
      bt.addEventListener('click', enviar);
    }
  }

  global.AdotaChat = { dados: dados, colar: colar };
})(window);
