'use strict';
// ---- tooltip and hover layer
const tip = $('tip');
function showTip(html, x, y) {
  tip.innerHTML = html;
  tip.style.display = 'block';
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = x + 14, top = y - h - 12;
  if (left + w > innerWidth - 8) left = x - w - 14;
  if (left < 8) left = 8;
  if (top < 8) top = y + 16;
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}
const hideTip = () => { tip.style.display = 'none'; };
const gameTip = g => '<strong>' + esc(longLabel(g.date)) + '</strong><br>' + tileRow(g.tiles) + '<br>' + fmt(g.score) + ' · ' + finishLabel(g.pct) +
  (g.avgScore !== null ? '<br>7-game average: ' + fmt(g.avgScore) : '');

function attachHover(el, marks, onChange) {
  // marks: [{x, y, game}] in SVG units. Pointer finds the nearest; arrow keys step through.
  const svg = el.querySelector('svg');
  const marker = svg.querySelector('.hover');
  const vb = svg.viewBox.baseVal;
  let idx = -1;
  function pick(i, cx, cy) {
    idx = i;
    const m = marks[i];
    if (onChange) onChange(m, marker);
    const r = svg.getBoundingClientRect();
    const px = cx === undefined ? r.left + m.x / vb.width * r.width : cx;
    const py = cy === undefined ? r.top + m.y / vb.height * r.height : cy;
    svg.style.cursor=archivedDays.has(m.game.date)?'pointer':'';
    showTip(gameTip(m.game), px, py);
  }
  function nearest(e) {
    const r = svg.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width * vb.width, py = (e.clientY - r.top) / r.height * vb.height;
    let best = 0, bd = Infinity;
    marks.forEach((m, i) => {
      const d = el.dataset.hover === 'xy' ? (m.x - px) ** 2 + (m.y - py) ** 2 : Math.abs(m.x - px);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  svg.addEventListener('pointermove',e=>pick(nearest(e),e.clientX,e.clientY));
  svg.addEventListener('click',e=>openGame(marks[nearest(e)].game.date));
  svg.addEventListener('pointerleave', () => { if (marker) marker.setAttribute('visibility', 'hidden'); hideTip(); });
  el.onkeydown = e => {
    if (e.key==='Enter' && idx>=0) return openGame(marks[idx].game.date);
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const start = idx < 0 ? marks.length : idx;
    pick(Math.min(marks.length - 1, Math.max(0, start + (e.key === 'ArrowRight' ? 1 : -1))));
  };
  el.onblur = () => { if (marker) marker.setAttribute('visibility', 'hidden'); hideTip(); };
}

function niceTicks(lo, hi, count) {
  if(lo===hi){lo-=500;hi+=500;}
  const raw = (hi - lo) / Math.max(count - 1, 1), mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= raw) || mag * 10;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, out = [];
  for (let v = a; v <= b + step / 2; v += step) out.push(v);
  return out;
}

const shortDate = t => { const d = new Date(t); return MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate(); };

// ---- time series: score and percentile share one drawing routine
function timeChart(el, opts) {
  const W = Math.max(el.clientWidth, 300), H = opts.height, L = opts.left, R = 54, T = 14, B = 26;
  const X = g => L + (g.index - view[0].index) / Math.max(1, view.length - 1) * (W - L - R);
  const plotted=view.filter(g=>Number.isFinite(g[opts.key]));
  if(!plotted.length){el.textContent='Paste a matching scorecard to see your finish.';return;}
  const [yLo, yHi, ticks] = opts.domain(plotted);
  const Y = v => opts.flip ? T + (v - yLo) / (yHi - yLo) * (H - T - B) : H - B - (v - yLo) / (yHi - yLo) * (H - T - B);
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
  ticks.forEach(v => {
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--hair)"/>';
    s += '<text x="' + (L - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + opts.tick(v) + '</text>';
  });
  const base = opts.flip ? Y(yHi) : Y(yLo);
  s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + base + '" y2="' + base + '" stroke="var(--axis)"/>';
  const interval = Math.max(1, Math.ceil(view.length * 78 / (W - L - R)));
  view.forEach((g, i) => {
    if (i % interval === 0) s += '<text x="' + X(g) + '" y="' + (H - 7) + '" text-anchor="middle">' + displayDate(g.date) + '</text>';
  });
  plotted.forEach(g => { s += '<circle cx="' + X(g) + '" cy="' + Y(g[opts.key]) + '" r="3" fill="var(--muted)" fill-opacity=".6"/>'; });
  const line = view.filter(g => g[opts.avg] !== null);
  if (line.length > 1) {
    const path = line.map((g,i) => {
      const command = i && g.index === line[i-1].index + 1 ? 'L' : 'M';
      return command + X(g).toFixed(1) + ',' + Y(g[opts.avg]).toFixed(1);
    }).join('');
    s += '<path d="' + path + '" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  }
  if (line.length) {
    const e = line[line.length - 1];
    s += '<circle cx="' + X(e) + '" cy="' + Y(e[opts.avg]) + '" r="4" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/>';
    s += '<text class="strong" x="' + (X(e) + 8) + '" y="' + (Y(e[opts.avg]) + 4) + '">' + opts.short(e[opts.avg]) + '</text>';
  }
  const best = opts.best(plotted);
  const bx = X(best), by = Y(best[opts.key]);
  s += '<circle cx="' + bx + '" cy="' + by + '" r="4.5" fill="var(--accent)" stroke="var(--surface)" stroke-width="2"/>';
  const anchor = bx > W - R - 70 ? 'end' : bx < L + 70 ? 'start' : 'middle';
  s += '<text class="strong" x="' + bx + '" y="' + Math.max(by - 10, 11) + '" text-anchor="' + anchor + '">' + opts.bestLabel(best) + '</text>';
  s += '<g class="hover" visibility="hidden"><line y1="' + T + '" y2="' + (H - B) + '" stroke="var(--axis)"/><circle r="5" fill="var(--ink)" stroke="var(--surface)" stroke-width="2"/></g></svg>';
  el.innerHTML = s;
  attachHover(el, plotted.map(g => ({ x: X(g), y: Y(g[opts.key]), game: g })), (m, mk) => {
    mk.setAttribute('visibility', 'visible');
    const l = mk.querySelector('line'), c = mk.querySelector('circle');
    l.setAttribute('x1', m.x); l.setAttribute('x2', m.x);
    c.setAttribute('cx', m.x); c.setAttribute('cy', m.y);
  });
}

function drawScore() {
  timeChart($('c-score'), {
    height: 300, left: 44, key: 'score', avg: 'avgScore',
    domain: v => {
      const t = niceTicks(Math.min(...v.map(g => g.score)), Math.max(...v.map(g => g.score)), 6);
      return [t[0], t[t.length - 1], t];
    },
    tick: v => v / 1000 + 'k', short: v => (v / 1000).toFixed(1) + 'k',
    best: v => v.reduce((a, b) => (b.score > a.score ? b : a)),
    bestLabel: g => fmt(g.score) + ' on ' + displayDate(g.date)
  });
}
function drawPct() {
  timeChart($('c-pct'), {
    height: 280, left: 62, key: 'pct', avg: 'avgPct', flip: true,
    domain: () => [0, 100, [0, 25, 50, 75, 100]],
    tick: v => 'top ' + v + '%', short: v => 'top ' + Math.round(v) + '%',
    best: v => v.reduce((a, b) => (b.pct < a.pct ? b : a)),
    bestLabel: g => 'top ' + g.pct + '% on ' + displayDate(g.date)
  });
}

function drawTileShare() {
  const total = view.reduce((sum, game) => sum + game.tiles.length, 0);
  const segments = [];
  let offset = 0;
  const legend = ORDER.map(color => {
    const count = view.reduce((sum, game) => sum + game.count(color), 0);
    const start = offset;
    offset += count;
    segments.push('var(--tile-' + color.toLowerCase() + ') ' + start / total * 100 + '% ' + offset / total * 100 + '%');
    return '<li><span class="t ' + color + '"></span>' + TILE_INFO[color].name +
      '<span class="tile-count">' + fmt(count) + '</span><strong>' +
      (count / total * 100).toFixed(1) + '%</strong></li>';
  });
  $('tile-share').innerHTML =
    '<div class="donut" style="background:conic-gradient(' + segments.join(',') + ')">' +
    '<div><strong>' + fmt(total) + '</strong>tiles</div></div>' +
    '<ul aria-label="Tile counts and percentages">' + legend.join('') + '</ul>';
}

function drawWall() {
  const el = $('c-wall');
  const viewport = $('wall-window'), slider = $('wall-position');
  const key = view[0].date + ':' + view.at(-1).date;
  const atEnd = viewport.dataset.range !== key ||
    Number(slider.max) - Number(slider.value) <= 2;
  const previous = viewport.scrollLeft;
  viewport.dataset.range = key;
  const gap = 2, top = 20;
  const W = Math.max(el.clientWidth, view.length * 8 - gap);
  const step = Math.min(28, (W + gap) / view.length), cell = step - gap;
  const H = top + 10 * step;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" style="min-width:' + W + 'px">';
  let lastLabelX = -99;
  for (const [d, g] of view.entries()) {
    const x = d * step;
    if ((!d || g.date.slice(0, 7) !== view[d - 1].date.slice(0, 7)) && x - lastLabelX > 72 && x < W - 65) {
      s += '<text x="' + x + '" y="12">' + displayDate(g.date) + '</text>';
      lastLabelX = x;
    }
    [...g.tiles].forEach((c, r) => {
      s += '<g'+gameAttrs(g,false)+' data-d="' + d + '"><rect x="' + x + '" y="' + (top + r * step) + '" width="' + cell + '" height="' + cell + '" rx="2" fill="var(--tile-' + c.toLowerCase() + ')"/>';
      s += '</g>';
    });
  }
  el.innerHTML = s + '</svg>';
  const svg = el.querySelector('svg');
  const limit = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
  $('wall-scroll').hidden = !limit;
  slider.max = limit;
  const sync = () => {
    const first = view[Math.max(0, Math.floor(viewport.scrollLeft / step))];
    const last = view[Math.min(view.length - 1, Math.ceil((viewport.scrollLeft + viewport.clientWidth) / step) - 1)];
    if (!first || !last) return;
    slider.value = viewport.scrollLeft;
    slider.setAttribute('aria-valuetext', longLabel(first.date)+' through '+longLabel(last.date));
  };
  viewport.onscroll = () => { hideTip(); sync(); };
  slider.oninput = () => { viewport.scrollLeft = Number(slider.value); sync(); };
  viewport.scrollLeft = atEnd ? limit : previous;
  sync();
  svg.addEventListener('pointermove', e => {
    const n = e.target.closest ? e.target.closest('[data-d]') : null;
    if (!n) return hideTip();
    showTip(gameTip(view[+n.dataset.d]), e.clientX, e.clientY);
  });
  svg.addEventListener('pointerleave', hideTip);
  const legend = ORDER.map(c => '<span class="item"><span class="t ' + c + '" style="width:14px;height:14px">' + '</span>' + TILE_INFO[c].name + ' ' + TILE_INFO[c].range + '</span>').join('');
  $('tile-legend').innerHTML = legend;
  $('mix-legend').innerHTML = legend;
}

function drawMix() {
  const el = $('c-mix');
  const bins = [];
  view.forEach(g => {
    const dow = (new Date(g.time).getUTCDay() + 6) % 7, start = g.time - dow * DAY;
    let b = bins[bins.length - 1];
    if (!b || b.start !== start) { b = { start, games: [] }; bins.push(b); }
    b.games.push(g);
  });
  bins.forEach(b => { b.avg = ORDER.map(c => mean(b.games.map(g => g.count(c)))); });
  const W = el.clientWidth, H = el.clientHeight, L = 26, R = 8, T = 10, B = 26;
  const Y = v => H - B - v / 10 * (H - T - B);
  const slot = (W - L - R) / bins.length, bw = Math.min(30, Math.max(8, slot - 6));
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">';
  [0, 5, 10].forEach(v => {
    s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(' + (v ? '--hair' : '--axis') + ')"/>';
    s += '<text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v + '</text>';
  });
  const every = Math.ceil(52 / slot);
  bins.forEach((b, i) => {
    const x = L + i * slot + (slot - bw) / 2;
    let acc = 0;
    b.avg.forEach((v, k) => {
      if (v > 0) {
        const y1 = Y(acc + v), y0 = Y(acc), h = Math.max(y0 - y1 - 2, 1);
        s += '<rect x="' + x + '" y="' + y1 + '" width="' + bw + '" height="' + h + '" rx="2" fill="var(--tile-' + ORDER[k].toLowerCase() + ')"/>';
      }
      acc += v;
    });
    s += '<rect class="hit" data-i="' + i + '" x="' + (L + i * slot) + '" y="' + T + '" width="' + slot + '" height="' + (H - T - B) + '" fill="transparent"/>';
    if (i % every === 0) s += '<text x="' + (x + bw / 2) + '" y="' + (H - 7) + '" text-anchor="middle">' + shortDate(b.start) + '</text>';
  });
  el.innerHTML = s + '</svg>';
  const svg = el.querySelector('svg');
  svg.addEventListener('pointermove', e => {
    const n = e.target.closest ? e.target.closest('.hit') : null;
    if (!n) return hideTip();
    const b = bins[+n.dataset.i];
    showTip('<strong>Week of ' + shortDate(b.start) + '</strong> · ' + b.games.length + (b.games.length === 1 ? ' game' : ' games') + '<br>' +
      ORDER.map((c, k) => TILE_INFO[c].name + ': ' + b.avg[k].toFixed(1) + ' per game').join('<br>'), e.clientX, e.clientY);
  });
  svg.addEventListener('pointerleave', hideTip);
}
