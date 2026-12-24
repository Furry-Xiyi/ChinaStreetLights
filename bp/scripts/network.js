import {readGround} from './pole-ground.js';
const NS='xylight:';
export const STYLES=Object.freeze(['blade','cobra','solar','lantern','globe','flood','tunnel','wallpack']);
export const SIDE_ONLY=new Set(['blade','cobra','solar','flood','tunnel','wallpack']);
export const sides=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]];
export const up=[0,1,0],down=[0,-1,0];
export const key={links:NS+'links',profile:NS+'profile',mount:NS+'mount',dir:NS+'dir',lit:NS+'lit'};
export const ids=Object.fromEntries(STYLES.flatMap(style=>['pole','head'].map(part=>[NS+style+'_'+part,{style,part}])));
// Extra side heads share the stock pole and need only a direction and a light bit.
export const EXTRA={twin:'blade',bell:'lantern',apron:'flood',crossing:'wallpack'};
for(const [head,style] of Object.entries(EXTRA))ids[NS+head+'_head']={style,part:'head',fixed:true};
export const STRIPS={median:'blade',gallery:'tunnel',canopy:'wallpack'};
for(const [head,style] of Object.entries(STRIPS))ids[NS+head+'_head']={style,part:'head',fixed:true,strip:NS+head+'_head'};
const sideHead=b=>classify(type(b))?.fixed||state(b.permutation,key.mount)==='side';
export function classify(id){return typeof id==='string'&&id.startsWith(NS)?ids[id.replace(/_pole_(?:slope_foot|rise)$/,'_pole')]:undefined}
export function position(b){return {x:b.x,y:b.y,z:b.z}}
export function at(d,p,[x,y,z]){try{return d.getBlock({x:p.x+x,y:p.y+y,z:p.z+z});}catch{return undefined;}}
function type(b){try{return b?.typeId;}catch{return undefined;}}
function state(p,k){return p.getState(k);}
function same(b,s,part){const m=classify(type(b));return m?.style===s&&m.part===part;}
const grounds=b=>!!readGround(b)||b?.isSolid===true||((b?.isSolid==null)&&!!type(b)&&!b.isAir&&!b.isLiquid&&!classify(type(b))&&!['minecraft:air','minecraft:water','minecraft:lava'].includes(type(b)));
export function isNight(t){return t>=12000&&t<23000}
const cardinal=['north','east','south','west'];
export function headAnchor(ns,below,old,style,face,fixed=false){
 const view=fixed?-1:cardinal.indexOf(state(old,'minecraft:cardinal_direction'));
 const oldDir=state(old,key.dir),oldMount=fixed?'side':state(old,key.mount),fallback=view<0?0:view;
 const clicked=typeof face==='string'?cardinal.indexOf(face.toLowerCase()):-1;
 if(clicked>=0&&same(ns[(clicked+2)%4],style,'pole'))return {mount:'side',dir:clicked,supported:true};
 if(!fixed&&!SIDE_ONLY.has(style)&&face?.toLowerCase()==='up'&&same(below,style,'pole'))return {mount:'top',dir:fallback,supported:true};
 if(oldMount==='side'&&same(ns[(oldDir+2)%4],style,'pole'))return {mount:'side',dir:oldDir,supported:true};
 if(!fixed&&!SIDE_ONLY.has(style)&&same(below,style,'pole'))return {mount:'top',dir:fallback,supported:true};
 if(same(ns[(fallback+2)%4],style,'pole'))return {mount:'side',dir:fallback,supported:true};
 const only=ns.map((n,i)=>same(n,style,'pole')?i:-1).filter(i=>i>=0);
 if(only.length===1)return {mount:'side',dir:(only[0]+2)%4,supported:true};
 if(oldMount==='side'&&type(ns[(oldDir+2)%4])===undefined)return {mount:'side',dir:oldDir,supported:undefined};
 return {mount:fixed||SIDE_ONLY.has(style)?'side':'top',dir:oldMount==='side'?oldDir:fallback,supported:!fixed&&!SIDE_ONLY.has(style)};
}
// A module may continue only the outward end of an identical strip.
// Power advances one way, so detached rows cannot power one another.
function stripAnchor(d,p,ns,old,m,face){
 const clicked=cardinal.indexOf(face?.toLowerCase()),prior=state(old,key.dir);
 const order=clicked>=0?[clicked]:[...new Set([prior,0,1,2,3])];
 for(const dir of order){
  if(dir<0)continue;
  const support=ns[(dir+2)%4];
  if(same(support,m.style,'pole'))return {dir,supported:true,follow:false};
  if(type(support)===m.strip&&state(support.permutation,key.dir)===dir){
   // Default north-facing, unplaced states are not live sockets. Require the
   // first head to have a real mount, or an already attached extension.
   const behind=at(d,p,sides[dir].map(v=>-2*v));
   if(state(support.permutation,NS+'follow')||same(behind,m.style,'pole'))
    return {dir,supported:true,follow:true,powered:state(support.permutation,key.lit)};
   if(type(behind)===undefined&&prior===dir)return {dir,supported:undefined};
  }
  if(dir===prior&&type(support)===undefined)return {dir,supported:undefined};
 }
 return {dir:prior,supported:false,follow:false};
}
export function canPlace(d,p,old,id,face){
 const m=classify(id);if(m?.part!=='head'||(!m.fixed&&!SIDE_ONLY.has(m.style)))return true;
 if(m.strip)return stripAnchor(d,p,sides.map(dir=>at(d,p,dir)),old,m,face).supported===true;
 return headAnchor(sides.map(dir=>at(d,p,dir)),at(d,p,down),old,m.style,face,m.fixed).supported===true;
}
export function infer(d,p,old,m,lit,face){
 const ns=sides.map(dir=>at(d,p,dir)),a=at(d,p,up),b=at(d,p,down);
 if(m.part==='head'){
   if(m.strip){
    const {dir,supported,follow,powered}=stripAnchor(d,p,ns,old,m,face);
    if(supported===undefined)return {};
    return {[key.dir]:dir,[NS+'follow']:follow,[key.lit]:lit&&supported&&(!follow||powered)};
   }
   const {mount,dir,supported}=headAnchor(ns,b,old,m.style,face,m.fixed);
   return {...(m.fixed?{}:{[key.mount]:mount}),[key.dir]:dir,[key.lit]:supported===undefined?state(old,key.lit):supported&&lit};
 }
 let links=state(old,key.links)||0;
 ns.forEach((n,i)=>{
  if(type(n)===undefined)return;
  const target=same(n,m.style,'pole') || (same(n,m.style,'head') && sideHead(n) && (!classify(type(n)).strip||!state(n.permutation,NS+'follow')) && n.permutation.getState(key.dir)===i);
  links=target?links|1<<i:links&~(1<<i);
 });
 const below=same(b,m.style,'pole'),above=same(a,m.style,'pole'),topHead=!SIDE_ONLY.has(m.style)&&same(a,m.style,'head')&&!sideHead(a);
 let profile=state(old,key.profile)||'footcap';
 if(type(a)!==undefined&&type(b)!==undefined){
    const f=typeof face==='string'?cardinal.indexOf(face.toLowerCase()):-1;
    const placedFromSide=f>=0&&same(ns[(f+2)%4],m.style,'pole');
    if(links&&!below&&!above&&!topHead&&(placedFromSide||profile==='arm'))profile='arm';
    else if(below) profile=above||topHead?'shaft':'cap';
    else if(grounds(b))profile=above||topHead?'foot':'footcap';
    else if(above||topHead)profile='shaft';
    else profile=links?'arm':'cap';
 }
 return {[key.links]:links,[key.profile]:profile};
}
export function refresh(d,p,perm,id,lit,face){
 const m=classify(id); if(!m)return perm;
 for(const [k,v] of Object.entries(infer(d,p,perm,m,lit,face)))if(state(perm,k)!==v)perm=perm.withState(k,v);
 return perm;
}
