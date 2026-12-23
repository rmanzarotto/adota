/* Adota, navegável em HTML. Baralho de animais.
 *
 * O Figma desenha quatro cartas fixas (Manguito, Bento, Luna, Mingau) porque
 * um protótipo estático precisa de telas. O app de verdade tem um baralho, e
 * era daí que vinha o erro relatado: recusar o Manguito e curtir outro animal
 * devolvia o Manguito no "Deu Match", e "continuar explorando" voltava sempre
 * para a mesma carta.
 *
 * Aqui o baralho é de verdade: 22 animais, ordem embaralhada, nenhum repete
 * antes de acabar a pilha, e o animal que estava na frente na hora do toque é
 * o que aparece no match, no super match e na confirmação.
 *
 * O desenho não muda: este arquivo só troca o conteúdo dos nós que o Figma já
 * tem (foto, nome, idade, ficha, distância, afinidade, ONG) e remede as
 * pílulas, para que um rótulo mais comprido não estoure a badge.
 */

(function (global) {
  'use strict';

  var D = global.ADOTA;

  // A foto do tutor. Serve para separar o retrato do animal do avatar.
  var AVATAR = '80bd7f03be87637064d4fd32219085d8566dd9a4';

  var QUATRO = 'Abrigo Quatro Patas';
  var PELUDOS = 'Amigos dos Peludos SP';

  // "do Abrigo Quatro Patas" não vira "do Amigos dos Peludos SP": a troca de
  // ONG leva junto a preposição. Uma é nome masculino singular, a outra é
  // plural, e sem esta tabela a frase sai errada em toda carta de gato.
  var REGENCIA = {};
  REGENCIA[QUATRO] = { art: 'o', de: 'do', em: 'no', por: 'pelo', a: 'ao' };
  REGENCIA[PELUDOS] = { art: 'os', de: 'dos', em: 'nos', por: 'pelos', a: 'aos' };
  REGENCIA['Abrigo Raiz'] = { art: 'o', de: 'do', em: 'no', por: 'pelo', a: 'ao' };

  // --- os 22 animais ------------------------------------------------------
  // pct é a afinidade com o perfil do Rafael, que é o tutor logado.
  var ANIMAIS = [
    { nome: 'Manguito', art: 'a', esp: 'cao', idade: '2 anos', pct: 94,
      ficha: 'Fêmea · Porte médio (14 kg) · Resgatada em Pinheiros',
      tr: ['VACINADA E CASTRADA', 'DÓCIL C/ CRIANÇAS', 'ENERGIA MÉDIA'],
      ong: QUATRO, nota: '4,9', dist: '4,2 km · Perdizes',
      foto: '1edff5e613706c80b513d8638021f3a0c3ecc693' },
    { nome: 'Bento', art: 'o', esp: 'cao', idade: '8 meses', pct: 88,
      ficha: 'Macho · Porte pequeno (6 kg) · Resgatado na Lapa',
      tr: ['VACINADO', 'SOCIÁVEL C/ GATOS', 'ENERGIA ALTA'],
      ong: PELUDOS, nota: '4,8', dist: '2,8 km · Lapa',
      foto: '06f5b3d48db4e18bd32129755b9f01ea87e6767e' },
    { nome: 'Luna', art: 'a', esp: 'cao', idade: '4 anos', pct: 76,
      ficha: 'Fêmea · Porte grande (26 kg) · Resgatada na Mooca',
      tr: ['CASTRADA', 'PRECISA DE QUINTAL', 'ENERGIA MÉDIA'],
      ong: QUATRO, nota: '4,9', dist: '7,1 km · Mooca',
      foto: '1e021b805558f9a6a973c23d88fc1a4744742dea' },
    { nome: 'Mingau', art: 'o', esp: 'gato', idade: '1 ano', pct: 69,
      ficha: 'Macho · Felino (4 kg) · Resgatado em Pinheiros',
      tr: ['VACINADO E CASTRADO', 'CONVIVE C/ GATOS', 'CUIDADO ESPECIAL'],
      ong: PELUDOS, nota: '4,8', dist: '1,4 km · Pinheiros',
      foto: '946f53d7d68552b3d06badd83764801d6b88f789' },
    { nome: 'Pipoca', art: 'a', esp: 'cao', idade: '3 anos', pct: 85,
      ficha: 'Fêmea · Porte médio (12 kg) · Resgatada no Butantã',
      tr: ['VACINADA E CASTRADA', 'DÓCIL C/ CRIANÇAS', 'ENERGIA ALTA'],
      ong: QUATRO, nota: '4,9', dist: '5,6 km · Butantã',
      foto: '4a03c47f623fc963f4f4fcb1ac0c3ff5edff29e7' },
    { nome: 'Nina', art: 'a', esp: 'gato', idade: '2 anos', pct: 81,
      ficha: 'Fêmea · Felina (3,6 kg) · Resgatada na Vila Madalena',
      tr: ['VACINADA E CASTRADA', 'CONVIVE C/ GATOS', 'ENERGIA BAIXA'],
      ong: PELUDOS, nota: '4,8', dist: '3,3 km · V. Madalena',
      foto: 'f9ba87d49451abac397d3f4e179636f98c20346c' },
    { nome: 'Tião', art: 'o', esp: 'cao', idade: '5 anos', pct: 91,
      ficha: 'Macho · Porte grande (28 kg) · Resgatado na Barra Funda',
      tr: ['VACINADO E CASTRADO', 'PRECISA DE QUINTAL', 'ENERGIA MÉDIA'],
      ong: QUATRO, nota: '4,9', dist: '6,4 km · Barra Funda',
      foto: '5db51a2dd0fc5a483caa552af31ec55c3a568c42' },
    { nome: 'Amora', art: 'a', esp: 'gato', idade: '1 ano', pct: 88,
      ficha: 'Fêmea · Felina (3,2 kg) · Resgatada na Bela Vista',
      tr: ['VACINADA E CASTRADA', 'CONVIVE C/ GATOS', 'ENERGIA ALTA'],
      ong: PELUDOS, nota: '4,8', dist: '4,8 km · Bela Vista',
      foto: '2d6a9a1bfe682a35a95eb2ce0fac5eb3f87034af' },
    { nome: 'Pingo', art: 'o', esp: 'cao', idade: '10 meses', pct: 84,
      ficha: 'Macho · Porte médio (11 kg) · Resgatado no Ipiranga',
      tr: ['VACINADO', 'DÓCIL C/ CRIANÇAS', 'ENERGIA ALTA'],
      ong: QUATRO, nota: '4,9', dist: '8,2 km · Ipiranga',
      foto: '75e2a2f41618e2c4a7b6e57c6dce1ed859bb0a4b' },
    { nome: 'Jurema', art: 'a', esp: 'cao', idade: '9 anos', pct: 79,
      ficha: 'Fêmea · Porte médio (15 kg) · Resgatada no Belém',
      tr: ['VACINADA E CASTRADA', 'ROTINA CALMA', 'ENERGIA BAIXA'],
      ong: PELUDOS, nota: '4,8', dist: '9,5 km · Belém',
      foto: '4490b4314f42db2397c0e8cc1d6a47cc1046fc2c' },
    { nome: 'Bolinha', art: 'o', esp: 'gato', idade: '3 anos', pct: 76,
      ficha: 'Macho · Felino (4,8 kg) · Resgatado na Penha',
      tr: ['VACINADO E CASTRADO', 'CONVIVE C/ GATOS', 'ENERGIA MÉDIA'],
      ong: QUATRO, nota: '4,9', dist: '11,3 km · Penha',
      foto: '177528b6125face3035583f0f11f5648bab31c6c' },
    { nome: 'Nuvem', art: 'a', esp: 'gato', idade: '4 anos', pct: 74,
      ficha: 'Fêmea · Felina (3,9 kg) · Resgatada em Santana',
      tr: ['VACINADA E CASTRADA', 'AMBIENTE INTERNO', 'ENERGIA BAIXA'],
      ong: PELUDOS, nota: '4,8', dist: '7,8 km · Santana',
      foto: '6260040e4c4debe8af1c751d2154534385e0a517' },
    { nome: 'Chico', art: 'o', esp: 'cao', idade: '6 anos', pct: 71,
      ficha: 'Macho · Porte grande (30 kg) · Resgatado no Tatuapé',
      tr: ['VACINADO E CASTRADO', 'PRECISA DE QUINTAL', 'ROTINA CALMA'],
      ong: QUATRO, nota: '4,9', dist: '10,1 km · Tatuapé',
      foto: '84e839c5a6e556c7cd7042e820671aebfa2ee91c' },
    { nome: 'Fubá', art: 'o', esp: 'cao', idade: '5 meses', pct: 68,
      ficha: 'Macho · Porte pequeno (4 kg) · Resgatado na Casa Verde',
      tr: ['PRIMEIRA VACINA', 'DÓCIL C/ CRIANÇAS', 'ENERGIA ALTA'],
      ong: PELUDOS, nota: '4,8', dist: '8,7 km · Casa Verde',
      foto: '7560d84ab39f9152a1419f3110b9e92b4d90c1f1' },
    { nome: 'Safira', art: 'a', esp: 'gato', idade: '2 anos', pct: 83,
      ficha: 'Fêmea · Felina (3,4 kg) · Resgatada no Cambuci',
      tr: ['VACINADA E CASTRADA', 'CONVIVE C/ GATOS', 'ENERGIA MÉDIA'],
      ong: QUATRO, nota: '4,9', dist: '6,9 km · Cambuci',
      foto: '7b80bfd6467e83ad932b98bfaa752c7043c55200' },
    { nome: 'Tufão', art: 'o', esp: 'cao', idade: '3 anos', pct: 77,
      ficha: 'Macho · Porte médio (16 kg) · Resgatado na Freguesia',
      tr: ['VACINADO E CASTRADO', 'ROTINA ATIVA', 'ENERGIA ALTA'],
      ong: PELUDOS, nota: '4,8', dist: '12,4 km · Freguesia',
      foto: 'fc4a80d280ef7a5ac075b43c5e2a2a169081b678' },
    { nome: 'Maracujá', art: 'o', esp: 'gato', idade: '7 anos', pct: 66,
      ficha: 'Macho · Felino (5,2 kg) · Resgatado no Brás',
      tr: ['VACINADO E CASTRADO', 'AMBIENTE INTERNO', 'ENERGIA BAIXA'],
      ong: QUATRO, nota: '4,9', dist: '9,8 km · Brás',
      foto: 'c7b74f93dbd3aee84da02c51728708a1db9af3cd' },
    { nome: 'Dandara', art: 'a', esp: 'cao', idade: '2 anos', pct: 86,
      ficha: 'Fêmea · Porte médio (13 kg) · Resgatada no Grajaú',
      tr: ['VACINADA E CASTRADA', 'DÓCIL C/ CRIANÇAS', 'ENERGIA MÉDIA'],
      ong: PELUDOS, nota: '4,8', dist: '18,2 km · Grajaú',
      foto: '6b0971b3dafc9030f5e1d7da74997bde188fca58' },
    { nome: 'Zuca', art: 'o', esp: 'cao', idade: '4 anos', pct: 73,
      ficha: 'Macho · Porte médio (17 kg) · Resgatado na Água Branca',
      tr: ['VACINADO E CASTRADO', 'CUIDADO ESPECIAL', 'ROTINA CALMA'],
      ong: QUATRO, nota: '4,9', dist: '5,1 km · Água Branca',
      foto: '4a320afeced4dcc300c09677f99df2977f4bebc3' },
    { nome: 'Pérola', art: 'a', esp: 'gato', idade: '5 anos', pct: 70,
      ficha: 'Fêmea · Felina (4,1 kg) · Resgatada no Paraíso',
      tr: ['VACINADA E CASTRADA', 'AMBIENTE INTERNO', 'ENERGIA MÉDIA'],
      ong: PELUDOS, nota: '4,8', dist: '4,4 km · Paraíso',
      foto: 'f68b22709a07f5c926fd61749a907084d5778bfb' },
    { nome: 'Barão', art: 'o', esp: 'cao', idade: '7 anos', pct: 64,
      ficha: 'Macho · Porte grande (32 kg) · Resgatado em Pirituba',
      tr: ['VACINADO E CASTRADO', 'PRECISA DE QUINTAL', 'ROTINA CALMA'],
      ong: QUATRO, nota: '4,9', dist: '13,6 km · Pirituba',
      foto: '86138c50ab83a3522111c3c46da96cefe26ffaf6' },
    { nome: 'Quiabo', art: 'o', esp: 'gato', idade: '1 ano', pct: 62,
      ficha: 'Macho · Felino (3,8 kg) · Resgatado na Mooca',
      tr: ['VACINADO', 'CONVIVE C/ GATOS', 'ENERGIA ALTA'],
      ong: PELUDOS, nota: '4,8', dist: '7,4 km · Mooca',
      foto: '6dde6c148f53286019697ecde6e24966760cd711' }
  ];

  var PORNOME = {};
  ANIMAIS.forEach(function (a, i) { PORNOME[a.nome.toLowerCase()] = i; });

  // --- estado do baralho --------------------------------------------------
  var filtro = 'tudo';       // tudo, cao, gato
  var porteFiltro = 'tudo';  // tudo, pequeno, medio, grande
  var idadeFiltro = 'tudo';  // tudo, filhote, adulto, idoso
  var COTA_SEMANA = 3;       // super matches por semana
  var cota = COTA_SEMANA;    // quantos ainda restam
  var ordem = [];
  var pos = 0;
  var escolhido = null;      // o animal que recebeu curtida ou super match
  var salvos = {};           // nome: true

  function embaralhar(lista) {
    var a = lista.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // O Manguito abre o baralho porque é ele que está desenhado na tela 11 do
  // Figma. O resto vem embaralhado, então duas sessões não veem a mesma fila.
  // Porte e idade saem da própria ficha, que já traz "Porte médio (14 kg)" e
  // "2 anos". Ler dali evita um segundo campo que pode discordar do texto.
  function porteDe(a) {
    var m = /Porte (pequeno|m[ée]dio|grande)/i.exec(a.ficha || '');
    if (!m) return 'medio';
    var p = m[1].toLowerCase();
    return p === 'grande' ? 'grande' : (p === 'pequeno' ? 'pequeno' : 'medio');
  }
  function anosDe(a) {
    var s = String(a.idade || '');
    if (/m[êe]s/i.test(s)) return 0;
    var m = /(\d+)/.exec(s);
    return m ? parseInt(m[1], 10) : 2;
  }
  // Até 1 ano é filhote, de 2 a 6 é adulto, 7 em diante é idoso. É a faixa que
  // as ONGs usam para falar de adoção, e é a que deixa as três opções do
  // painel com animal de verdade atrás.
  function faixaEtariaDe(a) {
    var n = anosDe(a);
    return n <= 1 ? 'filhote' : (n <= 6 ? 'adulto' : 'idoso');
  }

  function passaNoFiltro(a) {
    if (filtro !== 'tudo' && a.esp !== filtro) return false;
    if (porteFiltro !== 'tudo' && porteDe(a) !== porteFiltro) return false;
    if (idadeFiltro !== 'tudo' && faixaEtariaDe(a) !== idadeFiltro) return false;
    return true;
  }

  function montarOrdem(primeiro) {
    var todos = [];
    for (var i = 0; i < ANIMAIS.length; i++) {
      if (!passaNoFiltro(ANIMAIS[i])) continue;
      todos.push(i);
    }
    // Filtro que não sobra ninguém é filtro quebrado: a tela ficaria sem carta
    // e sem explicação. Mantém o que havia e quem chamou decide o que dizer.
    if (!todos.length) return false;
    var cabeca = [];
    if (primeiro !== undefined && todos.indexOf(primeiro) >= 0) {
      cabeca = [primeiro];
      todos = todos.filter(function (k) { return k !== primeiro; });
    }
    ordem = cabeca.concat(embaralhar(todos));
    pos = 0;
    return true;
  }

  montarOrdem(0);

  function atual() { return ANIMAIS[ordem[pos]] || ANIMAIS[0]; }
  function seguinte() { return ANIMAIS[ordem[(pos + 1) % ordem.length]] || ANIMAIS[0]; }
  function acabou() { return pos >= ordem.length - 1; }

  function avancar() {
    if (pos < ordem.length - 1) { pos++; return true; }
    return false;
  }

  function reiniciar() { montarOrdem(ordem[0]); }

  function irPara(nome) {
    var k = PORNOME[String(nome || '').toLowerCase()];
    if (k === undefined) return false;
    var onde = ordem.indexOf(k);
    if (onde < 0) { ordem.unshift(k); onde = 0; }
    pos = onde;
    return true;
  }

  function trocarFiltro(novo) {
    if (['tudo', 'cao', 'gato'].indexOf(novo) < 0 || novo === filtro) return false;
    var antes = filtro;
    filtro = novo;
    // Com porte e idade ligados no painel, trocar a espécie pode zerar o
    // baralho. Nesse caso o chip não muda, em vez de deixar a tela sem carta.
    if (montarOrdem() === false) { filtro = antes; return false; }
    return true;
  }

  function marcar() { escolhido = atual(); return escolhido; }

  // Cota de super match. Gastar é um caminho só: quem chamar aqui já passou
  // pela confirmação da tela 11.5.
  function cotaRestante() { return cota; }
  function temCota() { return cota > 0; }
  function gastarCota() {
    if (cota <= 0) return false;
    cota--;
    return true;
  }
  function devolverCota() { if (cota < COTA_SEMANA) cota++; }
  function oEscolhido() { return escolhido || atual(); }

  // A ordem importa: quem foi salvo por último abre a lista de salvos, que é
  // o que a pessoa acabou de fazer e espera ver primeiro.
  var ordemSalvos = [];
  function salvar(nome) {
    var n = nome || atual().nome;
    salvos[n] = !salvos[n];
    if (salvos[n]) ordemSalvos.unshift(n);
    else ordemSalvos = ordemSalvos.filter(function (x) { return x !== n; });
    return salvos[n];
  }
  function estaSalvo(nome) { return !!salvos[nome || atual().nome]; }
  function salvosLista() {
    return ordemSalvos.map(function (n) {
      var k = PORNOME[n.toLowerCase()];
      return k === undefined ? null : ANIMAIS[k];
    }).filter(Boolean);
  }

  // --- medição de texto ---------------------------------------------------
  // A régua tem que ser a mesma do renderizador: mesma família, mesmo peso,
  // mesmo corpo e mesmo espaçamento entre letras.
  var lona = null;
  function peso(fst) {
    if (!fst) return 400;
    if (/Black/i.test(fst)) return 900;
    if (/ExtraBold|Extra Bold/i.test(fst)) return 800;
    if (/Bold/i.test(fst)) return 700;
    if (/Semi/i.test(fst)) return 600;
    if (/Medium/i.test(fst)) return 500;
    if (/Light/i.test(fst)) return 300;
    return 400;
  }
  function medir(txt, a) {
    if (!lona) lona = document.createElement('canvas').getContext('2d');
    lona.font = peso(a.fst) + ' ' + a.sz + 'px "' + a.ff + '", system-ui, sans-serif';
    var w = lona.measureText(txt).width;
    if (a.ls) {
      var passo = a.ls[0] === '%' ? a.sz * a.ls[1] / 100 : a.ls[1];
      w += passo * txt.length;
    }
    return w;
  }

  // --- plano por tela -----------------------------------------------------
  // Descobre uma vez onde ficam as peças de cada carta, pelo papel do nó e
  // não por índice fixo, para continuar valendo se a tela mudar no Figma.
  var PLANOS = {};

  function temFoto(a) {
    return !!(a.f && a.f.length && a.f.some(function (p) { return p.t === 'i'; }));
  }
  function hashDe(a) {
    for (var i = 0; i < a.f.length; i++) if (a.f[i].t === 'i') return a.f[i].h;
    return null;
  }

  // Só as telas do fluxo de match trocam de animal. A tela 10 e os perfis de
  // ONG têm elenco próprio, e mexer neles trocaria a foto dos recomendados.
  var DO_BARALHO = /^(11(\.\d)?|12|13) · /;

  function plano(nome) {
    if (PLANOS[nome] !== undefined) return PLANOS[nome];
    if (!DO_BARALHO.test(nome)) return (PLANOS[nome] = null);
    var tela = D.telas[nome];
    if (!tela) return (PLANOS[nome] = null);

    var nos = tela.nos;
    var p = { cartas: [], retratos: [], apelidos: [], textos: [], base: null, baseOng: null };
    var carta = null;

    for (var i = 0; i < nos.length; i++) {
      var tipo = nos[i][0], a = nos[i][1];

      if (temFoto(a) && hashDe(a) !== AVATAR) {
        if (a.n === 'foto do animal') { carta = { foto: i, tr: [] }; p.cartas.push(carta); }
        else p.retratos.push(i);
        continue;
      }

      if (tipo !== 't' || a.tx === undefined) continue;
      p.textos.push(i);

      if (!p.base) {
        var k = PORNOME[a.tx.toLowerCase()];
        if (k !== undefined) p.base = ANIMAIS[k].nome;
      }
      // A ONG aparece sozinha na linha da carta e dentro de frase nas telas de
      // match. Procurar só pela igualdade deixava a frase da tela 12 falando
      // do Abrigo Quatro Patas enquanto o animal era dos Amigos dos Peludos.
      if (!p.baseOng) {
        if (a.tx.indexOf(QUATRO) >= 0) p.baseOng = QUATRO;
        else if (a.tx.indexOf(PELUDOS) >= 0) p.baseOng = PELUDOS;
      }
      if (a.tx === a.tx.toUpperCase() && PORNOME[a.tx.toLowerCase()] !== undefined) {
        p.apelidos.push(i);
        if (!p.base) p.base = ANIMAIS[PORNOME[a.tx.toLowerCase()]].nome;
      }
      if (/^\d+%$/.test(a.tx) && a.sz >= 30) p.pctGrande = i;
      if (/^(ULTRA ALTA|PERFEITA|MUITO ALTA|ALTA|BOA)$/.test(a.tx) && a.sz <= 12) p.faixa = i;

      if (!carta) continue;
      if (/^\d+% AFINIDADE$/.test(a.tx)) carta.pct = i;
      else if (a.sz >= 34) carta.nome = i;
      else if (/^\d+ (ano|anos|mês|meses)$/.test(a.tx)) carta.idade = i;
      else if (/^(Fêmea|Macho) · /.test(a.tx)) carta.ficha = i;
      else if (/^\d+(,\d+)? km · /.test(a.tx)) carta.dist = i;
      else if (a.n === 'nota') carta.nota = i;
      else if (a.tx === QUATRO || a.tx === PELUDOS) carta.ong = i;
      else if (a.n === 'rótulo' && a.sz <= 11 && a.tx === a.tx.toUpperCase() &&
               carta.ficha !== undefined && carta.tr.length < 3) carta.tr.push(i);
    }

    if (!p.cartas.length && !p.retratos.length && !p.apelidos.length) p = null;
    return (PLANOS[nome] = p);
  }

  // --- remedição das pílulas ---------------------------------------------
  // Trocar "VACINADO" por "VACINADA E CASTRADA" aumenta o rótulo. Sem mexer
  // na pílula, a badge estoura. Aqui a pílula cresce junto e o que está à
  // direita dela, na mesma linha, anda o mesmo tanto.
  function retangulo(a) { return { x: a.x, y: a.y, w: a.w, h: a.h }; }
  function contem(fora, dentro) {
    return dentro.x >= fora.x - 1 && dentro.y >= fora.y - 1 &&
           dentro.x + dentro.w <= fora.x + fora.w + 1 &&
           dentro.y + dentro.h <= fora.y + fora.h + 1;
  }

  function acharPilula(nos, i) {
    var alvo = retangulo(nos[i][1]);
    var melhor = -1, area = Infinity;
    for (var j = i - 1; j >= 0 && i - j < 14; j--) {
      var b = nos[j][1];
      if (!b.f && !b.s) continue;
      if (b.w >= 300) continue;                 // a carta inteira não é pílula
      if (b.h > alvo.h + 34) continue;
      if (!contem(retangulo(b), alvo)) continue;
      var ar = b.w * b.h;
      if (ar < area) { area = ar; melhor = j; }
    }
    return melhor;
  }

  function trocarTexto(nos, i, txt) {
    var a = nos[i][1];
    if (a.tx === txt) return;
    var antes = a.w;
    var largura = Math.ceil(medir(txt, a)) + 1;
    a.tx = txt;

    var pi = acharPilula(nos, i);
    if (pi < 0) {
      // Texto de largura automática não quebra linha: a caixa acompanha o
      // rótulo e empurra quem encostar nela. Texto que quebra linha só pode
      // crescer até onde o contêiner deixa, senão a frase sai do painel. Sem
      // esse limite o nome "Amigos dos Peludos SP" caía para a segunda linha
      // e sentava em cima do "CNPJ OK 4,9".
      if (largura > antes) {
        var teto = a.aw ? Infinity : espacoADireita(nos, i);
        var nova = Math.min(largura, teto);
        if (nova > antes) {
          a.w = nova;
          empurrar(nos, i, nova - antes, true);
        }
      }
      return;
    }

    var pil = nos[pi][1];
    var delta = largura - antes;
    if (!delta) return;
    a.w = largura;
    pil.w = pil.w + delta;
    // Peças dentro da pílula que ficam à direita do rótulo andam junto.
    for (var j = pi + 1; j < nos.length; j++) {
      var b = nos[j][1];
      if (j === i) continue;
      if (!contem(retangulo(pil), retangulo(b))) continue;
      if (b.x >= a.x + antes) b.x += delta;
    }
    empurrar(nos, pi, delta, false);
  }

  // Quanto o nó pode crescer para a direita sem invadir o vizinho nem sair do
  // contêiner. O contêiner é o menor nó que o envolve e é mais largo que ele;
  // a folga do outro lado é tomada igual à folga da esquerda, que é como o
  // auto-layout do Figma se comporta nas linhas simétricas deste projeto.
  function espacoADireita(nos, i) {
    var a = nos[i][1];
    var limite = Infinity;
    for (var j = 0; j < nos.length; j++) {
      if (j === i) continue;
      var b = nos[j][1];
      if (b.y + b.h <= a.y + 2 || b.y >= a.y + a.h - 2) continue;  // outra linha
      if (b.x < a.x + a.w - 1) continue;                            // está à esquerda
      if (b.w >= 320) continue;                                     // é fundo, não vizinho
      if (b.x - 6 < limite) limite = b.x - 6;
    }
    var cont = null;
    for (var k = i - 1; k >= 0; k--) {
      var c = nos[k][1];
      if (!contem(retangulo(c), retangulo(a))) continue;
      if (c.w <= a.w + 1) continue;
      if (!cont || c.w < cont.w) cont = c;
      if (c.w >= 300) break;
    }
    if (cont) {
      var folga = Math.max(0, a.x - cont.x);
      var direita = cont.x + cont.w - folga;
      if (direita < limite) limite = direita;
    }
    return Math.max(0, limite - a.x);
  }

  // Desloca o que está à direita, na mesma faixa vertical, e leva junto tudo
  // o que estiver dentro de cada nó deslocado.
  function empurrar(nos, i, delta, sóSeEncostar) {
    if (!delta) return;
    var a = nos[i][1];
    var fim = a.x + a.w;
    var topo = a.y, base = a.y + a.h;
    var movidos = [];
    for (var j = 0; j < nos.length; j++) {
      if (j === i) continue;
      var b = nos[j][1];
      if (b.y + b.h <= topo + 2 || b.y >= base - 2) continue;   // outra linha
      if (b.x < fim - delta - 1) continue;                       // está à esquerda
      if (sóSeEncostar && b.x >= fim) continue;                  // ainda cabe
      if (b.w >= 320) continue;                                  // fundo da carta
      movidos.push(j);
    }
    movidos.forEach(function (j) { nos[j][1].x += delta; });
  }

  // --- tags da ficha ------------------------------------------------------
  // As três tags da carta vieram de um auto-layout que quebra linha. Achatado
  // em coordenadas, um rótulo maior estouraria a borda da carta. Aqui elas são
  // reempacotadas: a pílula ganha a largura do seu rótulo e a fila é refeita
  // da esquerda para a direita, quebrando na mesma altura de linha do desenho.
  var FOLGA_TAG = 7;

  function filhosDe(nos, i) {
    var A = nos[i][1], out = [];
    for (var j = i + 1; j < nos.length; j++) {
      var b = nos[j][1];
      if (!(b.x >= A.x - 1 && b.y >= A.y - 1 &&
            b.x + b.w <= A.x + A.w + 1 && b.y + b.h <= A.y + A.h + 1)) break;
      out.push(j);
    }
    return out;
  }

  function cartaDe(nos, i) {
    var a = nos[i][1];
    for (var j = i - 1; j >= 0; j--) {
      var b = nos[j][1];
      if (b.w >= 300 && b.x <= a.x && b.y <= a.y && b.y + b.h >= a.y + a.h) return b;
    }
    return null;
  }

  function empacotarTags(nos, rotulos, textos) {
    var pilulas = rotulos.map(function (i) { return acharPilula(nos, i); });
    if (pilulas.some(function (p) { return p < 0; })) return false;

    var x0 = Infinity, y0 = Infinity, y1 = -Infinity;
    pilulas.forEach(function (p) {
      x0 = Math.min(x0, nos[p][1].x);
      y0 = Math.min(y0, nos[p][1].y);
      y1 = Math.max(y1, nos[p][1].y);
    });
    var passo = y1 > y0 ? (y1 - y0) : (nos[pilulas[0]][1].h + 7);
    var carta = cartaDe(nos, pilulas[0]);
    var limite = carta ? (carta.x + carta.w - (x0 - carta.x)) : (x0 + 306);

    // Nova largura de cada pílula, a partir do rótulo que ela vai mostrar.
    var larguras = pilulas.map(function (p, k) {
      var rot = nos[rotulos[k]][1];
      var folga = nos[p][1].w - rot.w;
      var lr = Math.ceil(medir(textos[k], rot)) + 1;
      rot.tx = textos[k];
      rot.w = lr;
      return lr + folga;
    });

    var cx = x0, cy = y0;
    for (var k = 0; k < pilulas.length; k++) {
      var p = pilulas[k], larg = larguras[k];
      if (cx > x0 && cx + larg > limite + 0.5) { cx = x0; cy += passo; }
      var pil = nos[p][1];
      var dx = cx - pil.x, dy = cy - pil.y;
      filhosDe(nos, p).forEach(function (j) {
        var b = nos[j][1]; b.x += dx; b.y += dy;
      });
      pil.x = cx; pil.y = cy; pil.w = larg;
      cx += larg + FOLGA_TAG;
    }
    return true;
  }

  // --- aplicação ----------------------------------------------------------
  function faixaDe(pct) {
    if (pct >= 90) return 'ULTRA ALTA';
    if (pct >= 80) return 'MUITO ALTA';
    if (pct >= 70) return 'ALTA';
    return 'BOA';
  }
  function selo(pct) {
    if (pct >= 90) return 'PERFEITA';
    if (pct >= 80) return 'MUITO ALTA';
    if (pct >= 70) return 'BOA';
    return 'MODERADA';
  }

  function frase(txt, base, baseOng, al) {
    if (!txt) return txt;
    var out = txt;
    if (base) {
      out = out.replace(new RegExp('\\b([aoAO]) ' + base + '\\b', 'g'), function (m, art) {
        var A = al.art;
        return (art === art.toUpperCase() ? A.toUpperCase() : A) + ' ' + al.nome;
      });
      out = out.replace(new RegExp('\\bd([ao]) ' + base + '\\b', 'g'), function () {
        return 'd' + al.art + ' ' + al.nome;
      });
      out = out.split(base).join(al.nome);
      out = out.split(base.toUpperCase()).join(al.nome.toUpperCase());
    }
    if (baseOng && al.ong !== baseOng) {
      var de = REGENCIA[baseOng], para = REGENCIA[al.ong];
      if (de && para) {
        ['de', 'em', 'por', 'a', 'art'].forEach(function (papel) {
          if (!de[papel] || !para[papel]) return;
          var re = new RegExp('\\b' + de[papel] + ' ' + escapar(baseOng) + '\\b', 'g');
          out = out.replace(re, para[papel] + ' ' + al.ong);
          var Re = new RegExp('\\b' + maiuscula(de[papel]) + ' ' + escapar(baseOng) + '\\b', 'g');
          out = out.replace(Re, maiuscula(para[papel]) + ' ' + al.ong);
        });
      }
      out = out.split(baseOng).join(al.ong);
    }
    return out;
  }

  function escapar(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function maiuscula(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // Devolve uma cópia da tela com o animal certo. Os nós são clonados antes
  // de mudar, então o dado original do Figma nunca é alterado.
  function dados(nome, base) {
    var tela = base || D.telas[nome];
    if (!tela) return tela;
    var p = plano(nome);
    if (!p) return tela;

    // Da confirmação do super match até a comemoração, a tela fala de UM
    // animal: o que a pessoa acabou de escolher. Usar o animal da vez aqui
    // era o que fazia a tela de interesse mostrar outro bicho.
    var fim = /^(11\.[567]|12|13) · /.test(nome);
    var alvos = fim ? [oEscolhido(), oEscolhido()] : [atual(), seguinte()];

    var nos = tela.nos.slice();
    var tocados = {};
    function pegar(i) {
      if (!tocados[i]) {
        nos[i] = [nos[i][0], JSON.parse(JSON.stringify(nos[i][1]))];
        tocados[i] = true;
      }
      return nos[i][1];
    }

    // Garante cópia de tudo que vai ser medido ou deslocado.
    p.textos.forEach(pegar);
    p.retratos.forEach(pegar);
    p.cartas.forEach(function (c) {
      Object.keys(c).forEach(function (k) {
        if (k === 'tr') c.tr.forEach(pegar); else pegar(c[k]);
      });
    });
    // As pílulas e vizinhos também mudam de tamanho e lugar.
    for (var i = 0; i < nos.length; i++) pegar(i);

    function aplicarCarta(c, al) {
      var f = nos[c.foto][1];
      f.f = f.f.map(function (q) {
        return q.t === 'i' ? { t: 'i', h: al.foto, m: q.m } : q;
      });
      if (c.nome !== undefined) trocarTexto(nos, c.nome, al.nome);
      if (c.idade !== undefined) trocarTexto(nos, c.idade, al.idade);
      if (c.ficha !== undefined) trocarTexto(nos, c.ficha, al.ficha);
      if (c.dist !== undefined) trocarTexto(nos, c.dist, al.dist);
      if (c.pct !== undefined) trocarTexto(nos, c.pct, al.pct + '% AFINIDADE');
      if (c.ong !== undefined) trocarTexto(nos, c.ong, al.ong);
      if (c.nota !== undefined) trocarTexto(nos, c.nota, al.nota);
      if (c.tr.length) {
        var textos = c.tr.map(function (_, k) {
          return al.tr[k] || nos[c.tr[k]][1].tx;
        });
        if (!empacotarTags(nos, c.tr, textos)) {
          for (var k = 0; k < c.tr.length; k++) {
            if (al.tr[k]) trocarTexto(nos, c.tr[k], al.tr[k]);
          }
        }
      }
    }

    for (var ci = 0; ci < p.cartas.length; ci++) {
      aplicarCarta(p.cartas[ci], alvos[Math.min(ci, alvos.length - 1)]);
    }

    var um = alvos[0];
    p.retratos.forEach(function (i) {
      var f = nos[i][1];
      f.f = f.f.map(function (q) {
        return q.t === 'i' ? { t: 'i', h: um.foto, m: q.m } : q;
      });
    });
    p.apelidos.forEach(function (i) { trocarTexto(nos, i, um.nome.toUpperCase()); });

    if (p.pctGrande !== undefined) trocarTexto(nos, p.pctGrande, um.pct + '%');
    if (p.faixa !== undefined) trocarTexto(nos, p.faixa, faixaDe(um.pct));

    // Frases corridas: nome, artigo e ONG.
    p.textos.forEach(function (i) {
      var a = nos[i][1];
      if (p.apelidos.indexOf(i) >= 0) return;
      if (/^\d+% · /.test(a.tx)) { trocarTexto(nos, i, um.pct + '% · ' + selo(um.pct)); return; }
      var novo = frase(a.tx, p.base, p.baseOng, um);
      if (novo !== a.tx) trocarTexto(nos, i, novo);
    });

    // A cota semanal de super match. O número estava desenhado como texto
    // fixo: dava três, usava, continuava três. Aqui ele conta de verdade, nas
    // quatro telas do baralho e na comemoração.
    for (var si = 1; si < nos.length; si++) {
      var sa = nos[si][1];
      if (sa.tx === undefined) continue;
      var n = sa.n || '';
      if (n === 'saldo') {
        trocarTexto(nos, si, cota > 0 ? cota + ' REST.' : 'SEM COTA');
      } else if (/^\d+ de \d+$/.test(String(sa.tx).trim())) {
        // Esse número mora no cartão "SALDO DE COTA", com a pílula "RESTAM" e
        // a linha sobre a renovação em 4 dias. Então é o que sobra, não o que
        // foi gasto. Com a conta trocada a tela da comemoração abria dizendo
        // "0 de 3 RESTAM" justamente quando a pessoa ainda tinha as três.
        trocarTexto(nos, si, cota + ' de ' + COTA_SEMANA);
      } else if (/^SUPER MATCH · \d+ DE \d+ NESTA SEMANA$/.test(String(sa.tx).trim())) {
        trocarTexto(nos, si, 'SUPER MATCH · ' + (COTA_SEMANA - cota) + ' DE ' + COTA_SEMANA + ' NESTA SEMANA');
      }
    }

    return { h: tela.h, nos: nos };
  }

  global.AdotaBaralho = {
    ANIMAIS: ANIMAIS,
    dados: dados,
    atual: atual,
    seguinte: seguinte,
    avancar: avancar,
    acabou: acabou,
    reiniciar: reiniciar,
    irPara: irPara,
    marcar: marcar,
    escolhido: oEscolhido,
    filtro: function () { return filtro; },
    trocarFiltro: trocarFiltro,
    salvar: salvar,
    estaSalvo: estaSalvo,
    salvosLista: salvosLista,
    // Filtros finos do painel: devolvem false quando a combinação não sobra
    // nenhum animal, para quem chamou avisar em vez de esvaziar o baralho.
    filtros: function () { return { esp: filtro, porte: porteFiltro, idade: idadeFiltro }; },
    quantosCom: function (f) {
      var n = 0;
      for (var i = 0; i < ANIMAIS.length; i++) {
        var a = ANIMAIS[i];
        if (f.esp !== 'tudo' && a.esp !== f.esp) continue;
        if (f.porte !== 'tudo' && porteDe(a) !== f.porte) continue;
        if (f.idade !== 'tudo' && faixaEtariaDe(a) !== f.idade) continue;
        n++;
      }
      return n;
    },
    aplicarFiltros: function (f) {
      var antes = { esp: filtro, porte: porteFiltro, idade: idadeFiltro };
      filtro = f.esp; porteFiltro = f.porte; idadeFiltro = f.idade;
      if (montarOrdem() === false) {
        filtro = antes.esp; porteFiltro = antes.porte; idadeFiltro = antes.idade;
        return false;
      }
      return true;
    },
    cota: cotaRestante,
    cotaTotal: function () { return COTA_SEMANA; },
    temCota: temCota,
    gastarCota: gastarCota,
    devolverCota: devolverCota,
    posicao: function () { return { pos: pos, total: ordem.length }; }
  };
})(window);
