const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const code=fs.readFileSync('assets/js/shared/updates.js','utf8');
async function simulate(outcome){
  const nodes={},requests=[];
  const box={querySelector:key=>nodes[key]??={}};
  let open;
  const panel={append(){},parentElement:{querySelector:()=>({addEventListener:(k,f)=>open=f})}};
  const context=vm.createContext({
    hostedTracker:true,trackerRepo:'friend/scores',TRACKER:{upstream:'example/original'},
    document:{createElement:()=>box},localStorage:{getItem:()=> 'test'},
    crypto:{randomUUID:()=> 'fixture'},AbortSignal,atob,btoa,setTimeout:f=>f(),
    fetch:async(url,options)=>{
      assert.ok(url.startsWith('https://api.github.com/repos/friend/scores/'));
      const {method,headers,body}=options;
      if(method==='GET')assert.equal(headers.Authorization,undefined);
      else assert.equal(headers.Authorization,'Bearer test');
      requests.push({url,method,body:body&&JSON.parse(body)});
      let result;
      if(method==='POST')return {status:204};
      if(method==='PUT'){
        if(outcome==='conflict')return {ok:false,status:409};
        result={content:{sha:'new'}};
      }else if(url.includes('/contents/'))result={sha:'old',content:btoa('{"automatic":true}')};
      else if(url.endsWith('/jobs'))result={jobs:[{steps:[{name:'Apply application update',conclusion:outcome}]}]};
      else result={workflow_runs:[{id:12,status:'completed',conclusion:'success',display_title:'Score tracker check fixture'}]};
      return {ok:true,json:async()=>result};
    }
  });
  vm.runInContext(code,context);
  context.addUpdateControls(panel);
  nodes['#update-info'].hidden=true;
  nodes['.update-help'].setAttribute=()=>{};
  nodes['.update-help'].onclick();
  assert.equal(nodes['#update-info'].hidden,false);
  nodes['.update-help'].onclick();
  assert.equal(nodes['#update-info'].hidden,true);
  assert.equal(requests.length,0);
  open();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(nodes.input.checked,true);
  nodes.input.checked=false;
  await nodes.input.onchange();
  assert.equal(requests.length,2);
  assert.equal(requests[1].body.sha,'old');
  assert.equal(JSON.parse(atob(requests[1].body.content)).automatic,false);
  const status=nodes['[role=status]'];
  if(outcome==='conflict'){
    assert.equal(nodes.input.checked,true);
    assert.match(status.textContent,/unconfirmed/);
    return;
  }
  await nodes.button.onclick();
  assert.equal(requests[2].body.event_type,'update-tracker');
  assert.equal(nodes.input.checked,false);
  assert.match(status.textContent,outcome==='success'?/Update applied/:/Already up to date/);
  nodes.input.checked=true;
  await nodes.input.onchange();
  assert.equal(requests[5].body.sha,'new');
  assert.equal(JSON.parse(atob(requests[5].body.content)).automatic,true);
  assert.equal(requests[6].body.event_type,'update-tracker');
}
Promise.all(['skipped','success','conflict'].map(simulate)).then(()=>console.log('Update controls passed'));
