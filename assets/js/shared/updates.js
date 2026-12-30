'use strict';

// The browser requests an update. Only the fork's workflow copies application files.
function addUpdateControls(panel){
  const box=document.createElement('div');
  box.className='tracker-updates';
  box.innerHTML=`
    <button class="check-update" disabled>Check for updates</button>
    <div class="update-row">
      <label for="auto-update">Automatic updates</label>
      <button class="update-help" aria-label="What gets updated?" aria-expanded="false" aria-controls="update-info"><sup>?</sup></button>
      <input id="auto-update" type="checkbox" role="switch" disabled>
    </div>
    <div id="update-info" hidden>Every Monday, your score tracker installs new features and fixes. Your scores and archive stay unchanged.</div>
    <div role="status"></div>`;
  panel.append(box);
  const check=box.querySelector('button'),toggle=box.querySelector('input');
  const help=box.querySelector('.update-help'),info=box.querySelector('#update-info');
  help.onclick=()=>{
    info.hidden=!info.hidden;
    help.setAttribute('aria-expanded',String(!info.hidden));
  };
  const status=box.querySelector('[role=status]');
  const report=text=>{status.textContent=text};
  if(!hostedTracker||trackerRepo===TRACKER.upstream){
    toggle.checked=true;
    report('Preview only. Updates run on published forks.');
    return;
  }
  const api='https://api.github.com/repos/'+trackerRepo;
  const file='/contents/update-settings.json';
  let sha,ready=false,busy=false;
  function token(){
    try{return localStorage.getItem('anthropeum-github-token:'+trackerRepo)}catch{return null}
  }
  function controls(){
    check.disabled=busy||!token();
    toggle.disabled=check.disabled||!ready;
  }
  function request(path,method='GET',body){
    const headers={Accept:'application/vnd.github+json'};
    if(method!=='GET'){
      const auth=token();
      if(!auth)throw Error('Save your token on Scores first.');
      headers.Authorization='Bearer '+auth;
      headers['Content-Type']='application/json';
    }
    return fetch(api+path,{method,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),
      headers,body:JSON.stringify(body)});
  }
  async function load(){
    if(busy)return;
    controls();
    if(ready)return;
    busy=true;
    controls();
    try{
      const response=await request(file+'?ref=main');
      let settings;
      if(response.status===404){
        // Before the first switch change, use the default published by Actions.
        const fallback=await fetch('update-settings.json',{cache:'no-store',signal:AbortSignal.timeout(10000)});
        if(!fallback.ok&&fallback.status!==404)throw Error();
        settings=fallback.status===404?{automatic:true}:await fallback.json();
        sha=undefined;
      }else{
        if(!response.ok)throw Error();
        const data=await response.json();
        if(!data.sha)throw Error();
        sha=data.sha;
        settings=JSON.parse(atob(data.content));
      }
      if(typeof settings.automatic!=='boolean')throw Error();
      toggle.checked=settings.automatic;
      ready=true;
      report(token()?'Weekly on Mondays. Checks apply updates immediately.':'Save your token on Scores to manage updates.');
    }catch{report('Could not read the schedule. Reopen this menu to retry.')}
    finally{busy=false;controls()}
  }
  panel.parentElement.querySelector('.more').addEventListener('click',()=>{
    if(!panel.hidden)load();
  });

  async function follow(id){
    for(let i=0;i<20;i++){
      await new Promise(resolve=>setTimeout(resolve,9000));
      const response=await request('/actions/workflows/update-tracker.yml/runs?event=repository_dispatch&per_page=20');
      if(!response.ok)break;
      const run=(await response.json()).workflow_runs.find(r=>r.display_title===id);
      if(!run)continue;
      if(run.status!=='completed'){report('GitHub is checking for updates…');continue}
      if(run.conclusion!=='success')return report('Update '+run.conclusion+'. See Update history for details.');
      const jobs=await request('/actions/runs/'+run.id+'/jobs');
      if(!jobs.ok)break;
      const step=(await jobs.json()).jobs.flatMap(j=>j.steps||[]).find(s=>s.name==='Apply application update');
      if(step?.conclusion==='skipped')return report('Already up to date.');
      if(step?.conclusion==='success')return report('Update applied. Refresh after Publish Score Tracker finishes.');
      break;
    }
    report('Check Update history for the result.');
  }
  async function run(change){
    if(busy)return;
    busy=true;
    controls();
    let saved=false;
    try{
      if(change){
        const automatic=toggle.checked;
        report('Saving schedule…');
        const response=await request(file,'PUT',{branch:'main',sha,
          content:btoa(JSON.stringify({automatic})+'\n'),message:automatic?'Enable weekly updates':'Disable weekly updates'});
        if(!response.ok)throw Error();
        sha=(await response.json()).content.sha;
        saved=true;
        if(!automatic)return report('Weekly updates off. You can still check manually.');
      }
      report('Requesting an update check…');
      const id='Score tracker check '+crypto.randomUUID();
      const response=await request('/dispatches','POST',{event_type:'update-tracker',client_payload:{request:id}});
      if(response.status!==204)throw Error();
      report('Check queued. GitHub will apply available updates.');
      await follow(id);
    }catch{
      if(change&&!saved){
        ready=false;
        toggle.checked=!toggle.checked;
        report('Schedule unconfirmed. Reopen the menu to check it.');
      }else report((saved?'Weekly updates enabled. ':'')+'Check unconfirmed. Review Update history and your token.');
    }finally{busy=false;controls()}
  }
  check.onclick=()=>run(false);
  toggle.onchange=()=>run(true);
}
