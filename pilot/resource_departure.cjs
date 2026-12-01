'use strict';

// A resident without a home needs materials, not optional encounters near its
// empty plot. This requests only checked walking; it never declares recovery,
// moves the player directly, or removes the ordinary last-resort defense.
const {Vec3}=require('vec3');
const nav=require('../controller/field_navigation');
const shelter=require('../controller/shelter_policy');
const {surface}=require('../controller/hut_teacher');
const {privatePlotCell}=require('../controller/world_navigation');
const risk=require('./risk_policy.cjs');

async function tick(t,b,motor,frame,api,scan,tasks,{established,settings,now=Date.now()}={}){
 const n=t.wilderness,p=b.entity?.position,config=risk.settings(settings);
 if(established||!config.enabled||!n||!t.plot||n.burrow||n.mine&&!['done','approach'].includes(n.mine.stage)||
    t.resourceAccess?.column?.length||b.health<=0||b.isSleeping||!risk.dryFooting(b)||motor.committedJump?.()||
    !risk.inventoryValue(b.inventory.items(),b.inventory.slots||[],config).expendable)return false;
 const enemies=shelter.threats(b);
 if(!enemies.length)return false;
 const r=n.pilotResourceDeparture??={};
 // Freeze this observation for both route proof and the walking planner. Never
 // approach a visible hostile to take the outward route, even with empty fists.
 const danger=enemies.map(e=>({p:e.position.clone(),distance:p.distanceTo(e.position)}));
 const foreign=(t.campPlots||[]).filter(h=>h.x!==t.plot.x||h.z!==t.plot.z);
 const blocked=q=>foreign.some(h=>privatePlotCell(q,h))||danger.some(e=>
   e.p.distanceTo(new Vec3(q[0]+.5,q[1]+.1,q[2]+.5))<e.distance-.2);
 const goalBlocked=r.goal&&blocked(r.goal.map(Math.floor));
 if(r.goal&&(now-r.at>8000||Math.hypot(p.x-r.goal[0],p.z-r.goal[2])<1.2||goalBlocked))r.goal=null;
 if(!r.goal){
  if(now<(r.retryAt||0))return false;
  r.retryAt=now+1000;
  const choices=[],homeDistance=Math.hypot(p.x-t.plot.x,p.z-t.plot.z);
  for(const radius of [8,12,16])for(let i=0;i<16;i++){
   const x=Math.floor(p.x+Math.cos(i*Math.PI/8)*radius),z=Math.floor(p.z+Math.sin(i*Math.PI/8)*radius),y=surface(b,x,z);
   if(y===null||blocked([x,y,z]))continue;
   const goal=[x+.5,y+.1,z+.5],clearance=Math.min(...danger.map(e=>e.p.distanceTo(new Vec3(...goal))-e.distance));
   if(clearance<3)continue;
   choices.push({goal,score:clearance+Math.min(12,Math.hypot(x-t.plot.x,z-t.plot.z)-homeDistance)*.25});
  }
  choices.sort((a,c)=>c.score-a.score);
  for(const c of choices.slice(0,8))if(nav.route(b,c.goal,24,1536,true,{bounds:frame.world.bounds,reversible:true,forbidden:blocked}).reached){
   r.goal=c.goal;r.at=now;t.path=[];t.navigator.lastPlan=-Infinity;break;
  }
 }
 if(!r.goal)return false;
 // Check changed terrain and hostile positions before every action. A failed
 // escape hands control back to the existing defense/cover decision immediately.
 if(!nav.route(b,r.goal,24,1536,true,{bounds:frame.world.bounds,reversible:true,forbidden:blocked}).reached){r.goal=null;return false;}
 const moved=await t.walk(b,motor,r.goal,frame,api,scan,tasks,{avoidCell:blocked});
 if(moved===false){r.goal=null;return false;}
 t.message='Leaving nearby monsters behind to find building wood over a checked route';
 return true;
}
module.exports={tick};
