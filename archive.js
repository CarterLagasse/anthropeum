'use strict';
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=v=>Number.isFinite(v)?Math.round(v).toLocaleString('en-US'):'—';
const total=(a,f)=>a.reduce((n,r)=>n+f(r),0);
const avg=(a,k)=>{const b=a.filter(r=>Number.isFinite(r[k]));return total(b,r=>r[k])/b.length};
const pct=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—';
const group=(a,f)=>{const m=new Map();for(const r of a){const k=f(r);if(!m.has(k))m.set(k,[]);m.get(k).push(r)}return m};
const uniq=a=>[...new Set(a)].sort();
const unknown='Unassigned';
const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
const local=['localhost','127.0.0.1'].includes(location.hostname);
let reveal=local;
const china=world.find(w=>w.name==="People's Republic of China");
if(china)china.name='China';
const countries=new Map(world.map(w=>[w.name.toLowerCase(),w]));
const aliases={usa:'United States of America','united states':'United States of America',england:'United Kingdom',scotland:'United Kingdom',wales:'United Kingdom',britain:'United Kingdom',turkey:'Turkey'};
const areas=[
 [/byzantin|eastern roman/i,'Eastern Mediterranean',[30,39]],
 [/frankish|gaul/i,'Western Europe',[5,48]],
 [/greek|hellenistic/i,'Aegean',[24,38]],
 [/roman|etruscan/i,'Mediterranean',[15,41]],
 [/mesopotami|assyrian|babylon/i,'Mesopotamia',[44,34]],
 [/persian|parthian/i,'Iranian plateau',[54,33]],
 [/maya|aztec|mesoameric/i,'Mesoamerica',[-92,17]],
 [/andean|inca/i,'Andes',[-74,-13]],
 [/korea/i,'Korean Peninsula',[127,38]],
 [/south asia|indian/i,'Southern Asia',[78,22]],
 [/west africa/i,'Western Africa',[-2,11]]
];
function locate(obj){
  for(const key of ['country','region','culture']){
    const raw=obj[key]?.trim();
    if(!raw)continue;
    const name=raw.split(/\s+\(/)[0].toLowerCase();
    const common={chinese:'China',japanese:'Japan',egyptian:'Egypt',french:'France',italian:'Italy',german:'Germany'};
    const country=countries.get((aliases[name]||common[name]||name).toLowerCase());
    if(country)return {country:country.name,region:country.region,point:country.center,
      evidence:key==='country'&&!common[name]?'Museum country':'Inferred from '+key};
  }
  const area=areas.find(([pattern])=>pattern.test([obj.country,obj.region,obj.culture].join(' ')));
  if(area)return {region:area[1],point:area[2],evidence:'Cultural area'};
  return {region:obj.region||obj.culture||unknown,evidence:'Unmapped'};
}
function medium(s){
  for(const [label,re] of [['Ceramics',/porcelain|pottery|ceramic|earthenware|terracotta|stoneware|faience/i],
    ['Textile',/silk|wool|cotton|linen|tapestry/i],['Paint',/oil|tempera|watercolou?r|gouache|paint/i],
    ['Metal',/gold|silver|copper|bronze|metal|iron|steel|brass/i],['Stone',/stone|marble|granite|jasper|agate|onyx|carnelian|jade/i],
    ['Glass',/glass/i],['Wood',/wood|oak/i],['Paper & ink',/paper|ink/i]])if(re.test(s))return label;
  return s?'Other':unknown;
}
const yearLabel=y=>y<0?(-y)+' BCE':y+' CE';
const era=y=>!Number.isFinite(y)?unknown:y< -3000?'Prehistory':y< -500?'Ancient':y<500?'Classical':y<1500?'Medieval':y<1800?'Early modern':y<1900?'19th century':'Modern';
const century=y=>Math.ceil(Math.abs(y)/100)||1;
const period=y=>Number.isFinite(y)?'C'+century(y)+(y<0?' BCE':' CE'):unknown;
function enrich(r,obj){
  const a=obj.objectBeginDate,b=obj.objectEndDate??a;
  const year=Number.isFinite(a)&&Number.isFinite(b)&&(a||b)?Math.round((a+b)/2):null;
  return {...r,...locate(obj),year,era:era(year),century:period(year),medium:medium(obj.medium||obj.classification),
    type:obj.classification?.split('-')[0]||obj.objectName||unknown,name:obj.title||'Museum record',
    date:obj.objectDate||'Undated',culture:obj.culture,material:obj.medium};
}
async function read(path){
  for(const base of local?['collection/']:['https://raw.githubusercontent.com/CarterLagasse/anthropeum/main/collection/','collection/']){
    try{const response=await fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(10000)});
      if(response.ok)return await response.json()}catch{}
  }
  throw Error('Archive unavailable');
}
async function museum(link){
  const id=link.match(/metmuseum\.org\/art\/collection\/search\/(\d+)/)?.[1];
  if(!id)return {};
  for(let n=0;n<2;n++){
    try{
      const res=await fetch('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+id,{signal:AbortSignal.timeout(9000),referrerPolicy:'no-referrer'});
      if(res.ok){const obj=await res.json();if(String(obj.objectID)===id)return obj}
      if(res.status===404)break;
    }catch{}
    if(!n)await new Promise(resolve=>setTimeout(resolve,800));
  }
  return {};
}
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
async function pool(items,work){
  const queue=items.values();
  await Promise.all(Array.from({length:5},async()=>{for(const item of queue)await work(item)}));
}
async function init(){
  try{
    const index=await read('dates.json');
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
        const game=await read(day.slice(0,4)+'/'+day+'.json');
        if(game.date!==day||game.links.length!==10||!game.links.every(x=>/^https:\/\/(?:www\.)?(metmuseum\.org\/art\/collection\/search\/\d+|clevelandart\.org\/art\/[\w.-]+)\/?$/.test(x)))return;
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
        if(!games.get(requested).rounds)$('layer').value='Artifact pins';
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

// Map coordinates use longitude and inverted latitude.
const svg=$('map'),root=[-180,-85,360,150];
let extent=root,drag=null;
const shapes=world.map(w=>w.rings.map(r=>'M'+r.map(([x,y])=>x+','+(-y)).join('L')+'Z').join(''));
const blues=['#c4e5ff','#8bcaf6','#55a8e3','#2879b3','#164a78'];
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
function zoom(z,anchor){
  const [x,y,w,h]=extent,n=Math.min(360,Math.max(12,w*z));
  const [ax,ay]=anchor||[x+w/2,y+h/2];
  extent=[ax+(x-ax)*n/w,ay+(y-ay)*n/w,n,n*150/360];
  position();
}
function position(){
  const [x,y,w,h]=extent;
  extent=[Math.max(-180,Math.min(180-w,x)),Math.max(-90,Math.min(90-h,y)),w,h];
  svg.setAttribute('viewBox',extent.join(' '));
  sizePins();
}
// Keep pin sizes in screen pixels, even when zooming in on nearby objects.
function sizePins(){
  const pins=svg.querySelectorAll?.('.pin');
  if(!pins?.length)return;
  const scale=svg.getScreenCTM()?.a;
  if(scale)for(const pin of pins)pin.setAttribute('transform','scale('+1/scale+')');
}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(sizePins).observe(svg);
function hoverLabel(e){
  return e.target.closest('[data-tip]')?.dataset.tip||'';
}
function at(e){
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
  return [p.x,p.y];
}
function clear(){selection=focus=null;draw()}
function choose(key){
  selection=selection===key?null:key;focus=null;draw();
}
$('clear').onclick=clear;
$('plus').onclick=()=>zoom(.6);$('minus').onclick=()=>zoom(1.65);
$('home').onclick=()=>{extent=root;position()};
$('level').onchange=clear;$('layer').onchange=clear;
$('reset').onclick=()=>{filters();extent=root;clear()};
function geoKey(r){return $('level').value==='Countries'?r.country:r.region}
svg.onwheel=e=>{
  if(!e.deltaY)return;
  e.preventDefault();
  const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?svg.clientHeight:1);
  zoom(Math.exp(Math.max(-.7,Math.min(.7,pixels*(e.ctrlKey ? .012 : .002)))),at(e));
};
const pointers=new Map();
function pinch(){
  const [a,b]=pointers.values();
  return {distance:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)),
    center:{clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2}};
}
svg.onpointerdown=e=>{
  if(e.button!==0||pointers.size>=2)return;
  pointers.set(e.pointerId,e);
  svg.setPointerCapture(e.pointerId);
  drag=pointers.size===1?{start:at(e),x:e.clientX,y:e.clientY,route:e.target.closest('[data-route]')?.dataset.route,target:e.target.closest('[data-key]')?.dataset.key}:null;
};
svg.onpointermove=e=>{
  if(!pointers.has(e.pointerId)){$('tip').textContent=hoverLabel(e);return}
  const before=pointers.size===2?pinch():null;
  pointers.set(e.pointerId,e);
  if(before){
    const after=pinch();
    zoom(before.distance/after.distance,at(before.center));
    const [x,y]=at(before.center),[u,v]=at(after.center);
    extent=[extent[0]+x-u,extent[1]+y-v,extent[2],extent[3]];
    position();
  }else if(drag){
    const p=at(e);
    extent=[extent[0]+drag.start[0]-p[0],extent[1]+drag.start[1]-p[1],extent[2],extent[3]];
    position();
  }
};
svg.onpointerleave=()=>{$('tip').textContent=''};
svg.onpointercancel=svg.onpointerup=svg.onlostpointercapture=e=>{
  if(!pointers.delete(e.pointerId))return;
  const d=drag;drag=null;
  if(e.type==='pointerup'&&d&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5){
    if(d.route!=null)selectRoute(d.route);else if(d.target)choose(d.target);else clear();
  }
};
const lost=(rows,k='locationScore')=>total(rows,r=>Number.isFinite(r[k])?5000-r[k]:0);
function routeSegments([x,y],[u,v]){
  if(Math.abs(u-x)<=180)return [[x,y,u,v]];
  const edge=x>0?180:-180,wrapped=u+2*edge;
  const cross=y+(v-y)*(edge-x)/(wrapped-x||1);
  return [[x,y,edge,cross],[-edge,cross,u,v]];
}
function drawRoutes(land,rows){
  const plotted=rows.filter(r=>Number.isFinite(r.guess?.lng)&&Number.isFinite(r.guess?.lat));
  routeRows=plotted;
  if(!plotted.includes(focus))focus=null;
  let lines='',pins='';
  for(const [i,r] of plotted.entries()){
    if(focus&&focus!==r)continue;
    const start=[r.guess.lng,r.guess.lat];
    const color=tone(scoreColors,r.locationScore/5000);
    if(r.point)for(const [x,y,u,v] of routeSegments(start,r.point)){
      lines+='<line class="route-line" x1="'+x+'" y1="'+(-y)+'" x2="'+u+'" y2="'+(-v)+'" stroke="'+color+'"/>';
    }
    function pin([x,y],origin){
      const caption=origin?'Approx. origin · '+(r.country||r.region):'Your guess · '+guessed(r);
      const tip=esc(r.name+' · '+caption+' · '+fmt(r.distanceKm)+' km off');
      return '<g transform="translate('+x+' '+(-y)+')" data-route="'+i+'" data-tip="'+tip+'" style="cursor:pointer"><g class="pin">'+
        '<circle r="8" fill="transparent"/><circle r="'+(origin?4:5)+'" fill="'+(origin?color:'var(--paper)')+
        '" stroke="'+(origin?'var(--paper)':'var(--ink)')+'" stroke-width="1.7"/></g></g>';
    }
    pins+=pin(start,false);
    if(r.point)pins+=pin(r.point,true);
  }
  svg.innerHTML=land+lines+pins;
  position();
  $('tip').textContent='';
  $('scope').textContent='Your guesses';
  $('clear').hidden=!focus&&!selection;
  $('legend').innerHTML='<i class="guess"></i>Your pin &nbsp; <i class="origin"></i>Approximate origin · Lines use location score colors';
  $('coverage').textContent=plotted.filter(r=>r.point).length+' of '+rows.length+' connected · Distances from the game';
  $('rank').innerHTML=plotted.map((r,i)=>'<button class="rank" data-route="'+i+'" aria-pressed="'+(focus===r)+'"><b>'+
    esc(r.name)+'</b><small>'+esc(guessed(r))+' → '+esc(r.point?r.country||r.region:'Origin unavailable')+
    '</small><small>'+fmt(r.distanceKm)+' km off · '+points(r.locationScore,5000)+' pts</small></button>').join('')||
    '<p>No saved map guesses for this selection.</p>';
  $('rank').querySelectorAll('button').forEach(b=>b.onclick=()=>selectRoute(b.dataset.route));
}
function selectRoute(index){
  const row=routeRows[index];
  focus=focus===row?null:row;
  view='Artifacts';sort='Newest first';draw();
}

