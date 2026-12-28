/* Adota, navegável em HTML. Controles de verdade.
 *
 * O protótipo do Figma liga tela em tela. Dentro da tela, chip de filtro, aba,
 * interruptor, dia da agenda e opção de moradia eram desenho parado. Aqui eles
 * funcionam, e sem inventar visual: a aparência de "selecionado" e a de "não
 * selecionado" já existem lado a lado no próprio arquivo, então escolher outro
 * item é copiar a pintura de um para o outro.
 *
 * Nada no Figma muda. O que muda é a cópia dos dados que vai para a tela.
 */

(function (global) {
  'use strict';

  var D = global.ADOTA;

  // --- estado -------------------------------------------------------------
  var estado = {};          // chave do grupo -> posição escolhida
  var ligados = {};         // chave do interruptor -> ligado
  var dia = null, hora = null;

  // Interruptor desligado. O Figma só tem o ligado, que é lima, então o
  // desligado vem dos tokens de superfície de cada versão.
  var TRILHO = { rosa: '#ebd6e1', clara: '#e7cfda', escura: '#3d3344' };
  var LIMA = '#d2f556';

  var DIAS = { SEG: 'segunda', TER: 'terça', QUA: 'quarta', QUI: 'quinta',
               SEX: 'sexta', 'SÁB': 'sábado', DOM: 'domingo' };

  // O que ficou escolhido na agenda da 15.2, para a confirmação da 15.3
  // repetir. Fica nulo enquanto ninguém passou pela agenda.
  var AGENDA = null;

  // Destino de cada aba da barra de baixo. A primeira aba se chama Home, não
  // Match: ela é a porta de entrada do app. A casa dela é o painel do tutor,
  // a tela 10, e não o baralho. O baralho é um lugar para onde se entra a
  // partir da home, pelo "Abrir o baralho": apontar a aba direto para ele
  // fazia quem voltava do perfil cair no meio das cartas, sem ter passado
  // pela porta. A chave é o texto desenhado no rótulo, então mexer num lado
  // sem o outro quebra a barra inteira.
  var CASA = {
    'Home': '10 · Início · Painel do tutor',
    'Processo': '15 · Processo · Etapas da adoção',
    'Doar': '16 · Doar · Apoio e prestação de contas',
    'Rolês': '17 · Rolês · Eventos perto de você',
    'Perfil': '20 · Perfil · Tutor'
  };

  // Grade de horários por dia. Não é sorteio: é uma agenda fixa, para quem
  // volta à tela encontrar o mesmo dia com os mesmos horários. null é sem vaga.
  var VAGAS = {
    SEG: { '09:00': 'Vídeo · 40 min', '10:30': null, '14:00': 'Vídeo · 40 min', '16:00': 'Presencial · 1 h', '17:30': null },
    TER: { '09:00': 'Vídeo · 40 min', '10:30': 'Vídeo · 40 min', '14:00': null, '16:00': null, '17:30': 'Vídeo · 40 min' },
    QUA: { '09:00': null, '10:30': 'Vídeo · 40 min', '14:00': 'Presencial · 1 h', '16:00': 'Vídeo · 40 min', '17:30': 'Vídeo · 40 min' },
    QUI: { '09:00': 'Vídeo · 40 min', '10:30': null, '14:00': 'Vídeo · 40 min', '16:00': null, '17:30': 'Presencial · 1 h' },
    SEX: { '09:00': null, '10:30': 'Presencial · 1 h', '14:00': 'Vídeo · 40 min', '16:00': 'Vídeo · 40 min', '17:30': null },
    'SÁB': { '09:00': 'Presencial · 1 h', '10:30': 'Presencial · 1 h', '14:00': null, '16:00': null, '17:30': null },
    SAB: { '09:00': 'Presencial · 1 h', '10:30': 'Presencial · 1 h', '14:00': null, '16:00': null, '17:30': null }
  };
  function maiuscula(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  // --- grupos -------------------------------------------------------------
  var GRUPOS = [
    { nome: 'especie',  telas: /^11(\.\d)? · Match/, re: /^Chip\/Filter$/ },
    { nome: 'tipoRole', telas: /^17 · /,             re: /^Chip\/Filter$/ },
    { nome: 'ong',      telas: /^21\.2 · /,          re: /^Chip\/Filter · / },
    { nome: 'abaDoar',  telas: /^16 · /,             re: /^aba · (Dinheiro|Itens|Voluntário)$/ },
    { nome: 'dia',      telas: /^15\.2 · /,          re: /^dia · / },
    { nome: 'hora',     telas: /^15\.2 · /,          re: /^horário · / },
    { nome: 'moradia',  telas: /^07 · /,             re: /^opção · (Casa|Apartamento|Chácara)/ },
    { nome: 'salvos',   telas: /^37 · /,             re: /^Chip\/Filter · / }
  ];

  // --- utilidades sobre a lista plana de nós -------------------------------
  function ret(a) { return { x: a.x, y: a.y, w: a.w, h: a.h }; }
  function dentro(fora, d) {
    return d.x >= fora.x - 1 && d.y >= fora.y - 1 &&
           d.x + d.w <= fora.x + fora.w + 1 && d.y + d.h <= fora.y + fora.h + 1;
  }
  // A lista é uma caminhada em profundidade, então os filhos de um nó são os
  // nós seguintes que cabem dentro dele, até aparecer um que não cabe.
  function filhos(nos, i) {
    var A = ret(nos[i][1]), out = [];
    for (var j = i + 1; j < nos.length; j++) {
      if (!dentro(A, ret(nos[j][1]))) break;
      out.push(j);
    }
    return out;
  }
  function membros(nos, re) {
    var out = [];
    for (var i = 0; i < nos.length; i++) {
      var a = nos[i][1];
      if (a.n && re.test(a.n)) out.push(i);
    }
    return out;
  }
  function clonar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  // --- cópia de aparência --------------------------------------------------
  var PINTURA = ['f', 's', 'sw', 'sa', 'ef', 'r', 'o'];
  var PINTURA_FILHO = ['f', 's', 'c', 'co', 'ef', 'o', 'seg'];

  function assinatura(a) { return JSON.stringify([a.f, a.s, a.ef]); }

  // Lima é a única cor de ação do projeto, então o item escolhido é o que
  // mostra lima. Isso vale nas três versões de cor, e separa o escolhido do
  // item indisponível, que também destoa dos outros mas não é selecionável.
  // Atenção: o campo c guarda a cor do ícone, mas também vale 1 quando o nó
  // recorta o conteúdo. Daí a conferência de tipo.
  function pareceLima(hex) {
    if (typeof hex !== 'string' || hex.charAt(0) !== '#' || hex.length < 7) return false;
    var r = parseInt(hex.substr(1, 2), 16) / 255;
    var g = parseInt(hex.substr(3, 2), 16) / 255;
    var b = parseInt(hex.substr(5, 2), 16) / 255;
    return g > 0.78 && r > 0.55 && r < g && b < 0.62;
  }
  function temLima(nos, i) {
    var f = [i].concat(filhos(nos, i));
    for (var k = 0; k < f.length; k++) {
      var a = nos[f[k]][1];
      if (a.c && pareceLima(a.c)) return true;
      if (a.f) for (var j = 0; j < a.f.length; j++)
        if (a.f[j].t === 's' && pareceLima(a.f[j].c)) return true;
    }
    return false;
  }

  // Descobre, dentro do grupo, qual item foi desenhado como selecionado, qual
  // é a aparência de não selecionado e quais estão indisponíveis.
  function padroes(nos, ms) {
    var as = ms.map(function (i) { return assinatura(nos[i][1]); });
    var conta = {};
    as.forEach(function (s) { conta[s] = (conta[s] || 0) + 1; });
    var chaves = Object.keys(conta);
    if (chaves.length < 2) return null;
    var maior = chaves[0];
    chaves.forEach(function (s) { if (conta[s] > conta[maior]) maior = s; });

    var sel = -1;
    for (var k = 0; k < ms.length; k++) {
      if (as[k] !== maior && temLima(nos, ms[k])) { sel = ms[k]; break; }
    }
    if (sel < 0) {
      // Sem lima, volta para a regra simples: o que destoa é o escolhido.
      for (var j = 0; j < ms.length; j++) if (as[j] !== maior) { sel = ms[j]; break; }
    }
    if (sel < 0) return null;

    var bloqueados = {};
    ms.forEach(function (i, k) {
      if (i !== sel && as[k] !== maior) bloqueados[i] = true;
      if (semVaga(nos, i)) bloqueados[i] = true;
    });
    return { sel: sel, off: ms[as.indexOf(maior)], selPos: ms.indexOf(sel), bloqueados: bloqueados };
  }

  // A aparência é lida ANTES de qualquer troca. Sem isso, pintar o primeiro
  // item do grupo já destruiria a referência que os seguintes vão copiar.
  function lerVisual(nos, i) {
    var A = nos[i][1], capa = {};
    PINTURA.forEach(function (k) { capa[k] = clonar(A[k]); });
    capa.filhos = filhos(nos, i).map(function (j) {
      var a = nos[j][1], c = { k: a.k };
      PINTURA_FILHO.forEach(function (p) { c[p] = clonar(a[p]); });
      return c;
    });
    return capa;
  }

  function aplicarVisual(capa, nos, para, pegar) {
    var B = pegar(para);
    PINTURA.forEach(function (k) {
      if (capa[k] === undefined) delete B[k]; else B[k] = clonar(capa[k]);
    });
    var fb = filhos(nos, para);
    var n = Math.min(capa.filhos.length, fb.length);
    for (var k = 0; k < n; k++) {
      var a = capa.filhos[k], b = pegar(fb[k]);
      PINTURA_FILHO.forEach(function (p) {
        if (a[p] === undefined) delete b[p]; else b[p] = clonar(a[p]);
      });
      if (a.k && b.k) b.k = a.k;   // o ícone do item escolhido vira o check
    }
  }

  // --- leitura de rótulo ----------------------------------------------------
  function rotuloDe(nos, i) {
    var f = filhos(nos, i);
    for (var k = 0; k < f.length; k++) {
      var a = nos[f[k]][1];
      if (a.tx) return a.tx;
    }
    return '';
  }
  function semVaga(nos, i) {
    var f = filhos(nos, i);
    for (var k = 0; k < f.length; k++) {
      var t = nos[f[k]][1].tx || '';
      if (/SEM VAGA|Sem vaga/.test(t)) return true;
    }
    return false;
  }

  // --- medida de texto ------------------------------------------------------
  // Rótulo de pílula muda de largura quando o texto muda. Sem medir, a pílula
  // fica curta demais e a palavra sai por fora, ou longa demais e sobra ar.
  var _cv = null;
  function medir(tx, ff, fst, sz, ls) {
    if (!_cv) _cv = document.createElement('canvas').getContext('2d');
    _cv.font = global.AdotaRender.peso(fst) + ' ' + sz + 'px "' + ff + '", system-ui, sans-serif';
    var w = _cv.measureText(tx).width;
    if (ls) w += (ls[0] === '%' ? sz * ls[1] / 100 : ls[1]) * tx.length;
    return Math.ceil(w);
  }
  function larguraDe(a, tx) {
    return medir(tx === undefined ? a.tx : tx, a.ff, a.fst, a.sz, a.ls);
  }

  // --- utilidades de lista --------------------------------------------------
  function grupoDe(nos, i) { return [i].concat(filhos(nos, i)); }
  function esconderGrupo(nos, i, fora) { grupoDe(nos, i).forEach(function (j) { fora[j] = true; }); }
  function moverGrupo(nos, i, dx, dy, pegar) {
    if (!dx && !dy) return;
    grupoDe(nos, i).forEach(function (j) { var b = pegar(j); b.x += dx; b.y += dy; });
  }
  function acharTexto(nos, re, dei) {
    for (var i = (dei || 0); i < nos.length; i++) {
      if (nos[i][1].tx && re.test(nos[i][1].tx)) return i;
    }
    return -1;
  }
  function trocarTx(nos, i, tx, pegar) {
    if (i < 0 || nos[i][1].tx === tx) return false;
    pegar(i).tx = tx;
    return true;
  }

  // Pílula com ícone e rótulo: o conteúdo é remedido e a borda direita fica
  // onde estava, porque essas pílulas são sempre alinhadas pela direita.
  function trocarPilula(nos, i, texto, pegar, ancora) {
    var p = nos[i][1], f = filhos(nos, i);
    var ir = -1, ii = -1;
    f.forEach(function (j) {
      if (nos[j][1].tx !== undefined && ir < 0) ir = j;
      else if (nos[j][0] === 'ico' && ii < 0) ii = j;
    });
    if (ir < 0) return false;
    var rot = nos[ir][1];
    if (rot.tx === texto) return false;
    var larg = larguraDe(rot, texto);
    var folgaEsq = rot.x - p.x, folgaDir = (p.x + p.w) - (rot.x + rot.w);
    var novaL = Math.round(folgaEsq + larg + folgaDir);
    // Pílula no canto direito de uma linha mantém a borda direita; pílula que
    // abre um bloco mantém a borda esquerda. Crescer para o lado errado joga
    // a pílula para fora do card ou abre um buraco na frente dela.
    var novoX = (ancora === 'esq') ? p.x : (p.x + p.w - novaL);
    var dx = novoX - p.x;
    var cp = pegar(i); cp.x = novoX; cp.w = novaL;
    if (ii >= 0) { var ci = pegar(ii); ci.x += dx; }
    var cr = pegar(ir); cr.x += dx; cr.w = larg; cr.tx = texto;
    return true;
  }

  // --- escolha com tique ----------------------------------------------------
  // Grupo onde o item escolhido é uma caixa de outra cor com um tique dentro.
  // Copiar a aparência filho a filho, como faz aplicarVisual, não serve aqui:
  // o escolhido tem um filho a mais, então o tique cairia em cima do rótulo
  // de quem não tem tique. E o tique precisa mudar de lugar na LISTA, não só
  // de coordenada, senão fica atrás da caixa nova e some.
  function escolhaComTique(nos, boxes, qv, pegar) {
    var fB = boxes.map(function (b) { return filhos(nos, b); });
    var check = -1, kOn = -1;
    fB.forEach(function (fs, k) {
      fs.forEach(function (j) {
        if (check < 0 && nos[j][0] === 'ico' && nos[j][1].k === 'check') { check = j; kOn = k; }
      });
    });
    var kOff = -1;
    for (var k0 = 0; k0 < boxes.length; k0++) if (k0 !== kOn) { kOff = k0; break; }
    if (kOn < 0 || kOff < 0) return nos;

    function texto(k) {
      var r = -1;
      fB[k].forEach(function (j) { if (r < 0 && nos[j][1].tx !== undefined) r = j; });
      return r;
    }
    var PIN = ['f', 's', 'sw', 'ef'];
    var capaOn = {}, capaOff = {};
    PIN.forEach(function (p) {
      capaOn[p] = clonar(nos[boxes[kOn]][1][p]);
      capaOff[p] = clonar(nos[boxes[kOff]][1][p]);
    });
    var tOn = texto(kOn), tOff = texto(kOff);
    var corOn = tOn >= 0 ? clonar(nos[tOn][1].f) : undefined;
    var corOff = tOff >= 0 ? clonar(nos[tOff][1].f) : undefined;
    var ckW = nos[check][1].w, ckDy = nos[check][1].y - nos[boxes[kOn]][1].y;
    var gap = tOn >= 0 ? (nos[tOn][1].x - (nos[check][1].x + ckW)) : 7;

    boxes.forEach(function (bi, k) {
      var capa = (k === qv) ? capaOn : capaOff;
      var b = pegar(bi);
      PIN.forEach(function (p) {
        if (capa[p] === undefined) delete b[p]; else b[p] = clonar(capa[p]);
      });
      var it = texto(k);
      if (it < 0) return;
      var ct = pegar(it);
      if ((k === qv) ? corOn : corOff) ct.f = clonar((k === qv) ? corOn : corOff);
      // O conteúdo é centrado na pílula, então ganhar ou perder o tique move
      // o rótulo. Sem recentrar, a palavra fica fora do meio.
      var cx = nos[bi][1].x + nos[bi][1].w / 2;
      var total = (k === qv) ? (ckW + gap + ct.w) : ct.w;
      ct.x = Math.round(cx - total / 2) + ((k === qv) ? ckW + gap : 0);
    });
    if (kOn === qv) return nos;

    var ck = clonar(nos[check][1]), tipo = nos[check][0];
    var alvoTx = texto(qv);
    ck.x = alvoTx >= 0 ? (nos[alvoTx][1].x - gap - ckW)
                       : Math.round(nos[boxes[qv]][1].x + 20);
    ck.y = nos[boxes[qv]][1].y + ckDy;
    var fk = fB[qv];
    var primeiro = fk.length ? fk[0] : boxes[qv];
    var saida = [];
    for (var z = 0; z < nos.length; z++) {
      if (z === primeiro) saida.push([tipo, ck]);
      if (z !== check) saida.push(nos[z]);
    }
    return saida;
  }

  // --- Doar: o que cada aba mostra -----------------------------------------
  // A tela 16 foi desenhada com a aba Dinheiro preenchida e as outras duas
  // como pílula que não mudava nada abaixo. Aqui cada aba tem a própria meta,
  // as próprias opções e o próprio registro de saída, na mesma estrutura de
  // nós: o que muda é texto, largura de barra e largura de pílula.
  var DOAR = {
    'Itens': {
      meta: ['ITENS DE OUTUBRO', '74%', '444 kg', 'de 600 kg', 0.74],
      nota: 'Item doado entra no estoque da ONG com registro de entrada. Nada é revendido.',
      repetirTitulo: 'Repetir a entrega de setembro',
      repetirTexto: 'Mesmo ponto de coleta, mesma ONG, em um toque',
      faixas: [
        ['Ração', '1 saco de 15 kg alimenta 4 cães por uma semana'],
        ['Cobertor', 'Mantém 2 filhotes aquecidos no inverno'],
        ['Remédio', 'Vermífugo e antipulgas para 6 animais'],
        ['Transporte', 'Caixa de transporte para resgate de emergência']
      ],
      impacto: 'Um saco de ração de 15 kg alimenta 4 cães resgatados por uma semana inteira.',
      cta: 'Arraste para reservar a entrega',
      secao: 'O que já entrou no estoque',
      selo: '100% CONFERIDO',
      linhas: [
        ['Ração premium 15 kg', '40 kg', 'LOTE 112-4', '22/09'],
        ['Cobertor de microfibra', '28 un', 'LOTE 108-7', '14/09'],
        ['Caixa de transporte nº 2', '6 un', 'LOTE 101-2', '02/09']
      ],
      verNota: 'VER ENTRADA',
      selo2: 'MAIS PEDIDO'
    },
    'Voluntário': {
      meta: ['TURNOS DE OUTUBRO', '63%', '38 turnos', 'de 60 turnos', 0.63],
      nota: 'Voluntário passa por triagem e assina termo de conduta antes do primeiro turno.',
      repetirTitulo: 'Repetir o turno de sábado',
      repetirTexto: 'Mesma feira, mesmo horário, em um toque',
      faixas: [
        ['Banho', 'Duas horas no sábado de manhã'],
        ['Transporte', 'Levar 1 animal à clínica, com carro próprio'],
        ['Fotos', 'Retratar 8 animais para o baralho'],
        ['Feira', 'Um turno de 4 horas na feira de adoção']
      ],
      impacto: 'Um turno de transporte leva 3 animais à clínica e libera a equipe fixa da ONG.',
      cta: 'Arraste para se candidatar',
      secao: 'Quem esteve em campo',
      selo: '100% REGISTRADO',
      linhas: [
        ['Feira do Ibirapuera', '6 h', 'TURNO 221', '22/09'],
        ['Transporte para a clínica', '3 h', 'TURNO 214', '14/09'],
        ['Banho e tosa no abrigo', '5 h', 'TURNO 203', '02/09']
      ],
      verNota: 'VER TURNO',
      selo2: 'MAIS PEDIDO'
    }
  };

  // Quanto cada faixa de dinheiro cobre. O texto de impacto e o rótulo da CTA
  // seguem a faixa escolhida, senão a tela diz R$ 80 enquanto a marca está em
  // outro valor.
  var IMPACTO = {
    'R$ 30': 'R$ 30 cobrem uma semana de ração para 1 cão resgatado.',
    'R$ 80': 'R$ 80 cobrem a vacina múltipla e o vermífugo de 2 filhotes resgatados nesta semana.',
    'R$ 150': 'R$ 150 cobrem a castração de 1 fêmea adulta, com o pós-operatório.',
    'R$ 300': 'R$ 300 cobrem um resgate de emergência, com transporte e primeiro atendimento.'
  };

  // --- Rolês: raio de busca -------------------------------------------------
  var raioKm = 15;
  var ROLE_KM = { 'Feira de adoção do Ibirapuera': 4.2,
                  'Mutirão de castração da Zona Oeste': 2.8,
                  'Arrecadação de ração e cobertores': 6.1 };
  var ROLE_TIPO = { 'Feira de adoção do Ibirapuera': 'Feira de adoção',
                    'Mutirão de castração da Zona Oeste': 'Mutirão',
                    'Arrecadação de ração e cobertores': 'Arrecadação' };

  // --- espécie dos animais da ONG ------------------------------------------
  var ESPECIE = { 'Tião': 'cao', 'Amora': 'gato', 'Pingo': 'cao', 'Jurema': 'cao',
                  'Bolinha': 'gato', 'Nuvem': 'gato', 'Chico': 'cao', 'Fubá': 'cao' };
  var FILHOTES = { 'Pingo': true, 'Fubá': true };

  // --- patch da tela --------------------------------------------------------
  function dados(nome, base) {
    var tela = base || D.telas[nome];
    if (!tela) return tela;

    var nos = tela.nos.slice();
    var copiados = {};
    function pegar(i) {
      if (!copiados[i]) { nos[i] = [nos[i][0], clonar(nos[i][1])]; copiados[i] = true; }
      return nos[i][1];
    }
    var mexeu = false;
    var alturaNova = null;

    // 1. grupos de escolha única
    GRUPOS.forEach(function (g) {
      if (!g.telas.test(nome)) return;
      var ms = membros(nos, g.re);
      if (ms.length < 2) return;
      var p = padroes(nos, ms);
      if (!p) return;
      var k = g.nome + '|' + (g.telas.source);
      if (estado[k] === undefined) estado[k] = p.selPos;
      var alvo = estado[k];
      if (alvo === p.selPos) return;
      var capaSel = lerVisual(nos, p.sel), capaOff = lerVisual(nos, p.off);
      for (var i = 0; i < ms.length; i++) {
        if (p.bloqueados[ms[i]]) continue;   // indisponível fica como está
        aplicarVisual(i === alvo ? capaSel : capaOff, nos, ms[i], pegar);
      }
      mexeu = true;
    });

    // 2. interruptores
    var sws = membros(nos, /^Form\/Switch$/);
    if (sws.length) {
      var trilho = TRILHO[(global.AdotaNav && global.AdotaNav.tema()) || 'rosa'] || TRILHO.rosa;
      sws.forEach(function (i, k) {
        var ch = nome + '|sw' + k;
        if (ligados[ch] === undefined) ligados[ch] = true;
        if (ligados[ch]) return;
        var a = pegar(i);
        a.f = [{ t: 's', c: trilho, o: 1 }];
        var f = filhos(nos, i);
        if (f.length) {
          var bo = pegar(f[0]);
          // O botão volta para a esquerda do trilho.
          bo.x = nos[i][1].x + (nos[i][1].x + nos[i][1].w - (bo.x + bo.w));
        }
        mexeu = true;
      });
    }

    // 2.2 portão dos compromissos éticos: aceitar metade não é aceitar. Com
    //     qualquer interruptor desligado a CTA fica inerte e a nota de rodapé
    //     diz o que falta, em vez de deixar o toque sumir sem explicação.
    if (/^09 · Cadastro/.test(nome) && sws.length) {
      var faltam = 0;
      sws.forEach(function (i, k) {
        if (ligados[nome + '|sw' + k] === false) faltam++;
      });
      if (faltam) {
        for (var p1 = 0; p1 < nos.length; p1++) {
          if (!/^CTA fixa · /.test(nos[p1][1].n || '')) continue;
          var fcta = filhos(nos, p1);
          pegar(p1).o = 0.45;
          fcta.forEach(function (j) { pegar(j).o = 0.45; });
          break;
        }
        for (var p2 = 0; p2 < nos.length; p2++) {
          var np = nos[p2][1];
          if (np.tx === undefined || !/^Ao concluir/.test(np.tx)) continue;
          pegar(p2).tx = faltam === 1
            ? 'Falta aceitar 1 compromisso para concluir o cadastro.'
            : 'Faltam aceitar ' + faltam + ' compromissos para concluir o cadastro.';
          break;
        }
        mexeu = true;
      }
    }

    // 2.35 a tela de escolher a versão tem que se pintar na versão escolhida.
    //      As telas de entrada são fixas de propósito, o SSO é o mesmo para
    //      todo mundo, mas esta é a exceção: aqui a tela é a própria amostra.
    //      Escolher clara e continuar vendo ameixa não demonstra nada.
    //      As três miniaturas dentro dos cartões continuam fixas, cada uma
    //      mostrando a sua versão, senão as três ficariam iguais.
    if (/^05\.8 · /.test(nome)) {
      var temaT = (global.AdotaNav && global.AdotaNav.tema()) || 'rosa';
      var PELE = {
        clara: {
          fundo: '#fbeaf1', veuO: 0.5,
          luz: [0.22, 0.14, 0.12], brilho: 0.3,
          aro: ['#1a0510', 0.1, 0.08],
          titulo: '#1a0510', subtitulo: '#5a2440',
          cartao: '#ffffff', fio: '#d3aebf',
          nomeOpcao: '#1a0510', textoOpcao: '#6e3350',
          status: '#1a0510'
        },
        escura: {
          fundo: '#0d090e', veuO: 0.72,
          luz: [0.28, 0.12, 0.08], brilho: 0.2,
          aro: ['#ffffff', 0.12, 0.09],
          titulo: '#fff7fa', subtitulo: '#c79bb0',
          cartao: '#201925', fio: '#3d3344',
          nomeOpcao: '#fff7fa', textoOpcao: '#c79bb0',
          status: '#f2e8ef'
        }
      };
      var pele = PELE[temaT];
      if (pele) {
        var solido = function (c, o) { return [{ t: 's', c: c, o: o === undefined ? 1 : o }]; };
        var opacar = function (i, o) {
          var c = pegar(i);
          if (!c.f || !c.f.length) return;
          c.f = c.f.map(function (p) { var q = clonar(p); q.o = o; return q; });
        };
        var nLuz = 0;
        for (var s1 = 0; s1 < nos.length; s1++) {
          var a1 = nos[s1][1], nm1 = a1.n || '';
          if (s1 === 0) { pegar(0).f = solido(pele.fundo); continue; }
          if (nm1 === 'luz') { opacar(s1, pele.luz[nLuz] !== undefined ? pele.luz[nLuz] : 0.15); nLuz++; continue; }
          if (nm1 === 'véu do rodapé') { opacar(s1, pele.veuO); continue; }
          if (nm1 === 'brilho do emblema') { pegar(s1).f = solido('#d2f556', pele.brilho); continue; }
          if (nm1 === 'aro') { pegar(s1).s = solido(pele.aro[0], pele.aro[1]); continue; }
          if (nm1 === 'aro interno') { pegar(s1).s = solido(pele.aro[0], pele.aro[2]); continue; }
          if (nos[s1][0] === 'status') { pegar(s1).c = pele.status; continue; }
          if (a1.tx !== undefined && /^Escolha a sua/.test(a1.tx)) { pegar(s1).f = solido(pele.titulo); continue; }
          if (a1.tx !== undefined && /^Três versões/.test(a1.tx)) { pegar(s1).f = solido(pele.subtitulo); continue; }
        }
        // Cartões das opções: fundo e fio iguais nos três, e só os dois textos
        // de cada um mudam de cor. A miniatura fica intocada.
        var OPC0 = { 'opção · Rosa': 1, 'opção · Clara': 1, 'opção · Escura': 1 };
        for (var s2 = 0; s2 < nos.length; s2++) {
          if (!OPC0[nos[s2][1].n || '']) continue;
          var fo = filhos(nos, s2);
          var co = pegar(s2);
          co.f = solido(pele.cartao);
          co.s = solido(pele.fio);
          co.sw = 1;
          co.sa = 'INSIDE';
          var txs0 = fo.filter(function (j) { return nos[j][1].tx !== undefined; });
          if (txs0[0] !== undefined) pegar(txs0[0]).f = solido(pele.nomeOpcao);
          if (txs0[1] !== undefined) pegar(txs0[1]).f = solido(pele.textoOpcao);
        }
        mexeu = true;
      }
    }

    // 2.4 escolha de versão: o tique estava desenhado fixo na opção rosa, nas
    //     duas telas. Trocar de versão mudava a tela inteira mas o tique ficava
    //     onde estava, então o anel dizia uma coisa e o tique dizia outra.
    if (/^(05\.8|20) · /.test(nome)) {
      var temaAgora = global.AdotaNav ? global.AdotaNav.tema() : 'rosa';
      var OPC = { 'opção · Rosa': 'rosa', 'opção · Clara': 'clara', 'opção · Escura': 'escura' };
      var ops = [];
      for (var o1 = 0; o1 < nos.length; o1++) {
        var qual = OPC[nos[o1][1].n || ''];
        if (qual) ops.push({ i: o1, qual: qual, a: nos[o1][1] });
      }
      if (ops.length === 3) {
        // Lado a lado (tela 20) as três opções têm que ter o mesmo topo e a
        // mesma altura. Empilhadas (tela 05.8) cada uma tem o seu topo, então
        // só nivela quando elas realmente dividem a mesma linha.
        var topoO = Math.min.apply(null, ops.map(function (p) { return p.a.y; }));
        var baseO = Math.max.apply(null, ops.map(function (p) { return p.a.y; }));
        var altO = Math.max.apply(null, ops.map(function (p) { return p.a.h; }));
        if (baseO - topoO <= 4) {
          ops.forEach(function (p) {
            if (p.a.y === topoO && p.a.h === altO) return;
            var c = pegar(p.i); c.y = topoO; c.h = altO; mexeu = true;
          });
        }

        var escolhida = ops.filter(function (p) { return p.qual === temaAgora; })[0] || ops[0];

        if (/^05\.8 · /.test(nome)) {
          // selo redondo com o tique: muda de linha, mantendo o recuo do desenho
          var iSelo = -1;
          for (var o2 = 0; o2 < nos.length; o2++) {
            if ((nos[o2][1].n || '') === 'selo · escolhido') { iSelo = o2; break; }
          }
          if (iSelo >= 0) {
            // Os filhos têm que ser lidos ANTES de mexer no pai: filhos() anda
            // pela lista enquanto o nó couber no retângulo, que já teria mudado.
            var fsel = filhos(nos, iSelo);
            var selo = nos[iSelo][1];
            var dono = ops.filter(function (p) {
              return selo.y >= p.a.y && selo.y < p.a.y + p.a.h;
            })[0] || ops[0];
            var dy = escolhida.a.y - dono.a.y;

            // A ordem da lista é a ordem de pintura. Só mudar o y deixava o
            // selo atrás do cartão da opção de baixo, e ele sumia: o bloco
            // inteiro precisa ir para depois do último filho da opção.
            var bloco = [iSelo].concat(fsel);
            var marcado = {};
            bloco.forEach(function (j) { marcado[j] = true; });
            var movido = bloco.map(function (j) {
              return [nos[j][0], clonar(nos[j][1])];
            });
            movido.forEach(function (par) { par[1].y += dy; });
            // Selo é marca de escolha, não superfície: limão com tique ameixa
            // nas três versões. Na escura o tema levava os dois para quase
            // branco e o tique sumia dentro do círculo.
            movido[0][1].f = [{ t: 's', c: '#d2f556', o: 1 }];
            for (var o4 = 1; o4 < movido.length; o4++) {
              if (movido[o4][1].k) movido[o4][1].c = '#1a0510';
            }
            // O próprio selo pode já ser filho da opção escolhida, e aí ele
            // não serve de âncora: sai da conta, senão a inserção cai num
            // índice que o laço pula e o selo some.
            var fop = filhos(nos, escolhida.i).filter(function (j) { return !marcado[j]; });
            var fimOp = fop.length ? fop[fop.length - 1] : escolhida.i;
            var saida = [];
            for (var o5 = 0; o5 < nos.length; o5++) {
              if (marcado[o5]) continue;
              saida.push(nos[o5]);
              if (o5 === fimOp) saida = saida.concat(movido);
            }
            nos = saida;
            copiados = {};   // os índices mudaram, então as cópias recomeçam
            mexeu = true;

            // O texto da linha com selo tem que ser mais estreito, senão a
            // descrição passa por baixo do círculo. Os índices mudaram, então
            // as opções são procuradas de novo na lista nova.
            var ops2 = [];
            for (var o6 = 0; o6 < nos.length; o6++) {
              var q2 = OPC[nos[o6][1].n || ''];
              if (q2) ops2.push({ i: o6, qual: q2, a: nos[o6][1] });
            }
            ops2.forEach(function (p) {
              var comSelo = p.qual === temaAgora;
              var larguraT = comSelo ? 147 : 191;
              var altaT = comSelo ? 68 : 53;
              var altaB = comSelo ? 45 : 30;
              var topoT = p.a.y + Math.round((p.a.h - altaT) / 2);
              var dentroP = filhos(nos, p.i);
              var env = null, txs = [];
              dentroP.forEach(function (j) {
                if ((nos[j][1].n || '') === 'texto' && nos[j][1].tx === undefined) env = j;
                else if (nos[j][1].tx !== undefined) txs.push(j);
              });
              if (env !== null) {
                var ce = pegar(env);
                ce.w = larguraT; ce.h = altaT; ce.y = topoT;
              }
              if (txs.length >= 2) {
                var c1 = pegar(txs[0]); c1.w = larguraT; c1.y = topoT;
                var c2 = pegar(txs[1]); c2.w = larguraT; c2.h = altaB; c2.y = topoT + 23;
              }
            });
          }
          // rótulo da CTA segue a versão escolhida
          var NOMEV = { rosa: 'rosa', clara: 'clara', escura: 'escura' };
          for (var o3 = 0; o3 < nos.length; o3++) {
            var tt = nos[o3][1];
            if (tt.tx && /^Começar com a versão /.test(tt.tx)) {
              var novoR = 'Começar com a versão ' + NOMEV[escolhida.qual];
              if (tt.tx !== novoR) { pegar(o3).tx = novoR; mexeu = true; }
            }
          }
        } else {
          // tela 20: tique de 12 px ao lado do nome, dentro do cartão escolhido
          var tique = -1, dentroDe = null;
          ops.forEach(function (p) {
            filhos(nos, p.i).forEach(function (j) {
              if (nos[j][1].k === 'check') { tique = j; dentroDe = p; }
            });
          });
          if (tique >= 0 && dentroDe) {
            var alvoTx = null, donoTx = null;
            ops.forEach(function (p) {
              filhos(nos, p.i).forEach(function (j) {
                if (nos[j][1].tx === undefined) return;
                if (p === escolhida) alvoTx = j;
                if (p === dentroDe) donoTx = j;
              });
            });
            if (alvoTx !== null) {
              var larg = larguraDe(nos[alvoTx][1], nos[alvoTx][1].tx);
              var meio = escolhida.a.x + escolhida.a.w / 2;
              var ini = meio - (17 + larg) / 2;
              var ct = pegar(tique);
              ct.x = ini;
              ct.y = nos[alvoTx][1].y + (nos[alvoTx][1].h - ct.h) / 2;
              var cx = pegar(alvoTx); cx.x = ini + 17; cx.w = larg;
              mexeu = true;
              // o nome que perdeu o tique volta para o centro do cartão
              if (donoTx !== null && donoTx !== alvoTx) {
                var lg2 = larguraDe(nos[donoTx][1], nos[donoTx][1].tx);
                var cd = pegar(donoTx);
                cd.x = dentroDe.a.x + dentroDe.a.w / 2 - lg2 / 2;
                cd.w = lg2;
              }
            }
          }
        }
      }
    }

    // 2.45 par de CTAs do cadastro: a secundária estava desenhada 10 px por
    //      cima da primária, então as duas se encostavam. E ela é ameixa quase
    //      preta, que na versão escura some dentro do fundo. Ganha respiro de
    //      12 px e um contorno na cor do próprio rótulo, que já passa no AA.
    if (/^0[6-9] · Cadastro/.test(nome)) {
      var iPrim = -1, iSec = -1;
      for (var c1 = 0; c1 < nos.length; c1++) {
        if (/^CTA fixa · /.test(nos[c1][1].n || '')) { iPrim = c1; break; }
      }
      for (var c2 = 0; c2 < nos.length; c2++) {
        var ac = nos[c2][1];
        if (c2 === iPrim || ac.n || nos[c2][0] !== 'r') continue;
        if (ac.w !== 350 || ac.h !== 60) continue;
        iSec = c2; break;
      }
      if (iPrim >= 0 && iSec >= 0) {
        var fPrim = filhos(nos, iPrim), fSec = filhos(nos, iSec);
        var corRot = null;
        fSec.forEach(function (j) {
          var b = nos[j][1];
          if (b.tx !== undefined && b.f && b.f[0] && b.f[0].c) corRot = b.f[0].c;
        });
        pegar(iSec).y -= 10;
        fSec.forEach(function (j) { pegar(j).y -= 10; });
        pegar(iPrim).y += 12;
        fPrim.forEach(function (j) { pegar(j).y += 12; });
        if (corRot) {
          var cSec = pegar(iSec);
          cSec.s = [{ t: 's', c: corRot, o: 1 }];
          cSec.sw = 1.5;
          cSec.sa = 'INSIDE';
        }
        alturaNova = (tela.h || 844) + 16;
        mexeu = true;
      }
    }

    // 2.5 agenda: cada dia tem a sua grade. O Figma desenha um dia só, então
    //     sem isto todo dia da semana oferecia exatamente os mesmos horários,
    //     com a mesma vaga faltando, o que entrega que nada ali é de verdade.
    if (/^15\.2 · /.test(nome)) {
      var mdV = membros(nos, /^dia · /), mhV = membros(nos, /^horário · /);
      var pdV = padroes(nos, mdV);
      var kdV = 'dia|' + '^15\\.2 · ', khV = 'hora|' + '^15\\.2 · ';
      var qdV = estado[kdV] !== undefined ? estado[kdV] : (pdV ? pdV.selPos : 0);
      var siglaV = (nos[mdV[qdV]][1].n || '').replace('dia · ', '').split(' ')[0];
      var grade = VAGAS[siglaV] || VAGAS.TER;

      // Os três visuais da linha saem da própria tela, já com o tema aplicado.
      var tpl = {};
      var partes = mhV.map(function (i) {
        var fs = filhos(nos, i);
        var p = { linha: i, fs: fs };
        p.ico = fs.filter(function (j) { return nos[j][0] === 'ico'; })[0];
        p.bloco = fs.filter(function (j) { return (nos[j][1].n || '') === 'bloco'; })[0];
        p.pil = fs.filter(function (j) { return /^pílula · SEM VAGA/.test(nos[j][1].n || ''); })[0];
        p.pilTx = p.pil !== undefined ? fs.filter(function (j) { return j > p.pil && nos[j][1].tx !== undefined; })[0] : undefined;
        p.txs = fs.filter(function (j) {
          return nos[j][1].tx !== undefined && j !== p.pilTx;
        });
        p.hhmm = (nos[i][1].n || '').replace('horário · ', '');
        var est = p.pil !== undefined ? 'sem'
                : (p.ico !== undefined && nos[p.ico][1].k === 'check') ? 'sel' : 'livre';
        if (!tpl[est]) {
          tpl[est] = {
            f: clonar(nos[i][1].f), ico: nos[p.ico][1].k, icoC: nos[p.ico][1].c,
            blocoW: nos[p.bloco][1].w,
            fHora: clonar(nos[p.txs[0]][1].f), fFmt: clonar(nos[p.txs[1]][1].f),
            pil: p.pil !== undefined
              ? [clonar(nos[p.pil][1]), clonar(nos[p.pilTx][1])] : null
          };
        }
        return p;
      });

      if (tpl.livre && tpl.sel && tpl.sem) {
        var livres = partes.filter(function (p) { return !!grade[p.hhmm]; });
        var escolha = estado[khV];
        if (escolha === undefined || !partes[escolha] || !grade[partes[escolha].hhmm]) {
          escolha = livres.length ? partes.indexOf(livres[0]) : -1;
          estado[khV] = escolha;
        }

        var inicioV = mhV[0];
        var ultima = partes[partes.length - 1];
        var fimV = ultima.fs.length ? ultima.fs[ultima.fs.length - 1] : ultima.linha;
        var blocoNovo = [];
        partes.forEach(function (p, k) {
          var fmt = grade[p.hhmm];
          var est = !fmt ? 'sem' : (k === escolha ? 'sel' : 'livre');
          var t = tpl[est];
          var dyPil = nos[p.linha][1].y - (tpl.sem.pil ? tpl.sem.pil[0].y : 0);

          var l = clonar(nos[p.linha][1]); l.f = clonar(t.f);
          blocoNovo.push(['r', l]);
          var ic = clonar(nos[p.ico][1]); ic.k = t.ico; ic.c = t.icoC;
          blocoNovo.push(['ico', ic]);
          var bl = clonar(nos[p.bloco][1]); bl.w = t.blocoW;
          blocoNovo.push(['r', bl]);
          var th = clonar(nos[p.txs[0]][1]); th.f = clonar(t.fHora);
          blocoNovo.push(['t', th]);
          var tf = clonar(nos[p.txs[1]][1]); tf.f = clonar(t.fFmt);
          tf.tx = fmt || 'Sem vaga'; tf.w = t.blocoW;
          blocoNovo.push(['t', tf]);
          if (est === 'sem' && tpl.sem.pil) {
            var pz = clonar(tpl.sem.pil[0]); pz.y += dyPil;
            var pt = clonar(tpl.sem.pil[1]); pt.y += dyPil;
            blocoNovo.push(['r', pz], ['t', pt]);
          }
        });
        nos = nos.slice(0, inicioV).concat(blocoNovo).concat(nos.slice(fimV + 1));
        copiados = {};
        mexeu = true;
      }

      // 2.55 respiro entre as linhas de horário. No desenho elas vêm encostadas,
      //      passo de 60 para linha de 60, folga zero, e é o que faz a lista
      //      parecer apertada e errar o toque. A Apple põe o espaçamento no
      //      mesmo nível do tamanho e recomenda cerca de 12 pt entre controles
      //      que têm caixa própria (HIG, Accessibility, Mobility).
      var mhF = membros(nos, /^horário · /);
      if (mhF.length > 1) {
        var altL = nos[mhF[0]][1].h;
        var folgaAtual = nos[mhF[1]][1].y - nos[mhF[0]][1].y - altL;
        var extra = 12 - folgaAtual;
        if (extra > 0) {
          var ultL = mhF[mhF.length - 1];
          var fUlt = filhos(nos, ultL);
          var fimY = nos[ultL][1].y + nos[ultL][1].h;
          // Captura os filhos de todas as linhas antes de mexer em qualquer uma.
          var filhosPorLinha = mhF.map(function (i) { return filhos(nos, i); });
          var marcados = {};
          mhF.forEach(function (i, k) {
            marcados[i] = true;
            filhosPorLinha[k].forEach(function (j) { marcados[j] = true; });
            if (!k) return;
            var d = k * extra;
            pegar(i).y += d;
            filhosPorLinha[k].forEach(function (j) { pegar(j).y += d; });
          });
          var desceu = (mhF.length - 1) * extra;
          for (var z = 1; z < nos.length; z++) {
            if (marcados[z]) continue;
            if (nos[z][1].y < fimY) continue;
            pegar(z).y += desceu;
          }
          pegar(0).h += desceu;
          alturaNova = (tela.h || 844) + desceu;
          mexeu = true;
        }
      }
    }

    // 2.7 cartão do mesmo grupo tem que ter o mesmo tamanho. É a heurística 4
    //     do Nielsen, consistência e padrões, e é a reclamação que mais se
    //     repete: grade 2 por 2 com uma célula mais alta, lista de etapas com
    //     a primeira linha mais baixa, dois rolês com 2 px de diferença.
    //     Balão de conversa, campo de formulário, pílula e linha de documento
    //     ficam de fora de propósito: a altura deles vem do texto.
    // `passo` saiu daqui: é linha de texto, não cartão. Na 05.5 a linha do
    // documento quebra em duas e as outras duas não, e igualar as três só
    // punha vazio dentro delas, além de esticar a tela 30 px além do Figma.
    var GRADE = /^(tile|faixa|rolê|Row\/Step|Row\/Item|monograma)$/;
    var grupos2 = {};
    nos.forEach(function (no, i) {
      var nm = no[1].n;
      if (!nm) return;
      var mm = nm.match(/^(.*?)\s*·\s*.+$/);
      if (!mm || !GRADE.test(mm[1])) return;
      (grupos2[mm[1]] = grupos2[mm[1]] || []).push(i);
    });
    Object.keys(grupos2).forEach(function (pref) {
      var ms = grupos2[pref];
      if (ms.length < 2) return;
      // Só entra quem divide a mesma largura: assim uma aba de barra inferior
      // ou um rótulo de outro tamanho não é arrastado para dentro da grade.
      var cont = {};
      ms.forEach(function (i) { cont[nos[i][1].w] = (cont[nos[i][1].w] || 0) + 1; });
      var larg = Object.keys(cont).sort(function (a, b) { return cont[b] - cont[a]; })[0];
      var itens = ms.filter(function (i) { return String(nos[i][1].w) === larg; });
      if (itens.length < 2) return;
      var alto = Math.max.apply(null, itens.map(function (i) { return nos[i][1].h; }));
      if (itens.every(function (i) { return nos[i][1].h === alto; })) return;

      itens.sort(function (a, b) { return nos[a][1].y - nos[b][1].y || nos[a][1].x - nos[b][1].x; });
      var filhosDe = {};
      itens.forEach(function (i) { filhosDe[i] = filhos(nos, i); });

      // Linhas da grade: quem divide o mesmo topo, com 6 px de tolerância.
      var linhas = [];
      itens.forEach(function (i) {
        var y = nos[i][1].y;
        var l = linhas.filter(function (r) { return Math.abs(r.y - y) <= 6; })[0];
        if (!l) { l = { y: y, itens: [] }; linhas.push(l); }
        l.y = Math.min(l.y, y);
        l.itens.push(i);
      });

      // Coluna de passos com folga constante: dá para refluir sem risco.
      var colunaLimpa = linhas.length === itens.length && linhas.length > 2;
      var folgas = [];
      for (var r = 1; r < linhas.length; r++) {
        var ant = linhas[r - 1];
        var fundo = Math.max.apply(null, ant.itens.map(function (i) { return nos[i][1].y + nos[i][1].h; }));
        folgas.push(linhas[r].y - fundo);
      }
      var folgaBase = folgas.length ? Math.min.apply(null, folgas) : 0;
      if (colunaLimpa) {
        var variou = folgas.some(function (f) { return Math.abs(f - folgas[0]) > 2; });
        if (variou) colunaLimpa = false;
      }

      var fundoVelho = Math.max.apply(null, itens.map(function (i) { return nos[i][1].y + nos[i][1].h; }));
      var mover = [];   // [índice, deslocamento]
      var fundoNovo = fundoVelho;

      if (colunaLimpa) {
        var cursor = linhas[0].y;
        linhas.forEach(function (l) {
          var i = l.itens[0];
          mover.push([i, cursor - nos[i][1].y]);
          cursor += alto + folgaBase;
        });
        fundoNovo = cursor - folgaBase;
      } else {
        // Sem refluxo: só cresce quem cabe sem encostar na linha de baixo.
        var cabe = true;
        for (var r2 = 0; r2 < linhas.length - 1; r2++) {
          if (linhas[r2].y + alto + 8 > linhas[r2 + 1].y) { cabe = false; break; }
        }
        if (!cabe) return;
        linhas.forEach(function (l) { l.itens.forEach(function (i) { mover.push([i, l.y - nos[i][1].y]); }); });
        fundoNovo = linhas[linhas.length - 1].y + alto;
      }

      mover.forEach(function (par) {
        var i = par[0], d = par[1];
        var c = pegar(i);
        c.y += d;
        c.h = alto;
        filhosDe[i].forEach(function (j) { pegar(j).y += d; });
      });

      var cresceu = fundoNovo - fundoVelho;
      if (cresceu > 0) {
        var dentro = {};
        itens.forEach(function (i) {
          dentro[i] = true;
          filhosDe[i].forEach(function (j) { dentro[j] = true; });
        });
        for (var z = 1; z < nos.length; z++) {
          if (dentro[z]) continue;
          var az = nos[z][1];
          if (az.y < fundoVelho) continue;
          if (az.w >= 390 && az.h > 400) continue;   // fundo e envelope da tela
          pegar(z).y += cresceu;
        }
        pegar(0).h += cresceu;
        alturaNova = (alturaNova || tela.h || 844) + cresceu;
      }
      mexeu = true;
    });

    // 2.8 a pilha de entrada: quatro botões do mesmo tamanho tinham três
    //     espaçamentos (10, 20 e 14), três pesos de fonte e, no de criar conta,
    //     outra família e outro corpo. Uma pilha só, uma regra só: 12 px de
    //     folga (HIG, controle com caixa), Manrope SemiBold 17 e marca de 22,
    //     com o par marca mais rótulo centrado de verdade no botão. Vem depois
    //     do 2.7 de propósito: a grade de passos reflui a tela e desmancharia
    //     a folga calculada aqui.
    if (/^05\.5 · /.test(nome)) {
      var bts = [];
      for (var e1 = 0; e1 < nos.length; e1++) {
        if (/^botão · /.test(nos[e1][1].n || '')) bts.push(e1);
      }
      if (bts.length === 4) {
        var fDe = {};
        bts.forEach(function (i) { fDe[i] = filhos(nos, i); });

        // Folga igual entre os quatro, a partir do topo do primeiro.
        var altB = nos[bts[0]][1].h, cursorB = nos[bts[0]][1].y;
        bts.forEach(function (i) {
          var d = cursorB - nos[i][1].y;
          if (d) {
            pegar(i).y += d;
            fDe[i].forEach(function (j) { pegar(j).y += d; });
          }
          cursorB += altB + 12;
        });

        bts.forEach(function (i) {
          var b = nos[i][1];
          var meioY = b.y + b.h / 2, meioX = b.x + b.w / 2;
          var tx = null, marcas = [];
          fDe[i].forEach(function (j) {
            if (nos[j][1].tx !== undefined) { if (tx === null) tx = j; }
            else if (nos[j][0] === 'ico' || nos[j][0] === 'provedor' || nos[j][0] === 'v') marcas.push(j);
          });
          if (tx === null || !marcas.length) return;

          var ct = pegar(tx);
          ct.ff = 'Manrope'; ct.fst = 'SemiBold'; ct.sz = 17;
          delete ct.ls;
          ct.h = 17;
          var larguraTx = larguraDe(ct);
          ct.w = larguraTx;

          // A marca pode ser um ícone só ou vários vetores soltos, como o G do
          // Google: o que conta é a caixa que envolve todos eles.
          var mx0 = Math.min.apply(null, marcas.map(function (j) { return nos[j][1].x; }));
          var mx1 = Math.max.apply(null, marcas.map(function (j) { return nos[j][1].x + nos[j][1].w; }));
          var my0 = Math.min.apply(null, marcas.map(function (j) { return nos[j][1].y; }));
          var my1 = Math.max.apply(null, marcas.map(function (j) { return nos[j][1].y + nos[j][1].h; }));
          var alvoM = 22, escala = alvoM / Math.max(mx1 - mx0, my1 - my0);
          var ini = meioX - (alvoM + 10 + larguraTx) / 2;
          var topoM = meioY - (my1 - my0) * escala / 2;

          marcas.forEach(function (j) {
            var cm = pegar(j);
            var rx = (cm.x - mx0) * escala, ry = (cm.y - my0) * escala;
            cm.w *= escala; cm.h *= escala;
            cm.x = ini + rx; cm.y = topoM + ry;
          });
          ct.x = ini + alvoM + 10;
          ct.y = meioY - ct.h / 2;
        });

        // Os três de provedor são o mesmo botão: mesma pastilha, sem o fio
        // cinza de marca do Google, que fazia um dos três parecer desligado.
        var fundoProv = null;
        bts.forEach(function (i) {
          if (!/Sign in with/.test(nos[i][1].n || '')) return;
          if (fundoProv === null && nos[i][1].f) fundoProv = clonar(nos[i][1].f);
          var cb = pegar(i);
          if (fundoProv) cb.f = clonar(fundoProv);
          delete cb.s;
          delete cb.sw;
        });
        mexeu = true;
      }
    }

    // 2.9 par de CTAs em qualquer tela: 12 px de folga, pela mesma régua do
    //     cadastro, e contorno na cor do rótulo quando a secundária é uma
    //     pastilha. Nas telas de match a folga vinha 10 e a pastilha escura
    //     sumia dentro da folha, que também é escura.
    (function () {
      var iCta = -1, iSec = -1;
      for (var g1 = 0; g1 < nos.length; g1++) {
        var ng = nos[g1][1].n || '';
        if (iCta < 0 && /^CTA fixa · /.test(ng)) { iCta = g1; continue; }
        if (iCta >= 0 && /^ação (secundária|terciária)$/.test(ng)) { iSec = g1; break; }
      }
      if (iCta < 0 || iSec < 0) return;
      var aC = nos[iCta][1], aS = nos[iSec][1];
      if (aS.y < aC.y) return;
      var folga = aS.y - (aC.y + aC.h);
      if (folga < 0 || folga > 30) return;
      var fSec2 = filhos(nos, iSec);
      if (folga !== 12) {
        var dS = 12 - folga;
        pegar(iSec).y += dS;
        fSec2.forEach(function (j) { pegar(j).y += dS; });
        // O que estiver abaixo da secundária desce junto.
        var fimS = aS.y + aS.h;
        var dentroS = {};
        dentroS[iSec] = true;
        fSec2.forEach(function (j) { dentroS[j] = true; });
        for (var g2 = 1; g2 < nos.length; g2++) {
          if (dentroS[g2] || nos[g2][1].y < fimS) continue;
          if (nos[g2][1].w >= 390 && nos[g2][1].h > 400) continue;
          pegar(g2).y += dS;
        }
        mexeu = true;
      }
      // Contorno só quando a secundária já é superfície: link de texto
      // continua link de texto.
      if (aS.f && aS.f.length) {
        var corS = null;
        fSec2.forEach(function (j) {
          var b = nos[j][1];
          if (b.tx !== undefined && b.f && b.f[0] && b.f[0].c) corS = b.f[0].c;
        });
        if (corS) {
          var cS = pegar(iSec);
          cS.s = [{ t: 's', c: corS, o: 1 }];
          cS.sw = 1.5;
          cS.sa = 'INSIDE';
          mexeu = true;
        }
      }
    })();

    // 2.95 o Super Match foi desenhado com o envelope 20 px mais alto que o
    //      próprio quadro, então o fim da tela ficava sem ar e a última ação
    //      encostava na borda. O envelope volta a caber e a moldura ganha os
    //      20 px de respiro que todas as outras telas têm embaixo.
    if (/^13 · /.test(nome)) {
      var ultimoY = 0;
      for (var h1 = 1; h1 < nos.length; h1++) {
        var ah = nos[h1][1];
        if (ah.w >= 390 && ah.h > 400) continue;
        ultimoY = Math.max(ultimoY, ah.y + ah.h);
      }
      // 30 px no fim, que é o espaçador que a tela tem no Figma depois da
      // última ação. O extrator descarta espaçador vazio, então ele entra aqui.
      var alvoH = Math.round(ultimoY + 30);
      pegar(0).h = alvoH;
      for (var h2 = 1; h2 < nos.length; h2++) {
        var a2 = nos[h2][1];
        if (a2.w < 390 || a2.h <= 400) continue;
        pegar(h2).h = alvoH - a2.y;
      }
      alturaNova = alvoH;
      mexeu = true;
    }

    // 3. agenda: o rótulo da CTA segue o dia e a hora escolhidos
    if (/^15\.2 · /.test(nome)) {
      var md = membros(nos, /^dia · /), mh = membros(nos, /^horário · /);
      var pd = padroes(nos, md), ph = padroes(nos, mh);
      var kd = 'dia|' + '^15\\.2 · ', kh = 'hora|' + '^15\\.2 · ';
      var qd = estado[kd] !== undefined ? estado[kd] : (pd ? pd.selPos : 0);
      var qh = estado[kh] !== undefined ? estado[kh] : (ph ? ph.selPos : 0);
      var rd = (rotuloDe(nos, md[qd]) || '').trim();
      var rh = (rotuloDe(nos, mh[qh]) || '').trim();
      var sigla = (nos[md[qd]][1].n || '').replace('dia · ', '').split(' ')[0];
      var nomeDia = DIAS[sigla] || rd.toLowerCase();
      var hhmm = (nos[mh[qh]][1].n || '').replace('horário · ', '');
      var numero = (nos[md[qd]][1].n || '').replace(/^dia · \S+\s*/, '').trim();
      // Guarda a escolha para a tela de confirmação, que não tem a agenda
      // dentro dela e precisa dizer o mesmo dia e a mesma hora.
      AGENDA = { dia: nomeDia, numero: numero, hora: hhmm, mes: '' };
      for (var i = 0; i < nos.length; i++) {
        var a = nos[i][1];
        if (!a.tx) continue;
        if (/^Horários de /.test(a.tx)) {
          AGENDA.mes = (a.tx.match(/ de ([a-zçãéêô]+)\s*$/i) || [])[1] || '';
        }
      }
      for (var i = 0; i < nos.length; i++) {
        var a = nos[i][1];
        if (!a.tx) continue;
        if (/^Confirmar /.test(a.tx)) {
          var novo = 'Confirmar ' + nomeDia + ', ' + hhmm;
          if (a.tx !== novo) { pegar(i).tx = novo; mexeu = true; }
        } else if (/^Horários de /.test(a.tx)) {
          // "Horários de terça, 13 de janeiro": o mês vem do próprio texto.
          var mes = (a.tx.match(/ de ([a-zçãéêô]+)\s*$/i) || [])[1] || '';
          var cab = 'Horários de ' + nomeDia + ', ' + numero + (mes ? ' de ' + mes : '');
          if (a.tx !== cab) { pegar(i).tx = cab; mexeu = true; }
        }
      }
    }

    // 3.1 confirmação da agenda: repete a escolha feita na 15.2. Sem escolha
    //     feita nesta sessão, fica o texto do desenho.
    if (/^15\.3 · /.test(nome) && AGENDA) {
      var titulo = maiuscula(AGENDA.dia) + ', ' + AGENDA.numero +
                   (AGENDA.mes ? ' de ' + AGENDA.mes : '') + ', às ' + AGENDA.hora;
      for (var q = 0; q < nos.length; q++) {
        var b3 = nos[q][1];
        if (b3.tx && /, às \d{1,2}:\d{2}$/.test(b3.tx) && b3.sz >= 24) {
          if (b3.tx !== titulo) { pegar(q).tx = titulo; mexeu = true; }
          break;
        }
      }
    }

    // 3.2 Doar: a aba escolhida troca o conteúdo da tela inteira, e a faixa
    //     escolhida troca o texto de impacto e o rótulo da CTA.
    if (/^16 · /.test(nome)) {
      var abas16 = membros(nos, /^aba · (Dinheiro|Itens|Voluntário)$/);
      var pa16 = padroes(nos, abas16);
      var ka16 = 'abaDoar|' + '^16 · ';
      var qa16 = estado[ka16] !== undefined ? estado[ka16] : (pa16 ? pa16.selPos : 0);
      var aba16 = (nos[abas16[qa16]][1].n || '').replace('aba · ', '');
      var cfg16 = DOAR[aba16];

      // --- conteúdo da aba ---
      if (cfg16) {
        // meta: rótulo, porcentagem, valor grande, resto e a barra
        var gb = membros(nos, /^Data\/GoalBar/)[0];
        if (gb !== undefined) {
          var fgb = filhos(nos, gb), vistos = [];
          fgb.forEach(function (j) { if (nos[j][1].tx !== undefined) vistos.push(j); });
          if (vistos[0] !== undefined) mexeu = trocarTx(nos, vistos[0], cfg16.meta[0], pegar) || mexeu;
          if (vistos[1] !== undefined) mexeu = trocarTx(nos, vistos[1], cfg16.meta[1], pegar) || mexeu;
          if (vistos[2] !== undefined) mexeu = trocarTx(nos, vistos[2], cfg16.meta[2], pegar) || mexeu;
          if (vistos[3] !== undefined) {
            // "de R$ 6.000" fica colado no valor grande, então acompanha a
            // largura dele: medido, não chutado.
            var grande = nos[vistos[2]][1], resto = nos[vistos[3]][1];
            var nl = larguraDe(grande, cfg16.meta[2]);
            var cg = pegar(vistos[2]); cg.w = nl;
            var cr16 = pegar(vistos[3]);
            cr16.x = grande.x + nl + 6;
            cr16.w = larguraDe(resto, cfg16.meta[3]);
            cr16.tx = cfg16.meta[3];
            mexeu = true;
          }
          var tri = -1;
          fgb.forEach(function (j) { if (nos[j][1].n === 'trilha' && tri < 0) tri = j; });
          if (tri >= 0) {
            var barra = -1;
            filhos(nos, tri).forEach(function (j) { if (barra < 0) barra = j; });
            if (barra < 0) {
              // A barra é irmã da trilha, não filha dela: mesmo canto, menor.
              for (var zb = tri + 1; zb < nos.length; zb++) {
                var cb = nos[zb][1];
                if (cb.y === nos[tri][1].y && cb.x === nos[tri][1].x && cb.w < nos[tri][1].w) { barra = zb; break; }
              }
            }
            if (barra >= 0) {
              pegar(barra).w = Math.round(nos[tri][1].w * cfg16.meta[4]);
              mexeu = true;
            }
          }
        }
        var iNota = acharTexto(nos, /^Adoção é sempre gratuita|^Item doado entra|^Voluntário passa por/);
        mexeu = trocarTx(nos, iNota, cfg16.nota, pegar) || mexeu;

        var iRep = acharTexto(nos, /^Repetir /);
        if (iRep >= 0) {
          mexeu = trocarTx(nos, iRep, cfg16.repetirTitulo, pegar) || mexeu;
          // o subtítulo é o texto logo abaixo, dentro da mesma caixa
          for (var zr = iRep + 1; zr < nos.length; zr++) {
            if (nos[zr][1].tx !== undefined) {
              mexeu = trocarTx(nos, zr, cfg16.repetirTexto, pegar) || mexeu;
              break;
            }
          }
        }

        var iSec = acharTexto(nos, /^Onde foi cada centavo|^O que já entrou|^Quem esteve em campo/);
        mexeu = trocarTx(nos, iSec, cfg16.secao, pegar) || mexeu;
        var pSelo = membros(nos, /^pílula · 100% /)[0];
        if (pSelo !== undefined) mexeu = trocarPilula(nos, pSelo, cfg16.selo, pegar) || mexeu;

        var notas = membros(nos, /^nota fiscal /);
        notas.forEach(function (ni, k) {
          var dados16 = cfg16.linhas[k];
          if (!dados16) return;
          var fn = filhos(nos, ni);
          var iItem = -1, iValor = -1, iNF = -1, iData = -1, iPil = -1;
          fn.forEach(function (j) {
            var b = nos[j][1];
            if (b.n === 'item') iItem = j;
            else if (b.n === 'valor') iValor = j;
            else if (b.n === 'data') iData = j;
            else if (b.n && /^pílula · /.test(b.n)) iPil = j;
            else if (b.tx && /^(NF|LOTE|TURNO) /.test(b.tx)) iNF = j;
          });
          if (iItem >= 0) {
            var ci2 = pegar(iItem); ci2.tx = dados16[0];
            ci2.w = larguraDe(nos[iItem][1], dados16[0]);
            mexeu = true;
          }
          if (iValor >= 0) {
            // o valor é alinhado pela direita: a caixa cresce para a esquerda
            var v16 = nos[iValor][1], dir = v16.x + v16.w;
            var lv = larguraDe(v16, dados16[1]);
            var cv16 = pegar(iValor); cv16.tx = dados16[1]; cv16.w = lv; cv16.x = dir - lv;
            mexeu = true;
          }
          if (iNF >= 0) {
            var nf = nos[iNF][1];
            var cnf = pegar(iNF); cnf.tx = dados16[2]; cnf.w = larguraDe(nf, dados16[2]);
            mexeu = true;
          }
          if (iData >= 0) mexeu = trocarTx(nos, iData, dados16[3], pegar) || mexeu;
          if (iPil >= 0) mexeu = trocarPilula(nos, iPil, cfg16.verNota, pegar) || mexeu;
        });
      }

      // --- faixa escolhida ---
      var fx16 = membros(nos, /^faixa · /);
      if (fx16.length >= 2) {
        var kv16 = 'valorDoar|' + aba16;
        if (estado[kv16] === undefined) estado[kv16] = 1;
        var qv16 = Math.min(estado[kv16], fx16.length - 1);
        // Os filhos são lidos AGORA, antes de qualquer mudança. O tique de
        // escolhido muda de caixa mais abaixo, e filhos() anda pela ordem da
        // lista: depois que o tique sai, a caixa de origem perde os filhos
        // seguintes e os textos dela nunca seriam trocados.
        var fFx = fx16.map(function (bi) { return filhos(nos, bi); });
        var capaOn = {}, capaOff = {};
        ['f', 's', 'sw', 'ef'].forEach(function (p) {
          capaOn[p] = clonar(nos[fx16[1]][1][p]);
          capaOff[p] = clonar(nos[fx16[0]][1][p]);
        });
        // Papel de cada filho da faixa, lido pela posição na lista: o rótulo
        // grande, a descrição, o tique e a pílula de destaque.
        function papeis(k) {
          var r = { val: -1, desc: -1, check: -1, pil: -1 };
          fFx[k].forEach(function (j) {
            var b = nos[j][1];
            if (b.n === 'valor') r.val = j;
            else if (nos[j][0] === 'ico' && b.k === 'check') r.check = j;
            else if (b.n && /^pílula · /.test(b.n)) r.pil = j;
            else if (b.tx !== undefined && r.desc < 0 && b.sz <= 12 &&
                     !(b.n && /rótulo/.test(b.n))) r.desc = j;
          });
          return r;
        }
        var pap = fx16.map(function (_, k) { return papeis(k); });

        // A caixa escolhida é escura e a não escolhida é clara, então a cor do
        // texto tem que viajar junto com a cor da caixa. Sem isso a faixa que
        // acabou de ser escolhida fica com texto escuro sobre fundo escuro.
        var txOn = { val: clonar(nos[pap[1].val][1].f),
                     desc: pap[1].desc >= 0 ? clonar(nos[pap[1].desc][1].f) : undefined };
        var txOff = { val: clonar(nos[pap[0].val][1].f),
                      desc: pap[0].desc >= 0 ? clonar(nos[pap[0].desc][1].f) : undefined };

        fx16.forEach(function (bi, k) {
          var capa = (k === qv16) ? capaOn : capaOff;
          var cor = (k === qv16) ? txOn : txOff;
          var b16 = pegar(bi);
          ['f', 's', 'sw', 'ef'].forEach(function (p) {
            if (capa[p] === undefined) delete b16[p]; else b16[p] = clonar(capa[p]);
          });
          if (pap[k].val >= 0 && cor.val) pegar(pap[k].val).f = clonar(cor.val);
          if (pap[k].desc >= 0 && cor.desc) pegar(pap[k].desc).f = clonar(cor.desc);
        });

        // textos de cada faixa, quando a aba traz os próprios
        if (cfg16) {
          fx16.forEach(function (bi, k) {
            var par = cfg16.faixas[k];
            if (!par) return;
            var iVal = pap[k].val, iDesc = pap[k].desc;
            if (iVal >= 0) {
              // "R$ 30" cabe folgado; "Transporte" no mesmo corpo encosta no
              // tique de escolhido. O corpo cede até caber, não o contrário.
              var av = nos[iVal][1], cxv = nos[bi][1];
              var disp = cxv.x + cxv.w - av.x - 16 - (k === qv16 ? 26 : 0);
              var szv = av.sz, lgv = medir(par[0], av.ff, av.fst, szv, av.ls);
              while (lgv > disp && szv > 17) {
                szv -= 1;
                lgv = medir(par[0], av.ff, av.fst, szv, av.ls);
              }
              var cvv = pegar(iVal);
              cvv.tx = par[0]; cvv.w = Math.ceil(lgv); cvv.sz = szv;
            }
            if (iDesc >= 0) mexeu = trocarTx(nos, iDesc, par[1], pegar) || mexeu;
            // "MAIS ESCOLHIDO" é verdade para dinheiro; item e turno pedem a
            // própria palavra, senão a pílula mente sobre o que está medindo.
            if (cfg16.selo2 && pap[k].pil >= 0) {
              mexeu = trocarPilula(nos, pap[k].pil, cfg16.selo2, pegar, 'esq') || mexeu;
            }
          });
        }

        // impacto e CTA seguem a escolha
        var rotFx = pap[qv16].val >= 0 ? (nos[pap[qv16].val][1].tx || '') : '';
        var imp = cfg16 ? cfg16.impacto : (IMPACTO[rotFx] || IMPACTO['R$ 80']);
        var iImp = acharTexto(nos, /cobrem |cobre |Um saco de ração|Um turno de transporte/);
        mexeu = trocarTx(nos, iImp, imp, pegar) || mexeu;

        var iCta = acharTexto(nos, /^Arraste para /);
        var rotCta = cfg16 ? cfg16.cta : ('Arraste para doar ' + rotFx + ' no Pix');
        if (iCta >= 0) {
          var cta16 = nos[iCta][1];
          var cc16 = pegar(iCta); cc16.tx = rotCta; cc16.w = larguraDe(cta16, rotCta);
        }
        mexeu = true;

        // O tique de escolhido muda de caixa por último, e mudando de lugar na
        // LISTA, não só de coordenada: a lista é a ordem de pintura, então um
        // tique que só anda fica atrás da caixa nova e some. Depois daqui os
        // índices mudaram, então nada mais pode usar pegar().
        var iCheck = -1, boxCheck = -1;
        pap.forEach(function (r, k) {
          if (iCheck < 0 && r.check >= 0) { iCheck = r.check; boxCheck = fx16[k]; }
        });
        if (iCheck >= 0 && boxCheck !== fx16[qv16]) {
          var ck = clonar(nos[iCheck][1]), tipoCk = nos[iCheck][0];
          var vel = nos[boxCheck][1], nov = nos[fx16[qv16]][1];
          ck.x = nov.x + (ck.x - vel.x);
          ck.y = nov.y + (ck.y - vel.y);
          var fk = fFx[qv16];
          var ultimo = fk.length ? fk[fk.length - 1] : fx16[qv16];
          var novaLista = [];
          for (var zk = 0; zk < nos.length; zk++) {
            if (zk !== iCheck) novaLista.push(nos[zk]);
            if (zk === ultimo) novaLista.push([tipoCk, ck]);
          }
          nos = novaLista;
        }
      }
    }

    // 3.25 faixa de renda do cadastro: a pílula escolhida leva o tique junto
    if (/^08 · /.test(nome)) {
      var fr = membros(nos, /^faixa · /);
      if (fr.length >= 2) {
        var kr = 'renda|' + '^08 · ';
        if (estado[kr] === undefined) {
          estado[kr] = 0;
          fr.forEach(function (bi, k) {
            filhos(nos, bi).forEach(function (j) {
              if (nos[j][0] === 'ico' && nos[j][1].k === 'check') estado[kr] = k;
            });
          });
        }
        nos = escolhaComTique(nos, fr, Math.min(estado[kr], fr.length - 1), pegar);
        mexeu = true;
      }
    }

    // 3.3 Rolês: o raio e o tipo escolhidos mandam na lista de eventos
    if (/^17 · /.test(nome)) {
      // a marca do raio acompanha o valor
      var tr17 = membros(nos, /^trilha do raio$/)[0];
      if (tr17 !== undefined) {
        var tA = nos[tr17][1];
        var frac = (raioKm - 2) / 48;
        var barra17 = -1, bolha17 = -1;
        for (var z17 = tr17 + 1; z17 < nos.length; z17++) {
          var c17 = nos[z17][1];
          if (barra17 < 0 && c17.y === tA.y && c17.x === tA.x && c17.w < tA.w) { barra17 = z17; continue; }
          if (bolha17 < 0 && nos[z17][0] === 'e' && Math.abs(c17.y + c17.h / 2 - (tA.y + tA.h / 2)) < 3) { bolha17 = z17; break; }
          if (c17.y > tA.y + 30) break;
        }
        if (barra17 >= 0) { pegar(barra17).w = Math.max(6, Math.round(tA.w * frac)); mexeu = true; }
        if (bolha17 >= 0) {
          var bo = nos[bolha17][1];
          pegar(bolha17).x = Math.round(tA.x + tA.w * frac - bo.w / 2);
          mexeu = true;
        }
        var iRaio = -1;
        membros(nos, /^raio$/).forEach(function (j) { if (iRaio < 0) iRaio = j; });
        if (iRaio >= 0) {
          var rr = nos[iRaio][1], txt = raioKm + ' km';
          var lr = larguraDe(rr, txt), dirR = rr.x + rr.w;
          var crr = pegar(iRaio); crr.tx = txt; crr.w = lr; crr.x = dirR - lr;
          mexeu = true;
        }
        var pKm = membros(nos, /^pílula · \d+ KM$/)[0];
        if (pKm !== undefined) mexeu = trocarPilula(nos, pKm, raioKm + ' KM', pegar) || mexeu;
      }

      // tipo escolhido
      var chips17 = membros(nos, /^Chip\/Filter$/);
      var pc17 = padroes(nos, chips17);
      var kt17 = 'tipoRole|' + '^17 · ';
      var qt17 = estado[kt17] !== undefined ? estado[kt17] : (pc17 ? pc17.selPos : 0);
      var tipo17 = (rotuloDe(nos, chips17[qt17]) || 'Todos').trim();

      var cards = membros(nos, /^rolê · /);
      var fica17 = [], fora17 = {};
      cards.forEach(function (i) {
        var an = (nos[i][1].n || '').replace('rolê · ', '');
        var km = ROLE_KM[an], tp = ROLE_TIPO[an];
        var ok = (km === undefined || km <= raioKm) &&
                 (tipo17 === 'Todos' || tp === tipo17);
        if (ok) fica17.push(i); else esconderGrupo(nos, i, fora17);
      });
      if (fica17.length !== cards.length) {
        var y17 = nos[cards[0]][1].y;
        fica17.forEach(function (i) {
          moverGrupo(nos, i, 0, y17 - nos[i][1].y, pegar);
          y17 += nos[i][1].h + 12;
        });
        nos = nos.filter(function (_, i) { return !fora17[i]; });
        mexeu = true;
      }
      // o contador do mês e os contadores dos chips contam o que sobrou
      var qtd = fica17.length;
      var iCont = acharTexto(nos, /rolês? neste mês$/);
      mexeu = trocarTx(nos, iCont, qtd + (qtd === 1 ? ' rolê neste mês' : ' rolês neste mês'), pegar) || mexeu;
      var noRaio = cards.filter(function (i) {
        var an = (nos[i] && nos[i][1].n || '').replace('rolê · ', '');
        return ROLE_KM[an] === undefined || ROLE_KM[an] <= raioKm;
      });
      membros(nos, /^Chip\/Filter$/).forEach(function (ci) {
        var rot = (rotuloDe(nos, ci) || '').trim();
        var n17 = 0;
        for (var an in ROLE_TIPO) {
          if (ROLE_KM[an] !== undefined && ROLE_KM[an] > raioKm) continue;
          if (rot === 'Todos' || ROLE_TIPO[an] === rot) n17++;
        }
        var iC = -1;
        filhos(nos, ci).forEach(function (j) { if (nos[j][1].n === 'contador') iC = j; });
        if (iC >= 0 && nos[iC][1].tx !== String(n17)) {
          var cc17 = pegar(iC); cc17.tx = String(n17);
          cc17.w = larguraDe(nos[iC][1], String(n17));
          mexeu = true;
        }
      });
      if (!fica17.length) {
        // Sem evento no raio, o texto da seção explica em vez de deixar branco.
        mexeu = trocarTx(nos, iCont, 'Nenhum rolê neste raio', pegar) || mexeu;
      }
    }

    // 4. salvar: o marcador fica lima quando o animal está na lista
    if (/^11(\.\d)? · Match/.test(nome) && global.AdotaBaralho) {
      var vivo = global.AdotaBaralho.estaSalvo();
      if (vivo) {
        for (var j = 0; j < nos.length; j++) {
          if (nos[j][1].k === 'bookmark') { pegar(j).c = LIMA; mexeu = true; break; }
        }
      }
    }

    // 5. filtro da ONG: esconde quem não é do filtro e reencaixa a grade
    if (/^21\.2 · /.test(nome)) {
      var chips = membros(nos, /^Chip\/Filter · /);
      var pc = padroes(nos, chips);
      var kc = 'ong|' + '^21\\.2 · ';
      var qc = estado[kc] !== undefined ? estado[kc] : (pc ? pc.selPos : 0);
      var qual = (nos[chips[qc]][1].n || '').replace('Chip/Filter · ', '');
      if (qual !== 'Todos') {
        var tiles = membros(nos, /^animal · /);
        var fora = {};
        var fica = [];
        tiles.forEach(function (i) {
          var an = (nos[i][1].n || '').replace('animal · ', '');
          var ok = qual === 'Cães' ? ESPECIE[an] === 'cao'
                 : qual === 'Gatos' ? ESPECIE[an] === 'gato'
                 : qual === 'Filhotes' ? !!FILHOTES[an] : true;
          if (ok) fica.push(i); else {
            fora[i] = true;
            filhos(nos, i).forEach(function (j) { fora[j] = true; });
          }
        });
        if (fica.length) {
          var x0 = nos[tiles[0]][1].x, x1 = nos[tiles[1]][1].x;
          var y0 = nos[tiles[0]][1].y, alt = nos[tiles[2]][1].y - y0;
          fica.forEach(function (i, k) {
            var nx = (k % 2 === 0) ? x0 : x1;
            var ny = y0 + Math.floor(k / 2) * alt;
            var dx = nx - nos[i][1].x, dy = ny - nos[i][1].y;
            if (!dx && !dy) return;
            var grupo = [i].concat(filhos(nos, i));
            grupo.forEach(function (j) { var b = pegar(j); b.x += dx; b.y += dy; });
          });
          // O contador do topo passa a contar o que está na lista.
          var substantivo = qual === 'Cães' ? (fica.length === 1 ? 'cão' : 'cães')
                          : qual === 'Gatos' ? (fica.length === 1 ? 'gato' : 'gatos')
                          : (fica.length === 1 ? 'filhote' : 'filhotes');
          for (var ic = 0; ic < nos.length; ic++) {
            var ac = nos[ic][1];
            if (ac.tx && /^\d+ (animais|animal|cães|cão|gatos|gato|filhotes|filhote) esperando/.test(ac.tx)) {
              pegar(ic).tx = fica.length + ' ' + substantivo + ' esperando';
              break;
            }
          }
          nos = nos.filter(function (_, i) { return !fora[i]; });
          mexeu = true;
        }
      }
    }

    // 6. animais salvos: a tela 37 mostra o que a pessoa de fato guardou no
    // baralho, não os oito exemplos que o Figma desenhou.
    if (/^37 · /.test(nome) && global.AdotaBaralho) {
      var lista = global.AdotaBaralho.salvosLista();
      var chips37 = membros(nos, /^Chip\/Filter · /);
      var p37 = padroes(nos, chips37);
      var k37 = 'salvos|' + '^37 · ';
      var q37 = estado[k37] !== undefined ? estado[k37] : (p37 ? p37.selPos : 0);
      var filtro37 = (nos[chips37[q37]][1].n || '').replace('Chip/Filter · ', '');
      if (filtro37 !== 'Todos') {
        lista = lista.filter(function (an) {
          return filtro37 === 'Cães' ? an.esp === 'cao'
               : filtro37 === 'Gatos' ? an.esp === 'gato'
               : filtro37 === 'Filhotes' ? /mes(es)?$/.test(an.idade) : true;
        });
      }

      var tiles37 = membros(nos, /^animal · /);
      var linhas37 = membros(nos, /^linha de animais$/);
      var fora37 = {};

      tiles37.forEach(function (i, k) {
        var an = lista[k];
        if (!an) { esconderGrupo(nos, i, fora37); return; }
        pegar(i).n = 'animal · ' + an.nome;
        var fs = filhos(nos, i);
        fs.forEach(function (j) {
          var a = nos[j][1];
          if (a.f && a.f.length && a.f[0].t === 'i') {
            var cf = pegar(j);
            cf.f = cf.f.map(function (q) { return q.t === 'i' ? { t: 'i', h: an.foto, m: q.m } : q; });
          }
        });
        var iPil = fs.filter(function (j) { return /^pílula · /.test(nos[j][1].n || ''); })[0];
        if (iPil !== undefined) {
          trocarPilula(nos, iPil, an.pct + '%', pegar, 'esq');
          pegar(iPil).n = 'pílula · ' + an.pct + '%';
        }
        // Os dois últimos textos do bloco: nome em cima, detalhe embaixo. O
        // texto da pílula fica de fora, porque é filho dela e já foi trocado.
        var daPilula = iPil !== undefined ? filhos(nos, iPil) : [];
        var txts = fs.filter(function (j) {
          return nos[j][1].tx !== undefined && daPilula.indexOf(j) < 0 && j !== iPil;
        });
        if (txts.length >= 2) {
          var iNome = txts[txts.length - 2], iDet = txts[txts.length - 1];
          trocarTx(nos, iNome, an.nome, pegar);
          pegar(iNome).w = larguraDe(nos[iNome][1], an.nome);
          var porte = an.ficha.match(/Porte ([A-Za-zÀ-ÿ]+)/);
          var detalhe = an.idade + ' · ' + (an.esp === 'gato'
            ? (an.art === 'a' ? 'gata' : 'gato')
            : (porte ? 'porte ' + porte[1].toLowerCase() : (an.art === 'a' ? 'cadela' : 'cão')));
          trocarTx(nos, iDet, detalhe, pegar);
        }
        mexeu = true;
      });

      // Linha sem nenhum bloco sai inteira, junto com o espaço dela.
      linhas37.forEach(function (i) {
        var dentroDela = filhos(nos, i).filter(function (j) {
          return /^animal · /.test(nos[j][1].n || '');
        });
        if (dentroDela.length && dentroDela.some(function (j) { return !fora37[j]; })) return;
        esconderGrupo(nos, i, fora37);
        // O espaçador logo acima da linha também some.
        var ant = i - 1;
        if (ant > 0 && nos[ant][1].tx === undefined && !nos[ant][1].n &&
            nos[ant][1].w === 350 && nos[ant][1].h <= 16) fora37[ant] = true;
      });

      var iCont37 = acharTexto(nos, /animais salvos|animal salvo|Nenhum animal/);
      if (iCont37 >= 0) {
        trocarTx(nos, iCont37, lista.length === 0 ? 'Nenhum animal salvo ainda'
          : lista.length === 1 ? '1 animal salvo'
          : lista.length + ' animais salvos', pegar);
      }
      if (Object.keys(fora37).length) {
        nos = nos.filter(function (_, i) { return !fora37[i]; });
        mexeu = true;
      }
      // A tela foi desenhada para oito blocos. Com menos, ela encolhe, senão
      // sobra meia tela de degradê embaixo do último animal.
      var fundo37 = 0;
      for (var z = 1; z < nos.length; z++) {
        var az = nos[z][1];
        if ((az.n || '') === 'conteúdo') continue;
        fundo37 = Math.max(fundo37, az.y + az.h);
      }
      alturaNova = Math.max(844, Math.round(fundo37) + 40);
      if (alturaNova < tela.h) {
        for (var z2 = 0; z2 < nos.length; z2++) {
          var nz = nos[z2][1].n || '';
          if (nz === 'conteúdo') { pegar(z2).h = alturaNova - nos[z2][1].y; }
          else if (z2 === 0) { pegar(z2).h = alturaNova; }
        }
        mexeu = true;
      } else alturaNova = null;
    }

    if (!mexeu) return tela;
    return { h: alturaNova || tela.h, nos: nos };
  }

  // --- áreas de toque -------------------------------------------------------
  // base é a tela já ajustada pelo baralho e por dados(), porque o filtro da
  // ONG move os cards de lugar e a área de toque tem que seguir o que está na
  // tela, não o desenho original.
  function colar(telaEl, nome, base, remontar) {
    base = base || D.telas[nome];
    if (!base) return;
    var nos = base.nos;

    function area(x, y, w, h, fn, marca) {
      var a = document.createElement('div');
      a.className = 'alvo';
      a.style.left = x + 'px';
      a.style.top = y + 'px';
      a.style.width = w + 'px';
      a.style.height = h + 'px';
      if (marca) a.setAttribute('data-vivo', marca);
      telaEl.appendChild(a);
      global.AdotaAnim.prepararToque(a, fn);
      return a;
    }

    // grupos
    GRUPOS.forEach(function (g) {
      if (!g.telas.test(nome)) return;
      var ms = membros(nos, g.re);
      if (ms.length < 2) return;
      var k = g.nome + '|' + (g.telas.source);
      var p = padroes(nos, ms);
      var escolhido = estado[k] !== undefined ? estado[k] : (p ? p.selPos : 0);
      ms.forEach(function (i, pos) {
        if (p && p.bloqueados[i]) return;   // dia cheio ou horário sem vaga
        var a = nos[i][1];
        var al = area(a.x, a.y, a.w, a.h, function () {
          if (estado[k] === pos) return;
          estado[k] = pos;
          if (g.nome === 'especie' && global.AdotaBaralho) {
            var r = rotuloDe(nos, i);
            global.AdotaBaralho.trocarFiltro(/CÃES/.test(r) ? 'cao' : /GATOS/.test(r) ? 'gato' : 'tudo');
          }
          remontar();
        }, g.nome);
        if (pos === escolhido) al.setAttribute('data-escolhido', '1');
      });
    });

    // interruptores
    membros(nos, /^Form\/Switch$/).forEach(function (i, k) {
      var a = nos[i][1];
      var ch = nome + '|sw' + k;
      // Alvo de 44 de altura, que é o mínimo de toque, centrado no trilho.
      var al = area(a.x - 6, a.y - 10, a.w + 12, 44, function () {
        ligados[ch] = ligados[ch] === undefined ? false : !ligados[ch];
        remontar();
      }, 'switch');
      al.setAttribute('data-escolhido', ligados[ch] === false ? '0' : '1');
    });

    // barra de abas: o Figma desenhou só a aba escolhida como quadro, as
    // outras quatro são ícone solto com rótulo. Sem alvo, quem entrava no
    // perfil não saía mais de lá. A coluna de cada aba sai do próprio rótulo.
    var iNav = -1;
    for (var n1 = 0; n1 < nos.length; n1++) {
      if ((nos[n1][1].n || '') === 'Nav/TabBar') { iNav = n1; break; }
    }
    if (iNav >= 0) {
      var nav = nos[iNav][1];
      var dentro = filhos(nos, iNav);
      dentro.forEach(function (j) {
        var t = nos[j][1];
        if (t.tx === undefined) return;
        var destino = CASA[String(t.tx).trim()];
        if (!destino) return;
        var al = area(t.x - 4, nav.y + 4, t.w + 8, nav.h - 8, function () {
          if (global.AdotaNav.telaAtual() === destino) return;
          global.AdotaNav.ir(destino, 'SMART_ANIMATE', 260);
        }, 'aba');
        al.setAttribute('data-aba', String(t.tx).trim());
      });
    }

    // barra de ações do baralho: salvar, passar, curtir e super match. Os três
    // últimos também não tinham ligação no Figma, então o coração não fazia
    // nada. O alvo sai do ícone, não do quadro, porque nem todos têm quadro.
    if (/^11(\.\d)? · Match/.test(nome) && global.AdotaBaralho) {
      var ACAO = {
        bookmark: ['salvar', function () { global.AdotaBaralho.salvar(); remontar(); }],
        close: ['passar', function () { global.AdotaNav.acaoBaralho('passar'); }],
        heart: ['curtir', function () { global.AdotaNav.acaoBaralho('curtir'); }],
        zap: ['super', function () { global.AdotaNav.acaoBaralho('super'); }]
      };
      var iBar = -1;
      for (var n2 = 0; n2 < nos.length; n2++) {
        if (/^Match\/ActionBar/.test(nos[n2][1].n || '')) { iBar = n2; break; }
      }
      if (iBar >= 0) {
        filhos(nos, iBar).forEach(function (j) {
          var ic = nos[j][1];
          var cfg = ACAO[ic.k];
          if (!cfg) return;
          area(ic.x + ic.w / 2 - 26, ic.y + ic.h / 2 - 26, 52, 52, cfg[1], cfg[0]);
        });
      }
    }

    // faixa de renda do cadastro
    if (/^08 · /.test(nome)) {
      membros(nos, /^faixa · /).forEach(function (i, pos) {
        var a = nos[i][1];
        area(a.x, a.y - 4, a.w, a.h + 8, function () {
          var k = 'renda|' + '^08 · ';
          if (estado[k] === pos) return;
          estado[k] = pos;
          remontar();
        }, 'renda');
      });
    }

    // painel do tutor: atalho e recomendado levam para onde prometem
    if (/^10 · /.test(nome)) {
      var DESTINO = {
        'Retomar processo': '15 · Processo · Etapas da adoção',
        'Doar agora': '16 · Doar · Apoio e prestação de contas',
        'Rolês perto': '17 · Rolês · Eventos perto de você',
        'Sua reputação': '20 · Perfil · Tutor'
      };
      membros(nos, /^atalho · /).forEach(function (i) {
        var a = nos[i][1];
        var alvoNome = DESTINO[(a.n || '').replace('atalho · ', '')];
        if (!alvoNome) return;
        area(a.x, a.y, a.w, a.h, function () {
          global.AdotaNav.ir(alvoNome, 'SMART_ANIMATE', 320);
        }, 'atalho');
      });
      membros(nos, /^recomendado · /).forEach(function (i) {
        var a = nos[i][1];
        var an = (a.n || '').replace('recomendado · ', '');
        area(a.x, a.y, a.w, a.h, function () {
          if (global.AdotaBaralho) global.AdotaBaralho.irPara(an);
          global.AdotaNav.ir('11 · Match · Descoberta · Manguito', 'SMART_ANIMATE', 320);
        }, 'recomendado');
      });
    }

    // faixas de doação: escolher uma troca o impacto e o rótulo da CTA
    if (/^16 · /.test(nome)) {
      var abas16c = membros(nos, /^aba · (Dinheiro|Itens|Voluntário)$/);
      var pa16c = padroes(nos, abas16c);
      var ka16c = 'abaDoar|' + '^16 · ';
      var qa16c = estado[ka16c] !== undefined ? estado[ka16c] : (pa16c ? pa16c.selPos : 0);
      var aba16c = (nos[abas16c[qa16c]][1].n || '').replace('aba · ', '');
      membros(nos, /^faixa · /).forEach(function (i, pos) {
        var a = nos[i][1];
        area(a.x, a.y, a.w, a.h, function () {
          var k = 'valorDoar|' + aba16c;
          if (estado[k] === pos) return;
          estado[k] = pos;
          remontar();
        }, 'faixa');
      });
    }

    // raio de busca: o trilho é arrastável e a lista obedece ao soltar
    if (/^17 · /.test(nome)) {
      var tr = membros(nos, /^trilha do raio$/)[0];
      if (tr !== undefined) {
        var tA = nos[tr][1];
        // Área própria, sem passar por prepararToque: aqui o gesto é arraste,
        // não toque, e o retorno de toque atrapalharia o acompanhamento.
        var elArr = document.createElement('div');
        elArr.className = 'alvo';
        elArr.style.left = (tA.x - 16) + 'px';
        elArr.style.top = (tA.y - 20) + 'px';
        elArr.style.width = (tA.w + 32) + 'px';
        elArr.style.height = '48px';
        elArr.setAttribute('data-vivo', 'raio');
        telaEl.appendChild(elArr);
        arrastarRaio(telaEl, nos, tr, elArr, remontar);
      }
    }

    // salvos vazio: em vez de uma tela em branco, o caminho de volta ao
    // baralho, que é a única coisa que resolve a falta.
    if (/^37 · /.test(nome) && global.AdotaBaralho &&
        !membros(nos, /^animal · /).length) {
      var corTexto = '#fff7fa';
      var iTopo = acharTexto(nos, /Nenhum animal/);
      if (iTopo >= 0 && nos[iTopo][1].f && nos[iTopo][1].f[0]) corTexto = nos[iTopo][1].f[0].c;
      var vazio = document.createElement('div');
      vazio.className = 'vazio-salvos';
      vazio.style.left = '20px';
      vazio.style.top = '206px';
      vazio.style.width = '350px';
      vazio.style.color = corTexto;
      vazio.style.borderColor = corTexto.length === 7 ? corTexto + '33' : corTexto;
      vazio.innerHTML = '<p>Toque no marcador enquanto conhece um animal no ' +
        'baralho. Ele fica guardado aqui para você voltar depois.</p>';
      var bt = document.createElement('button');
      bt.type = 'button';
      bt.textContent = 'Abrir o baralho';
      vazio.appendChild(bt);
      telaEl.appendChild(vazio);
      bt.addEventListener('click', function () {
        global.AdotaNav.ir('11 · Match · Descoberta · Manguito', 'SMART_ANIMATE', 320);
      });
    }

    // cards de animal da ONG e dos salvos levam o baralho até aquele animal
    if (/^(21(\.2)?|37) · /.test(nome) && global.AdotaBaralho) {
      membros(nos, /^animal · /).forEach(function (i) {
        var an = (nos[i][1].n || '').replace('animal · ', '');
        var a = nos[i][1];
        // O Figma também ligou o cartão, para um destino fixo. Dois alvos
        // empilhados no mesmo retângulo davam dois rótulos iguais no leitor de
        // tela e um destino que ignorava qual animal foi tocado.
        var antigos = telaEl.querySelectorAll('.alvo');
        for (var q = 0; q < antigos.length; q++) {
          var s = antigos[q].style;
          if (parseFloat(s.left) === a.x && parseFloat(s.top) === a.y &&
              parseFloat(s.width) === a.w && parseFloat(s.height) === a.h) {
            antigos[q].parentNode.removeChild(antigos[q]);
          }
        }
        area(a.x, a.y, a.w, a.h, function () {
          global.AdotaBaralho.irPara(an);
          global.AdotaNav.ir('11 · Match · Descoberta · Manguito', 'SMART_ANIMATE', 320);
        }, 'animal');
      });
    }
  }

  // --- arrastar o raio de busca ---------------------------------------------
  // Durante o arraste a tela NÃO é remontada: remontar troca os elementos e o
  // dedo perde o que estava segurando. O desenho muda direto no DOM, e a tela
  // só é remontada quando o dedo sai, que é quando a lista de rolês muda.
  function acharEl(telaEl, a) {
    if (!a) return null;
    var todos = telaEl.querySelectorAll('.no');
    for (var i = 0; i < todos.length; i++) {
      var s = todos[i].style;
      if (parseFloat(s.left) === a.x && parseFloat(s.top) === a.y &&
          parseFloat(s.width) === a.w && parseFloat(s.height) === a.h) return todos[i];
    }
    return null;
  }

  function arrastarRaio(telaEl, nos, tr, elArr, remontar) {
    var tA = nos[tr][1];
    var barra = -1, bolha = -1;
    for (var i = tr + 1; i < nos.length; i++) {
      var c = nos[i][1];
      if (barra < 0 && c.y === tA.y && c.x === tA.x && c.w < tA.w) { barra = i; continue; }
      if (bolha < 0 && nos[i][0] === 'e' && Math.abs(c.y + c.h / 2 - (tA.y + tA.h / 2)) < 3) { bolha = i; break; }
      if (c.y > tA.y + 30) break;
    }
    var elBarra = barra >= 0 ? acharEl(telaEl, nos[barra][1]) : null;
    var elBolha = bolha >= 0 ? acharEl(telaEl, nos[bolha][1]) : null;
    var larguraBolha = bolha >= 0 ? nos[bolha][1].w : 20;
    var elRaio = telaEl.querySelector('[data-n="raio"]');
    if (elRaio) elRaio.style.textAlign = 'right';
    var elPilTx = null;
    var pKm = membros(nos, /^pílula · \d+ KM$/)[0];
    if (pKm !== undefined) {
      filhos(nos, pKm).forEach(function (j) {
        if (!elPilTx && nos[j][1].tx !== undefined) elPilTx = acharEl(telaEl, nos[j][1]);
      });
    }

    var arrastando = false, km = raioKm;

    function kmDe(clientX) {
      var r = elArr.getBoundingClientRect();
      var esc = r.width / (tA.w + 32);
      var px = (clientX - r.left) / (esc || 1) - 16;
      var f = Math.max(0, Math.min(1, px / tA.w));
      return Math.round(2 + f * 48);
    }
    function pintar(k) {
      var f = (k - 2) / 48;
      if (elBarra) elBarra.style.width = Math.max(6, Math.round(tA.w * f)) + 'px';
      if (elBolha) elBolha.style.left = Math.round(tA.x + tA.w * f - larguraBolha / 2) + 'px';
      if (elRaio) elRaio.textContent = k + ' km';
      if (elPilTx) elPilTx.textContent = k + ' KM';
    }

    elArr.style.touchAction = 'none';
    elArr.addEventListener('pointerdown', function (e) {
      arrastando = true;
      try { elArr.setPointerCapture(e.pointerId); } catch (x) {}
      km = kmDe(e.clientX);
      pintar(km);
      e.preventDefault();
      e.stopPropagation();
    });
    elArr.addEventListener('pointermove', function (e) {
      if (!arrastando) return;
      var k = kmDe(e.clientX);
      if (k !== km) { km = k; pintar(km); }
      e.preventDefault();
    });
    function soltar() {
      if (!arrastando) return;
      arrastando = false;
      if (km !== raioKm) { raioKm = km; remontar(); }
    }
    elArr.addEventListener('pointerup', soltar);
    elArr.addEventListener('pointercancel', soltar);
  }

  // Portão dos compromissos: devolver false faz o arraste da CTA voltar
  // sozinho, como já acontece na criação de conta.
  function permite(nome, lig) {
    if (!/^09 · Cadastro/.test(nome)) return true;
    if (lig && (lig.destino === '@voltar' || lig.no === 'voltar')) return true;
    var base = D.telas[nome];
    if (!base) return true;
    var ms = membros(base.nos, /^Form\/Switch$/);
    var primeiro = -1;
    for (var i = 0; i < ms.length; i++) {
      if (ligados[nome + '|sw' + i] === false && primeiro < 0) primeiro = i;
    }
    if (primeiro < 0) return true;
    var tela = document.querySelector('.tela[data-tela="' + nome + '"]');
    if (tela) {
      var alvos = tela.querySelectorAll('.alvo[data-vivo="switch"]');
      var al = alvos[primeiro];
      if (al) {
        if (al.scrollIntoView) al.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (al.animate && !(global.matchMedia &&
            global.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          al.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' },
                      { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' },
                      { transform: 'translateX(0)' }], { duration: 300, easing: 'ease-out' });
        }
      }
    }
    return false;
  }

  global.AdotaVivo = {
    dados: dados,
    colar: colar,
    permite: permite,
    raio: function (k) { if (k !== undefined) raioKm = k; return raioKm; },
    estado: function () { return { grupos: estado, ligados: ligados }; }
  };
})(window);
