import {asphaltProfile} from './slope-kit/mount.js';
import {decodeWalk} from './walk-slope/slope-styles.js';
export const readGround=b=>{
 const w=decodeWalk(b);if(!w)return asphaltProfile(b);
 const {dir=0,rise=0,mask=0,span=0,segment=0}=w.grade;
 return {layers:w.layer,direction:dir,steps:rise,span,segment,mask};
};
