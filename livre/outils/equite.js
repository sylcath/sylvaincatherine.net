/* Outil « Comparateur de paramètres du système de retraite entre générations »
   Un seul panneau : durée de carrière × taux de cotisation (cotisations, en années de salaire),
   puis, à la suite, durée de retraite × taux de remplacement brut (pensions, en années de salaire).
   Les deux blocs sont tracés à la même échelle ; curseur de génération, lecture / pause, génération de référence.
   Menu « Équilibrer le système » : législation actuelle (part des pensions non financée, hachurée) ou l’un des
   trois leviers du COR (hausse des cotisations, report de l’âge, baisse des pensions), chacun utilisé seul.
   Toutes les grandeurs portent sur le cas type n° 2 du COR (âges de début, de départ et de fin de retraite).
   Bilingue : la langue est celle de <html lang> (equite.html en français, equite-en.html en anglais).
   Données : donnees/equite-generations.js (construites par outils/equite/build_equite.py, COR juin 2026). */
(function () {
  'use strict';

  var D = window.EQUITE_DATA;
  if (!D) return;
  var NS = 'http://www.w3.org/2000/svg';
  var NNBSP = ' ', NBSP = ' ', MINUS = '−';
  var EN = /^en/i.test(document.documentElement.lang);
  var LOC = EN ? 'en-GB' : 'fr-FR';
  var nf1 = new Intl.NumberFormat(LOC, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var nf0 = new Intl.NumberFormat(LOC, { maximumFractionDigits: 0 });
  var PCT = EN ? '%' : NNBSP + '%';
  function tr(fr, en) { return EN ? en : fr; }
  function num1(v) { return (v < 0 ? MINUS : '') + nf1.format(Math.abs(v)); }
  function pct1(v) { return nf1.format(v * 100) + PCT; }
  function yrs(v) { return num1(v) + NBSP + (Math.abs(v) < 2 ? tr('an', 'years') : tr('ans', 'years')); }   // French: singular below 2
  function ySal(v) { return num1(v) + NBSP + tr('années de salaire', 'years of wages'); }
  function ySalN(v) { return num1(v) + NBSP + (Math.abs(v) < 2 ? tr('année de salaire', 'years of wages') : tr('années de salaire', 'years of wages')); }
  var nf2 = new Intl.NumberFormat(LOC, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function age(a) {                     // "62 ans et 3 mois" / "62 years 3 months"
    var y = Math.floor(a + 1e-6), m = Math.round((a - y) * 12);
    if (m === 12) { y += 1; m = 0; }
    return EN ? y + (m ? ' years ' + m + (m === 1 ? ' month' : ' months') : '')
      : y + NBSP + 'ans' + (m ? ' et ' + m + NBSP + 'mois' : '');
  }

  var rows = D.generations;
  var byGen = {};
  rows.forEach(function (r) { byGen[r.generation] = r; });
  var G0 = rows[0].generation, G1 = rows[rows.length - 1].generation;
  var FIRST_PROJ = D.meta.premiere_generation_projetee;

  // One panel: career years, then retirement years on the same time axis; one rate axis for both blocks.
  var XMAX = 70, YMAX = 0.8;
  var COL = { c: '#257de0', p: '#f47230' };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Scenarios: current law, or one of the COR's three levers used alone to balance the system each year.
  var SCEN = [
    { id: 'loi', name: tr('Législation actuelle (déficit)', 'Current law (deficit)') },
    { id: 'cot', name: tr('Hausse des cotisations', 'Higher contributions') },
    { id: 'age', name: tr('Report de l’âge de départ', 'Later retirement') },
    { id: 'pen', name: tr('Baisse des pensions', 'Lower pensions') }
  ];
  var SCEN_IDS = SCEN.map(function (s) { return s.id; });

  var state = { g: G0, ref: byGen[1950] ? 1950 : G0, scen: 'loi', playing: false };
  var anim = null, timer = null;

  // Profiles (unfunded share, contribution rise, pension cut) are sampled at NU+1 points along their span,
  // so they tween with the blocks when the cohort or the scenario changes.
  var NU = 40;
  function profAt(prof, t) {            // t: years from the start of the span; annual values sit at the middle of each year
    if (!prof.length) return 0;
    var u = Math.max(0, Math.min(prof.length - 1, t - 0.5)), i = Math.floor(u), f = u - i;
    return i + 1 < prof.length ? prof[i] + (prof[i + 1] - prof[i]) * f : prof[i];
  }
  // Values of one cohort under one scenario. ac / ap: areas (years of wages) from the data build.
  function totals(r, sc) {
    var da = sc === 'age' ? r.report_age : 0;
    var ac = r.annees_cotisees + (sc === 'cot' ? r.cotisations_en_plus_hausse : sc === 'age' ? r.cotisations_en_plus_age : 0);
    var ap = r.annees_pension - (sc === 'age' ? r.pensions_en_moins_age : sc === 'pen' ? r.pensions_en_moins_baisse : 0);
    return { da: da, ac: ac, ap: ap, lc: r.duree_carriere + da, lp: r.duree_retraite - da };
  }
  function vals(r, sc) {
    sc = sc || state.scen;
    var t = totals(r, sc);
    var o = { dc: r.duree_carriere, tc: r.taux_cotisation, dr: r.duree_retraite, trr: r.taux_remplacement_brut,
      da: t.da, ac: t.ac, ap: t.ap };
    for (var i = 0; i <= NU; i++) {
      o['u' + i] = sc === 'loi' ? profAt(r.profil_non_finance, i / NU * r.duree_retraite) : 0;
      o['t' + i] = sc === 'cot' ? profAt(r.profil_hausse_cotisations, i / NU * r.duree_carriere) : 0;
      o['b' + i] = sc === 'pen' ? profAt(r.profil_baisse_pensions, i / NU * r.duree_retraite) : 0;
    }
    return o;
  }
  var shown = vals(byGen[G0], 'loi');    // values currently drawn (tweened)

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var slider = $('ctl-gen'), out = $('gen-out'), prev = $('gen-prev'), next = $('gen-next');
  var playBtn = $('ctl-play'), refSel = $('ctl-ref'), scenSel = $('ctl-scen');
  var svg = $('chart');
  var title = $('chart-title'), sub = $('chart-sub'), badge = $('proj-badge');
  var langLink = $('lang-switch');

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function txt(parent, x, y, s, cls, anchor) {
    var t = el('text', { x: x, y: y, 'class': cls || '', 'text-anchor': anchor || 'start' }, parent);
    t.textContent = s;
    return t;
  }
  function option(sel, label, value) {
    var op = document.createElement('option');
    op.textContent = label; op.value = value;
    sel.appendChild(op);
  }

  slider.min = G0; slider.max = G1;
  [[tr('Aucune', 'None'), '']].concat([1940, 1950, 1960, 1970, 1980, 1990, 2000].filter(function (g) { return byGen[g]; })
    .map(function (g) { return [String(g), String(g)]; })).forEach(function (o) { option(refSel, o[0], o[1]); });
  SCEN.forEach(function (s) { option(scenSel, s.name, s.id); });

  // ---------- Main chart geometry ----------
  var geo = null, M = {};

  function layout(extraHead) {
    var W = Math.max(300, Math.round(svg.parentNode.clientWidth - 2 * parseFloat(getComputedStyle(svg.parentNode).paddingLeft || 0)));
    var narrow = W < 640;
    var A = narrow ? 52 : 62, Rm = narrow ? 34 : 40;
    var head = (narrow ? 52 : 40) + (extraHead || 0), foot = 40;
    var g = { W: W, narrow: narrow, A: A, head: head, foot: foot, x0: A, y0: 0 };
    g.k = (W - A - Rm) / XMAX;
    g.ph = narrow ? Math.max(200, Math.min(280, W * 0.7)) : Math.max(260, Math.min(400, W * 0.38));
    g.v = g.ph / YMAX;
    g.y0 = head + g.ph;
    g.H = head + g.ph + foot;
    return g;
  }

  // Legend items: [swatch, name, formula]; swatches: c / p blocks, u hatch, add (added contributions), lost (pensions lost)
  function legendItems() {
    var base = [
      ['c', tr('Cotisations', 'Contributions'), tr('durée de carrière × taux de cotisation', 'career length × contribution rate')],
      ['p', tr('Pensions', 'Pensions'), tr('durée de retraite × taux de remplacement brut', 'time in retirement × gross replacement rate')]
    ];
    var extra = {
      loi: [['u', tr('Non financé', 'Unfunded'), tr('part couverte par le déficit projeté', 'share covered by the projected deficit')]],
      cot: [['add', tr('Hausse des cotisations', 'Higher contributions'), tr('pour équilibrer le système chaque année', 'to balance the system each year')]],
      age: [['add', tr('Travail en plus', 'Extra work'), tr('départ retardé', 'later departure')],
            ['lost', tr('Retraite en moins', 'Shorter retirement'), tr('d’autant', 'by as much')]],
      pen: [['lost', tr('Baisse des pensions', 'Lower pensions'), tr('pour équilibrer le système chaque année', 'to balance the system each year')]]
    };
    return base.concat(extra[state.scen]);
  }
  function swatch(kind, gi) {
    if (kind === 'u') return el('rect', { x: 0.75, y: -9.25, width: 10.5, height: 10.5, fill: 'url(#eq-hatch)', stroke: COL.p, 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }, gi);
    if (kind === 'add') return el('rect', { x: 0, y: -10, width: 12, height: 12, fill: COL.c, 'fill-opacity': 0.5, stroke: COL.c, 'stroke-width': 1.5 }, gi);
    if (kind === 'lost') return el('rect', { x: 0.75, y: -9.25, width: 10.5, height: 10.5, fill: COL.p, 'fill-opacity': 0.04, stroke: COL.p, 'stroke-width': 1.5, 'stroke-dasharray': '3 2' }, gi);
    return el('rect', { x: 0, y: -10, width: 12, height: 12, fill: COL[kind], 'fill-opacity': 0.16, stroke: COL[kind], 'stroke-width': 1.5 }, gi);
  }

  function buildMain(extraHead) {
    geo = layout(extraHead);
    svg.innerHTML = '';
    svg.setAttribute('viewBox', '0 0 ' + geo.W + ' ' + geo.H);
    svg.setAttribute('width', geo.W);
    svg.setAttribute('height', geo.H);
    var x0 = geo.x0, y0 = geo.y0, k = geo.k, v = geo.v, xw = XMAX * k;
    // hatch for the unfunded part of pensions
    var defs = el('defs', {}, svg);
    var pat = el('pattern', { id: 'eq-hatch', patternUnits: 'userSpaceOnUse', width: 6, height: 6, patternTransform: 'rotate(45)' }, defs);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: COL.p, 'stroke-width': 1.6 }, pat);
    // grid + y ticks
    for (var y = 0; y <= YMAX + 1e-9; y += 0.2) {
      var yy = y0 - y * v;
      el('line', { x1: x0, x2: x0 + xw, y1: yy, y2: yy, 'class': y === 0 ? 'axis-line' : 'grid' }, svg);
      txt(svg, x0 - 7, yy + 4, nf0.format(y * 100) + (y === YMAX ? PCT : ''), 'tick-t', 'end');
    }
    // x ticks: years since the start of the career
    for (var x = 0; x <= XMAX; x += 10) {
      var xx = x0 + x * k;
      el('line', { x1: xx, x2: xx, y1: y0, y2: y0 + 5, 'class': 'axis-line' }, svg);
      txt(svg, xx, y0 + 18, nf0.format(x), 'tick-t', 'middle');
    }
    txt(svg, x0 + xw, y0 + 34, tr('Années depuis le début de la carrière', 'Years since the start of the career'), 'axis-title', 'end');
    // y-axis title, rotated along the left edge
    var yt = y0 - geo.ph / 2;
    txt(svg, 12, yt, tr('Taux, en % du salaire brut', 'Rate, % of gross wage'), 'axis-title', 'middle')
      .setAttribute('transform', 'rotate(-90 12 ' + yt + ')');
    // legend: names with their formula on wide screens, names only on phones; wraps when too long
    var lx = 2, ly = 16;
    legendItems().forEach(function (it) {
      var gi = el('g', { transform: 'translate(' + lx + ',' + ly + ')' }, svg);
      swatch(it[0], gi);
      var t = txt(gi, 18, 0, '', 'panel-title');
      var t1 = el('tspan', { fill: COL[it[0] === 'c' || it[0] === 'add' ? 'c' : 'p'] }, t); t1.textContent = it[1];
      if (!geo.narrow) { var t2 = el('tspan', { 'class': 'panel-formula' }, t); t2.textContent = '  ' + it[2]; }
      var wi = 18 + t.getComputedTextLength();
      if (lx > 2 && lx + wi > geo.W) {
        lx = 2; ly += 20;
        gi.setAttribute('transform', 'translate(' + lx + ',' + ly + ')');
      }
      lx += wi + (geo.narrow ? 20 : 28);
    });
    if (ly > 16 && !extraHead) { buildMain(ly - 16); return; }
    // reference outlines, blocks, changes, labels (pension block drawn after the career one, so it starts where the career ends)
    M = {};
    M.refC = el('rect', { 'class': 'ref-rect' }, svg);
    M.refP = el('rect', { 'class': 'ref-rect' }, svg);
    M.refLab = txt(svg, 0, 0, '', 'ref-lab', 'start');
    M.cRect = el('rect', { fill: COL.c, 'fill-opacity': 0.16, stroke: COL.c, 'stroke-width': 2 }, svg);
    M.cTax = el('path', { fill: COL.c, 'fill-opacity': 0.5, stroke: COL.c, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, svg);
    M.cAge = el('rect', { fill: COL.c, 'fill-opacity': 0.5, stroke: COL.c, 'stroke-width': 1.5 }, svg);
    M.pLost = el('path', { fill: COL.p, 'fill-opacity': 0.04, stroke: COL.p, 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'stroke-linejoin': 'round' }, svg);
    M.pPath = el('path', { fill: COL.p, 'fill-opacity': 0.16, stroke: COL.p, 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    M.gap = el('path', { fill: 'url(#eq-hatch)', stroke: 'none' }, svg);
    M.gapEdge = el('path', { fill: 'none', stroke: COL.p, 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }, svg);
    ['c', 'p'].forEach(function (key) {
      var m = M[key] = {};
      m.dim = txt(svg, 0, 0, '', 'dim-lab', 'middle');
      m.dim.setAttribute('fill', COL[key]);
      m.dim2 = txt(svg, 0, 0, '', 'dim-lab', 'middle');   // second line when the label is wider than its block
      m.dim2.setAttribute('fill', COL[key]);
      m.aBig = txt(svg, 0, 0, '', 'area-big', 'middle');
      m.aSub = txt(svg, 0, 0, tr('années de salaire', 'years of wages'), 'area-sub', 'middle');
    });
    drawMain(shown);
  }

  function show(e, on) { e.style.display = on ? '' : 'none'; }
  function pts(list) { return list.map(function (p, j) { return (j ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(''); }
  function sampleAt(s, key, f) {          // value of sampled profile `key` at fraction f of its span
    var u = Math.max(0, Math.min(NU, f * NU)), i = Math.floor(u), w = u - i;
    return i < NU ? s[key + i] + (s[key + (i + 1)] - s[key + i]) * w : s[key + NU];
  }

  // Inside each block: area, "years of wages", then "length × rate" (on two lines if wider than the block).
  // Blocks too small for that keep "length × rate" above them and a short area figure inside.
  function labels(m, bx, w, h, hTop, len, area) {
    var rate = len > 0 ? area / len : 0, y0 = geo.y0, cx = bx + w / 2;
    [m.dim, m.dim2, m.aBig, m.aSub].forEach(function (e) { e.setAttribute('x', cx); });
    var big = h >= 44 && w >= 56, withSub = big && w >= 100;
    m.dim.textContent = yrs(len) + ' × ' + pct1(rate);
    var two = m.dim.getComputedTextLength() > w - 12;
    if (two) { m.dim.textContent = yrs(len); m.dim2.textContent = '× ' + pct1(rate); }
    var stack = 22 + (withSub ? 16 : 0) + 19 + (two ? 15 : 0);
    var inside = big && stack <= h - 10;
    m.aBig.textContent = big ? num1(area) : num1(area) + NBSP + tr('a.', 'y.');
    m.aBig.setAttribute('class', big ? 'area-big' : 'area-big small');
    show(m.aSub, withSub && inside);
    show(m.dim2, two);
    m.dim.setAttribute('class', inside ? 'dim-lab in-block' : 'dim-lab');
    m.dim2.setAttribute('class', inside ? 'dim-lab in-block' : 'dim-lab');
    if (inside) {
      var yb = y0 - h / 2 - stack / 2 + 20;               // baseline of the area figure
      m.aBig.setAttribute('y', yb);
      var yd = yb + (withSub ? 16 : 0) + 19;
      if (withSub) m.aSub.setAttribute('y', yb + 16);
      m.dim.setAttribute('y', yd); m.dim2.setAttribute('y', yd + 15);
    } else {
      m.aBig.setAttribute('y', y0 - h / 2 + (big ? 8 : 6));
      if (two) { m.dim.setAttribute('y', y0 - hTop - 22); m.dim2.setAttribute('y', y0 - hTop - 7); }
      else m.dim.setAttribute('y', y0 - hTop - 7);
    }
  }

  function drawMain(s) {
    var x0 = geo.x0, y0 = geo.y0, k = geo.k, v = geo.v;
    var X = function (yrsFromStart) { return x0 + yrsFromStart * k; };
    var Y = function (rate) { return y0 - rate * v; };
    var i, f, any;

    // --- contributions: base block, rate rise on top (higher contributions), extra years (later retirement)
    var hc = s.tc * v;
    M.cRect.setAttribute('x', X(0)); M.cRect.setAttribute('y', Y(s.tc));
    M.cRect.setAttribute('width', Math.max(0, s.dc * k)); M.cRect.setAttribute('height', Math.max(0, hc));
    var up = [], maxT = 0;
    for (i = 0; i <= NU; i++) { up.push([X(i / NU * s.dc), Y(s.tc * (1 + s['t' + i]))]); maxT = Math.max(maxT, s['t' + i]); }
    if (maxT > 1e-4) {
      M.cTax.setAttribute('d', pts(up) + 'L' + X(s.dc).toFixed(1) + ',' + Y(s.tc).toFixed(1) + 'L' + X(0).toFixed(1) + ',' + Y(s.tc).toFixed(1) + 'Z');
      show(M.cTax, true);
    } else show(M.cTax, false);
    if (s.da > 1e-3) {
      M.cAge.setAttribute('x', X(s.dc)); M.cAge.setAttribute('y', Y(s.tc));
      M.cAge.setAttribute('width', s.da * k); M.cAge.setAttribute('height', hc);
      show(M.cAge, true);
    } else show(M.cAge, false);
    var lc = s.dc + s.da;
    labels(M.c, X(0), lc * k, hc, s.tc * (1 + maxT) * v, lc, s.ac);

    // --- pensions: block from the (possibly later) departure, top lowered by the pension cut
    var ps = s.dc + s.da, pe = s.dc + s.dr, fa = s.dr > 0 ? s.da / s.dr : 0;
    var top = [[X(ps), Y(s.trr * (1 - sampleAt(s, 'b', fa)))]];
    var lostTop = [];
    any = false;
    for (i = 0; i <= NU; i++) {
      f = i / NU;
      if (f <= fa) continue;
      top.push([X(s.dc + f * s.dr), Y(s.trr * (1 - s['b' + i]))]);
      if (s['b' + i] > 1e-4) any = true;
    }
    M.pPath.setAttribute('d', pts([[X(ps), y0]].concat(top, [[X(pe), y0]])) + 'Z');
    // pensions lost: the years given up at the start (later retirement) and the strip cut off the top (lower pensions)
    var dLost = '';
    if (s.da > 1e-3) dLost += pts([[X(s.dc), y0], [X(s.dc), Y(s.trr)], [X(ps), Y(s.trr)], [X(ps), y0]]) + 'Z';
    if (any) dLost += pts(top.concat([[X(pe), Y(s.trr)], [X(ps), Y(s.trr)]])) + 'Z';
    M.pLost.setAttribute('d', dLost); show(M.pLost, !!dLost);
    var hp = s.trr * v;
    labels(M.p, X(ps), (pe - ps) * k, hp * (1 - sampleAt(s, 'b', 0.5)), hp, s.dr - s.da, s.ap);

    // --- unfunded part (current law): hatched band along the top of the pension block
    var edge = [], anyU = false;
    for (i = 0; i <= NU; i++) {
      edge.push([X(s.dc + i / NU * s.dr), Y(s.trr) + s['u' + i] * hp]);
      if (s['u' + i] > 1e-4) anyU = true;
    }
    if (anyU) {
      var back = edge.slice().reverse().map(function (p) { return [p[0], Y(s.trr)]; });
      M.gap.setAttribute('d', pts(edge) + pts(back).replace(/^M/, 'L') + 'Z');
      M.gapEdge.setAttribute('d', pts(edge));
    }
    show(M.gap, anyU); show(M.gapEdge, anyU);

    // --- reference generation (same scenario): outlines of its two areas, at their average rates
    var r0 = state.ref && state.ref !== state.g ? byGen[state.ref] : null;
    if (r0) {
      var t0 = totals(r0, state.scen);
      M.refC.setAttribute('x', X(0)); M.refC.setAttribute('width', t0.lc * k);
      M.refC.setAttribute('y', Y(t0.ac / t0.lc)); M.refC.setAttribute('height', t0.ac / t0.lc * v);
      M.refP.setAttribute('x', X(t0.lc)); M.refP.setAttribute('width', t0.lp * k);
      M.refP.setAttribute('y', Y(t0.ap / t0.lp)); M.refP.setAttribute('height', t0.ap / t0.lp * v);
      M.refLab.textContent = String(state.ref);
      M.refLab.setAttribute('x', X(Math.max(pe, t0.lc + t0.lp)) + 5);
      M.refLab.setAttribute('y', Y(t0.ap / t0.lp) + 11);
    }
    show(M.refC, !!r0); show(M.refP, !!r0); show(M.refLab, !!r0);
  }

  // ---------- State ----------
  function scenNote(r) {
    var t = totals(r, state.scen);
    switch (state.scen) {
      case 'loi': return r.annees_non_financees >= 0.05
        ? tr('Hachures : pensions que les ressources projetées ne couvrent pas, ', 'Hatched: pensions not covered by projected resources, ') + ySalN(r.annees_non_financees) + '.'
        : tr('Pensions couvertes par les ressources du système.', 'Pensions covered by the system’s resources.');
      case 'cot': return r.cotisations_en_plus_hausse >= 0.005
        ? tr('Cotisations relevées pour équilibrer le système : ', 'Contributions raised to balance the system: ') + '+' + ySalN(r.cotisations_en_plus_hausse) + '.'
        : tr('Carrière achevée avant la hausse des cotisations.', 'Career over before contributions rise.');
      case 'age': return t.da >= 0.005
        ? tr('Départ retardé de ', 'Departure delayed by ') + yrs(t.da) + ' : +' + ySalN(r.cotisations_en_plus_age) + tr(' de cotisations, ', ' of contributions, ') + MINUS + ySalN(r.pensions_en_moins_age) + tr(' de pensions.', ' of pensions.')
        : tr('Départ avant le report de l’âge.', 'Retired before the age is raised.');
      case 'pen': return r.pensions_en_moins_baisse >= 0.005
        ? tr('Pensions réduites pour équilibrer le système : ', 'Pensions cut to balance the system: ') + MINUS + ySalN(r.pensions_en_moins_baisse) + '.'
        : tr('Retraite achevée avant la baisse des pensions.', 'Retirement over before pensions are cut.');
    }
    return '';
  }
  function setTitles() {
    var r = byGen[state.g], t = totals(r, state.scen);
    title.textContent = tr('Génération ', 'Generation ') + state.g +
      tr('\u00a0: Salarié non-cadre du privé (cas type du COR)', ': Non-managerial private-sector employee (COR case type)');
    sub.textContent = tr('Surfaces en années de salaire. Au travail de ',
      'Areas in years of wages. Working from age ') +
      age(r.age_debut) + tr(' à ', ' to ') + age(r.age_depart + t.da) +
      tr(', à la retraite jusqu’à ', ', retired until ') + age(r.age_fin) + '. ' + scenNote(r) +
      (state.ref && state.ref !== state.g ? ' ' + tr('Pointillés : génération ', 'Dashed: generation ') + state.ref + '.' : '');
    badge.hidden = !r.projection;
    var scName = SCEN[SCEN_IDS.indexOf(state.scen)].name;
    svg.setAttribute('aria-label', tr('Génération ', 'Generation ') + state.g + ', ' + scName + '. ' +
      tr('Cotisations : ', 'Contributions: ') + yrs(t.lc) + ', ' + ySal(t.ac) + '. ' +
      tr('Pensions : ', 'Pensions: ') + yrs(t.lp) + ', ' + ySal(t.ap) + '. ' + scenNote(r));
  }

  function tweenTo(target, ms) {
    if (anim) cancelAnimationFrame(anim.id);
    if (reduceMotion || ms <= 0) { shown = target; drawMain(shown); return; }
    var from = shown, t0 = null;
    anim = {};
    function step(ts) {
      if (t0 === null) t0 = ts;
      var u = Math.min(1, (ts - t0) / ms);
      var e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      shown = {};
      for (var k in target) shown[k] = from[k] + (target[k] - from[k]) * e;
      drawMain(shown);
      if (u < 1) anim.id = requestAnimationFrame(step); else anim = null;
    }
    anim.id = requestAnimationFrame(step);
  }

  function setGen(g, user) {
    state.g = g;
    slider.value = g; out.textContent = g;
    prev.disabled = g <= G0; next.disabled = g >= G1;
    tweenTo(vals(byGen[g]), state.playing ? STEP_MS * 0.85 : 420);
    setTitles();
    if (user || !state.playing) writeHash();
  }

  // ---------- Play / pause ----------
  var STEP_MS = 520;
  function setPlayUi() {
    playBtn.setAttribute('aria-pressed', String(state.playing));
    playBtn.querySelector('.lbl-play').textContent = state.playing ? tr('Pause', 'Pause') : tr('Lecture', 'Play');
    playBtn.querySelector('.ico-play').style.display = state.playing ? 'none' : '';
    playBtn.querySelector('.ico-pause').style.display = state.playing ? '' : 'none';
  }
  function play() {
    if (state.playing) return;
    if (state.g >= G1) setGen(G0);
    state.playing = true; setPlayUi();
    timer = setInterval(function () {
      if (state.g >= G1) { pause(); return; }
      setGen(state.g + 1);
    }, STEP_MS);
  }
  function pause() {
    if (!state.playing) return;
    state.playing = false; clearInterval(timer); timer = null; setPlayUi(); writeHash();
  }
  playBtn.addEventListener('click', function () { if (state.playing) pause(); else play(); });

  // ---------- Controls ----------
  slider.addEventListener('input', function () { pause(); setGen(+slider.value, true); });
  prev.addEventListener('click', function () { pause(); setGen(Math.max(G0, state.g - 1), true); });
  next.addEventListener('click', function () { pause(); setGen(Math.min(G1, state.g + 1), true); });
  refSel.addEventListener('change', function () {
    state.ref = refSel.value ? +refSel.value : null;
    drawMain(shown); setTitles(); writeHash();
  });
  scenSel.addEventListener('change', function () {
    state.scen = scenSel.value;
    buildMain();                             // the legend depends on the scenario
    tweenTo(vals(byGen[state.g]), 600);
    setTitles(); table(); writeHash();
  });

  // ---------- Hash (shareable view; the language switch keeps it) ----------
  function readHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    var g = +p.get('g'); if (byGen[g]) state.g = g;
    if (p.has('ref')) { var r = +p.get('ref'); state.ref = byGen[r] ? r : null; }
    if (SCEN_IDS.indexOf(p.get('s')) >= 0) state.scen = p.get('s');
  }
  function writeHash() {
    var p = new URLSearchParams();
    p.set('g', state.g); p.set('ref', state.ref || '');
    if (state.scen !== 'loi') p.set('s', state.scen);
    history.replaceState(null, '', '#' + p.toString());
    if (langLink) langLink.href = langLink.getAttribute('data-base') + '#' + p.toString();
  }

  // ---------- Data table (follows the scenario) ----------
  function table() {
    var sc = state.scen;
    var head = [tr('Génération', 'Generation'), tr('Âge de début de carrière', 'Age at career start'), tr('Âge de départ', 'Age at retirement'),
      tr('Durée de carrière (ans)', 'Career length (years)'), tr('Taux de cotisation moyen', 'Average contribution rate'),
      tr('Cotisations (années de salaire)', 'Contributions (years of wages)'), tr('Durée de retraite (ans)', 'Time in retirement (years)')];
    if (sc === 'loi') head.push(tr('Taux de remplacement net (COR)', 'Net replacement rate (COR)'));
    head.push(sc === 'pen' ? tr('Taux de remplacement brut moyen', 'Average gross replacement rate') : tr('Taux de remplacement brut', 'Gross replacement rate'),
      tr('Pensions (années de salaire)', 'Pensions (years of wages)'));
    if (sc === 'loi') head.push(tr('Dont non financées (années de salaire)', 'Of which unfunded (years of wages)'), tr('Part non financée', 'Unfunded share'));
    if (sc === 'cot') head.push(tr('Dont hausse des cotisations (années de salaire)', 'Of which higher contributions (years of wages)'));
    if (sc === 'age') head.push(tr('Report de l’âge (ans)', 'Later retirement (years)'));
    if (sc === 'pen') head.push(tr('Baisse des pensions (années de salaire)', 'Pension cut (years of wages)'));
    var h = '<table class="data-t"><caption class="t-cap">' + SCEN[SCEN_IDS.indexOf(sc)].name + '</caption><thead><tr>' +
      head.map(function (s) { return '<th>' + s + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      var t = totals(r, sc), c = [];
      c.push(r.generation + (r.projection ? '<sup>p</sup>' : ''), nf2.format(r.age_debut), nf2.format(r.age_depart + t.da),
        num1(t.lc), pct1(t.ac / t.lc), num1(t.ac), num1(t.lp));
      if (sc === 'loi') c.push(pct1(r.taux_remplacement_net));
      c.push(pct1(t.ap / t.lp), num1(t.ap));
      if (sc === 'loi') c.push(num1(r.annees_non_financees), pct1(r.part_non_financee));
      if (sc === 'cot') c.push(num1(r.cotisations_en_plus_hausse));
      if (sc === 'age') c.push(num1(r.report_age));
      if (sc === 'pen') c.push(num1(r.pensions_en_moins_baisse));
      h += '<tr' + (r.projection ? ' class="proj"' : '') + '><td>' + c.join('</td><td>') + '</td></tr>';
    });
    h += '</tbody></table><p class="t-note"><sup>p</sup> ' + tr('Générations nées en ' + FIRST_PROJ + ' et après : projections du COR.', 'Generations born in ' + FIRST_PROJ + ' or later: COR projections.') + '</p>';
    $('data-table').innerHTML = h;
  }

  // ---------- Init ----------
  readHash();
  refSel.value = state.ref ? String(state.ref) : '';
  scenSel.value = state.scen;
  shown = vals(byGen[state.g]);
  buildMain(); table(); setPlayUi();
  setGen(state.g, false);
  var rw = null, lastW = geo.W;
  window.addEventListener('resize', function () {
    clearTimeout(rw);
    rw = setTimeout(function () {
      var w = layout().W;
      if (w !== lastW) { lastW = w; buildMain(); }
    }, 120);
  });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });
  // the demo video beside the introduction (French page) plays on its own, except for readers who ask for reduced motion
  var demo = document.querySelector('.pj-video video');
  if (demo && reduceMotion) { demo.removeAttribute('autoplay'); demo.pause(); }
})();
