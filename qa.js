/* Bateria de QA do navegável.
 *
 * Caçar defeito de tela em tela no olho não escala: são 52 telas, 3 temas e
 * mais de três mil nós. O que escala é descrever o defeito como regra e deixar
 * a máquina varrer. Cada verificação aqui nasceu de um erro real encontrado no
 * app, e fica para pegar o próximo da mesma família.
 *
 * No console:
 *   await AdotaQA.rodar()            tudo, nos três temas
 *   await AdotaQA.rodar('escura')    um tema só
 *   await AdotaQA.uma('17')          uma tela, no tema atual
 *
 * Devolve contagem por verificação e a lista de achados. Não desenha nada e
 * não altera o app: só mede.
 */
(function (global) {
  'use strict';

  var TELA_W = 390, TELA_H = 844, TOQUE = 44;
  var FUNDO = { rosa: null, clara: 'rgb(255, 255, 255)', escura: 'rgb(13, 9, 14)' };

  // Telas que não mudam de cor por decisão de produto: a entrada é a mesma
  // para todo mundo, e o Deu Match e o Super Match são momento de marca.
  var COR_FIXA = /^(05\.5|05\.6|05\.7|05\.8|05\.9|05\.95|11\.5|11\.6|11\.7|12|13)$/;
  // Telas de passagem: avançam sozinhas, então não precisam de botão de saída.
  var PASSAGEM = /^(05\.7|11\.6|11\.7|23)$/;
  // Nós decorativos que vazam da moldura de propósito e são cortados por ela.
  var ENFEITE = /luz|brilho|halo|aura|retrato|foto|fa[ií]sca|confete|bal[aã]o/i;

  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function telaEl() { return document.querySelector('.tela[data-tela]'); }
  function nomes() { return Object.keys(global.ADOTA.telas); }
  function curta(n) { return String(n).split(' · ')[0]; }

  function ret(e, base) {
    var r = e.getBoundingClientRect();
    return {
      x: Math.round(r.left - base.left), y: Math.round(r.top - base.top),
      w: Math.round(r.width), h: Math.round(r.height),
      cx: r.left + r.width / 2, cy: r.top + r.height / 2
    };
  }

  function texto(e) { return (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40); }

  // Nó que ainda carrega transform é nó no meio da entrada: a animação o
  // estaciona fora do quadro e o traz para o lugar. Medir ali acusa um estouro
  // que não existe na tela parada, e foi o que apontou a 13 e a 11.7.
  function animando(e) {
    for (var n = e; n && n.nodeType === 1 && n.classList && !n.classList.contains('tela'); n = n.parentNode) {
      var s = getComputedStyle(n);
      if (s.transform && s.transform !== 'none') return true;
      if (s.animationName && s.animationName !== 'none') return true;
    }
    return false;
  }

  // --- 1. a barra fixa tem de ganhar o toque -------------------------------
  function abasAlcancaveis(nome, achados) {
    var fixo = document.querySelector('.fixo-base');
    if (!fixo) return;
    Array.prototype.forEach.call(fixo.querySelectorAll('.alvo'), function (a) {
      if (a.getAttribute('data-vivo') !== 'aba') return;
      var r = a.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // elementsFromPoint só responde sobre ponto dentro da janela. Em janela
      // mais curta que os 844 px do celular a barra cai fora, a pilha volta
      // vazia e a medição acusava as 135 abas como cobertas. Fora da janela
      // não é defeito da tela: é falta de espaço para medir, então não conta.
      if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) return;
      var topo = document.elementsFromPoint(cx, cy)[0];
      if (topo === a || a.contains(topo)) return;
      achados.push({
        regra: 'aba coberta', tela: curta(nome),
        o_que: 'a aba ' + (a.getAttribute('aria-label') || '') + ' não recebe o toque',
        por_cima: (topo && topo.getAttribute && (topo.getAttribute('data-no') || topo.getAttribute('data-vivo'))) || (topo && topo.tagName) || '?'
      });
    });
  }

  // --- 2. área de toque coberta por outra ----------------------------------
  // Medir só no topo do rolo acusa falso: todo conteúdo no pé de uma tela
  // comprida passa por baixo da barra fixa enquanto ninguém rolou, e isso é o
  // comportamento certo. Só é defeito o que continua coberto depois de rolar
  // até o fim, porque aí não existe gesto que alcance.
  function cobertos(t) {
    var mapa = {};
    Array.prototype.forEach.call(t.querySelectorAll('.alvo'), function (a) {
      var r = a.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      var topo = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)[0];
      if (!topo || topo === a || a.contains(topo) || topo.contains(a)) return;
      if (!(topo.classList && topo.classList.contains('alvo'))) return;
      var chave = a.getAttribute('aria-label') || a.getAttribute('data-no') || 'alvo sem rótulo';
      mapa[chave] = topo.getAttribute('aria-label') || topo.getAttribute('data-no') ||
        topo.getAttribute('data-vivo') || '?';
    });
    return mapa;
  }

  function alvosCobertos(nome, achados) {
    var t = telaEl(); if (!t) return;
    var v = document.querySelector('.viewport');
    var noTopo = cobertos(t);
    if (!Object.keys(noTopo).length || !v) return;
    var antes = v.scrollTop;
    v.scrollTop = v.scrollHeight;
    var noPe = cobertos(t);
    v.scrollTop = antes;
    Object.keys(noTopo).forEach(function (chave) {
      if (!(chave in noPe)) return;   // rolar resolve: não é defeito
      achados.push({
        regra: 'alvo coberto', tela: curta(nome),
        o_que: chave + ' continua debaixo de outro alvo mesmo com a tela rolada até o fim',
        por_cima: noPe[chave]
      });
    });
  }

  // --- 3. alvo menor que o dedo --------------------------------------------
  function alvosPequenos(nome, achados) {
    var t = telaEl(); if (!t) return;
    var tudo = [].concat(
      Array.prototype.slice.call(t.querySelectorAll('.alvo')),
      Array.prototype.slice.call(document.querySelectorAll('.fixo .alvo'))
    );
    tudo.forEach(function (a) {
      if (a.classList.contains('alvo-frame')) return;
      var r = a.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) return;
      if (r.width >= TOQUE - 0.5 && r.height >= TOQUE - 0.5) return;
      achados.push({
        regra: 'alvo menor que 44', tela: curta(nome),
        o_que: (a.getAttribute('aria-label') || a.getAttribute('data-no') || 'alvo sem rótulo') +
          ' mede ' + Math.round(r.width) + 'x' + Math.round(r.height)
      });
    });
  }

  // --- 4. promessa sem ação -------------------------------------------------
  // Seta, CTA, chip e linha de lista são promessa de toque. Sem área de toque
  // em cima, a promessa é falsa. É o defeito que mais apareceu neste app.
  // "linha · " e "cartão · " ficaram de fora: nas telas de estado eles são
  // bloco de informação rotulada, não botão. Promessa é o que tem seta, chip,
  // CTA ou cara de item escolhível.
  var PROMESSA = /^(CTA|ação · |Chip\/Filter|aba · |rolê · |opção · )/;
  function acoesMortas(nome, achados) {
    var t = telaEl(); if (!t) return;
    var base = t.getBoundingClientRect();
    var alvos = [].concat(
      Array.prototype.slice.call(t.querySelectorAll('.alvo')),
      Array.prototype.slice.call(document.querySelectorAll('.fixo .alvo'))
    ).map(function (a) { return ret(a, base); });
    Array.prototype.forEach.call(t.querySelectorAll('[data-n]'), function (e) {
      var n = e.getAttribute('data-n') || '';
      if (!PROMESSA.test(n)) return;
      var r = ret(e, base);
      if (r.w < 20 || r.h < 14) return;
      var mx = r.x + r.w / 2, my = r.y + r.h / 2;
      var coberto = alvos.some(function (a) {
        return mx >= a.x - 2 && mx <= a.x + a.w + 2 && my >= a.y - 2 && my <= a.y + a.h + 2;
      });
      if (coberto) return;
      achados.push({
        regra: 'ação sem toque', tela: curta(nome),
        o_que: n + ' (' + r.w + 'x' + r.h + ' em ' + r.x + ',' + r.y + ') não tem área de toque'
      });
    });
  }

  // --- 5. texto passando do cartão -----------------------------------------
  function textoVazando(nome, achados) {
    var t = telaEl(); if (!t) return;
    var base = t.getBoundingClientRect();
    var cartoes = [];
    Array.prototype.forEach.call(t.querySelectorAll('.no.ret'), function (e) {
      var s = getComputedStyle(e);
      if (s.backgroundColor === 'rgba(0, 0, 0, 0)' && s.borderTopWidth === '0px') return;
      if (parseFloat(s.borderTopLeftRadius) < 8) return;
      var r = ret(e, base);
      if (r.w < 90 || r.h < 28) return;
      cartoes.push({ n: e.getAttribute('data-n') || '(sem nome)', r: r, el: e });
    });
    Array.prototype.forEach.call(t.querySelectorAll('.no.tx'), function (tx) {
      var r = ret(tx, base);
      if (r.h < 4) return;
      var dono = null;
      cartoes.forEach(function (c) {
        if (r.x < c.r.x + 4 || r.x > c.r.x + c.r.w - 4) return;
        if (r.y < c.r.y + 4 || r.y > c.r.y + c.r.h - 4) return;
        if (!dono || c.r.w * c.r.h < dono.r.w * dono.r.h) dono = c;
      });
      if (!dono) return;
      var sobra = (r.y + r.h) - (dono.r.y + dono.r.h);
      if (sobra <= 0) return;
      if (animando(tx) || animando(dono.el)) return;
      achados.push({
        regra: 'texto vaza do cartão', tela: curta(nome),
        o_que: '"' + texto(tx) + '" passa ' + Math.round(sobra) + ' px do cartão ' + dono.n
      });
    });
  }

  // --- 6. texto cortado na própria caixa ------------------------------------
  function textoCortado(nome, achados) {
    var t = telaEl(); if (!t) return;
    Array.prototype.forEach.call(t.querySelectorAll('.no.tx'), function (tx) {
      if (getComputedStyle(tx).overflow === 'visible') return;
      var sobraX = tx.scrollWidth - tx.clientWidth;
      var sobraY = tx.scrollHeight - tx.clientHeight;
      if (sobraX <= 1 && sobraY <= 1) return;
      achados.push({
        regra: 'texto cortado', tela: curta(nome),
        o_que: '"' + texto(tx) + '" sobra ' + Math.max(sobraX, sobraY) + ' px dentro da própria caixa'
      });
    });
  }

  // --- 7. tela sem saída ----------------------------------------------------
  function semSaida(nome, achados) {
    var t = telaEl(); if (!t) return;
    var saidas = 0;
    var tudo = [].concat(
      Array.prototype.slice.call(t.querySelectorAll('.alvo')),
      Array.prototype.slice.call(document.querySelectorAll('.fixo .alvo'))
    );
    tudo.forEach(function (a) {
      if (a.classList.contains('alvo-frame')) { saidas++; return; }
      if (a.getAttribute('data-destino')) { saidas++; return; }
      var v = a.getAttribute('data-vivo') || '';
      if (v === 'aba' || v === 'secundaria' || v === 'conta' || v === 'adiar') saidas++;
    });
    if (saidas === 0 && !PASSAGEM.test(curta(nome))) {
      achados.push({ regra: 'tela sem saída', tela: curta(nome), o_que: 'nenhuma ação leva para fora desta tela' });
    }
  }

  // --- 8. o tema não pegou --------------------------------------------------
  function temaErrado(nome, tema, achados) {
    var t = telaEl(); if (!t) return;
    if (COR_FIXA.test(curta(nome))) return;
    var grad = t.querySelector(':scope > svg.grad');
    if (tema !== 'rosa' && grad) {
      achados.push({ regra: 'tema não aplicado', tela: curta(nome), tema: tema, o_que: 'o fundo continua com o degradê rosa' });
    }
    if (tema === 'rosa' && !grad && getComputedStyle(t).backgroundColor === 'rgb(255, 255, 255)') {
      achados.push({ regra: 'tema não aplicado', tela: curta(nome), tema: tema, o_que: 'o fundo rosa sumiu' });
    }
    var esperado = FUNDO[tema];
    if (esperado && !grad && getComputedStyle(t).backgroundColor !== esperado) {
      achados.push({
        regra: 'tema não aplicado', tela: curta(nome), tema: tema,
        o_que: 'fundo ' + getComputedStyle(t).backgroundColor + ', esperado ' + esperado
      });
    }
  }

  // --- 9. desenho saindo da caixa ------------------------------------------
  // Arco de giro inteiro já produziu meia-lua solta flutuando sobre o conteúdo.
  function vetorVazando(nome, achados) {
    var t = telaEl(); if (!t) return;
    Array.prototype.forEach.call(t.querySelectorAll('.no.arco, .no.ico, .no.vet'), function (caixa) {
      var rc = caixa.getBoundingClientRect();
      Array.prototype.forEach.call(caixa.querySelectorAll('path, circle, rect, ellipse'), function (p) {
        var rp = p.getBoundingClientRect();
        if (!rp.width || !rp.height) return;
        var fora = Math.max(rc.top - rp.top, rp.bottom - rc.bottom, rc.left - rp.left, rp.right - rc.right);
        if (fora <= 2) return;
        achados.push({
          regra: 'desenho fora da caixa', tela: curta(nome),
          o_que: (caixa.getAttribute('data-n') || caixa.className) + ' tem traço ' + Math.round(fora) + ' px fora do próprio quadro'
        });
      });
    });
  }

  // --- 10. conteúdo passando da largura ------------------------------------
  function estouraLargura(nome, achados) {
    var t = telaEl(); if (!t) return;
    var base = t.getBoundingClientRect();
    Array.prototype.forEach.call(t.querySelectorAll('[data-n]'), function (e) {
      var n = e.getAttribute('data-n') || '';
      // Enfeite vaza de propósito e a moldura corta. O que não pode vazar é
      // conteúdo: texto, ícone de rótulo, botão.
      if (ENFEITE.test(n)) return;
      if (!e.classList.contains('tx') && !e.classList.contains('ret')) return;
      var r = ret(e, base);
      if (r.w < 8) return;
      if (r.x >= -1 && r.x + r.w <= TELA_W + 1) return;
      if (animando(e)) return;
      achados.push({
        regra: 'passa da largura', tela: curta(nome),
        o_que: (e.getAttribute('data-n') || '') + ' vai de ' + r.x + ' a ' + (r.x + r.w) + ', fora dos 390'
      });
    });
  }

  // --- motor ----------------------------------------------------------------
  var POR_TELA = [abasAlcancaveis, alvosCobertos, alvosPequenos, acoesMortas,
    textoVazando, textoCortado, semSaida, vetorVazando, estouraLargura];

  async function varrerTema(tema, achados, soEssa) {
    if (global.AdotaNav.tema !== tema) {
      global.AdotaNav.trocarTema(tema);
      await esperar(900);
    }
    var lista = soEssa
      ? nomes().filter(function (n) { return curta(n) === String(soEssa); })
      : nomes();
    for (var i = 0; i < lista.length; i++) {
      global.AdotaNav.ir(lista[i], 'INSTANT', 0);
      await esperar(70);
      for (var k = 0; k < POR_TELA.length; k++) {
        try { POR_TELA[k](lista[i], achados); } catch (e) {
          achados.push({ regra: 'erro na própria medição', tela: curta(lista[i]), o_que: String(e).slice(0, 90) });
        }
      }
      try { temaErrado(lista[i], tema, achados); } catch (e) { }
    }
  }

  function resumir(achados) {
    var por = {};
    achados.forEach(function (a) { por[a.regra] = (por[a.regra] || 0) + 1; });
    return por;
  }

  async function rodar(tema) {
    var achados = [];
    var temas = tema ? [tema] : ['rosa', 'clara', 'escura'];
    for (var i = 0; i < temas.length; i++) await varrerTema(temas[i], achados, null);
    global.AdotaNav.trocarTema('rosa');
    global.__QA = achados;
    return { total: achados.length, por_regra: resumir(achados) };
  }

  async function uma(tela) {
    var achados = [];
    await varrerTema(global.AdotaNav.tema, achados, tela);
    global.__QA = achados;
    return { total: achados.length, achados: achados };
  }

  function filtrar(regra) {
    return (global.__QA || []).filter(function (a) { return a.regra === regra; });
  }

  global.AdotaQA = { rodar: rodar, uma: uma, filtrar: filtrar, resumir: resumir };
})(window);
