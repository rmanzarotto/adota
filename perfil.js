/* As quatro linhas de conta do perfil.
 *
 * "Editar cadastro e preferências", "Baixar meus dados em PDF", "Privacidade
 * e permissões" e "Sair da conta" estavam desenhadas com seta e tudo, e
 * nenhuma fazia nada. Linha de lista com seta é promessa de ação: ou cumpre
 * ou não devia ter seta.
 *
 * Três delas não pedem tela nova. Baixar dados e privacidade são respostas
 * curtas, e resposta curta cabe num diálogo: inventar duas telas para isso
 * seria encher o arquivo sem dizer mais nada. Sair da conta pede confirmação,
 * porque é ação que custa a desfazer num app em que a pessoa entrou por SSO.
 */
(function (global) {
  'use strict';

  var D = global.ADOTA;
  var TELA = /^20 · Perfil/;

  function dialogo(titulo, corpo, botoes) {
    if (global.AdotaCadastro && global.AdotaCadastro.dialogo) {
      return global.AdotaCadastro.dialogo(titulo, corpo, botoes);
    }
  }

  function baixarDados() {
    dialogo(
      'Baixar os seus dados',
      'O arquivo traz o seu cadastro, os documentos conferidos, o histórico de adoções e as ' +
      'doações, com data e hora de cada registro.',
      [
        {
          rotulo: 'Gerar o arquivo', fn: function () {
            dialogo('Arquivo a caminho',
              'O PDF chega no seu e-mail em até 10 minutos. Vale por 7 dias.',
              [{ rotulo: 'Entendi' }]);
          }
        },
        { rotulo: 'Agora não', neutra: true }
      ]
    );
  }

  function privacidade() {
    dialogo(
      'Privacidade e permissões',
      'A ONG vê o seu nome, a cidade, a moradia declarada e o score de reputação. Não vê o seu ' +
      'CPF, o documento enviado nem o endereço completo, que só aparecem quando a visita é ' +
      'agendada e você confirma. A localização serve para ordenar o baralho por distância.',
      [{ rotulo: 'Entendi' }]
    );
  }

  function sair() {
    dialogo(
      'Sair da conta?',
      'Você volta para a tela de entrada. O cadastro e as adoções em andamento continuam guardados.',
      [
        { rotulo: 'Continuar na conta' },
        {
          rotulo: 'Sair', neutra: true, fn: function () {
            if (global.AdotaCadastro && global.AdotaCadastro.concluir) global.AdotaCadastro.concluir();
            global.AdotaNav.ir('05.5 · Entrada · Primeiro acesso', 'SMART_ANIMATE', 350);
          }
        }
      ]
    );
  }

  // Editar não é refazer. Antes esta linha abria a tela 06 crua, e a pessoa
  // caía nas quatro etapas obrigatórias do cadastro inicial sem saída: a
  // secundária ali era "salvar e continuar depois", que reabria o bloqueio do
  // baralho para quem já tinha terminado. Agora abre as mesmas telas em modo de
  // edição, com "Voltar ao perfil" no lugar da secundária e retorno ao perfil
  // no fim.
  function editar() {
    global.AdotaCadastro.dialogo(
      'Editar cadastro e preferências',
      'Você vai abrir as mesmas quatro telas do cadastro, já preenchidas. ' +
      'Nada aqui é obrigatório: dá para mexer só no que quiser e voltar ao ' +
      'perfil a qualquer momento.',
      [
        { rotulo: 'Abrir para editar', fn: function () { global.AdotaCadastro.abrirEdicao(); } },
        { rotulo: 'Agora não', neutra: true }
      ]
    );
  }

  // A ligação desta linha vinha do Figma apontando para a tela de animais
  // salvos, por um nome de nó que não existe mais nesta tela. Quem clicava em
  // ajuda ia parar na lista de salvos.
  function ajuda() {
    global.AdotaCadastro.dialogo(
      'Central de ajuda',
      'Dúvidas sobre adoção, sobre o processo de uma ONG ou sobre os seus dados. ' +
      'O time responde em até um dia útil, e o histórico fica na conversa do app.',
      [
        {
          rotulo: 'Falar com o time', fn: function () {
            global.AdotaNav.ir('36 · Processo · Conversa com a ONG', 'SMART_ANIMATE', 320);
          }
        },
        { rotulo: 'Fechar', neutra: true }
      ]
    );
  }

  var LINHAS = [
    { re: /^ação · Editar cadastro/, fn: editar },
    { re: /^ação · Central de ajuda/, fn: ajuda },
    { re: /^ação · Baixar meus dados/, fn: baixarDados },
    { re: /^ação · Privacidade/, fn: privacidade },
    { re: /^ação · Sair da conta/, fn: sair }
  ];

  function colar(telaEl, nome, base) {
    if (!TELA.test(nome)) return;
    base = base || D.telas[nome];
    if (!base) return;
    var nos = base.nos;
    for (var i = 1; i < nos.length; i++) {
      var a = nos[i][1];
      var n = a.n || '';
      for (var k = 0; k < LINHAS.length; k++) {
        if (!LINHAS[k].re.test(n)) continue;
        // 44 px de altura mínima: a linha tem 47, então o próprio retângulo
        // já serve, mas a conta fica explícita para quem mexer depois.
        var h = Math.max(44, a.h);
        var al = document.createElement('div');
        al.className = 'alvo';
        al.style.left = a.x + 'px';
        al.style.top = (a.y - (h - a.h) / 2) + 'px';
        al.style.width = a.w + 'px';
        al.style.height = h + 'px';
        al.setAttribute('data-vivo', 'conta');
        al.setAttribute('data-no', n);
        telaEl.appendChild(al);
        global.AdotaAnim.prepararToque(al, LINHAS[k].fn);
        break;
      }
    }
  }

  global.AdotaPerfil = { colar: colar };
})(window);
