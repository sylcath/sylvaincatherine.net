/* Outil « Combien d’années de salaire pour une retraite ? »
   Graphique 1 : durée de la retraite × niveau des pensions, courbes d’égale générosité.
   Graphique 2 : années de salaire × une variable au choix (dette, dépenses, variation de la dette, patrimoine relatif des 70-85 ans).
   Cercles proportionnels à la population ; sélection, survol et année partagés.
   Bilingue : la langue est celle de <html lang> (generosite.html en français, generosite-en.html en anglais).
   Données : donnees/generosite-retraites.json (construites par outils/generosite/build_generosite.py). */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var NNBSP = '\u202f', NBSP = '\u00a0', MINUS = '\u2212';
  var EN = /^en/i.test(document.documentElement.lang);
  var LOC = EN ? 'en-GB' : 'fr-FR';
  var nf0 = new Intl.NumberFormat(LOC, { maximumFractionDigits: 0 });
  var nf1 = new Intl.NumberFormat(LOC, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var PCT = EN ? '%' : NNBSP + '%';                       // French puts a thin space before %
  var OF_GDP = EN ? '% of GDP' : NNBSP + '% du PIB';
  var COLON = EN ? ': ' : NBSP + ': ';
  function tr(fr, en) { return EN ? en : fr; }
  function nm(c) { return EN ? (c.nom_en || c.nom) : c.nom; }
  function shortName(c) { return c.europe ? 'Europe' : nm(c); }
  function sgn(v, s) { return (v < 0 ? MINUS : '') + s; }
  function num0(v) { return sgn(v, nf0.format(Math.abs(v))); }
  function num1(v) { return sgn(v, nf1.format(Math.abs(v))); }
  var nf2 = new Intl.NumberFormat(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function num2(v) { return sgn(v, nf2.format(Math.abs(v))); }
  function plus0(v) { return (v > 0 ? '+' : v < 0 ? MINUS : '') + nf0.format(Math.abs(v)); }
  function plus1(v) { return (v > 0 ? '+' : v < 0 ? MINUS : '') + nf1.format(Math.abs(v)); }
  function pct(v) { return nf0.format(v * 100) + PCT; }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  var NA = tr('n.d.', 'n.a.');


  var MEASURES = {
    n: { y: 'pension_nette_salaire_net', w: 'annees_salaire_n', short: tr('Pension nette / salaire net', 'Net pension / net wage'),
         axis: tr('Pension nette moyenne / salaire net à temps complet', 'Average net pension / average net full-time wage'),
         axisNarrow: tr('Pension nette / salaire net à temps complet', 'Average net pension / average net full-time wage') },
    b: { y: 'taux_remplacement_agrege', w: 'annees_salaire_b', short: tr('Taux de remplacement agrégé', 'Aggregate replacement ratio'),
         axis: tr('Taux de remplacement agrégé', 'Aggregate replacement ratio') }
  };

  // Second chart: vertical axis.
  var VARS = {
    dette: {
      key: 'dette', label: tr('Dette publique', 'Public debt'), axis: tr('Dette publique (% du PIB)', 'Public debt (% of GDP)'), step: 25,
      title: function (y) { return tr('Pensions cumulées et dette publique en ' + y, 'Cumulative pensions and public debt, ' + y); },
      fmt: function (v) { return num0(v) + OF_GDP; }, tick: function (v) { return num0(v) + PCT; }
    },
    depenses: {
      key: 'depenses_pensions', label: tr('Dépenses publiques de retraite', 'Public pension spending'),
      axis: tr('Dépenses publiques de retraite (% du PIB)', 'Public pension spending (% of GDP)'), step: 2,
      title: function (y) { return tr('Pensions cumulées et dépenses publiques de retraite en ' + y, 'Cumulative pensions and public pension spending, ' + y); },
      fmt: function (v) { return num1(v) + OF_GDP; }, tick: function (v) { return num0(v) + PCT; }
    },
    vardette25: {
      key: 'var_dette_2005_2025', label: tr('Variation de la dette, 2005-2025', 'Change in public debt, 2005-2025'),
      axis: tr('Variation de la dette publique, 2005-2025 (points de PIB)', 'Change in public debt, 2005-2025 (percentage points of GDP)'), step: 10,
      title: function (y) { return tr('Pensions cumulées en ' + y + ' et variation de la dette, 2005-2025', 'Cumulative pensions in ' + y + ' and change in public debt, 2005-2025'); },
      fmt: function (v) { return plus1(v) + NBSP + tr('pts de PIB', 'pp of GDP'); }, tick: function (v) { return plus0(v); },
      fixed: true
    },
    // Catherine (2026), Figure 1A: HFCS 2021 and 2023 pooled, same value in every year; line at 1 = as wealthy as the 26-59.
    patrimoine: {
      key: 'patrimoine_70_85', label: tr('Patrimoine des 70-85 ans / 26-59 ans', 'Wealth of ages 70-85 / ages 26-59'),
      axis: tr('Patrimoine net moyen par adulte, 70-85 ans / 26-59 ans', 'Mean net wealth per adult, ages 70-85 / 26-59'), step: 0.5, ref: 1,
      title: function (y) { return tr('Pensions cumulées en ' + y + ' et patrimoine relatif des 70-85 ans, 2021-2023', 'Cumulative pensions in ' + y + ' and relative wealth of 70-85 year-olds, 2021-2023'); },
      fmt: function (v) { return num2(v); }, tick: function (v) { return v === 0 ? '0' : num1(v); },
      fixed: true
    }
  };
  var POP_TICKS = [5e6, 25e6, 75e6];
  function popFmt(v) { return num1(v / 1e6) + NBSP + tr('M hab.', 'M'); }

  // First chart: axes start at the origin so each country's rectangle is drawn whole.
  var DOMAIN = { x: [0, 30], xt: 5 };   // the vertical range, yDom, depends on the measure

  var state = { annee: 2010, mesure: 'n', vary: 'dette', a: 'FR', b: 'EU' };
  var DATA = null, YEARS = [], COVID = [], EXCL = [];   // all years; Covid years; left out of the European average
  var hoverCode = null, hoverChart = null;
  var countries = [], byCode = {};
  var europe = null;   // population-weighted European average, drawn as a fixed-size marker
  var points = [];     // what the charts draw: the countries, then Europe
  var popMax = 1, wDom = [0, 30], yDom = {}, varDom = {};   // fixed across years, so positions and sizes compare
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function h(tag, cls, text, parent) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function makeChart(id, kind) {
    var svg = document.getElementById(id);
    var card = svg.parentNode;
    return { kind: kind, svg: svg, card: card, tip: card.querySelector('.tip'), legend: card.querySelector('.legend'),
             G: {}, items: {}, geo: null, anim: null };
  }
  var main = makeChart('chart', 'main');
  var scat = makeChart('chart2', 'scatter');
  var charts = [main, scat];

  /* ---------------- Year ---------------- */
  function setYear(y) {
    state.annee = y;
    var d = DATA.annees[y];
    countries = d.pays;
    europe = d.europe;
    europe.europe = true;
    points = countries.concat([europe]);
    byCode = {};
    points.forEach(function (c) {
      byCode[c.code] = c;
      charts.forEach(function (C) { if (C.items[c.code]) C.items[c.code].c = c; });
    });
  }
  function exclNames() {
    // "excluding the United Kingdom": English needs the article.
    return EXCL.map(function (k) { return byCode[k] ? (EN && k === 'UK' ? 'the ' : '') + nm(byCode[k]) : k; }).join(', ');
  }
  function euBase() { return countries.filter(function (k) { return EXCL.indexOf(k.code) < 0; }); }

  /* ---------------- URL state ---------------- */
  var OLD_SIZES = { dette: 'dette', depenses: 'depenses', vardette25: 'vardette25', vardette10: 'vardette25' };
  function readHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    var an = parseInt(p.get('annee'), 10);
    if (DATA.annees[an]) state.annee = an;
    if (MEASURES[p.get('mesure')]) state.mesure = p.get('mesure');
    var v = p.get('var') || OLD_SIZES[p.get('taille')];   // old links chose the circle size
    if (VARS[v]) state.vary = v;
    ['a', 'b'].forEach(function (k) {
      if (p.has(k)) state[k] = byCode[p.get(k)] ? p.get(k) : null;
    });
  }
  function writeHash() {
    var p = new URLSearchParams();
    p.set('annee', state.annee); p.set('mesure', state.mesure); p.set('var', state.vary);
    p.set('a', state.a || ''); p.set('b', state.b || '');
    history.replaceState(null, '', '#' + p.toString());
    // The language switch opens the other version on the same view.
    if (langLink) langLink.href = langLink.getAttribute('data-base') + '#' + p.toString();
  }
  var langLink = document.getElementById('lang-switch');

  /* ---------------- Geometry ---------------- */
  function computeGeo(C) {
    var w = Math.round(C.svg.getBoundingClientRect().width) || 900;
    var narrow = w < 560;
    var g = { w: w, narrow: narrow };
    if (C.kind === 'main') {
      g.h = narrow ? Math.round(Math.max(380, w * 1.1)) : Math.round(Math.max(400, Math.min(640, w * 0.6)));
      // Right margin: the value written at the end of each compared country's curve (2 lines, 3 when narrow).
      g.m = { t: 28, r: narrow ? (EN ? 76 : 68) : (EN ? 90 : 102), b: 48, l: narrow ? 58 : 64 };
      g.x0 = DOMAIN.x[0]; g.x1 = DOMAIN.x[1]; g.y0 = 0; g.y1 = yDom[state.mesure][1]; g.xt = DOMAIN.xt;
    } else {
      var v = VARS[state.vary], d = varDom[state.vary];
      g.h = narrow ? Math.round(Math.max(360, w * 1.0)) : Math.round(Math.max(380, Math.min(560, w * 0.52)));
      g.x0 = wDom[0]; g.x1 = wDom[1]; g.xt = narrow ? 4 : 2;
      g.y0 = d[0]; g.y1 = d[1]; g.ref = v.ref;
      g.yt = v.step * (narrow && (d[1] - d[0]) / v.step > 6 ? 2 : 1);
      // Left margin wide enough for the longest tick label plus the rotated axis title.
      var longest = 0;
      for (var k = Math.ceil(g.y0 / g.yt - 1e-9); k * g.yt <= g.y1 + 1e-9; k++) longest = Math.max(longest, v.tick(k * g.yt).length);
      g.m = { t: 20, r: narrow ? 16 : 24, b: 48, l: Math.max(52, 30 + longest * 7.2 + 8) };
    }
    g.pw = w - g.m.l - g.m.r; g.ph = g.h - g.m.t - g.m.b;
    g.sx = function (x) { return g.m.l + (x - g.x0) / (g.x1 - g.x0) * g.pw; };
    g.sy = function (y) { return g.m.t + g.ph - (y - g.y0) / (g.y1 - g.y0) * g.ph; };
    g.rmax = Math.max(13, Math.min(36, g.pw / 26)) * 0.72;
    return g;
  }
  function europeR(C) { return Math.max(7.5, C.geo.rmax * 0.4); }
  function radiusFor(C, pop) {
    if (!isNum(pop)) return 4;
    return Math.max(3.5, C.geo.rmax * Math.sqrt(pop / popMax));
  }

  /* ---------------- Static layers ---------------- */
  function isoGeom(g, L) {
    var xa = Math.max(g.x0, L / g.y1), xb = Math.min(g.x1, g.y0 > 0 ? L / g.y0 : g.x1);
    if (xa >= g.x1 || xb <= g.x0 || xa >= xb) return null;
    var pts = [], n = 90;
    for (var i = 0; i <= n; i++) {
      var x = xa + (xb - xa) * i / n;
      pts.push([g.sx(x), g.sy(Math.min(g.y1, Math.max(g.y0, L / x)))]);
    }
    return { xa: xa, xb: xb, pts: pts };
  }
  function ptsToD(pts) {
    return pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('');
  }

  function buildSvg(C) {
    var svg = C.svg, G = C.G;
    svg.textContent = '';
    var clipId = C.kind + '-clip';
    var cp = el('clipPath', { id: clipId }, el('defs', null, svg));
    G.clipRect = el('rect', null, cp);
    G.plotBg = el('rect', { fill: '#fff' }, svg);
    G.grid = el('g', null, svg);
    G.axes = el('g', null, svg);
    G.rects = el('g', { 'clip-path': 'url(#' + clipId + ')' }, svg);
    G.bubbles = el('g', null, svg);
    G.labels = el('g', null, svg);
    G.overlay = el('rect', { fill: 'transparent' }, svg);
    if (C.kind === 'main') {
      G.rectA = el('rect', { fill: 'var(--c-a)', 'fill-opacity': 0.07, stroke: 'var(--c-a)', 'stroke-width': 1.5 }, G.rects);
      G.rectB = el('rect', { fill: 'var(--c-b)', 'fill-opacity': 0.07, stroke: 'var(--c-b)', 'stroke-width': 1.5 }, G.rects);
      G.rectH = el('rect', { fill: 'var(--bubble)', 'fill-opacity': 0.06, stroke: '#3e5a7e', 'stroke-width': 1, 'stroke-dasharray': '4 3' }, G.rects);
      // Equal-generosity curves through the two compared countries, and the gap between them.
      G.curveB = el('path', { fill: 'none', stroke: 'var(--c-b)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, G.rects);
      G.curveA = el('path', { fill: 'none', stroke: 'var(--c-a)', 'stroke-width': 2, 'stroke-dasharray': '6 4' }, G.rects);
      G.gap = el('g', { class: 'gap' }, svg);
      G.labA = el('g', { class: 'curve-lab' }, svg);   // value at the end of each curve
      G.labB = el('g', { class: 'curve-lab' }, svg);
    }

    points.forEach(function (c) {
      var g = el('g', { class: 'bubble' + (c.europe ? ' eu' : ''), tabindex: '0', role: 'button' }, G.bubbles);
      var dot = el('circle', { class: 'dot', cx: 0, cy: 0, r: 0 }, g);
      var core = c.europe ? el('circle', { r: 3, cx: 0, cy: 0 }, g) : null;
      var lab = el('text', { class: 'clabel' + (c.europe ? ' eu' : ''), 'text-anchor': 'middle', dy: '0.35em' }, G.labels);
      lab.textContent = shortName(c);   // full country name
      C.items[c.code] = { c: c, g: g, dot: dot, core: core, lab: lab, cur: null, tgt: null };
      g.addEventListener('focus', function () { setHover(c.code, C); });
      g.addEventListener('blur', function () { if (hoverCode === c.code) setHover(null); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSelect(c.code); }
        if (e.key === 'Escape') setHover(null);
      });
    });

    G.overlay.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      setHover(nearest(C, e), C);
    });
    G.overlay.addEventListener('pointerleave', function (e) {
      if (e.pointerType === 'touch') return;
      setHover(null);
    });
    G.overlay.addEventListener('click', function (e) {
      var code = nearest(C, e);
      if (code) { toggleSelect(code); setHover(code, C); }
      else setHover(null);
    });
  }

  function frame(C) {
    var g = C.geo, G = C.G;
    C.svg.setAttribute('viewBox', '0 0 ' + g.w + ' ' + g.h);
    C.svg.setAttribute('height', g.h);
    [G.clipRect, G.plotBg].forEach(function (r) {
      r.setAttribute('x', g.m.l); r.setAttribute('y', g.m.t);
      r.setAttribute('width', g.pw); r.setAttribute('height', g.ph);
    });
    G.overlay.setAttribute('x', 0); G.overlay.setAttribute('y', 0);
    G.overlay.setAttribute('width', g.w); G.overlay.setAttribute('height', g.h);
    G.grid.textContent = ''; G.axes.textContent = '';
  }
  function xTicks(C, fmt) {
    var g = C.geo, ticks = el('g', { class: 'tick' }, C.G.axes);
    for (var x = Math.ceil(g.x0 / g.xt - 1e-9) * g.xt; x <= g.x1 + 1e-9; x += g.xt) {
      var px = g.sx(x);
      el('line', { x1: px, x2: px, y1: g.m.t, y2: g.m.t + g.ph, stroke: 'var(--grid)' }, C.G.grid);
      el('line', { x1: px, x2: px, y1: g.m.t + g.ph, y2: g.m.t + g.ph + 5, stroke: 'var(--axis)' }, ticks);
      el('text', { x: px, y: g.m.t + g.ph + 18, 'text-anchor': 'middle' }, ticks).textContent = fmt(x);
    }
    return ticks;
  }
  function yTicks(C, ticks, step, fmt) {
    var g = C.geo;
    // Integer steps (and || 0 to turn -0 into 0) so the origin reads "0", not "−0".
    for (var k = Math.ceil(g.y0 / step - 1e-9) || 0; k * step <= g.y1 + 1e-9; k++) {
      var y = k * step, py = g.sy(y);
      var strong = (y === 0 && g.y0 < 0) || (g.ref != null && Math.abs(y - g.ref) < 1e-9);
      el('line', { x1: g.m.l, x2: g.m.l + g.pw, y1: py, y2: py, stroke: strong ? 'var(--axis)' : 'var(--grid)' }, C.G.grid);
      el('text', { x: g.m.l - 8, y: py, dy: '0.35em', 'text-anchor': 'end' }, ticks).textContent = fmt(k ? y : 0);
    }
  }
  function axisFrame(C, xTitle, yTitle) {
    var g = C.geo, G = C.G;
    el('line', { x1: g.m.l, x2: g.m.l + g.pw, y1: g.m.t + g.ph, y2: g.m.t + g.ph, stroke: 'var(--axis)' }, G.axes);
    el('line', { x1: g.m.l, x2: g.m.l, y1: g.m.t, y2: g.m.t + g.ph, stroke: 'var(--axis)' }, G.axes);
    el('text', { class: 'axis-title', x: g.m.l + g.pw / 2, y: g.h - 8, 'text-anchor': 'middle' }, G.axes).textContent = xTitle;
    G.ytitle = el('text', { class: 'axis-title', 'text-anchor': 'middle', transform: 'translate(13,' + (g.m.t + g.ph / 2) + ') rotate(-90)' }, G.axes);
    G.ytitle.textContent = yTitle;
  }

  function drawStatic(C) {
    frame(C);
    var g = C.geo, G = C.G;
    if (C.kind === 'scatter') {
      var v = VARS[state.vary];
      yTicks(C, xTicks(C, num0), g.yt, v.tick);
      axisFrame(C, g.narrow ? tr('Années de salaires', 'Years of wages') : tr('Pensions cumulées en années de salaires', 'Cumulative pensions in years of wages'), v.axis);
      return;
    }
    yTicks(C, xTicks(C, num0), 0.1, pct);
    axisFrame(C, g.narrow ? tr('Durée de la retraite (années)', 'Time in retirement (years)')
      : tr('Durée de la retraite : espérance de vie à l’âge effectif de sortie (années)', 'Time in retirement: life expectancy at the effective exit age (years)'),
      (g.narrow && MEASURES[state.mesure].axisNarrow) || MEASURES[state.mesure].axis);
  }

  /* ---------------- Marks ---------------- */
  function coords(C, c) {
    var m = MEASURES[state.mesure];
    return C.kind === 'main' ? [c.annees_retraite, c[m.y]] : [c[m.w], c[VARS[state.vary].key]];
  }
  function targets(C) {
    points.forEach(function (c) {
      var it = C.items[c.code], xy = coords(C, c);
      var r = c.europe ? europeR(C) : radiusFor(C, c.population);
      it.tgt = isNum(xy[0]) && isNum(xy[1]) ? { cx: C.geo.sx(xy[0]), cy: C.geo.sy(xy[1]), r: r } : null;
    });
  }

  function styleItem(C, it) {
    var code = it.c.code;
    var sel = code === state.a ? 'a' : code === state.b ? 'b' : null;
    var d = it.dot;
    if (it.c.europe) {
      // A target-like marker of fixed size: white disc, thick ring, solid centre.
      var ec = sel ? 'var(--c-' + sel + ')' : 'var(--ink)';
      d.setAttribute('fill', '#fff'); d.setAttribute('fill-opacity', 1);
      d.setAttribute('stroke', ec); d.setAttribute('stroke-width', code === hoverCode ? 3.5 : 2.5);
      it.core.setAttribute('fill', ec);
      it.sel = sel; it.inv = false;
    } else {
      var col = sel ? 'var(--c-' + sel + ')' : 'var(--bubble)';
      d.setAttribute('fill', col);
      d.setAttribute('fill-opacity', sel ? 0.8 : (code === hoverCode ? 0.72 : 0.42));
      d.setAttribute('stroke', code === hoverCode && !sel ? '#181A1D' : '#fff');
      d.setAttribute('stroke-width', 1.5);
      it.sel = sel; it.inv = !!sel;
    }
    setAria(C, it, sel);
  }
  function setAria(C, it, sel) {
    var c = it.c, m = MEASURES[state.mesure], v = VARS[state.vary];
    var parts = [nm(c) + COLON + (isNum(c[m.w]) ? num1(c[m.w]) + ' ' + tr('années de salaire', 'years of wages') : NA)];
    if (C.kind === 'main') {
      parts.push(tr('durée de la retraite ', 'time in retirement ') + (isNum(c.annees_retraite) ? num1(c.annees_retraite) + ' ' + tr('ans', 'years') : NA),
        m.short + ' ' + (isNum(c[m.y]) ? pct(c[m.y]) : NA));
    } else {
      parts.push(v.label + ' ' + (isNum(c[v.key]) ? v.fmt(c[v.key]) : NA));
    }
    if (sel) parts.push(tr('sélectionné pour la comparaison', 'selected for comparison'));
    it.g.setAttribute('aria-label', parts.join(EN ? '; ' : ' ; '));
    it.g.setAttribute('aria-pressed', sel ? 'true' : 'false');
  }

  function drawn(C) { return points.map(function (c) { return C.items[c.code]; }).filter(function (it) { return it.tgt; }); }
  function order(C) {
    // Large bubbles behind, small in front, selected on top, Europe above all.
    var list = drawn(C);
    list.sort(function (p, q) {
      if (!!p.c.europe !== !!q.c.europe) return p.c.europe ? 1 : -1;
      var ps = p.c.code === state.a || p.c.code === state.b, qs = q.c.code === state.a || q.c.code === state.b;
      if (ps !== qs) return ps ? 1 : -1;
      return q.tgt.r - p.tgt.r;
    });
    list.forEach(function (it) { C.G.bubbles.appendChild(it.g); });
    points.forEach(function (c) { var it = C.items[c.code]; it.g.style.display = it.tgt ? '' : 'none'; });
  }

  function setPos(it, p) {
    it.cur = p;
    it.dot.setAttribute('cx', p.cx.toFixed(1));
    it.dot.setAttribute('cy', p.cy.toFixed(1));
    it.dot.setAttribute('r', p.r.toFixed(1));
    if (it.core) { it.core.setAttribute('cx', p.cx.toFixed(1)); it.core.setAttribute('cy', p.cy.toFixed(1)); }
  }

  function rectFor(rect, code) {
    var it = code && main.items[code];
    if (!it || !it.cur) { rect.style.display = 'none'; return; }
    var x0 = main.geo.sx(0), y0 = main.geo.sy(0);
    rect.style.display = '';
    rect.setAttribute('x', Math.min(x0, it.cur.cx));
    rect.setAttribute('y', Math.min(y0, it.cur.cy));
    rect.setAttribute('width', Math.abs(it.cur.cx - x0));
    rect.setAttribute('height', Math.abs(y0 - it.cur.cy));
  }
  function drawRects() {
    rectFor(main.G.rectA, state.a);
    rectFor(main.G.rectB, state.b);
    rectFor(main.G.rectH, hoverCode && hoverCode !== state.a && hoverCode !== state.b ? hoverCode : null);
    var kA = curveFor(main.G.curveA, state.a), kB = curveFor(main.G.curveB, state.b);
    drawGap(kA, kB);
    drawCurveLabels(kA, kB);
  }
  // The curve x * y = k through a bubble's current position; returns k (null if not drawn).
  function curveFor(path, code) {
    var it = code && main.items[code], g = main.geo;
    var k = null, ig = null;
    if (it && it.cur) {
      var x = g.x0 + (it.cur.cx - g.m.l) / g.pw * (g.x1 - g.x0);
      var y = g.y0 + (g.m.t + g.ph - it.cur.cy) / g.ph * (g.y1 - g.y0);
      k = x * y; ig = k > 0 ? isoGeom(g, k) : null;
    }
    if (!ig) { path.style.display = 'none'; return null; }
    path.style.display = '';
    path.setAttribute('d', ptsToD(ig.pts));
    return k;
  }
  // Each curve leaves the plot through the right edge: its value, in years of wages, is written there.
  function curveText(v) {
    var unit = state.mesure === 'n' ? tr('salaire net', 'net wages') : tr('salaire brut', 'gross wages');
    var n = num1(v), yrs = tr('années de', 'years of');
    return main.geo.narrow ? [n, yrs, unit] : [n + ' ' + yrs, unit];
  }
  function drawCurveLabels(kA, kB) {
    var G = main.G, g = main.geo, w = MEASURES[state.mesure].w, x1 = g.m.l + g.pw, items = [];
    var lh = g.narrow ? 12.5 : 13.5, off = g.narrow ? 7 : 11;
    [['a', kA, G.labA, state.a], ['b', kB, G.labB, state.b]].forEach(function (s) {
      s[2].textContent = '';
      var it = s[3] && main.items[s[3]];
      if (s[1] == null || !it || !isNum(it.c[w])) return;
      var y = g.sy(Math.max(g.y0, Math.min(g.y1, s[1] / g.x1)));
      items.push({ key: s[0], g: s[2], y0: y, y: y, lines: curveText(it.c[w]) });
    });
    var hBlock = function (o) { return o.lines.length * lh; };
    if (items.length === 2) {   // keep the two blocks apart
      var gapMin = (hBlock(items[0]) + hBlock(items[1])) / 2 + 4;
      var up = items[0].y <= items[1].y ? 0 : 1, lo = 1 - up;
      if (items[lo].y - items[up].y < gapMin) {
        var mid = (items[0].y + items[1].y) / 2;
        items[up].y = mid - gapMin / 2; items[lo].y = mid + gapMin / 2;
      }
      // Stay inside the plot height, moving both blocks together.
      var topLim = g.m.t + hBlock(items[up]) / 2, botLim = g.m.t + g.ph - hBlock(items[lo]) / 2;
      var shift = Math.max(0, topLim - items[up].y) - Math.max(0, items[lo].y - botLim);
      items[up].y += shift; items[lo].y += shift;
    } else if (items.length === 1) {
      var o1 = items[0], hh = hBlock(o1) / 2;
      o1.y = Math.max(g.m.t + hh, Math.min(g.m.t + g.ph - hh, o1.y));
    }
    items.forEach(function (o) {
      el('path', { d: 'M' + x1 + ',' + o.y0.toFixed(1) + 'L' + (x1 + off - 6) + ',' + o.y.toFixed(1) + 'h3', fill: 'none', stroke: 'var(--c-' + o.key + ')', 'stroke-width': 2 }, o.g);
      var t = el('text', { class: 'curve-val' + (g.narrow ? ' narrow' : ''), x: x1 + off, y: (o.y - (o.lines.length - 1) * lh / 2).toFixed(1) }, o.g);
      o.lines.forEach(function (line, i) {
        el('tspan', { x: x1 + off, dy: i ? lh : '0.35em' }, t).textContent = line;
      });
    });
  }
  // Gap between the two curves, in % of country B's cumulative pension, rounded to the unit.
  function gapPct() {
    var w = MEASURES[state.mesure].w;
    var a = state.a && main.items[state.a], b = state.b && main.items[state.b];
    if (!a || !b || !isNum(a.c[w]) || !isNum(b.c[w]) || !(b.c[w] > 0)) return null;
    return Math.round((a.c[w] / b.c[w] - 1) * 100) || 0;
  }
  // Drawn along the top edge, where both curves leave the plot: at a given pension level the
  // horizontal gap between the curves is the same ratio as at any other level.
  function drawGap(kA, kB) {
    var G = main.G, g = main.geo, p = gapPct();
    G.gap.textContent = '';
    if (kA == null || kB == null || p == null || G.gap.style.display === 'none') return;
    var xa = g.sx(Math.min(g.x1, kA / g.y1)), xb = g.sx(Math.min(g.x1, kB / g.y1));
    var top = g.m.t, yl = top - 4;
    el('line', { x1: xb, x2: xa, y1: yl, y2: yl, stroke: 'var(--text-2)', 'stroke-width': 1 }, G.gap);
    if (Math.abs(xa - xb) > 9) {
      var d = xa > xb ? -1 : 1;
      el('path', { d: 'M' + xa + ',' + yl + 'l' + (5 * d) + ',-3v6Z', fill: 'var(--text-2)' }, G.gap);
    }
    el('line', { x1: xb, x2: xb, y1: top - 8, y2: top, stroke: 'var(--c-b)', 'stroke-width': 2 }, G.gap);
    el('line', { x1: xa, x2: xa, y1: top - 8, y2: top, stroke: 'var(--c-a)', 'stroke-width': 2 }, G.gap);
    var t = el('text', { class: 'gap-label', x: (xa + xb) / 2, y: top - 11, 'text-anchor': 'middle' }, G.gap);
    t.textContent = plus0(p) + PCT;
    var tw = 0; try { tw = t.getComputedTextLength(); } catch (e) { tw = 0; }
    var half = (tw || 40) / 2 + 2;
    t.setAttribute('x', Math.max(g.m.l + half, Math.min(g.m.l + g.pw - half, (xa + xb) / 2)));
  }

  function update(C, animate) {
    targets(C);
    points.forEach(function (c) { var it = C.items[c.code]; if (!it.tgt) it.cur = null; styleItem(C, it); });
    order(C);
    var list = drawn(C);
    if (C.anim) cancelAnimationFrame(C.anim);
    var dur = animate && !reduceMotion ? 550 : 0;
    var from = list.map(function (it) { return it.cur || it.tgt; });
    C.G.labels.style.transition = 'none';
    C.G.labels.style.opacity = dur ? 0 : 1;
    var t0 = performance.now();
    function step(now) {
      var k = dur ? Math.min(1, (now - t0) / dur) : 1;
      var e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      list.forEach(function (it, i) {
        var a = from[i], b = it.tgt;
        setPos(it, { cx: a.cx + (b.cx - a.cx) * e, cy: a.cy + (b.cy - a.cy) * e, r: a.r + (b.r - a.r) * e });
      });
      if (C === main) drawRects();
      if (k < 1) { C.anim = requestAnimationFrame(step); return; }
      C.anim = null;
      placeLabels(C, list);
      C.G.labels.style.transition = 'opacity .2s';
      C.G.labels.style.opacity = 1;
      if (hoverCode && hoverChart === C) showTip(C, hoverCode);
    }
    if (dur) C.anim = requestAnimationFrame(step); else step(t0);
  }

  /* Greedy label placement: inside large bubbles, else the first free spot around the bubble. */
  function placeLabels(C, list) {
    var boxes = [], g = C.geo;
    function hits(b) {
      for (var i = 0; i < boxes.length; i++) {
        var o = boxes[i];
        if (b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0) return true;
      }
      return false;
    }
    function overlapsBubble(b, it) {
      var cx = Math.max(b.x0, Math.min(it.tgt.cx, b.x1)), cy = Math.max(b.y0, Math.min(it.tgt.cy, b.y1));
      var dx = cx - it.tgt.cx, dy = cy - it.tgt.cy, rr = it.tgt.r + 1;
      return dx * dx + dy * dy < rr * rr;
    }
    function free(b) {
      if (b.x0 < g.m.l + 1 || b.x1 > g.m.l + g.pw - 1 || b.y0 < g.m.t + 1 || b.y1 > g.m.t + g.ph - 1) return false;
      if (hits(b)) return false;
      for (var j = 0; j < list.length; j++) {
        var it = list[j];
        // Labels may sit over large translucent bubbles, never over the opaque selected ones.
        if (it === b.it || (it.tgt.r >= 12 && !it.sel)) continue;
        if (overlapsBubble(b, it)) return false;
      }
      return true;
    }
    function insideOk(b) {
      // A label centred in its own bubble must still stay clear of the selected countries and of placed labels.
      if (hits(b)) return false;
      for (var j = 0; j < list.length; j++) {
        var it = list[j];
        if (it !== b.it && it.sel && overlapsBubble(b, it)) return false;
      }
      return true;
    }
    function pri(it) { return !!(it.sel || it.c.europe); }
    function rank(it) { return it.sel ? 0 : it.c.europe ? 1 : 2; }   // selected countries first, then Europe
    list.slice().sort(function (p, q) {
      if (rank(p) !== rank(q)) return rank(p) - rank(q);
      return q.tgt.r - p.tgt.r;
    }).forEach(function (it) {
      var t = it.tgt, hh = it.c.europe ? 15 : 13;
      var lab = it.lab;
      lab.classList.remove('inv');
      lab.style.display = '';
      // Names vary in length: measure the rendered text (estimate if the chart is not rendered).
      var tw = 0;
      try { tw = lab.getComputedTextLength(); } catch (e) { tw = 0; }
      var w = (tw || lab.textContent.length * 7) + 4;
      var bIn = { x0: t.cx - w / 2, x1: t.cx + w / 2, y0: t.cy - hh / 2, y1: t.cy + hh / 2, it: it };
      if (t.r >= 13 && w <= 2 * t.r - 2 && insideOk(bIn)) {   // inside the bubble only if the name fits
        boxes.push(bIn);
        lab.setAttribute('x', t.cx); lab.setAttribute('y', t.cy); lab.setAttribute('text-anchor', 'middle');
        if (it.inv) lab.classList.add('inv');
        return;
      }
      var r = t.r;
      function ring(gap) {
        return [
          [t.cx + r + gap, t.cy, 'start'], [t.cx - r - gap, t.cy, 'end'],
          [t.cx, t.cy - r - gap - hh / 2, 'middle'], [t.cx, t.cy + r + gap + hh / 2, 'middle'],
          [t.cx + r * 0.7 + gap, t.cy - r * 0.7 - hh / 2, 'start'], [t.cx + r * 0.7 + gap, t.cy + r * 0.7 + hh / 2, 'start'],
          [t.cx - r * 0.7 - gap, t.cy - r * 0.7 - hh / 2, 'end'], [t.cx - r * 0.7 - gap, t.cy + r * 0.7 + hh / 2, 'end']
        ];
      }
      function boxAt(c) {
        var x0 = c[2] === 'start' ? c[0] : c[2] === 'end' ? c[0] - w : c[0] - w / 2;
        return { x0: x0, x1: x0 + w, y0: c[1] - hh / 2, y1: c[1] + hh / 2, it: it };
      }
      function put(c, b) {
        boxes.push(b);
        lab.setAttribute('x', c[0]); lab.setAttribute('y', c[1]); lab.setAttribute('text-anchor', c[2]);
      }
      function inPlot(b) { return b.x0 >= g.m.l + 1 && b.x1 <= g.m.l + g.pw - 1 && b.y0 >= g.m.t + 1 && b.y1 <= g.m.t + g.ph - 1; }
      var near = ring(3), i, c, b;
      for (i = 0; i < near.length; i++) { c = near[i]; b = boxAt(c); if (free(b)) { put(c, b); return; } }
      if (!pri(it)) { lab.style.display = 'none'; return; }
      // The selected countries and Europe are labelled next to their bubble if possible:
      // over smaller bubbles if need be (never over a selected one or another label), else further out.
      // Only the selected countries are labelled whatever the crowding; Europe's marker is in the legend.
      function clearOfSelected(bb) {
        for (var j = 0; j < list.length; j++) { var o = list[j]; if (o !== it && o.sel && overlapsBubble(bb, o)) return false; }
        return true;
      }
      for (i = 0; i < near.length; i++) { c = near[i]; b = boxAt(c); if (inPlot(b) && !hits(b) && clearOfSelected(b)) { put(c, b); return; } }
      var far = ring(3 + hh).concat(ring(3 + 2 * hh)), all = near.concat(far);
      for (i = 0; i < far.length; i++) { c = far[i]; b = boxAt(c); if (free(b)) { put(c, b); return; } }
      if (!it.sel) { lab.style.display = 'none'; return; }
      for (i = 0; i < all.length; i++) { c = all[i]; b = boxAt(c); if (inPlot(b) && !hits(b)) { put(c, b); return; } }
      c = near[near.length - 1]; put(c, boxAt(c));
    });
    points.forEach(function (c) { if (!C.items[c.code].tgt) C.items[c.code].lab.style.display = 'none'; });
  }

  /* ---------------- Hover & tooltip ---------------- */
  function nearest(C, e) {
    var pt = C.svg.getBoundingClientRect();
    var sc = C.geo.w / pt.width;
    var x = (e.clientX - pt.left) * sc, y = (e.clientY - pt.top) * sc;
    var best = null, bestScore = Infinity;
    points.forEach(function (c) {
      var it = C.items[c.code];
      if (!it.cur) return;
      var d = Math.hypot(x - it.cur.cx, y - it.cur.cy);
      if (d > it.cur.r + 10) return;
      // Europe is small and often sits on a country: favour it when the pointer is on it.
      var score = d / Math.max(it.cur.r, 7) * (c.europe ? 0.5 : 1);
      if (score < bestScore) { bestScore = score; best = c.code; }
    });
    return best;
  }

  // A hovered country is outlined in both charts; the tooltip shows in the chart under the pointer.
  function setHover(code, C) {
    if (code === hoverCode && C === hoverChart) return;
    var prev = hoverCode;
    hoverCode = code; hoverChart = code ? C : null;
    charts.forEach(function (K) {
      if (prev && K.items[prev]) styleItem(K, K.items[prev]);
      if (code) styleItem(K, K.items[code]);
      K.G.overlay.style.cursor = code && K === C ? 'pointer' : 'default';
      if (K !== hoverChart) hideTip(K);
    });
    drawRects();
    if (code) showTip(C, code);
  }

  function hideTip(C) { C.tip.classList.remove('on'); }
  // Pension spending of a later year is the latest OECD value (2021 for 2022): say so.
  function spendingNote(c) {
    if (!c.europe) return c.annee_depenses && c.annee_depenses !== state.annee ? tr('Dernière donnée disponible', 'Latest available data') + COLON + c.annee_depenses : '';
    var older = euBase().filter(function (k) { return k.annee_depenses && k.annee_depenses !== state.annee; });
    if (!older.length) return '';
    return tr('Données de ' + older[0].annee_depenses + ' pour ' + older.length + ' pays sur ' + euBase().length,
      older[0].annee_depenses + ' data for ' + older.length + ' of ' + euBase().length + ' countries');
  }

  function showTip(C, code) {
    var it = C.items[code], tip = C.tip;
    if (!it || !it.cur) return hideTip(C);
    var c = it.c, m = MEASURES[state.mesure], v = VARS[state.vary];
    tip.textContent = '';
    var nmEl = h('div', 't-name', null, tip);
    if (it.sel) h('span', 'swatch ' + it.sel, null, nmEl).setAttribute('aria-hidden', 'true');
    nmEl.appendChild(document.createTextNode(nm(c)));
    var big = h('div', 't-big', isNum(c[m.w]) ? num1(c[m.w]) : NA, tip);
    h('small', null, ' ' + tr('années de salaire', 'years of wages'), big);
    var dl = h('dl', 't-rows', null, tip);
    var yrs = NBSP + tr('ans', 'years');
    h('dt', null, tr('Durée de la retraite', 'Time in retirement'), dl);
    h('dd', null, num1(c.annees_retraite) + yrs, dl);
    h('div', 'sub', tr('Sortie à ' + num1(c.age_sortie) + yrs + ' · H ', 'Exit at ' + num1(c.age_sortie) + ' · men ') + num1(c.annees_retraite_m) +
      tr(' / F ', ' / women ') + num1(c.annees_retraite_f) + yrs, dl);
    h('dt', null, m.short, dl);
    h('dd', null, isNum(c[m.y]) ? pct(c[m.y]) : NA, dl);
    if (C.kind === 'scatter') {
      h('dt', null, v.label + (c.europe ? tr(' (moyenne)', ' (average)') : ''), dl);
      h('dd', null, isNum(c[v.key]) ? v.fmt(c[v.key]) : NA, dl);
      var note = v.key === 'depenses_pensions' ? spendingNote(c) : '';
      if (c.europe) {
        // Variables missing for some countries (relative wealth: 20 countries) average fewer of them.
        var nv = euBase().filter(function (k) { return isNum(k[v.key]); }).length;
        if (nv < euBase().length) note = tr('Moyenne des ' + nv + ' pays disponibles', 'Average of the ' + nv + ' countries with data');
      }
      if (note) h('div', 'sub', note, dl);
    }
    h('dt', null, c.europe ? tr('Population totale', 'Total population') : 'Population', dl);
    h('dd', null, popFmt(c.population), dl);
    if (c.europe) {
      var nk = euBase().filter(function (k) { return isNum(k[m.w]); }).length;
      h('div', 't-hint', tr('Moyenne des ' + nk + ' pays pondérée par la population', 'Population-weighted average of ' + nk + ' countries') +
        (EXCL.length ? tr(', hors ', ', excluding ') + exclNames() : ''), tip);
    }
    h('div', 't-hint', it.sel ? tr('Cliquer pour retirer de la comparaison', 'Click to remove from the comparison') : tr('Cliquer pour comparer', 'Click to compare'), tip);

    var sr = C.svg.getBoundingClientRect(), cr = C.card.getBoundingClientRect();
    var sc = sr.width / C.geo.w;
    var px = sr.left - cr.left + it.cur.cx * sc, py = sr.top - cr.top + it.cur.cy * sc, r = it.cur.r * sc;
    tip.classList.add('on');
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var left = px + r + 14, top = py - th / 2;
    if (left + tw > cr.width - 6) {
      if (px - r - 14 - tw >= 6) left = px - r - 14 - tw;
      else { // no room on either side (phones): below or above the bubble
        left = Math.max(6, Math.min(cr.width - tw - 6, px - tw / 2));
        top = py + r + 12;
        if (top + th > cr.height - 6) top = py - r - 12 - th;
      }
    }
    top = Math.max(6, Math.min(cr.height - th - 6, top));
    tip.style.left = left + 'px';
    tip.style.top = top + 'px';
  }

  /* ---------------- Selection ---------------- */
  function toggleSelect(code) {
    if (state.a === code) state.a = null;
    else if (state.b === code) state.b = null;
    else if (!state.a) state.a = code;
    else state.b = code;
    onSelectionChange();
  }
  function onSelectionChange() {
    syncSelects();
    charts.forEach(function (C) {
      points.forEach(function (c) { styleItem(C, C.items[c.code]); });
      order(C);
      placeLabels(C, drawn(C));
    });
    drawRects();
    renderLegend(main);
    if (hoverCode && hoverChart) showTip(hoverChart, hoverCode);
    writeHash();
  }

  /* ---------------- Controls ---------------- */
  var selA = document.getElementById('ctl-a'), selB = document.getElementById('ctl-b');
  var selVar = document.getElementById('ctl-var');
  function fillSelect(sel) {
    h('option', null, '—', sel).value = '';
    h('option', null, nm(europe), sel).value = europe.code;
    byName(countries).forEach(function (c) {
      h('option', null, nm(c), sel).value = c.code;
    });
  }
  function byName(list) { return list.slice().sort(function (p, q) { return nm(p).localeCompare(nm(q), EN ? 'en' : 'fr'); }); }
  function syncSelects() {
    selA.value = state.a || '';
    selB.value = state.b || '';
  }
  function segInit(id, key, onChange) {
    var btns = document.getElementById(id).querySelectorAll('button');
    function sync() { btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === state[key] ? 'true' : 'false'); }); }
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        if (state[key] === b.dataset.v) return;
        state[key] = b.dataset.v; sync(); onChange();
      });
    });
    sync();
  }

  /* ---------------- Titles & legends ---------------- */
  function legendItem(lg, text) { return h('span', 'item', text, lg); }
  function popLegend(C, lg) {
    var it = legendItem(lg, null);
    it.appendChild(document.createTextNode('Population, ' + state.annee + tr(NBSP + ':', ':')));
    var rs = POP_TICKS.map(function (v) { return radiusFor(C, v); });
    var R = rs[rs.length - 1], wsv = 0, xs = [];
    var labels = POP_TICKS.map(function (v) { return num0(v / 1e6) + NBSP + 'M'; });
    rs.forEach(function (r, i) { xs.push(wsv + r); wsv += 2 * r + labels[i].length * 6.6 + 14; });
    var ssvg = el('svg', { width: Math.ceil(wsv), height: Math.ceil(2 * R + 2), 'aria-hidden': 'true' }, it);
    rs.forEach(function (r, i) {
      el('circle', { cx: xs[i], cy: 2 * R + 1 - r, r: r, fill: 'var(--bubble)', 'fill-opacity': 0.42, stroke: '#fff' }, ssvg);
      el('text', { x: xs[i] + r + 4, y: 2 * R + 1 - r, dy: '0.35em', 'font-size': 11.5, fill: '#585C63' }, ssvg).textContent = labels[i];
    });
  }
  function europeLegend(lg) {
    var eu = legendItem(lg, null);
    var esvg = el('svg', { width: 18, height: 18, 'aria-hidden': 'true' }, eu);
    el('circle', { cx: 9, cy: 9, r: 6.5, fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 2.5 }, esvg);
    el('circle', { cx: 9, cy: 9, r: 2.5, fill: 'var(--ink)' }, esvg);
    eu.appendChild(document.createTextNode('Europe' + COLON + tr('moyenne pondérée par la population', 'population-weighted average') +
      (EXCL.length ? tr(', hors ', ', excluding ') + exclNames() : '')));
  }
  // Countries a chart cannot draw this year (the United Kingdom after 2017).
  function missingNames(C) {
    return countries.filter(function (c) { var xy = coords(C, c); return !isNum(xy[0]) || !isNum(xy[1]); })
      .map(nm).join(', ');
  }
  function renderLegend(C) {
    var lg = C.legend;
    lg.textContent = '';
    if (C.kind === 'main') {
      var w = MEASURES[state.mesure].w;
      var sel = [['a', state.a], ['b', state.b]].filter(function (s) { var it = s[1] && main.items[s[1]]; return it && isNum(it.c[w]); });
      if (sel.length) {
        var cv = legendItem(lg, null);
        var csvg = el('svg', { width: 26, height: 14, 'aria-hidden': 'true' }, cv);
        sel.forEach(function (s, i) {
          el('path', { d: i ? 'M1,7 Q9,13 25,14' : 'M1,0 Q9,7 25,8', fill: 'none', stroke: 'var(--c-' + s[0] + ')', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, csvg);
        });
        var p = gapPct(), txt;
        if (sel.length === 1) txt = tr('Courbe d’égale générosité du pays comparé', 'Equal-generosity curve of the compared country');
        else txt = tr('Courbes d’égale générosité des pays comparés', 'Equal-generosity curves of the compared countries') + (p == null ? '' : '. ' +
          tr('Écart de pension cumulée, ', 'Gap in cumulative pension, ') + shortName(main.items[state.a].c) + ' / ' + shortName(main.items[state.b].c) + COLON + plus0(p) + PCT);
        cv.appendChild(document.createTextNode(txt));
      }
    }
    europeLegend(lg);
    popLegend(C, lg);
    var gone = missingNames(C);
    // A fixed-period variable (debt change, relative wealth) is missing whatever the year.
    var fixedVar = C.kind === 'scatter' && VARS[state.vary].fixed;
    if (gone) h('span', 'item note', (fixedVar ? tr('Non disponible', 'Not available') : tr('Non disponible en ', 'Not available in ') + state.annee) + COLON + gone, lg);
  }
  function renderTitles() {
    var y = state.annee, m = MEASURES[state.mesure], v = VARS[state.vary];
    var circles = tr('Surface des cercles', 'Circle area') + COLON + 'population.';
    document.getElementById('chart-title').textContent = tr('Durée et niveau des retraites en ' + y, 'Time in retirement and pension level, ' + y);
    document.getElementById('chart-sub').textContent = tr('Niveau des pensions', 'Pension level') + COLON + m.short.toLowerCase() + '. ' + circles;
    document.getElementById('chart2-title').textContent = v.title(y);
    document.getElementById('chart2-sub').textContent = tr('Pensions cumulées calculées avec', 'Cumulative pensions computed with') + COLON + m.short.toLowerCase() + '. ' + circles;
  }

  /* ---------------- Data table ---------------- */
  function renderTable() {
    var cols = [
      [tr('Pays', 'Country'), EN ? 'nom_en' : 'nom', null],
      [tr('Âge effectif de sortie', 'Effective exit age'), 'age_sortie', num1],
      [tr('Durée de la retraite (ans)', 'Time in retirement (years)'), 'annees_retraite', num1],
      [tr('Pension nette / salaire net', 'Net pension / net wage'), 'pension_nette_salaire_net', pct],
      [tr('Pension brute / salaire brut', 'Gross pension / gross wage'), 'pension_moy_salaire', pct],
      [tr('Part nette des pensions', 'Net share of pensions'), 'net_brut_pensions', pct],
      [tr('Part nette des salaires', 'Net share of wages'), 'net_brut_salaire', pct],
      [tr('Taux de remplacement agrégé', 'Aggregate replacement ratio'), 'taux_remplacement_agrege', pct],
      [tr('Années de salaire (net)', 'Years of wages (net)'), 'annees_salaire_n', num1],
      [tr('Années de salaire (taux agrégé)', 'Years of wages (aggregate ratio)'), 'annees_salaire_b', num1],
      ['Population (M)', 'population', function (v) { return num1(v / 1e6); }],
      [tr('Dette (% PIB)', 'Debt (% of GDP)'), 'dette', num1],
      [tr('Var. dette 2005-2025 (pts)', 'Change in debt 2005-2025 (pp)'), 'var_dette_2005_2025', plus1],
      [tr('Dépenses publiques de retraite (% PIB)', 'Public pension spending (% of GDP)'), 'depenses_pensions', num1],
      [tr('Patrimoine 70-85 ans / 26-59 ans', 'Wealth ages 70-85 / 26-59'), 'patrimoine_70_85', num2]
    ];
    var box = document.getElementById('data-table');
    box.textContent = '';
    document.getElementById('data-sum').textContent = tr('Tableau des données, ', 'Data table, ') + state.annee + ' (' + countries.length + NBSP + tr('pays', 'countries') + ')';
    var t = h('table', 'data-t', null, box);
    var hrow = h('tr', null, null, h('thead', null, null, t));
    cols.forEach(function (c) { h('th', null, c[0], hrow).scope = 'col'; });
    var tb = h('tbody', null, null, t), tf = h('tfoot', null, null, t);
    byName(countries).concat([europe]).forEach(function (c) {
      var r = h('tr', null, null, c.europe ? tf : tb);
      cols.forEach(function (col, i) {
        var v = c[col[1]];
        if (i === 0) { h('th', null, v, r).scope = 'row'; return; }
        h('td', isNum(v) ? null : 'na', isNum(v) ? col[2](v) : NA, r);
      });
    });
  }

  /* ---------------- Year control ---------------- */
  var yearInput = document.getElementById('ctl-annee');
  function syncYear() {
    var y = state.annee;
    yearInput.value = y;
    yearInput.setAttribute('aria-valuetext', tr('Année ', 'Year ') + y);
    document.getElementById('annee-out').textContent = y;
    document.getElementById('yr-prev').disabled = y <= YEARS[0];
    document.getElementById('yr-next').disabled = y >= YEARS[YEARS.length - 1];
    document.getElementById('covid-warn').hidden = COVID.indexOf(y) < 0;
  }
  function syncSelectLabels() {
    // Countries without data this year stay selectable, marked as unavailable.
    var w = MEASURES[state.mesure].w;
    [selA, selB].forEach(function (sel) {
      Array.prototype.forEach.call(sel.options, function (o) {
        var c = o.value && byCode[o.value];
        if (c) o.textContent = nm(c) + (isNum(c[w]) ? '' : tr(' (non disponible en ', ' (not available in ') + state.annee + ')');
      });
    });
  }
  function refresh(animate) {
    renderTitles();
    charts.forEach(function (C) { update(C, animate); renderLegend(C); });
    syncSelectLabels();
    writeHash();
  }
  function changeYear(y) {
    if (y === state.annee || !DATA.annees[y]) return;
    setYear(y);
    syncYear();
    refresh(true);
    renderTable();
  }

  /* ---------------- Fixed scales ---------------- */
  function niceDomain(vals, step, fromZero) {
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    lo = fromZero ? Math.min(0, lo) : lo;
    return [Math.floor(lo / step) * step, Math.ceil(hi / step) * step];
  }
  function computeScales() {
    var pops = [], ws = [], ys = {}, vs = {};
    Object.keys(MEASURES).forEach(function (m) { ys[m] = []; });
    Object.keys(VARS).forEach(function (k) { vs[k] = []; });
    YEARS.forEach(function (y) {
      var d = DATA.annees[y];
      d.pays.forEach(function (c) { if (isNum(c.population)) pops.push(c.population); });
      d.pays.concat([d.europe]).forEach(function (c) {
        ['annees_salaire_n', 'annees_salaire_b'].forEach(function (k) { if (isNum(c[k])) ws.push(c[k]); });
        Object.keys(MEASURES).forEach(function (m) { var y = c[MEASURES[m].y]; if (isNum(y)) ys[m].push(y); });
        Object.keys(VARS).forEach(function (k) { var x = c[VARS[k].key]; if (isNum(x)) vs[k].push(x); });
      });
    });
    popMax = Math.max.apply(null, pops);
    wDom = niceDomain(ws, 2, false);
    // Main chart: from 0 to the highest value of any year, in steps of 10 %.
    Object.keys(MEASURES).forEach(function (m) { yDom[m] = niceDomain(ys[m], 0.1, true); });
    Object.keys(VARS).forEach(function (k) { varDom[k] = niceDomain(vs[k], VARS[k].step, true); });
  }

  /* ---------------- Start ---------------- */
  function layout(C) { C.geo = computeGeo(C); drawStatic(C); }

  function start(data) {
    DATA = data;
    YEARS = data.meta.annees;
    COVID = data.meta.annees_covid || [];
    EXCL = data.meta.europe_exclus || [];
    computeScales();
    setYear(data.meta.annee_defaut);
    readHash();
    setYear(state.annee);
    yearInput.min = YEARS[0];
    yearInput.max = YEARS[YEARS.length - 1];
    syncYear();
    fillSelect(selA); fillSelect(selB); syncSelects();
    selVar.value = state.vary;

    charts.forEach(function (C) { buildSvg(C); layout(C); });
    refresh(false);
    renderTable();
    // Label widths are measured: place them again once the web fonts are in.
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () {
      charts.forEach(function (C) { if (!C.anim) placeLabels(C, drawn(C)); });
    });

    yearInput.addEventListener('input', function () { changeYear(parseInt(yearInput.value, 10)); });
    document.getElementById('yr-prev').addEventListener('click', function () { changeYear(state.annee - 1); });
    document.getElementById('yr-next').addEventListener('click', function () { changeYear(state.annee + 1); });
    segInit('ctl-mesure', 'mesure', function () {
      layout(main);   // each measure has its own vertical range
      refresh(true);
    });
    selVar.addEventListener('change', function () {
      state.vary = selVar.value;
      layout(scat);
      refresh(true);
    });
    selA.addEventListener('change', function () {
      state.a = selA.value || null;
      if (state.a && state.a === state.b) state.b = null;
      onSelectionChange();
    });
    selB.addEventListener('change', function () {
      state.b = selB.value || null;
      if (state.b && state.b === state.a) state.a = null;
      onSelectionChange();
    });

    charts.forEach(function (C) {
      var lastW = Math.round(C.svg.getBoundingClientRect().width), raf = null;
      function onResize() {
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = null;
          var w = Math.round(C.svg.getBoundingClientRect().width);
          if (w && w !== lastW) {
            lastW = w;
            var keep = hoverChart === C ? hoverCode : null;
            hideTip(C);
            layout(C); update(C, false); renderLegend(C);
            if (keep) showTip(C, keep);
          }
        });
      }
      if (window.ResizeObserver) new ResizeObserver(onResize).observe(C.card);
      else window.addEventListener('resize', onResize);
    });
  }

  function loadFailed() {
    document.getElementById('chart-sub').textContent = tr('Les données n’ont pas pu être chargées. Rechargez la page ou téléchargez-les ci-dessous.',
      'The data could not be loaded. Reload the page or download it below.');
  }
  // The data normally arrives with donnees/generosite-retraites.js (a plain
  // script, so the page also works opened from disk); fetch the JSON as a fallback.
  if (window.GENEROSITE_DATA) {
    start(window.GENEROSITE_DATA);
  } else {
    fetch('donnees/generosite-retraites.json?v=12') // bump with the script tags when the data changes
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(start)
      .catch(loadFailed);
  }
})();
