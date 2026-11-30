'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const risk=require('../pilot/risk_policy.cjs'),burrow=require('../controller/emergency_burrow');
const shelter=require('../controller/shelter_policy'),firstNight=require('../controller/first_night');
const {riskRequest}=require('../pilot/index.cjs');

function fixture(profile){
 const cells=new Map(),items=[];
 const b={username:'HomeAI01',health:4,food:1,time:{timeOfDay:18000},players:{},entities:{},
  entity:{id:1,position:new Vec3(.5,64,.5),onGround:true,velocity:new Vec3(0,0,0)},
  inventory:{slots:[],items:()=>items},world:{raycast:()=>null},canDigBlock:()=>true};
 b.blockAt=p=>{p=p.floored();const name=cells.get(p.toString())||(p.y===63?'grass_block':p.y<63?'dirt':'air');
  return {position:p,name,boundingBox:['air','water'].includes(name)?'empty':'block',getProperties:()=>({})};};
 const t={phase:'gather',plot:{x:40,y:64,z:40},campPlots:[],milestones:[],navigator:{lastPlan:0},
  wilderness:{memory:{},defenseDeferred:new Map()},walk:async()=>false};
 const state={run:'night-aggression-regression',world:{bounds:[-64,64,-64,64],first_night:{hostiles:true}}};
 risk.attach(b,{settings:()=>({enabled:true,profile,valuableLogs:16})});
 const enemy=(name,x,z,id)=>b.entities[id]={id,name,isValid:true,metadata:[],position:new Vec3(x,64,z)};
 return {b,t,state,cells,items,enemy,motor:{pause(){},lockLook(){},command(){}}};
}

test('an aggressive close fight requests a native re-aimed swing rather than turning under repeated hits',async()=>{
 for(const profile of ['adaptive','aggressive']){
  const f=fixture(profile);f.enemy('zombie',.5,-1.5,2);f.b.entity.yaw=Math.PI;
  f.b.registry=require('minecraft-data')('1.21.4');f.b.game={minY:-64,height:384};
  let attacks=0,aims=0,proposal=null;
  f.b.attack=()=>attacks++;f.b.lookAt=async()=>{aims++;};f.b.deactivateItem=()=>{};f.b.setControlState=()=>{};
  await require('../controller/survival_defense').tick(f.t,f.b,f.motor,f.state,
   async(_p,d)=>{proposal=d.teacher;return {action:d.teacher};},
   ()=>({pooled:Array(64).fill(0),hits:[],proximity:{canWalk:()=>true}}));
  assert.equal(proposal,profile==='aggressive'?6:2);
  assert.equal(attacks,profile==='aggressive'?1:0);assert.equal(aims,profile==='aggressive'?1:0);
 }
});

test('aggressive work permission prevents the legacy low-health archer rule from digging another burrow',async()=>{
 const f=fixture('aggressive');f.enemy('skeleton',.5,-16,2);
 assert.equal(shelter.assess(f.b,f.state.world,f.t).mode,'work');
 assert.equal(await burrow.tick(f.t,f.b,f.motor,f.state),false);
 assert.equal(f.t.wilderness.burrow,undefined);assert.equal(f.t.phase,'gather');
});

test('new aggressive controls validate and persist as enabled, without changing default profile',()=>{
 assert.deepEqual(riskRequest({profile:'aggressive'}),{enabled:true,profile:'aggressive',valuableLogs:16});
 assert.equal(risk.DEFAULTS.profile,'adaptive');
 assert.throws(()=>riskRequest({profile:'reckless'}));
});

test('night departure with distant mixed threats does not immediately select seek-cover again',async()=>{
 const f=fixture('aggressive');f.enemy('skeleton',.5,-16,2);f.enemy('zombie',15,.5,3);
 assert.equal(firstNight.priority(f.b,f.t,f.state.world).kind,'gather');
 assert.equal(await burrow.tick(f.t,f.b,f.motor,f.state),false);
 f.items.push({name:'oak_log',count:16});
 assert.equal(shelter.assess(f.b,f.state.world,f.t).mode,'cover');
 assert.equal(firstNight.priority(f.b,f.t,f.state.world).kind,'seek cover');
});
