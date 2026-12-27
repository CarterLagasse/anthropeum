'use strict';
const total=(a,f)=>a.reduce((n,r)=>n+f(r),0);
const avg=(a,k)=>{const b=a.filter(r=>Number.isFinite(r[k]));return total(b,r=>r[k])/b.length};
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
const group=(a,f)=>{const m=new Map();for(const r of a){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
const uniq=a=>[...new Set(a)].sort();
const unknown='Unassigned';
let reveal=local;
async function pool(items,work){
  const queue=items.values();
  await Promise.all(Array.from({length:5},async()=>{for(const item of queue)await work(item)}));
}
async function init(){
  try{
    const [index,...refs]=await Promise.all([read('generated/dates.json'),
      ...['regions','cultures','mediums','eras'].map(name=>read('reference/'+name+'.json'))]);
    configureGeography(...refs);
    const requested=new URLSearchParams(location.search).get('date');
    const days=uniq(index.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d)&&(d<today||d===today&&reveal))).reverse();
    $('reveal').hidden=reveal||!index.includes(today);
    $('reveal').onclick=()=>{reveal=true;init()};
    if(requested===today&&!reveal&&index.includes(today)){
      $('note').textContent="Reveal today\u2019s collection to open this game.";
      return;
    }
    if(!days.length){$('note').textContent='No visible games yet.';return}
    const games=new Map();
    await pool(days,async day=>{
      try{
        const game=await readGame(day);
        game.links=museumLinks(game.links);
        games.set(day,game);
      }catch{}
    });
    const rows=days.flatMap(day=>{
      const g=games.get(day);
      return g?g.links.map((link,i)=>({...g.rounds?.[i],day,link})):[];
    });
    if(!rows.length)throw Error();
    const meta=new Map();
    const update=()=>{
      data=rows.map(r=>enrich(r,meta.get(r.link)||{}));
      filters();
      if(games.has(requested)){
        $('mode').value='day';
        filterOptions();
        $('filter-value').value=requested;
      }
      document.querySelector('main').hidden=false;draw();
    };
    const links=uniq(rows.map(r=>r.link));
    $('note').textContent='Loading museum details for '+links.length+' records…';
    if(links.length>30)update();
    await pool(links,async link=>{meta.set(link,await museum(link));$('note').textContent='Museum details · '+meta.size+' / '+links.length});
    update();
    const missing=data.filter(r=>r.name==='Museum record').length;
    $('note').textContent=(requested&&!games.has(requested)?'Requested game unavailable. Showing all dates. ':'')+games.size+' game'+(games.size===1?'':'s')+' · '+rows.length+' artifacts'+
      (missing?' · '+missing+' missing museum details':'')+(games.size<days.length?' · '+(days.length-games.size)+' games unavailable':'');
  }catch{$('note').textContent='Could not load the archive. Refresh to retry.'}
}

function draw(){
  const base=filtered();
  if(location.hash==="#study")return drawStudy(base);
  const rows=selection?base.filter(r=>geoKey(r)===selection):base;
  const scored=rows.filter(r=>Number.isFinite(r.score));
  $('totals').innerHTML=[['Artifacts',rows.length,scored.length+' scored'],['Avg. score',points(avg(rows,'score')),'out of 10,000'],
    ['Location',points(avg(rows,'locationScore'),5000),'out of 5,000'],['Time',points(avg(rows,'timeScore'),5000),'out of 5,000'],
    ['Perfect rounds',scored.filter(r=>r.score===10000).length,pct(scored.filter(r=>r.score===10000).length,scored.length)+' of scored artifacts']]
    .map(([title,v,sub])=>'<div><small>'+title+'</small><div class="big">'+v+'</div><small>'+sub+'</small></div>').join('');
  map(base,rows);panel(rows);
}
init();
