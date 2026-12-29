/* Adota, navegável em HTML. Motor de navegação.
 *
 * A navegação não é inventada aqui: ela vem de dados/ligacoes.json, que foi
 * lido do próprio protótipo do Figma. Cada ligação diz a tela de origem, o nó
 * que dispara, a área de toque em píxeis, o gatilho, o destino, a transição e
 * a duração. Este arquivo só executa o que está lá.
 *
 * Gatilhos: ON_CLICK (área de toque) e AFTER_TIMEOUT (dispara sozinho).
 * As CTAs que têm medalhão de arraste viram controle de arrastar de verdade,
 * da esquerda para a direita, como o desbloqueio antigo do iPhone.
 */

(function (global) {
  'use strict';

  var D = global.ADOTA;
  var R = global.AdotaRender;

  var ctx = {
    icones: D.icones, pecas: D.pecas, winding: D.winding,
    cores: D.cores, tema: 'rosa'
  };

  var TEMAS = ['rosa', 'clara', 'escura'];
  var NOME_TEMA = { rosa: 'Rosa', clara: 'Clara', escura: 'Escura' };

  // --- índice de ligações ------------------------------------------------
  var porTela = {};
  (function () {
    var campos = D.ligacoes.campos;
    var iTela = campos.indexOf('tela'), iNo = campos.indexOf('no');
    var iX = campos.indexOf('x'), iY = campos.indexOf('y');
    var iW = campos.indexOf('w'), iH = campos.indexOf('h');
    var iGat = campos.indexOf('gatilho'), iSeg = campos.indexOf('segundos');
    var iDest = campos.indexOf('destino'), iTr = campos.indexOf('transicao');
    var iMs = campos.indexOf('ms');
    D.ligacoes.ligacoes.forEach(function (L) {
      var t = L[iTela];
      (porTela[t] || (porTela[t] = [])).push({
        no: L[iNo], x: L[iX], y: L[iY], w: L[iW], h: L[iH],
        gatilho: L[iGat], segundos: L[iSeg],
        destino: L[iDest], transicao: L[iTr], ms: L[iMs]
      });
    });
  })();

  function existe(nome) { return !!D.telas[nome]; }

  // --- estado ------------------------------------------------------------
  var viewport, pilha, aparelho, atual = null, nomeAtual = null;
  var pilhaVolta = [];
  var relogios = [];
  var trocando = false;

  function limparRelogios() {
    relogios.forEach(clearTimeout);
    relogios = [];
  }

  // --- áreas de toque ----------------------------------------------------
  function dentro(el, a) {
    // Um nó está dentro da área quando o seu retângulo cabe nela.
    var x = parseFloat(el.style.left), y = parseFloat(el.style.top);
    var w = parseFloat(el.style.width), h = parseFloat(el.style.height);
    return x >= a.x - 1 && y >= a.y - 1 &&
           x + w <= a.x + a.w + 1 && y + h <= a.y + a.h + 1;
  }

  // As quatro telas de descoberta são o mesmo baralho visto quatro vezes. O
  // Figma precisou duplicá-las porque protótipo é estático; aqui elas giram em
  // roda enquanto o baralho anda, e cada passada mostra um animal novo.
  var CARTAS = null;
  function cartas() {
    if (CARTAS) return CARTAS;
    CARTAS = Object.keys(D.telas).filter(function (n) {
      return /^11(\.[234])? · Match · Descoberta/.test(n);
    }).sort(ordem);
    return CARTAS;
  }

  var VAZIO = '22 · Estado vazio · Baralho sem combinações';

  // Decide o que um toque faz. Quase sempre é a ligação do Figma; nas ações do
  // baralho o destino depende do estado, que o Figma não tem como guardar.
  function disparar(lig) {
    // Toque durante a troca de tela não faz nada. Sem isto, um toque rápido no
    // passar adiantava o baralho enquanto a navegação era recusada, e o animal
    // pulado nunca aparecia.
    if (trocando) return false;
    // Portão das telas que pedem dado de verdade: a criação de conta só avança
    // com os campos preenchidos. Devolver false faz o arraste voltar sozinho.
    if (global.AdotaConta && global.AdotaConta.permite(nomeAtual, lig) === false) return false;
    if (global.AdotaVivo && global.AdotaVivo.permite(nomeAtual, lig) === false) return false;
    // Cadastro adiado fecha baralho e adoção, e abre quando a última etapa passa.
    if (global.AdotaCadastro) {
      if (global.AdotaCadastro.permite(nomeAtual, lig) === false) return false;
      global.AdotaCadastro.registrarAvanco(nomeAtual, lig);
    }
    var B = global.AdotaBaralho;
    if (B) {
      if (lig.no === 'passar') {
        if (!B.avancar()) { ir(VAZIO, 'SMART_ANIMATE', 300); return; }
        var lista = cartas();
        var k = lista.indexOf(nomeAtual);
        var prox = lista[(k + 1) % lista.length] || lig.destino;
        ir(prox, lig.transicao, lig.ms);
        return;
      }
      if (lig.no === 'curtir' || lig.no === 'super match') B.marcar();
      // Gastar a cota na confirmação, não no toque do raio: quem volta atrás
      // na 11.5 não perde nada. Daqui em diante o envio já saiu.
      if (/^11\.5 · /.test(nomeAtual) && /^11\.6 · /.test(lig.destino || '')) B.gastarCota();
      // Voltar para o baralho depois do match: o animal já foi visto, então
      // a próxima carta é outra. Era aqui que o Manguito voltava sempre.
      if (/^(12|13) · /.test(nomeAtual) &&
          /^11(\.[234])? · Match · Descoberta/.test(lig.destino)) {
        if (!B.avancar()) { ir(VAZIO, 'SMART_ANIMATE', 300); return; }
      }
    }
    if (lig.destino === '@voltar') { voltar(); return; }
    ir(lig.destino, lig.transicao, lig.ms);
  }

  // As três ações do baralho não vinham do Figma: os botões da ActionBar foram
  // desenhados sem ligação, então curtir, passar e super match não faziam nada.
  // A regra de destino é a mesma de disparar, e mora só aqui.
  function acaoBaralho(qual) {
    if (trocando) return;
    // As ações da barra não passam por ligação do Figma, então o portão do
    // cadastro precisa ser consultado aqui também.
    if (global.AdotaCadastro && global.AdotaCadastro.permiteAcao() === false) return;
    var B = global.AdotaBaralho;
    if (!B) return;
    if (qual === 'passar') {
      if (!B.avancar()) { ir(VAZIO, 'SMART_ANIMATE', 300); return; }
      var lista = cartas();
      var k = lista.indexOf(nomeAtual);
      var prox = lista[(k + 1) % lista.length] || lista[0];
      ir(prox, 'SMART_ANIMATE', 320);
      return;
    }
    // Cota esgotada não é botão morto nem tela de erro: é um aviso curto que
    // diz quando volta. O super match só existe porque é escasso.
    if (qual === 'super match' && !B.temCota()) {
      if (global.AdotaCadastro && global.AdotaCadastro.dialogo) {
        global.AdotaCadastro.dialogo(
          'Sua cota de super match acabou',
          'Você usou os ' + B.cotaTotal() + ' desta semana. A cota volta na segunda-feira. ' +
          'Curtir continua liberado, e a sua candidatura segue valendo do mesmo jeito: ' +
          'o super match só adianta a leitura da ONG, não garante a adoção.',
          [{ rotulo: 'Entendi' }]);
      }
      return;
    }
    B.marcar();
    if (qual === 'curtir') ir('12 · Match · Deu Match', 'SMART_ANIMATE', 420);
    else ir('11.5 · Match · Confirmar super match', 'SMART_ANIMATE', 380);
  }

  function colarAlvos(tela, nome, base) {
    var ligs = porTela[nome] || [];
    // Quando uma camada empurra a tela para baixo (hoje só o lembrete de
    // cadastro pendente), as áreas de toque precisam descer junto: elas vêm
    // de ligacoes.json com a coordenada original do Figma.
    var emp = (base && base.empurrou) || null;
    function mover(l) {
      if (!emp || l.y < emp.de) return l;
      var c = {};
      for (var k in l) if (Object.prototype.hasOwnProperty.call(l, k)) c[k] = l[k];
      c.y = l.y + emp.px;
      return c;
    }
    // O desenho manda mais que a planilha. As ligações trazem a coordenada do
    // Figma, mas o baralho, o chat e os controles vivos movem nós depois: na
    // 15.2 a CTA de confirmar horário ficava 48 px abaixo da própria área de
    // toque, e tocar no botão não fazia nada. Quando existe um nó único com o
    // mesmo nome da ligação e do mesmo tamanho, a área vai onde ele está.
    function ondeEsta(l) {
      if (!l.no || l.no === '@frame') return l;
      var iguais;
      try { iguais = tela.querySelectorAll('[data-n="' + l.no + '"]'); } catch (e) { return l; }
      if (iguais.length !== 1) return l;
      var r = ret(iguais[0]);
      if (!r.w || !r.h) return l;
      if (Math.abs(r.w - l.w) > Math.max(16, l.w * 0.4)) return l;
      if (Math.abs(r.h - l.h) > Math.max(16, l.h * 0.4)) return l;
      if (Math.abs(r.x - l.x) < 1 && Math.abs(r.y - l.y) < 1) return l;
      if (Math.abs(r.x - l.x) > 160 || Math.abs(r.y - l.y) > 420) return l;
      var c = {};
      for (var k in l) if (Object.prototype.hasOwnProperty.call(l, k)) c[k] = l[k];
      // mantém a folga que a ligação tinha em volta do nó, para o alvo não
      // encolher abaixo de 44 px quando o desenho é apertado
      c.x = r.x - (l.w - r.w) / 2;
      c.y = r.y - (l.h - r.h) / 2;
      return c;
    }

    ligs.forEach(function (ligOriginal) {
      var lig = ondeEsta(mover(ligOriginal));
      if (lig.gatilho === 'AFTER_TIMEOUT') {
        if (!existe(lig.destino)) return;
        relogios.push(setTimeout(function () {
          ir(lig.destino, lig.transicao, lig.ms, true);
        }, Math.round(lig.segundos * 1000)));
        return;
      }
      if (lig.no === '@frame') {
        // A tela inteira dispara: o splash faz isso.
        var capa = document.createElement('div');
        capa.className = 'alvo alvo-frame';
        capa.style.cssText = 'left:0;top:0;width:390px;height:' + tela.style.height + ';z-index:40';
        capa.addEventListener('click', function () { disparar(lig); });
        tela.appendChild(capa);
        return;
      }

      var a = document.createElement('div');
      a.className = 'alvo';
      a.style.left = lig.x + 'px';
      a.style.top = lig.y + 'px';
      a.style.width = lig.w + 'px';
      a.style.height = lig.h + 'px';
      a.setAttribute('data-destino', lig.destino);
      a.setAttribute('data-no', lig.no);
      if (lig.destino !== '@voltar' && !existe(lig.destino)) a.setAttribute('data-sem-destino', '1');

      // A área precisa estar na tela antes de ser preparada: o movimento
      // procura os nós vizinhos subindo por alvo.parentNode.
      tela.appendChild(a);

      // A CTA com medalhão vira arraste, não clique.
      var medalhao = null;
      var nos = tela.querySelectorAll('[data-n="medalhão de arraste"]');
      for (var i = 0; i < nos.length; i++) {
        if (dentro(nos[i], lig)) { medalhao = nos[i]; break; }
      }

      if (medalhao) {
        a.classList.add('alvo-arraste');
        global.AdotaAnim.prepararArraste(a, medalhao, lig, function () { disparar(lig); });
      } else {
        global.AdotaAnim.prepararToque(a, function () { disparar(lig); });
      }
    });

    colarTemas(tela);
  }

  // O seletor de temas do perfil é um controle de verdade, não um link: as
  // três opções estão desenhadas na tela 20 como "opção · Rosa" e companhia.
  function colarTemas(tela) {
    var opcoes = tela.querySelectorAll('[data-n^="opção · "]');
    for (var i = 0; i < opcoes.length; i++) {
      (function (el) {
        var qual = (el.getAttribute('data-n') || '').replace('opção · ', '').toLowerCase();
        if (TEMAS.indexOf(qual) < 0) return;
        var c = {
          x: parseFloat(el.style.left), y: parseFloat(el.style.top),
          w: parseFloat(el.style.width), h: parseFloat(el.style.height)
        };
        var a = document.createElement('div');
        a.className = 'alvo';
        a.style.left = c.x + 'px';
        a.style.top = c.y + 'px';
        a.style.width = c.w + 'px';
        a.style.height = c.h + 'px';
        a.setAttribute('data-tema-opcao', qual);
        tela.appendChild(a);
        global.AdotaAnim.prepararToque(a, function () { trocarTema(qual); });
      })(opcoes[i]);
    }
    marcarTemaEscolhido(tela);
  }

  // Deixa visível qual tema está em uso, já que a tela 20 foi desenhada com
  // a opção rosa selecionada e o navegável pode estar em outra.
  function marcarTemaEscolhido(tela) {
    var opcoes = tela.querySelectorAll('[data-n^="opção · "]');
    for (var i = 0; i < opcoes.length; i++) {
      var qual = (opcoes[i].getAttribute('data-n') || '').replace('opção · ', '').toLowerCase();
      if (TEMAS.indexOf(qual) < 0) continue;
      opcoes[i].classList.toggle('tema-escolhido', qual === ctx.tema);
    }
  }

  // --- acessibilidade ----------------------------------------------------
  // A tela sai do Figma como uma pilha de retângulos: nada ali tem papel, nome
  // ou ordem de foco. Esta passada dá os três, uma vez por montagem, lendo o
  // que já está desenhado em vez de inventar rótulo novo.
  var PAPEL = {
    especie: 'radio', tipoRole: 'radio', ong: 'radio', moradia: 'radio',
    renda: 'radio', faixa: 'radio', dia: 'radio', hora: 'radio',
    abaDoar: 'tab', switch: 'switch'
  };
  var NOME_VIVO = {
    salvar: 'Salvar este animal', raio: 'Distância da busca',
    passar: 'Passar este animal', curtir: 'Dar match com este animal',
    super: 'Usar um super match com este animal',
    atalho: null, recomendado: null, animal: null, renda: null, faixa: null,
    aba: null
  };

  function textoEm(tela, a) {
    var tx = tela.querySelectorAll('.no.tx');
    var partes = [];
    for (var i = 0; i < tx.length; i++) {
      var r = ret(tx[i]);
      if (!cabeEm(r, a)) continue;
      var t = (tx[i].textContent || '').trim();
      if (t && partes.indexOf(t) < 0) partes.push(t);
    }
    return partes.join(', ').slice(0, 120);
  }

  // O rótulo de um interruptor fica à esquerda dele, fora da área de toque.
  // Pega o texto mais perto, na mesma faixa horizontal.
  function textoAoLado(tela, a) {
    var tx = tela.querySelectorAll('.no.tx');
    var meio = a.y + a.h / 2, melhor = null, perto = 1e9;
    for (var i = 0; i < tx.length; i++) {
      var r = ret(tx[i]);
      if (r.x + r.w > a.x + 2) continue;
      if (meio < r.y - 10 || meio > r.y + r.h + 10) continue;
      var d = a.x - (r.x + r.w);
      var t = (tx[i].textContent || '').trim();
      if (!t || d >= perto) continue;
      perto = d; melhor = t;
    }
    return melhor;
  }

  // Chip de filtro, botão de voltar e link de apoio foram desenhados com 24 a
  // 43 px de altura. O desenho está certo: quem erra é o dedo. A área de toque
  // cresce até 44 px em volta do mesmo desenho, e só cresce se não encostar em
  // outro alvo, senão um chip passaria a roubar o toque do vizinho.
  function folgaDeToque(alvos) {
    var caixas = [];
    for (var i = 0; i < alvos.length; i++) {
      var e = alvos[i];
      caixas.push({
        e: e,
        x: parseFloat(e.style.left) || 0, y: parseFloat(e.style.top) || 0,
        w: parseFloat(e.style.width) || 0, h: parseFloat(e.style.height) || 0
      });
    }
    function encosta(c, x, y, w, h) {
      for (var k = 0; k < caixas.length; k++) {
        var o = caixas[k];
        if (o === c || !o.w || !o.h) continue;
        if (x < o.x + o.w && x + w > o.x && y < o.y + o.h && y + h > o.y) return true;
      }
      return false;
    }
    for (var j = 0; j < caixas.length; j++) {
      var c = caixas[j];
      if (!c.w || !c.h || (c.w >= 44 && c.h >= 44)) continue;
      if (c.h < 44) {
        var dv = (44 - c.h) / 2;
        if (!encosta(c, c.x, c.y - dv, c.w, 44)) { c.y -= dv; c.h = 44; }
      }
      if (c.w < 44) {
        var dh = (44 - c.w) / 2;
        if (!encosta(c, c.x - dh, c.y, 44, c.h)) { c.x -= dh; c.w = 44; }
      }
      c.e.style.left = c.x + 'px';
      c.e.style.top = c.y + 'px';
      c.e.style.width = c.w + 'px';
      c.e.style.height = c.h + 'px';
    }
  }

  function acessibilizar(tela, nome) {
    tela.setAttribute('role', 'group');
    tela.setAttribute('aria-label', nome);

    // Desenho é desenho: leitor de tela não precisa passar por vetor nenhum.
    var svgs = tela.querySelectorAll('svg');
    for (var s = 0; s < svgs.length; s++) {
      svgs[s].setAttribute('aria-hidden', 'true');
      svgs[s].setAttribute('focusable', 'false');
    }

    var alvos = tela.querySelectorAll('.alvo');
    folgaDeToque(alvos);
    var grupos = {};
    for (var i = 0; i < alvos.length; i++) {
      var a = alvos[i];
      if (a.tagName === 'BUTTON' || a.hasAttribute('role')) continue;
      var vivo = a.getAttribute('data-vivo');
      var papel = vivo ? (PAPEL[vivo] || 'button') : 'button';
      a.setAttribute('role', papel);
      a.setAttribute('tabindex', '0');

      var r = ret(a);
      var rotulo = textoEm(tela, r);
      if (!rotulo && vivo && NOME_VIVO[vivo]) rotulo = NOME_VIVO[vivo];
      if (!rotulo) {
        var destino = a.getAttribute('data-destino');
        var no = a.getAttribute('data-no') || '';
        if (/voltar/i.test(no) || destino === '@voltar') rotulo = 'Voltar';
        else if (/fechar/i.test(no)) rotulo = 'Fechar';
        else if (no) rotulo = no.replace(/^(CTA fixa|CTA|botão|ação|aba) · /, '');
      }
      if (rotulo) a.setAttribute('aria-label', rotulo);

      if (papel === 'radio' || papel === 'tab') {
        (grupos[vivo] || (grupos[vivo] = [])).push(a);
        a.setAttribute(papel === 'tab' ? 'aria-selected' : 'aria-checked', 'false');
      }
      if (papel === 'switch') {
        a.setAttribute('aria-checked', a.getAttribute('data-escolhido') === '1' ? 'true' : 'false');
        if (!rotulo) a.setAttribute('aria-label', textoAoLado(tela, r) || 'Compromisso');
      }

      // Toque é clique; teclado também precisa chegar lá.
      (function (el) {
        el.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
          e.preventDefault();
          el.click();
        });
      })(a);
    }

    // Quem está escolhido no grupo: o desenho já diz, pelo nó de baixo que
    // ficou lima. Em vez de adivinhar, lê a marca que o vivo.js deixou.
    for (var g in grupos) {
      var lista = grupos[g];
      var attr = PAPEL[g] === 'tab' ? 'aria-selected' : 'aria-checked';
      for (var k = 0; k < lista.length; k++) {
        lista[k].setAttribute(attr, lista[k].getAttribute('data-escolhido') === '1' ? 'true' : 'false');
      }
    }

    // Barra de abas: a aba em que a pessoa está. O renderizador não marca
    // qual é, mas o nome da tela diz, e é esse o par que o Figma desenhou.
    var nav = tela.querySelector('[data-n="Nav/TabBar"]');
    if (nav) {
      // A tela 10 caía em 'Início', nome que nenhuma aba carrega, então o
      // painel do tutor ficava sem aba acesa. Ela e o baralho moram na mesma
      // aba, agora chamada Home.
      var qualAba = /^(10|11|12|13|14)/.test(nome) ? 'Home'
        : /^(15|36)/.test(nome) ? 'Processo'
        : /^(16|33)/.test(nome) ? 'Doar'
        : /^(17|18|19|30|34|35)/.test(nome) ? 'Rolês'
        : /^(20|21|37)/.test(nome) ? 'Perfil' : null;
      // Comparar pelo data-aba, que o vivo.js escreve com o texto do rótulo,
      // e não pelo aria-label: o da aba Processo começa com "3, " por causa do
      // selo de pendências, então ela nunca acendia e a 15 ficava sem aba.
      for (var q = 0; q < alvos.length; q++) {
        var aba = alvos[q].getAttribute('data-aba');
        if (!aba) continue;
        if (qualAba && aba === qualAba) alvos[q].setAttribute('aria-current', 'page');
        else alvos[q].removeAttribute('aria-current');
      }
    }
  }

  // --- cabeçalho e barra de abas que não rolam ---------------------------
  // O Figma entrega a tela achatada e o cabeçalho é só mais um nó lá dentro,
  // então ele rolava junto com o conteúdo. Aqui os dois blocos são levantados
  // para camadas irmãs da viewport, fora do que rola, e devolvidos antes de
  // qualquer transição, para a tela que sai continuar inteira enquanto anda.
  var fixoTopo, fixoBase, levantados = [];

  function ret(el) {
    return { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0,
             w: parseFloat(el.style.width) || 0, h: parseFloat(el.style.height) || 0 };
  }

  function cabeEm(r, a) {
    return r.x >= a.x - 0.5 && r.y >= a.y - 0.5 &&
           r.x + r.w <= a.x + a.w + 0.5 && r.y + r.h <= a.y + a.h + 0.5;
  }

  function devolverFixos() {
    for (var i = 0; i < levantados.length; i++) {
      var it = levantados[i];
      it.el.style.top = it.topo;
      if (it.tela.isConnected) it.tela.appendChild(it.el);
      else if (it.el.parentNode) it.el.parentNode.removeChild(it.el);
    }
    levantados = [];
    if (fixoTopo) fixoTopo.textContent = '';
    if (fixoBase) fixoBase.textContent = '';
  }

  function levantar(tela, zona, camada, deslocar) {
    var filhos = [].slice.call(tela.children), achou = false;
    for (var i = 0; i < filhos.length; i++) {
      var el = filhos[i];
      if (!el.style || !el.style.width) continue;
      var r = ret(el);
      if (!cabeEm(r, zona)) continue;
      levantados.push({ el: el, tela: tela, topo: el.style.top });
      el.style.top = (r.y - deslocar) + 'px';
      camada.appendChild(el);
      achou = true;
    }
    return achou;
  }

  function fixar(tela) {
    devolverFixos();
    if (!fixoTopo || !fixoBase) return;
    var alturaTela = parseFloat(tela.style.height) || 844;

    // No telefone a barra de status desenhada sai de cena: o aparelho já tem
    // a dele logo acima, com a hora de verdade. O CSS esconde a peça, e o
    // recuo negativo aqui faz o resto da tela subir no lugar dela, para que
    // a altura devolvida vire tela útil em vez de buraco.
    var barraStatus = tela.querySelector('.status');
    var hs = (document.body.classList.contains('compacto') && barraStatus)
      ? Math.round(ret(barraStatus).h) : 0;
    tela.style.marginTop = hs ? (-hs + 'px') : '';

    // Topo: a barra de status sempre, e o Header/App quando a tela tem um.
    var cab = tela.querySelector('[data-n="Header/App"]');
    var baixo = 0;
    if (cab) { var rc = ret(cab); baixo = rc.y + rc.h; }
    else {
      var st = tela.querySelector('.status');
      if (st) baixo = ret(st).h;
    }
    // Sem Header/App a tela abre em foto sangrada e não há o que pregar: a
    // barra de status pregada sozinha deixaria o conteúdo passar por baixo
    // dela, sem fundo nenhum.
    if (cab) {
      // A camada herda a cor do próprio cabeçalho e se estende até o topo,
      // cobrindo a faixa da barra de status, que no Figma é transparente.
      fixoTopo.style.background = global.getComputedStyle(cab).backgroundColor;
      // Fio de um píxel no pé do cabeçalho: o conteúdo passa por baixo dele e
      // sem uma borda o corte da linha de texto lê como defeito. É fio, não
      // sombra: sombra no menu já foi recusada.
      fixoTopo.style.boxShadow = 'inset 0 -1px 0 ' +
        (ctx.tema === 'escura' ? 'rgba(255,247,250,0.10)' : 'rgba(26,5,16,0.07)');
      levantar(tela, { x: 0, y: 0, w: 390, h: baixo }, fixoTopo, hs);
      fixoTopo.style.height = (baixo - hs) + 'px';
    } else {
      fixoTopo.style.background = '';
      fixoTopo.style.boxShadow = '';
      fixoTopo.style.height = '0px';
    }

    // Base: a barra de abas e o que estiver colado nela, como o contador de
    // pendências, que sobe alguns píxeis acima da pílula.
    var nav = tela.querySelector('[data-n="Nav/TabBar"]');
    if (nav) {
      var rn = ret(nav);
      var topo = rn.y - 12;
      var alt = alturaTela - topo;
      // A pílula flutua com 18 px de folga de cada lado, então o conteúdo
      // passaria visível por essas bordas. O véu embaça e dissolve o que
      // passa por baixo, sem precisar saber a cor do fundo de cada tema.
      var veu = document.createElement('i');
      veu.className = 'veu';
      fixoBase.appendChild(veu);
      levantar(tela, { x: 0, y: topo, w: 390, h: alt }, fixoBase, topo);
      fixoBase.style.height = alt + 'px';
      margemDeRolo(baixo, alt);
      return;
    }
    // A conversa cresce a cada mensagem. Sem pregar a barra de escrever, ela
    // sobe junto com o rolo e a pessoa perde o campo de vista.
    var escrever = tela.querySelector('[data-n="barra de mensagem"]');
    if (escrever) {
      var re = ret(escrever);
      var topoE = re.y - 14;
      var altE = alturaTela - topoE;
      var veuE = document.createElement('i');
      veuE.className = 'veu';
      fixoBase.appendChild(veuE);
      levantar(tela, { x: 0, y: topoE, w: 390, h: altE }, fixoBase, topoE);
      fixoBase.style.height = altE + 'px';
      margemDeRolo(baixo, altE);
      return;
    }
    // O Figma chama o botão do pé de "CTA fixa", e nas quatro telas de
    // cadastro ele não era fixo coisa nenhuma: na 07 eram 560 px de rolagem
    // até alcançar o Continuar. Numa tela que rola de verdade, o par do pé
    // vira rodapé pregado, que é o que o nome sempre prometeu.
    var pe = tela.querySelector('[data-n^="CTA fixa"]');
    if (pe && alturaTela > 884) {
      var rp = ret(pe);
      var topoP = rp.y - 12;
      var adiar = tela.querySelector('.alvo[data-vivo="adiar"]');
      if (adiar) topoP = Math.min(topoP, ret(adiar).y - 12);
      var altP = alturaTela - topoP;
      // O rodapé precisa ser opaco: aqui o conteúdo passa por baixo de botões
      // que têm fundo quase transparente, e um véu embaçado não resolve, ele
      // só borra. A pintura é a mesma do fundo da tela, deslocada para
      // encaixar: no tema rosa isso é um degradê de 168 graus que muda de cor
      // conforme a altura da tela, então não dá para fixar uma cor só.
      var fundoP = document.createElement('i');
      fundoP.className = 'fundo-pe';
      var pintura = tela.querySelector(':scope > svg.grad');
      if (pintura) {
        var copia = pintura.cloneNode(true);
        copia.setAttribute('preserveAspectRatio', 'none');
        copia.style.position = 'absolute';
        copia.style.left = '0';
        copia.style.top = (-topoP) + 'px';
        copia.style.width = '390px';
        copia.style.height = alturaTela + 'px';
        fundoP.appendChild(copia);
      } else {
        fundoP.style.background = global.getComputedStyle(tela).backgroundColor;
      }
      fixoBase.appendChild(fundoP);
      // Fio no alto do rodapé pelo mesmo motivo do fio no pé do cabeçalho: a
      // linha de texto que some por baixo precisa sumir contra uma borda,
      // senão o corte lê como defeito. É fio, não sombra.
      fundoP.style.boxShadow = 'inset 0 1px 0 ' +
        (ctx.tema === 'escura' ? 'rgba(255,247,250,0.10)' : 'rgba(26,5,16,0.07)');
      levantar(tela, { x: 0, y: topoP, w: 390, h: altP }, fixoBase, topoP);
      fixoBase.style.height = altP + 'px';
      margemDeRolo(baixo, altP);
      return;
    }
    fixoBase.style.height = '0px';
    margemDeRolo(baixo, 0);
  }

  // WCAG 2.2, critério 2.4.11: o que recebe foco não pode ficar inteiramente
  // escondido por conteúdo do próprio app, e o texto do critério cita
  // justamente cabeçalho e rodapé pregados. Com as duas faixas no lugar, um
  // alvo no limite do rolo parava atrás delas. A margem de rolagem empurra o
  // alvo para dentro da faixa visível antes de a rolagem terminar.
  function margemDeRolo(topo, base) {
    var v = document.querySelector('.viewport');
    if (!v) return;
    v.style.scrollPaddingTop = (topo + 8) + 'px';
    v.style.scrollPaddingBottom = (base + 8) + 'px';
  }

  // --- transições --------------------------------------------------------
  // Os nomes vêm do Figma. O efeito aqui é o equivalente em CSS.
  var CURVA = {
    SMART_ANIMATE: 'cubic-bezier(0.32, 0.72, 0, 1)',
    MOVE_IN: 'cubic-bezier(0.32, 0.72, 0, 1)',
    PUSH: 'cubic-bezier(0.32, 0.72, 0, 1)',
    SLIDE_IN: 'cubic-bezier(0.32, 0.72, 0, 1)',
    DISSOLVE: 'cubic-bezier(0.4, 0, 0.2, 1)',
    INSTANT: 'linear'
  };

  function quadros(tipo, voltando) {
    var d = voltando ? -1 : 1;
    switch (tipo) {
      case 'PUSH':
      case 'MOVE_IN':
      case 'SLIDE_IN':
        return {
          sai: [{ transform: 'translateX(0)' }, { transform: 'translateX(' + (-28 * d) + 'px)', opacity: 0.6 }],
          entra: [{ transform: 'translateX(' + (100 * d) + '%)' }, { transform: 'translateX(0)' }]
        };
      case 'DISSOLVE':
        return {
          sai: [{ opacity: 1 }, { opacity: 0 }],
          entra: [{ opacity: 0 }, { opacity: 1 }]
        };
      case 'INSTANT':
        return null;
      default: // SMART_ANIMATE
        return {
          sai: [{ opacity: 1, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(' + (voltando ? 1.03 : 0.985) + ')' }],
          entra: [{ opacity: 0, transform: 'scale(' + (voltando ? 0.985 : 1.02) + ')' },
                  { opacity: 1, transform: 'scale(1)' }]
        };
    }
  }

  var semMovimento = global.matchMedia &&
    global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ir(destino, transicao, ms, automatico, voltando) {
    if (trocando) return;
    if (!existe(destino)) { console.warn('sem destino:', destino); return; }
    if (destino === nomeAtual) return;
    // O portão do cadastro mora aqui, e não só em disparar, porque as abas da
    // barra de baixo e os atalhos dos controles vivos chamam ir() direto. Um
    // portão em um caminho só é um portão com a porta dos fundos aberta.
    if (!voltando && global.AdotaCadastro &&
        global.AdotaCadastro.permite(nomeAtual, { destino: destino }) === false) return;
    trocando = true;
    limparRelogios();
    // A tela que sai precisa do cabeçalho de volta antes de andar.
    devolverFixos();

    if (!voltando && nomeAtual) pilhaVolta.push({ nome: nomeAtual, topo: viewport.scrollTop });

    var velho = atual, topoVelho = viewport.scrollTop;
    var novo = montar(destino);

    var q = semMovimento ? null : quadros(transicao, voltando);
    var dur = semMovimento ? 0 : Math.max(180, ms || 300);

    if (!q) {
      if (velho) velho.remove();
      pilha.appendChild(novo);
      // O caminho sem movimento também começa do topo: sem isso a rolagem da
      // tela anterior fica de herança.
      viewport.scrollTop = 0;
      assentar(novo, destino);
      trocando = false;
      return;
    }

    pilha.classList.add('trocando');
    aparelho.classList.add('transicao');
    pilha.style.height = Math.max(parseFloat(novo.style.height), 844) + 'px';
    if (velho) {
      velho.style.position = 'absolute';
      velho.style.left = '0';
      velho.style.top = (-topoVelho) + 'px';
      velho.style.zIndex = voltando ? '2' : '1';
    }
    novo.style.position = 'absolute';
    novo.style.left = '0';
    novo.style.top = '0';
    novo.style.zIndex = voltando ? '1' : '2';
    pilha.appendChild(novo);
    viewport.scrollTop = 0;

    var curva = CURVA[transicao] || CURVA.SMART_ANIMATE;
    var feitos = 0, esperados = velho ? 2 : 1;
    function fim() {
      if (++feitos < esperados) return;
      if (velho) velho.remove();
      pilha.classList.remove('trocando');
      aparelho.classList.remove('transicao');
      pilha.style.height = '';
      novo.style.position = '';
      novo.style.left = '';
      novo.style.top = '';
      novo.style.zIndex = '';
      assentar(novo, destino);
      trocando = false;
    }

    if (velho) {
      velho.animate(q.sai, { duration: dur, easing: curva, fill: 'forwards' })
        .addEventListener('finish', fim);
    }
    novo.animate(q.entra, { duration: dur, easing: curva, fill: 'none' })
      .addEventListener('finish', fim);
  }

  // --- temas -------------------------------------------------------------
  // Trocar de tema remonta a tela no lugar, sem mexer na pilha de volta nem
  // no scroll. O Figma guarda as três versões e o renderizador aplica a
  // diferença de cor, então o que muda é só a pintura.
  function trocarTema(novo) {
    if (TEMAS.indexOf(novo) < 0 || novo === ctx.tema || trocando) return;
    ctx.tema = novo;
    document.body.setAttribute('data-tema', novo);
    if (seletorTema && seletorTema.value !== novo) seletorTema.value = novo;
    if (!nomeAtual || !atual) return;

    var topo = viewport.scrollTop;
    devolverFixos();
    var nova = montar(nomeAtual);
    pilha.replaceChild(nova, atual);
    atual = nova;
    viewport.scrollTop = topo;
    fixar(nova);
    if (!semMovimento) {
      nova.animate([{ opacity: 0.35 }, { opacity: 1 }],
        { duration: 220, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
    }
    global.AdotaAnim.aoEntrar(nova, nomeAtual, true);
  }

  function voltar() {
    var p = pilhaVolta.pop();
    if (!p) return;
    ir(p.nome, 'PUSH', 300, false, true);
    var topo = p.topo;
    setTimeout(function () { viewport.scrollTop = topo; }, 320);
  }

  // --- montagem ----------------------------------------------------------
  // A tela sai do Figma, passa pelo baralho (que decide qual animal está na
  // frente) e pelos controles vivos (chip, aba, interruptor, agenda). Nenhuma
  // das duas camadas altera o dado original: as duas devolvem cópia.
  // A ordem importa: o tema primeiro, porque ele é aplicado por índice de nó e
  // as camadas seguintes trocam cor e podem tirar nó da lista.
  function dadosDe(nome) {
    var base = R.aplicarTema(nome, D.telas[nome], ctx);
    ctx.temaAplicado = true;
    if (global.AdotaBaralho) base = global.AdotaBaralho.dados(nome, base) || base;
    if (global.AdotaChat) base = global.AdotaChat.dados(nome, base) || base;
    if (global.AdotaVivo) base = global.AdotaVivo.dados(nome, base) || base;
    // Por último, porque o lembrete de cadastro empurra a tela inteira para
    // baixo e precisa ver a altura final, depois do baralho e dos controles.
    if (global.AdotaCadastro) base = global.AdotaCadastro.dados(nome, base) || base;
    return base;
  }

  function montar(nome) {
    var base = dadosDe(nome);
    var tela = R.montarTela(nome, base, ctx);
    colarAlvos(tela, nome, base);
    if (global.AdotaVivo) global.AdotaVivo.colar(tela, nome, base, remontar);
    if (global.AdotaConta) global.AdotaConta.colar(tela, nome, base, remontar);
    if (global.AdotaChat) global.AdotaChat.colar(tela, nome, base, remontar);
    if (global.AdotaCadastro) global.AdotaCadastro.colar(tela, nome, base, remontar);
    if (global.AdotaPerfil) global.AdotaPerfil.colar(tela, nome, base, remontar);
    if (global.AdotaSecundarias) global.AdotaSecundarias.colar(tela, nome, base, remontar);
    acessibilizar(tela, nome);
    return tela;
  }

  // Refaz a tela no lugar, sem mexer na pilha de volta nem no scroll. Serve
  // para quando o estado muda mas a tela é a mesma: trocar um chip, ligar um
  // interruptor, salvar um animal.
  function remontar() {
    if (!nomeAtual || !atual || trocando) return;
    var topo = viewport.scrollTop;
    devolverFixos();
    var nova = montar(nomeAtual);
    pilha.replaceChild(nova, atual);
    atual = nova;
    viewport.scrollTop = topo;
    fixar(nova);
  }

  function assentar(tela, nome) {
    atual = tela;
    nomeAtual = nome;
    document.body.setAttribute('data-tela', nome);
    atualizarBarra(nome);
    // Levantar antes das animações de entrada: o cabeçalho pregado não deve
    // participar do sobe-e-entra do conteúdo, senão ele pisca a cada tela.
    fixar(tela);
    global.AdotaAnim.aoEntrar(tela, nome);
    centrarFundoInteiro(tela);
  }

  // Numa janela mais curta que o desenho, uma tela de fundo inteiro, sem
  // cabeçalho pregado nem barra de abas, fica melhor centrada do que presa
  // no topo: era por isso que o logo do splash ia parar lá embaixo no
  // celular, com rolagem sobrando. As telas de conteúdo continuam no topo,
  // onde está o cabeçalho.
  function centrarFundoInteiro(tela) {
    if (!viewport || viewport.scrollTop) return;
    if (!fixoTopo || !fixoBase) return;
    if (fixoTopo.offsetHeight || fixoBase.offsetHeight) return;
    // A sobra vem da própria rolagem, não da altura desenhada: com a barra
    // de status fora, a tela útil não é mais a do Figma.
    var sobra = viewport.scrollHeight - viewport.clientHeight;
    if (sobra <= 0) return;

    // Centrar só quando não esconde nada. A conta é a folga vazia que o
    // desenho tem em cima e embaixo: se os dois lados têm pelo menos metade
    // da sobra, o corte cai no vazio. Numa tela de onboarding, com selo
    // colado no topo e botão colado no pé, centrar cortaria os dois, então
    // ela continua presa no topo e rola como qualquer outra.
    var folga = Math.round(sobra / 2);
    var alturaTela = tela.offsetHeight;
    var alto = Infinity, baixo = 0, filhos = tela.children;
    for (var i = 0; i < filhos.length; i++) {
      var el = filhos[i];
      var h = el.offsetHeight, w = el.offsetWidth;
      if (!h || !w) continue;
      // Camada de fundo sangrada não conta: ela cobre a tela inteira por
      // definição e zeraria a folga de qualquer desenho.
      if (h >= alturaTela * 0.9 && w >= 351) continue;
      var t = el.offsetTop;
      if (t < alto) alto = t;
      if (t + h > baixo) baixo = t + h;
    }
    if (alto === Infinity) return;
    if (alto < folga || (alturaTela - baixo) < folga) return;
    viewport.scrollTop = folga;
  }

  // --- barra de apoio fora do aparelho -----------------------------------
  var seletor, rotulo, seletorTema;

  function atualizarBarra(nome) {
    if (rotulo) rotulo.textContent = nome;
    if (seletor && seletor.value !== nome) seletor.value = nome;
  }

  function ordem(a, b) {
    function n(s) { var m = s.match(/^(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) : 999; }
    return n(a) - n(b);
  }

  function montarBarra() {
    var barra = document.querySelector('.barra');
    if (!barra) return;

    var voltarBtn = barra.querySelector('[data-acao="voltar"]');
    voltarBtn.addEventListener('click', voltar);

    seletorTema = barra.querySelector('[data-acao="tema"]');
    if (seletorTema) {
      TEMAS.forEach(function (t) {
        var op = document.createElement('option');
        op.value = t;
        op.textContent = NOME_TEMA[t];
        seletorTema.appendChild(op);
      });
      seletorTema.value = ctx.tema;
      seletorTema.addEventListener('change', function () { trocarTema(seletorTema.value); });
    }

    seletor = barra.querySelector('[data-acao="tela"]');
    Object.keys(D.telas).sort(ordem).forEach(function (nome) {
      var op = document.createElement('option');
      op.value = nome;
      op.textContent = nome;
      seletor.appendChild(op);
    });
    seletor.addEventListener('change', function () {
      pilhaVolta = [];
      ir(seletor.value, 'DISSOLVE', 220);
    });

    rotulo = barra.querySelector('.rotulo');
  }

  // --- teclado -----------------------------------------------------------
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || (e.key === 'ArrowLeft' && e.altKey)) { voltar(); e.preventDefault(); }
  });

  // --- encaixe na janela -------------------------------------------------
  // O painel de controles existe para a apresentação no computador. No
  // telefone ele não pode existir: ali a pessoa anda pelo app pelas ações da
  // própria tela, que é a experiência que o protótipo precisa entregar. E o
  // aparelho encolhe quando a janela não o comporta inteiro, em vez de ficar
  // com o pé cortado.
  var AP_L = 390, AP_A = 844, BARRA_L = 260, VAO = 28, FOLGA = 48;

  // Num telefone a janela que vale é a que o dedo vê. clientHeight e 100vh
  // contam a altura com as barras do navegador recolhidas, que só existe
  // depois de rolar: era daí que vinham a faixa escura no topo e a rolagem
  // da página inteira por baixo do app. visualViewport mede o que está ali.
  function alturaVista() {
    var vv = window.visualViewport;
    var a = (vv && vv.height) || window.innerHeight ||
            document.documentElement.clientHeight;
    return Math.round(a);
  }

  var ultimaL = 0, ultimaA = 0;

  function encaixar() {
    var L = document.documentElement.clientWidth;
    var A = alturaVista();

    // Teclado aberto encolhe a janela visível sem mexer na largura. Remedir
    // ali encurtaria o aparelho no meio da digitação, então a medida
    // anterior fica de pé. Só esse caso: girar o aparelho ou mudar o
    // tamanho da janela muda a largura, ou aumenta a altura, e aí a conta é
    // refeita mesmo com um campo em foco. Sem essa distinção, bastava tocar
    // num campo uma vez para o encaixe parar de responder para sempre.
    var foco = document.activeElement;
    var digitando = foco && (foco.tagName === 'INPUT' || foco.tagName === 'TEXTAREA');
    if (digitando && L === ultimaL && A < ultimaA) return null;
    ultimaL = L; ultimaA = A;

    var semBarra = L < BARRA_L + VAO + AP_L + FOLGA;
    var virou = semBarra !== document.body.classList.contains('compacto');
    document.body.classList.toggle('compacto', semBarra);
    document.documentElement.classList.toggle('compacto', semBarra);
    // A barra de status desenhada entra e sai com o modo, e quem a levanta
    // é o fixar: sem repetir aqui, a tela em cena fica com a conta antiga.
    if (virou && atual) fixar(atual);

    var dispL = semBarra ? L : L - BARRA_L - VAO - FOLGA;
    var dispA = semBarra ? A : A - FOLGA;

    // Largura manda na escala, porque os 390 px do desenho não encolhem de
    // outro jeito. Altura não: em vez de encolher o app inteiro, a janela do
    // aparelho encurta e o app rola dentro dela, que é exatamente o que
    // acontece num telefone de tela menor. Assim o texto fica no tamanho em
    // que foi desenhado, e ninguém precisa de zoom para ler.
    var e = Math.min(dispL / AP_L, 1);
    e = Math.floor(e * 1000) / 1000;
    var alt = Math.max(480, Math.min(AP_A, Math.ceil(dispA / e)));

    document.documentElement.style.setProperty('--altura-janela', A + 'px');
    document.documentElement.style.setProperty('--altura-aparelho', alt + 'px');
    if (e >= 1) {
      document.body.classList.remove('ajustado');
      document.documentElement.style.removeProperty('--escala');
    } else {
      document.documentElement.style.setProperty('--escala', e);
      document.body.classList.add('ajustado');
    }
    return { janela: [L, A], barra: !semBarra, escala: e, altura: alt };
  }

  window.addEventListener('resize', encaixar);
  window.addEventListener('orientationchange', encaixar);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', encaixar);
  }

  // --- arranque ----------------------------------------------------------
  function comecar() {
    viewport = document.querySelector('.viewport');
    pilha = document.querySelector('.pilha');
    aparelho = document.querySelector('.aparelho');
    fixoTopo = document.querySelector('.fixo-topo');
    fixoBase = document.querySelector('.fixo-base');
    encaixar();
    document.body.setAttribute('data-tema', ctx.tema);
    montarBarra();
    var inicio = '01 · Splash · Boas-vindas';
    if (!existe(inicio)) inicio = Object.keys(D.telas).sort(ordem)[0];
    var tela = montar(inicio);
    pilha.appendChild(tela);
    assentar(tela, inicio);
  }

  global.AdotaNav = {
    comecar: comecar,
    ir: ir,
    voltar: voltar,
    telaAtual: function () { return nomeAtual; },
    tema: function () { return ctx.tema; },
    trocarTema: trocarTema,
    encaixar: encaixar,
    acaoBaralho: acaoBaralho,
    // Redesenhar a tela de agora com os dados de agora, sem transição: é o
    // que o painel de filtro precisa depois de refazer a fila do baralho.
    recarregar: function () { ir(nomeAtual, 'INSTANT', 0); },
    ligacoesDe: function (n) { return porTela[n] || []; }
  };
})(window);

