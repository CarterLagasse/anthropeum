(() => {
  'use strict';
  const root=document.documentElement;
  const system=matchMedia('(prefers-color-scheme: dark)');
  const key='anthropeum-theme:'+location.pathname.replace(/[^/]*$/,'');
  const palette={
    Blue:['#226899','#91ceff'], Indigo:['#4849ab','#aeb5ff'],
    Violet:['#7541a9','#ceaaff'], Plum:['#923b88','#efaae4'],
    Rose:['#a62e59','#ff9abb'], Coral:['#ad4136','#ffab9b'],
    Orange:['#aa4c0b','#ffb375'], Amber:['#896007','#ffd16c'],
    Olive:['#637119','#c1d875'], Forest:['#287044','#85d69b'],
    Teal:['#087570','#6adbd2'], Slate:['#536274','#b9c9dc']
  };
  let mode='System',color='Blue';
  const modes=['Light','Dark','System'];
  function load(){
    let saved;
    try{saved=JSON.parse(localStorage.getItem(key))}catch{}
    mode=modes.includes(saved?.mode)?saved.mode:'System';
    color=Object.hasOwn(palette,saved?.color)?saved.color:'Blue';
    apply();
  }
  function apply(){
    const dark=mode==='System'?system.matches:mode==='Dark';
    root.dataset.theme=dark?'dark':'light';
    const style=root.style;
    for(const prop of ['--accent','--accent-wash','--page','--surface','--hair','--axis'])style.removeProperty(prop);
    if(color!=='Blue'){
      style.setProperty('--accent',palette[color][Number(dark)]);
      const base=dark?'#101317':'white';
      const tint=(prop,amount)=>style.setProperty(prop,'color-mix(in srgb,var(--accent) '+amount+'%, '+base+')');
      tint('--page',5);
      tint('--surface',dark?10:1);
      tint('--accent-wash',dark?19:13);
      tint('--hair',dark?23:20);
      tint('--axis',34);
    }
    document.querySelectorAll('.tracker-menu [data-choice]').forEach(button=>{
      const value=button.dataset.choice;
      button.setAttribute('aria-pressed',String(value===mode||value===color));
      if(Object.hasOwn(palette,value))button.style.setProperty('--sample',palette[value][Number(dark)]);
    });
  }
  load();
  system.addEventListener('change',apply);
  addEventListener('storage',event=>{if(event.key===key||event.key===null)load()});

  document.addEventListener('DOMContentLoaded',()=>{
    const header=document.querySelector('.page-heading,.gallery-heading');
    if(!header)return;
    const menu=document.createElement('div');
    menu.className='tracker-menu';
    menu.innerHTML=`
      <button class="more" aria-label="Score tracker settings" aria-expanded="false" aria-controls="tracker-options">•••</button>
      <div id="tracker-options" hidden>
        <button class="theme-toggle" aria-expanded="false" aria-controls="theme-options">Theme</button>
        <div id="theme-options" hidden>
          <div class="modes" role="group" aria-label="Appearance"></div>
          <div class="color-title">Theme color</div>
          <div class="swatches" role="group" aria-label="Theme color"></div>
        </div>
      </div>`;
    header.append(menu);
    const more=menu.querySelector('.more'),panel=menu.querySelector('#tracker-options');
    const theme=menu.querySelector('.theme-toggle'),options=menu.querySelector('#theme-options');
    function toggle(button,element,open){
      element.hidden=!open;
      button.setAttribute('aria-expanded',String(open));
    }
    more.onclick=()=>toggle(more,panel,panel.hidden);
    theme.onclick=()=>toggle(theme,options,options.hidden);
    for(const value of [...modes,...Object.keys(palette)]){
      const choice=document.createElement('button');
      choice.dataset.choice=value;
      const isMode=modes.includes(value);
      if(isMode)choice.textContent=value;
      else{
        choice.title=value;
        choice.setAttribute('aria-label',value);
      }
      choice.onclick=()=>{
        if(isMode)mode=value;
        else color=value;
        apply();
        try{localStorage.setItem(key,JSON.stringify({mode,color}))}catch{}
      };
      menu.querySelector(isMode?'.modes':'.swatches').append(choice);
    }
    apply();
    if((hostedTracker||local)&&trackerRepo){
      const link=(label,path)=>{
        const a=document.createElement('a');
        a.href='https://github.com/'+trackerRepo+path;
        a.target='_blank';
        a.rel='noopener';
        a.textContent=label;
        panel.append(a);
      };
      link('Download backup','/archive/refs/heads/main.zip');
      link('Extension setup','/blob/main/extension/README.md');
      if(trackerRepo!==TRACKER.upstream||local){
        addUpdateControls(panel);
        if(hostedTracker)link('Update history','/actions/workflows/update-tracker.yml');
      }
      link('Reset personal data…','/actions/workflows/reset.yml');
    }
    const close=()=>toggle(more,panel,false);
    document.addEventListener('click',e=>{if(!menu.contains(e.target))close()});
    document.addEventListener('focusin',e=>{if(!menu.contains(e.target))close()});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!panel.hidden){close();more.focus()}
    });
  });
})();
