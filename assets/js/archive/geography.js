'use strict';
const countries=new Map(world.map(w=>[w.name.toLowerCase(),w]));
let aliases,common,areas,materials,periods;
function configureGeography(regions,cultures,mediums,eras){
  for(const [region,names] of Object.entries(regions)){
    for(const name of names)countries.get(name.toLowerCase()).region=region;
  }
  ({aliases,common}=cultures);
  areas=cultures.areas.map(a=>[new RegExp(a.pattern,'i'),a.region,a.point]);
  materials=Object.entries(mediums).map(([k,re])=>[k,new RegExp(re,'i')]);
  periods=eras.slice().reverse();
}
function locate(obj){
  for(const key of ['country','region','culture']){
    const raw=obj[key]?.trim();
    if(!raw)continue;
    const name=raw.split(/\s+\(/)[0].toLowerCase();
    const country=countries.get((aliases[name]||common[name]||name).toLowerCase());
    if(country)return {country:country.name,region:country.region,point:country.center,
      evidence:key==='country'&&!common[name]?'Museum country':'Inferred from '+key};
  }
  const area=areas.find(([pattern])=>pattern.test([obj.country,obj.region,obj.culture].join(' ')));
  if(area)return {region:area[1],point:area[2],evidence:'Cultural area'};
  return {region:obj.region||obj.culture||unknown,evidence:'Unmapped'};
}
function medium(s){
  for(const [label,re] of materials)if(re.test(s))return label;
  return s?'Other':unknown;
}
const yearLabel=y=>y<0?(-y)+' BCE':y+' CE';
const era=y=>!Number.isFinite(y)?unknown:periods.find(e=>e.start===null||y>=e.start).name;
const century=y=>Math.ceil(Math.abs(y)/100)||1;
const period=y=>Number.isFinite(y)?'C'+century(y)+(y<0?' BCE':' CE'):unknown;
function enrich(r,obj){
  const dates=gamePeriod(r);
  const a=dates?r.answer.beginYear:obj.objectBeginDate,b=dates?r.answer.endYear:obj.objectEndDate??a;
  const territory=gamePlace(r);
  const polity=locate({region:r.answer?.polity});
  const match=polity.point?polity:locate({culture:r.answer?.culture});
  const geo=match.point?{...match,evidence:'Estimated from game label'}:locate(obj);
  const place=territory||geo.country||geo.region;
  const source=r.answer?.polity?'Game territory':territory?'Game culture':geo.evidence;
  const year=Number.isFinite(a)&&Number.isFinite(b)&&(dates||a||b)?Math.round((a+b)/2):null;
  return {...r,...geo,place,source,year,era:era(year),century:period(year),medium:medium(obj.medium||obj.classification),
    type:obj.classification?.split('-')[0]||obj.objectName||unknown,name:obj.title||obj.objectName||obj.classification||(r.artifactId?'Archived round '+r.round:'Museum record'),
    date:dates||obj.objectDate||'Undated',culture:r.answer?.culture||obj.culture,material:obj.medium};
}
function inside(ring,x,y){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;
  }
  return hit;
}
function guessed(r){
  if(!r.guess)return unknown;
  if(!r.guessed)r.guessed=world.find(w=>w.rings.reduce((hit,ring)=>inside(ring,r.guess.lng,r.guess.lat)!==hit,false))?.name||'Off land';
  return r.guessed;
}
