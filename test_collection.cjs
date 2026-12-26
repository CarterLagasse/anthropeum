const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const js = fs.readFileSync('collection.html', 'utf8').split('<script>')[1].split('</script>')[0];
async function run(preview) {
  const elements = {};
  const buttons = ['gallery','catalog','timeline'].map(view => ({dataset:{view},setAttribute(){}}));
  const document = {
    querySelectorAll: () => buttons,
    getElementById: id => elements[id] ??= {value:'',replaceChildren(){},setAttribute(){},add(o){this.value ||= o.value}}
  };
  const requests = [];
  const links=Array.from({length:10},(_,i)=>'https://www.metmuseum.org/art/collection/search/'+(i+1));
  const fetch = async url => {
    requests.push(url);
    if(url.startsWith('https://collectionapi.metmuseum.org/')){
      const objectID=Number(url.split('/').pop());
      if(objectID===10)throw Error();
      return {ok:true,json:async()=>({objectID,title:'<b>Example</b>',objectBeginDate:100-objectID})};
    }
    return {ok:true,json:async()=>url.endsWith('dates.json') ? ['2999-01-01','2001-01-01'] :
      {date:'2001-01-01',links}};
  };
  const storage={};
  const localStorage={getItem:k=>storage[k],setItem:(k,v)=>storage[k]=v};
  vm.runInNewContext(js,{document,localStorage,AbortSignal,location:{protocol:preview?'file:':'https:'},Option:class{constructor(t,v){this.value=v}},fetch});
  await new Promise(resolve=>setImmediate(resolve));
  for(const button of buttons){
    button.onclick();
    assert.equal(elements.items.className,button.dataset.view);
    assert.equal(elements.count.textContent,'10 of 10');
    assert(!elements.items.innerHTML.includes('<b>Example</b>'));
  }
  if(preview){
    assert.equal(requests.length,0);
    elements.search.value='cloud';
    elements.search.oninput();
    assert.equal(elements.count.textContent,'1 of 10');
    document.getElementById('game-date').value='2001-01-01';
    document.getElementById('links').value=links.join(' ');
    await elements['save-links'].onsubmit({preventDefault(){}});
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(JSON.parse(Object.values(storage)[0]),{'2001-01-01':links});
  } else {
    assert.deepEqual(requests.slice(0,2),['collection/dates.json','collection/2001/2001-01-01.json']);
  }
  assert.equal(requests.filter(r=>r.startsWith('https:')).length,10);
  assert.match(elements.items.innerHTML,/&lt;b&gt;Example/);
  assert.match(elements.items.innerHTML,/Museum details unavailable/);
  assert.equal((elements.items.innerHTML.match(/View museum record/g)||[]).length,10);
}
Promise.all([run(true),run(false)]).then(()=>console.log('Collection UI checks passed'));
