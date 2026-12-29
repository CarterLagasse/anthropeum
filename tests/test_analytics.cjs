const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const context=vm.createContext({location:{hostname:'example.org'},document:{getElementById:()=>({})}});
const run=s=>vm.runInContext(s,context);
for(const file of ['vendor/world','shared/data','shared/formatting','shared/scoring',
    'archive/geography','archive/filters','archive/map','archive/analytics','archive/study','archive/archive']){
  run(fs.readFileSync('assets/js/'+file+'.js','utf8').replace(/init\(\);\s*$/,''));
}
const refs=['regions','cultures','mediums','eras'].map(name=>JSON.parse(fs.readFileSync('data/reference/'+name+'.json','utf8')));
run('configureGeography(...'+JSON.stringify(refs)+')');
assert.equal(run("locate({culture:'China'}).country"),'China');
assert.equal(run("locate({culture:'Byzantine'}).country"),undefined);
assert.equal(run("locate({country:'France'}).region"),'Western Europe');
assert.equal(run("locate({region:'France'}).country"),'France');
assert.equal(run("locate({culture:'French'}).region"),'Western Europe');
assert.equal(run("locate({country:'France'}).evidence"),'Museum country');
assert.equal(run("locate({}).point"),undefined);
assert.equal(run("guessed({guess:{lat:48.85,lng:2.35}})"),'France');
assert.equal(run("guessed({guess:{lat:0,lng:0}})"),'Off land');
assert.equal(run("enrich({},{objectBeginDate:-500,objectEndDate:-400}).year"),-450);
assert.equal(run("period(-400)"),'C4 BCE');
assert.equal(run("avg([{}, {score:0},{score:4000}],'score')"),2000);
assert.equal(run("lost([{}, {locationScore:0},{locationScore:4100}])"),5900);
assert.equal(run("medium('Glazed stoneware')"),'Ceramics');
assert.equal(run("pct(1,8)"),'12.5%');
for(const max of [5000,10000]){
  for(const [percent,band] of [[0,'red'],[30,'yellow'],[60,'green'],[90,'blue'],[100,'blue']]){
    const value=max*percent/100;
    assert.ok(run('points('+value+','+max+')').includes('var(--'+band+')'));
    if(percent>0&&percent<100)assert.ok(!run('points('+(value-1)+','+max+')').includes('var(--'+band+')'));
  }
}
run('svg.setAttribute=()=>{};zoom(0.5,[60,0])');
assert.equal(run('extent[2]'),180);
assert.equal(run('extent[0]'),-60);
run(`
  const miss={country:'China',region:'Eastern Asia',distanceKm:800,locationScore:2200,
    year:1100,yearError:500,guess:{lat:35.68,lng:139.69,year:1600}};
  const sample=[miss,{...miss},{...miss,yearError:0,distanceKm:0,locationScore:5000}];
`);
assert.equal(run('missPairs(sample,true)[0].guess'),'Japan');
assert.equal(run('missPairs(sample,true)[0].items.length'),2);
assert.equal(run('missPairs(sample,false)[0].items.length'),2);
assert.equal(run('missPairs(sample,false)[0].guess'),'Early modern');
assert.equal(run("studyRanks([...sample,{region:'Western Asia',locationScore:200}],'region','locationScore')[0].name"),'Western Asia');
assert.equal(run("routeSegments([170,10],[-170,20]).length"),2);
assert.equal(run("routeSegments([170,10],[-170,20])[0][3]"),15);
assert.equal(run("routeSegments([0,10],[20,30]).length"),1);
console.log('Archive geography, period and scoring checks passed');

run(`const recorded=enrich({...miss,answer:{polity:'Example',beginYear:-300,endYear:-100,inside:false,
  pin:{lat:10,lng:40}}},{country:'France',objectBeginDate:200});
  document.getElementById=()=>({querySelectorAll:()=>[]});
  drawRoutes('',[recorded,{...recorded,answer:{inside:true}},{...recorded,answer:undefined}]);`);
assert.equal(run('recorded.year'),-200);
assert.equal(run('recorded.place'),'Example');
assert.equal(run('missPairs([recorded],true)[0].actual'),'Example');
assert.equal(run('svg.innerHTML.split("route-line").length-1'),2);
assert.ok(run('svg.innerHTML.includes(\'x2="40" y2="-10"\')'));
assert.equal(run('routeEnd({...recorded,answer:{inside:true}})'),null);
assert.equal(run('routeEnd({...recorded,point:null,answer:null})'),null);
assert.equal(run('routeStatus(recorded)'),'Game boundary');
assert.equal(run('routeStatus({...recorded,answer:null})'),'Estimated direction');
assert.ok(Math.abs(run('routeEnd({guess:{lat:0,lng:0},distanceKm:111.195,point:[10,0]})[0]')-1)<0.00001);

assert.equal(run("territoryPaths(['0,0 100,0 0,100;0,0 10,0 0,10'])[0]"),'M0,0L1,0L0,-1ZM0,0L0.1,0L0,-0.1Z');
assert.equal(run("validOutline(['0,0 invalid 0,100'])"),false);
assert.equal(run("territoryPaths(['17900,0 -17900,0 17900,100'])[0]"),'M179,0L181,0L179,-1Z');
