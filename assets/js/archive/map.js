'use strict';
// Map coordinates use longitude and inverted latitude.
const svg=$('map'),root=[-180,-85,360,150];
let extent=root,drag=null;
const shapes=world.map(w=>w.rings.map(r=>'M'+r.map(([x,y])=>x+','+(-y)).join('L')+'Z').join(''));
const blues=['#c4e5ff','#8bcaf6','#55a8e3','#2879b3','#164a78'];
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
    const answer=r.answer;
    const end=answer?.pin&&!answer.inside?[answer.pin.lng,answer.pin.lat]:null;
    if(end)for(const [x,y,u,v] of routeSegments(start,end)){
      lines+='<line class="route-line" x1="'+x+'" y1="'+(-y)+'" x2="'+u+'" y2="'+(-v)+'" stroke="'+color+'"/>';
    }
    function pin([x,y],origin){
      const caption=origin?'Territory boundary · '+r.place:(answer?.inside?'Inside territory · '+r.place:'Your guess · '+guessed(r));
      const tip=esc(r.name+' · '+caption+' · '+fmt(r.distanceKm)+' km off');
      return '<g transform="translate('+x+' '+(-y)+')" data-route="'+i+'" data-tip="'+tip+'" style="cursor:pointer"><g class="pin">'+
        '<circle r="8" fill="transparent"/><circle r="'+(origin?4:5)+'" fill="'+(origin||answer?.inside?color:'var(--paper)')+
        '" stroke="'+(origin?'var(--paper)':'var(--ink)')+'" stroke-width="1.7"/></g></g>';
    }
    pins+=pin(start,false);
    if(end)pins+=pin(end,true);
  }
  svg.innerHTML=land+lines+pins;
  position();
  $('tip').textContent='';
  $('scope').textContent='Your guesses';
  $('clear').hidden=!focus&&!selection;
  $('legend').innerHTML='<i class="guess"></i>Guess &nbsp; <i class="origin"></i>Boundary or correct guess · Lines show misses';
  $('coverage').textContent=plotted.filter(r=>r.answer?.inside||r.answer?.pin).length+' of '+rows.length+' verified · Unverified endpoints hidden';
  $('rank').innerHTML=plotted.map((r,i)=>'<button class="rank" data-route="'+i+'" aria-pressed="'+(focus===r)+'"><b>'+
    esc(r.name)+'</b><small>'+esc(guessed(r))+' → '+esc(r.place)+(r.answer?.inside?' · Inside':r.answer?.pin?'':' · '+esc(r.source))+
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
