'use strict';
// Reuse native verified planting; add bounded collection of visible fallen
// saplings. No leaf breaking, terrain clearing, supplied items, or bonemeal.
const forest=require('../controller/reforest'),nav=require('../controller/field_navigation');
const space=require('../controller/resource_space');
const shelter=require('../controller/shelter_policy'),inventory=require('../controller/inventory_sync');
async function tick(t,b,motor,state,api,scan,tasks,{now=Date.now()}={}){
 const day=b.time?.timeOfDay;
 if(!Number.isFinite(day)||day>=12500&&day<23500||t.wilderness?.burrow||t.wilderness?.mine&&t.wilderness.mine.stage!=='done'||
    !forest.idle(t,b,state,true,true))return false;
 if(await forest.tick(t,b,motor,state,{now,opportunity:true,resident:true}))return true;
 const r=t.pilotReplant??={ignored:{},next:0};
 r.ignored=Object.fromEntries(Object.entries(r.ignored).filter(([,until])=>until>now));
 if(r.target&&(!b.entities[r.target]||b.entities[r.target].isValid===false||now-r.started>8000)){
  r.ignored[r.target]=now+30000;r.target=null;t.navigator.lastPlan=-Infinity;
 }
 if(!r.target){
  if(now<r.next)return false;r.next=now+3000;
  const eye=b.entity.position.offset(0,1.62,0),drops=Object.values(b.entities||{}).filter(e=>{
   if(e.name!=='item'||e.isValid===false||r.ignored[e.id]||e.position.distanceTo(b.entity.position)>10||
      !forest.sapling(require('../controller/survival').itemName(b,e)||'')||!space.clearOfPlayers(b,e.position))return false;
   const delta=e.position.offset(0,.1,0).minus(eye),distance=delta.norm(),hit=b.world.raycast(eye,delta.scaled(1/Math.max(.01,distance)),distance);
   return !hit||hit.intersect&&eye.distanceTo(hit.intersect)>=distance-.2;
  }).sort((a,c)=>a.position.distanceTo(b.entity.position)-c.position.distanceTo(b.entity.position));
  for(const e of drops){
   const p=e.position.floored(),goal=[p.x+.5,p.y+.1,p.z+.5];
   if((t.campPlots||[]).some(h=>require('../controller/world_navigation').privatePlotCell(goal,h)))continue;
   if(nav.route(b,goal,14,512,true,{bounds:state.world.bounds,reversible:true}).reached){r.target=e.id;r.goal=goal;r.started=now;break;}
  }
 }
 if(!r.target)return false;
 // Actual contact threats always preempt the bounded sapling detour.
 if(shelter.threats(b).length)return false;
 const drop=b.entities[r.target];
 if(drop.position.distanceTo(b.entity.position)<1.1){motor.pause();await inventory.sync(b);}
 else if(await t.walk(b,motor,r.goal,state,api,scan,tasks)===false){r.ignored[r.target]=now+30000;r.target=null;return false;}
 t.message='Collecting a fallen sapling for replanting';return true;
}
function report(t,b){return {planted:t.reforest?.planted||0,
 saplings_carried:b.inventory.items().filter(i=>forest.sapling(i.name)).reduce((n,i)=>n+i.count,0),
 last_planting:t.reforest?.last||null,last_error:t.reforest?.last_error||null};}
module.exports={tick,report};
