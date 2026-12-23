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

  // Entrelinha de fonte não é defeito. Um rótulo de 10 px numa pílula de 10 px
  // "transborda" 2 px porque a caixa de linha da Manrope é maior que o corpo da
  // letra, e nada some nem encosta em nada. O que estraga a tela é a linha que
  // não coube: o parágrafo que precisava de três linhas num espaço de duas. Só
  // isso conta, e por isso a medida é em linha, não em pixel solto.
  function perdeLinha(tx, caixa, real) {
    var s = getComputedStyle(tx);
    var lh = parseFloat(s.lineHeight);
    if (!lh || isNaN(lh)) lh = (parseFloat(s.fontSize) || 12) * 1.2;
    return (real - caixa) >= lh * 0.6;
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
      // O dono tem de conter a caixa inteira, não só o canto de cima. Testar
      // o canto fazia um enfeite que cruza o cartão por baixo ser eleito dono
      // de um texto que nem é dele, e a 11.7 aparecia quebrada sem estar: o
      // selo CNPJ mora no cartão da ONG, que o cabe, e não na crista ao lado.
      cartoes.forEach(function (c) {
        if (r.x < c.r.x - 1 || r.x + r.w > c.r.x + c.r.w + 1) return;
        if (r.y < c.r.y - 1 || r.y + r.h > c.r.y + c.r.h + 1) return;
        if (!dono || c.r.w * c.r.h < dono.r.w * dono.r.h) dono = c;
      });
      if (!dono) return;
      // Medir pela caixa era o furo: um texto cuja caixa cabe no cartão mas
      // cujo conteúdo precisa de mais uma linha passava limpo, porque o
      // overflow é visible e a linha extra é desenhada fora da caixa sem
      // mudar o retângulo dela. Vale o que a tela mostra, não o que o dado diz.
      var alturaReal = Math.max(tx.scrollHeight, r.h);
      if (!perdeLinha(tx, r.h, alturaReal)) return;
      var sobra = (r.y + alturaReal) - (dono.r.y + dono.r.h);
      if (sobra <= 0) return;
      if (animando(tx) || animando(dono.el)) return;
      achados.push({
        regra: 'texto vaza do cartão', tela: curta(nome),
        o_que: '"' + texto(tx) + '" passa ' + Math.round(sobra) + ' px do cartão ' + dono.n +
          (alturaReal > r.h ? ' (caixa de ' + Math.round(r.h) + ' px para ' + Math.round(alturaReal) + ' px de texto)' : '')
      });
    });
  }

  // --- 5b. texto que desce em cima do que vem depois ------------------------
  // Irmã da regra de cima, para o texto que não mora dentro de cartão nenhum.
  // A linha que sobra é desenhada por cima do próximo bloco, e no tema escuro
  // isso vira texto sobre texto, quase ilegível.
  function textoInvade(nome, achados) {
    var t = telaEl(); if (!t) return;
    var base = t.getBoundingClientRect();
    var todos = Array.prototype.slice.call(t.querySelectorAll('.no'));
    Array.prototype.forEach.call(t.querySelectorAll('.no.tx'), function (tx) {
      var r = ret(tx, base);
      if (r.h < 4) return;
      var alturaReal = Math.max(tx.scrollHeight, r.h);
      if (!perdeLinha(tx, r.h, alturaReal)) return;
      if (animando(tx)) return;
      var fundo = r.y + alturaReal;
      for (var i = 0; i < todos.length; i++) {
        var o = todos[i];
        if (o === tx || tx.contains(o) || o.contains(tx)) continue;
        var c = ret(o, base);
        if (c.w < 8 || c.h < 6) continue;
        if (c.y < r.y + r.h - 1) continue;   // já estava acima ou junto
        if (c.y >= fundo - 1) continue;      // a sobra não alcança
        if (c.x + c.w < r.x + 2 || c.x > r.x + r.w - 2) continue;
        if (animando(o)) continue;
        achados.push({
          regra: 'texto invade o de baixo', tela: curta(nome),
          o_que: '"' + texto(tx) + '" precisa de ' + Math.round(alturaReal) + ' px numa caixa de ' +
            Math.round(r.h) + ' e desce ' + Math.round(fundo - c.y) + ' px sobre ' +
            (o.getAttribute('data-n') || 'outro nó')
        });
        return;
      }
    });
  }

  // --- 6. texto cortado na própria caixa ------------------------------------
  function textoCortado(nome, achados) {
    var t = telaEl(); if (!t) return;
    Array.prototype.forEach.call(t.querySelectorAll('.no.tx'), function (tx) {
      // Aqui só entra corte de verdade, quando a caixa esconde o que sobra.
      // Com overflow visible o texto não some, ele transborda, e quem cuida
      // disso são as duas regras acima.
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

  // Esperar 70 ms fixos depois de abrir a tela era o buraco maior da bateria.
  // As regras se recusam a medir nó que ainda está animando, e com razão: a
  // animação estaciona o nó fora do lugar. Só que aos 70 ms a entrada ainda
  // está rodando, então quase nada era medido. Na 11.5 eram 98 nós pulados de
  // 104, ou seja, a tela inteira passava limpa sempre. Agora a bateria espera
  // a tela parar de se mexer, e só então mede.
  async function assentar(limite) {
    var teto = limite || 3200, passo = 110, gasto = 0, anterior = -1, marca = '';
    while (gasto < teto) {
      await esperar(passo); gasto += passo;
      var t = telaEl();
      if (!t) continue;
      var nos = t.querySelectorAll('.no'), mexendo = 0;
      for (var i = 0; i < nos.length; i++) if (animando(nos[i])) mexendo++;
      // Contar quem anima não basta: numa tela com enfeite perpétuo a conta
      // fica parada em 10 enquanto o painel ainda está entrando, e a medição
      // sai no meio do caminho. Por isso a parada é de posição: só vale quando
      // as caixas repetem as mesmas coordenadas de uma sondagem para a outra.
      var assin = '';
      for (var j = 0; j < nos.length; j++) {
        var rr = nos[j].getBoundingClientRect();
        assin += Math.round(rr.left) + ',' + Math.round(rr.top) + ';';
      }
      if (mexendo === 0 && assin === marca) return gasto;
      if (assin === marca && gasto >= 900) return gasto;
      marca = assin;
      anterior = mexendo;
    }
    return gasto;
  }

  // --- motor ----------------------------------------------------------------
  // --- 5c. texto que nao cabe na propria largura ---------------------------
  // O desenho nao quebra linha: white-space e pre. Entao um texto maior que a
  // caixa escorre para a direita em silencio. So conta quando a sobra sai da
  // tela ou encosta em alguem, que e quando da para ver.
  function textoEscorre(nome, achados) {
    var t = telaEl(); if (!t) return;
    var base = t.getBoundingClientRect();
    var todos = Array.prototype.slice.call(t.querySelectorAll('.no'));
    Array.prototype.forEach.call(t.querySelectorAll('.no.tx'), function (tx) {
      var r = ret(tx, base);
      if (tx.scrollWidth - r.w <= 1) return;
      if (animando(tx)) return;
      var al = getComputedStyle(tx).textAlign;
      var fim = r.x + tx.scrollWidth;
      if (al === 'center') fim = r.x + r.w / 2 + tx.scrollWidth / 2;
      else if (al === 'right') fim = r.x + r.w;
      if (fim <= r.x + r.w + 1) return;
      if (fim > TELA_W + 1) {
        achados.push({
          regra: 'texto sai pela lateral', tela: curta(nome),
          o_que: '"' + texto(tx) + '" precisa de ' + tx.scrollWidth + ' px numa caixa de ' +
            r.w + ' e passa ' + Math.round(fim - TELA_W) + ' px da borda da tela'
        });
        return;
      }
      for (var i = 0; i < todos.length; i++) {
        var o = todos[i];
        if (o === tx || tx.contains(o) || o.contains(tx)) continue;
        if (ENFEITE.test(o.getAttribute('data-n') || '')) continue;
        var c = ret(o, base);
        if (c.w < 8 || c.h < 8) continue;
        if (c.x < r.x + r.w - 1) continue;
        if (c.x >= fim - 1) continue;
        if (c.y + c.h < r.y + 2 || c.y > r.y + r.h - 2) continue;
        if (animando(o)) continue;
        achados.push({
          regra: 'texto escorre sobre o vizinho', tela: curta(nome),
          o_que: '"' + texto(tx) + '" precisa de ' + tx.scrollWidth + ' px numa caixa de ' + r.w +
            ' e cobre ' + (o.getAttribute('data-n') || 'outro no') + ' por ' + Math.round(fim - c.x) + ' px'
        });
        return;
      }
    });
  }

  // --- 11. icone que ficou para tras ---------------------------------------
  // Quando um bloco desce e o icone dele nao desce junto, ele pousa em cima de
  // outra coisa. Medir contra a tinta do texto, nao contra a caixa: caixa de
  // texto costuma sobrar vazia a direita e acusaria inocente.
  function tinta(tx) {
    var f = [];
    try {
      var rg = document.createRange();
      rg.selectNodeContents(tx);
      var cs = rg.getClientRects();
      for (var i = 0; i < cs.length; i++) if (cs[i].width > 1 && cs[i].height > 1) f.push(cs[i]);
    } catch (e) { }
    return f;
  }

  // Um ícone tapado por superfície opaca desenhada depois dele não aparece na
  // tela, e por isso não é defeito, mesmo que por baixo ele cruze um texto. É
  // o caso da 11.5 e da 11.7: a folha de confirmação entra por cima do baralho
  // e esconde os ícones do cartão. Sem z-index, quem vem depois pinta por cima,
  // então basta a ordem do documento mais a cobertura geométrica.
  function tapado(ic) {
    var r = ic.getBoundingClientRect();
    var pai = ic.parentNode;
    if (!pai) return false;
    var irmaos = pai.children;
    var depois = false;
    for (var i = 0; i < irmaos.length; i++) {
      var o = irmaos[i];
      if (o === ic) { depois = true; continue; }
      if (!depois) continue;
      if (o.classList.contains('tx') || o.classList.contains('ico')) continue;
      var cor = getComputedStyle(o).backgroundColor || '';
      var m = cor.match(/rgba?\(([^)]+)\)/);
      if (!m) continue;
      var p = m[1].split(',');
      var alfa = p.length > 3 ? parseFloat(p[3]) : 1;
      if (!(alfa >= 0.9)) continue;
      if (parseFloat(getComputedStyle(o).opacity) < 0.9) continue;
      var c = o.getBoundingClientRect();
      if (c.left <= r.left + 1 && c.right >= r.right - 1 &&
        c.top <= r.top + 1 && c.bottom >= r.bottom - 1) return true;
    }
    return false;
  }

  function iconeForaDoLugar(nome, achados) {
    var t = telaEl(); if (!t) return;
    var base = t.getBoundingClientRect();
    var textos = Array.prototype.slice.call(t.querySelectorAll('.no.tx'));
    Array.prototype.forEach.call(t.querySelectorAll('.no.ico'), function (ic) {
      var r = ic.getBoundingClientRect();
      if (r.width < 5) return;
      if (animando(ic)) return;
      if (tapado(ic)) return;
      for (var i = 0; i < textos.length; i++) {
        var tx = textos[i];
        if (tx.contains(ic) || ic.contains(tx)) continue;
        if (animando(tx)) continue;
        var ink = tinta(tx);
        for (var k = 0; k < ink.length; k++) {
          var c = ink[k];
          var larg = Math.min(r.right, c.right) - Math.max(r.left, c.left);
          var alt = Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top);
          if (larg <= 2 || alt <= 2) continue;
          achados.push({
            regra: 'icone em cima do texto', tela: curta(nome),
            o_que: 'icone em x' + Math.round(r.left - base.left) + ' y' + Math.round(r.top - base.top) +
              ' cobre "' + texto(tx) + '" por ' + Math.round(larg) + 'x' + Math.round(alt) + ' px'
          });
          return;
        }
      }
    });
  }

  var POR_TELA = [abasAlcancaveis, alvosCobertos, alvosPequenos, acoesMortas,
    textoVazando, textoInvade, textoEscorre, textoCortado, semSaida, vetorVazando,
    estouraLargura, iconeForaDoLugar];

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
      await assentar();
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
