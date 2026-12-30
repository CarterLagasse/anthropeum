'use strict';
const demo=location.hash==='#preview';
const samples=['Cloud jar','Reed flask','Sun bowl','Ripple vase','Petal cup','Lantern urn','Rain vessel','Dune flask','Star pitcher','Tide bowl'].map((name,i)=>({
  round:i+1,name,year:[880,1230,420,1560,690,1140,1860,350,1670,950][i],
  place:['Westmere','Vale of Ferns','Lark Island','Port Amber','Nacre Bay'][i%5],
  description:['A band of fine lines circles the shoulder of this narrow vessel.','A painted rim frames a repeating pattern of waves.','A shallow foot supports a rounded body with a glazed finish.'][i%3]
})).map(a=>({...a,date:a.year+' CE'}));
function illustration(i){
  const color=['#47666b','#ac603c','#56648b','#88673b','#5d7255'][i%5];
  const w=[45,27,61,40,54][i%5], neck=[20,12,56,16,44][i%5], y=[33,22,76,27,63][i%5];
  const path='M-'+neck+' '+y+' Q-10 68 -'+w+' 85 Q-'+(w+8)+' 124 -23 148 H23 Q'+(w+8)+' 124 '+w+' 85 Q10 68 '+neck+' '+y+'Z';
  return `<svg viewBox="0 0 300 175" aria-hidden="true"><defs><clipPath id="v${i}"><path d="${path}"/></clipPath></defs><ellipse cx="150" cy="150" rx="54" ry="5" fill="#362716" opacity=".13"/><g transform="translate(150 0)"><path d="${path}" fill="${color}"/><g clip-path="url(#v${i})"><path d="M-75 93H75M-75 116H75" stroke="#f3dcad" stroke-width="3"/><path d="M-70 111 ${'l10 -13 10 13 '.repeat(7)}" fill="none" stroke="#f3dcad" stroke-width="2"/><ellipse cx="34" cy="93" rx="29" ry="84" opacity=".12"/></g><ellipse cy="${y}" rx="${neck}" ry="4" fill="#47372d" stroke="${color}" stroke-width="4"/></g></svg>`;
}
let fictional=demo;
let view='gallery',records=[],days=[];
let catalogRequest;
function savedCatalog(){
  return catalogRequest??=read('reference/historical-met.json').catch(()=>{catalogRequest=null;return {}});
}
function savedItem(catalog,source,index){
  const obj=source?.startsWith(metBase)&&catalog[source.slice(metBase.length)];
  if(!obj)return null;
  return {source,round:index+1,name:obj.title||obj.objectName||obj.classification||'Museum record',
    place:[obj.region,obj.country].filter(Boolean).join(', ')||obj.culture,
    date:obj.objectDate,year:obj.objectBeginDate,description:obj.medium,preview:true};
}
const requests=new Map(),pending=[];
let active=0;
function fetchRecord(source){
  if(!requests.has(source)){
    requests.set(source,new Promise(resolve=>{
      const start=async()=>{
        active++;
        try{
          const obj=await museum(source);
          if(!obj.objectID)requests.delete(source);
          resolve(obj);
        }finally{active--;pending.shift()?.()}
      };
      if(active<4)start();else pending.push(start);
    }));
  }
  return requests.get(source);
}
const previews=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    previews.unobserve(target);
    const source=target.dataset.source;
    details(source,0).then(({image:url})=>{
      if(!target.isConnected)return;
      if(!url){target.textContent='Open the museum link for images';return}
      const img=new Image();
      img.alt=target.dataset.name;
      img.onload=()=>target.replaceWith(img);
      img.onerror=()=>{target.textContent='Open the museum link for images'};
      img.src=url;
    });
  }
},{rootMargin:'300px'});
function card(a){
  const image=fictional?illustration(a.round-1):!a.source?'':a.preview&&previews?`<div class="preview" data-source="${esc(a.source)}" data-name="${esc(a.name)}">Loading preview…</div>`:!a.image?'<div class="copy">Open the museum link for images</div>':`<img loading="lazy" alt="${esc(a.name)}" src="${esc(a.image)}">`;
  const coords=a.latitude==null?'':` · ${esc(a.latitude)}°, ${esc(a.longitude)}°`;
  const source=/^https:\/\//i.test(a.source)?`<a href="${esc(a.source)}" rel="noreferrer">View museum record ↗</a>`:'';
  const body=`<article>${image}<div class="copy"><div class="meta">${esc(a.place||'Location unknown')}</div><h2>${esc(a.name)}</h2><small>${esc(a.date||'Undated')}${coords}</small><p>${esc(a.description)}</p><small>${a.day?esc(a.day)+' · ':''}${esc(a.attribution)} ${source}</small></div></article>`;
  return view==='timeline'?`<section><h3>${esc(a.date||'Undated')}</h3>${body}</section>`:body;
}
function render(){
  const q=$('search').value.trim().toLowerCase();
  const rows=records.filter(a=>[a.name,a.place,a.date,a.day,a.description].join(' ').toLowerCase().includes(q));
  if(view==='timeline') rows.sort((a,b)=>(a.year??Infinity)-(b.year??Infinity));
  document.querySelectorAll('[data-view]').forEach(b=>{
    b.setAttribute('aria-selected',b.dataset.view===view);
    b.tabIndex=b.dataset.view===view?0:-1;
  });
  $('items').setAttribute('aria-labelledby','tab-'+view);
  $('items').className=view;
  previews?.disconnect();
  $('items').innerHTML=rows.map(card).join('')||(records.length?'<p>No matches. Try another search.</p>':'');
  if(previews)for(const node of $('items').querySelectorAll('.preview'))previews.observe(node);
  $('count').textContent=rows.length+' of '+records.length;
}
let showToday=local;
const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d));
const released=d=>validDate(d)&&(d<today||(d===today&&showToday));
async function details(source,index,saved=null){
  if(source===null)return {source,round:index+1,name:'Unidentified object',description:'Round statistics saved. No verified museum link.'};
  if(!source.startsWith(metBase)){
    return {source,round:index+1,name:'Cleveland Museum of Art',description:source.split('/').pop()};
  }
  const id=source.slice(metBase.length);
  const base={source,round:index+1,name:'Met object '+id};
  try{
    const obj=await fetchRecord(source);
    if(String(obj.objectID)!==id)throw Error();
    const image=obj.isPublicDomain===true&&/^https:\/\/images\.metmuseum\.org\//.test(obj.primaryImageSmall)?obj.primaryImageSmall:'';
    return {...base,name:obj.title||saved?.name||obj.objectName||base.name,date:obj.objectDate,year:obj.objectBeginDate,
      place:[obj.city,obj.region,obj.country].filter(Boolean).join(', ')||obj.culture,
      description:[obj.artistDisplayName,obj.medium,obj.dimensions].filter(Boolean).join(' \u00b7 '),
      attribution:obj.creditLine,image};
  }catch{
    if(saved)return {...saved,preview:false,fromCatalog:true};
    return {...base,unavailable:true,description:'Museum details unavailable. The original link is still available.'};
  }
}
let generation=0;
async function dayLinks(date){
  if(!released(date))throw Error();
  const data=await readGame(date);
  if(data.date!==date)throw Error();
  return {links:museumLinks(data.links),rounds:data.rounds};
}
async function loadAll(run){
  const catalog=await savedCatalog();
  const batches=new Map(),queue=days.values();
  $('note').textContent='Loading archived games…';
  async function worker(){
    for(const day of queue){
      if(run!==generation)return;
      try{
        const {links,rounds}=await dayLinks(day);
        const items=[];
        for(const [i,source] of links.entries()){
          if(run!==generation)return;
          const r=rounds[i],period=gamePeriod(r);
          const item=savedItem(catalog,source,i)??await details(source,i);
          items.push({...item,day,place:gamePlace(r)||item.place,date:period||item.date,
            year:period?r.answer.beginYear:item.year});
        }
        batches.set(day,items);
      }catch{ /* Keep other games visible if a file cannot be read. */ }
    }
  }
  await Promise.all(Array.from({length:5},worker));
  if(run!==generation)return;
  records=days.flatMap(day=>batches.get(day)||[]);
  $('note').textContent=batches.size+' games'+(batches.size<days.length?' · '+(days.length-batches.size)+' unavailable':'');
  render();
}
async function load(){
  const selected=$('day').value,run=++generation;
  const d=selected==='all'&&days.length===1?days[0]:selected;
  records=[];render();
  if(d==='sample'&&demo){
    fictional=true;records=samples;
    $('note').textContent='Design preview \u00b7 All ten objects and places are fictional.';
    render();return;
  }
  if(d==='museum'&&demo){
    fictional=false;
    $('note').textContent='Loading The Met documentation example...';
    const example=await details(metBase+'45734',0);
    if(run!==generation)return;
    records=[example];
    $('note').textContent='API preview \u00b7 One example from The Met documentation, unrelated to game selection.';
    render();return;
  }
  if(d==='all')return loadAll(run);
  if(!released(d))return;
  fictional=false;
  $('note').textContent='Loading museum records...';
  try{
    const {links,rounds}=await dayLinks(d);
    const withGame=(item,i)=>{
      const r=rounds[i],period=gamePeriod(r);
      return {...item,place:gamePlace(r)||item.place,date:period||item.date,
        year:period?r.answer.beginYear:item.year};
    };
    if(run!==generation)return;
    const catalog=await savedCatalog();
    if(run!==generation)return;
    const saved=links.map((source,i)=>savedItem(catalog,source,i));
    records=links.map((source,i)=>saved[i]??{source,round:i+1,name:'Museum record',description:'Loading details...'}).map(withGame);
    render();
    const results=await Promise.all(links.map((source,i)=>details(source,i,saved[i])));
    if(run!==generation)return;
    records=results.map(withGame);
    const cached=records.filter(a=>a.fromCatalog).length;
    const failed=records.filter(a=>a.unavailable).length;
    const unlinked=links.filter(l=>!l).length;
    $('note').textContent='GitHub \u00b7 Museum links'+
      (cached?' · Saved catalog details for '+cached:'')+(unlinked?' · '+unlinked+' unverified museum link':'')+(failed?' \u00b7 '+failed+' records showing links only':'');
    render();
  }catch{if(run===generation)$('note').textContent='Could not load this game.'}
}
function options(dates,selected){
  $('day').replaceChildren();
  if(!demo)$('day').add(new Option('All artifacts','all'));
  dates.forEach(d=>$('day').add(new Option(d==='sample'?'Sample game':d==='museum'?'Live Met example':d,d)));
  $('day').value=selected;
}
async function init(knownDates){
  render();
  try{
    // Older forks indexed compact games only in dates.json.
    const index=knownDates ?? (demo?[]:await read('generated/dates.json'));
    if(!demo&&!showToday&&index.includes(today)){
      const reveal=$('reveal');
      reveal.hidden=false;
      reveal.onclick=async()=>{
        reveal.hidden=true;
        showToday=true;
        $('day').hidden=false;
        $('search').value='';
        await init(index);
      };
    }
    const dates=demo?['sample','museum']:index.filter(released).sort().reverse();
    if(!dates.length){
      $('note').textContent=index.includes(today)?'Today’s game is archived. Reveal it after playing.':'No games archived yet.';
      $('day').hidden=true;
      return;
    }
    const requested=knownDates?today:location.hash.slice(1);
    days=dates;
    options(dates,dates.includes(requested)?requested:demo?dates[0]:'all');
    const download=$('export-links');
    download.hidden=demo;
    download.onclick=async()=>{
      download.disabled=true;
      try{
        const data=[];
        for(const date of dates)data.push({date,links:(await dayLinks(date)).links});
        const file=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
        const a=document.createElement('a');
        a.download='museum-links.json';a.href=URL.createObjectURL(file);a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),10000);
      }catch{$('note').textContent='Download incomplete. Please try again.'}
      finally{download.disabled=false}
    };
    await load();
  }catch{$('note').textContent='Could not load the collection from GitHub.';$('day').hidden=true}
}
const tabs=[...document.querySelectorAll('[data-view]')];
tabs.forEach((b,i)=>{
  b.onclick=()=>{view=b.dataset.view;render()};
  b.onkeydown=e=>{
    const next={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key];
    if(typeof next!=='number')return;
    e.preventDefault();
    tabs[next].focus();
    tabs[next].click();
  };
});
$('search').oninput=render;$('day').onchange=load;init();
