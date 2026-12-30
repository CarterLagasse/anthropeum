'use strict';
const REPO_API = 'https://api.github.com/repos/'+trackerRepo;
const TOKEN_KEY = 'anthropeum-github-token:'+trackerRepo;
const canSave=hostedTracker&&['/'+trackerName+'/', '/'+trackerName+'/index.html'].includes(location.pathname);
let githubToken = null;
if(canSave)try {
  githubToken = localStorage.getItem(TOKEN_KEY);
  if(!githubToken && trackerRepo===TRACKER.upstream){
    githubToken=localStorage.getItem('anthropeum-github-token');
    if(githubToken){
      localStorage.setItem(TOKEN_KEY,githubToken);
      localStorage.removeItem('anthropeum-github-token');
    }
  }
} catch (e) {}

const savedScores = new Map();
let capturing=false,saving=false;
function todayISO() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function isToday(date) { return date === todayISO(); }
function automatic() { return $('museum-status').dataset.auto === 'true'; }
function canArchive(date) {
  return isToday(date) && automatic();
}
function parseShareText(text) {
  // Same rules as parse_card in scripts/validate_data.py. Returns a game, or { error }.
  const lines = text.replace(/\r?\n$/, '').split(/\r?\n/).map(l => l.trim());
  if (lines.length !== 3) return { error: 'Paste all 3 lines of the share text.' };
  const date = lines[0].match(/·\s*([A-Z][a-z]{2}) (\d{1,2}) (\d{4})/);
  const result = lines[2].match(/^([\d,]+)\s*·\s*top (\d+)%/);
  const emoji = [...lines[1]].filter(c => TILE_BY_EMOJI[c]);
  if (!date) return { error: 'Could not read the date on line 1.' };
  if (emoji.length !== 10) return { error: 'Line 2 needs 10 tiles.' };
  if (!result) return { error: 'Line 3 needs a score and a "top %" finish.' };
  const month = MONTHS.indexOf(date[1]), day = +date[2], year = +date[3];
  const when = new Date(Date.UTC(year, month, day));
  if (month < 0 || when.getUTCDate() !== day || when.getUTCFullYear() !== year) return { error: 'The date on line 1 is not a real date.' };
  const tiles = emoji.map(c => TILE_BY_EMOJI[c]).join(''), score = +result[1].replace(/,/g, ''), pct = +result[2];
  const low = [...tiles].reduce((n, t) => n + TILE_BAND[t][0], 0), high = [...tiles].reduce((n, t) => n + TILE_BAND[t][1], 0);
  if (!Number.isInteger(score) || score < low || score > high) return { error: 'Score ' + fmt(score) + ' does not match its tiles (' + fmt(low) + ' to ' + fmt(high) + ').' };
  if (pct > 100) return { error: 'The finish must be 100% or less.' };
  return {date:when.toISOString().slice(0,10),tiles,score,pct,scorecard:text};
}
function setStatus(id, text, kind) {
  $(id).textContent = text;
  $(id).className = 'add-status' + (kind ? ' ' + kind : '');
}
const setAddStatus = (text, kind) => setStatus('add-status', text, kind);
const setTokenStatus = (text, kind) => setStatus('token-status', text, kind);

const github = (path, options) => !canSave ? Promise.reject(Error("Unconfigured tracker")) : fetch(REPO_API + path, {
  cache: 'no-store',
  ...options,
  headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + githubToken, ...(options && options.headers) }
});

function explainGithubFailure(status) {
  if (status === 401) return 'GitHub rejected the token. It may have expired, so remove it and add a new one.';
  if (status === 403 || status === 404) return 'This token can\'t write to the repo. It needs Contents set to read and write for '+trackerRepo+'.';
  if (status === 409 || status === 422) return 'GitHub already has a file for this date, so nothing was changed.';
  return 'GitHub returned an error (' + status + '), so nothing was saved. Try again in a moment.';
}

function showTokenState() {
  $('token-form').hidden = !!githubToken;
  $('token-saved').hidden = !githubToken;
  updatePreview();
}

