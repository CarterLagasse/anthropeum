'use strict';
async function museum(link,attempts=2){
  const id=link.match(/metmuseum\.org\/art\/collection\/search\/(\d+)/)?.[1];
  if(!id)return {};
  for(let n=0;n<attempts;n++){
    try{
      const res=await fetch('https://collectionapi.metmuseum.org/public/collection/v1/objects/'+id,{signal:AbortSignal.timeout(9000),referrerPolicy:'no-referrer'});
      if(res.ok){const obj=await res.json();if(String(obj.objectID)===id)return obj}
      if(res.status===404)break;
    }catch{}
    if(n+1<attempts)await new Promise(resolve=>setTimeout(resolve,800));
  }
  return {};
}
const metBase='https://www.metmuseum.org/art/collection/search/';
function museumLinks(links){
  if(!Array.isArray(links)||links.length!==10)throw Error();
  const clean=links.map(link=>{
    if(link===null)return null;
    const m=typeof link==='string'&&link.match(/^https:\/\/(?:www\.)?metmuseum\.org\/art\/collection\/search\/([1-9]\d{0,9})\/?$/);
    if(typeof link==='string'&&/^https:\/\/(?:www\.)?clevelandart\.org\/art\/[A-Za-z0-9][\w.-]*\/?$/.test(link)){
      return link.replace('https://clevelandart.org','https://www.clevelandart.org').replace(/\/$/,'');
    }
    if(!m)throw Error();
    return metBase+m[1];
  });
  const present=clean.filter(Boolean);
  if(new Set(present).size!==present.length)throw Error();
  return clean;
}
