'use strict';

const test=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const {PilotLife,freshTeacher,trackedBurrow}=require('../pilot/life.cjs');
const burrow=require('../controller/emergency_burrow');
const inventory=require('../controller/inventory_sync'),access=require('../controller/resource_access');

function legacyFixture(){
 const cells=new Map(),feet=new Vec3(19,64,-59),pocket=feet.offset(1,-2,0);
 const set=(p,name)=>cells.set(p.toString(),name);
 for(const y of [62,63])set(feet.offset(0,y-64,0),'air');
 set(feet,'grass_block');set(feet.offset(0,0,1),'grass_block');
 set(pocket,'air');set(pocket.offset(0,1,0),'grass_block');set(pocket.offset(0,-1,0),'grass_block');
 const b={username:'HomeAI01',health:8.333332061767578,food:17,players:{},entities:{},
  entity:{position:new Vec3(19.50954016649391,62,-58.53015643854106),onGround:true,velocity:new Vec3(0,-.0784000015258789,0)},
  inventory:{items:()=>[{name:'bone',count:1},{name:'arrow',count:1},{name:'dirt',count:1}]}};
 b.blockAt=p=>{p=p.floored();const name=cells.get(p.toString())??(p.y<64?'dirt':'air');
  return {position:p,name,boundingBox:name==='air'?'empty':'block',getProperties:()=>({})};};
 const s={feet:feet.toArray(),cap:feet.toArray(),lip:feet.offset(0,0,1).toArray(),stage:'hidden',resume:'gather',
  cap_name:'dirt',lip_name:'dirt',reason:'Taking cover from pillager'};
 const saved={construction:{phase:'gather',burrow:s}},frame={run:'pilot-resume-unit',world:{bounds:[-256,256,-256,256]}};
 return {b,s,saved,frame,feet,pocket,set};
}

test('legacy HomeAI01 refuge revalidates a physically closed side pocket without spending its last dirt',()=>{
 const f=legacyFixture();
 assert.equal(burrow.shellProblem(f.b,f.feet,f.s).position.join(','),'20,62,-59');
 const t=freshTeacher(f.b,f.frame,f.saved),s=t.wilderness.burrow;
 assert.equal(t.phase,'night_burrow');assert.equal(s.stage,'hidden');
 assert.equal(s.shellVerified,true);assert.deepEqual(s.repairNotch,[20,62,-59]);
 assert.equal(burrow.walls(f.b,f.feet,s),true);assert.equal(burrow.sealed(f.b,s),true);
 assert.equal(f.b.inventory.items().find(i=>i.name==='dirt').count,1);
 assert.deepEqual(t.milestones,[]);assert.equal(s.resume,'gather');
});

test('legacy refuge verification refuses an exposed pocket, unknown shell, wet floor and unconfirmed cover',()=>{
 for(const fault of ['exterior','unloaded','water','cap','lip','airborne','air_cap_claim','second_gap']){
  const f=legacyFixture(),blockAt=f.b.blockAt;
  if(fault==='exterior')f.set(f.pocket.offset(1,0,0),'air');
  if(fault==='unloaded')f.b.blockAt=p=>p.equals(f.pocket.offset(1,0,0))?null:blockAt(p);
  if(fault==='water')f.set(f.feet.offset(0,-3,0),'water');
  if(fault==='cap')f.set(f.feet,'air');
  if(fault==='lip')f.set(f.feet.offset(0,0,1),'air');
  if(fault==='airborne')f.b.entity.onGround=false;
  if(fault==='air_cap_claim'){f.set(f.feet,'air');f.s.cap_name='air';}
  if(fault==='second_gap')f.set(f.feet.offset(-1,-2,0),'air');
  const s=freshTeacher(f.b,f.frame,f.saved).wilderness.burrow;
  assert.equal(s.shellVerified,undefined,fault);assert.equal(s.repairNotch,undefined,fault);
 }
});

test('reconnected legacy refuge exits with its real covers and carried dirt while preserving its closed pocket',async ctx=>{
 const f=legacyFixture(),t=freshTeacher(f.b,f.frame,f.saved);
 const restored=trackedBurrow(t.wilderness.burrow);
 const resumed=freshTeacher(f.b,f.frame,{construction:{burrow:restored}});
 let dirt=1,steps=0;
 f.b.time={timeOfDay:6000};f.b.inventory.items=()=>dirt?[{name:'dirt',count:dirt}]:[];
 f.b.clearControlStates=()=>{};
 f.b.dig=async block=>{assert.ok(burrow.EARTH.has(block.name));f.set(block.position,'air');dirt++;};
 ctx.mock.method(inventory,'sync',async()=>{});
 ctx.mock.method(access,'jumpPlace',async(_b,q)=>{
  assert.ok(dirt>0);assert.equal(f.b.blockAt(q).name,'air');
  f.set(q,'dirt');dirt--;steps++;f.b.entity.position.y++;return true;
 });
 const motor={pause(){},lockLook(){}};
 for(let i=0;i<8&&resumed.wilderness.burrow;i++)await burrow.tick(resumed,f.b,motor,f.frame);
 assert.equal(resumed.wilderness.burrow,null);assert.equal(resumed.phase,'gather');
 assert.equal(f.b.entity.position.y,64);assert.equal(steps,2);assert.equal(dirt,1);
 assert.equal(f.b.blockAt(f.pocket).name,'air');assert.deepEqual(resumed.milestones,[]);
});

