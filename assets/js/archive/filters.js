'use strict';
let data=[],selection=null,focus=null,view='Artifacts',sort='Newest first';
let lo,hi;
function filterOptions(){
  const key=$('mode').value, menu=$('filter-value');
  $('routes').hidden=key!=='day';
  if(key==='day')$('layer').value='My guesses';
  else if($('layer').value==='My guesses')$('layer').value='Location score';
  menu.hidden=!key;
  menu.replaceChildren();
  if(!key)return;
  const values=uniq(data.map(r=>r[key]||unknown));
  if(key==='day')values.reverse();
  menu.setAttribute('aria-label',$('mode').selectedOptions[0].textContent);
  menu.replaceChildren(...values.map(v=>new Option(v,v)));
}
function filters(){
  $('mode').value='';
  filterOptions();
  $('mode').onchange=()=>{filterOptions();clear()};
  $('filter-value').onchange=clear;
  const years=data.map(r=>r.year).filter(Number.isFinite);
  lo=years.length?Math.min(...years):-3000;
  hi=years.length?Math.max(...years):2026;
  for(const id of ['start','end']){
    const input=$(id);input.min=lo;input.max=hi;input.value=id==='start'?lo:hi;
    input.oninput=()=>{if(+$('start').value>+$('end').value)$(id==='start'?'end':'start').value=input.value;draw()};
  }
}
function filtered(){
  const a=+$('start').value,b=+$('end').value;
  const bar=$('timeline').style;
  bar.setProperty('--from',100*(a-lo)/(hi-lo||1)+'%');
  bar.setProperty('--to',100*(b-lo)/(hi-lo||1)+'%');
  $('start').style.zIndex=a===hi?'1':'0';
  $('years').textContent=yearLabel(a)+' – '+yearLabel(b);
  const key=$('mode').value, value=$('filter-value').value;
  return data.filter(r=>(!key||value===(r[key]||unknown))&&
    (r.year==null?a===lo&&b===hi:r.year>=a&&r.year<=b));
}
