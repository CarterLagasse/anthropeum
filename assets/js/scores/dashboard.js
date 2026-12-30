'use strict';
const TILE_INFO = {
  B: { name: 'Blue', range: '9,000+' },
  G: { name: 'Green', range: '6,000+' },
  Y: { name: 'Yellow', range: '3,000+' },
  R: { name: 'Red', range: 'Under 3,000' }
};
const ORDER = ['B', 'G', 'Y', 'R'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = 86400000;
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const toTime = d => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const label = d => MONTHS[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10);
const displayDate = d => label(d) + (multipleYears ? ', ' + d.slice(0, 4) : '');
const longLabel = d => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(toTime(d)).getUTCDay()] + ', ' + label(d) + ', ' + d.slice(0, 4);

const archivedDays = new Set();
function gameAttrs(g, keyboard=true) {
  if (!archivedDays.has(g.date)) return '';
  return ' data-game="'+g.date+'"'+(keyboard?' role="link" tabindex="0" title="Open game in Archive"':'');
}
function openGame(date) {
  if (archivedDays.has(date)) location.assign('archive.html?date='+date);
}
const finishes=games=>games.map(g=>g.pct).filter(Number.isFinite);
const finishLabel=p=>Number.isFinite(p)?'Top '+Math.round(p)+'%':'—';
function drawSummary() {
  const last = GAMES[GAMES.length - 1];
  if(archivedDays.has(last.date)){
    const card=$('latest');
    card.dataset.game=last.date;
    card.setAttribute('role','link');
    card.tabIndex=0;
    card.title='Open game in Archive';
  }
  const rank = [...GAMES].sort((a, b) => b.score - a.score).indexOf(last) + 1;
  const diff = last.score - mean(GAMES.map(g => g.score));
  $('latest').innerHTML = '<div class="eyebrow">Latest game · ' + esc(longLabel(last.date)) + '</div><div class="big">' + fmt(last.score) + '</div>' +
    '<div class="strip">' + [...last.tiles].map(c => '<span class="t ' + c + '">' + '</span>').join('') + '</div>' +
    '<div class="sub">' + finishLabel(last.pct) + ' · #' + rank + ' of ' + GAMES.length + ' · ' + fmt(Math.abs(diff)) + (diff >= 0 ? ' above' : ' below') + ' average</div>';

  const scores = view.map(g => g.score), pcts = finishes(view);
  const startIdx = GAMES.indexOf(view[0]);
  const prev = startIdx >= view.length ? GAMES.slice(startIdx - view.length, startIdx) : null;
  const best = view.reduce((a, b) => (b.score > a.score ? b : a));
  const top25 = pcts.filter(p => p <= 25).length;
  const redFree = view.filter(g => !g.tiles.includes('R')).length;
  let scoreSub = 'Median ' + fmt(median(scores));
  let pctSub = !pcts.length?'No ranked games':'Median top ' + Math.round(median(pcts)) + '%';
  if (prev && range.id !== 'all') {
    const d = mean(scores) - mean(prev.map(g => g.score)), dp = mean(finishes(prev)) - mean(pcts);
    scoreSub = '<span class="' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '▲ ' : '▼ ') + fmt(Math.abs(d)) + '</span> vs previous ' + view.length;
    if(Number.isFinite(dp))pctSub = '<span class="' + (dp >= 0 ? 'up' : 'down') + '">' + (dp >= 0 ? '▲ ' : '▼ ') + Math.abs(Math.round(dp)) + ' pts</span> vs previous ' + view.length;
  }
  const items = [
    ['Average score', fmt(mean(scores)), scoreSub],
    ['Average finish', finishLabel(mean(pcts)), pctSub],
    ['Best score', fmt(best.score), displayDate(best.date) + ' · ' + finishLabel(best.pct)],
    ['Best finish', finishLabel(Math.min(...pcts)), top25 + ' games in top 25%'],
    ['Games with no red', redFree + ' of ' + view.length, Math.round(redFree / view.length * 100) + '%'],
    ['Blues per game', mean(view.map(g => g.count('B'))).toFixed(1), 'Rounds of 9,000+'],
  ];
  $('kpis').innerHTML = items.map(k => '<div class="card kpi"'+(k[0]==='Best score'?gameAttrs(best):'')+'><div class="eyebrow">' + k[0] + '</div><div class="value">' + k[1] + '</div><div class="sub">' + k[2] + '</div></div>').join('');

  const l14 = GAMES.slice(-14), p14 = GAMES.slice(-28, -14);
  if (p14.length === 14) {
    const a = mean(l14.map(g => g.score)), b = mean(p14.map(g => g.score));
    $('lede').textContent = 'Over the last 14 games, average score: ' + fmt(a) + ', average finish: ' + finishLabel(mean(finishes(l14))) + ', score ' + (a >= b ? 'up ' : 'down ') + fmt(Math.abs(a - b)) + ' from the previous 14 games.';
  } else {
    $('lede').textContent = GAMES.length + ' games so far.';
  }
  $('stamp').textContent = GAMES.length + ' games · ' + displayDate(GAMES[0].date) + ' to ' + label(last.date) + ', ' + last.date.slice(0, 4) + ' · Longest streak ' + longestStreak + (longestStreak === 1 ? ' day' : ' days');
}

