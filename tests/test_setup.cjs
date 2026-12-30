const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync('assets/setup/setup.js','utf8');

async function simulate({origin='https://friend.github.io',approve=true,status=204,remember=false}={}){
  const nodes={},requests=[],stored=[];
  const getElementById=id=>nodes[id]??={disabled:true,addEventListener(k,f){this[k]=f}};
  getElementById('repo').textContent='Friend/scores';
  const context={
    document:{getElementById},location:{origin,pathname:'/scores/'},
    confirm:()=>approve,AbortSignal,setTimeout(){},
    localStorage:{setItem:(...args)=>stored.push(args)},
    fetch:async(url,options)=>{requests.push({url,options});return {status}}
  };
  vm.runInNewContext(script,context);
  getElementById('token').value='fixture-only';
  getElementById('remember').checked=remember;
  const submit=()=>nodes.setup.submit({preventDefault(){}});
  await Promise.all([submit(),submit()]);
  return {requests,stored,nodes};
}
(async()=>{
  assert.equal((await simulate({origin:'https://someone.github.io'})).requests.length,0);
  assert.equal((await simulate({approve:false})).requests.length,0);
  const failed=await simulate({status:403,remember:true});
  assert.equal(failed.stored.length,0);
  assert.equal(failed.nodes.start.disabled,false);
  assert.match(failed.nodes.status.textContent,/403/);
  assert.equal((await simulate()).stored.length,0);
  const {requests,stored,nodes}=await simulate({remember:true});
  assert.equal(requests.length,1);
  assert.equal(requests[0].url,'https://api.github.com/repos/Friend/scores/dispatches');
  assert.equal(requests[0].options.method,'POST');
  assert.deepEqual(JSON.parse(requests[0].options.body),{
    event_type:'initialize-tracker',client_payload:{confirm:'Friend/scores'}});
  assert.deepEqual(stored,[['anthropeum-github-token:Friend/scores','fixture-only']]);
  assert.equal(nodes.token.value,'');
  assert.equal(nodes.start.disabled,true);
  console.log('Initialization dispatch and confirmation checks passed');
})();
