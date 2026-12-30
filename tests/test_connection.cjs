const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=path=>fs.readFileSync(path,'utf8');
const tracker='https://owner.github.io/tracker/';
const manifest=JSON.parse(source('extension/manifest.json'));
assert.deepEqual(manifest.host_permissions,['https://anthropeum.com/*']);
assert(!manifest.content_scripts);

async function popup(repository){
  const elements={};
  let registered,connected,reloaded;
  const chrome={
    storage:{local:{get:async()=>({}),remove:async()=>{},set:async data=>connected=data.tracker}},
    tabs:{query:async()=>[{id:123,url:tracker+'index.html'}],reload:async id=>reloaded=id},
    permissions:{request:async p=>{
      assert.equal(p.origins[0],'https://owner.github.io/*');
      return true;
    }},
    scripting:{
      executeScript:async()=>[{result:repository}],
      getRegisteredContentScripts:async()=>[],
      registerContentScripts:async value=>registered=value[0]
    }
  };
  vm.runInNewContext(source('extension/connect.js'),{chrome,URL,window:{close(){}},
    document:{getElementById:id=>elements[id]??={hidden:true}}});
  await new Promise(resolve=>setImmediate(resolve));
  if(repository!=='Owner/tracker'){
    assert.equal(elements.connect.hidden,true);
    return;
  }
  await elements.connect.onclick();
  assert.equal(connected,tracker);
  assert.equal(reloaded,123);
  assert.deepEqual([...registered.matches],[tracker,tracker+'index.html']);
}

(async()=>{
  await popup('Other/tracker');
  await popup('Owner/tracker');
  let listener,queries=0;
  const chrome={runtime:{id:'ext',onMessage:{addListener(fn){listener=fn}}},
    storage:{local:{get:async()=>({tracker})}},
    tabs:{query:async()=>{queries++;return []}}};
  vm.runInNewContext(source('extension/background.js'),{chrome,URL});
  const scan=url=>new Promise(resolve=>listener({type:'past-rounds',date:'scan'},
    {url,id:'ext',frameId:0,tab:{}},resolve));
  await scan('https://owner.github.io/another/');
  await scan('https://other.github.io/tracker/');
  assert.equal(queries,0);
  await scan(tracker);
  assert.equal(queries,1);
  const context=vm.createContext({location:{protocol:'https:',hostname:'other.github.io',pathname:'/tracker/'},
    TRACKER:{repository:'Owner/tracker'},fetch(){throw Error('Wrong destination')}});
  vm.runInContext(source('assets/js/shared/data.js'),context);
  await assert.rejects(vm.runInContext("read('generated/scores.json')",context),/Initialize/);
  console.log('Tracker connection and wrong-owner checks passed');
})();
