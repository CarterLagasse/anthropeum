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
    if(local&&new URLSearchParams(location.search).get('demo')==='territories'){
      return previewTerritories();
    }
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
        if(!game.links.every(link=>link===null))game.links=museumLinks(game.links);
        games.set(day,game);
      }catch{}
    });
    const rows=days.flatMap(day=>{
      const g=games.get(day);
      return g?g.links.map((link,i)=>({...g.rounds?.[i],day,link})):[];
    });
    if(!rows.length)throw Error();
    // The one-time backfill has a small catalog snapshot. Only new links
    // need live requests. Gallery images still come directly from the museum.
    const catalog=await read('reference/historical-met.json').catch(()=>({}));
    const meta=new Map();
    for(const r of rows){
      const entry=r.museum==='met'&&catalog[r.museumId];
      if(entry)meta.set(r.link,entry);
    }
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
    const links=uniq(rows.map(r=>r.link).filter(link=>link&&!meta.has(link)));
    $('note').textContent='Loading museum details for '+links.length+' records…';
    if(links.length)update();
    let loaded=0;
    await pool(links,async link=>{meta.set(link,await museum(link));$('note').textContent='Museum details · '+(++loaded)+' / '+links.length});
    update();
    const missing=data.filter(r=>r.link&&r.name==='Museum record').length;
    const unlinked=rows.filter(r=>!r.link).length;
    $('note').textContent=(requested&&!games.has(requested)?'Requested game unavailable. Showing all dates. ':'')+games.size+' game'+(games.size===1?'':'s')+' · '+rows.length+' artifacts'+
      (unlinked?' · '+unlinked+' rounds without museum links':'')+(missing?' · '+missing+' missing museum details':'')+(games.size<days.length?' · '+(days.length-games.size)+' games unavailable':'');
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

// Local-only rendering check. No game records are loaded in this mode.
function previewTerritories(){
  const samples=[
    ['Brazil',5000,-52,-12],['Algeria',3900,8,42],
    ['Mongolia',2350,79,35],['Australia',900,90,10]
  ];
  data=samples.map(([name,locationScore,lng,lat],i)=>{
    const country=countries.get(name.toLowerCase());
    const ring=country.rings.reduce((a,b)=>a.length>b.length?a:b);
    const outline=[ring.map(([x,y])=>Math.round(x*100)+','+Math.round(y*100)).join(' ')];
    const [x,y]=ring.reduce((a,b)=>Math.hypot(a[0]-lng,a[1]-lat)<Math.hypot(b[0]-lng,b[1]-lat)?a:b);
    const rad=Math.PI/180;
    const km=12742*Math.asin(Math.sqrt(Math.sin((lat-y)*rad/2)**2+Math.cos(lat*rad)*Math.cos(y*rad)*Math.sin((lng-x)*rad/2)**2));
    const answer={polity:name,outline,inside:i===0};
    if(i)answer.pin={lng:x,lat:y};
    return enrich({day:'Demo',score:locationScore+3000,timeScore:3000,locationScore,answer,
      guess:{lng,lat,year:1000},distanceKm:i?km:0},{title:'Sample '+(i+1),country:name});
  });
  $('note').textContent='Local territory demo · Sample scores and modern borders. No personal games or daily answers.';
  filters();
  $('mode').value='day';
  filterOptions();
  document.querySelector('main').hidden=false;
  draw();
}
init();
