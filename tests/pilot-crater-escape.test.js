'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {Vec3}=require('vec3');
const escape=require('../pilot/crater_escape.cjs');
const access=require('../controller/resource_access');

// Loaded six-level natural bowl; rising wall cells need real excavation.
function fixture(){
 const edits=new Map(),calls=[],items=[];
 const nameAt=p=>edits.get(p.toString())??(p.y<(p.x<=0?0:Math.min(6,p.x+3))?'stone':'air');
 const blockAt=p=>{const q=p.floored(),name=nameAt(q);if(name===null)return null;
  return {name,position:q,boundingBox:name==='air'?'empty':'block',getProperties:()=>({}),digTime:()=>name==='stone'?7500:900};};
 const b={username:'HomeAI01',health:8,food:20,entity:{position:new Vec3(.5,0,.5),onGround:true,eyeHeight:1.62,yaw:0,pitch:0},
  players:{},inventory:{items:()=>items,firstEmptyInventorySlot:()=>9},blockAt,canDigBlock:()=>true,
  clearControlStates(){},dig:async block=>{edits.set(block.position.toString(),'air');},
  world:{raycast:(eye,direction,distance)=>{for(let d=0;d<=distance;d+=.02){const block=blockAt(eye.plus(direction.scaled(d)));
   if(block&&block.boundingBox==='block')return block;}return null;}}};
 const t={plot:{x:12,y:6,z:0},campPlots:[],wilderness:{},navigator:{lastPlan:0},path:[],phase:'gather',milestones:[],
  walk:async(bot,motor,goal)=>{calls.push(['walk',goal]);bot.entity.position=new Vec3(goal[0],Math.round(goal[1]),goal[2]);return true;}};
 const state={run:'pilot-test',world:{bounds:[-30,30,-30,30]}};
 const motor={pause(){calls.push(['pause']);},lockLook(value){calls.push(['look',value]);}};
 const options={goal:[10.5,6.1,.5]};
 return {b,t,state,motor,edits,calls,items,options};
}

test('a complete support-preserving staircase reaches a naturally walkable exit before any mutation',()=>{
 const f=fixture(),plan=escape.plan(f.t,f.b,f.state,f.options);
 assert.ok(plan);assert.ok(plan.exit[1]>=2);assert.ok(plan.plannedDigs>0);
 assert.ok(plan.estimatedMs<=escape.BUDGET_MS);assert.equal(f.edits.size,0);
 const allDigs=new Set(plan.path.flatMap(s=>s.blocks.map(e=>e.position.join(','))));
 for(const s of plan.path)assert.equal(allDigs.has(s.floor.position.join(',')),false);
 assert.equal(require('../controller/field_navigation').standable(f.b,...plan.exit),true);
 assert.equal(plan.path.at(-1).blocks.length,0);
});

test('no escape owns ordinary work if an intact walking route already reaches home',()=>{
 const f=fixture();f.b.entity.position=new Vec3(8.5,6,.5);
 assert.equal(escape.plan(f.t,f.b,f.state,f.options),null);
});

test('a completed exit does not reclaim gathering after ordinary one-block surface descent',async()=>{
 const f=fixture();f.b.entity.position=new Vec3(.5,0,.5);
 const r=f.t.wilderness.pilotCraterEscape={owner:f.b.username,run:f.state.run,status:'complete',exit:[1,1,0]};
 assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,f.options),false);
 assert.equal(f.t.wilderness.pilotCraterEscape,r);assert.equal(f.calls.length,0);
});

test('unloaded, flooded, falling and foreign plot corridors fail closed',()=>{
 for(const name of [null,'water','lava','gravel','sand']){
  const f=fixture(),actual=f.b.blockAt;
  f.b.blockAt=p=>p.x>=2?name===null?null:{...actual(p),name,boundingBox:'block'}:actual(p);
  assert.equal(escape.plan(f.t,f.b,f.state,f.options),null,String(name));
 }
 const f=fixture();f.t.campPlots=[{x:3,y:2,z:0}];
 // A complete foreign-plot ring across all permitted z cannot be excavated.
 f.state.world.bounds=[-2,16,-3,3];
 assert.equal(escape.plan(f.t,f.b,f.state,f.options),null);
});

test('an older lower completed escape cannot strand a resident in a different isolated pocket',async ctx=>{
 const f=fixture();f.t.plot={x:12,y:3,z:0};f.options.goal=[10.5,3.1,.5];
 f.b.blockAt=p=>{const q=p.floored(),height=q.x===0&&q.z===0?0:3,name=q.y<height?'stone':'air';
  return {name,position:q,boundingBox:name==='air'?'empty':'block',getProperties:()=>({}),digTime:()=>7500};};
 const old=f.t.wilderness.pilotCraterEscape={owner:f.b.username,run:f.state.run,status:'complete',exit:[-20,-15,-20]};
 ctx.mock.method(access,'dig',async()=>false);
 // The fixture records the requested operation; actual native excavation is
 // separately verified and never inferred from this test's simulated terrain.
 assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,f.options),true);
 assert.notEqual(f.t.wilderness.pilotCraterEscape,old);
 assert.deepEqual(f.t.wilderness.pilotCraterEscape.origin,[0,0,0]);
 assert.ok(f.t.wilderness.pilotCraterEscape.plannedDigs>0);
});

