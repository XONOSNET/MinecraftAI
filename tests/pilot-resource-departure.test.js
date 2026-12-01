'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const departure=require('../pilot/resource_departure.cjs');
function fixture(){
 const walks=[],items=[],enemy={id:2,name:'zombie',isValid:true,position:new Vec3(-5.5,64,.5)};
 const b={health:1,food:4,players:{},entities:{2:enemy},world:{raycast:()=>null},inventory:{slots:[],items:()=>items},
  entity:{position:new Vec3(.5,64,.5),onGround:true},blockAt:p=>({name:p.y<64?'stone':'air',
   boundingBox:p.y<64?'block':'empty',position:p.floored(),getProperties:()=>({})})};
 const t={plot:{x:0,y:64,z:0},campPlots:[],wilderness:{},navigator:{lastPlan:0},
  walk:async(_b,_m,goal,_f,_a,_s,_t,intent)=>walks.push({goal,intent})};
 const frame={run:'resource-departure-test',world:{bounds:[-64,64,-64,64]}};
 const options={established:false,settings:{enabled:true,profile:'aggressive'},now:10000};
 const tick=()=>departure.tick(t,b,{},frame,null,null,null,options);
 return {b,t,walks,items,enemy,tick,options};
}
test('woodless resident leaves an optional encounter over a hostile-avoiding route even at low health',async()=>{
 const f=fixture();assert.equal(await f.tick(),true);assert.equal(f.walks.length,1);
 assert.ok(f.walks[0].goal[0]>4);assert.equal(f.walks[0].intent.avoidCell([-3,64,0]),true);
 assert.deepEqual(f.b.entity.position.toArray(),[.5,64,.5]);assert.deepEqual(f.items,[]);
 f.enemy.position=new Vec3(...f.walks[0].goal);f.options.now+=200;
 assert.equal(await f.tick(),false);assert.equal(f.walks.length,1);assert.equal(f.t.wilderness.pilotResourceDeparture.goal,null);
});
test('departure yields to owned shelters, earned supplies, unsafe footing and paused risk settings',async()=>{
 for(const change of [f=>f.t.wilderness.burrow={},f=>f.t.wilderness.mine={stage:'mining'},
  f=>f.items.push({name:'oak_log',count:16}),f=>f.b.entity.isInWater=true,
  f=>f.options.established=true,f=>f.options.settings.enabled=false,f=>f.b.blockAt=()=>null]){
  const f=fixture();change(f);assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);
 }
});
test('no reachable departure retains ordinary defense without manufacturing a route',async()=>{
 const f=fixture(),blockAt=f.b.blockAt;f.b.blockAt=p=>Math.abs(p.x)>2||Math.abs(p.z)>2?null:blockAt(p);
 assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);
});
