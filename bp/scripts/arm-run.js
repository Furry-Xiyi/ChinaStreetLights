// Distances are measured from a real mast or elbow, never inferred from
// another segment's stored rise. A break therefore cannot leave stale stairs.
import {at, sides, classify, key} from './network.js';
export const angled=new Set(['blade','cobra','solar']);
export const stage='xylight:stage', pose='xylight:pose', follow='xylight:follow';
export const heights=['north','east','south','west'];
const cardinal='minecraft:cardinal_direction';
export function decodeArm(perm,id){
 if(!id.endsWith('_pole_rise'))return {profile:perm.getState(key.profile),links:perm.getState(key.links)};
 const code=perm.getState(pose),dir=code%4;
 return {profile:'arm',links:code>=4&&code<8?1<<((dir+2)%4):dir%2?10:5};
}
const along=(d,p,i,n)=>at(d,p,sides[i].map(x=>x*n));
function distance(d,p,i,style){
 for(let n=1;n<=3;n++){
  const b=along(d,p,i,n);
  if(!b)return undefined;
  const m=classify(b.typeId);
  if(m?.style!==style||m.part!=='pole')return 4;
  const {profile,links}=decodeArm(b.permutation,b.typeId);
  const axis=i%2?10:5;
  if(profile!=='arm'||(links&~axis)!==0)return n;
 }
 return 4;
}
export function armPose(d,p,style,links){
 if(![1,2,4,8,5,10].includes(links))return null;
 const axis=links&10?1:0, back=axis+2;
 const a=links&(1<<axis)?distance(d,p,axis,style):4;
 const b=links&(1<<back)?distance(d,p,back,style):4;
 if(a===undefined||b===undefined)return undefined;
 const n=Math.min(a,b);
 if(n>3)return null;
 // Four through directions, four closed ends and two flat crests between masts.
 const code=a===b?8+axis:(a<b?back:axis)+(links===5||links===10?0:4);
 return {n,code};
}
export function portHeight(pole,dir){
 if(!pole)return undefined;
 const id=pole.typeId;
 if(id.endsWith('_pole_rise')){
  const n=pole.permutation.getState(stage),code=pole.permutation.getState(pose);
  return code>=8||code%4!==dir?n-1:n;
 }
 const {profile,links}=decodeArm(pole.permutation,id);
 return profile==='arm'&&!(links&~(dir%2?10:5))?3:0;
}
// The stock side-only heads use xylight:dir for rotation. Reuse the otherwise
// unused four-value placement trait to save height without multiplying states.
export function liftState(m,i){
 return m.fixed?{[stage]:i}:{[cardinal]:heights[i]};
}
export function headHeight(m,perm){
 return m.fixed?perm.getState(stage):heights.indexOf(perm.getState(cardinal));
}
