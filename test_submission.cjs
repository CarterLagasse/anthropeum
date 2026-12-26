const fs=require('node:fs'), assert=require('node:assert/strict'), vm=require('node:vm');
class LocalDate extends Date {
  constructor(...args){if(args.length)super(...args);else super(2001,0,1,23,59)}
}
const elements={},messages=[];
const document={getElementById:id=>elements[id]??={
  clientWidth:700,value:'',style:{},dataset:{},classList:{toggle(){}},
  viewBox:{baseVal:{}},querySelector(){return this},querySelectorAll(){return []},
  addEventListener(k,f){this[k]=f}
}};
const window={
  addEventListener(name,fn){this[name]=fn},
  postMessage(data,origin,ports){this.message({source:this,data,ports})}
};
const links=Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(i+1));
links[4]='https://www.clevelandart.org/art/1900.3';
let ok=false,puts=0,archivePuts=0,remote=null,result=null,stale=false,race=false;
const original='Anthropeum.com · Jan 1 2001\n'+'🟩'.repeat(10)+'\n70,000 · top 20% of players today';
const file=text=>({ok:true,json:async()=>({sha:'original',content:Buffer.from(text).toString('base64')})});
const context=vm.createContext({
  Date:LocalDate,atob,TextDecoder,document,window,innerWidth:1100,addEventListener(){},TextEncoder,btoa,
  MessageChannel,setTimeout,clearTimeout,localStorage:{getItem:()=> 'test-only'},
  chrome:{runtime:{sendMessage:async msg=>{messages.push(msg);return result}}},
  fetch:async(url,opts)=>{
    if(url.includes('/contents/collection/')){
      assert(url.includes('/collection/2001/2001-01-01.json'));
      if(opts.method!=='PUT')return remote?file(JSON.stringify(remote)):{status:404};
      archivePuts++;
      const body=JSON.parse(opts.body);
      assert.equal(body.sha,remote?'original':undefined);
      remote=JSON.parse(atob(body.content));
      return race?{status:409}:{ok:true};
    }
    if(opts.method!=='PUT')return stale&&url.includes('/contents/data/')?file(original):{status:404};
    puts++;
    return {ok,status:ok?201:422};
  }
});
document.getElementById('museum-status').dataset={capture:'2',roundErrors:'1'};
elements['capture-detail']={remove(){}};
vm.runInContext(fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0],context);
vm.runInContext(fs.readFileSync('museum_capture/dashboard.js','utf8'),context);
(async()=>{
  const input=elements['score-input'];
  async function submit(text=original){
    input.value=text;
    input.input();
    await elements['score-form'].submit({preventDefault(){}});
    for(let i=0;i<100&&vm.runInContext('capturing',context);i++)
      await new Promise(resolve=>setTimeout(resolve,2));
    assert(!vm.runInContext('capturing',context));
  }
  await submit();
  assert.equal(puts,1);
  assert.equal(messages.length,0);
  ok=true;
  await submit();
  assert.equal(puts,2);
  assert.deepEqual({...messages[0]},{type:'archive-score',date:'2001-01-01',score:70000,tiles:'GGGGGGGGGG'});
  const alert=elements['archive-warning'];
  assert.match(alert.textContent,/unconfirmed/);
  input.value=original;
  input.input();
  assert.equal(elements['score-save'].textContent,'Retry archive only');
  result=links.slice(1);
  await submit();
  assert.equal(archivePuts,0);
  assert.match(alert.textContent,/could not validate/);
  for(const [code,pattern] of [[{code:'links',round:4,reason:'no-anchor'},/Round 4 opened, but no links/],
      [{code:'links',round:7,reason:'unrecognized'},/Round 7 opened, but none/],['rounds',/ten rounds/],['panels',/round details/],['mismatch',/does not match/],
      ['no-tab',/Open your completed/],['links',/supported museum links/],['duplicates',/duplicate/]]){
    result=code;
    await submit();
    assert.match(alert.textContent,pattern);
    assert.equal(archivePuts,0);
    assert.equal(puts,2);
  }
  // The already deployed dashboard does not understand structured failure codes.
  delete elements['museum-status'].dataset.roundErrors;
  document.createElement=()=>({});
  elements['museum-status'].after=detail=>{elements.detail=detail};
  result={code:'links',round:6,reason:'no-anchor'};
  await submit();
  assert.match(elements.detail.textContent,/Round 6 opened, but no links/);
  assert.equal(archivePuts,0);
  messages.length=0;
  result=links;
  await submit();
  assert.equal(puts,2);
  assert.equal(archivePuts,1);
  assert.deepEqual(remote,{date:'2001-01-01',links});
  assert.match(elements['museum-status'].textContent,/archived on GitHub/);
  assert.equal(alert.textContent,'');
  await submit();
  assert.equal(messages.length,1);
  assert.equal(archivePuts,1);
  assert.match(elements['museum-status'].textContent,/Already archived/);
  await submit(original.replace('70,000','70,001'));
  assert.equal(messages.length,1);
  assert.equal(puts,2);
  const past=original.replace('Jan 1 2001','Dec 31 2000');
  await submit(past);
  await submit(past);
  assert.equal(messages.length,1);
  assert.equal(puts,3);
  vm.runInContext("savedScores.delete('2001-01-01')",context);
  stale=true;
  remote=null;
  race=true;
  await submit();
  assert.equal(puts,3);
  assert.equal(archivePuts,2);
  assert.match(elements['museum-status'].textContent,/archived on GitHub/);
  assert.equal(alert.textContent,'');
  elements['museum-status'].dataset.stats='3';
  context.Event=Event;
  input.dispatchEvent=event=>input[event.type]();
  vm.runInContext('{'+fs.readFileSync('museum_capture/dashboard.js','utf8')+'}',context);
  assert.equal(elements['score-save'].textContent,'Submit');
  assert.equal(elements['score-save'].disabled,false);
  race=false;
  result={date:remote.date,score:70000,tiles:'GGGGGGGGGG',pct:21,links,vsAverage:200,
    rounds:links.map((_,i)=>({score:7000,locationScore:3500,timeScore:3500,
      distanceKm:22.5,yearError:77,guess:{lat:20,lng:-90,year:900+i},vsAverage:null}))};
  await elements['capture-check'].click();
  assert.equal(messages.at(-1).stats,true);
  assert.match(elements['add-status'].textContent,/200 points above average.*Nothing saved/);
  assert.equal(archivePuts,2);
  await submit('');
  assert.equal(puts,3);
  assert.equal(archivePuts,3);
  assert.equal(remote.rounds[9].guess.year,909);
  assert.match(elements['museum-status'].textContent,/averages/);
  result.rounds.forEach(r=>r.vsAverage=20);
  await submit(original);
  assert.equal(archivePuts,4);
  await submit('');
  assert.equal(archivePuts,4);
  stale=false;
  remote=null;
  vm.runInContext('savedScores.clear()',context);
  result.rounds[0].timeScore++;
  await submit('');
  assert.match(alert.textContent,/Nothing submitted/);
  assert.equal(puts,3);
  result.rounds[0].timeScore--;
  await submit('');
  assert.equal(puts,4);
  assert.equal(archivePuts,5);
  assert.equal(remote.vsAverage,200);
  assert.equal(vm.runInContext("savedScores.get('2001-01-01').pct",context),21);
  console.log('Direct GitHub archive and score checks passed');
})();
