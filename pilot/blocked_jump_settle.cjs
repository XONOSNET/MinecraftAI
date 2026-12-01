'use strict';
const {Vec3}=require('vec3'),nav=require('../controller/field_navigation');
function tick(t,b,motor,state,{now=Date.now()}={}){
 const p=b.entity?.position,n=t.wilderness;
 if(!p||!n||n.burrow||n.mine&&!['done','approach'].includes(n.mine.stage)||t.resourceAccess?.column?.length||
    b.health<=0||b.isSleeping||b.entity.isInWater||b.entity.isInLava||motor.committedJump?.())return false;
 const old=t.pilotBlockedJump;
 if(old?.until>now){motor.pause();t.message='Releasing a blocked jump while actual footing settles';return true;}
 const cue=t.lastNavigation?.cue,v=b.entity.velocity;
 if(b.entity.onGround!==false||!b.getControlState?.('jump')||!cue||cue[1]-p.y<.6||cue[1]-p.y>1.2||
    Math.abs(p.y-Math.round(p.y))>.05||Math.hypot(v?.x||0,v?.y||0,v?.z||0)>.02||
    !nav.standable(b,Math.floor(p.x),Math.round(p.y),Math.floor(p.z))){
  if(old&&!old.until)delete t.pilotBlockedJump;return false;
 }
 if(!old||p.distanceTo(new Vec3(...old.anchor))>.2){t.pilotBlockedJump={anchor:p.toArray(),at:now};return false;}
 if(now-old.at<1500)return false;
 require('../controller/jump_attempts').scope(b,state.run);
 require('../controller/jump_attempts').finish(b,p.toArray(),cue,false,now);
 t.pilotBlockedJump={anchor:p.toArray(),at:now+700,until:now+700};
 motor.pause();t.path=[];t.navigator.lastPlan=-Infinity;
 t.message='Releasing a stalled step; rechecking the route after landing';return true;
}
module.exports={tick};