test('revalidation rejects changed supports, fluids, wrong ownership and lost exit',()=>{
 const f=fixture(),p=escape.plan(f.t,f.b,f.state,f.options);
 const r={...p,owner:f.b.username,run:f.state.run,index:0};assert.equal(escape.valid(f.t,f.b,f.state,r),true);
 assert.equal(escape.valid(f.t,f.b,{...f.state,run:'other'},r),false);
 const floor=p.path[0].floor.position;f.edits.set(new Vec3(...floor).toString(),'air');
 assert.equal(escape.valid(f.t,f.b,f.state,r),false);
 f.edits.delete(new Vec3(...floor).toString());
 f.edits.set(new Vec3(...p.path[0].at).offset(0,2,0).toString(),'water');
 assert.equal(escape.valid(f.t,f.b,f.state,r),false);
});

test('native confirmed removals and checked walking resume original work without inventory grants',async()=>{
 const f=fixture(),original=access.dig;let now=1000,removals=0;
 f.b.entity.position.set(-1.5,0,.5);
 let target=null,leg=null,movementTicks=0;
 f.t.walk=async(bot,motor,goal)=>{f.calls.push(['walk',goal]);
  if(!target||!target.equals(new Vec3(goal[0],Math.round(goal[1]),goal[2])))leg=bot.entity.position.clone();
  target=new Vec3(goal[0],Math.round(goal[1]),goal[2]);return undefined;};
 f.motor.pause=()=>{target=null;f.calls.push(['pause']);};
 const physics=()=>{
  if(!target)return;
  const before=f.b.entity.position.clone(),horizontal=Math.hypot(target.x-before.x,target.z-before.z);
  const span=Math.hypot(target.x-leg.x,target.z-leg.z),advance=Math.min(.19,horizontal);
  if(horizontal>.001){f.b.entity.position.x+=(target.x-before.x)*advance/horizontal;f.b.entity.position.z+=(target.z-before.z)*advance/horizontal;}
  const remaining=Math.hypot(target.x-f.b.entity.position.x,target.z-f.b.entity.position.z),fraction=span?1-remaining/span:1;
  if(target.y>leg.y&&remaining>.001){f.b.entity.onGround=false;f.b.entity.position.y=leg.y+(target.y-leg.y)*fraction+.35*Math.sin(fraction*Math.PI);}
  else{f.b.entity.position.y=target.y;f.b.entity.onGround=true;}
  assert.ok(Math.hypot(f.b.entity.position.x-before.x,f.b.entity.position.z-before.z)<=.191);
  movementTicks++;
 };
 access.dig=async(bot,block,{validate})=>{assert.equal(validate(block),true);await bot.dig(block);removals++;return bot.blockAt(block.position).name==='air';};
 try{
  for(let i=0;i<200;i++){
   physics();
   await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:now+=100,checkpoint(){}});
   if(f.t.wilderness.pilotCraterEscape?.status==='complete')break;
  }
  const r=f.t.wilderness.pilotCraterEscape;assert.equal(r.status,'complete');assert.ok(removals>0);
  assert.equal(r.digs,removals);assert.equal(f.t.phase,'gather');assert.deepEqual(f.t.milestones,[]);
  assert.deepEqual(f.b.inventory.items(),[]);assert.equal(f.b.entity.onGround,true);
  assert.ok(movementTicks>r.path.length*2,'movement is incremental rather than teleporting between waypoints');
  assert.match(f.t.message,/resuming interrupted work/);
  assert.equal(escape.verifiedExit(f.t,f.b,f.state),true);
  f.b.entity.onGround=false;assert.equal(escape.verifiedExit(f.t,f.b,f.state),false);f.b.entity.onGround=true;
  assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now}),false);
 }finally{access.dig=original;}
});

test('a prepared jump keeps ownership while airborne and does not cancel native movement',async()=>{
 const f=fixture();f.b.entity.position.set(-1.5,0,.5);
 const p=escape.plan(f.t,f.b,f.state,f.options);
 f.t.wilderness.pilotCraterEscape={...p,owner:f.b.username,run:f.state.run,index:0,walkingIndex:0,status:'escaping'};
 f.b.entity.onGround=false;f.b.entity.position.y=.6;
 assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:1000}),true);
 assert.equal(f.calls.length,0);assert.match(f.t.message,/Settling/);
});

test('grounded midpoint continues the assigned leg instead of walking back to its old center',async()=>{
 const f=fixture();f.b.entity.position.set(-1.5,0,.5);
 f.t.walk=async(bot,motor,goal)=>{f.calls.push(['walk',goal]);return undefined;};
 await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:1000});
 const r=f.t.wilderness.pilotCraterEscape,s=r.path[r.index];assert.equal(s.at[1],s.from[1]);
 f.b.entity.position.set(s.from[0]+.5+(s.at[0]-s.from[0])*.49,s.from[1],s.from[2]+.5+(s.at[2]-s.from[2])*.49);
 assert.equal(escape.checkedTransit(f.t,f.b,f.state,r),true);
 await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:1100});
 const walks=f.calls.filter(call=>call[0]==='walk');assert.equal(walks.length,2);
 assert.deepEqual(walks[1][1],[s.at[0]+.5,s.at[1]+.1,s.at[2]+.5]);
 assert.equal(r.index,0,'a midpoint is not completion');
});

