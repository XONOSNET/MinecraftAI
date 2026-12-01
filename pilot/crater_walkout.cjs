'use strict';
const nav=require('../controller/field_navigation'),{Vec3}=require('vec3');
const {privatePlotCell}=require('../controller/world_navigation');
// Excavation ends at a verified connection to an existing walking route. Finish
// that route before generic underground-cover policy can strand the resident.
async function tick(t,b,motor,state,api,scan,tasks,{now=Date.now()}={}){
 const r=t.wilderness?.pilotCraterEscape,p=b.entity?.position;
 if(!r||r.owner!==b.username||r.run!==state.run||r.status!=='complete'||!r.recoveryConsumed||r.walkoutDone||
    !p||b.health<=0||b.isSleeping||b.entity.isInWater||b.entity.isInLava||t.wilderness.burrow||
    t.resourceAccess?.column?.length||t.wilderness.mine&&!['done','approach'].includes(t.wilderness.mine.stage))return false;
 if(!r.walkoutStarted&&r.goal[1]-p.y<3)return false;
 if(!b.entity.onGround&&r.walkoutStarted&&motor.committedJump?.()){
  t.message='Settling onto the checked walkout stair';return true;
 }
 const goal=new Vec3(...r.goal);
 if(p.distanceTo(goal)<1.2&&b.entity.onGround&&nav.standable(b,Math.floor(p.x),Math.round(p.y),Math.floor(p.z))){
  r.walkoutDone=true;if(['night_seek_cover','night_retreat','night_recover'].includes(t.phase))t.phase='gather';return false;
 }
 r.walkoutStarted??=now;r.walkoutMs??=0;
 r.walkoutMs+=Math.min(2000,Math.max(0,now-(r.walkoutLastAt||now)));r.walkoutLastAt=now;
 if(r.walkoutMs>90000){r.walkoutDone=true;r.walkoutFailure='Checked walkout reached its active time limit';return false;}
 const avoid=require('../controller/refuge_choice').threatClearance(b);
 const forbidden=q=>avoid(q)||(t.campPlots||[]).some(h=>(h.x!==t.plot?.x||h.z!==t.plot?.z)&&privatePlotCell(q,h));
 if(!nav.travelRoute(b,r.goal,64,4096,true,{bounds:state.world.bounds,reversible:true,forbidden}).reached)return false;
 if(await t.walk(b,motor,r.goal,state,api,scan,tasks,{entranceWork:true,avoidCell:forbidden})===false)return false;
 t.message='Following the checked stairs out of the crater ('+Math.ceil(p.distanceTo(goal))+' blocks to the surface approach)';
 return true;
}
module.exports={tick};
