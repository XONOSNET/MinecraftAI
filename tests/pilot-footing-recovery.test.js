'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const recovery=require('../pilot/footing_recovery.cjs');
function fixture(){
 const walks=[],b={username:'HomeAI01',health:13,players:{},entities:{},inventory:{items:()=>[]},
  entity:{position:new Vec3(.9,64,.5),onGround:true},blockAt:p=>{
   const name=p.y<64&&!(p.x===0&&p.y===63&&p.z===0)?'stone':'air';
   return {name,position:p,boundingBox:name==='air'?'empty':'block',getProperties:()=>({})};}};
 const t={wilderness:{},campPlots:[],walk:async(_b,_m,g)=>{walks.push(g);}};
 const state={run:'footing',world:{bounds:[-20,20,-20,20]}};
 return {b,t,state,walks,tick:()=>recovery.tick(t,b,{},state)};
}
test('grounded edge over an air floor uses a checked adjacent route without changing position or terrain',async()=>{
 const f=fixture(),p=f.b.entity.position.clone();assert.equal(require('../controller/field_navigation').standable(f.b,0,64,0),false);
 assert.equal(await f.tick(),true);assert.ok(f.walks.length);const g=f.walks[0];
 assert.equal(require('../controller/field_navigation').standable(f.b,Math.floor(g[0]),Math.round(g[1]),Math.floor(g[2])),true);
 assert.deepEqual(f.b.entity.position,p);assert.equal(f.b.blockAt(new Vec3(0,63,0)).name,'air');
 f.b.entity.position=new Vec3(g[0],Math.round(g[1]),g[2]);assert.equal(await f.tick(),false);
});
test('airborne, wet, active excavation and active shelter cannot borrow ledge recovery',async()=>{
 for(const alter of [f=>f.b.entity.onGround=false,f=>f.b.entity.isInWater=true,
  f=>f.t.wilderness.burrow={},f=>f.t.wilderness.mine={stage:'dig'},f=>f.t.resourceAccess={column:[1]}]){
  const f=fixture();alter(f);assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);
 }
});
test('unloaded or unsupported neighboring cells never produce a movement request',async()=>{
 for(const name of [null,'air','water','lava']){const f=fixture();f.b.blockAt=p=>name===null?null:
  {name,position:p,boundingBox:'empty',getProperties:()=>({})};assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);}
});

test('an exact block corner prefers its same-height support over the equally near hole below',async()=>{
 const f=fixture();f.b.entity.position.set(0,64,0);
 const nav=require('../controller/field_navigation'),goal=[-.5,64.1,.5];
 const plan=nav.route(f.b,goal,3,64,true,{bounds:f.state.world.bounds,reversible:true});
 assert.equal(plan.reached,true);assert.equal(plan.path[0][1],64.1);
 assert.equal(await recovery.tick(f.t,f.b,{},f.state,null,null,null,{now:1000}),true);
 assert.equal(f.t.pilotFootingRecovery.verifiedAt,null);
 const landing=f.t.pilotFootingRecovery.goal;f.b.entity.position.set(landing[0],Math.round(landing[1]),landing[2]);
 assert.equal(await recovery.tick(f.t,f.b,{},f.state,null,null,null,{now:2000}),false);
 assert.equal(f.t.pilotFootingRecovery.verifiedAt,2000);
});

test('distant visible threats allow only a checked landing that preserves clearance',async()=>{
 const f=fixture();f.b.world={raycast:()=>null};
 f.b.entities={1:{name:'zombie',position:new Vec3(20,64,.5),isValid:true}};
 assert.equal(await f.tick(),true);
 const goal=f.walks[0],enemy=f.b.entities[1].position;
 assert.ok(enemy.distanceTo(new Vec3(goal[0],Math.round(goal[1]),goal[2]))>=enemy.distanceTo(f.b.entity.position)-.25);
 f.walks.length=0;enemy.x=5;assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);
});

test('changed supported native position is rechecked after a deferred escape reconnect',async()=>{
 const f=fixture();f.b.entity.position.set(-1.5,64,.5);
 f.t.wilderness.pilotCraterEscape={status:'deferred',origin:[0,64,0]};
 assert.equal(await recovery.tick(f.t,f.b,{},f.state,null,null,null,{now:9000}),false);
 assert.equal(f.t.pilotFootingRecovery.verifiedAt,9000);assert.equal(f.walks.length,0);
});