let routeRows=[];
function map(base,rows){
  const mode=$('layer').value,byCountry=$('level').value==='Countries';
  const groups=group(base.filter(r=>geoKey(r)&&geoKey(r)!==unknown),geoKey);
  const value=a=>mode==='Location score'?avg(a,'locationScore'):mode==='Blind spots'?lost(a):a.length;
  const max=mode==='Location score'?5000:Math.max(1,...[...groups.values()].map(value));
  const colors=mode==='Location score'?scoreColors:blues;
  const fill=a=>mode==='Unexplored'?(a.length?'#94bdaa':'#8bcaf6'):a.length?tone(colors,value(a)/max):'var(--land)';
  const label=(k,a)=>k+' · '+a.length+' ('+pct(a.length,base.length)+') · '+fmt(avg(a,'locationScore'))+' / 5,000';
  const pins=['Heatmap','Artifact pins','My guesses'].includes(mode);
  let content='<defs><radialGradient id="heat"><stop stop-color="#c7431e" stop-opacity=".86"/><stop offset=".48" stop-color="#f3ae41" stop-opacity=".55"/><stop offset="1" stop-color="#fada55" stop-opacity="0"/></radialGradient></defs>';
  content+=world.map((w,i)=>{
    const key=geoKey(w),a=groups.get(key)||[];
    return '<path opacity="'+(selection&&selection!==key ? 0.48 : 1)+'" d="'+shapes[i]+'" fill-rule="evenodd" data-key="'+esc(key)+'" data-tip="'+esc(label(key,a))+'" fill="'+(pins?'var(--land)':fill(a))+'" stroke="'+(selection===key?'var(--accent)':'var(--paper)')+'" stroke-width="'+(selection===key?1.6:.55)+'" vector-effect="non-scaling-stroke"/>';
  }).join('');
  if(mode==='My guesses')return drawRoutes(content,rows);
  const pinGroups=group(base.filter(r=>r.point&&geoKey(r)),r=>r.point.join(','));
  for(const list of pinGroups.values()){
    const [x,y]=list[0].point;
    const heat=mode==='Heatmap',key=geoKey(list[0]);
    if(!pins&&list[0].country)continue;
    const col=heat?'url(#heat)':mode==='Artifact pins'?tone(scoreColors,avg(list,'locationScore')/5000):fill(groups.get(key)||list);
    const tip=esc((mode==='Artifact pins'&&list.length===1?list[0].name+' &middot; ':'')+label(list[0].country||key,list));
    const attrs=' data-key="'+esc(key)+'" data-tip="'+tip+'"';
    if(heat){
      content+='<circle cx="'+x+'" cy="'+(-y)+'" r="'+(9+Math.sqrt(list.length)*4)+'" fill="'+col+'"'+attrs+'/>';
      continue;
    }
    const inferred=list[0].evidence!=='Museum country';
    const radius=list.length>1?5:3.75;
    content+='<g transform="translate('+x+' '+(-y)+')"'+attrs+'><g class="pin">'+
      '<circle r="8" fill="transparent"/>'+
      '<circle r="'+radius+'" fill="'+(inferred?'var(--paper)':col)+'" stroke="'+(inferred?col:'var(--paper)')+'" stroke-width="'+(inferred?2:1.25)+'"/>'+
      '</g></g>';
  }
  svg.innerHTML=content;position();
  $('tip').textContent='';
  $('legend').innerHTML=mode==='Unexplored'?'<i style="background:#8bcaf6"></i>No records <i style="background:#94bdaa"></i>Encountered':mode==='Heatmap'?'Overlapping halos show concentrations of records':
    mode==='Location score'||mode==='Artifact pins'?'Location '+scoreColors.map((c,i)=>'<i style="background:'+c+'"></i>'+['0&ndash;1,499','1,500&ndash;2,999','3,000&ndash;4,499','4,500&ndash;5,000'][i]).join(''):
    (mode==='Blind spots'?'Location points lost':'Artifacts')+' 0 '+blues.map(c=>'<i style="background:'+c+'"></i>').join('')+' '+fmt(max);
  $('clear').hidden=!selection;
  $('scope').textContent=selection||($('level').value==='Countries'?'By country':'By region');
  $('coverage').textContent=base.filter(r=>r.point&&geoKey(r)).length+' of '+base.length+' mapped'+(selection?' / '+rows.length+' selected':'');
  let items=[...groups];
  if(mode==='Unexplored')items=uniq(world.map(geoKey)).filter(k=>!groups.has(k)).map(k=>[k,[]]);
  else items.sort((a,b)=>(value(b[1])||0)-(value(a[1])||0));
  if(selection){
    $('rank').innerHTML='<strong>'+rows.length+(rows.length===1?' artifact':' artifacts')+' · '+pct(rows.length,base.length)+'</strong><p>Average location '+points(avg(rows,'locationScore'),5000)+' / 5,000</p>'+
      rows.map((r,i)=>'<button class="rank" data-row="'+i+'">'+esc(r.name)+'<small>'+esc(r.evidence)+' · '+points(r.score)+' pts</small></button>').join('');
    $('rank').querySelectorAll('button').forEach(b=>b.onclick=()=>{focus=rows[+b.dataset.row];view='Artifacts';sort='Newest first';draw();$('panel').scrollIntoView()});
  }else{
    $('rank').innerHTML=items.map(([k,a],i)=>'<button class="rank" data-item="'+i+'"><span class="line"><strong>'+esc(k)+'</strong>'+(mode==='Location score'?points(value(a),5000):fmt(value(a)))+'</span><small>'+a.length+(a.length===1?' artifact':' artifacts')+' · '+pct(a.length,base.length)+(mode==='Blind spots'?' · lost points':'')+'</small></button>').join('')||'<p>No locations in this selection.</p>';
    $('rank').querySelectorAll('button').forEach(b=>b.onclick=()=>choose(items[+b.dataset.item][0]));
  }
}


