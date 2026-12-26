// Fix the browser's local date without depending on the test runner's timezone.
class LocalDate extends Date {
  constructor(...args){if(args.length)super(...args);else super(2001,0,1,23,59)}
}
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('museum_capture/background.js','utf8');
let open = 2;
const links = Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(i+1));
links[4]='https://www.clevelandart.org/art/1900.1';
const rows = links.map((_,i)=>({
  isConnected:true,
  getAttribute:()=>String(open===i),
  click(){open=open===i?-1:i},
  get nextElementSibling(){
    if(open!==i)return null;
    return {matches:s=>s==='.end-round-details',querySelectorAll:()=>[{href:links[i]+'?tracking=1'}]};
  }
}));
const context={Date:LocalDate,
  chrome:{runtime:{onMessage:{addListener(){}}},action:{onClicked:{addListener(){}}}},
  location:{origin:'https://anthropeum.com'},
  document:{querySelectorAll:()=>rows},
  setTimeout:f=>f()
};
vm.runInNewContext(source,context);
(async()=>{
  assert.deepEqual(Array.from(await context.collectLinks()),links);
  assert.equal(open,2);
  context.document.querySelector=()=>({textContent:'70,000'});
  rows.forEach(row=>row.querySelector=()=>({textContent:'7,000'}));
  const game={score:70000,tiles:'GGGGGGGGGG',date:'2001-01-01'};
  assert.equal(await context.collectLinks({...game,score:70001}),null);
  assert.equal(await context.collectLinks({...game,tiles:'BBBBBBBBBB'}),null);
  const store={},opened=[];
  context.chrome.storage={local:{get:async()=>store,set:async obj=>Object.assign(store,obj)}};
  context.chrome.tabs={query:async()=>[{id:1}],create:async tab=>opened.push(tab.url)};
  context.chrome.runtime.getURL=url=>url;
  context.chrome.scripting={executeScript:async ({func,args})=>[{result:await func(...args)}]};
  context.chrome.tabs.query=async()=>[];
  assert.equal(await context.archiveScore(game),'missing');
  context.chrome.tabs.query=async()=>[{id:1}];
  assert.equal(await context.archiveScore(game),'saved');
  assert.deepEqual(Array.from(store['day:2001-01-01']),links);
  assert.deepEqual(opened,['collection.html#2001-01-01']);
  context.chrome.tabs.query=async()=>[];
  assert.equal(await context.archiveScore(game),'existing');
  assert.equal(await context.archiveScore({...game,date:'2001-01-02'}),'not-today');
  assert.equal(await context.archiveScore({...game,date:'2000-12-31'}),'not-today');
  assert.equal(opened.length,1);
  assert.equal(Object.keys(store).length,1);
  open=-1;
  links[9]=links[0];
  assert.equal(await context.collectLinks(),null);
  assert.equal(open,-1);
  links[9]='https://example.org/art/1';
  assert.equal(await context.collectLinks(),null);
  rows.pop();
  assert.equal(await context.collectLinks(),null);
  console.log('Scoreboard capture checks passed');
})();
