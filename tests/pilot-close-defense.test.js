'use strict';

// Request-level regressions. Confirmed Minecraft damage and survival are tested
// separately; calling attack() here is not counted as a landed native hit.
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events'),{Vec3}=require('vec3');
const contact=require('../pilot/close_defense.cjs'),risk=require('../pilot/risk_policy.cjs');
const combat=require('../controller/combat'),shelter=require('../controller/shelter_policy'),defense=require('../controller/survival_defense');

function fixture(){
 let config={enabled:true,profile:'aggressive',valuableLogs:16},attacks=0,pauses=0;
 const items=[],cells=new Map(),slots=[];
 const b=Object.assign(new EventEmitter(),{username:'HomeAI01',health:2,food:0,time:{timeOfDay:18000},entities:{},players:{},heldItem:null,
  entity:{id:1,position:new Vec3(.5,64,.5),velocity:new Vec3(0,0,0),onGround:true,yaw:Math.PI},
  registry:{itemsByName:{},entitiesByName:{zombie:{metadataKeys:['health']},creeper:{metadataKeys:['swell_dir','is_ignited','is_powered']}}},
  game:{minY:-64,height:384},inventory:{items:()=>items,slots},world:{raycast:()=>null},
  deactivateItem(){},setControlState(){},lookAt:async()=>{},attack(){attacks++;}});
 b.blockAt=q=>{q=q.floored();const v=cells.get(q.toString())||{name:q.y<64?'stone':'air',props:{}};
  return {name:v.name,position:q,boundingBox:['air','water','lava','fire'].includes(v.name)?'empty':'block',getProperties:()=>v.props};};
 const enemy={id:2,name:'zombie',position:new Vec3(.5,64,-1.5),isValid:true,metadata:[20]};b.entities[2]=enemy;
 const t={phase:'gather',milestones:[],plot:{x:40,y:64,z:40},campPlots:[],wilderness:{memory:{encounter(){}}}};
 const frame={run:'contact-regression',world:{bounds:[-64,64,-64,64],first_night:{hostiles:true}}};
 const motor={pause(){pauses++;},command(){assert.fail('stationary contact defense must not request movement');}};
 // The wall blocks the old withdrawal gate without intersecting this body.
 for(const y of [64,65])cells.set(new Vec3(0,y,1).toString(),{name:'stone',props:{}});
 risk.attach(b,{settings:()=>config});
 const options=now=>({settings:()=>config,now});
 return {b,t,frame,motor,enemy,items,cells,options,get attacks(){return attacks;},get pauses(){return pauses;},
  setSettings(value){config=value;},set(q,name,props={}){cells.set(q.toString(),{name,props});}};
}

test('a cramped low-health resident can request a native hit even though ordinary pursuit refuses its retreat route',async()=>{
 const f=fixture();assert.equal(shelter.assess(f.b,f.frame.world,f.t).mode,'cover');
 const scan=()=>({pooled:Array(64).fill(0),hits:[],proximity:{canWalk:()=>false}});
 assert.equal(await defense.tick(f.t,f.b,f.motor,f.frame,async(_p,d)=>({action:d.teacher}),scan),false);
 assert.equal(f.attacks,0,'the old route gate reproduces the refused contact opportunity');
 assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(10000)),f.enemy);
 assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),true);
 assert.equal(f.attacks,1);assert.equal(f.b.health,2);assert.equal(f.b.food,0);
 assert.equal(contact.report(f.t).attack_requests,1);assert.equal(contact.report(f.t).cadence_ms,500);
});

test('empty-hand contact attacks repeat at 500 ms with the same cooldown mask and native execution guard',async()=>{
 const f=fixture();
 for(const at of [10000,10499,10500,10999,11000])assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(at)),true);
 assert.equal(f.attacks,3);assert.equal(contact.report(f.t).attack_requests,3);
 assert.equal(contact.report(f.t).last_request_at,11000);
 assert.equal(combat.attackDelay({}),650);assert.equal(combat.attackDelay({pilot_close_defense:true}),500);
 assert.equal(combat.attackDelay({weapon:'wooden_axe',pilot_close_defense:true}),1250);
 assert.equal(combat.attackDelay({weapon:'iron_sword',pilot_close_defense:true}),625);
 assert.equal(combat.attackDelay({weapon:'dirt',pilot_close_defense:true}),650,'held items do not pretend to have empty-hand attack speed');
});

