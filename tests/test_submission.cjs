const fs=require('node:fs'), assert=require('node:assert/strict'), vm=require('node:vm');
class LocalDate extends Date {
  constructor(...args){if(args.length)super(...args);else super(2001,0,1,23,59)}
}
const elements={},messages=[];
const document={getElementById:id=>elements[id]??={
  remove(){},clientWidth:700,value:'',style:{},dataset:{},classList:{toggle(){}},
  viewBox:{baseVal:{}},querySelector(){return this},querySelectorAll(){return []},
  addEventListener(k,f){this[k]=f}
}};
const window={
  addEventListener(name,fn){this[name]=fn},
  postMessage(data,origin,ports){this.message({source:this,data,ports})}
};
const links=Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(i+1));
links[4]='https://www.clevelandart.org/art/1900.3';
let puts=0,result=null,race=false;
const files=new Map();
const original='Anthropeum.com · Jan 1 2001\n'+'🟩'.repeat(10)+'\n70,000 · top 20% of players today';
const file=text=>({ok:true,json:async()=>({sha:'original',content:Buffer.from(text).toString('base64')})});
const context=vm.createContext({
  TRACKER:{repository:'sample/scores',upstream:'other/tracker'},location:{hostname:"sample.github.io",pathname:'/scores/',protocol:'https:'},Date:LocalDate,atob,TextDecoder,document,window,innerWidth:1100,addEventListener(){},TextEncoder,btoa,
  AbortSignal,MessageChannel,setTimeout,clearTimeout,localStorage:{getItem:()=> 'test-only'},
  chrome:{runtime:{sendMessage:async msg=>{messages.push(msg);return msg.date==='scan'?{dates:['2000-12-31'],compact:['2000-12-31']}:result}}},
  fetch:async(url,opts)=>{
    if(url.endsWith('/reference/met-ids.json'))return {ok:true,json:async()=>'fe03'};
    assert.ok(url.startsWith('https://api.github.com/repos/sample/scores/'));
    assert.match(url,/contents\/data\/games\/\d{4}\/\d{4}-\d\d-\d\d\.json/);
    const path=url.split('?')[0];
    const prior=files.get(path);
    if(opts.method!=='PUT')return prior?file(JSON.stringify(prior)):{status:404};
    const body=JSON.parse(opts.body);
    assert.equal(body.sha,prior?'original':undefined);
    if(race)return {ok:false,status:409};
    const record=JSON.parse(Buffer.from(body.content,'base64').toString('utf8'));
    assert.ok(path.endsWith(record.date+'.json'));
    files.set(path,record);
    puts++;
    return {ok:true,status:201};
  }
});
const run=s=>vm.runInContext(s,context);
const load=path=>run(fs.readFileSync(path,'utf8'));
for(const name of ['shared/formatting','shared/data','shared/scoring','scores/statistics','scores/submission'])
  load('assets/js/'+name+'.js');
run(fs.readFileSync('assets/js/scores/dashboard.js','utf8').split('startDashboard().catch')[0]);
run('drawAll=()=>{}; drawRanges=()=>{}');
const input=elements['score-input'];
context.Event=Event;
input.dispatchEvent=e=>input[e.type]();
document.getElementById('museum-status').dataset={capture:'2',stats:'3',roundErrors:'1'};
run('updatePreview()');
assert.ok(!elements['recover-games'].hidden);
elements['recover-games'].click();
assert.match(elements['add-status'].textContent,/click Connect/);
assert.equal(messages.length,0);
load('extension/dashboard.js');
const firstListener=window.message;
load('extension/dashboard.js');
assert.equal(window.message,firstListener);
const alert=document.getElementById('archive-warning');
const stats={date:'2001-01-01',score:70000,tiles:'GGGGGGGGGG',pct:20,links,vsAverage:200,
  rounds:links.map((_,i)=>({score:7000,locationScore:3500,timeScore:3500,
    distanceKm:22.5,yearError:77,guess:{lat:20,lng:-90,year:900+i},vsAverage:20}))};
