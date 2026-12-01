'use strict';
// Pilot-only escape from unproductive local gathering loops. Destinations are
// loaded surface cells reached through the existing reversible route guards.
const {Vec3}=require('vec3');
const nav=require('../controller/field_navigation');
const {surface}=require('../controller/hut_teacher');
const {privatePlotCell}=require('../controller/world_navigation');
const LOG=/^(oak|birch|spruce|jungle|acacia|dark_oak|mangrove|cherry)_log$/;
const wood=b=>b.inventory.items().filter(i=>LOG.test(i.name)).reduce((n,i)=>n+i.count,0);
const patch=q=>Math.floor(q[0]/16)+','+Math.floor(q[2]/16);
function choose(t,b,state,r,now){
 const p=b.entity.position,bounds=state.world.bounds,choices=[];
 const forbidden=q=>(t.campPlots||[]).some(h=>privatePlotCell(q,h));
 for(const radius of [24,40,56,72])for(let i=0;i<12;i++){
  const angle=i*Math.PI/6,x=Math.floor(p.x+Math.cos(angle)*radius),z=Math.floor(p.z+Math.sin(angle)*radius);
  if(x<=bounds[0]+3||x>=bounds[1]-4||z<=bounds[2]+3||z>=bounds[3]-4)continue;
  const y=surface(b,x,z);if(y===null)continue;
  const goal=[x+.5,y+.1,z+.5],id=patch(goal);
  if(forbidden([x,y,z])||(r.rejected[id]||0)>now)continue;
  const score=Math.min(3,r.visited[id]||0)*8+radius*.1+require('./gather_memory.cjs').penalty(t,goal,now);
  choices.push({goal,score});
 }
 choices.sort((a,c)=>a.score-c.score);
 for(const c of choices.slice(0,12)){
  if(nav.travelRoute(b,c.goal,96,4096,true,{bounds,reversible:true,forbidden}).reached)return c.goal;
  r.rejected[patch(c.goal)]=now+120000;
 }
 return null;
}
async function tick(t,b,motor,state,api,scan,tasks,{now=Date.now()}={}){
 if(t.phase!=='gather'||!t.wilderness||t.wilderness.burrow||t.wilderness.mine&&t.wilderness.mine.stage!=='done'||
    t.resourceAccess?.column?.length||b.health<=0||b.isSleeping||b.entity.isInWater||b.entity.isInLava)return false;
 const p=b.entity.position,n=t.wilderness;
 if(n.fuelTrip&&wood(b)>=4||!n.fuelTrip&&t.woodReady?.(b)){if(n.pilotGatherExpedition)n.pilotGatherExpedition.goal=null;return false;}
 let r=n.pilotGatherExpedition;
 if(!r||r.run!==state.run)r=n.pilotGatherExpedition={run:state.run,anchor:p.toArray(),logs:wood(b),since:now,visited:{},rejected:{},journeys:0};
 r.rejected=Object.fromEntries(Object.entries(r.rejected||{}).filter(([,until])=>until>now));
 r.visited=Object.fromEntries(Object.entries(r.visited||{}).slice(-64));
 if(wood(b)!==r.logs){r.logs=wood(b);r.since=now;r.anchor=p.toArray();r.goal=null;}
 // Native work in reach wins over exploration, including hand harvesting.
 const targets=(t.resources||[]).filter(q=>LOG.test(b.blockAt(q)?.name||''));
 if(require('../controller/tree_target').standingTarget(b,targets)){r.goal=null;r.since=now;return false;}
 if(!r.goal){
  if(Math.hypot(p.x-r.anchor[0],p.z-r.anchor[2])>16){r.anchor=p.toArray();r.since=now;}
  if(now-r.since<30000)return false;
  const here=patch(p.toArray());r.visited[here]=(r.visited[here]||0)+1;
  r.goal=choose(t,b,state,r,now);r.activeMs=0;r.lastAt=now;r.best=Infinity;r.progressAt=now;
  if(!r.goal){r.since=now;return false;}
  r.journeys++;t.tree=null;t.treeApproach=null;t.pickup=null;t.path=[];t.navigator.lastPlan=-Infinity;
 }
 r.activeMs+=Math.min(2000,Math.max(0,now-(r.lastAt||now)));r.lastAt=now;
 const distance=Math.hypot(p.x-r.goal[0],p.z-r.goal[2]);
 if(distance<r.best-.5){r.best=distance;r.progressAt=now;}
 const finish=blocked=>{const id=patch(r.goal);r.visited[id]=(r.visited[id]||0)+1;
  if(blocked){r.rejected[id]=now+120000;require('./gather_memory.cjs').blocked(t,r.goal,now);}
  r.lastOutcome=blocked?'Route deferred without gathering progress':'Reached a different gathering patch';
  r.goal=null;r.since=now;r.anchor=p.toArray();t.resourceAt=0;t.resources=[];t.tree=null;t.treeApproach=null;
  t.path=[];t.navigator.lastPlan=-Infinity;};
 if(distance<1.2&&Math.abs(p.y-r.goal[1])<.5&&b.entity.onGround){finish(false);return false;}
 if(r.activeMs>60000||now-r.progressAt>15000){finish(true);motor.pause();return false;}
 const moved=await t.walk(b,motor,r.goal,state,api,scan,tasks);
 if(moved===false){finish(true);return false;}
 t.message='Exploring a different gathering patch ('+Math.ceil(distance)+' blocks away)';
 return true;
}
function report(t){const r=t.wilderness?.pilotGatherExpedition;return r?{goal:r.goal||null,journeys:r.journeys,
 visited_patches:Object.keys(r.visited||{}).length,last_outcome:r.lastOutcome||null}:null;}
module.exports={tick,choose,report};
