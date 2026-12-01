'use strict';

// These test explicit willingness and the real loaded-terrain guards. They do
// not claim native damage, wins, safe retreat or improved survival.
const test=require('node:test'),assert=require('node:assert/strict');
const {Vec3}=require('vec3');
const risk=require('../pilot/risk_policy.cjs'),navigation=require('../controller/field_navigation');

function fixture(){
 let now=1000,config={enabled:true,profile:'aggressive',valuableLogs:16};
 const items=[],cells=new Map(),slots=[];
 const b={username:'HomeAI01',health:2,food:1,time:{timeOfDay:18000},entities:{},players:{},heldItem:null,
  entity:{id:1,position:new Vec3(.5,64,.5),velocity:new Vec3(0,0,0),onGround:true,yaw:0},
  registry:{itemsByName:{},entitiesByName:{creeper:{metadataKeys:['swell_dir','is_ignited','is_powered']}}},
  inventory:{items:()=>items,slots},world:{raycast:()=>null}};
 b.blockAt=p=>{p=p.floored();const v=cells.get(p.toString())||{name:p.y<64?'stone':'air',props:{}};
  return {name:v.name,position:p,boundingBox:['air','water','lava'].includes(v.name)?'empty':'block',getProperties:()=>v.props};};
 const t={plot:{x:40,y:64,z:40},campPlots:[],wilderness:{}};
 const world={bounds:[-64,64,-64,64],first_night:{hostiles:true}};
 const api=risk.attach(b,{settings:()=>config,clock:()=>now});
 const enemy=(name,distance,id=2,y=64)=>{const e={id,name,position:new Vec3(.5+distance,y,.5),isValid:true,metadata:[]};b.entities[id]=e;return e;};
 const assess=(patch={})=>api.assess({world,teacher:t,visible:Object.values(b.entities),night:b.time.timeOfDay>=12000,
  cave:false,base:{mode:'cover',reason:'Conservative baseline'},...patch});
 return {b,t,world,items,slots,cells,api,enemy,assess,setProfile(profile){config={...config,profile};},
  advance(ms){now+=ms;},get now(){return now;},set(p,name,props={}){cells.set(p.toString(),{name,props});}};
}

test('aggression is an explicit third profile while adaptive remains the unchanged default',()=>{
 assert.equal(risk.DEFAULTS.profile,'adaptive');assert.equal(risk.settings({}).profile,'adaptive');
 assert.deepEqual(risk.settings({enabled:true,profile:'aggressive',valuableLogs:16}),{enabled:true,profile:'aggressive',valuableLogs:16});
 assert.equal(risk.settings({profile:'berserk'}).enabled,false);
 const f=fixture();f.enemy('zombie',5);
 assert.equal(f.assess().mode,'fight');f.setProfile('adaptive');assert.equal(f.assess().mode,'cover');
 f.setProfile('conservative');assert.equal(f.assess(),null);
});

test('an inexpensive resident keeps working at night with multiple observed enemies beyond twelve blocks',()=>{
 const f=fixture();f.enemy('skeleton',17);f.enemy('zombie',13,3);f.enemy('spider',18,4);
 let answer=f.assess();assert.equal(answer.mode,'work');assert.equal(answer.engagement,null);assert.equal(answer.risk.profile,'aggressive');
 f.advance(600000);assert.equal(f.assess().mode,'work','no arbitrary night watch timer reclaims this clear local work');
 f.setProfile('adaptive');assert.equal(f.assess().mode,'cover');
});

test('fists can pursue a visible normal attacker through a checked twelve-block approach',()=>{
 const f=fixture();const e=f.enemy('skeleton',12);const answer=f.assess();
 assert.equal(answer.mode,'fight');assert.equal(answer.engagement.enemy,e);assert.equal(answer.engagement.unarmed,true);
 assert.equal(answer.engagement.style,'ranged');assert.equal(answer.engagement.weapon,undefined);
 e.position.x+=.01;assert.equal(f.assess().mode,'work','beyond the pursuit limit the encounter does not force a new burrow');
});

test('three supported nearby enemies may include ranged pressure, while a fourth near threat still bounds combat',()=>{
 const f=fixture();f.enemy('zombie',2);f.enemy('skeleton',4,3);f.enemy('spider',6,4);
 let answer=f.assess();assert.equal(answer.mode,'fight');assert.equal(answer.risk.expendable,true);
 f.enemy('skeleton',17,5);assert.equal(f.assess().mode,'fight','a distant archer must not inflate the local crowd cap');
 f.enemy('husk',7,6);assert.equal(f.assess().mode,'cover');
});

test('only aggressive pursuit expands the bounded dry route search',ctx=>{
 const f=fixture();f.enemy('zombie',10);const calls=[],original=navigation.route;
 ctx.mock.method(navigation,'route',(...args)=>{calls.push({radius:args[2],nodes:args[3],options:args[5]});return original(...args);});
 assert.equal(f.assess().mode,'fight');assert.ok(calls.some(c=>c.radius===20&&c.nodes===768&&c.options.reversible));
 calls.length=0;f.setProfile('adaptive');assert.equal(f.assess().mode,'cover');
 assert.ok(calls.every(c=>c.radius===12&&c.nodes===512));
});

test('a normal night departure can leave distant archers behind without authorizing an immediate attack',()=>{
 const f=fixture();f.t.wilderness.burrow={stage:'hidden'};
 f.enemy('skeleton',14,2,66);f.enemy('zombie',8,3,66);
 const answer=f.assess({exitOnly:true,position:new Vec3(.5,66,.5)});
 assert.equal(answer.mode,'work');assert.equal(answer.allow_burrow_exit,true);assert.equal(answer.engagement,null);
 f.setProfile('adaptive');assert.equal(f.assess({exitOnly:true,position:[.5,66,.5]}).allow_burrow_exit,false);
});

