'use strict';
function switchPage(){
  const study=location.hash==='#study';
  for(const id of ['archive','study']){
    const active=(id==='study')===study;
    const tab=$(id+'-tab');
    tab.classList.toggle('active',active);
    if(active)tab.setAttribute('aria-current','page');else tab.removeAttribute('aria-current');
    $(id+'-content').hidden=!active;
  }
  const name=study?'Study':'Archive';
  document.title=name+' · Anthropeum';
  document.querySelector('h1').textContent=name;
  if(data.length)draw();
}
if(typeof window!=='undefined'){
  window.addEventListener('hashchange',switchPage);
  switchPage();
}
