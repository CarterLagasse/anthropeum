const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const js = ['shared/formatting','shared/data','archive/museums','archive/gallery'].map(f=>fs.readFileSync('assets/js/'+f+'.js','utf8')).join('\n');
async function run(preview,hosted=false,todayOnly=false,partial=false,compact=false) {
  const now=new Date();
  const today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
  const elements = {};
  const buttons = ['gallery','catalog','timeline'].map(view => ({dataset:{view},setAttribute(){}}));
  const document = {
    querySelectorAll: () => buttons,
    getElementById: id => elements[id] ??= {value:'',replaceChildren(){},setAttribute(){},add(o){this.value ||= o.value}}
  };
  const requests = [];
  const links=Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(i+1));
  if(partial)links[3]=null;
  const record={version:1,rounds:links.map((url,i)=>({round:i+1,url,answer:{polity:'Example territory',beginYear:-100,endYear:20}}))};
  if(compact)record.rounds.forEach(r=>Object.assign(r,{url:null,artifactId:String(r.round)}));
  const fetch = async url => {
    requests.push(url);
    if(url.endsWith('met-ids.json'))return {ok:true,json:async()=>'fe07'};
    if(url.endsWith('historical-met.json'))return {ok:true,json:async()=>({10:{title:'Saved bust',medium:'Marble'}})};
    if(url.startsWith('https://collectionapi.metmuseum.org/')){
      const objectID=Number(url.split('/').pop());
      if(objectID===10||objectID===9)throw Error();
      return {ok:true,json:async()=>({objectID,title:'<b>Example</b>',objectBeginDate:100-objectID})};
    }
    if(todayOnly)return {ok:true,json:async()=>url.endsWith('dates.json')?[today]:{date:today,...record}};
    return {ok:true,json:async()=>url.endsWith('dates.json') ? ['2999-01-01','2001-01-01'] :
      {date:'2001-01-01',...record}};
  };
  vm.runInNewContext(js,{document,AbortSignal,setTimeout:f=>f(),TRACKER:{repository:'sample/scores'},location:{pathname:'/scores/collection.html',hostname:hosted?'sample.github.io':'localhost',hash:preview?'#preview':'',protocol:preview?'file:':'https:'},Option:class{constructor(t,v){this.value=v}},fetch});
  await new Promise(resolve=>setImmediate(resolve));
  if(todayOnly&&hosted){
    assert.equal(requests.length,1);
    assert.equal(elements.reveal.hidden,false);
    assert.equal(elements.day.hidden,true);
    assert.equal(elements.items.innerHTML,'');
    await elements.reveal.onclick();
    assert.equal(elements.reveal.hidden,true);
    assert.equal(elements.day.hidden,false);
  }
  if(todayOnly)assert.equal(elements.day.value,hosted?today:'all');
  for(const button of buttons){
    button.onclick();
    assert.equal(elements.items.className,button.dataset.view);
    assert.equal(elements.count.textContent,'10 of 10');
    assert(!elements.items.innerHTML.includes('<b>Example</b>'));
  }
  if(preview){
    assert.equal(requests.length,0);
    elements.search.value='cloud';
    elements.search.oninput();
    assert.equal(elements.count.textContent,'1 of 10');
    return;
  } else if(todayOnly){
    assert(requests[1].endsWith(today+'.json'));
  } else if(hosted){
    assert.equal(elements.day.value,'all');
    assert.match(requests[1],/raw\.githubusercontent\.com.*2001-01-01.json/);
    assert(!requests.some(url=>url.includes('2999')));
  } else {
    assert.deepEqual(requests.slice(0,2),['data/generated/dates.json','data/games/2001/2001-01-01.json']);
  }
  assert.equal(requests.filter(r=>r.startsWith('https://collectionapi.')).length,partial?11:12);
  assert.match(elements.items.innerHTML,/Saved bust/);
  assert.match(elements.items.innerHTML,/Marble/);
  if(partial)assert.match(elements.items.innerHTML,/No verified museum link/);
  assert.match(elements.items.innerHTML,/&lt;b&gt;Example/);
  assert.equal((elements.items.innerHTML.match(/Example territory/g)||[]).length,10);
  assert.match(elements.items.innerHTML,/100 BCE/);
  assert.match(elements.items.innerHTML,/Museum details unavailable/);
  assert.equal((elements.items.innerHTML.match(/View museum record/g)||[]).length,partial?9:10);
}
Promise.all([run(false,true,false,false,true),run(false,false,false,true),run(true),run(false),run(false,true),run(false,true,true),run(false,false,true)]).then(()=>console.log('Collection UI checks passed'));
