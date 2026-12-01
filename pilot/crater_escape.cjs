'use strict';

// Continuing-pilot recovery only. Plan a complete staircase to real, loaded
// ground before removing anything; the native dig and walk helpers execute it.
const {Vec3}=require('vec3');
const nav=require('../controller/field_navigation');
const access=require('../controller/resource_access');
const inventory=require('../controller/inventory_sync');
const space=require('../controller/resource_space');
const {solid}=require('../controller/home_terrain');
const {homeApproach,privatePlotCell}=require('../controller/world_navigation');
const {withinReach}=require('../controller/resource_target');
const {visibleBlock}=require('../controller/target_scan');
const MAX_RISE=20,MAX_DIGS=64,MAX_REPLANS=3,BUDGET_MS=240000,MAX_NODES=3000,RADIUS=24;
const EARTH=new Set(['dirt','grass_block','coarse_dirt','rooted_dirt','podzol','mycelium']);
const ROCK=new Set(['stone','andesite','diorite','granite','tuff','deepslate']);
const BAD=new Set(['water','lava','fire','soul_fire','sand','red_sand','gravel','magma_block','campfire',
 'soul_campfire','powder_snow','cactus','sweet_berry_bush','cobweb']);
const DIR=[[1,0],[-1,0],[0,1],[0,-1]];
const key=q=>q.join(','),v=q=>new Vec3(...q),air=b=>!!b&&['air','cave_air','void_air'].includes(b.name);
const point=q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite);
const plots=t=>[t.plot,...(t.campPlots||[])].filter(Boolean);
function allowed(t,q,state,dig=false){
 const bounds=state.world?.bounds;
 if(bounds&&(q[0]+.5<=bounds[0]+1||q[0]+.5>=bounds[1]-2||q[2]+.5<=bounds[2]+1||q[2]+.5>=bounds[3]-2))return false;
 return !plots(t).some(h=>privatePlotCell(q,h)&&(dig||h!==t.plot&&!(h.x===t.plot?.x&&h.z===t.plot?.z)));
}
function dry(b,q){
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(let y=-1;y<=2;y++){
  const block=b.blockAt(v(q).offset(x,y,z));
  if(!block||BAD.has(block.name)||block.getProperties?.().waterlogged)return false;
 }
 return true;
}
function usablePick(b){return b.inventory.items().filter(i=>i.name.endsWith('_pickaxe')&&
  (!i.maxDurability||i.maxDurability-(i.durabilityUsed||0)>1))
  .sort((a,c)=>['netherite','diamond','iron','stone','wooden','golden'].findIndex(t=>a.name.startsWith(t))-
    ['netherite','diamond','iron','stone','wooden','golden'].findIndex(t=>c.name.startsWith(t)))[0]||null;}
