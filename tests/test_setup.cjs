const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync('assets/setup/setup.js','utf8');

async function simulate({origin='https://friend.github.io',approve=true,status=204,remember=false,session=new Map()}={}){
  const nodes={},requests=[],stored=[];
  const getElementById=id=>nodes[id]??={disabled:true,addEventListener(k,f){this[k]=f}};
  getElementById('repo').textContent='Friend/scores';
  const context={
    document:{getElementById},location:{origin,pathname:'/scores/'},
    confirm:()=>approve,AbortSignal,setTimeout(){},
    sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)},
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
async function branch({fork=true,owner='Source/project',parent='Source/project',session=new Map()}={}){
  const nodes={},redirects=[];
  const getElementById=id=>nodes[id]??={disabled:true,addEventListener(k,f){this[k]=f}};
  getElementById('repo').textContent='OWNER/REPOSITORY';
  const context={
    document:{getElementById},AbortSignal,
    sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v),removeItem:k=>session.delete(k)},
    location:{origin:'https://friend.github.io',pathname:'/scores/assets/setup/index.html',
      replace:url=>redirects.push(url)},
    fetch:async (url,options)=>{
      if(url==='https://api.github.com/repos/friend/scores')
        return {ok:true,json:async()=>({full_name:'Friend/scores',fork,default_branch:'main',parent:{full_name:parent}})};
      assert.equal(url,'https://friend.github.io/scores/tracker.js');
      assert.equal(options.cache,'reload');
      return {ok:true,text:async()=>'globalThis.TRACKER = '+JSON.stringify({repository:owner,upstream:'Source/project'})+';'};
    }
  };
  vm.runInNewContext(script,context);
  await new Promise(resolve=>setImmediate(resolve));
  return {nodes,redirects};
}
(async()=>{
  const fresh=await branch();
  assert.equal(fresh.nodes.repo.textContent,'Friend/scores');
  assert.equal(fresh.nodes.token.disabled,false);
  assert.equal((await branch({fork:false})).nodes.token?.disabled??true,true);
  assert.equal((await branch({parent:'Another/project'})).nodes.token?.disabled??true,true);
  const initialized={owner:'Friend/scores',session:new Map()};
  assert.deepEqual((await branch(initialized)).redirects,['https://friend.github.io/scores/']);
  const returned=await branch(initialized);
  assert.deepEqual(returned.redirects,[]);
  assert.equal(returned.nodes['dashboard-link'].href,'https://friend.github.io/scores/');
  assert.equal(returned.nodes['dashboard-link'].hidden,false);
  for(const entry of ['','index.html','archive.html','collection.html']){
    const redirects=[];
    vm.runInNewContext(fs.readFileSync('assets/js/shared/data.js','utf8'),{
      location:{hostname:'friend.github.io',protocol:'https:',pathname:'/scores/'+entry,replace:p=>redirects.push(p)},
      TRACKER:{repository:'Source/project',upstream:'Source/project'}
    });
    assert.deepEqual(redirects,['assets/setup/index.html']);
  }
  assert.equal((await simulate({origin:'https://someone.github.io'})).requests.length,0);
  assert.equal((await simulate({approve:false})).requests.length,0);
  const failed=await simulate({status:403,remember:true});
  assert.equal(failed.stored.length,0);
  assert.equal(failed.nodes.start.disabled,false);
  assert.match(failed.nodes.status.textContent,/403/);
  assert.equal((await simulate()).stored.length,0);
  const session=new Map();
  const {requests,stored,nodes}=await simulate({remember:true,session});
  assert.match(nodes.status.textContent,/open automatically/);
  assert.equal(session.size,1);
  assert.match(session.get('tracker-setup:friend/scores'),/^\d+$/);
  const resumed=await simulate({session});
  assert.equal(resumed.requests.length,0);
  assert.equal(resumed.nodes.start.disabled,true);
  assert.match(resumed.nodes.status.textContent,/few minutes/);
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
