/* Cadastro adiado.
 *
 * O "Salvar e continuar depois" das quatro telas de cadastro era um botão
 * desenhado sem ligação nenhuma: dava para ver e não dava para usar. Aqui ele
 * vira fluxo.
 *
 * A regra do produto: dá para adiar o cadastro e continuar usando o app, mas
 * baralho e adoção ficam fechados até terminar. Isso não é atrito gratuito.
 * A adoção envolve dado conferido de quem está adotando, que é a tese do
 * projeto inteiro, então o app não pode deixar alguém dar match sem isso.
 *
 * O que fecha enquanto está pendente: as telas de match e de super match, as
 * de processo da adoção, a conversa com a ONG e as três ações do baralho
 * (passar, curtir, super match). O resto do app continua aberto: doar, rolês,
 * perfil, ver animais de uma ONG. Ver é livre, adotar não.
 */
(function (global) {
  'use strict';

  var D = global.ADOTA;
  var ETAPAS = ['06 · ', '07 · ', '08 · ', '09 · '];

  var estado = {
    adiado: false,       // escolheu "salvar e continuar depois"
    concluido: false,    // chegou ao fim das quatro etapas
    etapa: null,         // tela onde parou
    editando: false      // veio do perfil para mexer no que já preencheu
  };

  // Telas fechadas enquanto o cadastro está pendente.
  var FECHADAS = /^(11(\.\d)?|12|13|14|15(\.\d)?|22|23|36) · /;
  // Ações do baralho, que não são tela e sim toque na barra de ação.
  var ACOES = { 'passar': 1, 'curtir': 1, 'super match': 1, 'salvar': 1 };

  function pendente() { return estado.adiado && !estado.concluido; }
  function editando() { return estado.editando === true; }

  // Entrar pelo perfil para mexer no cadastro não é refazer o cadastro. As
  // quatro telas são as mesmas, mas aqui nada é obrigatório: a secundária vira
  // saída para o perfil e o avanço não reabre o estado de pendente.
  function abrirEdicao() {
    estado.editando = true;
    var alvo = telaDaEtapa(0);
    if (alvo) global.AdotaNav.ir(alvo, 'SMART_ANIMATE', 320);
  }

  function fecharEdicao() {
    estado.editando = false;
    global.AdotaNav.ir('20 · Perfil · Tutor', 'SMART_ANIMATE', 320);
  }

  function indiceDaEtapa(nome) {
    for (var i = 0; i < ETAPAS.length; i++) {
      if (String(nome || '').indexOf(ETAPAS[i]) === 0) return i;
    }
    return -1;
  }

  function telaDaEtapa(i) {
    var pref = ETAPAS[Math.max(0, Math.min(ETAPAS.length - 1, i))];
    var achou = Object.keys(D.telas).filter(function (n) { return n.indexOf(pref) === 0; })[0];
    return achou || null;
  }

  function quantasFaltam() {
    var i = indiceDaEtapa(estado.etapa);
    return i < 0 ? ETAPAS.length : ETAPAS.length - i;
  }

  // --- diálogo --------------------------------------------------------------
  // Mesmo molde do descarte de cadastro: foco preso, Escape fecha, a ação de
  // saída à direita.
  function dialogo(titulo, corpo, botoes) {
    var velho = document.querySelector('.dialogo');
    if (velho) velho.remove();
    var fundo = document.createElement('div');
    fundo.className = 'dialogo';
    fundo.setAttribute('role', 'alertdialog');
    fundo.setAttribute('aria-modal', 'true');
    fundo.setAttribute('aria-labelledby', 'dialogo-titulo');
    var html = '<div class="dialogo-caixa"><h2 id="dialogo-titulo">' + titulo + '</h2><p>' + corpo + '</p>';
    botoes.forEach(function (b, k) {
      html += '<button type="button" data-k="' + k + '"' +
        (b.neutra ? ' class="dialogo-neutra"' : '') + '>' + b.rotulo + '</button>';
    });
    html += '</div>';
    fundo.innerHTML = html;
    document.querySelector('.aparelho').appendChild(fundo);

    var els = [];
    botoes.forEach(function (b, k) {
      var el = fundo.querySelector('[data-k="' + k + '"]');
      els.push(el);
      el.addEventListener('click', function () {
        fundo.remove();
        if (b.fn) b.fn();
      });
    });
    fundo.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { fundo.remove(); e.preventDefault(); return; }
      if (e.key !== 'Tab' || els.length < 2) return;
      var k = els.indexOf(document.activeElement);
      var prox = e.shiftKey ? (k <= 0 ? els.length - 1 : k - 1) : (k === els.length - 1 ? 0 : k + 1);
      els[prox].focus();
      e.preventDefault();
    });
    if (els[0]) els[0].focus();
  }

  function perguntarAdiar(nome) {
    var i = indiceDaEtapa(nome);
    var faltam = ETAPAS.length - i;
    dialogo(
      'Guardar e terminar depois?',
      'O que você preencheu fica guardado e você volta de onde parou. ' +
      'Até terminar as ' + faltam + (faltam === 1 ? ' etapa que falta' : ' etapas que faltam') +
      ', o baralho e as ações de adoção ficam fechados: a ONG precisa dos seus dados conferidos ' +
      'antes de qualquer candidatura.',
      [
        { rotulo: 'Continuar preenchendo' },
        {
          rotulo: 'Guardar e sair', neutra: true, fn: function () {
            estado.adiado = true;
            estado.etapa = nome;
            global.AdotaNav.ir('10 · Início · Painel do tutor', 'SMART_ANIMATE', 320);
          }
        }
      ]
    );
  }

  function lembrar() {
    var faltam = quantasFaltam();
    dialogo(
      'Falta terminar o seu cadastro',
      'Baralho e adoção só abrem com o cadastro completo, porque a ONG recebe os seus dados ' +
      'conferidos junto com a candidatura. ' +
      (faltam === 1 ? 'Falta 1 etapa.' : 'Faltam ' + faltam + ' etapas.'),
      [
        {
          rotulo: 'Continuar o cadastro', fn: function () {
            var alvo = estado.etapa || telaDaEtapa(0);
            if (alvo) global.AdotaNav.ir(alvo, 'SMART_ANIMATE', 320);
          }
        },
        { rotulo: 'Agora não', neutra: true }
      ]
    );
  }

  // --- portão ---------------------------------------------------------------
  function permite(nome, lig) {
    // Terminar a edição devolve ao perfil, que é de onde a pessoa veio. Sem
    // isto a última etapa jogava quem editava no início do app.
    if (editando() && lig && lig.destino && lig.destino !== '@voltar' &&
        indiceDaEtapa(nome) >= 0 && indiceDaEtapa(lig.destino) < 0) {
      fecharEdicao();
      return false;
    }
    if (!pendente()) return true;
    if (!lig) return true;
    if (lig.destino === '@voltar') return true;
    var fechaPorTela = lig.destino && FECHADAS.test(lig.destino);
    var fechaPorAcao = ACOES[lig.no] === 1;
    if (!fechaPorTela && !fechaPorAcao) return true;
    lembrar();
    return false;
  }

  // Chamado pelo nav antes das três ações da barra do baralho, que não passam
  // por uma ligação do Figma.
  function permiteAcao() {
    if (!pendente()) return true;
    lembrar();
    return false;
  }

  // --- o lembrete abre espaço, não cobre ------------------------------------
  // Uma faixa posta por cima tapa a primeira linha de conteúdo. Aqui a tela
  // inteira desce abaixo do cabeçalho e o quadro cresce na mesma medida, que é
  // o que uma barra de sistema faz num app de verdade.
  var ALTURA_LEMBRETE = 54;   // 46 da caixa mais 8 de respiro

  function clonar(a) {
    var c = {};
    for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) c[k] = a[k];
    return c;
  }

  function cabeIndo(nome) {
    return pendente() && !FECHADAS.test(nome) && indiceDaEtapa(nome) < 0;
  }

  function dados(nome, base) {
    var tela = base || D.telas[nome];
    if (!tela || !cabeIndo(nome)) return tela;
    var nos = tela.nos;
    var corte = -1;
    for (var i = 1; i < nos.length; i++) {
      if (nos[i][1].n === 'Header/App') { corte = nos[i][1].y + nos[i][1].h; break; }
    }
    // Tela sem cabeçalho de app não é tela de navegação livre: não recebe faixa.
    if (corte < 0) return tela;

    var novos = nos.slice();
    novos[0] = [nos[0][0], clonar(nos[0][1])];
    novos[0][1].h = nos[0][1].h + ALTURA_LEMBRETE;
    for (var j = 1; j < nos.length; j++) {
      if (nos[j][1].y < corte) continue;
      novos[j] = [nos[j][0], clonar(nos[j][1])];
      novos[j][1].y = nos[j][1].y + ALTURA_LEMBRETE;
    }
    var saida = {};
    for (var k in tela) if (Object.prototype.hasOwnProperty.call(tela, k)) saida[k] = tela[k];
    saida.nos = novos;
    // A altura do quadro vem de tela.h, não do nó zero: os dois crescem.
    if (typeof tela.h === 'number') saida.h = tela.h + ALTURA_LEMBRETE;
    saida.topoDoLembrete = corte + 4;
    // As áreas de toque vêm de ligacoes.json, com as coordenadas do Figma, e
    // não passam por aqui. O nav precisa saber do empurrão para movê-las
    // junto, senão todo botão abaixo do cabeçalho fica 54 px fora do lugar.
    saida.empurrou = { de: corte, px: ALTURA_LEMBRETE };
    return saida;
  }

  // --- áreas de toque e lembrete -------------------------------------------
  function colar(telaEl, nome, base, remontar) {
    base = base || D.telas[nome];
    if (!base) return;
    var nos = base.nos;

    // O botão secundário das telas de cadastro. No Figma ele não tem nome nem
    // ligação: é um retângulo solto com o rótulo por cima, então nunca virou
    // área de toque. Aqui ele é achado pelo rótulo e a caixa é o retângulo que
    // envolve esse rótulo.
    if (indiceDaEtapa(nome) >= 0) {
      var iRot = -1;
      for (var i = 1; i < nos.length; i++) {
        if (String(nos[i][1].tx || '').trim() === 'Salvar e continuar depois') { iRot = i; break; }
      }
      if (iRot > 0) {
        var rot = nos[iRot][1];
        var caixa = null;
        for (var j = 1; j < nos.length; j++) {
          var b = nos[j][1];
          if (b.tx !== undefined) continue;
          if (b.h < 40 || b.h > 76 || b.w < 200) continue;
          if (rot.x < b.x - 1 || rot.y < b.y - 1 ||
              rot.x + rot.w > b.x + b.w + 1 || rot.y + rot.h > b.y + b.h + 1) continue;
          // o menor que ainda envolve o rótulo
          if (!caixa || b.w * b.h < caixa.w * caixa.h) caixa = b;
        }
        var cx = caixa || { x: rot.x - 20, y: rot.y - 20, w: rot.w + 40, h: rot.h + 40 };
        var al = document.createElement('div');
        al.className = 'alvo';
        al.style.left = cx.x + 'px';
        al.style.top = cx.y + 'px';
        al.style.width = cx.w + 'px';
        al.style.height = cx.h + 'px';
        al.setAttribute('data-vivo', 'adiar');
        telaEl.appendChild(al);
        // Vindo do perfil, o mesmo botão é a saída: "Voltar ao perfil". Sem
        // isso, quem entrava para editar caía nas quatro etapas obrigatórias e
        // o único jeito de sair era terminar tudo de novo. Pior: a secundária
        // chamava o adiar e reabria o bloqueio do baralho para alguém que já
        // tinha o cadastro completo.
        if (editando()) {
          al.setAttribute('data-vivo', 'sair-edicao');
          al.setAttribute('aria-label', 'Voltar ao perfil');
          var txEl = telaEl.querySelector('[data-i="' + iRot + '"]');
          if (!txEl) {
            txEl = Array.prototype.filter.call(telaEl.querySelectorAll('.no.tx'), function (e) {
              return (e.textContent || '').trim() === 'Salvar e continuar depois';
            })[0];
          }
          if (txEl) txEl.textContent = 'Voltar ao perfil';
          global.AdotaAnim.prepararToque(al, fecharEdicao);
        } else {
          (function (n) {
            global.AdotaAnim.prepararToque(al, function () { perguntarAdiar(n); });
          })(nome);
        }
      }
    }

    // Lembrete enquanto está pendente, nas telas que continuam abertas. Sem
    // ele a pessoa só descobre o bloqueio quando esbarra nele, que é
    // justamente o que uma interface não deve fazer. O espaço já foi aberto
    // por dados(), que devolve onde a faixa cabe.
    if (!cabeIndo(nome) || !base.topoDoLembrete) return;
    var topo = base.topoDoLembrete;
    var faixa = document.createElement('button');
    faixa.type = 'button';
    faixa.className = 'lembrete-cadastro';
    faixa.style.top = topo + 'px';
    var faltam = quantasFaltam();
    faixa.innerHTML =
      '<span class="lembrete-ponto" aria-hidden="true"></span>' +
      '<span class="lembrete-texto">Cadastro pendente · ' +
      (faltam === 1 ? 'falta 1 etapa' : 'faltam ' + faltam + ' etapas') +
      '</span><span class="lembrete-acao">Continuar</span>';
    faixa.setAttribute('aria-label',
      'Cadastro pendente, ' + (faltam === 1 ? 'falta 1 etapa' : 'faltam ' + faltam + ' etapas') +
      '. Continuar o cadastro.');
    faixa.addEventListener('click', function () {
      var alvo = estado.etapa || telaDaEtapa(0);
      if (alvo) global.AdotaNav.ir(alvo, 'SMART_ANIMATE', 320);
    });
    telaEl.appendChild(faixa);
  }

  // O cadastro se conclui quando a CTA da última etapa passa pelo portão.
  function registrarAvanco(nome, lig) {
    if (!lig || !lig.destino) return;
    if (indiceDaEtapa(nome) === ETAPAS.length - 1 && !FECHADAS.test(lig.destino) &&
        lig.destino !== '@voltar' && indiceDaEtapa(lig.destino) < 0) {
      estado.concluido = true;
      estado.adiado = false;
      estado.etapa = null;
    }
  }

  global.AdotaCadastro = {
    // O molde de diálogo mora aqui porque foi aqui que nasceu, e é o mesmo
    // em qualquer lugar do app: foco preso, Escape fecha, ação de saída por
    // último. Outros módulos reusam em vez de desenhar um parecido.
    dialogo: dialogo,
    dados: dados,
    colar: colar,
    permite: permite,
    permiteAcao: permiteAcao,
    registrarAvanco: registrarAvanco,
    pendente: pendente,
    editando: editando,
    abrirEdicao: abrirEdicao,
    fecharEdicao: fecharEdicao,
    estado: function () { return estado; },
    // Para a barra de apoio e para testes: liga o estado sem passar pelo fluxo.
    adiarEm: function (nome) { estado.adiado = true; estado.concluido = false; estado.etapa = nome || telaDaEtapa(0); },
    concluir: function () { estado.adiado = false; estado.concluido = true; estado.etapa = null; }
  };
})(window);
