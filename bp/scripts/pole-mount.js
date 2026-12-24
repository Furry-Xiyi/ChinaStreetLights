import {angled,stage,pose,follow,armPose,decodeArm,portHeight,headHeight,liftState} from './arm-run.js';
import {readGround as dec} from './pole-ground.js';

import {BlockPermutation} from '@minecraft/server';
import {key,classify,at,sides,down,refresh} from './network.js';
import {isSlopeMount,asphaltProfile,seatDepth} from './slope-kit/mount.js';
import {decodeWalk} from './walk-slope/slope-styles.js';
const SEAT='xylight:slope_seat',HATCH='minecraft:cardinal_direction';
const footprint=[[.38,.38],[.38,.62],[.62,.38],[.62,.62]];
export function refreshMount(d,p,old,id,lit,face){
 const m=classify(id);
 if(m?.part!=='pole'){
  let next=refresh(d,p,old,id,lit,face);
  if(!angled.has(m?.style))return next;
  const dir=next.getState(key.dir),b=at(d,p,sides[(dir+2)%4]);
  const source=classify(b?.typeId);
  if(source?.style!==m.style)return next;
  const level=source.part==='pole'?portHeight(b,dir):
   m.strip&&next.getState(follow)?headHeight(source,b.permutation):undefined;
  if(level!==undefined)for(const [k,v] of Object.entries(liftState(m,level)))
   if(next.getState(k)!==v)next=next.withState(k,v);
  return next;
 }
 const stock='xylight:'+m.style+'_pole',sunk=stock+'_slope_foot';
 const underneath=at(d,p,down);
 if(!underneath&&id===sunk)return old;
 const prev=decodeArm(old,id);
 const states={[key.links]:prev.links,[key.profile]:prev.profile};
 const hatch=old.getState(HATCH);
 // Rise blocks have no hatch; never feed an undefined native state to resolve.
 if(hatch!==undefined)states[HATCH]=hatch;
 const source=id===stock?old:BlockPermutation.resolve(stock,states);
 const next=refresh(d,p,source,stock,lit,face);
 const profile=next.getState(key.profile),links=next.getState(key.links);
 if(profile==='arm'&&angled.has(m.style)){
  const shape=armPose(d,p,m.style,links);
  if(shape===undefined&&id.endsWith('_rise'))return old;
  if(shape){
   if(id.endsWith('_rise')&&old.getState(stage)===shape.n&&old.getState(pose)===shape.code)return old;
   return BlockPermutation.resolve(stock+'_rise',{[stage]:shape.n,[pose]:shape.code});
  }
 }
 // Horizontal joints keep their grid alignment. Only a standalone foot or an
 // unbranched base of a vertical stack may gain a recessed footing.
 const depth=links===0&&['foot','footcap'].includes(profile)
  ?seatDepth(source,underneath,dec,footprint):0;
 if(!depth)return next;
 if(id===sunk&&profile===states[key.profile]&&old.getState(SEAT)===depth)return old;
 return BlockPermutation.resolve(sunk,{[key.links]:0,[key.profile]:profile,[SEAT]:depth,[HATCH]:next.getState(HATCH)});
}
