'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const expedition=require('../pilot/gather_expedition.cjs');
function fixture(){
 const items=[],walks=[];
 const b={health:20,username:'HomeAI01',players:{},entities:{},inventory:{items:()=>items},
  entity:{position:new Vec3(.5,64,.5),onGround:true},blockAt:p=>({name:p.y<64?'stone':'air',
  boundingBox:p.y<64?'block':'empty',position:p.floored(),getProperties:()=>({})})};
 const t={phase:'gather',wilderness:{},resources:[],campPlots:[],navigator:{lastPlan:0},
  walk:async(_b,_m,goal)=>{walks.push([...goal]);},woodReady:()=>false};
 const state={run:'pilot-gather',world:{bounds:[-100,100,-100,100]}};
 const motor={pause(){}};
 const tick=now=>expedition.tick(t,b,motor,state,null,null,null,{now});
 return {b,t,state,motor,items,walks,tick};
}
test('unproductive local gathering commits a checked distant patch despite backtracking',async()=>{
 const f=fixture();assert.equal(await f.tick(1000),false);
 f.b.entity.position.x=4;assert.equal(await f.tick(16000),false);
 f.b.entity.position.x=.5;assert.equal(await f.tick(32000),true);
 const goal=[...f.t.wilderness.pilotGatherExpedition.goal];assert.ok(Math.hypot(goal[0]-.5,goal[2]-.5)>=23);
 f.b.entity.position.x=3;assert.equal(await f.tick(33000),true);
 assert.deepEqual(f.walks.at(-1),goal);assert.equal(f.t.wilderness.pilotGatherExpedition.journeys,1);
});
test('blocked destination is deferred and another patch is selected, without movement grants',async()=>{
 const f=fixture();await f.tick(1000);f.t.walk=async()=>false;
 assert.equal(await f.tick(32000),false);const r=f.t.wilderness.pilotGatherExpedition;
 const rejected=Object.keys(r.rejected);assert.ok(rejected.length);assert.equal(r.goal,null);
 f.t.walk=async(_b,_m,g)=>f.walks.push(g);await f.tick(63000);
 assert.ok(r.goal);assert.equal(rejected.includes(Math.floor(r.goal[0]/16)+','+Math.floor(r.goal[2]/16)),false);
 assert.deepEqual(f.b.entity.position.toArray(),[.5,64,.5]);assert.deepEqual(f.items,[]);
});
test('real acquisition and arrival hand control back to gathering',async()=>{
 const f=fixture();await f.tick(1000);await f.tick(32000);const goal=f.t.wilderness.pilotGatherExpedition.goal;
 f.b.entity.position=new Vec3(goal[0],64,goal[2]);assert.equal(await f.tick(35000),false);
 assert.equal(f.t.wilderness.pilotGatherExpedition.goal,null);assert.equal(f.t.resourceAt,0);
 f.items.push({name:'oak_log',count:1});assert.equal(await f.tick(40000),false);
 assert.equal(f.t.wilderness.pilotGatherExpedition.since,40000);
});
test('shelter, water, excavation and completed supply targets preempt exploration',async()=>{
 for(const alter of [f=>f.t.phase='night_burrow',f=>f.t.wilderness.burrow={},f=>f.b.entity.isInWater=true,
  f=>f.t.resourceAccess={column:[1]},f=>f.t.woodReady=()=>true]){
  const f=fixture();await f.tick(1000);alter(f);assert.equal(await f.tick(32000),false);assert.equal(f.walks.length,0);
 }
});
test('unloaded and wet terrain cannot become an exploration destination',async()=>{
 for(const name of [null,'water','lava']){const f=fixture();f.b.blockAt=p=>name===null?null:
  {name,boundingBox:'empty',position:p,getProperties:()=>({})};await f.tick(1000);
  assert.equal(await f.tick(32000),false);assert.equal(f.walks.length,0);}
});

test('recorded real route failures alter the next checked destination',async()=>{
 const f=fixture();await f.tick(1000);const r=f.t.wilderness.pilotGatherExpedition;
 const before=expedition.choose(f.t,f.b,f.state,r,32000);
 require('../pilot/gather_memory.cjs').blocked(f.t,before,32000);
 const after=expedition.choose(f.t,f.b,f.state,r,32000);
 assert.notEqual(Math.floor(before[0]/16)+','+Math.floor(before[2]/16),Math.floor(after[0]/16)+','+Math.floor(after[2]/16));
});
