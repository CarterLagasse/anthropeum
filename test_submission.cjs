const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const elements = {};
const document = {getElementById:id=>elements[id]??={
  clientWidth:700,value:'',style:{},dataset:{},classList:{toggle(){}},
  viewBox:{baseVal:{}},querySelector(){return this},querySelectorAll(){return []},
  addEventListener(k,f){this[k]=f}
}};
const messages=[];
const window={
  addEventListener(name,fn){this[name]=fn},
  postMessage(data){this.message({source:this,data})}
};
let ok=false,puts=0;
const context=vm.createContext({
  document,window,innerWidth:1100,addEventListener(){},TextEncoder,btoa,
  localStorage:{getItem:()=> 'test-only'},
  chrome:{runtime:{sendMessage:async msg=>{messages.push(msg);return 'saved'}}},
  fetch:async(url,opts)=>{
    if(opts.method!=='PUT')return {status:404};
    puts++;
    return {ok,status:ok?201:422};
  }
});
vm.runInContext(fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0],context);
vm.runInContext(fs.readFileSync('museum_capture/dashboard.js','utf8'),context);
(async()=>{
  elements['score-input'].value='Anthropeum.com · Jan 1 2001\n'+'🟩'.repeat(10)+'\n70,000 · top 20% of players today';
  const submit=()=>elements['score-form'].submit({preventDefault(){}});
  await submit();
  assert.equal(puts,1);
  assert.equal(messages.length,0);
  ok=true;
  await submit();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(puts,2);
  assert.deepEqual({...messages[0]},{type:'archive-score',date:'2001-01-01',score:70000,tiles:'GGGGGGGGGG'});
  assert.equal(messages.length,1);
  assert.match(elements['museum-status'].textContent,/Ten museum links/);
  console.log('Combined submission checks passed');
})();
