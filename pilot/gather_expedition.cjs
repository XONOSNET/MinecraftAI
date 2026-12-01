'use strict';
// Pilot-only escape from unproductive local gathering loops. Destinations are
// loaded surface cells reached through the existing reversible route guards.
const nav=require('../controller/field_navigation');
const {surface}=require('../controller/hut_teacher');
const {privatePlotCell}=require('../controller/world_navigation');
const LOG=/^(oak|birch|spruce|jungle|acacia|dark_oak|mangrove|cherry)_log$/;
const wood=b=>b.inventory.items().filter(i=>LOG.test(i.name)).reduce((n,i)=>n+i.count,0);
const patch=q=>Math.floor(q[0]/16)+','+Math.floor(q[2]/16);
const SEARCH_RANGE=192;
const foreignPlots=t=>(t.campPlots||[]).filter(h=>!t.plot||h.x!==t.plot.x||h.z!==t.plot.z);
function frontier(t,b,state,r,now){
 const p=b.entity.position,bounds=state.world.bounds,home=t.plot||{x:r.anchor[0],z:r.anchor[2]};
 const bearing=Math.hypot(p.x-home.x,p.z-home.z)>8?Math.atan2(p.z-home.z,p.x-home.x):(r.journeys||0)*Math.PI/3;
 r.failedFrontiers=Object.fromEntries(Object.entries(r.failedFrontiers||{}).filter(([,until])=>until>now).slice(-24));
 const choices=[];
 for(const range of [SEARCH_RANGE,144,96,64]){
 for(let i=0;i<12;i++){
  const angle=bearing+i*Math.PI/6,x=Math.floor(home.x+Math.cos(angle)*range)+.5,z=Math.floor(home.z+Math.sin(angle)*range)+.5;
  if(x<=bounds[0]+4||x>=bounds[1]-4||z<=bounds[2]+4||z>=bounds[3]-4||Math.hypot(x-p.x,z-p.z)<48)continue;
  const id=patch([x,0,z]);if(r.failedFrontiers[id])continue;
  if(foreignPlots(t).some(h=>privatePlotCell([x,h.y,z],h)))continue;
  // This is a search direction, never a claim about unloaded terrain/resources.
  choices.push({target:[x,z],origin:[home.x,home.z],range,activeMs:0,lastAt:now,
   score:Math.hypot(x-p.x,z-p.z)+Math.min(i,12-i)*4});
 }
 if(choices.length)break;
 }
 choices.sort((a,c)=>a.score-c.score);return choices[0]||null;
}
function choose(t,b,state,r,now,{avoidCell=null}={}){
 const p=b.entity.position,bounds=state.world.bounds,choices=[];
 const forbidden=q=>avoidCell?.(q)||foreignPlots(t).some(h=>privatePlotCell(q,h));
 if(!r.frontier)r.frontier=frontier(t,b,state,r,now);
 const target=r.frontier?.target;if(!target)return null;
 const remaining=Math.hypot(p.x-target[0],p.z-target[1]);
 for(const radius of [16,24,32,40])for(let i=0;i<16;i++){
  const angle=Math.atan2(target[1]-p.z,target[0]-p.x)+i*Math.PI/8,x=Math.floor(p.x+Math.cos(angle)*radius),z=Math.floor(p.z+Math.sin(angle)*radius);
  if(x<=bounds[0]+3||x>=bounds[1]-4||z<=bounds[2]+3||z>=bounds[3]-4)continue;
  const y=surface(b,x,z);if(y===null)continue;
  const goal=[x+.5,y+.1,z+.5],id=patch(goal);
  if(forbidden([x,y,z])||(r.rejected[id]||0)>now)continue;
  const ahead=Math.hypot(goal[0]-target[0],goal[2]-target[1]);if(remaining-ahead<4)continue;
  const score=ahead+Math.min(3,r.visited[id]||0)*8+require('./gather_memory.cjs').penalty(t,goal,now)*2;
  choices.push({goal,score});
 }
 choices.sort((a,c)=>a.score-c.score);
 for(const c of choices.slice(0,12)){
  if(nav.travelRoute(b,c.goal,96,4096,true,{bounds,reversible:true,forbidden}).reached)return c.goal;
  r.rejected[patch(c.goal)]=now+120000;
 }
 return null;
}
async function tick(t,b,motor,state,api,scan,tasks,{now=Date.now(),priority=false,avoidCell=null}={}){
 if(t.phase!=='gather'||!t.wilderness||t.wilderness.burrow||t.wilderness.mine&&t.wilderness.mine.stage!=='done'||
    t.resourceAccess?.column?.length||b.health<=0||b.isSleeping||b.entity.isInWater||b.entity.isInLava)return false;
 const p=b.entity.position,n=t.wilderness;
 if(n.fuelTrip&&wood(b)>=4||!n.fuelTrip&&t.woodReady?.(b)){if(n.pilotGatherExpedition){n.pilotGatherExpedition.goal=null;n.pilotGatherExpedition.frontier=null;}return false;}
 let r=n.pilotGatherExpedition;
 if(!r||r.run!==state.run)r=n.pilotGatherExpedition={run:state.run,anchor:p.toArray(),logs:wood(b),since:priority?now-30000:now,visited:{},rejected:{},journeys:0};
 r.rejected=Object.fromEntries(Object.entries(r.rejected||{}).filter(([,until])=>until>now));
 r.visited=Object.fromEntries(Object.entries(r.visited||{}).slice(-64));
 if(wood(b)!==r.logs){const gained=wood(b)>r.logs;r.logs=wood(b);if(gained){r.since=now;r.anchor=p.toArray();r.goal=null;r.frontier=null;}}
 const home=t.plot||{x:r.anchor[0],z:r.anchor[2]};r.homeDistance=Math.round(Math.hypot(p.x-home.x,p.z-home.z));
 r.furthestFromHome=Math.max(r.furthestFromHome||0,r.homeDistance);
 // Priority travel bypasses the ordinary teacher tick, so it must still sense
 // native loaded logs along the route rather than marching past unseen trees.
 if(priority&&now>=(r.resourceScanAt||0)&&(typeof b.findBlocks==='function'||b.world?.getColumn)){
  r.resourceScanAt=now+3000;
  t.resources=await require('../controller/resource_scan').logs(b,{bounds:state.world.bounds});t.resourceAt=now;
 }
 // Native work in reach wins over exploration, including hand harvesting.
 const targets=(t.resources||[]).filter(q=>LOG.test(b.blockAt(q)?.name||'')&&!(t.ignoredTrees?.get(q.x+','+q.z)>now));
 const tree=require('../controller/tree_target');
 let reachable=tree.standingTarget(b,targets);
 if(!reachable&&targets.length&&now>=(r.treeCheckAt||0)){
  r.treeCheckAt=now+3000;reachable=tree.chooseTree(b,targets,t.tree,surface,state.run,t.treeApproach).key;
 }
 if(reachable){
  r.goal=null;r.since=now;r.frontier=null;return false;
 }
 if(r.frontier){
  r.frontier.activeMs+=Math.min(2000,Math.max(0,now-(r.frontier.lastAt||now)));r.frontier.lastAt=now;
  const remaining=Math.hypot(p.x-r.frontier.target[0],p.z-r.frontier.target[1]);
  if(remaining<12||r.frontier.activeMs>360000){
   r.failedFrontiers??={};r.failedFrontiers[patch([r.frontier.target[0],0,r.frontier.target[1]])]=now+600000;
   r.frontier=null;r.goal=null;r.since=now-30000;
  }
 }
 if(!r.goal){
  if(priority&&now<(r.priorityRetryAt||0))return false;
  if(priority)r.priorityRetryAt=now+1000;
  if(!priority&&now-r.since<30000)return false;
  const here=patch(p.toArray());r.visited[here]=(r.visited[here]||0)+1;
  r.goal=choose(t,b,state,r,now,{avoidCell});r.activeMs=0;r.lastAt=now;r.best=Infinity;r.progressAt=now;
  if(!r.goal){if(r.frontier){r.failedFrontiers??={};r.failedFrontiers[patch([r.frontier.target[0],0,r.frontier.target[1]])]=now+120000;}
   r.frontier=null;r.since=now;return false;}
  r.journeys++;t.tree=null;t.treeApproach=null;t.pickup=null;t.path=[];t.navigator.lastPlan=-Infinity;
 }
 r.activeMs+=Math.min(2000,Math.max(0,now-(r.lastAt||now)));r.lastAt=now;
 const distance=Math.hypot(p.x-r.goal[0],p.z-r.goal[2]);
 if(distance<r.best-.5){r.best=distance;r.progressAt=now;}
 const finish=blocked=>{const id=patch(r.goal);r.visited[id]=(r.visited[id]||0)+1;
  if(blocked){r.rejected[id]=now+120000;require('./gather_memory.cjs').blocked(t,r.goal,now);}
  r.lastOutcome=blocked?'Route deferred without gathering progress':'Reached a different gathering patch';
  r.goal=null;r.since=now-30000;r.anchor=p.toArray();t.resourceAt=0;t.resources=[];t.tree=null;t.treeApproach=null;
  t.path=[];t.navigator.lastPlan=-Infinity;};
 if(distance<1.2&&Math.abs(p.y-r.goal[1])<.5&&b.entity.onGround){finish(false);return false;}
 if(r.activeMs>60000||now-r.progressAt>15000){finish(true);motor.pause();return false;}
 if(avoidCell&&!nav.travelRoute(b,r.goal,96,4096,true,{bounds:state.world.bounds,reversible:true,
   forbidden:q=>avoidCell(q)||foreignPlots(t).some(h=>privatePlotCell(q,h))}).reached){
  // A moving monster interrupted this leg, not proof that its entire resource
  // patch is depleted. Keep the distant mission and try another checked leg.
  r.goal=null;r.since=now-30000;t.path=[];t.navigator.lastPlan=-Infinity;return false;
 }
 const moved=await t.walk(b,motor,r.goal,state,api,scan,tasks,{avoidCell});
 if(moved===false){finish(true);return false;}
 if(priority)r.priorityWalkAt=now;
 t.message='Searching farther for wood: '+r.homeDistance+' blocks from home; next checked leg '+Math.ceil(distance)+' blocks';
 return true;
}
function report(t){const r=t.wilderness?.pilotGatherExpedition;return r?{goal:r.goal||null,journeys:r.journeys,
 visited_patches:Object.keys(r.visited||{}).length,last_outcome:r.lastOutcome||null,search_range:SEARCH_RANGE,
 search_target:r.frontier?.target||null,distance_from_home:r.homeDistance??null,furthest_from_home:r.furthestFromHome||0}:null;}
module.exports={tick,choose,report,SEARCH_RANGE};
