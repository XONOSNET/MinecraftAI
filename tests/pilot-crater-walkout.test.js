'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const walkout=require('../pilot/crater_walkout.cjs');
function fixture(){const walks=[],b={username:'HomeAI01',health:6,players:{},entities:{},inventory:{items:()=>[]},
 entity:{position:new Vec3(.5,64,.5),onGround:true},world:{raycast:()=>null},
 blockAt:q=>{const height=64+Math.max(0,Math.min(6,Math.floor(q.x)));return {name:q.y<height?'stone':'air',position:q,boundingBox:q.y<height?'block':'empty',getProperties:()=>({})};}};
 const t={phase:'night_seek_cover',plot:{x:12,y:70,z:0},campPlots:[],wilderness:{pilotCraterEscape:{owner:b.username,run:'walkout',status:'complete',recoveryConsumed:true,goal:[8.5,70.1,.5]}},
 walk:async(_b,_m,g)=>walks.push(g)};
 const state={run:'walkout',world:{bounds:[-20,30,-20,20]}};return {b,t,state,walks,tick:now=>walkout.tick(t,b,{},state,null,null,null,{now})};}
test('a verified crater connection retains bounded walking ownership until the existing surface approach',async()=>{
 const f=fixture();assert.equal(await f.tick(1000),true);assert.equal(f.walks.length,1);
 f.b.entity.position.set(8.5,70,.5);assert.equal(await f.tick(2000),false);
 assert.equal(f.t.wilderness.pilotCraterEscape.walkoutDone,true);assert.equal(f.t.phase,'gather');
});
test('unloaded routes, foreign operations and active shelters cannot borrow the walkout',async()=>{
 for(const alter of [f=>f.b.blockAt=()=>null,f=>f.t.wilderness.burrow={},f=>f.t.wilderness.pilotCraterEscape.owner='Other',
 f=>f.t.wilderness.pilotCraterEscape.recoveryConsumed=false]){
  const f=fixture();alter(f);assert.equal(await f.tick(1000),false);assert.equal(f.walks.length,0);
 }
});
test('walkout has a finite active budget and never supplies inventory or marks a home built',async()=>{
 const f=fixture(),r=f.t.wilderness.pilotCraterEscape;r.walkoutMs=90001;
 assert.equal(await f.tick(1000),false);assert.equal(f.walks.length,0);assert.equal(r.walkoutDone,true);
 assert.deepEqual(f.b.inventory.items(),[]);assert.equal(f.t.established,undefined);
});
