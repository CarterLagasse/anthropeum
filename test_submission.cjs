// Fix the browser's local date without depending on the test runner's timezone.
class LocalDate extends Date {
  constructor(...args){if(args.length)super(...args);else super(2001,0,1,23,59)}
}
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
  Date:LocalDate,atob,TextDecoder,document,window,innerWidth:1100,addEventListener(){},TextEncoder,btoa,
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
  const original=elements['score-input'].value;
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
  const input=elements['score-input'];
  input.value=original;
  input.input();
  assert.equal(elements['score-save'].textContent,'Retry archive only');
  await submit();
  assert.equal(messages.length,2);
  assert.equal(puts,2);
  input.value=original.replace('70,000','70,001');
  await submit();
  assert.equal(messages.length,2);
  assert.equal(puts,2);
  const past=original.replace('Jan 1 2001','Dec 31 2000');
  input.value=past;
  input.input();
  assert.equal(elements['score-save'].textContent,'Add score');
  await submit();
  input.value=past;
  await submit();
  assert.equal(messages.length,2);
  assert.equal(puts,3);
  vm.runInContext("savedScores.delete('2001-01-01')",context);
  context.fetch=async(url,opts)=>{
    assert.notEqual(opts.method,'PUT');
    return url.includes('/contents/data/') ? {ok:true,json:async()=>({content:Buffer.from(original).toString('base64')})} : {status:404};
  };
  input.value=original;
  await submit();
  assert.equal(messages.length,3);
  console.log('Combined submission checks passed');
})();
