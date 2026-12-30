// Runs on the completed scoreboard when the dashboard requests links.
async function collectLinks(expected) {
  if (location.origin !== 'https://anthropeum.com') return 'access';
  // Only keep factual fields from completed results. Never return the artifact object.
  function longitude(lng){
    return Number.isFinite(lng)&&Math.abs(lng)>180 ? ((lng+180)%360+360)%360-180 : lng;
  }
  function savedRounds() {
    let played;
    try { played = JSON.parse(localStorage.getItem('anthropeum:played:v2:' + expected.date)); }
    catch { return null; }
    if (played?.dayId !== expected.date || !Array.isArray(played.results) || played.results.length !== 10) return null;
    const label = value => typeof value === 'string' && value.trim().length <= 200 ? value.trim() || null : null;
    return played.results.map((r,i) => {
      const a = r.artifact ?? played.artifacts?.[i] ?? {};
      const answer = {
        polity:label(a.civilization?.polity), culture:label(a.culture),
        inside:typeof r.inPolygon === 'boolean' ? r.inPolygon : null,
        beginYear:Number.isInteger(a.beginYear) ? a.beginYear : null,
        endYear:Number.isInteger(a.endYear) ? a.endYear : null
      };
      return {
        score:r.totalScore, locationScore:r.geoScore, timeScore:r.timeScore,
        distanceKm:r.distanceKm, yearError:r.yearError,
        guess:{lat:r.guess?.lat, lng:longitude(r.guess?.lng), year:r.guess?.year},
        artifactId:a.id, vsAverage:null, answer
      };
    });
  }
  if (expected?.history) {
    const full=savedRounds();
    if(full)return full;
    try{
      const day=JSON.parse(localStorage.getItem('anthropeum:archive:v1'))?.[expected.date];
      if(day?.dayId!==expected.date||!Array.isArray(day.rounds)||day.rounds.length!==10||
         day.rounds.reduce((sum,r)=>sum+r.total,0)!==day.total)return null;
      return day.rounds.map(r=>({
        artifactId:r.id,score:r.total,locationScore:r.geo,timeScore:r.time,
        distanceKm:r.distanceKm,yearError:r.yearError,vsAverage:null,
        guess:{lat:r.guess.lat,lng:longitude(r.guess.lng),year:r.guess.year},
        answer:{inside:r.inPolygon}
      }));
    }catch{return null}
  }

  // Derive display-only rings from the selected map. Never request territory
  // files or retain features, source properties, or full-resolution geometry.
  function displayOutline(collection){
    try{
      const polygons=[];
      for(const {geometry:g} of collection.features){
        if(g?.type==='Polygon')polygons.push(g.coordinates);
        if(g?.type==='MultiPolygon')for(const polygon of g.coordinates)polygons.push(polygon);
      }
      // Snap to progressively coarser grids, preserving exterior/hole grouping.
      for(const step of [0.02,0.05,0.1,0.25,0.5,1]){
        const result=[];
        let size=0;
        for(const polygon of polygons){
          const rings=[];
          for(const ring of polygon){
            const points=[];
            let last;
            for(const [x,y] of ring){
              if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>180||Math.abs(y)>90)return;
              const point=Math.round(x/step)*Math.round(step*100)+','+Math.round(y/step)*Math.round(step*100);
              if(point!==last)points.push(point);
              last=point;
            }
            if(points[0]===points.at(-1))points.pop();
            if(new Set(points).size<3){
              if(!rings.length)break;
              continue;
            }
            rings.push(points.join(' '));
          }
          if(rings.length){
            const packed=rings.join(';');
            size+=packed.length;
            result.push(packed);
          }
          if(size>20000)break;
        }
        if(result.length&&result.length<=200&&size<=20000)return result;
      }
    }catch{ /* An unsupported rendering should not prevent score capture. */ }
  }

  // Results Atlas supplies a truthPin to the rendered map. Match both the
  // selected review and the original guess before accepting a render.
  function renderedPin(panel,round,index) {
    const nodes = [panel, document.querySelector('.maplibregl-map, .leaflet-container')];
    for (const node of nodes) {
      if (!node) continue;
      const key = Object.keys(node).find(k=>k.startsWith('__reactFiber$'));
      if (!key) continue;
      for (let f=node[key]; f; f=f.return) {
        for (const props of [f.memoizedProps,f.alternate?.memoizedProps]) {
          const map = props?.map?.props ?? props;
          const pin = map?.review?.pin, point = map?.truthPin;
          if (pin?.n !== index+1 || pin.score !== round.score ||
              pin.guess?.lat !== round.guess.lat || longitude(pin.guess?.lng) !== round.guess.lng ||
              map.answerInfo?.distanceKm !== round.distanceKm) continue;
          if(!round.answer.outline){
            const outline=displayOutline(pin.civilization||map.civilization);
            if(outline)round.answer.outline=outline;
          }
          if (Number.isFinite(point?.lat) && Number.isFinite(point.lng))
            return {lat:point.lat,lng:longitude(point.lng)};
        }
      }
    }
  }
  // The classic scoreboard has an accordion per round. Results Atlas
  // (both rail and filmstrip) reuses a single panel for numbered tabs.
  const classic = [...document.querySelectorAll('button.end-round')];
  const atlas = classic.length !== 10;
  const tab = i => document.getElementById('ra-tab-' + i);
  const rows = atlas ? Array.from({length:10}, (_, i) => tab(i+1)) : classic;
  if (atlas && (!tab(0) || rows.some(row => !row) || tab(11))) return 'rounds';
  let summary;
  if (expected) {
    const number = text => Number(text?.replace(/\D/g, '') || NaN);
    const scores = rows.map(row => {
      if (!atlas) return number(row.querySelector('.end-round-score')?.textContent);
      // Only the final points field is relevant. Titles may contain dates and commas.
      const points = row.getAttribute('aria-label')?.split(', ').pop().match(/^(\d[\d,.\s']*)\s+points$/i);
      return number(points?.[1]);
    });
    const sum = scores.reduce((a,b) => a+b,0);
    if (scores.some(n => !Number.isInteger(n) || n > 10000)) return 'scores';
    if (!atlas && number(document.querySelector('.end-total')?.textContent) !== sum) return 'scores';
    const tiles = scores.map(n => n >= 9000 ? 'B' : n >= 6000 ? 'G' : n >= 3000 ? 'Y' : 'R').join('');
    if (expected.score != null && (sum !== expected.score || tiles !== expected.tiles)) return 'mismatch';
    if (expected.stats) {
      const rounds = savedRounds();
      if (!rounds || rounds.some((r,i)=>r.score !== scores[i])) return 'stats';
      summary = {date:expected.date, score:sum, tiles, rounds, pct:null, vsAverage:null};
    }
  }
  const expanded = row => row.getAttribute('aria-expanded') === 'true';
  const selected = row => row.getAttribute('aria-selected') === 'true';
  const previous = atlas ? [tab(0), ...rows].find(selected) : rows.find(expanded);
  if (atlas && !previous) return 'panels';
  function museumLink(href) {
    let url;
    try { url = new URL(href); } catch { return null; }
    if (!['https:','http:'].includes(url.protocol) || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^www\./,'');
    const path = url.pathname.replace(/\/$/,'');
    if (host === 'metmuseum.org' && /^\/art\/collection\/search\/[1-9]\d{0,9}$/.test(path))
      return 'https://www.metmuseum.org' + path;
    if (host === 'clevelandart.org' && /^\/art\/[a-zA-Z0-9][\w.-]*$/.test(path))
      return 'https://www.clevelandart.org' + path;
    return null;
  }
  const links = [];
  try {
    if (summary) {
      if (atlas && !selected(tab(0))) tab(0).click();
      const wait = () => new Promise(resolve => setTimeout(resolve,80));
      let toggle, opened=false;
      try {
        const deadline = Date.now()+4000;
        for (let n=0;n<50 && Date.now()<deadline;n++) {
          await Promise.resolve();
          const dist = document.querySelector(atlas ? '.ra-dist-line' : '.end-dist-line');
          const pct = dist?.textContent.match(/top\s+(\d+)%/i);
          if (pct) summary.pct = +pct[1];
          if (atlas) {
            toggle = document.querySelector('.pr-toggle');
            if (toggle && !expanded(toggle) && !opened) {
              toggle.click();
              opened=true;
              await Promise.resolve();
            }
            const stats = [...document.querySelectorAll('#pr-list .pr-row')];
            if (stats.length === 10 && stats.every((row,i) =>
                Number(row.querySelector('.pr-score')?.textContent.replace(/\D/g,'')) === summary.rounds[i].score)) {
              stats.forEach((row,i) => {
                const delta = row.querySelector('.pr-delta')?.textContent.match(/([+\u2212\u00b1-])\s*([\d,.'\s]+)$/);
                if (delta) summary.rounds[i].vsAverage = (delta[1]==='+' ? 1 : -1)*Number(delta[2].replace(/\D/g,''));
              });
              const avg = document.querySelector('.pr-lede')?.textContent.match(/average day of\s+([\d,.'\s]+)/i);
              if (avg) summary.vsAverage = summary.score - Number(avg[1].replace(/\D/g,''));
            }
          }
          if (summary.pct !== null && (!atlas || (summary.vsAverage !== null &&
              summary.rounds.every(r => r.vsAverage !== null)))) break;
          await wait();
        }
      } finally {
        if (opened && toggle && expanded(toggle)) toggle.click();
      }
    }
    for (let i = 0; i < rows.length; i++) {
      const row = atlas ? tab(i+1) : rows[i];
      if (!row?.isConnected) return 'panels';
      if (!(atlas ? selected(row) : expanded(row))) row.click();
      let href, more, panelFound=false, reason='no-anchor';
      const deadline = Date.now()+2500;
      // React often commits during the next microtask. Background timers may be throttled.
      await Promise.resolve();
      for (let attempt=0; attempt<60 && Date.now()<deadline; attempt++) {
        if (attempt) await new Promise(resolve => setTimeout(resolve, 40));
        const panel = atlas ? document.getElementById('ra-panel') : row.nextElementSibling;
        if (atlas) {
          if (!selected(row) || panel?.getAttribute('aria-labelledby') !== row.id) continue;
        } else if (!expanded(row) || !panel?.matches('.end-round-details')) continue;
        panelFound=true;
        const anchors = [...panel.querySelectorAll('a[href]')];
        if (anchors.length) reason = 'unrecognized';
        href = anchors.map(a => museumLink(a.href)).find(Boolean);
        if (href) {
          const r=summary?.rounds[i];
          if (atlas && r) {
            const point=renderedPin(panel,r,i);
            if (point&&r.answer.inside===false&&r.distanceKm>0) r.answer.pin=point;
            if ((!r.answer.outline||(!point&&r.answer.inside===false)) && attempt<3 && Date.now()<deadline-1950) continue;
          }
          break;
        }
        // Only the reveal control for this round, never the external museum link.
        if (!more) {
          const toggle = panel.querySelector('button.reveal-more-link[aria-controls="reveal-more"][aria-expanded="false"]');
          if (toggle) {
            more = toggle;
            toggle.click();
          }
        }
      }
      if (more?.isConnected && more.getAttribute('aria-expanded') === 'true') more.click();
      if (!href) return panelFound ? {code:'links',round:i+1,reason} : 'panels';
      links.push(href);
    }
    if (new Set(links).size !== 10) return 'duplicates';
    return summary ? {...summary, links} : links;
  } finally {
    if (atlas) {
      const original = document.getElementById(previous.id);
      if (original && !selected(original)) original.click();
    } else {
      const current = rows.find(expanded);
      if (current !== previous) (previous || current)?.click();
    }
  }
}

async function archiveScore({date, score, tiles, stats}) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || (!(stats && score == null) && (!Number.isInteger(score) ||
      score < 0 || score > 100000 || !/^[BGYR]{10}$/.test(tiles)))) return 'invalid';
  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  if (date !== today) return 'not-today';
  const tabs = await chrome.tabs.query({url:'https://anthropeum.com/*'});
  if (!tabs.length) return 'no-tab';
  // Prefer diagnostics from a matching scoreboard over unrelated open tabs.
  const priority = ['access','rounds','scores','mismatch','stats','panels','links','duplicates'];
  let failure = 'access';
  for (const tab of tabs) {
    try {
      const [{result}] = await chrome.scripting.executeScript({
        target:{tabId:tab.id}, world:'MAIN', func:collectLinks, args:[{score, tiles, date, stats}]
      });
      if (result?.rounds || Array.isArray(result)) return result;
      if (priority.indexOf(result?.code || result) > priority.indexOf(failure?.code || failure)) failure = result;
    } catch { /* Tab was closed or inaccessible. */ }
  }
  return failure;
}

function storedDates(today){
  if(location.origin!=='https://anthropeum.com')return null;
  const dates=[];
  for(let i=0;i<localStorage.length;i++){
    const match=/^anthropeum:played:v2:(\d{4}-\d\d-\d\d)$/.exec(localStorage.key(i));
    if(match&&match[1]<today)dates.push(match[1]);
  }
  let compact=[];
  try{
    const records=JSON.parse(localStorage.getItem('anthropeum:archive:v1')||'{}');
    compact=Object.keys(records).filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&d<today&&
      records[d]?.dayId===d&&records[d]?.rounds?.length===10);
  }catch{ /* Full records may still be available. */ }
  return {dates:[...new Set([...dates,...compact])].sort().reverse(),compact:compact.sort()};
}

async function pastRounds(date) {
  const now=new Date();
  const today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const scan=date==='scan';
  if (!scan && (!/^\d{4}-\d\d-\d\d$/.test(date) || date>=today)) return null;
  for(const tab of await chrome.tabs.query({url:'https://anthropeum.com/*'})){
    try{
      const [{result}]=await chrome.scripting.executeScript({
        target:{tabId:tab.id},func:scan?storedDates:collectLinks,args:scan?[today]:[{date,history:true}]
      });
      if(result) return result;
    }catch{ /* Try another game tab. */ }
  }
  return null;
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id ||
      !sender.tab || sender.frameId !== 0) return;
  if(!['past-rounds','archive-score'].includes(message.type))return;
  chrome.storage.local.get('tracker').then(({tracker})=>{
    const url=new URL(sender.url);
    if(!tracker||![tracker,tracker+'index.html'].includes(url.origin+url.pathname))return null;
    return message.type==='past-rounds'?pastRounds(message.date):archiveScore(message);
  }).then(respond,()=>respond(null));
  return true;
});