function drawTables() {
  const groups = monthKeys.map(k => ({ k, g: GAMES.filter(x => x.date.startsWith(k)) })).reverse();
  $('t-months').innerHTML = '<thead><tr><th>Month</th><th class="n">Games</th><th class="n">Average</th><th class="n">Best</th><th class="n">Worst</th><th class="n">Avg finish</th></tr></thead><tbody>' +
    groups.map(({ k, g }) => '<tr><td>' + MONTHS[+k.slice(5) - 1] + ' ' + k.slice(0, 4) + '</td><td class="n">' + g.length + '</td><td class="n">' + fmt(mean(g.map(x => x.score))) + '</td><td class="n">' + fmt(Math.max(...g.map(x => x.score))) + '</td><td class="n">' + fmt(Math.min(...g.map(x => x.score))) + '</td><td class="n">' + finishLabel(mean(finishes(g))) + '</td></tr>').join('') + '</tbody>';
  const top = [...GAMES].sort((a, b) => b.score - a.score).slice(0, 5);
  $('t-bests').innerHTML = '<thead><tr><th class="n">#</th><th>Date</th><th>Tiles</th><th class="n">Score</th><th class="n">Finish</th></tr></thead><tbody>' +
    top.map((g, i) => '<tr'+gameAttrs(g)+'><td class="n">' + (i + 1) + '</td><td class="archived-date">' + displayDate(g.date) + '</td><td>' + tileRow(g.tiles) + '</td><td class="n">' + fmt(g.score) + '</td><td class="n">' + finishLabel(g.pct) + '</td></tr>').join('') + '</tbody>';
  drawLog();
  sizeMonths();
}

function positionDifficultyHelp(){
  const popup = $('difficulty-help');
  const button = document.querySelector('.difficulty-toggle');
  if (!button || !popup.matches(':popover-open')) return;
  const rect = button.getBoundingClientRect();
  const top = rect.bottom + 8;
  popup.style.left = Math.max(8, Math.min(rect.right, innerWidth - 8) - popup.offsetWidth) + 'px';
  popup.style.top = (top + popup.offsetHeight <= innerHeight - 8 ? top : Math.max(8, rect.top - popup.offsetHeight - 8)) + 'px';
}
$('difficulty-help').addEventListener('toggle', positionDifficultyHelp);
window.addEventListener('resize', positionDifficultyHelp);
window.addEventListener('scroll', () => {
  const popup = $('difficulty-help');
  if (popup.matches(':popover-open')) popup.hidePopover();
}, true);