test('a short dry knockback can still use an ordinary hit without jumping, walking or inventing support',async()=>{
 const f=fixture();f.b.entity.onGround=false;f.b.entity.position.y=64.45;f.b.entity.velocity.y=.15;
 assert.equal(contact.dryBody(f.b),true);assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),true);
 assert.equal(f.attacks,1);assert.equal(f.b.labCriticalAttack,undefined);
 f.b.entity.position.y=68;assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(11000)),null,'a long unsupported fall cannot gain this contact exception');
});

test('a valuable pickup or setting change during native re-aim cancels the attack before sending it',async()=>{
 for(const change of [f=>f.items.push({name:'oak_log',count:16}),f=>f.setSettings({enabled:true,profile:'conservative'})]){
  const f=fixture();f.b.lookAt=async()=>change(f);
  assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),true);
  assert.equal(f.attacks,0);assert.equal(contact.report(f.t).attack_requests,0);
 }
});

test('native sight, reach and current entity ownership are rechecked after the aiming await',async()=>{
 for(const change of [f=>{f.enemy.position.z=-5;},f=>{f.b.world.raycast=()=>({intersect:new Vec3(.5,65,.25)});},
  f=>{f.b.entities[2]={...f.enemy};},f=>{f.enemy.metadata[0]=0;}]){
  const f=fixture();f.b.lookAt=async()=>change(f);
  await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000));assert.equal(f.attacks,0);
 }
});

test('fluid, hazardous body cells, unloaded support and unknown body terrain cannot gain stationary attack permission',async()=>{
 for(const name of ['water','lava','fire','bubble_column','powder_snow','cobweb']){
  const f=fixture();f.set(new Vec3(0,64,0),name);assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(10000)),null,name);
  assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),false);assert.equal(f.attacks,0);
 }
 const unknown=fixture(),blockAt=unknown.b.blockAt;unknown.b.blockAt=q=>q.y<64?null:blockAt(q);
 assert.equal(contact.dryBody(unknown.b),false);assert.equal(contact.candidate(unknown.t,unknown.b,unknown.frame,unknown.options(10000)),null);
 const body=fixture(),read=body.b.blockAt;body.b.blockAt=q=>q.y===65?null:read(q);assert.equal(contact.dryBody(body.b),false);
});

test('native entity death excludes a still-cached entity immediately and does not poison a fresh reused ID',async()=>{
 const f=fixture();assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(10000)),f.enemy);
 f.b.emit('entityDead',f.enemy);assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(10000)),null);
 f.b.entities[2]={...f.enemy,position:f.enemy.position.clone(),metadata:[20]};
 assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),true);assert.equal(f.attacks,1);
 assert.equal(f.b.listenerCount('entityDead'),1,'repeated scoped calls cannot accumulate native listeners');
});

test('creeper withdrawal, protected inventory and unopted clients keep their existing control path',async()=>{
 const f=fixture();f.b.entities[3]={id:3,name:'creeper',position:new Vec3(.5,64,-2),metadata:[1,false,false],isValid:true};
 assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(10000)),null);assert.equal(f.attacks,0);
 delete f.b.entities[3];f.items.push({name:'diamond',count:1});assert.equal(contact.candidate(f.t,f.b,f.frame,f.options(10000)),null);
 f.items.length=0;assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame),false,'missing fresh settings is disabled');
 delete f.b.labPersistentRisk;assert.equal(await contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),false);
});

test('a generation cancellation from the native helper propagates without being hidden as a failed swing',async()=>{
 const f=fixture();f.b.lookAt=async()=>{throw Object.assign(Error('new life'),{code:'PILOT_LIFE_CHANGED'});};
 await assert.rejects(contact.tick(f.t,f.b,f.motor,f.frame,f.options(10000)),{code:'PILOT_LIFE_CHANGED'});
 assert.equal(f.attacks,0);
});
