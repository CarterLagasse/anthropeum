'use strict';
const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const local=['localhost','127.0.0.1'].includes(location.hostname);
const rawRepo='https://raw.githubusercontent.com/CarterLagasse/anthropeum/main/data/';
async function read(path){
  // Bot commits may update main before the Pages copy refreshes.
  const live=location.protocol==='file:'||location.hostname==='carterlagasse.github.io';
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
async function readGame(day){
  const game=await read(gamePath(day));
  if(game.date!==day||game.version!==1||game.rounds.length!==10||
     !game.rounds.every((row,i)=>row.round===i+1))throw Error('Invalid game');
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