function drawLog() {
  const cols = [
    ['date', 'Date', ''], ['tiles', 'Tiles', ''], ['score', 'Score', 'n'], ['pct', 'Finish', 'n'], ['vsTypical', 'Day difficulty', 'n']
  ];
  const rows = [...view].sort((a, b) => {
    const k = logSort.key, x = k === 'tiles' ? a.count('B') * 3 + a.count('G') * 2 + a.count('Y') : a[k], y = k === 'tiles' ? b.count('B') * 3 + b.count('G') * 2 + b.count('Y') : b[k];
    if(x==null||y==null)return Number(x==null)-Number(y==null);
    return (x < y ? -1 : x > y ? 1 : 0) * logSort.dir;
  });
  const bestScore = Math.max(...GAMES.map(g => g.score));
  const sortName = logSort.dir > 0 ? 'ascending' : 'descending';
  $('log-title').textContent = 'Game log · ' + view.length + (view.length === 1 ? ' game' : ' games');
  const help = '<button type="button" class="difficulty-toggle" aria-label="Explain day difficulty" popovertarget="difficulty-help"><sup>?</sup></button>';
  $('t-log').innerHTML = '<thead><tr>' + cols.map(c => '<th class="' + c[2] + '"' + (logSort.key === c[0] ? ' aria-sort="' + sortName + '"' : '') + '><button data-k="' + c[0] + '">' + c[1] + (logSort.key === c[0] ? (logSort.dir > 0 ? ' ▲' : ' ▼') : '') + '</button>' + (c[0] === 'vsTypical' ? help : '') + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(g => {
      const v = Math.round(g.vsTypical);
      return '<tr'+gameAttrs(g)+'><td class="archived-date">' + esc(longLabel(g.date)) + (g.score === bestScore ? '<span class="pill">Best</span>' : '') + '</td><td>' + tileRow(g.tiles) + '</td><td class="n">' + fmt(g.score) + '</td><td class="n">' + finishLabel(g.pct) + '</td><td class="n">' + (g.vsTypical===null?'—':(v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v)) + '</td></tr>';
    }).join('') + '</tbody>';
  $('t-log').querySelectorAll('button[data-k]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.k;
    logSort = logSort.key === k ? { key: k, dir: -logSort.dir } : { key: k, dir: k === 'pct' ? 1 : -1 };
    drawLog();
    const again = $('t-log').querySelector('button[data-k="' + k + '"]');
    if (again) again.focus();
  }));
}

function drawRanges() {
  const quick = RANGES.filter(r => !monthKeys.includes(r.id)), months = RANGES.filter(r => monthKeys.includes(r.id)).reverse();
  const inMonth = months.includes(range);
  $('ranges').innerHTML = quick.map(r => '<button class="chip" type="button" data-r="' + r.id + '" aria-pressed="' + (r === range) + '">' + r.text + '</button>').join('') +
    '<select class="chip' + (inMonth ? ' on' : '') + '" id="month" aria-label="Choose a month"><option value="">Month</option>' +
    months.map(r => '<option value="' + r.id + '"' + (r === range ? ' selected' : '') + '>' + r.text + '</option>').join('') + '</select>';
  const choose = id => {
    range = RANGES.find(r => r.id === id);
    view = range.pick();
    drawRanges();
    drawAll();
  };
  $('ranges').querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
    choose(b.dataset.r);
    $('ranges').querySelector('button[data-r="' + b.dataset.r + '"]').focus();
  }));
  $('month').addEventListener('change', e => {
    choose(e.target.value || 'all');
    $('month').focus();
  });
}

function drawCharts() { drawScore(); drawPct(); drawTileShare(); drawWall(); drawMix(); }
function drawAll() { hideTip(); drawSummary(); drawTables(); drawCharts(); }

// Include the horizontal scrollbar in the height budget on narrow screens.
function sizeMonths() {
  const table = $('t-months'), box = table.parentElement;
  if (table.rows.length <= 6) {
    box.style.maxHeight = '';
    return;
  }
  const last = table.rows[5];
  const height = Math.ceil(last.getBoundingClientRect().bottom - table.getBoundingClientRect().top);
  box.style.maxHeight = (height + box.offsetHeight - box.clientHeight) + 'px';
}
if (typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(sizeMonths).observe($('t-months').parentElement);
  new ResizeObserver(() => { if (view?.length) drawMix(); }).observe($('c-mix'));
}

// Use only writes confirmed by GitHub until the generated indexes catch up.
function refreshSavedScores(){
  if(!savedScores.size)return;
  const selected=range?.id,sort=logSort;
  prepareScores([...savedScores.values()].sort((a,b)=>a.date.localeCompare(b.date)));
  range=RANGES.find(r=>r.id===selected)||RANGES[0];
  view=range.pick();
  if(sort)logSort=sort;
  $('dashboard').classList.toggle('empty',false);
  $('welcome').hidden=true;
  drawRanges();
  drawAll();
}

async function checkIndexWorkflow(){
  try{
    const path='/actions/workflows/process-games.yml';
    const response=await fetch(REPO_API+path,{cache:'no-store'});
    if(response.ok && (await response.json()).state?.startsWith('disabled')){
      $('index-workflow').href='https://github.com/'+trackerRepo+path;
      $('index-warning').hidden=false;
    }
  }catch{ /* A status check must never block scores. */ }
}