test('one incidental copper ingot no longer vetoes a clear aggressive burrow departure at night',()=>{
 const f=fixture();f.t.wilderness.burrow={stage:'hidden'};
 const copper={name:'copper_ingot',count:1};f.items.push(copper);
 const exit={exitOnly:true,position:[.5,66,.5]};
 let answer=f.assess(exit);assert.equal(answer.mode,'work');assert.equal(answer.allow_burrow_exit,true);
 assert.equal(copper.count,1,'the carried pickup is retained, not discarded to force low stakes');
 copper.count=8;answer=f.assess(exit);assert.equal(answer.allow_burrow_exit,false);
 copper.count=1;f.enemy('creeper',4,2,66);answer=f.assess(exit);
 assert.equal(answer.mode,'cover');assert.equal(answer.allow_burrow_exit,false,'nearby creeper still blocks opening');
});

test('close supported threats can motivate departure, but physical and valuable-load checks still veto it',()=>{
 const f=fixture();f.t.wilderness.burrow={stage:'hidden'};
 f.enemy('zombie',3,2,66);f.enemy('skeleton',4,3,66);f.enemy('spider',5,4,66);
 let answer=f.assess({exitOnly:true,position:[.5,66,.5]});assert.equal(answer.mode,'fight');assert.equal(answer.allow_burrow_exit,true);
 f.items.push({name:'oak_log',count:16});answer=f.assess({exitOnly:true,position:[.5,66,.5]});
 assert.equal(answer.mode,'cover');assert.equal(answer.allow_burrow_exit,false);
 f.items.length=0;f.b.entity.onGround=false;assert.equal(f.assess({exitOnly:true,position:[.5,66,.5]}).allow_burrow_exit,false);
});

test('creeper departure clearance cannot translate a fused or charged withdrawal into opening a roof',()=>{
 const f=fixture();f.t.wilderness.burrow={stage:'hidden'};f.items.push({name:'wooden_axe',count:1});
 const e=f.enemy('creeper',7.99,2,66),exit={exitOnly:true,position:[.5,66,.5]};
 assert.equal(f.assess(exit).allow_burrow_exit,false);
 e.position.x=.5+8;assert.equal(f.assess(exit).allow_burrow_exit,true,'an ordinary quiet creeper has an eight-block exposure clearance');
 e.metadata[0]=1;assert.equal(f.assess(exit).allow_burrow_exit,false,'a swelling creeper retains twelve-block clearance');
 e.metadata[0]=0;e.metadata[2]=true;assert.equal(f.assess(exit).allow_burrow_exit,false,'a charged creeper retains twelve-block clearance');
 e.position.x=.5+12;assert.equal(f.assess(exit).allow_burrow_exit,true);
 e.position.x=.5+3;assert.equal(f.assess(exit).mode,'cover');assert.equal(f.assess(exit).engagement,null);
});

test('unsupported threats remain excluded nearby while distant observations do not freeze a low-stakes night',()=>{
 const f=fixture();const e=f.enemy('witch',11.99);assert.equal(f.assess().mode,'cover');
 e.position.x=.5+12;assert.equal(f.assess().mode,'work');
 f.t.wilderness.burrow={stage:'hidden'};e.position.y=66;
 assert.equal(f.assess({exitOnly:true,position:[.5,66,.5]}).allow_burrow_exit,true);
 e.position.x=.5+5;assert.equal(f.assess({exitOnly:true,position:[.5,66,.5]}).allow_burrow_exit,false);
});

test('water, unloaded terrain, blocked withdrawal and unsupported target height still close the aggressive fight gate',()=>{
 for(const hazard of ['water','lava']){
  const f=fixture();f.enemy('zombie',5);f.set(new Vec3(0,64,0),hazard);assert.equal(f.assess().mode,'cover');
 }
 const unknown=fixture();unknown.enemy('zombie',5);unknown.b.blockAt=()=>null;assert.equal(unknown.assess().mode,'cover');
 const rear=fixture();rear.enemy('zombie',5);rear.set(new Vec3(-1,64,0),'stone');rear.set(new Vec3(-1,65,0),'stone');
 assert.equal(rear.assess().mode,'cover');
 const height=fixture();height.enemy('zombie',5,2,67);assert.equal(height.assess().mode,'cover');
});

test('valuable pickups and existing no-progress deferrals remove aggressive permission immediately',()=>{
 const f=fixture();const e=f.enemy('zombie',5);assert.equal(f.assess().mode,'fight');
 f.items.push({name:'diamond',count:1});assert.equal(f.assess().mode,'cover');f.items.length=0;
 f.t.wilderness.defenseDeferred=new Map([[e.id,f.now+30000]]);assert.equal(f.assess().mode,'cover');
 f.advance(30001);assert.equal(f.assess().mode,'fight');
});

test('neutral spiders, unknown time and world bounds retain their existing constraints',()=>{
 const f=fixture();const e=f.enemy('spider',2);f.b.labPersistentCalmSpider=mob=>mob===e;
 assert.equal(f.assess().mode,'work');assert.equal(f.assess().engagement,null);
 f.b.entities={};f.b.time.timeOfDay=undefined;assert.equal(f.assess().mode,'cover');
 f.b.time.timeOfDay=18000;f.b.entity.position.x=65;assert.equal(f.assess().mode,'cover');
});
