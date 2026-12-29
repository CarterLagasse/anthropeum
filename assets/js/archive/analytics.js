'use strict';
const views=['Artifacts','Time periods','Materials & types','Region × era','Region × medium','Common misses'];
let metric='score';
function table(headers,body,artifacts=false){
  const cell=(x,i)=>artifacts?'<td data-label="'+esc(headers[i])+'">'+x+'</td>':'<td>'+x+'</td>';
  return '<div class="scroll'+(artifacts?' artifact-list':'')+'"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
    body.map(row=>'<tr>'+row.map(cell).join('')+'</tr>').join('')+'</tbody></table></div>';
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
      (r.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.link)+'">'+esc(r.name)+'</a>':esc(r.name))+'<small>'+r.day+' · '+esc(r.type)+'</small>',
      esc(r.place)+'<small>'+esc(r.source)+'</small>',esc(r.date)+(gamePeriod(r)||r.date==='Undated'?'':'<small>Museum estimate</small>'),points(r.locationScore,5000),points(r.timeScore,5000),
      '<strong>'+points(r.score)+'</strong>',(r.vsAverage>0?'+':'')+fmt(r.vsAverage),fmt(r.distanceKm),fmt(r.yearError),r.guess?yearLabel(r.guess.year):'—'
    ]),true):'<p>No matching artifacts.</p>';
  }else if(view==='Time periods'){
    html='<p>Grouped by the midpoint of the game date range when available, otherwise the museum range. Era boundaries are broad comparisons across cultures.</p>'+breakdown(rows,'era')+breakdown(rows,'century');
  }else if(view==='Materials & types'){
    html='<p>Primary medium is estimated from the material description. Types use the museum classification or object name.</p>'+breakdown(rows,'medium')+breakdown(rows,'type');
  }else if(view.startsWith('Region')){
    const keys={'Total score':'score','Location':'locationScore','Time':'timeScore'};
    options=dropdown('Heatmap metric',Object.keys(keys),Object.keys(keys).find(k=>keys[k]===metric));
    change=v=>metric=keys[v];
    html='<p>Each cell shows the average and scored sample size.</p>'+grid(scored,r=>r.region,r=>view.endsWith('era')?r.era:r.medium);
  }else if(view==='Common misses'){
    const pairs=missPairs(scored,true);
    html='<p>Origin &rarr; your guess, sorted by frequency. Game territories take priority over museum estimates.</p>'+
      (pairs.length?table(['Origin','Guessed','Times','Average miss'],pairs.map(({actual,guess,items})=>
        [esc(actual),esc(guess),items.length,fmt(avg(items,'distanceKm'))+' km'])):'<p>No comparable location misses yet.</p>');
  }
  $('panel').innerHTML='<div class="line"><h2>'+view+'</h2>'+options+'</div>'+(rows.length?html:'<p>No records in this selection. Clear the area or reset filters.</p>');
  if($('choice'))$('choice').onchange=e=>{change(e.target.value);panel(rows)};
  if($('all'))$('all').onclick=()=>{focus=null;panel(rows)};
}
