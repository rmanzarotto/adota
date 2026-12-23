/* As ações secundárias das telas de estado.
 *
 * Treze telas traziam uma linha com rótulo e seta no pé do cartão, do tipo
 * "Ver o que está salvo" ou "Sair da fila de espera", e nenhuma delas tinha
 * área de toque. Seta é promessa: ou leva a algum lugar ou não devia estar
 * desenhada.
 *
 * Seis levam a telas que já existem, e essas moram em ligacoes-extra.json,
 * com o resto da navegação. As sete daqui não pedem tela nova: são respostas
 * curtas ou confirmações, e para isso o diálogo basta. Inventar sete telas
 * para sete parágrafos encheria o arquivo sem dizer mais nada.
 *
 * A caixa desenhada tem 19 px de altura. A área de toque tem 44, centrada
 * nela, porque o dedo não tem 19 px.
 */
(function (global) {
  'use strict';

  var D = global.ADOTA;

  function dialogo(titulo, corpo, botoes) {
    if (global.AdotaCadastro && global.AdotaCadastro.dialogo) {
      return global.AdotaCadastro.dialogo(titulo, corpo, botoes);
    }
  }

  function ir(destino) {
    return function () { global.AdotaNav.ir(destino, 'SMART_ANIMATE', 320); };
  }

  var ACOES = {
    'Me avisar quando chegar alguém novo': function () {
      dialogo('Aviso ligado',
        'Assim que entrar um animal com mais de 70% de afinidade com o seu cadastro, ' +
        'você recebe uma notificação. Dá para desligar em Perfil, nas permissões.',
        [{ rotulo: 'Entendi' }]);
    },
    'Falar com alguém do suporte': function () {
      dialogo('Falar com o suporte',
        'O time responde de segunda a sexta, das 9h às 18h, pelo chat do app. ' +
        'Documento recusado costuma se resolver no mesmo dia.',
        [{ rotulo: 'Abrir o chat', fn: ir('36 · Processo · Conversa com a ONG') },
         { rotulo: 'Agora não', neutra: true }]);
    },
    'Pedir conferência manual': function () {
      dialogo('Conferência manual',
        'Uma pessoa do time olha as suas fotos e responde em até 2 dias úteis. ' +
        'Enquanto isso o seu cadastro fica guardado como está.',
        [{
          rotulo: 'Pedir conferência', fn: function () {
            dialogo('Pedido enviado',
              'Você recebe a resposta por e-mail e no app. O número do pedido é 2026-4471.',
              [{ rotulo: 'Entendi' }]);
          }
        },
         { rotulo: 'Agora não', neutra: true }]);
    },
    'Cancelar e gerar outro código': function () {
      dialogo('Gerar outro código Pix?',
        'O código atual deixa de valer na hora. O novo vale por 30 minutos, e o valor é o mesmo.',
        [{
          rotulo: 'Gerar outro', fn: function () {
            dialogo('Código gerado',
              'O novo código já está na tela e vale até as 15h12. Nada foi cobrado do anterior.',
              [{ rotulo: 'Entendi' }]);
          }
        },
         { rotulo: 'Continuar esperando', neutra: true }]);
    },
    'Ler o regulamento': function () {
      dialogo('Regulamento do sorteio',
        'O sorteio só acontece quando mais de um candidato chega ao fim do processo com score ' +
        'equivalente para o mesmo animal. Ele é auditável e o registro fica guardado por 5 anos. ' +
        'Moradia, histórico e score continuam valendo como critério antes dele.',
        [{ rotulo: 'Entendi' }]);
    },
    'Cancelar a presença': function () {
      dialogo('Cancelar a sua presença?',
        'A vaga volta para a fila de espera na hora. Dá para confirmar de novo se ainda houver lugar.',
        [{ rotulo: 'Manter a presença' },
         { rotulo: 'Cancelar', neutra: true, fn: ir('17 · Rolês · Eventos perto de você') }]);
    },
    'Sair da fila de espera': function () {
      dialogo('Sair da fila de espera?',
        'Você perde a posição atual. Para voltar é preciso entrar na fila de novo, no fim dela.',
        [{ rotulo: 'Continuar na fila' },
         { rotulo: 'Sair', neutra: true, fn: ir('17 · Rolês · Eventos perto de você') }]);
    }
  };

  // Cartões que prometem toque e não têm tela própria. O terceiro rolê da
  // lista ficava desenhado com seta e "Ver detalhes" e não abria nada, porque
  // arrecadação não é evento com data e hora: não tem tela de detalhe como a
  // feira e o mutirão. Aqui ele responde, e a confirmação cai na tela que já
  // existe.
  var CARTOES = {
    'rolê · Arrecadação de ração e cobertores': function () {
      dialogo('Arrecadação de ração e cobertores',
        'Ponto de coleta aberto o mês todo, de segunda a sábado, das 9h às 18h, ' +
        'na sede do Abrigo Quatro Patas. Recebem ração seca, cobertor, caixa de ' +
        'transporte e jornal. O que entra aparece na prestação de contas do mês.',
        [
          { rotulo: 'Vou levar doação', fn: ir('34 · Rolê · Presença confirmada') },
          { rotulo: 'Fechar', neutra: true }
        ]);
    }
  };

  // --- painel de filtro do baralho -----------------------------------------
  // O botão de sliders no alto da tela 11 era um quadrado de 44 px com ícone e
  // nada atrás. Os três chips ao lado já filtram espécie, então o painel cuida
  // do que falta: porte e idade. Cada escolha mostra na hora quantos animais
  // sobram, e uma combinação que zera o baralho não é aceita.
  var GRUPOS = [
    {
      chave: 'esp', titulo: 'Espécie', opcoes: [
        { v: 'tudo', r: 'Tudo' }, { v: 'cao', r: 'Cães' }, { v: 'gato', r: 'Gatos' }]
    },
    {
      chave: 'porte', titulo: 'Porte', opcoes: [
        { v: 'tudo', r: 'Qualquer' }, { v: 'pequeno', r: 'Pequeno' },
        { v: 'medio', r: 'Médio' }, { v: 'grande', r: 'Grande' }]
    },
    {
      chave: 'idade', titulo: 'Idade', opcoes: [
        { v: 'tudo', r: 'Qualquer' }, { v: 'filhote', r: 'Até 1 ano' },
        { v: 'adulto', r: '2 a 6 anos' }, { v: 'idoso', r: '7 ou mais' }]
    }
  ];

  function abrirFiltro() {
    var B = global.AdotaBaralho;
    if (!B || !B.filtros) return;
    var sel = B.filtros();

    var velho = document.querySelector('.dialogo');
    if (velho) velho.remove();
    var fundo = document.createElement('div');
    fundo.className = 'dialogo';
    fundo.setAttribute('role', 'dialog');
    fundo.setAttribute('aria-modal', 'true');
    fundo.setAttribute('aria-labelledby', 'filtro-titulo');

    var html = '<div class="dialogo-caixa filtro-caixa">' +
      '<h2 id="filtro-titulo">Filtrar o baralho</h2>';
    GRUPOS.forEach(function (g) {
      html += '<div class="filtro-grupo" role="radiogroup" aria-label="' + g.titulo + '">' +
        '<span class="filtro-titulo">' + g.titulo + '</span><div class="filtro-linha">';
      g.opcoes.forEach(function (o) {
        var on = sel[g.chave] === o.v;
        html += '<button type="button" class="filtro-chip' + (on ? ' on' : '') +
          '" role="radio" aria-checked="' + on + '" data-g="' + g.chave +
          '" data-v="' + o.v + '">' + o.r + '</button>';
      });
      html += '</div></div>';
    });
    html += '<p class="filtro-conta" aria-live="polite"></p>' +
      '<button type="button" class="filtro-aplicar">Ver os animais</button>' +
      '<button type="button" class="dialogo-neutra filtro-limpar">Limpar os filtros</button>' +
      '</div>';
    fundo.innerHTML = html;
    document.querySelector('.aparelho').appendChild(fundo);

    var conta = fundo.querySelector('.filtro-conta');
    var aplicar = fundo.querySelector('.filtro-aplicar');
    function recontar() {
      var n = B.quantosCom(sel);
      conta.textContent = n === 0
        ? 'Nenhum animal com essa combinação. Solte um dos filtros.'
        : (n === 1 ? '1 animal no baralho com esses filtros'
          : n + ' animais no baralho com esses filtros');
      conta.classList.toggle('vazia', n === 0);
      aplicar.disabled = n === 0;
    }
    recontar();

    Array.prototype.forEach.call(fundo.querySelectorAll('.filtro-chip'), function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-g');
        sel[g] = b.getAttribute('data-v');
        Array.prototype.forEach.call(fundo.querySelectorAll('.filtro-chip[data-g="' + g + '"]'), function (o) {
          var on = o === b;
          o.classList.toggle('on', on);
          o.setAttribute('aria-checked', String(on));
        });
        recontar();
      });
    });

    function fechar() { fundo.remove(); }
    fundo.querySelector('.filtro-limpar').addEventListener('click', function () {
      sel = { esp: 'tudo', porte: 'tudo', idade: 'tudo' };
      B.aplicarFiltros(sel);
      fechar();
      global.AdotaNav.recarregar();
    });
    aplicar.addEventListener('click', function () {
      if (B.aplicarFiltros(sel) === false) { recontar(); return; }
      fechar();
      global.AdotaNav.recarregar();
    });
    fundo.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { fechar(); e.preventDefault(); }
    });
    var primeiro = fundo.querySelector('.filtro-chip');
    if (primeiro) primeiro.focus();
  }

  // O botão não tem nome no Figma: é o retângulo de 44 px que envolve o ícone
  // de sliders. Achar pelo ícone é mais firme do que fixar a coordenada.
  function colarFiltro(telaEl, nome, base) {
    if (!/^11(\.[234])? · Match · Descoberta/.test(nome)) return;
    var nos = base.nos;
    var ico = -1;
    for (var i = 1; i < nos.length; i++) {
      if (nos[i][1].k === 'sliders' && nos[i][1].y < 200) { ico = i; break; }
    }
    if (ico < 0) return;
    var g = nos[ico][1];
    var caixa = null;
    for (var j = 1; j < nos.length; j++) {
      var b = nos[j][1];
      if (b.tx !== undefined || b.k !== undefined) continue;
      if (b.w < 36 || b.w > 60 || b.h < 36 || b.h > 60) continue;
      if (g.x < b.x - 1 || g.y < b.y - 1 ||
          g.x + g.w > b.x + b.w + 1 || g.y + g.h > b.y + b.h + 1) continue;
      caixa = b; break;
    }
    var cx = caixa || { x: g.x - 12, y: g.y - 12, w: 44, h: 44 };
    var al = document.createElement('div');
    al.className = 'alvo';
    al.style.left = cx.x + 'px';
    al.style.top = cx.y + 'px';
    al.style.width = Math.max(44, cx.w) + 'px';
    al.style.height = Math.max(44, cx.h) + 'px';
    al.setAttribute('data-vivo', 'filtro');
    al.setAttribute('aria-label', 'Filtrar o baralho por porte e idade');
    telaEl.appendChild(al);
    global.AdotaAnim.prepararToque(al, abrirFiltro);
  }

  function colarCartoes(telaEl, nome, base) {
    var nos = base.nos;
    for (var i = 1; i < nos.length; i++) {
      var a = nos[i][1];
      var fn = CARTOES[a.n || ''];
      if (!fn) continue;
      var al = document.createElement('div');
      al.className = 'alvo';
      al.style.left = a.x + 'px';
      al.style.top = a.y + 'px';
      al.style.width = a.w + 'px';
      al.style.height = Math.max(44, a.h) + 'px';
      al.setAttribute('data-vivo', 'cartao');
      al.setAttribute('data-no', a.n);
      al.setAttribute('aria-label', String(a.n).split(' · ').slice(1).join(' · '));
      telaEl.appendChild(al);
      global.AdotaAnim.prepararToque(al, fn);
    }
  }

  function colar(telaEl, nome, base) {
    base = base || D.telas[nome];
    if (!base) return;
    colarCartoes(telaEl, nome, base);
    colarFiltro(telaEl, nome, base);
    var nos = base.nos;
    for (var i = 1; i < nos.length; i++) {
      var a = nos[i][1];
      if ((a.n || '') !== 'ação secundária') continue;
      // o rótulo é o texto que cabe dentro da caixa
      var rotulo = null;
      for (var j = 1; j < nos.length; j++) {
        var b = nos[j][1];
        if (b.tx === undefined) continue;
        if (b.x < a.x - 2 || b.y < a.y - 6 || b.x + b.w > a.x + a.w + 2 || b.y + b.h > a.y + a.h + 6) continue;
        rotulo = String(b.tx).trim();
        break;
      }
      var fn = rotulo && ACOES[rotulo];
      if (!fn) continue;
      var h = Math.max(44, a.h);
      var al = document.createElement('div');
      al.className = 'alvo';
      al.style.left = a.x + 'px';
      al.style.top = (a.y - (h - a.h) / 2) + 'px';
      al.style.width = a.w + 'px';
      al.style.height = h + 'px';
      al.setAttribute('data-vivo', 'secundaria');
      al.setAttribute('data-no', 'ação secundária');
      telaEl.appendChild(al);
      global.AdotaAnim.prepararToque(al, fn);
    }
  }

  global.AdotaSecundarias = { colar: colar, acoes: ACOES, abrirFiltro: abrirFiltro };
})(window);
