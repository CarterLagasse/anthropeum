'use strict';
const connect=document.getElementById('connect');
const disconnect=document.getElementById('disconnect');
const message=document.getElementById('message');
const id='scores';
const permission=base=>({origins:[new URL(base).origin+'/*']});

async function clearConnection(previous,next){
  await chrome.storage.local.remove('tracker');
  if((await chrome.scripting.getRegisteredContentScripts({ids:[id]})).length)
    await chrome.scripting.unregisterContentScripts({ids:[id]});
  if(previous&&new URL(previous).origin!==next)
    await chrome.permissions.remove(permission(previous));
}

async function setup(){
  const {tracker}=await chrome.storage.local.get('tracker');
  document.getElementById('current').textContent=tracker?'Connected to '+tracker:'No score tracker connected.';
  disconnect.hidden=!tracker;
  disconnect.onclick=async()=>{
    await clearConnection(tracker);
    location.reload();
  };
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const url=new URL(tab.url);
  if(url.protocol!=='https:'||!/^([a-z0-9-]+)\.github\.io$/.test(url.hostname)||
    !/^\/[a-zA-Z0-9_][\w.-]*\/(index\.html)?$/.test(url.pathname))return;
  const base=url.origin+url.pathname.replace(/index\.html$/,'');
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},
    func:()=>document.getElementById('museum-status')?.dataset.repository});
  if(!result||result.toLowerCase()!==(url.hostname.split('.')[0]+'/'+url.pathname.split('/')[1]).toLowerCase())return;
  message.textContent='Only connect your own score tracker. '+result+' will be able to request your completed games and guesses.';
  connect.hidden=false;
  connect.onclick=async()=>{
    connect.disabled=true;
    try{
      if(!await chrome.permissions.request(permission(base))){
        message.textContent='Site access was declined.';
        return;
      }
      await clearConnection(tracker,url.origin);
      await chrome.scripting.registerContentScripts([{id,js:['dashboard.js'],
        matches:[base,base+'?*',base+'index.html',base+'index.html?*'],persistAcrossSessions:true}]);
      await chrome.storage.local.set({tracker:base});
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['dashboard.js']});
      window.close();
    }catch{
      message.textContent='Connection failed. Reopen Scores and try again.';
    }finally{connect.disabled=false;}
  };
}
setup().catch(()=>{message.textContent='Open your initialized Scores page and try again.';});