function digCost(b,block){
 // Hand-breaking stone is a real, slow escape action, not a cobblestone grant.
 // Use native block timing with the actual available tool when supplied.
 const pick=ROCK.has(block.name)?usablePick(b):null;
 try{const duration=block.digTime?.(pick?.type??null,false,false,false,[],{});
  if(Number.isFinite(duration)&&duration>0)return duration+400;
 }catch{}
 return (ROCK.has(block.name)?pick?1800:8000:1200)+400;
}
function view(b,position,cleared=new Set()){
 const proxy=Object.create(b);proxy.entity={...b.entity,position:v(position)};
 proxy.blockAt=p=>cleared.has(key([p.x,p.y,p.z]))?
  {name:'air',boundingBox:'empty',position:p,getProperties:()=>({})}:b.blockAt(p);
 return proxy;
}
function step(t,b,from,to,state,cleared=new Set()){
 if(!allowed(t,to,state)||!dry(b,to)||!solid(b.blockAt(v(to).offset(0,-1,0)))||
  cleared.has(key([to[0],to[1]-1,to[2]])))return null;
 const required=[to,[to[0],to[1]+1,to[2]]];
 if(to[1]>from[1])required.push([from[0],from[1]+2,from[2]]);
 const blocks=[];
 for(const q of required){
  if(cleared.has(key(q)))continue;
  const block=b.blockAt(v(q));if(air(block))continue;
  if(!block||!EARTH.has(block.name)&&!ROCK.has(block.name)||!allowed(t,q,state,true)||!dry(b,q))return null;
  // A dig must never remove the footing of this or a previous stair.
  if(q[1]<from[1]+1||q[0]===from[0]&&q[2]===from[2]&&q[1]===from[1]-1)return null;
  blocks.push({position:q,name:block.name});
 }
 return {from:[...from],at:[...to],floor:{position:[to[0],to[1]-1,to[2]],name:b.blockAt(v(to).offset(0,-1,0)).name},blocks};
}
function naturalExit(t,b,q,goal,state){
 if(!nav.standable(b,...q)||!allowed(t,q,state)||!dry(b,q))return false;
 const proof=nav.route(view(b,q),goal,64,2048,true,{bounds:state.world?.bounds,reversible:true,
  forbidden:n=>!allowed(t,n,state)});
 return proof.reached;
}
function plan(t,b,state,{goal=homeApproach(t.plot,b),origin=null,maxDigs=MAX_DIGS,maxRise=MAX_RISE}={}){
 if(!point(goal)||!b.entity?.onGround||b.entity.isInWater||b.entity.isInLava||b.health<=0||b.isSleeping)return null;
 const start=[Math.floor(b.entity.position.x),Math.round(b.entity.position.y),Math.floor(b.entity.position.z)];
 if(!nav.standable(b,...start)||goal[1]-start[1]<3)return null;
 if(nav.route(b,goal,64,2048,true,{bounds:state.world?.bounds,reversible:true,forbidden:n=>!allowed(t,n,state)}).reached)return null;
 const base=origin||start,limitY=base[1]+maxRise,minExitY=Math.min(Math.round(goal[1])-4,start[1]+2);
 const startNode={q:start,g:0,path:[],cleared:new Set(),columns:new Set([start[0]+','+start[2]]),ms:0};
 const heuristic=q=>Math.max(0,Math.round(goal[1])-q[1])*2+Math.hypot(q[0]-goal[0],q[2]-goal[2])*.1;
 const open=[startNode],best=new Map([[key(start),0]]);let expanded=0;
 while(open.length&&expanded++<MAX_NODES){
  open.sort((a,c)=>(a.g+heuristic(a.q))-(c.g+heuristic(c.q)));
  const n=open.shift();if(n.g>best.get(key(n.q)))continue;
  if(n.q[1]>=minExitY&&n.path.length&&naturalExit(t,b,n.q,goal,state)){
   const proxy=view(b,start,n.cleared),cells=new Set([key(start),...n.path.map(s=>key(s.at))]);
   const proof=nav.route(proxy,[n.q[0]+.5,n.q[1]+.1,n.q[2]+.5],RADIUS,2048,true,
    {bounds:state.world?.bounds,reversible:true,forbidden:q=>!cells.has(key(q))});
   if(proof.reached&&n.ms+n.path.length*800<=BUDGET_MS)return {origin:[...base],goal:[...goal],path:n.path,
    exit:[...n.q],estimatedMs:n.ms+n.path.length*800,plannedDigs:n.cleared.size,expanded};
  }
  if(n.path.length>=64)continue;
  for(const [dx,dz] of DIR)for(const dy of [1,0]){
   const q=[n.q[0]+dx,n.q[1]+dy,n.q[2]+dz],column=q[0]+','+q[2];
   if(q[1]>limitY||Math.abs(q[0]-base[0])>RADIUS||Math.abs(q[2]-base[2])>RADIUS||n.columns.has(column))continue;
   const s=step(t,b,n.q,q,state,n.cleared);if(!s)continue;
   const newBlocks=s.blocks.filter(block=>!n.cleared.has(key(block.position)));
   if(n.cleared.size+newBlocks.length>maxDigs)continue;
   const ms=n.ms+newBlocks.reduce((sum,block)=>sum+digCost(b,b.blockAt(v(block.position))),0);
   if(ms+(n.path.length+1)*800>BUDGET_MS)continue;
   const g=n.g+1+newBlocks.reduce((sum,block)=>sum+digCost(b,b.blockAt(v(block.position)))/2000,0);
   if(g>=(best.get(key(q))??Infinity))continue;
   best.set(key(q),g);open.push({q,g,ms,path:[...n.path,s],
    cleared:new Set([...n.cleared,...newBlocks.map(block=>key(block.position))]),columns:new Set([...n.columns,column])});
  }
 }
 return null;
}
function valid(t,b,state,r){
 if(!r||r.owner!==b.username||r.run!==state.run||!point(r.origin)||!point(r.exit)||!point(r.goal)||
  !Array.isArray(r.path)||!r.path.length||r.path.length>64||!Number.isInteger(r.index)||r.index<0||r.index>r.path.length)return false;
 const p=b.entity.position;if(Math.abs(p.x-r.origin[0])>RADIUS+1||Math.abs(p.z-r.origin[2])>RADIUS+1||p.y<r.origin[1]-1||p.y>r.origin[1]+MAX_RISE+1)return false;
 for(const s of r.path){
  if(!s||!point(s.from)||!point(s.at)||!point(s.floor?.position)||!Array.isArray(s.blocks)||!allowed(t,s.at,state)||!dry(b,s.at))return false;
  const floor=b.blockAt(v(s.floor.position));if(!solid(floor)||floor.name!==s.floor.name)return false;
  for(const block of s.blocks){if(!block||!point(block.position)||!EARTH.has(block.name)&&!ROCK.has(block.name)||
    !allowed(t,block.position,state,true)||!dry(b,block.position))return false;
   const actual=b.blockAt(v(block.position));if(!air(actual)&&actual?.name!==block.name)return false;}
 }
 return naturalExit(t,b,r.exit,r.goal,state);
}
function safeDig(t,b,state,r,block){
 const q=block.position.toArray();
 if(!b.entity.onGround||b.entity.isInWater||b.entity.isInLava||b.health<=0||!valid(t,b,state,r)||
  !nav.standable(b,Math.floor(b.entity.position.x),Math.round(b.entity.position.y),Math.floor(b.entity.position.z))||
  !allowed(t,q,state,true)||!dry(b,q)||!EARTH.has(block.name)&&!ROCK.has(block.name)||
  !space.clearOfPlayers(b,block.position.offset(.5,.5,.5)))return false;
 for(const who of [b.entity.position,...space.players(b)])if(Math.abs(q[1]+1-who.y)<.2&&
  q[0]<who.x+.31&&q[0]+1>who.x-.31&&q[2]<who.z+.31&&q[2]+1>who.z-.31)return false;
 return !r.path.some(s=>key(s.floor.position)===key(q))&&withinReach(b,block.position)&&visibleBlock(b,block)&&b.canDigBlock(block);
}
function verifiedExit(t,b,state){
 const r=t.wilderness?.pilotCraterEscape,p=b.entity?.position;
 if(r?.status!=='complete'||r.index!==r.path?.length||!p||b.health<=0||!b.entity.onGround||
  Math.abs(p.y-r.exit[1])>.25||Math.hypot(p.x-r.exit[0]-.5,p.z-r.exit[2]-.5)>.65||!valid(t,b,state,r))return false;
 return r.path.every(s=>s.blocks.every(block=>air(b.blockAt(v(block.position)))))&&naturalExit(t,b,r.exit,r.goal,state);
}
function checkedTransit(t,b,state,r){
 const s=r.path?.[r.index],p=b.entity?.position;
 if(!s||r.walkingIndex!==r.index||!p||!valid(t,b,state,r)||
  !nav.standable(b,...s.from)||!nav.standable(b,...s.at)||
  !s.blocks.every(block=>air(b.blockAt(v(block.position)))))return false;
 const dx=s.at[0]-s.from[0],dz=s.at[2]-s.from[2],dy=s.at[1]-s.from[1];
 if(Math.abs(dx)+Math.abs(dz)!==1||![0,1].includes(dy)||dy&&!air(b.blockAt(v(s.from).offset(0,2,0))))return false;
 const x=p.x-s.from[0]-.5,z=p.z-s.from[2]-.5,along=x*dx+z*dz,lateral=Math.abs(x*dz-z*dx);
 if(along<-.15||along>1.15||lateral>.4||p.y<s.from[1]-.25||
  p.y>(b.entity.onGround?s.at[1]+.25:s.from[1]+1.5))return false;
 return space.stepClear(p,v(s.at).offset(.5,0,.5),space.players(b),require('../controller/behavior').forBot(b).player_clearance);
}
async function equipRockTool(b,block){
 if(!ROCK.has(block.name))return;
 const pick=usablePick(b);if(pick){await inventory.equip(b,pick.name);return;}
 if(b.heldItem&&(/_(axe|sword|hoe|shovel|pickaxe)$/.test(b.heldItem.name)||b.heldItem.maxDurability)){
  const harmless=b.inventory.items().find(i=>!i.maxDurability&&!/_(axe|sword|hoe|shovel|pickaxe)$/.test(i.name));
  if(harmless)await inventory.equip(b,harmless.name);
  else{if(b.inventory.firstEmptyInventorySlot?.()==null)throw Error('No safe empty hand for crater stone');
   await b.unequip('hand');await inventory.sync(b);if(b.heldItem)throw Error('Crater empty hand was not confirmed');}
 }
}
async function tick(t,b,motor,state,api,scan,tasks,{now=Date.now(),goal,checkpoint=()=>{}}={}){
 const active=t.wilderness?.pilotCraterEscape;
 if(active?.status==='escaping'&&active.owner===b.username&&active.run===state.run&&!b.entity?.onGround&&
  !b.entity?.isInWater&&!b.entity?.isInLava&&b.health>0&&!b.isSleeping){
  if(!checkedTransit(t,b,state,active)){
   motor.pause();t.message='Holding movement after leaving the checked escape corridor; waiting for footing';
  }else t.message='Settling onto the checked escape stair before continuing';
  return true;
 }
 if(!t.wilderness||!b.entity?.onGround||b.entity.isInWater||b.entity.isInLava||b.health<=0||b.isSleeping||
  t.wilderness.burrow||t.wilderness.mine&&!['done','approach'].includes(t.wilderness.mine.stage)||t.resourceAccess?.column?.length)return false;
 let r=t.wilderness.pilotCraterEscape;
 if(r&&r.owner===b.username&&r.run===state.run&&r.status==='complete'){
  // Walking down a surface step while gathering is not another crater fall.
  // Keep completed recovery from repeatedly reclaiming ordinary work merely
  // because the unfinished home is higher than the current resource patch.
  if(b.entity.position.y>=r.exit[1]-2){
   const p=b.entity.position,q=p.floored();
   // A completed escape at a much lower, different location cannot certify
   // this footing. A new isolated pocket needs its own bounded physical plan.
   // Ordinary surface steps still belong to gathering whenever one adjacent
   // walking route exists; unchanged completed footing earns no fresh budget.
   if(p.distanceTo(v(r.exit))<3||DIR.some(([dx,dz])=>[-1,0,1].some(dy=>{
    const at=q.offset(dx,dy,dz);
    return nav.standable(b,at.x,at.y,at.z)&&nav.route(b,[at.x+.5,at.y+.1,at.z+.5],3,128,true,
      {bounds:state.world?.bounds,reversible:true,forbidden:cell=>!allowed(t,cell,state)}).reached;
   })))return false;
  }
  // A later fall/respawn is a new physical operation, while ordinary movement
  // along the verified surface route remains with the interrupted lesson.
  const next=plan(t,b,state,{goal});if(!next)return false;
  r=t.wilderness.pilotCraterEscape={...next,owner:b.username,run:state.run,index:0,digs:0,replans:0,
   activeMs:0,lastAt:now,startedAt:now,status:'escaping'};checkpoint();
 }
 if(r?.retryAt>now)return false;
 // A corrected, actually verified footing can unblock a walking-only stall.
 // Grant one new time window, retaining the cumulative dig cap and original
 // route/terrain checks. Reconnects and unchanged retries earn no new budget.
 if(r?.status==='deferred'&&r.owner===b.username&&r.run===state.run&&r.activeMs>=BUDGET_MS&&(r.footingRetries||0)<1&&
    t.pilotFootingRecovery?.verifiedAt>(r.startedAt||0)&&
    nav.standable(b,Math.floor(b.entity.position.x),Math.round(b.entity.position.y),Math.floor(b.entity.position.z))){
  const found=plan(t,b,state,{goal:r.goal,maxDigs:MAX_DIGS-r.digs});
  if(found){Object.assign(r,found,{index:0,footingRetries:(r.footingRetries||0)+1,activeMs:0,lastAt:now,status:'escaping'});
   delete r.retryAt;delete r.walkingIndex;checkpoint();}
 }
 if(!r||r.owner!==b.username||r.run!==state.run){
  const found=plan(t,b,state,{goal});if(!found)return false;
  r=t.wilderness.pilotCraterEscape={...found,owner:b.username,run:state.run,index:0,digs:0,replans:0,
   activeMs:0,lastAt:now,startedAt:now,status:'escaping'};checkpoint();
 }
 // Only adjacent execution ticks consume active budget; combat and reconnect
 // interruptions do not silently exhaust an otherwise safe prepared staircase.
 r.activeMs+=Math.min(2000,Math.max(0,now-r.lastAt));r.lastAt=now;
 const stop=reason=>{r.status='deferred';r.lastFailure=reason;r.deferredAt=now;r.retryAt=now+60000;motor.pause();t.message=reason;checkpoint();return true;};
 if(r.activeMs>=BUDGET_MS||r.digs>=MAX_DIGS)return stop('Crater escape reached its bounded work budget');
 const replan=()=>{
  if(r.replans>=MAX_REPLANS)return false;
  r.replans++;
  const found=plan(t,b,state,{goal:r.goal,origin:r.origin,maxDigs:MAX_DIGS-r.digs});
  if(!found)return false;
  Object.assign(r,found,{index:0,status:'escaping'});delete r.walkingIndex;
  t.path=[];t.navigator.lastPlan=-Infinity;checkpoint();return true;
 };
 if(!valid(t,b,state,r)&&!replan())return stop('Crater staircase changed or no longer has a checked dry exit');
 let s=r.path[r.index];
 const at=q=>Math.abs(b.entity.position.y-q[1])<.25&&Math.hypot(b.entity.position.x-q[0]-.5,b.entity.position.z-q[2]-.5)<.48;
 while(s&&at(s.at)){r.index++;delete r.walkingIndex;s=r.path[r.index];checkpoint();}
 if(!s){r.status='complete';
  if(!verifiedExit(t,b,state)){r.status='escaping';if(!replan())return stop('Crater exit changed before grounded completion');return true;}
  r.completedAt=now;t.path=[];t.navigator.lastPlan=-Infinity;
  t.lastProgress=now;t.message='Reached verified natural ground; resuming interrupted work';checkpoint();motor.pause();return true;}
 if(!at(s.from)&&!checkedTransit(t,b,state,r)){
  delete r.walkingIndex;
  const result=await t.walk(b,motor,[s.from[0]+.5,s.from[1]+.1,s.from[2]+.5],state,api,scan,tasks,{entranceWork:true});
  t.message='Following the checked bottom route to the escape staircase';
  if(result===false&&!replan())return stop('No safe approach to the planned crater stair');
  checkpoint();return true;
 }
 const pending=s.blocks.map(e=>b.blockAt(v(e.position))).filter(block=>!air(block));
 // Upper/takeoff clearance can be occluded by the lower block; choose a
 // currently visible native face, never issue a blind digging packet.
 const block=pending.find(block=>safeDig(t,b,state,r,block));
 if(pending.length){
  if(!block){if(!replan())return stop('No safely visible, reachable face on the next crater stair');return true;}
  motor.pause();motor.lockLook(true);
  const lease={until:Date.now()+30000,cancelled:false};b.labResourceAccess=lease;
  const started=Date.now();
  try{
   await equipRockTool(b,block);
   if(!safeDig(t,b,state,r,block))return stop('Crater dig changed before the native request');
   t.message='Excavating a real '+block.name+' escape stair ('+(r.index+1)+'/'+r.path.length+')';checkpoint();
   const removed=await access.dig(b,block,{validate:current=>safeDig(t,b,state,r,current)});
   if(!removed){if(!replan())return stop('Server did not confirm the escape stair removal');return true;}
   r.digs++;r.lastRemoval={position:block.position.toArray(),name:block.name,confirmed:true,at:now};
   t.lastProgress=now;checkpoint();return true;
  }finally{r.activeMs+=Date.now()-started;if(b.labResourceAccess===lease)delete b.labResourceAccess;b.clearControlStates();motor.lockLook(false);}
 }
 if(!nav.standable(b,...s.at)||!nav.route(b,[s.at[0]+.5,s.at[1]+.1,s.at[2]+.5],3,32,true,
  {reversible:true,bounds:state.world?.bounds}).reached){if(!replan())return stop('Cleared crater stair is not safely walkable');return true;}
 r.walkingIndex=r.index;checkpoint();
 const result=await t.walk(b,motor,[s.at[0]+.5,s.at[1]+.1,s.at[2]+.5],state,api,scan,tasks,{entranceWork:true});
 t.message='Climbing the verified escape staircase ('+(r.index+1)+'/'+r.path.length+')';
 if(result===false&&!replan())return stop('Native walking could not execute the checked crater stair');
 checkpoint();return true;
}
function report(t){const r=t.wilderness?.pilotCraterEscape;return r?{status:r.status,index:r.index,total:r.path?.length||0,
 exit:r.exit,origin:r.origin,digs:r.digs,plannedDigs:r.plannedDigs,estimatedMs:r.estimatedMs,activeMs:r.activeMs,
 replans:r.replans,lastRemoval:r.lastRemoval,lastFailure:r.lastFailure||null,retryAt:r.retryAt||0,completedAt:r.completedAt||null}:null;}
module.exports={plan,step,valid,safeDig,verifiedExit,checkedTransit,tick,report,MAX_RISE,MAX_DIGS,MAX_REPLANS,BUDGET_MS};