async function submit(text=''){
  input.value=text;
  input.input();
  await elements['score-form'].submit({preventDefault(){}});
  assert.equal(run('saving||capturing'),false);
}
const current=()=>[...files.values()][0];
(async()=>{
  const originalFetch=context.fetch;
  context.fetch=async()=>({ok:true,json:async()=>({state:'disabled_fork'})});
  await run('checkIndexWorkflow()');
  assert.equal(elements['index-warning'].hidden,false);
  assert.equal(elements['index-workflow'].href,'https://github.com/sample/scores/actions/workflows/process-games.yml');
  context.fetch=originalFetch;
  assert.doesNotMatch(fs.readFileSync('.github/workflows/process-games.yml','utf8'),/^  schedule:/m);
  run("showTokenState()");
  assert.equal(elements['token-step'].hidden,true);
  run("githubToken=null;showTokenState()");
  assert.equal(elements['token-step'].hidden,false);
  run("githubToken='test-only';showTokenState()");
  result={...stats,rounds:stats.rounds.slice(1)};
  await submit();
  assert.equal(puts,0);
  assert.match(alert.textContent,/Nothing submitted/);
  result=stats;
  await submit();
  assert.equal(puts,1);
  assert.equal(current().scorecard,original);
  assert.deepEqual(current().rounds.map(r=>r.url),links);
  assert.equal(current().rounds[4].museumId,'1900.3');
  assert.equal(current().rounds[9].guess.year,909);
  assert.equal(current().rounds[0].museumId,1);
  await submit();
  await submit(original);
  assert.equal(puts,1);
  const past=original.replace('Jan 1 2001','Dec 31 2000')+'!\n';
  const count=messages.length;
  await submit(past);
  await submit(past);
  assert.equal(messages.length,count);
  assert.equal(puts,2);
  assert.equal([...files.values()][1].scorecard,past);
  files.clear();
  run('savedScores.clear()');
  for(const code of ['no-tab','stats','panels','mismatch','duplicates','scores','rounds','links']){
    result=code;
    await submit();
    assert.match(alert.textContent,/Nothing submitted/);
  }
  assert.equal(puts,2);
  await submit(original+'!');
  assert.deepEqual(current().rounds,[]);
  assert.match(alert.textContent,/Archive unconfirmed/);
  result={...stats,pct:21,vsAverage:null};
  await submit();
  assert.equal(current().scorecard,original+'!');
  assert.equal(current().percentile,20);
  assert.equal(current().rounds.length,10);
  result={...stats,links:links.slice().reverse()};
  await submit();
  assert.match(alert.textContent,/differ/);
  assert.equal(puts,4);
  result=stats;
  await submit();
  assert.equal(current().vsAverage,200);
  assert.equal(puts,5);
  run('savedScores.clear()');
  files.clear();
  run("showTokenState()");
  assert.equal(elements['token-step'].hidden,true);
  run("githubToken=null;showTokenState()");
  assert.equal(elements['token-step'].hidden,false);
  run("githubToken='test-only';showTokenState()");
  result={...stats,rounds:stats.rounds.slice(1)};
  await submit();
  assert.equal(puts,5);
  result=stats;
  race=true;
  await submit();
  assert.equal(puts,5);
  assert.match(elements['add-status'].textContent,/nothing was changed/);
  race=false;
  await submit();
  const answer={polity:'Example',inside:false,pin:{lat:20.20235,lng:-90},beginYear:-100,endYear:0};
  result={...stats,rounds:stats.rounds.map(r=>({...r,answer}))};
  await submit();
  assert.equal(current().rounds[0].answer.pin.lng,-90);
  assert.equal(current().scorecard,original);
  const written=puts;
  await submit();
  assert.equal(puts,written);
  assert.equal(run('answerFields({inside:false,pin:{lat:0,lng:0}},{lat:20,lng:-90},22.5).answer.pin'),undefined);
  const prior={...current(),date:'2000-12-31',scorecard:past,rounds:current().rounds.map(({answer,...r})=>r)};
  const priorPath=[...files.keys()][0].replace('2001/2001-01-01','2000/2000-12-31');
  files.set(priorPath,prior);
  result=result.rounds;
  const beforeScan=puts;
  await elements['recover-games'].click();
  assert.equal(puts,beforeScan);
  assert.equal(elements['save-recovered'].hidden,false);
  assert.equal(elements['add-status'].textContent,'Found 1 game to update.');
  await elements['save-recovered'].click();
  assert.equal(puts,beforeScan+1);
  assert.equal(elements['add-status'].textContent,'Updated 1 game.');
  assert.equal(files.get(priorPath).rounds[0].answer.polity,'Example');
  assert.equal(files.get(priorPath).scorecard,past);
  assert.equal(await run("recoverDay('2000-12-31')"),0);
  files.set(priorPath,{...prior,rounds:[],vsAverage:null});
  result=stats.rounds.map((r,i)=>({...r,artifactId:i,answer:{inside:false}}));
  assert.equal(await run("recoverDay('2000-12-31',false)"),1);
  assert.equal(files.get(priorPath).rounds.length,0);
  assert.equal(await run("recoverDay('2000-12-31')"),1);
  assert.equal(files.get(priorPath).rounds[0].url,null);
  assert.equal(files.get(priorPath).rounds[0].artifactId,'0');
  assert.equal(files.get(priorPath).rounds[1].url,links[0]);
  assert.equal(files.get(priorPath).rounds[9].museumId,9);
  assert.ok(!('artifactId' in files.get(priorPath).rounds[9]));
  assert.equal(await run("recoverDay('2000-12-31')"),0);
  assert.equal(run("encodeGame('x'.repeat(210000)).length"),280000);
  const nextPath=priorPath.replace('12-31','12-30');
  assert.equal(run("streakForDates(['2001-01-01','2000-12-30','2000-12-31','2000-12-31'])"),3);
  const beforeImport=puts;
  run("savedScores.set('2000-12-29',{date:'2000-12-29',score:80000,pct:10,tiles:'GGGGGGGGGG'});refreshSavedScores()");
  assert.equal(run('longestStreak'),2);
  assert.equal(await run("recoverDay('2000-12-30',false)"),1);
  assert.equal(puts,beforeImport);
  assert.equal(await run("recoverDay('2000-12-30',true)"),1);
  run('refreshSavedScores()');
  assert.equal(run('longestStreak'),4);
  assert.equal(run('GAMES.length'),4);
  assert.equal(run('GAMES[1].pct'),null);
  assert.equal(run('GAMES[1].vsTypical'),null);
  assert.equal(run('mean(view.map(g=>g.score))'),72500);
  assert.equal(run('finishes(view).length'),3);
  assert.equal(run('archivedDays.has("2000-12-30")'),true);
  const recovered=files.get(nextPath);
  assert.equal(recovered.scorecard,null);
  assert.equal(recovered.percentile,null);
  assert.equal(recovered.score,70000);
  assert.equal(recovered.tiles,'GGGGGGGGGG');
  assert.equal(await run("recoverDay('2000-12-30',true)"),0);
  const card=past.replace('Dec 31','Dec 30');
  await submit(card);
  assert.equal(files.get(nextPath).scorecard,card);
  assert.deepEqual(files.get(nextPath).rounds,recovered.rounds);
  run("prepareScores([{date:'2000-12-30',score:70000,pct:null,tiles:'GGGGGGGGGG'}])");
  assert.equal(run('GAMES[0].vsTypical'),null);
  run(`prepareScores([0,10,20,30,40,50,null,null,null,null,null,null,null,70].map((pct,i)=>({
    date:'2001-01-'+String(i+1).padStart(2,'0'),score:70000,tiles:'GGGGGGGGGG',pct
  })))`);
  assert.deepEqual([...run('GAMES.slice(5).map(g=>g.avgPct)')],[null,25,30,35,40,45,50,null,70]);
  assert.equal(run('GAMES[6].pct'),null);
  const dates=['2000-12-29','2000-12-30'];
  let index=[];
  context.fetch=async url=>{
    if(url.endsWith('generated/scores.json'))return {ok:true,json:async()=>index};
    if(url.endsWith('/git/trees/main?recursive=1'))return {ok:true,json:async()=>({
      tree:dates.map(d=>({type:'blob',path:'data/games/2000/'+d+'.json'}))
    })};
    const date=dates.find(d=>url.endsWith(d+'.json'));
    assert.ok(date);
    return {ok:true,json:async()=>({version:1,date,tiles:'GGGGGGGGGG',score:70000,percentile:null})};
  };
  assert.deepEqual(Array.from(await run('loadScores()'),g=>g.date).sort(),dates);
  index=[{date:dates[0],score:71000,pct:20,tiles:'GGGGGGGGGG'}];
  assert.deepEqual(Array.from(await run('loadScores()'),g=>g.score),[71000,70000]);
  dates.length=0;
  assert.equal((await run('loadScores()')).length,0);
  console.log('Unified submissions, retries and scorecard checks passed');
})();
