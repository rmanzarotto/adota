/* Adota, navegável em HTML. Criação de conta de verdade.
 *
 * Antes desta camada o botão "Criar uma conta" levava direto para dentro do
 * app: ninguém digitava nada. Aqui as telas 05.9 e 05.95 ganham campos reais,
 * validação ao lado de cada campo, código de confirmação e a confirmação de
 * descarte quando a pessoa sai no meio do cadastro.
 *
 * Nada de desenho novo: os campos são os mesmos retângulos vindos do Figma, e
 * o que entra por cima é só o elemento de formulário, transparente, na posição
 * exata do texto de exemplo.
 */

(function (global) {
  'use strict';

  var D = global.ADOTA;

  var conta = { nome: '', email: '', senha: '', aceito: false, codigo: '' };
  var erros = {};
  var relogio = null, restam = 28;

  var TELA_FORM = '05.9 · Entrada · Criar a conta';
  var TELA_COD = '05.95 · Entrada · Confirmar o e-mail';

  function limparRelogio() {
    if (relogio) { clearInterval(relogio); relogio = null; }
  }

  // --- achar o elemento que o renderizador desenhou para um nó --------------
  // O renderizador não guarda o índice do nó, então o casamento é pela
  // posição, que é única dentro de uma tela.
  // `so` pede um tipo: 'tx' para o texto. Sem ele o primeiro retângulo da
  // mesma medida ganha, e no poço de campo a moldura da linha tem exatamente
  // a medida do texto, então o texto nunca era encontrado.
  function achar(telaEl, a, so) {
    if (!a) return null;
    var todos = telaEl.querySelectorAll(so ? '.no.' + so : '.no');
    for (var i = 0; i < todos.length; i++) {
      var s = todos[i].style;
      if (parseFloat(s.left) === a.x && parseFloat(s.top) === a.y &&
          parseFloat(s.width) === a.w && parseFloat(s.height) === a.h) return todos[i];
    }
    return null;
  }

  function dentro(fora, d) {
    return d.x >= fora.x - 0.5 && d.y >= fora.y - 0.5 &&
           d.x + d.w <= fora.x + fora.w + 0.5 && d.y + d.h <= fora.y + fora.h + 0.5;
  }

  // Lê os pedaços de um poço de campo: o rótulo, o lugar do valor e a dica.
  function pedacos(nos, i) {
    var fora = nos[i][1], r = { campo: fora };
    for (var j = i + 1; j < nos.length; j++) {
      var a = nos[j][1];
      if (!dentro(fora, a)) break;
      var n = a.n || '';
      if (n === 'rótulo' && !r.rotulo) r.rotulo = a;
      else if (n === 'valor' && !r.valor) r.valor = a;
      else if (n === 'dica') r.dica = a;
      else if (n === 'botão · mostrar senha') r.olho = a;
    }
    return r;
  }

  function id(s) { return 'adota-' + s; }

  // --- validação ------------------------------------------------------------
  // O aviso fica na linha do rótulo, à direita, porque entre um poço e o
  // seguinte só há 12 px: um aviso embaixo entraria no campo de baixo. Por
  // isso as mensagens são curtas, de uma linha.
  var REGRA = {
    nome: function (v) {
      if (!v.trim()) return 'diga o seu nome';
      if (v.trim().length < 2) return 'nome curto demais';
      return null;
    },
    email: function (v) {
      if (!v.trim()) return 'falta o e-mail';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) return 'e-mail incompleto';
      return null;
    },
    senha: function (v) {
      if (!v) return 'falta a senha';
      if (v.length < 8) return 'mínimo de 8 caracteres';
      if (!/[a-zA-ZÀ-ÿ]/.test(v) || !/\d/.test(v)) return 'use letra e número';
      return null;
    }
  };

  function conferir(campo) {
    var v = conta[campo] || '';
    var msg = REGRA[campo] ? REGRA[campo](v) : null;
    erros[campo] = msg;
    return !msg;
  }

  // Mostrar o endereço inteiro, não mascarado. Mascarar serve para quando a
  // pessoa não digitou o endereço (recuperação de conta). Aqui ela acabou de
  // digitar na tela anterior, e esconder o miolo esconde justamente o erro de
  // digitação que esta tela existe para pegar antes da espera pelo e-mail.
  function enderecoDe(email) {
    var p = String(email || '').split('@');
    if (p.length < 2 || !p[0] || !p[1]) return null;
    return p.join('@');
  }

  // --- tela 05.9: o formulário ---------------------------------------------
  function formulario(telaEl, base, remontar) {
    var nos = base.nos;
    var MAPA = { 'campo · nome': 'nome', 'campo · e-mail': 'email', 'campo · senha': 'senha' };
    var TIPO = {
      nome: { type: 'text', autocomplete: 'name', autocapitalize: 'words', inputmode: 'text', maxlength: 60 },
      email: { type: 'email', autocomplete: 'email', autocapitalize: 'off', inputmode: 'email', maxlength: 80 },
      senha: { type: 'password', autocomplete: 'new-password', autocapitalize: 'off', inputmode: 'text', maxlength: 64 }
    };
    var primeiros = [];

    for (var i = 0; i < nos.length; i++) {
      var nome = nos[i][1].n || '';
      var campo = MAPA[nome];
      if (!campo) continue;
      (function (campo, p) {
        if (!p.valor) return;
        var elValor = achar(telaEl, p.valor, 'tx');
        var elCampo = achar(telaEl, p.campo);
        var elRotulo = achar(telaEl, p.rotulo, 'tx');
        if (elValor) elValor.style.display = 'none';
        if (elRotulo) elRotulo.id = id(campo + '-rotulo');

        var ent = document.createElement('input');
        var t = TIPO[campo];
        ent.className = 'campo-real';
        ent.type = t.type;
        ent.id = id(campo);
        ent.value = conta[campo];
        ent.placeholder = p.valor.tx || '';
        ent.setAttribute('autocomplete', t.autocomplete);
        ent.setAttribute('autocapitalize', t.autocapitalize);
        ent.setAttribute('inputmode', t.inputmode);
        ent.setAttribute('maxlength', t.maxlength);
        ent.setAttribute('spellcheck', 'false');
        ent.setAttribute('required', '');
        if (elRotulo) ent.setAttribute('aria-labelledby', elRotulo.id);
        // O campo ocupa o poço inteiro, não só a linha do texto. Antes ele
        // tinha a altura do texto, 20 px: tocar na folga do poço não fazia
        // nada, e o dedo quase sempre cai na folga. O texto continua onde o
        // Figma desenhou, por recuo interno.
        var poco = p.campo && elCampo ? p.campo : null;
        if (poco) {
          ent.style.left = poco.x + 'px';
          ent.style.top = poco.y + 'px';
          ent.style.width = poco.w + 'px';
          ent.style.height = poco.h + 'px';
          ent.style.boxSizing = 'border-box';
          ent.style.paddingLeft = Math.max(0, p.valor.x - poco.x) + 'px';
          ent.style.paddingRight = Math.max(0, (poco.x + poco.w) - (p.valor.x + p.valor.w)) + 'px';
          ent.style.paddingTop = Math.max(0, p.valor.y - poco.y) + 'px';
          ent.style.paddingBottom = Math.max(0, (poco.y + poco.h) - (p.valor.y + p.valor.h)) + 'px';
        } else {
          ent.style.left = p.valor.x + 'px';
          ent.style.top = p.valor.y + 'px';
          ent.style.width = p.valor.w + 'px';
          ent.style.height = p.valor.h + 'px';
        }
        ent.style.lineHeight = p.valor.h + 'px';
        ent.style.fontFamily = p.valor.ff + ', sans-serif';
        ent.style.fontSize = p.valor.sz + 'px';
        ent.style.fontWeight = /ExtraBold/.test(p.valor.fst) ? '800'
          : /SemiBold/.test(p.valor.fst) ? '600' : '500';
        telaEl.appendChild(ent);
        primeiros.push({ campo: campo, el: ent, caixa: elCampo });

        // Aviso na linha do rótulo, à direita, dentro do próprio poço.
        var aviso = document.createElement('p');
        aviso.className = 'erro-campo erro-rotulo';
        aviso.id = id(campo + '-erro');
        aviso.setAttribute('role', 'alert');
        aviso.style.left = (p.rotulo ? p.rotulo.x : p.valor.x) + 'px';
        aviso.style.top = (p.rotulo ? p.rotulo.y : p.valor.y - 20) + 'px';
        aviso.style.width = (p.rotulo ? p.rotulo.w : p.valor.w) + 'px';
        aviso.style.lineHeight = (p.rotulo ? p.rotulo.h : 14) + 'px';
        telaEl.appendChild(aviso);

        function pintar() {
          var msg = erros[campo];
          aviso.textContent = msg || '';
          aviso.classList.toggle('ver', !!msg);
          ent.setAttribute('aria-invalid', msg ? 'true' : 'false');
          if (msg) ent.setAttribute('aria-describedby', aviso.id);
          else ent.removeAttribute('aria-describedby');
          if (elCampo) elCampo.classList.toggle('campo-errado', !!msg);
        }
        pintar();

        ent.addEventListener('input', function () {
          conta[campo] = ent.value;
          if (erros[campo]) { conferir(campo); pintar(); }
        });
        ent.addEventListener('blur', function () {
          conta[campo] = ent.value;
          if (ent.value) { conferir(campo); pintar(); }
          if (elCampo) elCampo.classList.remove('campo-aceso');
          if (elRotulo) elRotulo.classList.remove('rotulo-aceso');
        });
        // O foco acende o rótulo e um fio no pé do poço, em vez do anel lima
        // em volta do campo inteiro.
        ent.addEventListener('focus', function () {
          if (elCampo) elCampo.classList.add('campo-aceso');
          if (elRotulo) elRotulo.classList.add('rotulo-aceso');
        });
        ent.repintar = pintar;
      })(campo, pedacos(nos, i));
    }

    // Olho da senha: mostra e esconde de verdade.
    for (var k = 0; k < nos.length; k++) {
      if ((nos[k][1].n || '') !== 'botão · mostrar senha') continue;
      (function (a) {
        var alvo = document.createElement('button');
        alvo.type = 'button';
        alvo.className = 'alvo botao-nu';
        alvo.style.left = (a.x - 11) + 'px';
        alvo.style.top = (a.y - 11) + 'px';
        alvo.style.width = '44px';
        alvo.style.height = '44px';
        alvo.setAttribute('aria-label', 'Mostrar a senha');
        alvo.setAttribute('aria-pressed', 'false');
        telaEl.appendChild(alvo);
        alvo.addEventListener('click', function () {
          var ent = telaEl.querySelector('#' + id('senha'));
          if (!ent) return;
          var ver = ent.type === 'password';
          ent.type = ver ? 'text' : 'password';
          alvo.setAttribute('aria-pressed', ver ? 'true' : 'false');
          alvo.setAttribute('aria-label', ver ? 'Esconder a senha' : 'Mostrar a senha');
          ent.focus();
        });
      })(nos[k][1]);
      break;
    }

    // Aceite dos termos: caixa de verdade, área de toque de 44.
    for (var m = 0; m < nos.length; m++) {
      if ((nos[m][1].n || '') !== 'caixa de aceite') continue;
      (function (a, rotulo) {
        var elCaixa = achar(telaEl, a);
        var elRot = rotulo ? achar(telaEl, rotulo, 'tx') : null;
        if (elRot) elRot.id = id('aceite-rotulo');
        var cx = document.createElement('input');
        cx.type = 'checkbox';
        cx.className = 'aceite-real';
        cx.id = id('aceite');
        cx.checked = !!conta.aceito;
        if (elRot) cx.setAttribute('aria-labelledby', elRot.id);
        else cx.setAttribute('aria-label', 'Li e aceito os termos de uso e a política de privacidade');
        cx.style.left = (a.x + a.w / 2 - 22) + 'px';
        cx.style.top = (a.y + a.h / 2 - 22) + 'px';
        telaEl.appendChild(cx);
        if (elCaixa) elCaixa.classList.toggle('aceite-marcado', !!conta.aceito);

        // A folga entre a ação secundária e a CTA é o único lugar livre.
        var avisoA = document.createElement('p');
        avisoA.className = 'erro-campo erro-centro';
        avisoA.id = id('aceite-erro');
        avisoA.setAttribute('role', 'alert');
        avisoA.style.left = '28px';
        avisoA.style.top = '734px';
        avisoA.style.width = '334px';
        telaEl.appendChild(avisoA);

        function pintarA() {
          avisoA.textContent = erros.aceito || '';
          avisoA.classList.toggle('ver', !!erros.aceito);
          cx.setAttribute('aria-invalid', erros.aceito ? 'true' : 'false');
          if (elCaixa) elCaixa.classList.toggle('aceite-errado', !!erros.aceito);
        }
        pintarA();
        cx.repintar = pintarA;

        function trocar() {
          conta.aceito = cx.checked;
          if (elCaixa) elCaixa.classList.toggle('aceite-marcado', cx.checked);
          if (conta.aceito) { erros.aceito = null; pintarA(); }
        }
        cx.addEventListener('change', trocar);
        if (elRot) {
          elRot.style.cursor = 'pointer';
          elRot.addEventListener('click', function () { cx.checked = !cx.checked; trocar(); });
        }
      })(nos[m][1], (function () {
        for (var q = 0; q < nos.length; q++) if ((nos[q][1].n || '') === 'rótulo do aceite') return nos[q][1];
        return null;
      })());
      break;
    }

    return primeiros;
  }

  // --- tela 05.95: o código -------------------------------------------------
  function codigoTela(telaEl, base) {
    var nos = base.nos;
    var caixas = [];

    // O e-mail mascarado vem do que a pessoa digitou, não de um exemplo fixo.
    for (var s = 0; s < nos.length; s++) {
      var a0 = nos[s][1];
      if (a0.tx && /^Enviamos um código/.test(a0.tx)) {
        var el0 = achar(telaEl, a0);
        var end = enderecoDe(conta.email);
        if (el0 && end) {
          // O endereço vai numa linha própria e com mais peso: é o dado que a
          // pessoa precisa conferir, e ela chegou aqui pelo "Trocar o e-mail"
          // logo abaixo quando ele estiver errado.
          el0.textContent = '';
          el0.appendChild(document.createTextNode('Enviamos um código de 4 dígitos para'));
          el0.appendChild(document.createElement('br'));
          var forte = document.createElement('strong');
          forte.textContent = end;
          forte.style.color = '#fff7fa';
          el0.appendChild(forte);
          el0.style.whiteSpace = 'normal';
          el0.style.height = 'auto';
        } else if (el0) {
          el0.textContent = 'Enviamos um código de 4 dígitos para o seu e-mail.';
        }
        break;
      }
    }

    for (var i = 0; i < nos.length; i++) {
      var n = nos[i][1].n || '';
      if (!/^caixa · [1-4]$/.test(n)) continue;
      (function (a, pos) {
        // O cursor desenhado no Figma sai: quem pisca agora é o campo.
        for (var j = i + 1; j < nos.length; j++) {
          var f = nos[j][1];
          if (!dentro(a, f)) break;
          if ((f.n || '') === 'valor') { var ev = achar(telaEl, f); if (ev) ev.style.display = 'none'; }
        }
        var elC = achar(telaEl, a);
        var ent = document.createElement('input');
        ent.className = 'caixa-codigo';
        ent.type = 'text';
        ent.id = id('cod' + pos);
        ent.value = (conta.codigo || '').charAt(pos - 1) || '';
        ent.setAttribute('inputmode', 'numeric');
        ent.setAttribute('autocomplete', pos === 1 ? 'one-time-code' : 'off');
        ent.setAttribute('maxlength', '1');
        ent.setAttribute('aria-label', 'Dígito ' + pos + ' de 4');
        ent.style.left = a.x + 'px';
        ent.style.top = a.y + 'px';
        ent.style.width = a.w + 'px';
        ent.style.height = a.h + 'px';
        telaEl.appendChild(ent);
        caixas.push(ent);
        if (elC) elC.classList.add('caixa-codigo-fundo');

        // O fio da própria caixa vira lima no foco, em vez de somar um anel
        // por fora e ficar com borda dupla.
        ent.addEventListener('focus', function () {
          ent.select();
          if (elC) elC.classList.add('caixa-acesa');
        });
        ent.addEventListener('blur', function () {
          if (elC) elC.classList.remove('caixa-acesa');
        });
        ent.addEventListener('input', function () {
          var v = ent.value.replace(/\D/g, '').slice(-1);
          ent.value = v;
          juntar();
          if (v && caixas[pos]) caixas[pos].focus();
        });
        ent.addEventListener('keydown', function (e) {
          if (e.key === 'Backspace' && !ent.value && caixas[pos - 2]) {
            caixas[pos - 2].focus();
            caixas[pos - 2].value = '';
            juntar();
            e.preventDefault();
          }
          if (e.key === 'ArrowLeft' && caixas[pos - 2]) { caixas[pos - 2].focus(); e.preventDefault(); }
          if (e.key === 'ArrowRight' && caixas[pos]) { caixas[pos].focus(); e.preventDefault(); }
        });
        // Colar o código inteiro em qualquer uma das caixas.
        ent.addEventListener('paste', function (e) {
          var t = (e.clipboardData || global.clipboardData).getData('text') || '';
          var d = t.replace(/\D/g, '').slice(0, 4);
          if (!d) return;
          e.preventDefault();
          for (var q = 0; q < caixas.length; q++) caixas[q].value = d.charAt(q) || '';
          juntar();
          (caixas[Math.min(d.length, 3)] || caixas[3]).focus();
        });
      })(nos[i][1], caixas.length + 1);
    }

    function juntar() {
      conta.codigo = caixas.map(function (c) { return c.value; }).join('');
      if (erros.codigo && conta.codigo.length === 4) { erros.codigo = null; pintarCod(); }
    }

    var avisoC = document.createElement('p');
    avisoC.className = 'erro-campo erro-centro';
    avisoC.id = id('cod-erro');
    avisoC.setAttribute('role', 'alert');
    var prim = nos.filter(function (x) { return (x[1].n || '') === 'caixa · 1'; })[0];
    if (prim) {
      avisoC.style.left = '28px';
      avisoC.style.top = (prim[1].y + prim[1].h + 6) + 'px';
      avisoC.style.width = '334px';
    }
    telaEl.appendChild(avisoC);
    function pintarCod() {
      avisoC.textContent = erros.codigo || '';
      avisoC.classList.toggle('ver', !!erros.codigo);
      caixas.forEach(function (c) { c.setAttribute('aria-invalid', erros.codigo ? 'true' : 'false'); });
    }
    pintarCod();
    telaEl.repintarCodigo = pintarCod;

    // Contagem do reenvio: termina virando um botão de verdade.
    var rot = null;
    for (var r = 0; r < nos.length; r++) {
      var ar = nos[r][1];
      if (ar.tx && /^Reenviar o código/.test(ar.tx)) { rot = ar; break; }
    }
    if (rot) {
      var elR = achar(telaEl, rot);
      if (elR) {
        var vivo = document.createElement('div');
        vivo.className = 'reenvio';
        vivo.setAttribute('role', 'status');
        vivo.setAttribute('aria-live', 'polite');
        vivo.style.left = '28px';
        vivo.style.top = rot.y + 'px';
        vivo.style.width = '334px';
        vivo.style.fontFamily = rot.ff + ', sans-serif';
        vivo.style.fontSize = rot.sz + 'px';
        telaEl.appendChild(vivo);
        elR.style.display = 'none';

        limparRelogio();
        if (restam <= 0) restam = 28;
        function desenhar() {
          if (restam > 0) {
            vivo.textContent = 'Reenviar o código em 0:' + (restam < 10 ? '0' : '') + restam;
            vivo.classList.remove('reenvio-pronto');
            return;
          }
          limparRelogio();
          vivo.innerHTML = '';
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'reenvio-botao';
          b.textContent = 'Reenviar o código';
          vivo.appendChild(b);
          vivo.classList.add('reenvio-pronto');
          b.addEventListener('click', function () {
            restam = 28;
            vivo.textContent = 'Código reenviado. Confira a caixa de entrada.';
            setTimeout(function () {
              limparRelogio();
              desenhar();
              relogio = setInterval(function () { restam--; desenhar(); }, 1000);
            }, 1600);
          });
        }
        desenhar();
        relogio = setInterval(function () { restam--; desenhar(); }, 1000);
      }
    }

    setTimeout(function () { if (caixas[0]) caixas[0].focus(); }, 420);
  }

  // --- confirmação de descarte ---------------------------------------------
  function temRascunho() {
    return !!(conta.nome || conta.email || conta.senha);
  }

  function perguntarDescarte(aoSair) {
    var velho = document.querySelector('.dialogo');
    if (velho) velho.remove();
    var fundo = document.createElement('div');
    fundo.className = 'dialogo';
    fundo.setAttribute('role', 'alertdialog');
    fundo.setAttribute('aria-modal', 'true');
    fundo.setAttribute('aria-labelledby', 'dialogo-titulo');
    fundo.innerHTML =
      '<div class="dialogo-caixa">' +
      '<h2 id="dialogo-titulo">Descartar este cadastro?</h2>' +
      '<p>O que você já escreveu não fica guardado.</p>' +
      '<button type="button" data-acao="fica">Continuar preenchendo</button>' +
      '<button type="button" data-acao="sai" class="dialogo-saida">Descartar</button>' +
      '</div>';
    document.querySelector('.aparelho').appendChild(fundo);
    var fica = fundo.querySelector('[data-acao="fica"]');
    var sai = fundo.querySelector('[data-acao="sai"]');
    function fechar() { fundo.remove(); }
    fica.addEventListener('click', fechar);
    sai.addEventListener('click', function () {
      conta.nome = conta.email = conta.senha = ''; conta.aceito = false; conta.codigo = '';
      erros = {};
      fechar();
      aoSair();
    });
    fundo.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { fechar(); e.preventDefault(); }
      if (e.key !== 'Tab') return;
      // Foco preso dentro do diálogo, que é o que modal quer dizer.
      var alvos = [fica, sai];
      var k = alvos.indexOf(document.activeElement);
      var prox = e.shiftKey ? (k <= 0 ? alvos.length - 1 : k - 1) : (k === alvos.length - 1 ? 0 : k + 1);
      alvos[prox].focus();
      e.preventDefault();
    });
    fica.focus();
  }

  // --- portão da CTA --------------------------------------------------------
  // Devolve false quando a navegação não pode acontecer. O nav.js desfaz o
  // arraste quando recebe false, então a CTA volta sozinha para o começo.
  function permite(nome, lig) {
    if (nome === TELA_FORM) {
      if (lig.destino === '@voltar' || lig.no === 'ação secundária') {
        if (!temRascunho()) return true;
        perguntarDescarte(function () {
          if (lig.destino === '@voltar') global.AdotaNav.voltar();
          else global.AdotaNav.ir(lig.destino, lig.transicao, lig.ms);
        });
        return false;
      }
      var ok = true;
      ['nome', 'email', 'senha'].forEach(function (c) { if (!conferir(c)) ok = false; });
      if (!conta.aceito) { erros.aceito = 'Marque o aceite dos termos para criar a conta'; ok = false; }
      else erros.aceito = null;
      if (!ok) {
        var tela = document.querySelector('.tela[data-tela]');
        if (tela) {
          ['nome', 'email', 'senha'].forEach(function (c) {
            var e = tela.querySelector('#' + id(c));
            if (e && e.repintar) e.repintar();
          });
          var cx = tela.querySelector('#' + id('aceite'));
          if (cx && cx.repintar) cx.repintar();
          var primeiro = ['nome', 'email', 'senha'].filter(function (c) { return erros[c]; })[0];
          var foco = primeiro ? tela.querySelector('#' + id(primeiro))
                              : (erros.aceito ? cx : null);
          if (foco) { foco.focus(); sacudir(foco); }
        }
        return false;
      }
      restam = 28;
      return true;
    }
    if (nome === TELA_COD) {
      if (lig.destino === '@voltar') return true;
      if ((conta.codigo || '').length === 4) { limparRelogio(); return true; }
      erros.codigo = 'Digite os 4 dígitos que chegaram no e-mail.';
      var t = document.querySelector('.tela[data-tela]');
      if (t) {
        if (t.repintarCodigo) t.repintarCodigo();
        var c1 = t.querySelector('#' + id('cod1'));
        if (c1) { c1.focus(); sacudir(c1); }
      }
      return false;
    }
    return true;
  }

  function sacudir(el) {
    if (!el || !el.animate) return;
    if (global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' },
                { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' },
                { transform: 'translateX(0)' }], { duration: 280, easing: 'ease-out' });
  }

  // --- entrada --------------------------------------------------------------
  function colar(telaEl, nome, base, remontar) {
    if (nome !== TELA_COD) limparRelogio();
    if (nome === TELA_FORM) formulario(telaEl, base, remontar);
    else if (nome === TELA_COD) codigoTela(telaEl, base);
  }

  global.AdotaConta = {
    colar: colar,
    permite: permite,
    dados: function () { return conta; },
    primeiroNome: function () {
      var n = (conta.nome || '').trim().split(/\s+/)[0];
      return n || null;
    }
  };
})(window);