// Bulk saves commit each day before Actions has a chance to rebuild scores.
// Compare the index with main so a reload during that gap keeps saved games.
async function loadScores(){
  const scores=await read('generated/scores.json');
  if(!canSave || (scores.length && !githubToken))return scores;
  const path='/git/trees/main?recursive=1';
  let dates;
  try{
    const options={cache:'no-store',signal:AbortSignal.timeout(8000)};
    const response=await (githubToken?github(path,options):fetch(REPO_API+path,options));
    if(!response.ok)throw Error();
    const {tree,truncated}=await response.json();
    if(truncated)throw Error();
    dates=new Set();
    for(const file of tree){
      const match=/^data\/games\/(\d{4})\/(\1-\d\d-\d\d)\.json$/.exec(file.path);
      if(file.type==='blob' && match)dates.add(match[2]);
    }
  }catch{
    // An unavailable API must not hide a working published dashboard.
    if(scores.length)return scores;
    return read('generated/scores.json?refresh='+Date.now());
  }
  const indexed=new Map(scores.filter(s=>dates.has(s.date)).map(s=>[s.date,s]));
  const missing=[...dates].filter(date=>!indexed.has(date));
  if(!missing.length)return [...indexed.values()];
  $('lede').textContent='Loading saved games…';
  const queue=missing.values();
  async function worker(){
    for(const date of queue){
      try{
        const game=await read(gamePath(date));
        if(game.date!==date || game.version!==1 || !Number.isInteger(game.score) ||
           !/^[BGYR]{10}$/.test(game.tiles))continue;
        indexed.set(date,{date,score:game.score,tiles:game.tiles,pct:game.percentile});
      }catch{ /* Other saved days can still be displayed. */ }
    }
  }
  await Promise.all(Array.from({length:5},worker));
  if(!indexed.size)throw Error('Saved games are still publishing');
  return [...indexed.values()];
}

async function startDashboard(){
  const root=$('dashboard');
  const setupPreview=local&&location.search==='?setup';
  root.classList.toggle('readonly',!canSave&&!setupPreview);
  if(local){
    root.classList.add('local-preview');
    $('score-input').disabled=true;
    $('museum-status').textContent='Local preview ? Submit and recovery are available on the published site.';
    updatePreview();
  }
  if(setupPreview){
    for(const el of root.querySelectorAll('#token-card input, #token-card button, #add-score input, #add-score textarea, #add-score button'))el.disabled=true;
    $('token-form').hidden=false;
    $('destination').textContent='Preview only · No token or game can be saved here.';
  }
  if(!canSave&&!local&&location.protocol!=='file:'){
    root.classList.toggle('empty',true);
    $('lede').textContent='Open your fork on GitHub and run Actions → Initialize Score Tracker. Check that the Pages URL matches your repository.';
    return;
  }
  const repo='https://github.com/'+trackerRepo;
  if(canSave)$('destination').textContent='Saving to '+trackerRepo+' on main.';
  $('token-guide').href=repo+'/blob/main/docs/github-token.md';
  $('install-guide').href=repo+'/blob/main/extension/README.md';
  if(canSave)$('museum-status').dataset.repository=trackerRepo;
  if(canSave && trackerRepo!==TRACKER.upstream)void checkIndexWorkflow();
  const games=setupPreview?[]:await loadScores();
  if(!games.length&&!savedScores.size){
    root.classList.toggle('empty',true);
    $('welcome').hidden=false;
    $('lede').textContent=canSave?trackerRepo:'Local preview · No games saved yet';
    if(!setupPreview)showTokenState();
    return;
  }
  for(const g of games)if(!savedScores.has(g.date))savedScores.set(g.date,g);
  showTokenState();
  refreshSavedScores();
  try{
    const dates=await read('generated/dates.json');
    for(const date of dates)if(date<=todayISO())archivedDays.add(date);
    drawAll();
  }catch{ /* Scores also work without archive navigation. */ }
}
startDashboard().catch(()=>{$('lede').textContent='Scores unavailable. Refresh to retry.';});
$('foot').innerHTML='<a href="https://anthropeum.com">Play Anthropeum</a>';
if(typeof location!=='undefined'){
  document.addEventListener('click',e=>openGame(e.target.closest('[data-game]')?.dataset.game));
  document.addEventListener('keydown',e=>{
    if(e.key==='Enter')openGame(e.target.closest('[data-game]')?.dataset.game);
  });
}
let resizeTimer;
let lastWidth = innerWidth;
addEventListener('resize', () => {
  if (!GAMES || innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(drawCharts, 120);
});
