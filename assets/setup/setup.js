'use strict';
const el=id=>document.getElementById(id);
let repo=el('repo').textContent;
let validPage=false,page;
let busy=false;
const pendingKey=()=> 'tracker-setup:'+repo.toLowerCase();
const waitLimit=5*60*1000;
function openDashboard(){
  // Stop if the dashboard just sent this tab back with stale settings.
  let repeated=false;
  try{
    const key='tracker-opened:'+repo.toLowerCase();
    repeated=Date.now()-Number(sessionStorage.getItem(key))<60000;
    sessionStorage.removeItem(pendingKey());
    sessionStorage.setItem(key,String(Date.now()));
  }catch{}
  if(repeated){
    disable(true);
    statusMessage('Setup is complete. If Scores still redirects here, press Ctrl+Shift+R to refresh.');
    el('dashboard-link').href=page;
    el('dashboard-link').hidden=false;
    return;
  }
  location.replace(page);
}
function showProgress(text){
  busy=true;
  disable(true);
  el('start').textContent=text;
}
const statusMessage=text=>{el('status').textContent=text;};
function disable(value){
  for(const id of ['token','remember','start'])el(id).disabled=value;
}
function connectSetup(){
  const [owner,project]=repo.split('/');
  page='https://'+owner.toLowerCase()+'.github.io/'+project+'/';
  const entry=location.origin+location.pathname;
  if(![page,page+'index.html',page+'assets/setup/index.html'].includes(entry)){
    statusMessage('Open your own fork’s published Pages URL to initialize.');
    return;
  }
  validPage=true;
  el('repo').textContent=repo;
  const base='https://github.com/'+repo;
  el('guide').href=base+'/blob/main/docs/github-token.md';
  el('manual').href=base+'/actions/workflows/initialize.yml';
  el('runs').href=base+'/actions';
  let started;
  try{started=Number(sessionStorage.getItem(pendingKey()));}catch{}
  if(started>0 && Date.now()-started<waitLimit){
    void waitForDashboard(started);
  }else disable(false);
}

async function setupBranch(){
  const host=/^https:\/\/([a-z0-9-]+)\.github\.io$/.exec(location.origin);
  const path=/^\/([\w.-]+)\/assets\/setup\/index\.html$/.exec(location.pathname);
  if(!host||!path){
    statusMessage('Preview only. Open your own fork’s published Pages URL to initialize.');
    return;
  }
  const candidate=host[1]+'/'+path[1];
  el('repo').textContent=candidate;
  statusMessage('Checking your fork…');
  try{
    const response=await fetch('https://api.github.com/repos/'+candidate,{signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw Error();
    const info=await response.json();
    if(!info.fork||info.default_branch!=='main'||info.full_name.toLowerCase()!==candidate.toLowerCase()){
      statusMessage('Setup requires a GitHub fork with main as its default branch.');
      return;
    }
    repo=info.full_name;
    page=location.origin+'/'+path[1]+'/';
    const config=await readConfig();
    if(config.repository.toLowerCase()===repo.toLowerCase()){
      openDashboard();
      return;
    }
    if(config.repository!==config.upstream||info.parent?.full_name.toLowerCase()!==config.upstream.toLowerCase()){
      statusMessage('Start with a fresh fork of the original score tracker.');
      return;
    }
    statusMessage('');
    connectSetup();
  }catch{
    statusMessage('Could not verify this fork. Refresh to retry or run Initialize Score Tracker in GitHub Actions.');
  }
}
if(repo==='OWNER/REPOSITORY')void setupBranch();
else connectSetup();

async function readConfig(){
  // Refresh the exact cache entry used by the dashboard's script tag.
  const response=await fetch(page+'tracker.js',{cache:'reload',signal:AbortSignal.timeout(5000)});
  if(!response.ok)throw Error();
  return JSON.parse((await response.text()).trim().replace(/^globalThis\.TRACKER = /,'').replace(/;$/,''));
}

async function waitForDashboard(started,note=''){
  showProgress('Setting up your score tracker…');
  while(Date.now()-started<waitLimit){
    const seconds=Math.floor((Date.now()-started)/1000);
    statusMessage(note+'GitHub accepted your request. Your dashboard will open automatically. This may take a few minutes. ('+seconds+'s)');
    await new Promise(resolve=>setTimeout(resolve,5000));
    try{
      const config=await readConfig();
      if(config.repository.toLowerCase()===repo.toLowerCase()){
        openDashboard();
        return;
      }
    }catch{ /* Pages may still be deploying. */ }
  }
  el('start').textContent='Waiting for deployment';
  statusMessage('Check workflow runs, then refresh this page. If initialization succeeded, you don’t need to submit again.');
}

el('setup').addEventListener('submit',async event=>{
  event.preventDefault();
  if(!validPage||busy||!el('token').value.trim())return;
  if(!confirm('Clear all games from '+repo+' on main and initialize this fork?'))return;
  showProgress('Sending request…');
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
    el('start').textContent='Initialize my score tracker';
    disable(false);
    return;
  }
  let note='';
  if(el('remember').checked){
    try{localStorage.setItem('anthropeum-github-token:'+repo,token);}
    catch{note='This browser could not save your token. ';}
  }
  const started=Date.now();
  try{sessionStorage.setItem(pendingKey(),String(started));}catch{}
  void waitForDashboard(started,note);
});
