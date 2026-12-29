/* Outil « Rétrospective des hypothèses du COR »
   Un graphique : la série observée de l'indicateur choisi et, pour chaque rapport du COR (2001-2026),
   la projection centrale à partir de l'année du rapport ; la fourchette des scénarios du rapport sélectionné.
   Menus : l'indicateur et, pour le PIB et la productivité, la mesure (taux ou niveau).
   Rapport sélectionné : clic sur une courbe ou sur la légende (#ind=…&mesure=…&r=…).
   Données : donnees/projections-cor.js (construites par outils/projections/build_projections.py). */
(function () {
  'use strict';

  var D = window.PROJECTIONS_DATA;
  if (!D) return;
  var NS = 'http://www.w3.org/2000/svg';
  var NNBSP = ' ', NBSP = ' ', MINUS = '−';
  var X0 = 1990, X1 = 2050;   // the chart stops in 2050; the downloads keep each report's full horizon

  // Fixed y scales (values outside are clipped; observed points outside are flagged at the edge).
  // lvl: index, base 100 in 2000, chained from the growth rates (reference line at 100).
  var CFG = {
    pib: { y: [-3, 5], step: 1, unit: '%' },
    pib_niveau: { y: [75, 275], step: 25, unit: '', lvl: true },
    productivite: { y: [-2, 3], step: 1, unit: '%' },
    productivite_niveau: { y: [75, 250], step: 25, unit: '', lvl: true },
    chomage: { y: [0, 12], step: 2, unit: '%' },
    fecondite: { y: [1, 2.2], step: 0.2, unit: '' },
    solde_migratoire: { y: [0, 300], step: 50, unit: 'k' }
  };

  var IND = {}, IND_IDS = [];
  D.indicateurs.forEach(function (d) { IND[d.id] = d; IND_IDS.push(d.id); });
  // First menu: the indicator; second menu (PIB, productivité only): rate or level.
  var MENU = [
    { id: 'pib', nom: 'Produit intérieur brut (PIB)', niveau: 'pib_niveau' },
    { id: 'productivite', nom: 'Productivité du travail', niveau: 'productivite_niveau' },
    { id: 'chomage' }, { id: 'fecondite', nom: 'Fécondité' }, { id: 'solde_migratoire' }
  ].filter(function (m) { return IND[m.id]; });
  var MEN = {};
  MENU.forEach(function (m) { MEN[m.id] = m; });
  var REP = {}, REP_IDS = [];
  D.rapports.forEach(function (r, i) { REP[r.id] = r; r.i = i; REP_IDS.push(r.id); });

  // Ordinal ramp by report date: orange (oldest) to blue (newest), blended in OKLab, darker toward recent reports.
  var RAMP = ['#e8691f', '#d66c3f', '#c36d53', '#b16e62', '#9f6d70', '#8c6c7c', '#796987', '#656691', '#50629a', '#385da3', '#1757ac'];
  function hex2rgb(h) { return [1, 3, 5].map(function (k) { return parseInt(h.substr(k, 2), 16); }); }
  function mix(a, b, t) {
    var A = hex2rgb(a), B = hex2rgb(b);
    return 'rgb(' + A.map(function (v, k) { return Math.round(v + (B[k] - v) * t); }).join(',') + ')';
  }
  function colorOf(id) {
    var t = REP[id].i / Math.max(1, REP_IDS.length - 1) * (RAMP.length - 1);
    var k = Math.min(RAMP.length - 2, Math.floor(t));
    return mix(RAMP[k], RAMP[k + 1], t - k);
  }

  // ---------- series: one report, or consecutive reports with identical hypotheses (membres) ----------
  function serOf(ind, id) {
    if (!id) return null;
    for (var i = 0; i < ind.rapports.length; i++) if (ind.rapports[i].membres.indexOf(id) >= 0) return ind.rapports[i];
    return null;
  }
  function years(s) { return [REP[s.membres[0]].annee, REP[s.membres[s.membres.length - 1]].annee]; }
  // Span of a group: years (« 2012-2021 »), or months when a boundary year also holds another series' report
  // (« mars 2006 – janv. 2007 », then « nov. 2007 – avr. 2010 »).
  function span(s) {
    var y = years(s), ind = IND[state.ind];
    var clash = y[0] === y[1] || ind.rapports.some(function (o) {
      return o !== s && o.membres.some(function (id) { return REP[id].annee === y[0] || REP[id].annee === y[1]; });
    });
    return clash ? REP[s.membres[0]].nom + NBSP + '– ' + REP[s.membres[s.membres.length - 1]].nom : y[0] + '-' + y[1];
  }
  function labelOf(s) {          // « Rapport de juin 2014 » / « Rapports de 2012-2021 »
    return s.membres.length === 1 ? 'Rapport de ' + REP[s.rapport].nom : 'Rapports de ' + span(s);
  }
  function chipOf(s) { return s.membres.length === 1 ? REP[s.rapport].nom : span(s); }
  function membersOf(s) { return s.membres.map(function (id) { return REP[id].nom; }).join(', '); }
  function ofPhrase(s) { return (s.membres.length === 1 ? 'du r' : 'des r') + labelOf(s).slice(1); }

  // ---------- number formats ----------
  function fmt(ind, v, signed) {
    var dec = ind.id === 'fecondite' ? 2 : ind.id === 'solde_migratoire' ? 0 : 1;
    var x = ind.id === 'solde_migratoire' ? Math.round(v) * 1000 : v;
    var s = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Math.abs(x))
      .replace(/\u202f|\u00a0/g, NNBSP);
    var sign = x < 0 ? MINUS : (signed && x > 0 ? '+' : '');
    if (ind.id === 'solde_migratoire') return sign + s + NBSP + 'personnes';
    return sign + s + (CFG[ind.id].unit === '%' ? NNBSP + '%' : '');
  }
  function pct(v) {   // relative gap, in %, signed
    var s = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(Math.abs(v));
    return (v < 0 ? MINUS : v > 0 ? '+' : '') + s + NNBSP + '%';
  }
  function tickFmt(ind, v) {
    var dec = ind.id === 'fecondite' ? 1 : 0;
    var s = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(Math.abs(v));
    return (v < 0 ? MINUS : '') + s;
  }

  // ---------- state ----------
  var state = { base: 'pib', mes: 'niveau', ind: 'pib_niveau', sel: REP_IDS[REP_IDS.length - 1], hover: null };
  function resolve() {
    var m = MEN[state.base];
    state.ind = state.mes === 'niveau' && m.niveau ? m.niveau : state.base;
  }
  (function readHash() {
    var h = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      var p = kv.split('='); if (p[0]) h[p[0]] = decodeURIComponent(p[1] || '');
    });
    var ind = h.ind || '';
    if (/_niveau$/.test(ind)) { ind = ind.replace(/_niveau$/, ''); state.mes = 'niveau'; }
    if (MEN[ind]) state.base = ind;
    if (h.mesure === 'niveau' || h.mesure === 'taux') state.mes = h.mesure;
    if (h.r === 'aucun') state.sel = null; else if (REP[h.r]) state.sel = h.r;
    resolve();
  })();
  function writeHash() {
    var h = '#ind=' + state.base + (MEN[state.base].niveau ? '&mesure=' + state.mes : '') + '&r=' + (state.sel || 'aucun');
    if (history.replaceState) history.replaceState(null, '', h); else location.hash = h;
  }

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var sel = $('ctl-ind'), selMes = $('ctl-mes'), mesBox = $('ctl-mes-box'), svg = $('chart'), card = $('chart-card');
  var bandSw = $('leg-band');
  var title = $('chart-title'), sub = $('chart-sub'), legend = $('rep-legend'), note = $('chart-note'), provItem = $('leg-prov');
  var tip = document.createElement('div');
  tip.className = 'tip'; tip.setAttribute('role', 'status');
  card.appendChild(tip);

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

  MENU.forEach(function (m) {
    var op = document.createElement('option');
    op.value = m.id; op.textContent = m.nom || IND[m.id].nom;
    sel.appendChild(op);
  });

  // ---------- series geometry ----------
  function valAt(s, key, y) {
    var i = y - s.debut;
    return i >= 0 && i < s.c.length ? s[key][i] : null;
  }
  function lastYear(s) { return s.debut + s.c.length - 1; }
  // Points of one series: annual values at the year, period averages as flat steps across the year.
  function segments(s, key) {
    var segs = [], cur = null, y0 = s.debut, y1 = lastYear(s);
    for (var i = 0; i < s.c.length; i++) {
      var v = s[key][i], y = s.debut + i;
      if (v === null) { cur = null; continue; }
      if (!cur) { cur = []; segs.push(cur); }
      if (s.m[i] === 's') { cur.push([Math.max(y0, y - 0.5), v]); cur.push([Math.min(y1, y + 0.5), v]); }
      else cur.push([y, v]);
    }
    return segs;
  }

  var G = {};   // geometry of the current draw
  function sx(x) { return G.l + (x - X0) / (X1 - X0) * G.w; }
  function sy(v) { return G.t + (G.y1 - v) / (G.y1 - G.y0) * G.h; }
  function line(pts) { return pts.map(function (p, i) { return (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1); }).join(''); }

  function draw() {
    var ind = IND[state.ind], cfg = CFG[state.ind];
    var W = Math.max(320, svg.clientWidth || card.clientWidth - 32);
    var narrow = W < 560;
    var H = Math.round(Math.max(300, Math.min(520, W * 0.56)));
    G = { l: narrow ? 40 : 50, r: narrow ? 10 : 18, t: 14, b: 30, y0: cfg.y[0], y1: cfg.y[1] };
    G.w = W - G.l - G.r; G.h = H - G.t - G.b;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.setAttribute('height', H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('aria-label', ind.nom + ' : série observée et projections centrales des rapports du COR, ' + X0 + '-' + X1);

    var defs = el('defs', {}, svg);
    var cp = el('clipPath', { id: 'plot-clip' }, defs);
    el('rect', { x: G.l, y: G.t, width: G.w, height: G.h }, cp);

    // grid and axes
    var gAx = el('g', { 'class': 'pj-axes' }, svg);
    var n = Math.round((cfg.y[1] - cfg.y[0]) / cfg.step);
    for (var k = 0; k <= n; k++) {
      var v = cfg.y[0] + k * cfg.step, yy = sy(v);
      var ref = cfg.lvl ? Math.abs(v - 100) < 1e-9 : Math.abs(v) < 1e-9 && cfg.y[0] < 0;
      el('line', { x1: G.l, x2: G.l + G.w, y1: yy, y2: yy, 'class': ref ? 'zero' : 'grid' }, gAx);
      txt(gAx, G.l - 8, yy + 4, tickFmt(ind, v), 'tick-t', 'end');
    }
    for (var x = X0; x <= X1; x += 10) {
      if (narrow && (x - X0) % 20) continue;
      txt(gAx, sx(x), G.t + G.h + 20, String(x), 'tick-t', x === X1 ? 'end' : 'middle');
      el('line', { x1: sx(x), x2: sx(x), y1: G.t + G.h, y2: G.t + G.h + 4, 'class': 'axis-line' }, gAx);
    }
    el('line', { x1: G.l, x2: G.l + G.w, y1: G.t + G.h, y2: G.t + G.h, 'class': 'axis-line' }, gAx);

    var plot = el('g', { 'clip-path': 'url(#plot-clip)' }, svg);
    var reps = ind.rapports;
    var fs = serOf(ind, state.hover || state.sel);   // focused series: hovered, else the one holding the selected report

    // band of the focused series
    if (fs) {
      var lo = segments(fs, 'lo'), hi = segments(fs, 'hi');
      lo.forEach(function (seg, j) {          // lo and hi are null in the same years, so their segments pair up
        var up = hi[j];
        if (!up) return;
        var back = seg.slice().reverse().map(function (p) { return 'L' + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1); }).join('');
        el('path', { d: line(up) + back + 'Z', 'class': 'pj-band', fill: colorOf(fs.rapport) }, plot);
      });
    }

    // central paths: unfocused first, then the focused one on top
    reps.forEach(function (s) {
      if (s === fs) return;
      segments(s, 'c').forEach(function (seg) {
        el('path', { d: line(seg), 'class': 'pj-line' + (fs ? ' dim' : ''), stroke: colorOf(s.rapport) }, plot);
      });
    });

    // observed series (provisional years dashed)
    var hist = ind.historique.filter(function (p) { return p[0] >= X0 - 1; });
    var defin = hist.filter(function (p) { return !p[2]; });
    var lastDef = defin[defin.length - 1];
    var prov = hist.filter(function (p) { return p[2]; });
    el('path', { d: line(defin.map(function (p) { return [p[0], p[1]]; })), 'class': 'pj-hist' }, plot);
    if (prov.length) el('path', { d: line([[lastDef[0], lastDef[1]]].concat(prov.map(function (p) { return [p[0], p[1]]; }))), 'class': 'pj-hist prov' }, plot);

    if (fs) {
      segments(fs, 'c').forEach(function (seg) {
        el('path', { d: line(seg), 'class': 'pj-line focus', stroke: colorOf(fs.rapport) }, plot);
      });
      var i0 = fs.c.findIndex(function (v) { return v !== null; });
      if (i0 >= 0) {
        var y0 = fs.debut + i0, v0 = fs.c[i0];
        var cx = sx(y0), cy = sy(Math.max(G.y0, Math.min(G.y1, v0)));
        el('circle', { cx: cx, cy: cy, r: 4.5, 'class': 'pj-dot', fill: colorOf(fs.rapport) }, svg);
        var lab = labelOf(fs);
        var above = cy - G.t > 26;
        txt(svg, Math.min(cx, G.l + G.w - 4), above ? cy - 10 : cy + 20, lab, 'pj-lab', cx > G.l + G.w - 120 ? 'end' : 'middle');
      }
    }

    // observed values outside the scale
    var out = [];
    hist.forEach(function (p) {
      if (p[1] < G.y0 || p[1] > G.y1) {
        var top = p[1] > G.y1, px = sx(p[0]), py = top ? G.t + 2 : G.t + G.h - 2;
        el('path', { d: top ? 'M' + (px - 5) + ' ' + (py + 7) + 'L' + px + ' ' + py + 'L' + (px + 5) + ' ' + (py + 7) + 'Z'
          : 'M' + (px - 5) + ' ' + (py - 7) + 'L' + px + ' ' + py + 'L' + (px + 5) + ' ' + (py - 7) + 'Z', 'class': 'pj-out' }, svg);
        out.push(p[0] + NBSP + ':' + NBSP + fmt(ind, p[1]));
      }
    });
    provItem.hidden = !prov.length;
    var swc = fs ? colorOf(fs.rapport) : RAMP[RAMP.length - 1];
    bandSw.setAttribute('fill', swc);
    note.textContent = out.length ? 'Valeurs observées hors de l’échelle (triangles)' + NBSP + ': ' + out.join(', ') + '.' : '';
    note.hidden = !out.length;

    // hover layer
    G.cross = el('line', { y1: G.t, y2: G.t + G.h, 'class': 'pj-cross', visibility: 'hidden' }, svg);
    G.hit = el('rect', { x: G.l, y: G.t, width: G.w, height: G.h, fill: 'transparent', 'class': 'pj-hit' }, svg);
    G.hit.addEventListener('pointermove', onMove);
    G.hit.addEventListener('pointerleave', onLeave);
    G.hit.addEventListener('click', onClick);

    title.textContent = ind.nom;
    sub.textContent = ind.unite.charAt(0).toUpperCase() + ind.unite.slice(1) + '. Série observée (en noir) et projection centrale de chaque rapport du COR, à partir de l’année du rapport'
      + (cfg.lvl ? ', obtenue en chaînant les taux de croissance projetés à partir du niveau observé l’année précédant le rapport.' : '.')
      + (fs ? ' Zone colorée' + NBSP + ': fourchette des scénarios ' + ofPhrase(fs) + '.' : '');
  }

  // ---------- legend (reports) ----------
  function buildLegend() {
    legend.innerHTML = '';
    var ind = IND[state.ind];
    var selS = serOf(ind, state.sel);
    REP_IDS.forEach(function (id) {
      var s = serOf(ind, id);
      if (s && s.rapport !== id) return;            // later member of a group: one chip per group
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'rep-chip'; b.dataset.id = id;
      b.setAttribute('aria-pressed', s && s === selS ? 'true' : 'false');
      if (!s) { b.disabled = true; b.title = 'Pas de projection de cet indicateur dans ce rapport'; }
      else if (s.membres.length > 1) b.title = 'Hypothèses identiques dans les rapports de ' + membersOf(s);
      var sw = document.createElement('span');
      sw.className = 'rep-sw'; sw.style.background = colorOf(id);
      b.appendChild(sw);
      b.appendChild(document.createTextNode(s ? chipOf(s) : REP[id].nom));
      b.addEventListener('click', function () { select(serOf(ind, state.sel) === s ? null : id); });
      b.addEventListener('mouseenter', function () { if (s) { state.hover = id; draw(); } });
      b.addEventListener('mouseleave', function () { state.hover = null; draw(); });
      legend.appendChild(b);
    });
  }

  function select(id) {
    state.sel = id; state.hover = null;
    writeHash();
    var s = serOf(IND[state.ind], id);
    Array.prototype.forEach.call(legend.children, function (b) { b.setAttribute('aria-pressed', s && b.dataset.id === s.rapport ? 'true' : 'false'); });
    draw();
    renderTable();
  }

  // ---------- tooltip ----------
  function nearest(year, my) {
    var ind = IND[state.ind], best = null, bd = 14, selS = serOf(ind, state.sel);
    ind.rapports.forEach(function (s) {
      var v = valAt(s, 'c', year);
      if (v === null) return;
      var d = Math.abs(sy(Math.max(G.y0, Math.min(G.y1, v))) - my);
      if (d < bd || (d === bd && s === selS)) { bd = d; best = s; }
    });
    return best;
  }
  function pointer(ev) {
    var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
    var k = vb.width / r.width;
    return { x: (ev.clientX - r.left) * k, y: (ev.clientY - r.top) * k, k: k, r: r };
  }
  function onMove(ev) {
    var ind = IND[state.ind], p = pointer(ev);
    var year = Math.round(X0 + (p.x - G.l) / G.w * (X1 - X0));
    year = Math.max(X0, Math.min(X1, year));
    G.cross.setAttribute('x1', sx(year)); G.cross.setAttribute('x2', sx(year));
    G.cross.setAttribute('visibility', 'visible');
    var near = nearest(year, p.y);
    var hov = near ? near.rapport : null;
    if (hov !== state.hover) { state.hover = hov; draw(); G.cross.setAttribute('x1', sx(year)); G.cross.setAttribute('x2', sx(year)); G.cross.setAttribute('visibility', 'visible'); }
    var selS = serOf(ind, state.sel);
    var s = near || selS;
    var obs = ind.historique.filter(function (q) { return q[0] === year; })[0];
    var html = '<div class="t-name">' + year + '</div><dl class="t-rows">';
    if (obs) html += '<dt>Observé' + (obs[2] ? ' (provisoire)' : '') + '</dt><dd>' + fmt(ind, obs[1]) + '</dd>';
    var any = !!obs;
    if (s) {
      var c = valAt(s, 'c', year), lo = valAt(s, 'lo', year), hi = valAt(s, 'hi', year);
      if (c !== null || lo !== null) {
        any = true;
        var mode = s.m[year - s.debut];
        html += '<dt class="t-rep"><span class="rep-sw" style="background:' + colorOf(s.rapport) + '"></span>' + labelOf(s) + '</dt><dd></dd>';
        if (s.membres.length > 1) html += '<dd class="sub">' + s.membres.length + ' rapports aux hypothèses identiques</dd>';
        if (c !== null) html += '<dt>Projection centrale' + (mode === 's' ? ' (moyenne de période)' : '') + '</dt><dd>' + fmt(ind, c) + '</dd>';
        if (lo !== null && hi - lo > 1e-9) html += '<dt>Fourchette des scénarios</dt><dd>' + fmt(ind, lo) + ' à ' + fmt(ind, hi) + '</dd>';
        if (c !== null && obs) html += CFG[ind.id].lvl
          ? '<dt>Écart observé / projeté</dt><dd>' + pct((obs[1] / c - 1) * 100) + '</dd>'
          : '<dt>Écart observé − projeté</dt><dd>' + fmt(ind, obs[1] - c, true) + '</dd>';
        if (s.centrale) html += '<dd class="sub">Projection centrale' + NBSP + ': ' + s.centrale + '</dd>';
      }
    }
    html += '</dl>';
    if (!any) { tip.classList.remove('on'); return; }
    if (near && near !== selS) html += '<div class="t-hint">Cliquer pour afficher sa fourchette</div>';
    tip.innerHTML = html;
    var cr = card.getBoundingClientRect();
    var left = ev.clientX - cr.left + 16, top = ev.clientY - cr.top + 12;
    var tw = tip.offsetWidth || 260, th = tip.offsetHeight || 120;
    if (left + tw > cr.width - 8) left = ev.clientX - cr.left - tw - 16;
    if (top + th > cr.height - 8) top = Math.max(8, cr.height - th - 8);
    tip.style.left = Math.max(8, left) + 'px'; tip.style.top = top + 'px';
    tip.classList.add('on');
  }
  function onLeave() {
    tip.classList.remove('on');
    if (state.hover) { state.hover = null; draw(); }
    else if (G.cross) G.cross.setAttribute('visibility', 'hidden');
  }
  function onClick(ev) {
    var p = pointer(ev);
    var year = Math.round(X0 + (p.x - G.l) / G.w * (X1 - X0));
    var near = nearest(year, p.y);
    if (near) select(near.rapport);
  }

  // ---------- table of the selected report ----------
  var tableBox = $('data-table'), tableSum = $('data-sum');
  function renderTable() {
    var ind = IND[state.ind];
    var s = serOf(ind, state.sel);
    tableBox.innerHTML = '';
    if (!s) { tableSum.textContent = 'Tableau des données (sélectionnez un rapport)'; return; }
    tableSum.textContent = 'Tableau des données' + NBSP + ': ' + labelOf(s).charAt(0).toLowerCase() + labelOf(s).slice(1);
    var obs = {};
    ind.historique.forEach(function (q) { obs[q[0]] = q; });
    var t = document.createElement('table');
    t.className = 'data-t pj-t';
    var cap = document.createElement('caption');
    cap.className = 't-cap';
    cap.textContent = ind.nom + ' (' + ind.unite + '), ' + labelOf(s).charAt(0).toLowerCase() + labelOf(s).slice(1)
      + (s.membres.length > 1 ? ' (' + membersOf(s) + ')' : '') + (s.centrale ? ' · projection centrale : ' + s.centrale : '');
    t.appendChild(cap);
    var head = '<thead><tr><th>Année</th><th>Projection centrale</th><th>Bas de la fourchette</th><th>Haut de la fourchette</th><th>Observé</th></tr></thead><tbody>';
    var rows = '';
    for (var i = 0; i < s.c.length; i++) {
      var y = s.debut + i;
      if (y > X1) break;
      if (s.c[i] === null && s.lo[i] === null) continue;
      var o = obs[y];
      rows += '<tr><td>' + y + (s.m[i] === 's' ? '*' : '') + '</td><td>' + (s.c[i] === null ? '–' : fmt(ind, s.c[i])) + '</td><td>'
        + (s.lo[i] === null ? '–' : fmt(ind, s.lo[i])) + '</td><td>' + (s.hi[i] === null ? '–' : fmt(ind, s.hi[i])) + '</td><td>'
        + (o ? fmt(ind, o[1]) + (o[2] ? ' (p)' : '') : '–') + '</td></tr>';
    }
    t.innerHTML = cap.outerHTML + head + rows + '</tbody>';
    tableBox.appendChild(t);
    var n = document.createElement('p');
    n.className = 't-note';
    n.textContent = '* Moyenne de la période, répétée pour chaque année. (p) : valeur provisoire.';
    if (s.m.indexOf('s') >= 0 || /p\)/.test(rows)) tableBox.appendChild(n);
  }

  // ---------- wiring ----------
  function syncControls() {
    sel.value = state.base;
    selMes.value = state.mes;
    mesBox.hidden = !MEN[state.base].niveau;
  }
  function changed() {
    resolve(); state.hover = null;
    // the selected report is kept even when this indicator has no series for it: it shows again on the next one
    syncControls(); writeHash(); buildLegend(); draw(); renderTable();
  }
  syncControls();
  sel.addEventListener('change', function () { state.base = sel.value; changed(); });
  selMes.addEventListener('change', function () { state.mes = selMes.value; changed(); });
  var rt = null;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(draw, 120); });
  buildLegend(); draw(); renderTable();

  // the demo video beside the introduction plays on its own, except for readers who ask for reduced motion
  var demo = document.querySelector('.pj-video video');
  if (demo && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { demo.removeAttribute('autoplay'); demo.pause(); }
})();
