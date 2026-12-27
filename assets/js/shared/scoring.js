'use strict';
const TILE_BY_EMOJI = { '🟦': 'B', '🟩': 'G', '🟨': 'Y', '🟥': 'R' };
const TILE_BAND = { B: [9000, 10000], G: [6000, 8999], Y: [3000, 5999], R: [0, 2999] };
const scoreColors=['var(--red)','var(--yellow)','var(--green)','var(--blue)'];
function tone(colors,v){
  if(!Number.isFinite(v))return 'var(--land)';
  if(colors===scoreColors)return colors[v>=.9?3:v>=.6?2:v>=.3?1:0];
  return colors[Math.min(colors.length-1,Math.floor(Math.max(0,v)*colors.length))];
}
function points(value,max=10000){
  if(!Number.isFinite(value))return fmt(value);
  return '<span class="score" style="--band:'+tone(scoreColors,value/max)+'">'+fmt(value)+'</span>';
}
const tileRow = t => '<span class="tilerow" aria-label="' + t + '">' + [...t].map(c => '<span class="t ' + c + '">' + '</span>').join('') + '</span>';
