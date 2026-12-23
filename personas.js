/* Quatro personas sintéticas percorrendo o app.
 *
 * Persona aqui não é retrato falado nem história de fundo: é um conjunto de
 * restrições que muda o que conta como defeito. A mesma tela que serve a quem
 * tem o polegar livre e a vista boa pode não servir a quem segura o celular
 * no ônibus ou a quem precisa aumentar a fonte. Então cada persona tem um
 * roteiro, um jeito de tocar e uma lista de pesos.
 *
 * Tudo o que sai daqui é medido no DOM renderizado, não suposto: tamanho de
 * alvo, distância entre alvos, altura de rolagem até a ação principal,
 * tamanho de letra, alvo que não existe debaixo de um elemento que parece
 * clicável, e tela de onde não se sai.
 *
 * Uso, no console da página:
 *   eval(await (await fetch('/personas.js')).text())
 *   await AdotaPersonas.rodar()            // as quatro
 *   await AdotaPersonas.uma('larissa')
 */
(function (global) {
  'use strict';

  var TELA_W = 390, TELA_H = 844;
  // Zona confortável do polegar numa mão, celular de 390x844: o arco que o
  // polegar alcança sem a mão escorregar. Medida de Hoober e Berkman, usada
  // como faixa, não como lei.
  var POLEGAR = { topo: 430, base: 790 };

  function esperar(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function telaAtual() {
    var t = document.querySelector('.tela[data-tela]');
    return t ? t.getAttribute('data-tela') : null;
  }

  function telaEl(nome) {
    var ts = document.querySelectorAll('.tela[data-tela]');
    for (var i = 0; i < ts.length; i++) {
      if (!nome || ts[i].getAttribute('data-tela') === nome) return ts[i];
    }
    return null;
  }

  // Duas telas convivem durante a transição. Espera sobrar uma só, e com o
  // nome certo quando o nome é conhecido.
  async function assentar(nome, teto) {
    var limite = Date.now() + (teto || 2500);
    while (Date.now() < limite) {
      var ts = document.querySelectorAll('.tela[data-tela]');
      if (ts.length === 1 && (!nome || ts[0].getAttribute('data-tela') === nome)) break;
      await esperar(60);
    }
    // e as animações de entrada
    var t = telaEl(nome);
    if (t && t.getAnimations) {
      var fim = Date.now() + 1800;
      while (Date.now() < fim) {
        var vivas = t.getAnimations({ subtree: true }).filter(function (a) {
          var d = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
          return a.playState === 'running' && d.iterations !== Infinity;
        });
        if (!vivas.length) break;
        await esperar(60);
      }
    }
    await esperar(80);
  }

  function retDe(el) {
    var r = el.getBoundingClientRect();
    var t = el.closest('.tela') || el.parentElement;
    var rt = t ? t.getBoundingClientRect() : { left: 0, top: 0 };
    return { x: r.left - rt.left, y: r.top - rt.top, w: r.width, h: r.height };
  }

  // --- medidas da tela ------------------------------------------------------

  // Tudo que a pessoa pode tocar: as áreas vindas das ligações, os controles
  // vivos, os campos de verdade e os botões de HTML.
  function alvos(t) {
    var lista = [];
    Array.prototype.forEach.call(t.querySelectorAll('.alvo'), function (a) {
      lista.push({ el: a, tipo: a.getAttribute('data-vivo') || a.getAttribute('data-no') || 'alvo', r: retDe(a) });
    });
    Array.prototype.forEach.call(t.querySelectorAll('button, input, [tabindex]'), function (a) {
      if (a.classList.contains('alvo')) return;
      lista.push({ el: a, tipo: a.tagName.toLowerCase(), r: retDe(a) });
    });
    // barras fixas moram fora da tela, numa camada irmã
    var ap = document.querySelector('.aparelho');
    if (ap) {
      Array.prototype.forEach.call(ap.querySelectorAll('.fixo-topo .alvo, .fixo-base .alvo'), function (a) {
        lista.push({ el: a, tipo: a.getAttribute('data-aba') || a.getAttribute('data-no') || 'barra', r: retDe(a) });
      });
    }
    return lista.filter(function (x) { return x.r.w > 2 && x.r.h > 2; });
  }

  // Elemento que promete toque e não entrega: nome de CTA, botão, ação, aba,
  // cartão ou link, sem nenhuma área de toque por cima.
  // Promessa explícita de ação: o nome diz que ali se toca. Isso conta na
  // nota, porque é defeito objetivo.
  var PROMETE = /^(CTA|CTA fixa|bot[ãa]o|a[çc][ãa]o|aba|link)\b/i;
  // Cartão e linha de lista são ambíguos: às vezes abrem alguma coisa, às
  // vezes são só informação com moldura. Isso sai em lista separada, para
  // olho humano decidir, e não tira ponto de ninguém.
  var TALVEZ = /^(cart[ãa]o|Row\/Item|Row\/Step|tile|Tile\/|rol[êe]|monograma)/i;

  function semToque(t, lista, regra, minW, minH) {
    var achados = [];
    Array.prototype.forEach.call(t.querySelectorAll('[data-n]'), function (el) {
      var n = el.getAttribute('data-n') || '';
      if (!regra.test(n)) return;
      var r = retDe(el);
      if (r.w < minW || r.h < minH) return;
      var cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      var coberto = lista.some(function (a) {
        return cx >= a.r.x - 2 && cx <= a.r.x + a.r.w + 2 && cy >= a.r.y - 2 && cy <= a.r.y + a.r.h + 2;
      });
      if (!coberto) achados.push({ no: n, r: r });
    });
    return achados;
  }

  function promessasVazias(t, lista) { return semToque(t, lista, PROMETE, 60, 24); }
  function cartoesSemToque(t, lista) { return semToque(t, lista, TALVEZ, 80, 40); }

  function pequenos(lista) {
    return lista.filter(function (a) {
      // o alvo pode ser menor que 44 se o espaço livre em volta compensar;
      // aqui vale o retângulo dele mesmo, que é o que o dedo encontra
      return a.r.w < 44 || a.r.h < 44;
    }).map(function (a) { return { tipo: a.tipo, w: Math.round(a.r.w), h: Math.round(a.r.h), y: Math.round(a.r.y) }; });
  }

  // Dois alvos colados só são problema quando pelo menos um é pequeno. Uma
  // barra de abas reparte a largura inteira em cinco colunas encostadas, e
  // isso não erra: cada coluna tem 68 px de largura e o dedo não tem como
  // escorregar para fora dela sem sair da barra.
  function colados(lista) {
    var pares = [];
    for (var i = 0; i < lista.length; i++) {
      for (var j = i + 1; j < lista.length; j++) {
        var a = lista[i].r, b = lista[j].r;
        var dx = Math.max(a.x - (b.x + b.w), b.x - (a.x + a.w));
        var dy = Math.max(a.y - (b.y + b.h), b.y - (a.y + a.h));
        // só interessa quando um está ao lado ou abaixo do outro, não dentro
        if (dx <= -1 && dy <= -1) continue;
        var folga = Math.max(dx, dy);
        if (folga < 0 || folga >= 8) continue;
        var grandes = Math.min(a.w, a.h) >= 44 && Math.min(b.w, b.h) >= 44;
        if (grandes) continue;
        pares.push({ a: lista[i].tipo, b: lista[j].tipo, folga: Math.round(folga) });
      }
    }
    return pares;
  }

  // Texto pequeno não é tudo igual. Rótulo curto em caixa alta, com espaço
  // entre letras e peso alto, é marcador: ninguém lê "SEM VAGA" linha a linha,
  // reconhece de relance. Frase é outra coisa, e frase pequena cansa. Só a
  // frase conta na nota; o marcador sai em lista à parte, para conferência.
  function ehFrase(txt) {
    return /[a-zàáâãéêíóôõúç]/.test(txt) && /\s/.test(txt) && txt.length > 18;
  }

  function letrasMiudas(t) {
    var frases = [], rotulos = [];
    Array.prototype.forEach.call(t.querySelectorAll('[data-n]'), function (el) {
      if (!el.textContent || !el.textContent.trim()) return;
      var e = getComputedStyle(el);
      var tam = parseFloat(e.fontSize);
      if (!tam || tam >= 12) return;
      var txt = el.textContent.trim();
      var reg = { tam: Math.round(tam * 10) / 10, txt: txt.slice(0, 40) };
      (ehFrase(txt) ? frases : rotulos).push(reg);
    });
    return { frases: frases, rotulos: rotulos };
  }

  function alturaERolagem(t, lista) {
    var h = t.getBoundingClientRect().height;
    // A ação principal é a que o desenho chama de ação. Numa tela que é lista
    // longa, como o perfil, o último alvo largo não é "a ação": é o último
    // item da lista, e medir rolagem até ele não diz nada.
    var cta = null;
    Array.prototype.forEach.call(t.querySelectorAll('[data-n^="CTA"]'), function (el) {
      var r = retDe(el);
      if (r.w < 200) return;
      if (!cta || r.y > cta.y) cta = r;
    });
    return { altura: Math.round(h), rolagemAteCTA: cta ? Math.max(0, Math.round(cta.y + cta.h - TELA_H)) : 0 };
  }

  function foraDoPolegar(lista, h) {
    // Só conta na primeira dobra, e só na faixa entre o cabeçalho e o começo
    // do arco do polegar. O cabeçalho em si fica alto em qualquer app e não
    // é defeito; o que incomoda é ação pequena solta no meio de cima.
    return lista.filter(function (a) {
      if (a.r.y > TELA_H) return false;
      if (a.r.w >= 240) return false;          // faixa larga sempre alcança
      if (a.r.y < 120) return false;           // cabeçalho
      var cy = a.r.y + a.r.h / 2;
      return cy < POLEGAR.topo - 120;
    }).length;
  }

  function semSaida(t, lista, nome) {
    // A capa de tela inteira do splash é uma saída: ela leva adiante com um
    // toque em qualquer lugar. Ela não carrega data-destino, então precisa
    // ser contada à parte.
    if (t.querySelector('.alvo-frame')) return null;
    var temVolta = lista.some(function (a) {
      var d = a.el.getAttribute && a.el.getAttribute('data-destino');
      return d === '@voltar' || a.tipo === 'voltar' || /voltar/i.test(a.tipo || '');
    });
    var temBarra = !!document.querySelector('.fixo-base .alvo, .alvo[data-aba]');
    var temAvanco = lista.some(function (a) {
      var d = a.el.getAttribute && a.el.getAttribute('data-destino');
      return d && d !== '@voltar';
    });
    return (!temVolta && !temBarra && !temAvanco) ? nome : null;
  }

  function medir(nome) {
    var t = telaEl(nome);
    if (!t) return { tela: nome, erro: 'não montou' };
    var lista = alvos(t);
    var al = alturaERolagem(t, lista);
    return {
      tela: nome,
      alvos: lista.length,
      promessasVazias: promessasVazias(t, lista),
      cartoesSemToque: cartoesSemToque(t, lista).map(function (c) { return c.no; }),
      pequenos: pequenos(lista),
      colados: colados(lista),
      letrasMiudas: letrasMiudas(t).frases,
      rotulosMiudos: letrasMiudas(t).rotulos.length,
      altura: al.altura,
      rolagemAteCTA: al.rolagemAteCTA,
      foraDoPolegar: foraDoPolegar(lista, al.altura),
      semSaida: semSaida(t, lista, nome)
    };
  }

  // --- as quatro personas ---------------------------------------------------
  // O roteiro é a sequência de telas que a pessoa percorre para fazer o que
  // veio fazer. Os pesos dizem quanto cada tipo de defeito tira da nota dela.

  var PERSONAS = {
    larissa: {
      nome: 'Larissa, 26, primeira adoção',
      contexto: 'Vai adotar o primeiro gato. Usa o app no ônibus, de pé, uma mão só, ' +
                'com o celular na altura do peito. Tem pressa e pouca paciência com formulário.',
      roteiro: ['01 · Splash · Boas-vindas', '05.5 · Entrada · Primeiro acesso',
                '05.9 · Entrada · Criar a conta', '05.95 · Entrada · Confirmar o e-mail',
                '05.8 · Entrada · Escolher o tema', '06 · Cadastro 01 de 04 · Quem é você',
                '07 · Cadastro 02 de 04 · Onde e com quem mora',
                '08 · Cadastro 03 de 04 · Condições e histórico',
                '09 · Cadastro 04 de 04 · Compromissos', '10 · Início · Painel do tutor',
                '11 · Match · Descoberta · Manguito', '12 · Match · Deu Match',
                '15 · Processo · Etapas da adoção'],
      pesos: { rolagem: 3, polegar: 2, vazias: 2, pequenos: 1, colados: 1, miudas: 0, semSaida: 3 }
    },
    nelson: {
      nome: 'Seu Nelson, 68, baixa visão',
      contexto: 'Perdeu a cadela de quinze anos e quer adotar outra. Enxerga mal de perto, ' +
                'usa o celular com a fonte do sistema aumentada e toca com o indicador, sem firmeza.',
      roteiro: ['01 · Splash · Boas-vindas', '05.5 · Entrada · Primeiro acesso',
                '05.6 · Entrada · Quem já tem conta', '10 · Início · Painel do tutor',
                '11 · Match · Descoberta · Manguito', '14 · Compatibilidade · Análise detalhada',
                '15 · Processo · Etapas da adoção', '15.2 · Processo · Escolher horário',
                '15.3 · Processo · Entrevista agendada', '20 · Perfil · Tutor'],
      pesos: { rolagem: 1, polegar: 0, vazias: 2, pequenos: 3, colados: 3, miudas: 3, semSaida: 2 }
    },
    marta: {
      nome: 'Dona Marta, 54, coordena uma ONG',
      contexto: 'Cuida de trinta animais e responde pelo CNPJ. Quer saber o que o app mostra ' +
                'dela para quem adota, e para onde vai o dinheiro das doações.',
      roteiro: ['10 · Início · Painel do tutor', '21 · Perfil · ONG',
                '21.2 · ONG · Animais disponíveis', '16 · Doar · Apoio e prestação de contas',
                '33 · Doar · Doação confirmada', '36 · Processo · Conversa com a ONG',
                '20 · Perfil · Tutor', '37 · Perfil · Animais salvos'],
      pesos: { rolagem: 1, polegar: 0, vazias: 3, pequenos: 1, colados: 1, miudas: 2, semSaida: 3 }
    },
    caio: {
      nome: 'Caio, 33, já tentou adotar e desistiu',
      contexto: 'Preencheu formulário em outro app, nunca recebeu resposta e desistiu. ' +
                'Volta desconfiado: testa cada botão e desiste de novo no primeiro que não faz nada.',
      roteiro: ['10 · Início · Painel do tutor', '17 · Rolês · Eventos perto de você',
                '18 · Rolê · Feira de adoção do Ibirapuera', '30 · Lotado · Evento sem vagas',
                '35 · Rolê · Na fila de espera', '28 · Espera · Fila sem posição definida',
                '27 · Negativa · Candidatura não aprovada', '25 · Erro · Documento recusado',
                '24 · Erro · Sem conexão', '22 · Estado vazio · Baralho sem combinações'],
      pesos: { rolagem: 1, polegar: 0, vazias: 3, pequenos: 1, colados: 1, miudas: 1, semSaida: 3 }
    }
  };

  function pontuar(medidas, pesos) {
    var p = 100, itens = [];
    medidas.forEach(function (m) {
      if (m.erro) { p -= 10; itens.push({ tela: m.tela, o_que: 'tela não montou', tira: 10 }); return; }
      if (m.promessasVazias.length) {
        var t1 = Math.min(12, m.promessasVazias.length * pesos.vazias);
        p -= t1;
        itens.push({ tela: m.tela, o_que: m.promessasVazias.length + ' elemento(s) com cara de ação e sem toque',
                     quais: m.promessasVazias.map(function (v) { return v.no; }).slice(0, 6), tira: t1 });
      }
      if (m.pequenos.length) {
        var t2 = Math.min(9, m.pequenos.length * pesos.pequenos);
        p -= t2;
        itens.push({ tela: m.tela, o_que: m.pequenos.length + ' alvo(s) abaixo de 44 px',
                     quais: m.pequenos.slice(0, 6), tira: t2 });
      }
      if (m.colados.length) {
        var t3 = Math.min(8, m.colados.length * pesos.colados);
        p -= t3;
        itens.push({ tela: m.tela, o_que: m.colados.length + ' par(es) de alvo com menos de 8 px entre eles',
                     quais: m.colados.slice(0, 5), tira: t3 });
      }
      if (m.letrasMiudas.length && pesos.miudas) {
        var t4 = Math.min(8, m.letrasMiudas.length * pesos.miudas);
        p -= t4;
        itens.push({ tela: m.tela, o_que: m.letrasMiudas.length + ' texto(s) abaixo de 12 px',
                     quais: m.letrasMiudas.slice(0, 6), tira: t4 });
      }
      if (m.rolagemAteCTA > 160 && pesos.rolagem) {
        var t5 = Math.min(8, Math.round(m.rolagemAteCTA / 160) * pesos.rolagem);
        p -= t5;
        itens.push({ tela: m.tela, o_que: 'precisa rolar ' + m.rolagemAteCTA + ' px para chegar na ação', tira: t5 });
      }
      if (m.foraDoPolegar > 2 && pesos.polegar) {
        var t6 = Math.min(6, m.foraDoPolegar * pesos.polegar);
        p -= t6;
        itens.push({ tela: m.tela, o_que: m.foraDoPolegar + ' alvo(s) pequenos no topo, fora do alcance do polegar', tira: t6 });
      }
      if (m.semSaida) {
        p -= pesos.semSaida * 4;
        itens.push({ tela: m.tela, o_que: 'sem volta, sem barra e sem avanço: beco', tira: pesos.semSaida * 4 });
      }
    });
    itens.sort(function (a, b) { return b.tira - a.tira; });
    return { nota: Math.max(0, Math.round(p)), itens: itens };
  }

  async function uma(chave) {
    var P = PERSONAS[chave];
    if (!P) return { erro: 'persona desconhecida: ' + chave };
    // o portão do cadastro atrapalha o roteiro de quem já se cadastrou
    if (global.AdotaCadastro) global.AdotaCadastro.concluir();
    var medidas = [];
    for (var i = 0; i < P.roteiro.length; i++) {
      var nome = P.roteiro[i];
      global.AdotaNav.ir(nome, 'INSTANT', 0);
      await assentar(nome);
      var d = document.querySelector('.dialogo');
      if (d) d.remove();
      medidas.push(medir(nome));
    }
    var nota = pontuar(medidas, P.pesos);
    return { persona: P.nome, contexto: P.contexto, telas: P.roteiro.length,
             nota: nota.nota, achados: nota.itens, medidas: medidas };
  }

  async function rodar() {
    var saida = {};
    var chaves = Object.keys(PERSONAS);
    for (var i = 0; i < chaves.length; i++) saida[chaves[i]] = await uma(chaves[i]);
    return saida;
  }

  global.AdotaPersonas = {
    rodar: rodar, uma: uma, medir: medir, personas: PERSONAS, assentar: assentar
  };
})(window);
