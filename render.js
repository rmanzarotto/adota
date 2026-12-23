/* Adota, navegável em HTML. Renderizador de telas.
 *
 * Entrada: window.ADOTA, montado por build.ps1 a partir de dados/.
 * Cada tela é { h, nos: [ [tipo, atributos], ... ] } em ordem de pintura,
 * com coordenadas absolutas em relação ao canto da tela (390 px de largura).
 *
 * Tipos de nó
 *   r         retângulo ou frame
 *   t         texto
 *   e         elipse (com arc, vira setor SVG)
 *   v         vetor cru (atributo d)
 *   ico       ícone da biblioteca Icon/*
 *   marca     símbolo da adota
 *   status    barra de status do iOS
 *   provedor  marca da Apple ou do Google
 *
 * Atributos: x y w h (px), n nome, o opacidade, f preenchimentos, s/sw/sa traço,
 * r raio, arc, cl corte herdado [cima, direita, baixo, esquerda] em px,
 * d paths, ef efeitos, rot rotação, e para texto tx ff fst sz lh ls al aw seg.
 */

(function (global) {
  'use strict';

  // O Figma mede o desfoque de camada com o dobro do raio que o CSS usa.
  // Conferido olho no olho contra os prints das auroras da tela 05.5.
  var FATOR_BLUR = 0.5;

  var PESO = {
    Thin: 100, ExtraLight: 200, Light: 300, Regular: 400, Medium: 500,
    SemiBold: 600, Bold: 700, ExtraBold: 800, Black: 900
  };

  function peso(estilo) {
    if (!estilo) return 400;
    var base = estilo.replace(/\s*Italic$/i, '').replace(/\s+/g, '');
    return PESO[base] || 400;
  }

  function italico(estilo) {
    return /Italic/i.test(estilo || '');
  }

  function rgba(hex, alfa) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (alfa === undefined || alfa >= 0.999) return 'rgb(' + r + ',' + g + ',' + b + ')';
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alfa + ')';
  }

  function px(v) { return v + 'px'; }

  // --- gradientes ------------------------------------------------------
  // O gradientTransform do Figma leva o espaço normalizado do nó para o
  // espaço do gradiente. O gradientTransform do SVG faz o caminho inverso,
  // então é a matriz invertida que entra no SVG.
  function inverter(g) {
    var a = g[0][0], b = g[0][1], c = g[0][2];
    var d = g[1][0], e = g[1][1], f = g[1][2];
    var det = a * e - b * d;
    if (Math.abs(det) < 1e-9) return null;
    return [
      e / det, -b / det, (b * f - e * c) / det,
      -d / det, a / det, (d * c - a * f) / det
    ];
  }

  var contaGrad = 0;

  function svgGradiente(p) {
    var m = inverter(p.g);
    if (!m) return null;
    var id = 'grad' + (contaGrad++);
    // SVG matrix(a b c d e f) = [[a,c,e],[b,d,f]]
    var mat = [m[0], m[3], m[1], m[4], m[2], m[5]]
      .map(function (v) { return Math.round(v * 1e5) / 1e5; }).join(' ');
    var paradas = p.p.map(function (s) {
      return '<stop offset="' + s[0] + '" stop-color="' + s[1] +
        '" stop-opacity="' + (s[2] * (p.o === undefined ? 1 : p.o)) + '"/>';
    }).join('');
    var def;
    if (p.t === 'gr') {
      def = '<radialGradient id="' + id + '" cx="0.5" cy="0.5" r="0.5"' +
        ' gradientUnits="objectBoundingBox" gradientTransform="matrix(' + mat + ')">' +
        paradas + '</radialGradient>';
    } else {
      def = '<linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="0"' +
        ' gradientUnits="objectBoundingBox" gradientTransform="matrix(' + mat + ')">' +
        paradas + '</linearGradient>';
    }
    return { id: id, def: def };
  }

  // Gradiente linear como gradiente do CSS, para poder recortar no texto.
  // O SVG não serve aqui: só background-clip:text pinta glifo.
  // A conta vem do mesmo gradientTransform: a direção em píxeis é (a/w, b/h),
  // e cada parada é projetada na linha de gradiente que o CSS monta sozinho.
  function cssGradiente(p, w, h) {
    if (p.t !== 'gl') return null;
    var a = p.g[0][0], b = p.g[0][1], c = p.g[0][2];
    var dx = a / (w || 1), dy = b / (h || 1);
    var mod = Math.sqrt(dx * dx + dy * dy);
    if (mod < 1e-9) return null;
    var ang = Math.atan2(dx, -dy);                 // 0 grau no CSS aponta para cima
    var L = Math.abs(w * Math.sin(ang)) + Math.abs(h * Math.cos(ang));
    var meio = a / 2 + b / 2 + c;                  // valor do gradiente no centro
    var op = p.o === undefined ? 1 : p.o;
    var paradas = p.p.map(function (s) {
      var pos = (L / 2 + (s[0] - meio) / mod) / (L || 1) * 100;
      return rgba(s[1], s[2] * op) + ' ' + (Math.round(pos * 100) / 100) + '%';
    });
    return 'linear-gradient(' + (Math.round(ang * 180 / Math.PI * 100) / 100) + 'deg, ' +
      paradas.join(', ') + ')';
  }

  function camadaGradiente(p) {
    var g = svgGradiente(p);
    if (!g) return null;
    var el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('class', 'grad');
    el.setAttribute('preserveAspectRatio', 'none');
    el.setAttribute('viewBox', '0 0 1 1');
    el.innerHTML = '<defs>' + g.def + '</defs>' +
      '<rect x="0" y="0" width="1" height="1" fill="url(#' + g.id + ')"/>';
    return el;
  }

  // --- preenchimentos --------------------------------------------------
  function aplicarFundo(el, fills) {
    if (!fills || !fills.length) return;
    // De baixo para cima: o Figma pinta fills[0] primeiro.
    for (var i = 0; i < fills.length; i++) {
      var p = fills[i];
      if (p.t === 's') {
        if (i === 0) el.style.background = rgba(p.c, p.o);
        else {
          var v = document.createElement('div');
          v.className = 'grad';
          v.style.background = rgba(p.c, p.o);
          el.appendChild(v);
        }
      } else if (p.t === 'i') {
        var img = document.createElement('div');
        img.className = 'grad img';
        img.style.backgroundImage = 'url("img/' + p.h + '.jpg")';
        img.style.backgroundSize = p.m === 'FIT' ? 'contain' : (p.m === 'TILE' ? 'auto' : 'cover');
        img.style.backgroundRepeat = p.m === 'TILE' ? 'repeat' : 'no-repeat';
        img.style.backgroundPosition = 'center';
        el.appendChild(img);
      } else if (p.t === 'gl' || p.t === 'gr') {
        var c = camadaGradiente(p);
        if (c) el.appendChild(c);
      }
    }
  }

  // --- efeitos ---------------------------------------------------------
  function aplicarEfeitos(el, ef, sombras) {
    if (!ef) return;
    for (var i = 0; i < ef.length; i++) {
      var x = ef[i];
      if (x.t === 'bl') {
        el.style.filter = 'blur(' + (x.r * FATOR_BLUR) + 'px)';
      } else if (x.t === 'bb') {
        el.style.backdropFilter = 'blur(' + (x.r * FATOR_BLUR) + 'px)';
        el.style.webkitBackdropFilter = 'blur(' + (x.r * FATOR_BLUR) + 'px)';
      } else if (x.t === 'ds') {
        sombras.push(x.x + 'px ' + x.y + 'px ' + x.r + 'px ' + (x.sp || 0) + 'px ' + rgba(x.c, x.a));
      } else if (x.t === 'is') {
        sombras.push('inset ' + x.x + 'px ' + x.y + 'px ' + x.r + 'px ' + (x.sp || 0) + 'px ' + rgba(x.c, x.a));
      }
    }
  }

  // --- caixa comum -----------------------------------------------------
  function caixa(a, classe) {
    var el = document.createElement('div');
    el.className = 'no' + (classe ? ' ' + classe : '');
    el.style.left = px(a.x);
    el.style.top = px(a.y);
    el.style.width = px(a.w);
    el.style.height = px(a.h);
    if (a.n) el.setAttribute('data-n', a.n);
    if (a.o !== undefined && a.o < 0.999) el.style.opacity = a.o;

    if (a.r !== undefined) {
      if (Array.isArray(a.r)) el.style.borderRadius = a.r.map(px).join(' ');
      else el.style.borderRadius = px(Math.min(a.r, Math.max(a.w, a.h)));
    }

    // Corte herdado do pai que tinha clipsContent. Sem isso o HTML achatado
    // mostra o que o Figma esconde, como os vetores soltos do botao Apple.
    if (a.cl) {
      el.style.clipPath = 'inset(' + a.cl[0] + 'px ' + a.cl[1] + 'px ' +
        a.cl[2] + 'px ' + a.cl[3] + 'px' +
        (a.r !== undefined && !Array.isArray(a.r) ? ' round ' + px(a.r) : '') + ')';
    }

    if (a.rot) el.style.transform = 'rotate(' + (-a.rot) + 'deg)';

    var sombras = [];
    aplicarEfeitos(el, a.ef, sombras);

    if (a.s && a.s.length && a.s[0].t === 's') {
      var cor = rgba(a.s[0].c, a.s[0].o);
      var w = a.sw || 1;
      if (a.sa === 'CENTER' || a.sa === 'OUTSIDE') {
        el.style.outline = w + 'px solid ' + cor;
        el.style.outlineOffset = (a.sa === 'CENTER' ? -w / 2 : 0) + 'px';
      } else {
        sombras.push('inset 0 0 0 ' + w + 'px ' + cor);
      }
    }
    if (sombras.length) el.style.boxShadow = sombras.join(', ');

    return el;
  }

  // --- SVG de paths ----------------------------------------------------
  function svgPaths(w, h, partes) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('class', 'vet');
    s.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    s.setAttribute('width', w);
    s.setAttribute('height', h);
    s.setAttribute('overflow', 'visible');
    var html = '';
    for (var i = 0; i < partes.length; i++) {
      var p = partes[i];
      var attr = ' d="' + p.d + '"';
      attr += ' fill="' + (p.f || 'none') + '"';
      if (p.fr) attr += ' fill-rule="' + p.fr + '"';
      if (p.s) {
        attr += ' stroke="' + p.s + '" stroke-width="' + (p.sw || 1) + '"' +
          ' stroke-linecap="round" stroke-linejoin="round"';
      }
      if (p.o !== undefined) attr += ' opacity="' + p.o + '"';
      if (p.x || p.y) html += '<g transform="translate(' + (p.x || 0) + ',' + (p.y || 0) + ')"><path' + attr + '/></g>';
      else html += '<path' + attr + '/>';
    }
    s.innerHTML = html;
    return s;
  }

  // --- setor de elipse (arcData) ---------------------------------------
  function setor(w, h, arc) {
    var ini = arc[0], fim = arc[1], ri = arc[2];
    var cx = w / 2, cy = h / 2, rx = w / 2, ry = h / 2;
    // O Figma conta o angulo a partir das 3 horas, no sentido horario.
    function pt(ang, fx, fy) {
      return [cx + Math.cos(ang) * rx * fx, cy + Math.sin(ang) * ry * fy];
    }
    // Giro inteiro nao pode virar um unico arco. Os dois extremos caem no mesmo
    // ponto, o SVG trata o trecho como comprimento zero e o Chrome desenha uma
    // meia-lua solta acima da caixa, que o overflow visivel deixa vazar para
    // fora do cartao. Era a forma solta que aparecia sobre as pilulas do perfil
    // nos tres temas. Anel se faz com dois meios arcos, e o furo no sentido
    // contrario, para a regra de preenchimento abrir o buraco.
    if (Math.abs(fim - ini) >= Math.PI * 2 - 1e-4) {
      function anel(f) {
        var p1 = pt(ini, f, f), p2 = pt(ini + Math.PI, f, f);
        var ax = rx * f, ay = ry * f, giro = f === 1 ? 1 : 0;
        return 'M ' + p1[0] + ' ' + p1[1] +
          ' A ' + ax + ' ' + ay + ' 0 1 ' + giro + ' ' + p2[0] + ' ' + p2[1] +
          ' A ' + ax + ' ' + ay + ' 0 1 ' + giro + ' ' + p1[0] + ' ' + p1[1] + ' Z';
      }
      return ri > 0.001 ? anel(1) + ' ' + anel(ri) : anel(1);
    }
    var grande = (fim - ini) > Math.PI ? 1 : 0;
    var a = pt(ini, 1, 1), b = pt(fim, 1, 1);
    var d;
    if (ri > 0.001) {
      var c = pt(fim, ri, ri), e = pt(ini, ri, ri);
      d = 'M ' + a[0] + ' ' + a[1] +
        ' A ' + rx + ' ' + ry + ' 0 ' + grande + ' 1 ' + b[0] + ' ' + b[1] +
        ' L ' + c[0] + ' ' + c[1] +
        ' A ' + (rx * ri) + ' ' + (ry * ri) + ' 0 ' + grande + ' 0 ' + e[0] + ' ' + e[1] + ' Z';
    } else {
      d = 'M ' + cx + ' ' + cy + ' L ' + a[0] + ' ' + a[1] +
        ' A ' + rx + ' ' + ry + ' 0 ' + grande + ' 1 ' + b[0] + ' ' + b[1] + ' Z';
    }
    return d;
  }

  // --- texto -----------------------------------------------------------
  function montarTexto(a) {
    var el = caixa(a, 'tx');
    el.style.fontFamily = '"' + a.ff + '", system-ui, sans-serif';
    el.style.fontWeight = peso(a.fst);
    if (italico(a.fst)) el.style.fontStyle = 'italic';
    el.style.fontSize = px(a.sz);
    if (a.lh) el.style.lineHeight = a.lh[0] === '%' ? (a.lh[1] + '%') : px(a.lh[1]);
    if (a.ls) {
      el.style.letterSpacing = a.ls[0] === '%'
        ? (Math.round(a.sz * a.ls[1] / 100 * 1000) / 1000) + 'px'
        : px(a.ls[1]);
    }
    if (a.al) el.style.textAlign = a.al === 'JUSTIFIED' ? 'justify' : a.al.toLowerCase();
    // Texto de largura automatica nunca quebra no Figma.
    if (a.aw) el.style.whiteSpace = 'pre';

    if (a.seg && a.seg.length) {
      // Texto de cor mista. Sem isto a linha legal perderia a cor inteira.
      for (var i = 0; i < a.seg.length; i++) {
        var g = a.seg[i];
        var sp = document.createElement('span');
        sp.textContent = a.tx.slice(g[0], g[1]);
        if (g[2]) sp.style.color = g[2];
        el.appendChild(sp);
      }
    } else {
      var pf = a.f && a.f.length ? a.f[0] : null;
      if (pf && pf.t === 's') {
        el.style.color = rgba(pf.c, pf.o);
      } else if (pf && (pf.t === 'gl' || pf.t === 'gr')) {
        // Texto com preenchimento em gradiente, como o SUPER MATCH!.
        var cg = cssGradiente(pf, a.w, a.h);
        if (cg) {
          el.style.backgroundImage = cg;
          el.style.webkitBackgroundClip = 'text';
          el.style.backgroundClip = 'text';
          el.style.color = 'transparent';
        } else {
          el.style.color = rgba(pf.p[0][1], 1);
        }
      }
      el.textContent = a.tx;
    }

    // Sombra projetada em texto é brilho em volta da letra, não da caixa.
    // box-shadow desenharia o retângulo; drop-shadow segue o desenho do glifo
    // e continua funcionando quando a cor do texto é um gradiente recortado.
    if (a.ef && a.ef.length) {
      var brilhos = [], resto = [];
      for (var k = 0; k < a.ef.length; k++) {
        var x = a.ef[k];
        if (x.t === 'ds') {
          brilhos.push('drop-shadow(' + x.x + 'px ' + x.y + 'px ' +
            (x.r / 2) + 'px ' + rgba(x.c, x.a) + ')');
        } else { resto.push(x); }
      }
      if (brilhos.length) {
        var sombras2 = [];
        el.style.filter = '';
        el.style.boxShadow = '';
        aplicarEfeitos(el, resto, sombras2);
        if (sombras2.length) el.style.boxShadow = sombras2.join(', ');
        el.style.filter = (el.style.filter ? el.style.filter + ' ' : '') + brilhos.join(' ');
      }
    }
    return el;
  }

  // --- nó por tipo -----------------------------------------------------
  function montarNo(tipo, a, ctx) {
    var el, s;

    if (tipo === 't') return montarTexto(a);

    if (tipo === 'ico') {
      el = caixa(a, 'ico');
      var ic = ctx.icones && ctx.icones.icones && ctx.icones.icones[a.k];
      var mol = (ctx.icones && ctx.icones.moldura) || {};
      if (ic) {
        s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        s.setAttribute('viewBox', mol.viewBox || '0 0 24 24');
        s.setAttribute('width', a.w);
        s.setAttribute('height', a.h);
        s.setAttribute('fill', 'none');
        s.setAttribute('stroke', a.c || 'currentColor');
        s.setAttribute('stroke-width', mol.strokeWidth || 2);
        s.setAttribute('stroke-linecap', mol.linecap || 'round');
        s.setAttribute('stroke-linejoin', mol.linejoin || 'round');
        s.innerHTML = (Array.isArray(ic) ? ic : [ic]).map(function (d) {
          return '<path d="' + d + '"/>';
        }).join('');
        el.appendChild(s);
      } else {
        el.setAttribute('data-falta', 'ico:' + a.k);
      }
      return el;
    }

    if (tipo === 'marca' || tipo === 'provedor') {
      el = caixa(a, tipo);
      var chave = tipo === 'marca' ? 'marca' : a.k;
      var pc = ctx.pecas && ctx.pecas[chave];
      if (pc) {
        var partes = pc.partes.map(function (p) {
          return {
            x: p.x, y: p.y, d: p.d, fr: p.fr,
            f: p.f || (a.c && p.papel !== 'pata' ? a.c : (p.f || '#000000'))
          };
        });
        // A marca tem duas cores proprias: corpo lima e pata plum. Repintar as
        // duas achata o simbolo num quadrado lima, erro que ja aconteceu antes.
        if (chave === 'marca') {
          partes[0].f = pc.partes[0].f;
          partes[1].f = pc.partes[1].f;
        }
        s = svgPaths(pc.vb[0], pc.vb[1], partes);
        s.setAttribute('width', a.w);
        s.setAttribute('height', a.h);
        s.removeAttribute('overflow');
        el.appendChild(s);
      } else {
        el.setAttribute('data-falta', tipo + ':' + chave);
      }
      return el;
    }

    if (tipo === 'status') {
      el = caixa(a, 'status');
      var bs = ctx.pecas && ctx.pecas.status;
      if (bs) {
        var cor = a.c || '#2a0a1b';
        s = svgPaths(bs.vb[0], bs.vb[1], bs.partes.map(function (p) {
          return p.traco
            ? { x: p.x, y: p.y, d: p.d, s: cor, sw: p.traco }
            : { x: p.x, y: p.y, d: p.d, f: cor };
        }));
        s.setAttribute('width', a.w);
        s.setAttribute('height', a.h);
        s.removeAttribute('overflow');
        el.appendChild(s);
        var hora = document.createElement('div');
        hora.className = 'no tx';
        hora.style.cssText = 'left:' + px(bs.hora.x) + ';top:' + px(bs.hora.y) +
          ';width:' + px(bs.hora.w + 6) + ';height:' + px(bs.hora.h) +
          ';font-family:"' + bs.hora.ff + '",system-ui,sans-serif;font-weight:' + peso(bs.hora.fst) +
          ';font-size:' + px(bs.hora.sz) + ';line-height:' + px(bs.hora.h) + ';color:' + cor + ';white-space:pre';
        hora.textContent = bs.hora.tx;
        el.appendChild(hora);
      }
      return el;
    }

    if (tipo === 'v') {
      el = caixa(a, 'vet-caixa');
      if (a.d && a.d.length) {
        var temTraco = a.s && a.s.length && a.s[0].t === 's';
        var temFundo = a.f && a.f.length && a.f[0].t === 's';
        el.style.boxShadow = '';
        el.style.outline = '';
        var reg = (ctx.winding && ctx.winding.evenodd) || {};
        s = svgPaths(a.w || 1, a.h || 1, a.d.map(function (d) {
          return {
            d: d,
            // A regra de preenchimento não vem no nó: vem da tabela em
            // winding.json. Sem ela o coração da pata não é recortado.
            fr: reg[d] ? 'evenodd' : null,
            f: temFundo ? rgba(a.f[0].c, a.f[0].o) : null,
            s: temTraco ? rgba(a.s[0].c, a.s[0].o) : null,
            sw: a.sw || 1
          };
        }));
        el.appendChild(s);
      }
      return el;
    }

    if (tipo === 'e') {
      if (a.arc) {
        el = caixa(a, 'arco');
        el.style.borderRadius = '';
        var cor2 = (a.f && a.f.length && a.f[0].t === 's') ? rgba(a.f[0].c, a.f[0].o) : null;
        var tr = (a.s && a.s.length && a.s[0].t === 's') ? rgba(a.s[0].c, a.s[0].o) : null;
        el.style.boxShadow = '';
        s = svgPaths(a.w, a.h, [{ d: setor(a.w, a.h, a.arc), f: cor2, s: tr, sw: a.sw || 1 }]);
        el.appendChild(s);
        return el;
      }
      el = caixa(a, 'elipse');
      el.style.borderRadius = '50%';
      if (a.cl) {
        el.style.clipPath = 'inset(' + a.cl[0] + 'px ' + a.cl[1] + 'px ' +
          a.cl[2] + 'px ' + a.cl[3] + 'px round 50%)';
      }
      aplicarFundo(el, a.f);
      return el;
    }

    // r: retângulo ou frame
    el = caixa(a, 'ret');
    aplicarFundo(el, a.f);
    return el;
  }

  // --- temas -----------------------------------------------------------
  // Os dados em disco são a versão rosa. As versões clara e escura vêm como
  // lista de diferenças por índice de nó, tirada do próprio Figma, porque
  // trocar cor por cor não funcionaria: o mesmo plum é título num lugar e
  // superfície em outro, e no escuro a CTA vira lima em vez de escurecer.
  var CAMPO = ['f', 's', 'c', 'seg', 'ef', 'o', 'co'];
  var CHAVE = { rosa: null, clara: 'c', escura: 'e' };

  function tinta(v) {
    if (typeof v !== 'string') return v;
    var p = v.split('@');
    return [{ t: 's', c: p[0], o: p.length > 1 ? parseFloat(p[1]) : 1 }];
  }

  function aplicarTema(nome, tela, ctx) {
    var chave = ctx && ctx.cores && ctx.tema ? CHAVE[ctx.tema] : null;
    if (!chave) return tela;
    var reg = ctx.cores.telas[nome];
    var lista = reg && reg[chave];
    if (!lista || !lista.length) return tela;

    var nos = tela.nos.slice();
    var copiado = {};
    for (var i = 0; i < lista.length; i++) {
      var pos = lista[i][0], campo = CAMPO[lista[i][1]], valor = lista[i][2];
      if (pos >= nos.length || !campo) continue;
      if (!copiado[pos]) {
        var orig = nos[pos][1], novo = {};
        for (var k in orig) if (orig.hasOwnProperty(k)) novo[k] = orig[k];
        nos[pos] = [nos[pos][0], novo];
        copiado[pos] = true;
      }
      var a = nos[pos][1];
      if (valor === null) { delete a[campo]; continue; }
      if (campo === 'f' || campo === 's') {
        a[campo] = tinta(valor);
        // Nó que ganha traço sem ter espessura própria recebe o fio de 1 px,
        // que é o que o Figma usa nos contornos de controle.
        if (campo === 's' && a.sw === undefined) a.sw = 1;
      } else {
        a[campo] = valor;
      }
    }
    return { h: tela.h, nos: nos };
  }

  // --- tela ------------------------------------------------------------
  function montarTela(nome, tela, ctx) {
    // A diferença de cor do tema é aplicada por índice de nó. Quando quem
    // chama já aplicou o tema, não dá para aplicar de novo: as camadas que
    // vêm depois (baralho, controles vivos) mexem em cor e em quantidade de
    // nós, e uma segunda passada desfaria o que elas fizeram.
    if (!(ctx && ctx.temaAplicado)) tela = aplicarTema(nome, tela, ctx);
    var raiz = document.createElement('div');
    raiz.className = 'tela';
    raiz.setAttribute('data-tela', nome);
    raiz.style.height = px(tela.h);

    for (var i = 0; i < tela.nos.length; i++) {
      var no = tela.nos[i];
      var tipo = no[0], a = no[1];
      if (i === 0 && a.w === 390 && a.x === 0 && a.y === 0) {
        // O primeiro nó é o próprio frame: vira o fundo da tela.
        aplicarFundo(raiz, a.f);
        if (a.r !== undefined && !Array.isArray(a.r)) raiz.style.borderRadius = px(a.r);
        continue;
      }
      raiz.appendChild(montarNo(tipo, a, ctx));
    }
    return raiz;
  }

  global.AdotaRender = {
    montarTela: montarTela,
    aplicarTema: aplicarTema,
    montarNo: montarNo,
    rgba: rgba,
    peso: peso,
    FATOR_BLUR: FATOR_BLUR
  };
})(window);
