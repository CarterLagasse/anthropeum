'use strict';
const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const local=['localhost','127.0.0.1'].includes(location.hostname);
const trackerRepo=globalThis.TRACKER?.repository||'';
const [trackerOwner,trackerName]=trackerRepo.split('/');
const hostedTracker=location.protocol==='https:' &&
  location.hostname===trackerOwner.toLowerCase()+'.github.io' &&
  location.pathname?.startsWith('/'+trackerName+'/');
// Branch-based Pages initially serves the upstream checkout at the fork's URL.
if(!hostedTracker && trackerRepo && trackerRepo===globalThis.TRACKER.upstream &&
   location.protocol==='https:' && /^[a-z0-9-]+\.github\.io$/.test(location.hostname) &&
   /^\/[\w.-]+\/(?:(?:index|archive|collection)\.html)?$/.test(location.pathname)){
  location.replace('assets/setup/index.html');
}
const rawRepo='https://raw.githubusercontent.com/'+trackerRepo+'/main/data/';
async function read(path){
  // Bot commits may update main before the Pages copy refreshes.
  if(!local&&!hostedTracker&&location.protocol!=='file:')throw Error('Initialize this score tracker first');
  const live=hostedTracker||location.protocol==='file:';
  const bases=live?[rawRepo,'data/']:['data/'];
  for(const base of bases){
    try{
      const response=await fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(response.ok)return await response.json();
    }catch{ /* Try the deployed copy if the live repository is unavailable. */ }
  }
  throw Error('Game data unavailable');
}
function gamePath(day){
  if(!/^\d{4}-\d\d-\d\d$/.test(day))throw Error('Invalid game date');
  return 'games/'+day.slice(0,4)+'/'+day+'.json';
}
// Compact history carries numeric object IDs but no museum URLs. Verify
// membership before linking, and never override a link from the scoreboard.
let metDirectory;
async function resolveMuseumIds(rounds){
  const candidates=rounds.filter(r=>r.url===null && /^[1-9]\d{0,9}$/.test(r.artifactId));
  if(!candidates.length)return;
  const bits=await (metDirectory??=read('reference/met-ids.json').catch(()=>null));
  if(typeof bits!=='string')return;
  const used=new Set(rounds.filter(r=>r.museum==='met').map(r=>r.museumId));
  for(const row of candidates){
    const id=Number(row.artifactId),offset=Math.floor(id/8)*2;
    if(used.has(id)||!(parseInt(bits.slice(offset,offset+2),16)&(1<<(id%8))))continue;
    row.museum='met';
    row.museumId=id;
    row.url='https://www.metmuseum.org/art/collection/search/'+id;
    delete row.artifactId;
    used.add(id);
  }
}
async function readGame(day){
  const game=await read(gamePath(day));
  if(game.date!==day||game.version!==1||game.rounds.length!==10||
     !game.rounds.every((row,i)=>row.round===i+1))throw Error('Invalid game');
  await resolveMuseumIds(game.rounds);
  return {...game,links:game.rounds.map(row=>row.url)};
}

function gamePlace(row){
  return row.answer?.polity || row.answer?.culture || '';
}
function gamePeriod(row){
  const {beginYear:a,endYear:b}=row.answer||{};
  if(!Number.isInteger(a)||!Number.isInteger(b))return '';
  const label=y=>y<0?(-y)+' BCE':y+' CE';
  return a===b?label(a):label(a)+' – '+label(b);
}

function validOutline(outline){
  if(!Array.isArray(outline)||!outline.length||outline.length>200)return false;
  let size=0;
  return outline.every(poly=>typeof poly==='string'&&(size+=poly.length)<=20000&&poly.split(';').every(ring=>{
    const points=ring.split(' ');
    return points.length>=3&&points.every(pair=>{
      if(!/^-?\d{1,5},-?\d{1,4}$/.test(pair))return false;
      const [x,y]=pair.split(',').map(Number);
      return Math.abs(x)<=18000&&Math.abs(y)<=9000;
    });
  }));
}
