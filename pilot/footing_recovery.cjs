'use strict';
const {Vec3}=require('vec3'),nav=require('../controller/field_navigation');
const {privatePlotCell}=require('../controller/world_navigation');
// A real grounded body may overlap a supported ledge while its centre cell
// has no floor. Use the existing route planner's checked start normalization,
// never fabricate footing or move through a newly ignored hazard.
async function tick(t,b,motor,state,api,scan,tasks,{now=Date.now()}={}){
 if(!t.wilderness||t.wilderness.burrow||t.wilderness.mine&&!['done','approach'].includes(t.wilderness.mine.stage)||
    t.resourceAccess?.column?.length||b.health<=0||b.isSleeping||!b.entity?.onGround||
    b.entity.isInWater||b.entity.isInLava)return false;
 const p=b.entity.position,q=p.floored(),y=Math.round(p.y),bounds=state.world.bounds;
 if(nav.standable(b,q.x,y,q.z)){
  let proof=t.pilotFootingRecovery;
  const old=t.wilderness.pilotCraterEscape;
  if(!proof&&old?.status==='deferred'&&Array.isArray(old.origin)&&p.distanceTo(new Vec3(...old.origin))>1.2)
   proof=t.pilotFootingRecovery={goal:p.toArray(),requestedAt:null,verifiedAt:now,source:'observed_changed_supported_position'};
  if(proof&&!proof.verifiedAt&&p.distanceTo(new Vec3(...proof.goal))<1)
   proof.verifiedAt=now;
  return false;
 }
 const threats=require('../controller/shelter_policy').threats(b);
 if(threats.some(e=>e.position.distanceTo(p)<12))return false;
 // Distant observers must not pin a grounded resident on an unsupported edge.
 // Every normalized route cell must keep its distance from visible threats.
 const forbidden=v=>(t.campPlots||[]).some(h=>h!==t.plot&&!(h.x===t.plot?.x&&h.z===t.plot?.z)&&privatePlotCell(v,h))||
  threats.some(e=>e.position.distanceTo(new Vec3(v[0]+.5,v[1],v[2]+.5))<e.position.distanceTo(p)-.25);
 const choices=[];
 for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const dy of [0,-1]){
  const at=[q.x+dx,y+dy,q.z+dz];
  if(at[0]<=bounds[0]+1||at[0]>=bounds[1]-2||at[2]<=bounds[2]+1||at[2]>=bounds[3]-2||
    forbidden(at)||!nav.standable(b,...at))continue;
  const goal=[at[0]+.5,at[1]+.1,at[2]+.5];
  if(p.distanceTo(new Vec3(...goal))<=1.9)choices.push(goal);
 }
 choices.sort((a,c)=>p.distanceTo(new Vec3(...a))-p.distanceTo(new Vec3(...c)));
 for(const goal of choices){
  const proof=nav.route(b,goal,3,64,true,{bounds,reversible:true,forbidden});
  if(!proof.reached||proof.path.some(q=>forbidden([Math.floor(q[0]),Math.round(q[1]),Math.floor(q[2])])))continue;
  const moved=await t.walk(b,motor,goal,state,api,scan,tasks);
  if(moved===false)continue;
  t.pilotFootingRecovery={goal:[...goal],requestedAt:now,verifiedAt:null};
  t.message='Regaining checked solid footing beside the respawn ledge';return true;
 }
 return false;
}
module.exports={tick};
