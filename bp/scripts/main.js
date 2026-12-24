import {refreshMount} from './pole-mount.js';
import "./xiyicity-manual/manual.js";
import {system,world} from '@minecraft/server';
import {classify,position,at,sides,up,down,isNight,canPlace} from './network.js';
const pending=new Set();
const around=[[0,0,0],...sides,up,down];
function lit(d){return d.id!=='minecraft:overworld'||isNight(world.getTimeOfDay());}
function update(b){
 try{
  if(!classify(b?.typeId))return;
  const old=b.permutation,next=refreshMount(b.dimension,position(b),old,b.typeId,lit(b.dimension));
  if(next!==old){
   b.setPermutation(next);
   return true;
  }
 }catch(e){if(!/unloaded|out.of.world/i.test(String(e)))console.warn('[City6] '+e);}
}
function neighborhood(d,p){
 // Settle heads first so their ports are authoritative for the pole pass.
 const bs=around.map(v=>at(d,p,v));
 for(const b of bs)if(classify(b?.typeId)?.part==='head')update(b);
 for(const b of bs)if(classify(b?.typeId)?.part==='pole')update(b);
 // Resolve the three-section reach immediately, including a reconnected gap.
 for(const dir of sides){
  for(let n=1;n<=5;n++){
   const b=at(d,p,dir.map(x=>x*n));
   if(!classify(b?.typeId))break;
   update(b);
  }
 }
}
system.beforeEvents.startup.subscribe(({blockComponentRegistry:r})=>r.registerCustomComponent('xylight:fixture',{
 beforeOnPlayerPlace(e){
  if(e.cancel)return;
  const b=e.block,p=e.permutationToPlace;
  try{
   const place=position(b),id=p.type.id,face=String(e.face??'');
   if(!canPlace(b.dimension,place,p,id,face)){e.cancel=true;return;}
   e.permutationToPlace=refreshMount(b.dimension,place,p,id,lit(b.dimension),face);
  }
  catch{} // The after-place pass runs with unrestricted block access.
 },
 onPlace({block}){const d=block.dimension,p=position(block);system.run(()=>neighborhood(d,p));},
 onNeighborChanged({block}){
  const d=block.dimension,p=position(block),id=[d.id,p.x,p.y,p.z].join('/');
  if(pending.has(id))return;
  pending.add(id);
  system.run(()=>{
   pending.delete(id);
   const current=at(d,p,[0,0,0]);
   if(update(current)&&classify(current.typeId)?.part==='pole')neighborhood(d,p);
  });
 },
 onTick({block}){update(block);}
}));
world.afterEvents.playerPlaceBlock.subscribe(({block})=>neighborhood(block.dimension,position(block)));
world.afterEvents.playerBreakBlock.subscribe(({block})=>neighborhood(block.dimension,position(block)));