test('airborne knockback outside the checked corridor stops rather than inheriting movement',async()=>{
 const f=fixture();f.b.entity.position.set(-1.5,0,.5);
 const p=escape.plan(f.t,f.b,f.state,f.options),r=f.t.wilderness.pilotCraterEscape=
  {...p,owner:f.b.username,run:f.state.run,index:0,walkingIndex:0,status:'escaping'};
 f.b.entity.onGround=false;f.b.entity.position.z+=.7;f.b.entity.position.y=.6;
 assert.equal(escape.checkedTransit(f.t,f.b,f.state,r),false);
 assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:1000}),true);
 assert.deepEqual(f.calls,[['pause']]);assert.match(f.t.message,/leaving the checked escape corridor/);
});

test('same-life reconnect preserves confirmed progress and rejects a stolen operation',async()=>{
 const f=fixture(),p=escape.plan(f.t,f.b,f.state,f.options);
 const r={...p,owner:f.b.username,run:f.state.run,index:1,status:'escaping',activeMs:4000,digs:1,replans:1,lastAt:1000};
 f.t.wilderness.pilotCraterEscape=JSON.parse(JSON.stringify(r));
 assert.equal(escape.valid(f.t,f.b,f.state,f.t.wilderness.pilotCraterEscape),true);
 const restored=f.t.wilderness.pilotCraterEscape;
 assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:50000}),true);
 assert.strictEqual(f.t.wilderness.pilotCraterEscape,restored);assert.equal(restored.replans,1);
 assert.ok(restored.activeMs<10000,'offline wall clock must not spend the work budget');
 assert.equal(escape.valid(f.t,{...f.b,username:'OtherBot'},f.state,restored),false);
});

test('refused or unconfirmed native removals never mark a stair complete',async()=>{
 const f=fixture(),original=access.dig;let now=1000;
 access.dig=async()=>false;
 try{
  for(let i=0;i<12;i++){
   await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:now+=100});
   if(f.t.wilderness.pilotCraterEscape?.status==='deferred')break;
  }
  const r=f.t.wilderness.pilotCraterEscape;
  assert.equal(r.status,'deferred');assert.equal(r.digs,0);assert.equal(r.completedAt,undefined);
  assert.equal(r.replans,escape.MAX_REPLANS);assert.equal(f.edits.size,0);
 }finally{access.dig=original;}
});

test('bounded budget, dig count and exhausted replans defer instead of blind retries',async()=>{
 for(const field of ['activeMs','digs','replans']){
  const f=fixture(),p=escape.plan(f.t,f.b,f.state,f.options);
  const r=f.t.wilderness.pilotCraterEscape={...p,owner:f.b.username,run:f.state.run,index:0,status:'escaping',
   lastAt:1000,activeMs:0,digs:0,replans:0};
  if(field==='activeMs')r.activeMs=escape.BUDGET_MS;
  if(field==='digs')r.digs=escape.MAX_DIGS;
  if(field==='replans'){r.replans=escape.MAX_REPLANS;f.edits.set(new Vec3(...r.path[0].floor.position).toString(),'water');}
  assert.equal(await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:1000}),true);
  assert.equal(r.status,'deferred');assert.equal(r.retryAt,61000);
  assert.equal(f.calls.some(c=>c[0]==='walk'),false);
 }
});

test('only newly verified footing earns one bounded retry, without restoring dig allowance',async ctx=>{
 ctx.mock.method(access,'dig',async()=>false);
 for(const proven of [false,true]){
  const f=fixture(),p=escape.plan(f.t,f.b,f.state,f.options);
  const r=f.t.wilderness.pilotCraterEscape={...p,owner:f.b.username,run:f.state.run,index:0,status:'deferred',
   lastAt:1000,activeMs:escape.BUDGET_MS,digs:2,replans:0,retryAt:5000,deferredAt:1000};
  if(proven)f.t.pilotFootingRecovery={verifiedAt:2000};
  await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:6000});
  assert.equal(r.digs,2);
  if(!proven){assert.equal(r.status,'deferred');assert.equal(r.footingRetries,undefined);}
  else {
   assert.equal(r.footingRetries,1);assert.ok(r.activeMs<escape.BUDGET_MS);
   r.status='deferred';r.activeMs=escape.BUDGET_MS;r.retryAt=0;r.deferredAt=6000;
   f.t.pilotFootingRecovery.verifiedAt=7000;
   await escape.tick(f.t,f.b,f.motor,f.state,null,null,null,{...f.options,now:8000});
   assert.equal(r.activeMs,escape.BUDGET_MS+2000);assert.equal(r.footingRetries,1);assert.equal(r.status,'deferred');
  }
 }
});
