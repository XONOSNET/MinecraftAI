'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const replant=require('../pilot/replant.cjs'),forest=require('../controller/reforest');
function fixture(ctx){
 const walks=[],b={health:7,food:15,username:'HomeAI01',players:{},time:{timeOfDay:1000},
  inventory:{items:()=>[]},entity:{position:new Vec3(20.5,64,20.5),onGround:true,velocity:new Vec3(0,0,0)},
  entities:{1:{id:1,name:'item',position:new Vec3(28.5,64,20.5)}},world:{raycast:()=>null},
  blockAt:q=>({name:q.y<64?'dirt':'air',boundingBox:q.y<64?'block':'empty',position:q.floored(),getProperties:()=>({})})};
 const t={phase:'gather',plot:{x:1,z:1,y:64},campPlots:[],wilderness:{},navigator:{path:[]},
  walk:async(_b,_m,goal)=>{walks.push(goal);}};
 ctx.mock.method(require('../controller/survival'),'itemName',()=> 'oak_sapling');
 const state={run:'pilot-replant',world:{bounds:[0,100,0,100],count:1}},motor={pause(){},lockLook(){}};
 const tick=now=>replant.tick(t,b,motor,state,null,null,null,{now});
 return {b,t,walks,tick};
}
test('resident collects a visible sapling beyond the old five-block loot radius by a checked route',async ctx=>{
 const f=fixture(ctx);assert.equal(await f.tick(1000),true);assert.equal(f.walks.length,1);
 assert.deepEqual(f.walks[0],[28.5,64.1,20.5]);assert.deepEqual(f.b.inventory.items(),[]);
 assert.equal(f.t.reforest.planted,0);
 await f.tick(10000);assert.equal(f.walks.length,1);assert.ok(f.t.pilotReplant.ignored[1]);
});
test('sapling collection yields to night, hostiles, cover, foreign plots and unproved terrain',async ctx=>{
 for(const alter of [f=>f.b.time.timeOfDay=18000,f=>f.t.wilderness.burrow={},
  f=>f.b.entities[2]={name:'creeper',position:f.b.entity.position.offset(0,0,8)},
  f=>f.t.campPlots=[{x:28,y:64,z:20}],f=>f.b.blockAt=()=>null]){
  const f=fixture(ctx);alter(f);assert.equal(await f.tick(1000),false);assert.equal(f.walks.length,0);
 }
});