function submission(text) {
  const game = parseShareText(text);
  if (game.error) return game;
  const prior = savedScores.get(game.date);
  if (!prior || (prior.pct===null && prior.score===game.score && prior.tiles===game.tiles)) return game;
  if (!canArchive(game.date)) return {error: longLabel(game.date) + ' already has a score.'};
  if (prior.score !== game.score || prior.tiles !== game.tiles || prior.pct !== game.pct)
    return {error: 'This result differs from the saved score. Nothing changed.'};
  return {...game, retry:true};
}

function linkRecord(date, links) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || new Date(date).toISOString().slice(0,10) !== date ||
      !Array.isArray(links) || links.length !== 10) throw Error('invalid');
  const normalized = links.map(link => {
    if (typeof link !== 'string' || !/^https:\/\/(?:www\.)?(?:metmuseum\.org\/art\/collection\/search\/[1-9]\d{0,9}|clevelandart\.org\/art\/[a-zA-Z0-9][\w.-]*)\/?$/.test(link))
      throw Error('invalid');
    return link.replace(/^https:\/\/(?!www\.)/, 'https://www.').replace(/\/$/, '');
  });
  if (new Set(normalized).size !== 10) throw Error('invalid');
  return {date, links:normalized};
}

// A territory boundary point is specific to this guess, not an artifact origin.
function answerFields(a,guess,distanceKm) {
  if(!a)return {};
  const answer={};
  for(const key of ['polity','culture']){
    if(typeof a[key]==='string' && a[key].trim() && a[key].length<=200)answer[key]=a[key].trim();
  }
  if(typeof a.inside==='boolean' && (!a.inside || distanceKm===0))answer.inside=a.inside;
  if([a.beginYear,a.endYear].every(y=>Number.isInteger(y)&&Math.abs(y)<=10000000)&&a.beginYear<=a.endYear){
    answer.beginYear=a.beginYear;
    answer.endYear=a.endYear;
  }
  if(validOutline(a.outline))answer.outline=a.outline;
  const {lat,lng}=a.pin||{};
  if(answer.inside===false && Number.isFinite(lat)&&Math.abs(lat)<=90 && Number.isFinite(lng)&&Math.abs(lng)<=180){
    const rad=Math.PI/180;
    const h=Math.sin((lat-guess.lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(guess.lat*rad)*Math.sin((lng-guess.lng)*rad/2)**2;
    const km=12742*Math.asin(Math.sqrt(Math.min(1,h)));
    if(Math.abs(km-distanceKm)<=0.1)answer.pin={lat,lng};
  }
  return Object.keys(answer).length?{answer}:{};
}
function mergeAnswers(prior,next){
  prior.forEach((row,i)=>{
    const incoming=next[i].answer;
    if(!incoming)return;
    const saved=row.answer||{};
    if(['inside','polity','culture','beginYear','endYear'].some(k=>saved[k]!=null&&incoming[k]!=null&&saved[k]!==incoming[k]))return;
    row.answer={...saved};
    for(const [k,v] of Object.entries(incoming))row.answer[k]??=v;
  });
}
function coverage(rows){
  const labels=rows.filter(r=>r.answer?.polity).length;
  const resolved=rows.filter(r=>r.answer?.inside===true||r.answer?.pin).length;
  return rows.filter(r=>r.answer?.outline).length+'/10 territory outlines, '+labels+'/10 territory labels, '+resolved+'/10 verified map results.'+
    (resolved<10?' Missing endpoints may use estimated directions. Reload the extension and retry today if needed.':'');
}

function statsRecord(game, result, statsOnly=false) {
  const record = statsOnly?{}:linkRecord(game.date, result.links);
  const valid = (x,limit) => Number.isInteger(x) && Math.abs(x)<=limit;
  const check = ok => { if (!ok) throw Error('stats'); };
  check(result.date === game.date && result.score === game.score && result.tiles === game.tiles);
  check(Array.isArray(result.rounds) && result.rounds.length === 10);
  record.vsAverage = result.vsAverage;
  check(record.vsAverage === null || valid(record.vsAverage,100000));
  record.rounds = result.rounds.map(({score,locationScore,timeScore,distanceKm,yearError,guess,vsAverage,answer},i) => {
    const [lo,hi] = TILE_BAND[game.tiles[i]];
    check(valid(score,hi) && score>=lo && valid(locationScore,5000) && locationScore>=0 &&
          valid(timeScore,5000) && timeScore>=0 && locationScore+timeScore===score);
    check(Number.isFinite(distanceKm) && distanceKm>=0 && distanceKm<=20100 &&
          Number.isFinite(yearError) && yearError>=0 && yearError<=10000000 && (vsAverage===null || valid(vsAverage,10000)));
    const {lat,lng,year} = guess;
    check(Number.isFinite(lat) && Math.abs(lat)<=90 && Number.isFinite(lng) && Math.abs(lng)<=180 && valid(year,10000000));
    return {score,locationScore,timeScore,distanceKm,yearError,guess:{lat,lng,year},vsAverage,...answerFields(answer,guess,distanceKm)};
  });
  check(record.rounds.reduce((sum,r)=>sum+r.score,0)===game.score);
  return record;
}

function autoGame(result,date) {
  if (!result?.rounds) return {error:result || 'extension'};
  const prior = savedScores.get(date);
  const pct = prior?.pct ?? result.pct;
  if (!Number.isInteger(pct) || pct<0 || pct>100) return {error:'percentile'};
  const [year,month,day] = date.split('-').map(Number);
  const emoji = Object.fromEntries(Object.entries(TILE_BY_EMOJI).map(([e,t])=>[t,e]));
  const tiles = [...result.tiles].map(t=>emoji[t]).join('');
  const game = submission('Anthropeum.com · '+MONTHS[month-1]+' '+day+' '+year+'\n'+tiles+
    '\n'+result.score.toLocaleString('en-US')+' · top '+pct+'% of players today');
  if (game.error || !isToday(date)) return {error:'mismatch'};
  statsRecord(game,result);
  return {...game,capture:result};
}

function captureLinks({date, score, tiles, history=false}) {
  return new Promise(resolve => {
    const {port1, port2} = new MessageChannel();
    const finish = links => {
      clearTimeout(timer);
      port1.close();
      resolve(links);
    };
    const timer = setTimeout(() => finish('timeout'), 45000);
    port1.onmessage = event => finish(event.data);
    window.postMessage({type:'anthropeum-capture', date, score, tiles, history}, '*', [port2]);
  });
}

function archiveWarning(code, saved=true) {
  setAddStatus('');
  const prefix = saved ? 'Score saved. Archive unconfirmed. ' : 'Nothing submitted. ';
  const messages = {
    stats: 'Could not verify all ten round statistics and guesses. Check the completed game in this browser. Anthropeum may have changed its saved results.',
    percentile: 'The scoreboard has no top percentage yet. Wait for the player statistics or paste the share text.',
    conflict: 'The saved links or round data differ. The existing archive was preserved.',
    'no-tab': 'Open your completed Anthropeum scoreboard in this browser.',
    mismatch: 'The open scoreboard does not match the pasted score. Check the game and date.',
    access: 'The extension could not access Anthropeum. Check its site permissions and refresh the game.',
    extension: 'The capture extension did not respond. Reload it and refresh this dashboard.',
    timeout: 'Capture timed out. Check that the scoreboard has finished loading.',
    'not-today': 'Automatic capture only works on the local game date.',
    rounds: 'Could not find ten rounds. Open the completed scoreboard. If it is already open, Anthropeum may have changed its layout.',
    scores: 'Could not read the round scores. Anthropeum may have changed its scoreboard.',
    panels: 'Could not open the round details. Anthropeum may have changed its layout.',
    links: 'Could not find ten supported museum links.',
    validation: 'The dashboard received a link list but could not validate ten distinct museum URLs. No file was uploaded.',
    duplicates: 'The scoreboard returned duplicate museum links. Anthropeum may have changed how results appear.'
  };
  let message = typeof code === 'string' && Object.hasOwn(messages,code) ? messages[code] : messages.extension;
  if (code?.code === 'links' && Number.isInteger(code.round) && code.round >= 1 && code.round <= 10) {
    message = 'Round ' + code.round + (code.reason === 'no-anchor'
      ? ' opened, but no links appeared in the panel.'
      : ' opened, but none of its links matched a supported museum URL.');
  }
  const retry = !saved || code === 'not-today' ? '' : automatic() ? ' Submit again today to retry.' : ' Paste the same result again today to retry the archive only.';
  $('museum-status').textContent = '';
  $('archive-warning').textContent = prefix + message + retry;
}

function updatePreview() {
  $('import-option').hidden=$('museum-status').dataset.history!=='archive';
  $('include-new').disabled=capturing||saving;
  $('recover-games').hidden = $('museum-status').dataset.history!=='archive';
  $('save-recovered').disabled = capturing || saving || !githubToken;
  $('recover-games').disabled = capturing || saving;
  $('capture-check').hidden = !automatic();
  $('capture-check').disabled = capturing || saving;
  const text = $('score-input').value;
  const game = text.trim() ? submission(text) : null;
  $('score-save').textContent = !game && automatic() ? 'Submit' : game?.retry ? 'Retry archive only' :
    (automatic() && (!game?.date || isToday(game.date))) ? 'Add score + archive' : 'Add score';
  $('score-save').disabled = capturing || saving || (!game && !automatic()) || !!game?.error || !githubToken;
  if (!game) { $('score-preview').textContent = ''; return; }
  $('score-preview').innerHTML = game.error ? '<span class="down">' + esc(game.error) + '</span>'
    : esc(longLabel(game.date)) + ' · ' + tileRow(game.tiles) + ' · ' + fmt(game.score) + ' · top ' + game.pct + '%';
}

$('token-form').addEventListener('submit', async e => {
  e.preventDefault();
  const candidate = $('token-input').value.trim();
  if (!candidate||!canSave) return;
  $('token-save').disabled = true;
  setTokenStatus('Checking the token...');
  githubToken = candidate;
  try {
    const res = await github('');
    const info = res.ok ? await res.json() : null;
    if (!res.ok || info.full_name?.toLowerCase()!==trackerRepo.toLowerCase() || !info.permissions || !info.permissions.push) {
      githubToken = null;
      setTokenStatus(res.ok ? explainGithubFailure(403) : explainGithubFailure(res.status), 'bad');
      return;
    }
    let remembered = true;
    try { localStorage.setItem(TOKEN_KEY, candidate); } catch (err) { remembered = false; }
    $('token-input').value = '';
    setTokenStatus(remembered ? '' : 'This browser won\'t save the token, so you\'ll need to enter it again next visit.');
    showTokenState();
  } catch (err) {
    githubToken = null;
    setTokenStatus('Could not reach GitHub. Check your connection and try again.', 'bad');
  } finally {
    $('token-save').disabled = false;
  }
});

$('score-input').addEventListener('input', () => { setAddStatus(''); updatePreview(); });

$('capture-check').addEventListener('click', async () => {
  if (!automatic() || capturing || saving) return;
  capturing = true;
  updatePreview();
  $('archive-warning').textContent = '';
  setAddStatus('Checking the completed game without saving...');
  try {
    const date = todayISO();
    const result = await captureLinks({date});
    const game = autoGame(result,date);
    if (game.error) { setAddStatus(''); return archiveWarning(game.error,false); }
    const comparisons = result.rounds.filter(r=>r.vsAverage !== null).length;
    const delta = result.vsAverage;
    const average = delta === null ? 'Daily average unavailable.' :
      delta === 0 ? 'Exactly average.' : fmt(Math.abs(delta))+' points '+(delta>0?'above':'below')+' average.';
    setAddStatus('Verified '+fmt(game.score)+' points, top '+game.pct+'%, 10 links, 10 location and time scores, '+
      '10 map guesses and years. '+comparisons+'/10 round comparisons. '+average+' '+coverage(statsRecord(game,result).rounds)+' Nothing saved.', 'good');
  } catch { setAddStatus(''); archiveWarning('stats',false); }
  finally { capturing = false; updatePreview(); }
});

// Only explicitly selected imports can create a missing game. IDs alone are not museum URLs.
function recoveredGame(date,rows){
  const tiles=rows.map(({score})=>Object.keys(TILE_BAND).find(t=>{
    const [lo,hi]=TILE_BAND[t];
    return Number.isInteger(score)&&score>=lo&&score<=hi;
  })).join('');
  if(tiles.length!==10)throw Error('Invalid recovered tiles');
  return {version:1,date,tiles,score:rows.reduce((sum,r)=>sum+r.score,0),
    percentile:null,scorecard:null,vsAverage:null,rounds:[]};
}
async function recoverDay(date,save=true,create=false){
  if(date>=todayISO()||new Date(date).toISOString().slice(0,10)!==date)return 0;
  const rows=await captureLinks({date,history:true});
  if(!Array.isArray(rows)||rows.length!==10)return 0;
  const path='/contents/data/'+gamePath(date);
  const response=await github(path+'?ref=main');
  const missing=response.status===404;
  if(missing&&(!create||savedScores.has(date)))return 0;
  if(!missing&&!response.ok)throw Error();
  const file=missing?{}:await response.json();
  const game=missing?recoveredGame(date,rows):
    JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(file.content),c=>c.charCodeAt(0))));
  if((!missing&&!file.sha)||game.date!==date||game.version!==1||!Array.isArray(game.rounds)||![0,10].includes(game.rounds.length))return 0;
  const links=game.rounds.map(r=>r.url);
  const original=game.scorecard===null&&game.percentile===null?
    {...recoveredGame(date,rows),pct:null}:parseShareText(game.scorecard);
  if(original.date!==date||original.score!==game.score||original.tiles!==game.tiles||original.pct!==game.percentile)return 0;
  const statsOnly=!links.length||links.includes(null);
  const ids=rows.map(r=>typeof r.artifactId==='string'||Number.isSafeInteger(r.artifactId)?String(r.artifactId):'');
  if(statsOnly&&(new Set(ids).size!==10||ids.some(id=>!id.trim()||id.length>150)))return 0;
  const incoming=statsRecord(game,{...game,links,rounds:rows},statsOnly).rounds.map((r,i)=>!links[i]?
    {round:i+1,url:null,museum:null,museumId:null,artifactId:ids[i],...r}:museumRound(r,links[i],i));
  const before=JSON.stringify(game);
  if(game.rounds.length){
    if(!sameRounds(game.rounds,incoming)||statsOnly&&game.rounds.some((r,i)=>!r.url&&r.artifactId!==ids[i]))return 0;
    mergeAnswers(game.rounds,incoming);
  }else game.rounds=incoming;
  if(before===JSON.stringify(game))return 0;
  if(!save)return 1;
  if(date>=todayISO())return 0;
  const content=encodeGame(JSON.stringify(game,null,2)+'\n');
  const saved=await github(path,{method:'PUT',body:JSON.stringify({branch:'main',sha:file.sha,content,message:'Add missing game details for '+date})});
  if(!saved.ok)throw Error();
  rememberGame(game);
  return 1;
}
function rememberGame(record){
  const {date,score,tiles,percentile:pct}=record;
  savedScores.set(date,{date,score,tiles,pct});
  if(record.rounds.length===10)archivedDays.add(date);
}
// Chunk large map records to avoid the browser's argument count limit.
function encodeGame(json){
  const bytes=new TextEncoder().encode(json);
  let str='';
  for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(str);
}
let recoverable=[],includeMissing=false;
$('include-new').addEventListener('change',()=>{
  recoverable=[];
  $('save-recovered').hidden=true;
  setAddStatus('Check past games again to preview this selection.');
});
async function checkHistory(save){
  if(capturing||saving||(save&&!githubToken))return;
  saving=true;
  updatePreview();
  $('archive-warning').textContent='';
  $('save-recovered').hidden=true;
  setAddStatus('Checking saved game history...');
  let count=0,failed=0;
  try{
    if(!save)includeMissing=$('include-new').checked;
    const scan=save?null:await captureLinks({date:'scan',history:true});
    const dates=save?recoverable:scan?.dates;
    const compact=scan?.compact||[];
    if(!Array.isArray(dates))return setAddStatus('Open Anthropeum in this browser and reload the extension to check past games.','bad');
    const past=[...new Set(dates.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<todayISO()))];
    recoverable=[];
    const summary='Found '+past.length+' past games in this browser. '+compact.length+' compact records'+
      (compact.length?' dating back to '+compact[0]:'')+'. ';
    if(!githubToken)return setAddStatus(summary+'Connect GitHub to compare these games to saved scorecards. Nothing saved.','good');
    for(const date of past){
      if(save&&count)await new Promise(resolve=>setTimeout(resolve,1100));
      setAddStatus((save?'Saving ':'Checking ')+date+'...');
      try{
        if(await recoverDay(date,save,includeMissing)){
          count++;
          if(!save)recoverable.push(date);
        }
      }catch{failed++}
    }
    $('save-recovered').hidden=!recoverable.length;
    $('save-recovered').textContent='Save changes for '+count+(count===1?' game':' games');
    if(save&&count)refreshSavedScores();
    const added=recoverable.filter(date=>!savedScores.has(date));
    const projection=added.length?' '+added.length+' new date'+(added.length===1?'':'s')+
      (added.length<=6?' ('+added.join(', ')+')':'')+'. Projected longest streak: '+
      streakForDates([...savedScores.keys(),...added])+' days.':'';
    const report=save?'Updated '+count+' of '+past.length+' games.'+(count?' Scores refreshed. Archive and Study update after GitHub rebuilds the indexes.':''):
      summary+
      (count?count+' games can be saved or updated, including public guess coordinates.':'No recoverable additions found.')+projection+' Nothing saved.';
    setAddStatus(report+(failed?' Could not check or update '+failed+' games.':'')+(includeMissing?' Missing games will have no finish until you paste a matching card.':' Only matching saved games are included.'),failed?'bad':'good');
  }finally{saving=false;updatePreview()}
}
$('recover-games').addEventListener('click',()=>checkHistory(false));
$('save-recovered').addEventListener('click',()=>checkHistory(true));