test('burrow persistence retains verified shell provenance and every reserved closed pocket',()=>{
 const s={feet:[19,64,-59],cap:[19,64,-59],lip:[19,64,-58],stage:'hidden',resume:'gather',shellVerified:true,
  repairNotch:[20,62,-59],exitNotch:[18,62,-59],coverNotches:{lip:[19,62,-60],roof:[19,62,-58]},
  furnacePocket:{floor:[20,62,-59],stationOnly:true,station:'furnace'}};
 const saved=trackedBurrow(s);
 for(const key of ['shellVerified','repairNotch','exitNotch','coverNotches','furnacePocket'])assert.deepEqual(saved[key],s[key]);
 saved.coverNotches.lip[0]=500;assert.equal(s.coverNotches.lip[0],19);
});

function retryFixture(ctx){
 const f=legacyFixture();let now=Date.now(),writes=0,checks=0,airChecks=0,submerged=false;
 const data={worldKey:'burrow-test-world/HomeAI01',identity:'HomeAI01',home:{},
  construction:{...f.saved.construction},ownership:{plot:{x:-30,y:72,z:-62}},goal:{kind:'survival'},recovery:{},metrics:{repeatedStalls:0}};
 const store={snapshot:()=>structuredClone(data),transact(fn){writes++;fn(data);}};
 f.b.time={timeOfDay:6000};
 const actor=new PilotLife(f.b,{pause(){},lockLook(){}},store,{bounds:f.frame.world.bounds,clock:()=>now});
 ctx.mock.method(require('../controller/air_escape'),'tick',()=>{airChecks++;return submerged;});
 const shelter=require('../controller/shelter_policy');
 ctx.mock.method(shelter,'assess',()=>({mode:'cover'}));
 ctx.mock.method(shelter,'threats',()=>Object.values(f.b.entities));
 ctx.mock.method(require('../controller/first_night'),'interrupt',async()=>{
  checks++;throw Error('Emergency refuge walls or floor are no longer dry and supported');
 });
 return {...f,actor,data,get writes(){return writes;},get checks(){return checks;},get airChecks(){return airChecks;},
  advance(ms){now+=ms;},setSubmerged(){submerged=true;}};
}

test('an unchanged burrow failure defers and writes once per two seconds while air escape keeps priority',async ctx=>{
 const f=retryFixture(ctx);await f.actor.tick();
 const written=f.writes;assert.equal(f.checks,1);assert.equal(f.data.metrics.repeatedStalls,1);
 for(let i=0;i<9;i++){f.advance(200);await f.actor.tick();}
 assert.equal(f.checks,1);assert.equal(f.writes,written);assert.equal(f.data.metrics.repeatedStalls,1);
 assert.equal(f.airChecks,10);
 f.advance(200);await f.actor.tick();
 assert.equal(f.checks,2);assert.equal(f.data.metrics.repeatedStalls,2);
 f.setSubmerged();f.advance(200);await f.actor.tick();
 assert.equal(f.checks,2);assert.equal(f.airChecks,12);
});

test('health, inventory, threat and block changes retry a failed refuge immediately',async ctx=>{
 for(const change of ['health','inventory','threat','block'])await ctx.test(change,async child=>{
  const f=retryFixture(child);await f.actor.tick();f.advance(200);
  if(change==='health')f.b.health--;
  if(change==='inventory')f.b.inventory.items=()=>[{name:'dirt',count:2}];
  if(change==='threat')f.b.entities.z={id:2,name:'zombie',position:f.b.entity.position.offset(1,0,0)};
  if(change==='block')f.set(f.pocket,'dirt');
  await f.actor.tick();
  assert.equal(f.checks,2);assert.equal(f.data.metrics.repeatedStalls,2);
 });
});

test('a legacy shell refused while chunks load is revalidated on the first loaded pilot tick',async ctx=>{
 const f=retryFixture(ctx),s=f.actor.teacher.wilderness.burrow;
 delete s.shellVerified;delete s.repairNotch;
 const blockAt=f.b.blockAt;
 f.b.blockAt=p=>p.equals(f.pocket.offset(1,0,0))?null:blockAt(p);
 await f.actor.tick();assert.equal(s.shellVerified,undefined);
 f.b.blockAt=blockAt;f.advance(200);await f.actor.tick();
 assert.equal(f.checks,2);assert.equal(s.shellVerified,true);assert.deepEqual(s.repairNotch,[20,62,-59]);
});