// Guess coordinates are game pins. Resolve against modern borders, leaving ocean pins unassigned.
function inside(ring,x,y){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
  }
  return hit;
}
function guessed(r){
  if(!r.guess)return unknown;
  if(!r.guessed)r.guessed=world.find(w=>w.rings.reduce((hit,ring)=>inside(ring,r.guess.lng,r.guess.lat)!==hit,false))?.name||'Off land';
  return r.guessed;
}
const views=['Artifacts','Time periods','Materials & types','Region × era','Region × medium','Common misses'];
let metric='score';
function table(headers,body){
  return '<div class="scroll"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
    body.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function dropdown(label,options,current){
  return '<select aria-label="'+label+'" id="choice">'+options.map(k=>'<option '+(current===k?'selected':'')+'>'+k+'</option>').join('')+'</select>';
}
function scores(list,k,bars){
  const value=avg(list,k),ratio=value/(k==='score'?10000:5000);
  return points(value,k==='score'?10000:5000)+(bars&&Number.isFinite(value)?'<div class="track"><i style="width:'+ratio*100+'%;background:'+tone(scoreColors,ratio)+'"></i></div>':'');
}
function breakdown(rows,key){
  const bars=key!=='era'&&key!=='century';
  const groups=[...group(rows,r=>r[key]||unknown)];
  if(['century','era'].includes(key))groups.sort((a,b)=>(a[1][0].year??Infinity)-(b[1][0].year??Infinity));
  else groups.sort((a,b)=>avg(b[1],'score')-avg(a[1],'score'));
  return table([key,'Count','Share','Location','Time','Total','Perfect'],groups.map(([name,list])=>
    [esc(name),list.length,pct(list.length,rows.length),scores(list,'locationScore',bars),scores(list,'timeScore',bars),scores(list,'score',bars),list.filter(r=>r.score===10000).length]));
}
function grid(rows,y,x){
  const cols=uniq(rows.map(x));
  const groups=group(rows,y);
  return table(['Region',...cols],[...groups].map(([key,list])=>{
    const cells=group(list,x);
    return [esc(key),...cols.map(col=>{
      const items=cells.get(col);
      if(!items)return '·';
      const n=avg(items,metric);
      if(!Number.isFinite(n))return '—';
      const c=tone(scoreColors,n/(metric==='score'?10000:5000));
      const bg='color-mix(in srgb,'+c+' 18%,var(--paper))';
      return '<div style="background:'+bg+';border-radius:5px;padding:9px;color:inherit">'+
        (points(n,metric==='score'?10000:5000)+' &middot; n='+items.length)+'</div>';
    })];
  }));
}
function panel(rows){
  $('views').innerHTML=views.map(v=>'<button aria-pressed="'+(v===view)+'">'+v+'</button>').join('');
  for(const b of $('views').children)b.onclick=()=>{view=b.textContent;focus=null;panel(rows)};
  let html='',options='',change;
  const scored=rows.filter(r=>Number.isFinite(r.score));
  if(view==='Artifacts'){
    options=dropdown('Sort artifacts',['Newest first','Lowest scores','Largest distance','Largest year error','Perfect only'],sort);
    change=v=>sort=v;
    let list=focus&&rows.includes(focus)?[focus]:rows.slice();
    if(focus&&rows.includes(focus))html+='<button id="all">All selected artifacts</button>';
    if(sort==='Perfect only')list=list.filter(r=>r.score===10000);
    if(sort==='Lowest scores')list.sort((a,b)=>(a.score??Infinity)-(b.score??Infinity));
    if(sort.startsWith('Largest')){
      const k=sort==='Largest distance'?'distanceKm':'yearError';
      list.sort((a,b)=>(b[k]??-1)-(a[k]??-1));
    }
    html+=list.length?table(['Artifact','Origin','Period','Location','Time','Score','vs. avg','km off','Years off','Guessed year'],list.map(r=>[
      '<a target="_blank" rel="noopener noreferrer" href="'+esc(r.link)+'">'+esc(r.name)+'</a><small>'+r.day+' · '+esc(r.type)+'</small>',
      esc(r.country||r.region)+'<small>'+esc(r.evidence)+'</small>',esc(r.date),points(r.locationScore,5000),points(r.timeScore,5000),
      '<strong>'+points(r.score)+'</strong>',(r.vsAverage>0?'+':'')+fmt(r.vsAverage),fmt(r.distanceKm),fmt(r.yearError),r.guess?yearLabel(r.guess.year):'—'
    ])):'<p>No matching artifacts.</p>';
  }else if(view==='Time periods'){
    html='<p>Grouped by the midpoint of the museum date range. Era boundaries are broad comparisons across cultures.</p>'+breakdown(rows,'era')+breakdown(rows,'century');
  }else if(view==='Materials & types'){
    html='<p>Primary medium is estimated from the material description. Types use the museum classification or object name.</p>'+breakdown(rows,'medium')+breakdown(rows,'type');
  }else if(view.startsWith('Region')){
    const keys={'Total score':'score','Location':'locationScore','Time':'timeScore'};
    options=dropdown('Heatmap metric',Object.keys(keys),Object.keys(keys).find(k=>keys[k]===metric));
    change=v=>metric=keys[v];
    html='<p>Each cell shows the average and scored sample size.</p>'+grid(scored,r=>r.region,r=>view.endsWith('era')?r.era:r.medium);
  }else if(view==='Common misses'){
    const pairs=missPairs(scored,true);
    html='<p>Origin &rarr; your guess, sorted by frequency. Only country-to-country misses are included.</p>'+
      (pairs.length?table(['Origin','Guessed','Times','Average miss'],pairs.map(({actual,guess,items})=>
        [esc(actual),esc(guess),items.length,fmt(avg(items,'distanceKm'))+' km'])):'<p>No comparable country misses yet.</p>');
  }
  $('panel').innerHTML='<div class="line"><h2>'+view+'</h2>'+options+'</div>'+(rows.length?html:'<p>No records in this selection. Clear the area or reset filters.</p>');
  if($('choice'))$('choice').onchange=e=>{change(e.target.value);panel(rows)};
  if($('all'))$('all').onclick=()=>{focus=null;panel(rows)};
}
function studyRanks(rows,field,metric){
  const valid=rows.filter(r=>r[field]&&r[field]!==unknown&&Number.isFinite(r[metric])&&
    (field!=='region'||r.evidence!=='Unmapped'));
  return [...group(valid,r=>r[field])].map(([name,items])=>({name,items,mean:avg(items,metric)}))
    .sort((a,b)=>a.mean-b.mean||b.items.length-a.items.length);
}
function missPairs(rows,place){
  const pairs=new Map();
  for(const r of rows){
    if(!r.guess)continue;
    let actual,guess;
    if(place){
      if(!r.country||!(r.distanceKm>0)||!Number.isFinite(r.locationScore)||r.locationScore===5000||
         !Number.isFinite(r.guess.lat)||!Number.isFinite(r.guess.lng))continue;
      actual=r.country;guess=guessed(r);
      if(guess==='Off land'||actual===guess)continue;
    }else{
      if(!(r.yearError>0)||!Number.isFinite(r.year)||!Number.isFinite(r.guess.year))continue;
      actual=era(r.year);guess=era(r.guess.year+125);
      if(actual===guess)guess=r.guess.year+125<r.year?'Too early within period':'Too late within period';
    }
    const id=JSON.stringify([actual,guess]);
    if(!pairs.has(id))pairs.set(id,{actual,guess,items:[]});
    pairs.get(id).items.push(r);
  }
  return [...pairs.values()].sort((a,b)=>b.items.length-a.items.length||
    avg(b.items,place?'distanceKm':'yearError')-avg(a.items,place?'distanceKm':'yearError'));
}
function studyExamples(items,place){
  const metric=place?'locationScore':'timeScore';
  return '<div class="examples">'+[...items].sort((a,b)=>a[metric]-b[metric]).map(r=>{
    const detail=place?[r.country||r.region,r.evidence,fmt(r.distanceKm)+' km off']:
      [r.date,fmt(r.yearError)+' years off'];
    if(!place&&Number.isFinite(r.guess?.year))detail.push('Guessed '+yearLabel(r.guess.year)+' – '+yearLabel(r.guess.year+250));
    return '<a target="_blank" rel="noopener noreferrer" href="'+esc(r.link)+'">'+esc(r.name)+' ↗<small>'+
      esc([r.day,...detail].join(' · '))+' · '+points(r[metric],5000)+' pts</small></a>';
  }).join('')+'</div>';
}
function studyRanking(rows,place){
  const ranks=studyRanks(rows,place?'region':'era',place?'locationScore':'timeScore');
  return '<section><h2>'+(place?'Weakest regions':'Weakest periods')+'</h2><p>Average '+
    (place?'location':'time')+' score out of 5,000 · lowest first</p>'+
    (ranks.map(({name,items,mean})=>'<details><summary><strong>'+esc(name)+'<small>'+
      items.length+(items.length===1?' artifact':' artifacts')+' · '+fmt(avg(items,place?'distanceKm':'yearError'))+(place?' km off':' years off')+'</small></strong>'+points(mean,5000)+'</summary>'+studyExamples(items,place)+'</details>').join('')||
    '<p>No scored artifacts with a known '+(place?'region':'date')+'.</p>')+'</section>';
}
function studyMisses(rows,place){
  const pairs=missPairs(rows,place);
  const repeats=pairs.filter(p=>p.items.length>=2);
  const single=pairs.filter(p=>p.items.length===1);
  function entry({actual,guess,items}){
    const mean=avg(items,place?'distanceKm':'yearError');
    return '<details><summary><strong>'+esc(actual)+' → '+esc(guess)+'<small>'+
      fmt(mean)+(place?' km':' years')+' off on average</small></strong><b>'+items.length+'×</b></summary>'+
      studyExamples(items,place)+'</details>';
  }
  return '<section><h2>'+(place?'Location misses':'Time misses')+'</h2><p>'+
    (place?'Assigned country → guessed country':'Museum period → guessed period')+'</p>'+
    (repeats.map(entry).join('')||'<p>No repeated misses in this selection yet.</p>')+
    (single.length?'<h3 class="single">One-time misses</h3>'+single.map(entry).join(''):'')+'</section>';
}
function drawStudy(rows){
  const scored=rows.filter(r=>Number.isFinite(r.score));
  $('study-content').innerHTML='<div class="study-intro"><strong>'+scored.length+' scored '+
    (scored.length===1?'artifact':'artifacts')+'</strong> · Select any row to review the museum records. Repeated misses need at least two examples.</div>'+
    '<div class="study-grid">'+studyRanking(scored,true)+studyRanking(scored,false)+studyMisses(scored,true)+studyMisses(scored,false)+'</div>'+
    '<details><summary>How these comparisons work</summary><p>Location comparisons use modern borders around your pin and the country assigned from museum metadata, including inferred countries. Pins off land and objects assigned only to a cultural region are excluded from country pairs.</p>'+
    '<p>Period comparisons use the midpoint of the museum date range and the midpoint of your 250-year guess. Only recorded date misses count. The period boundaries are 3000 BCE, 500 BCE, 500 CE, 1500, 1800 and 1900.</p></details>';
}
function switchPage(){
  const study=location.hash==='#study';
  for(const id of ['archive','study']){
    const active=(id==='study')===study;
    const tab=$(id+'-tab');
    tab.classList.toggle('active',active);
    if(active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
    $(id+'-content').hidden=!active;
  }
  const name=study?'Study':'Archive';
  document.title=name+' · Anthropeum';
  document.querySelector('h1').textContent=name;
  if(data.length)draw();
}
if(typeof window!=='undefined'){
  window.addEventListener('hashchange',switchPage);
  switchPage();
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