$('score-form').addEventListener('submit', async e => {
  e.preventDefault();
  if (capturing || saving || !githubToken) return updatePreview();
  const text = $('score-input').value;
  let game;
  if (!text.trim() && automatic()) {
    const date = todayISO();
    capturing = true;
    updatePreview();
    $('archive-warning').textContent = '';
    setAddStatus('Reading today’s completed game...');
    try {
      game = autoGame(await captureLinks({date}), date);
    } catch { game = {error:'stats'}; }
    finally { capturing = false; setAddStatus(''); }
    if (game.error) { archiveWarning(game.error,false); return updatePreview(); }
  } else game = submission(text);


  if (game.error) return updatePreview();
  saving=true;
  updatePreview();
  $('archive-warning').textContent='';
  try {
    setAddStatus('Checking GitHub...');
    const path='/contents/data/'+gamePath(game.date);
    const current=await github(path+'?ref=main');
    if(!current.ok&&current.status!==404)return setAddStatus(explainGithubFailure(current.status),'bad');
    const file=current.ok?await current.json():null;
    let record={version:1,date:game.date,score:game.score,percentile:game.pct,
      tiles:game.tiles,scorecard:game.scorecard,vsAverage:null,rounds:[]};
    let previous;
    if(file){
      const bytes=Uint8Array.from(atob(file.content),c=>c.charCodeAt(0));
      record=JSON.parse(new TextDecoder().decode(bytes));
      previous=JSON.stringify(record);
      const upgrade=record.scorecard===null&&record.percentile===null&&record.rounds?.length===10;
      if(upgrade){
        record.scorecard=game.scorecard;
        record.percentile=game.pct;
      }
      const original=parseShareText(record.scorecard);
      if(!file.sha||record.version!==1||record.date!==game.date||record.score!==game.score||
         record.tiles!==game.tiles||original.date!==record.date||original.pct!==record.percentile||
         original.tiles!==record.tiles||original.score!==record.score||!Array.isArray(record.rounds)||
         (!game.capture&&record.percentile!==game.pct))return archiveWarning('conflict',false);
      if(!upgrade&&!canArchive(game.date)){
        return setAddStatus('Already saved on GitHub. Nothing changed.','good');
      }
    }else if(game.retry){
      return setAddStatus('The saved game could not be confirmed. Refresh and retry.','bad');
    }

    let warning=null;
    if(canArchive(game.date)){
      setAddStatus('Checking round details...');
      const result=game.capture??await captureLinks(game);
      if(!result?.rounds)warning=result||'extension';
      else{
        try{
          const incoming=statsRecord(game,result);
          const rounds=incoming.rounds.map((r,i)=>museumRound(r,incoming.links[i],i));
          if(record.rounds.length){
            if(!sameRounds(record.rounds,rounds))return archiveWarning('conflict',false);
            mergeAnswers(record.rounds,rounds);
            // Never replace original comparisons as community averages change.
            record.rounds.forEach((r,i)=>{r.vsAverage??=rounds[i].vsAverage});
          }else record.rounds=rounds;
          record.vsAverage??=incoming.vsAverage;
        }catch{warning='stats'}
      }
    }
    if(file&&warning){setAddStatus('');return archiveWarning(warning)}
    const json=JSON.stringify(record,null,2)+'\n';
    if(previous!==JSON.stringify(record)){
      const content=encodeGame(json);
      const body=JSON.stringify({branch:'main',sha:file?.sha,message:'Save game for '+game.date,content});
      setAddStatus('Saving game...');
      for(let attempt=1;attempt<=3;attempt++){
        const response=await github(path,{method:'PUT',headers:{'Content-Type':'application/json'},body});
        if(response.ok)break;
        if(response.status<500||attempt===3)return setAddStatus(explainGithubFailure(response.status),'bad');
        await new Promise(resolve=>setTimeout(resolve,500*attempt));
      }
    }
    rememberGame(record);
    refreshSavedScores();
    $('score-input').value='';
    if(warning){setAddStatus('');return archiveWarning(warning)}
    const message=previous===JSON.stringify(record)?'Already saved on GitHub. Nothing changed.':!record.rounds.length?'Scorecard saved.':complete(record)?
      'Scorecard and ten rounds saved.':'Scorecard and ten rounds saved. Some comparisons are unavailable. Retry today.';
    setAddStatus(message+' '+(record.rounds.length?coverage(record.rounds):'')+' Archive and Study update after GitHub rebuilds the indexes.','good');
  }catch{
    setAddStatus('Could not confirm the game on GitHub. Check the connection and retry.','bad');
  }finally{
    saving=false;
    updatePreview();
  }
});

function complete(game){
  return game.rounds.length===10&&game.vsAverage!=null&&game.rounds.every(r=>r.vsAverage!=null);
}
function museumRound(row,url,i){
  const met=url.startsWith('https://www.metmuseum.org/');
  const id=url.split('/').pop();
  return {round:i+1,museum:met?'met':'cleveland',museumId:met?Number(id):id,url,...row};
}
function sameRounds(prior,next){
  return prior.length===10&&prior.every((a,i)=>{
    const b=next[i];
    return ['round','url','museum','museumId','score','locationScore','timeScore','distanceKm','yearError']
      .every(k=>a[k]===b[k])&&['lat','lng','year'].every(k=>a.guess[k]===b.guess[k]);
  });
}

$('token-forget').addEventListener('click', () => {
  githubToken=null;
  try {localStorage.removeItem(TOKEN_KEY)}catch{}
  setTokenStatus('Token removed from this browser. Revoke it in GitHub settings to disable it completely.');
  showTokenState();
});