/* A tela não estica: no iPhone, puxar além do começo ou do fim arrasta a página
   inteira, e o menu de baixo sobe junto. O gesto só passa se houver algo para
   rolar naquela direção. Com zoom de pinça ou teclado aberto, passa sempre. */
(function () {
  var dedo = null;
  function livre() { var v = window.visualViewport; return v && (v.scale > 1.01 || v.height * v.scale < window.innerHeight * 0.8); }
  function rola(alvo, dx, dy) {
    var deitado = Math.abs(dx) > Math.abs(dy), raiz = document.scrollingElement;
    for (var q = alvo; q && q.nodeType === 1; q = q.parentElement) {
      var c = getComputedStyle(q), max = deitado ? q.scrollWidth - q.clientWidth : q.scrollHeight - q.clientHeight;
      if (max <= 1 || !(q === raiz ? c.overflowY !== 'hidden' : /auto|scroll/.test(deitado ? c.overflowX : c.overflowY))) continue;
      var pos = deitado ? q.scrollLeft : q.scrollTop;
      if ((deitado ? dx : dy) > 0 ? pos > 0 : pos < max - 1) return true;
    }
    return false;
  }
  document.addEventListener('touchstart', function (e) {
    var t = e.touches[0];
    dedo = e.touches.length === 1 && !(e.target.closest && e.target.closest('input,textarea,select')) ? { x: t.clientX, y: t.clientY, vale: null } : null;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!dedo || e.touches.length > 1 || !e.cancelable || livre()) return;
    var t = e.touches[0];
    if (dedo.vale === null) dedo.vale = rola(e.target, t.clientX - dedo.x, t.clientY - dedo.y);
    if (!dedo.vale) e.preventDefault();
  }, { passive: false });
})();
