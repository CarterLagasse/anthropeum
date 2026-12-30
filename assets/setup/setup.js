'use strict';
const el=id=>document.getElementById(id);
const repo=el('repo').textContent;
const [owner,project]=repo.split('/');
const base='https://github.com/'+repo;
const page='https://'+owner.toLowerCase()+'.github.io/'+project+'/';
const validPage=repo!=='OWNER/REPOSITORY'&&
  [page,page+'index.html'].includes(location.origin+location.pathname);
const statusMessage=text=>{el('status').textContent=text;};
function disable(value){
  for(const id of ['token','remember','start'])el(id).disabled=value;
}
if(validPage){
  el('guide').href=base+'/blob/main/docs/github-token.md';
  el('manual').href=base+'/actions/workflows/initialize.yml';
  el('runs').href=base+'/actions';
  disable(false);
}else{
  statusMessage('Preview only. Open your own fork’s published Pages URL to initialize.');
}

async function waitForDashboard(){
  for(let i=0;i<40;i++){
    await new Promise(resolve=>setTimeout(resolve,6000));
    try{
      const response=await fetch('tracker.js',{cache:'no-store',signal:AbortSignal.timeout(5000)});
      if(!response.ok)continue;
      const config=JSON.parse((await response.text()).trim().replace(/^globalThis\.TRACKER = /,'').replace(/;$/,''));
      if(config.repository===repo){
        location.replace(page+'?initialized='+Date.now());
        return;
      }
    }catch{ /* Pages may still be deploying. */ }
  }
  statusMessage('Deployment is still unconfirmed. Check Initialize Tracker and Publish Tracker in workflow runs, then refresh this page.');
}

let busy=false;
el('setup').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!validPage||busy||!el('token').value.trim())return;
  if(!confirm('Clear all games from '+repo+' on main and initialize this fork?'))return;
  busy=true;
  disable(true);
  statusMessage('Requesting initialization…');
  const token=el('token').value.trim();
  el('token').value='';
  let response;
  try{
    response=await fetch('https://api.github.com/repos/'+repo+'/dispatches',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
      body:JSON.stringify({event_type:'initialize-tracker',client_payload:{confirm:repo}})
    });
  }catch{
    statusMessage('Could not confirm the request. Check workflow runs before retrying.');
  }
  if(response?.status!==204){
    if(response)statusMessage('GitHub declined the request ('+response.status+'). Check your token, fork and Contents write permission.');
    busy=false;
    disable(false);
    return;
  }
  let note='';
  if(el('remember').checked){
    try{localStorage.setItem('anthropeum-github-token:'+repo,token);}
    catch{note='This browser could not save your token. ';}
  }
  statusMessage(note+'GitHub accepted the request. Waiting for your dashboard to publish…');
  void waitForDashboard();
});
