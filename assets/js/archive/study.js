'use strict';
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
      if(r.answer?.inside||!(gamePlace(r)||r.country)||!(r.distanceKm>0)||!Number.isFinite(r.locationScore)||r.locationScore===5000||
         !Number.isFinite(r.guess.lat)||!Number.isFinite(r.guess.lng))continue;
      actual=gamePlace(r)||r.country;guess=guessed(r);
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
    const detail=place?[r.place||r.country||r.region,r.source||r.evidence,fmt(r.distanceKm)+' km off']:
      [r.date,fmt(r.yearError)+' years off'];
    if(!place&&Number.isFinite(r.guess?.year))detail.push('Guessed '+yearLabel(r.guess.year)+' – '+yearLabel(r.guess.year+250));
    return (r.link?'<a target="_blank" rel="noopener noreferrer" href="'+esc(r.link)+'">'+esc(r.name)+' ↗':'<div>'+esc(r.name))+'<small>'+
      esc([r.day,...detail].join(' · '))+' · '+points(r[metric],5000)+' pts</small>'+(r.link?'</a>':'</div>');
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
    (place?'Territory or country → guessed country':'Artifact period → guessed period')+'</p>'+
    (repeats.map(entry).join('')||'<p>No repeated misses in this selection yet.</p>')+
    (single.length?'<h3 class="single">One-time misses</h3>'+single.map(entry).join(''):'')+'</section>';
}
function drawStudy(rows){
  const scored=rows.filter(r=>Number.isFinite(r.score));
  $('study-content').innerHTML='<div class="study-intro"><strong>'+scored.length+' scored '+
    (scored.length===1?'artifact':'artifacts')+'</strong> · Click <strong>+</strong> to see artifact examples and your scores.</div>'+
    '<div class="study-grid">'+studyRanking(scored,true)+studyRanking(scored,false)+studyMisses(scored,true)+studyMisses(scored,false)+'</div>'+
    '<details><summary>How these comparisons work</summary><p>Guesses use modern borders. Answers use game territories or cultures when available, then museum countries. Regional rankings use approximate modern regions. Off-land guesses are excluded from pairs.</p>'+
    '<p>Period comparisons use the midpoint of the game or museum date range and the midpoint of your 250-year guess. Only recorded date misses count. The period boundaries are 3000 BCE, 500 BCE, 500 CE, 1500, 1800 and 1900.</p></details>';
}
