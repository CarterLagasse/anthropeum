// Fix the browser's local date without depending on the test runner's timezone.
class LocalDate extends Date {
  constructor(...args){if(args.length)super(...args);else super(2001,0,1,23,59)}
}
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('extension/background.js','utf8');
let open = 2;
const links = Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(i+1));
links[4]='https://www.clevelandart.org/art/1900.1';
const rows = links.map((_,i)=>({
  isConnected:true,
  getAttribute:()=>String(open===i),
  click(){open=open===i?-1:i},
  get nextElementSibling(){
    if(open!==i)return null;
    return {querySelector:()=>null,matches:s=>s==='.end-round-details',querySelectorAll:()=>[{href:links[i]+'?tracking=1'}]};
  }
}));
const context={Date:LocalDate,URL,
  chrome:{runtime:{onMessage:{addListener(){}}},action:{onClicked:{addListener(){}}}},
  location:{origin:'https://anthropeum.com'},
  document:{querySelectorAll:()=>rows,getElementById:()=>null},
  setTimeout:f=>f()
};
vm.runInNewContext(source,context);
(async()=>{
  assert.deepEqual(Array.from(await context.collectLinks()),links);
  assert.equal(open,2);
  context.document.querySelector=()=>({textContent:'70,000'});
  rows.forEach(row=>row.querySelector=()=>({textContent:'7,000'}));
  const game={score:70000,tiles:'GGGGGGGGGG',date:'2001-01-01'};
  assert.equal(await context.collectLinks({...game,score:70001}),'mismatch');
  assert.equal(await context.collectLinks({...game,tiles:'BBBBBBBBBB'}),'mismatch');
  context.chrome.scripting={executeScript:async ({func,args})=>[{result:await func(...args)}]};
  context.chrome.tabs={query:async()=>[]};
  assert.equal(await context.archiveScore(game),'no-tab');
  context.chrome.tabs.query=async()=>[{id:1}];
  assert.deepEqual(Array.from(await context.archiveScore(game)),links);
  assert.equal(await context.archiveScore({...game,date:'2001-01-02'}),'not-today');
  assert.equal(await context.archiveScore({...game,date:'2000-12-31'}),'not-today');
  context.document.querySelector=()=>null;
  assert.equal(await context.archiveScore(game),'scores');
  context.document.querySelector=()=>({textContent:'70,000'});
  rows[0].isConnected=false;
  assert.equal(await context.archiveScore(game),'panels');
  rows[0].isConnected=true;
  open=-1;
  links[9]=links[0];
  assert.equal(await context.collectLinks(),'duplicates');
  assert.equal(open,-1);
  links[9]='https://example.org/art/1';
  assert.deepEqual({...await context.collectLinks()},{code:'links',round:10,reason:'unrecognized'});
  rows.pop();
  assert.equal(await context.collectLinks(),'rounds');
  // Both Atlas variants use numbered tabs. Simulate delayed shared-panel updates.
  const atlasLinks=Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(100+i));
  let active=0, displayed=0, clicks=0;
  const tabs=Array.from({length:11},(_,i)=>({
    id:'ra-tab-'+i,isConnected:true,
    getAttribute(name){
      if(name==='aria-selected')return String(active===i);
      if(name==='aria-label'&&i)return 'Round '+i+': Sample, 1600, 7,000 points';
    },
    click(){active=i;clicks++}
  }));
  const panel={
    querySelector:()=>null,
    getAttribute(name){if(name==='aria-labelledby')return 'ra-tab-'+displayed},
    querySelectorAll(){return [{href:atlasLinks[displayed-1]+'?ref=mock'}]}
  };
  context.document.querySelectorAll=()=>[];
  context.document.getElementById=id=>id==='ra-panel'?panel:tabs.find(t=>t.id===id);
  context.setTimeout=fn=>{displayed=active;fn()};
  assert.equal(await context.collectLinks({...game,score:70001}),'mismatch');
  assert.equal(clicks,0);
  assert.deepEqual(Array.from(await context.archiveScore(game)),atlasLinks);
  assert.equal(active,0);
  active=displayed=6;
  assert.deepEqual(Array.from(await context.collectLinks(game)),atlasLinks);
  assert.equal(active,6);
  let statsOpen=false;
  const statsToggle={getAttribute:()=>String(statsOpen),click(){statsOpen=!statsOpen}};
  const played={dayId:game.date,results:atlasLinks.map((_,i)=>({
    totalScore:7000,timeScore:3000,geoScore:4000,yearError:i,distanceKm:12.4,
    guess:{lat:1.25,lng:-40,year:-100+i},artifact:{title:'excluded'}
  }))};
  context.localStorage={getItem:key=>key==='anthropeum:played:v2:'+game.date?JSON.stringify(played):null};
  context.document.querySelector=sel=>({
    '.ra-dist-line':{textContent:'You placed in the top 12%.'},
    '.pr-toggle':statsToggle,'.pr-lede':{textContent:'against an average day of 71,200.'}
  })[sel];
  context.document.querySelectorAll=sel=>sel==='#pr-list .pr-row' && statsOpen ?
    atlasLinks.map((_,i)=>({querySelector:k=>({textContent:k==='.pr-score'?'7,000':
      'against the average: '+['+100','\u22121,200','\u00b10'][i%3]})})):[];
  for(const r of played.results){
    r.inPolygon=false;
    Object.assign(r.artifact,{civilization:{polity:'Example'},culture:'Sample',beginYear:-100,endYear:25});
  }
  panel.__reactFiber$test={get memoizedProps(){
    return {map:{props:{review:{pin:{n:displayed===2?1:displayed,score:7000,guess:{lat:1.25,lng:-40}}},
      civilization:{features:[{geometry:{type:'MultiPolygon',coordinates:[[[[0,0],[0,2],[2,0],[0,0]]]]}}]},
      answerInfo:{distanceKm:12.4},truthPin:{lat:1.36152,lng:-40}}}};
  }};
  const captured=await context.archiveScore({date:game.date,stats:true});
  assert.equal(captured.rounds[0].answer.polity,'Example');
  assert.equal(captured.rounds[0].answer.pin.lng,-40);
  assert.equal(captured.rounds[0].answer.outline[0],'0,0 0,200 200,0');
  assert.equal(captured.rounds[1].answer.outline,undefined);
  assert.equal(captured.rounds[1].answer.pin,undefined);
  assert.equal(captured.rounds[0].answer.beginYear,-100);
  assert.equal(captured.rounds[0].answer.title,undefined);
  assert.equal(await context.pastRounds(game.date),null);
  assert.equal(captured.pct,12);
  assert.equal(captured.vsAverage,-1200);
  assert.equal(captured.rounds[1].vsAverage,-1200);
  assert.equal(captured.rounds[0].vsAverage,100);
  assert.equal(captured.rounds[9].guess.year,-91);
  assert.equal(captured.rounds[0].locationScore,4000);
  assert.equal(captured.rounds[0].timeScore,3000);
  assert.equal(captured.rounds[0].artifact,undefined);
  assert.equal(statsOpen,false);
  assert.equal(active,6);
  played.results[0].totalScore++;
  assert.equal(await context.archiveScore({...game,stats:true}),'stats');
  let moreOpen=false, toggles=0;
  const more={
    isConnected:true,
    click(){moreOpen=!moreOpen;toggles++},
    getAttribute:()=>String(moreOpen)
  };
  const visibleLinks=panel.querySelectorAll;
  panel.querySelectorAll=()=>!moreOpen?[]:visibleLinks();
  panel.querySelector=selector=>selector.includes('reveal-more-link')?more:null;
  assert.deepEqual(Array.from(await context.collectLinks(game)),atlasLinks);
  assert.equal(toggles,20);
  assert.equal(moreOpen,false);
  assert.equal(active,6);
  atlasLinks[4]='https://example.org/unknown';
  assert.deepEqual({...await context.archiveScore(game)},{code:'links',round:5,reason:'unrecognized'});
  panel.querySelectorAll=()=>[];
  assert.deepEqual({...await context.archiveScore(game)},{code:'links',round:1,reason:'no-anchor'});
  assert.equal(active,6);
  const keys=['anthropeum:played:v2:1999-01-01','anthropeum:played:v2:2001-01-01','other','anthropeum:progress:v1:1998-01-01'];
  context.localStorage={length:keys.length,key:i=>keys[i],getItem:key=>key===keys[0]?JSON.stringify({...played,dayId:'1999-01-01'}):null};
  const compact={'1998-02-01':{dayId:'1998-02-01',total:70000,rounds:played.results.map((r,i)=>({
    id:'sample-'+i,total:7000,geo:4000,time:3000,yearError:i,distanceKm:12.4,inPolygon:false,guess:r.guess
  }))}};
  compact['1998-02-01'].rounds[0].guess={lat:10,lng:225,year:1234};
  const fullRead=context.localStorage.getItem;
  context.localStorage.getItem=key=>key==='anthropeum:archive:v1'?JSON.stringify(compact):fullRead(key);
  assert.deepEqual(Array.from((await context.pastRounds('scan')).dates),['1999-01-01','1998-02-01']);
  const old=await context.pastRounds('1998-02-01');
  assert.equal(old[0].artifactId,'sample-0');
  assert.equal(old[0].guess.lng,-135);
  assert.equal(old[0].locationScore,4000);
  assert.equal(old[0].url,undefined);
  assert.equal((await context.pastRounds('1999-01-01')).length,10);
  tabs.pop();
  assert.equal(await context.collectLinks(game),'rounds');
  console.log('Classic and Atlas scoreboard capture checks passed');
})();
