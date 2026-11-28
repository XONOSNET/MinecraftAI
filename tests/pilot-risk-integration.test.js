'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {once}=require('node:events'),{Vec3}=require('vec3');
const risk=require('../pilot/risk_policy.cjs'),shelter=require('../controller/shelter_policy');
const defense=require('../controller/survival_defense'),burrow=require('../controller/emergency_burrow');
const {PilotSupervisor,riskRequest}=require('../pilot/index.cjs');

function encounter(){
 const items=[],slots=[],cells=new Map();let attacks=0,pauses=0;
 const b={username:'HomeAI01',health:2,food:0,time:{timeOfDay:18000},entities:{},players:{},
  registry:require('minecraft-data')('1.21.4'),game:{minY:-64,height:384},
  entity:{id:1,position:new Vec3(.5,64,.5),onGround:true,yaw:0,velocity:new Vec3(0,0,0)},
  inventory:{slots,items:()=>items},world:{raycast:()=>null},lookAt:async()=>{},deactivateItem(){},
  setControlState(){},attack(){attacks++;}};
 b.blockAt=q=>{q=q.floored();const name=cells.get(q.toString())||(q.y<64?'stone':'air');
  return {name,position:q,boundingBox:['air','water','lava'].includes(name)?'empty':'block',getProperties:()=>({})};};
 const enemy={id:2,name:'zombie',position:new Vec3(.5,64,-1.5),metadata:[],isValid:true};b.entities[2]=enemy;
 const t={phase:'gather',milestones:[],plot:{x:40,y:64,z:40},campPlots:[],wilderness:{memory:{encounter(){}}}};
 const state={run:'risk-integration',world:{bounds:[-64,64,-64,64],first_night:{hostiles:true}}};
 const motor={pause(){pauses++;},command(){},lockLook(){},committedJump:()=>false};
 const scan=()=>({pooled:Array(64).fill(0),hits:[],proximity:{canWalk:()=>true}});
 return {b,t,state,motor,scan,items,cells,enemy,get attacks(){return attacks;},get pauses(){return pauses;}};
}

test('only the explicit pilot hook lets a low-health empty-handed bot request a real native attack',async()=>{
 const f=encounter(),api=async(_p,d)=>({action:d.teacher});
 assert.equal(shelter.assess(f.b,f.state.world,f.t).mode,'cover');
 assert.equal(await defense.tick(f.t,f.b,f.motor,f.state,api,f.scan),false);
 risk.attach(f.b);assert.equal(shelter.assess(f.b,f.state.world,f.t).mode,'fight');
 assert.equal(await defense.tick(f.t,f.b,f.motor,f.state,api,f.scan),true);
 assert.equal(f.attacks,1);assert.equal(f.b.health,2);assert.equal(f.b.food,0);assert.deepEqual(f.items,[]);
 assert.equal(f.t.wilderness.defense.task.critical_hits,false);
});

test('a newly acquired valuable load cancels the risky action after the proposal and before the attack',async()=>{
 const f=encounter();risk.attach(f.b);
 await defense.tick(f.t,f.b,f.motor,f.state,async(_p,d)=>{f.items.push({name:'oak_log',count:16});return {action:d.teacher};},f.scan);
 assert.equal(f.attacks,0);assert.ok(f.pauses>0);assert.match(f.t.message,/Protecting/);
});

test('an old shelter latch does not veto the newly authorized disposable fight',async()=>{
 const f=encounter();risk.attach(f.b);f.t.wilderness.shelterWatch=true;
 assert.equal(await require('../controller/first_night').interrupt(f.t,f.b,f.motor,f.state,
  async(_p,d)=>({action:d.teacher}),f.scan),true);
 assert.equal(f.t.wilderness.shelterWatch,false);assert.equal(f.attacks,1);
});

test('an immediate disposable fight can preempt eating while the ordinary food priority remains unchanged',()=>{
 const f=encounter(),priority=require('../controller/first_night').priority;
 f.b.food=1;f.items.push({name:'beef',count:1});
 assert.equal(priority(f.b,f.t,f.state.world).kind,'eat raw');
 risk.attach(f.b);assert.equal(priority(f.b,f.t,f.state.world).kind,'defend');
 f.items.push({name:'oak_log',count:16});assert.equal(priority(f.b,f.t,f.state.world).kind,'eat raw');
});

test('disposable night exposure can leave a sound burrow while valuable stock still waits',async()=>{
 for(const valuable of [false,true]){
  const f=encounter();f.b.entities={};f.b.health=20;f.b.food=20;
  if(valuable)f.items.push({name:'oak_log',count:16});
  for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(let y=62;y<=65;y++)
   if(x||z||y<64)f.cells.set(new Vec3(x,y,z).toString(),'dirt');
  f.cells.set(new Vec3(0,66,0).toString(),'dirt');f.cells.set(new Vec3(-1,66,0).toString(),'dirt');
  const s=f.t.wilderness.burrow={stage:'hidden',feet:[0,66,0],cap:[0,66,0],lip:[-1,66,0],
   cap_name:'dirt',lip_name:'dirt',shellVerified:true,resume:'gather',progressAt:Date.now()};
  f.t.phase='night_burrow';risk.attach(f.b);
  assert.equal(burrow.sealed(f.b,s),true);assert.equal(burrow.walls(f.b,new Vec3(...s.feet),s),true);
  await burrow.tick(f.t,f.b,f.motor,f.state,async()=>({}),f.scan,{});
  assert.equal(s.stage,valuable?'hidden':'open');assert.equal(f.attacks,0);
 }
});

test('malformed pilot hooks retain the normal assessment',()=>{
 const f=encounter();
 for(const callback of [()=>{throw Error('stale');},()=>({mode:'fight',risk:{enabled:true}}),()=>({mode:'work',reason:'invalid',risk:{enabled:'true'}})]){
  f.b.labPersistentRisk=callback;assert.equal(shelter.assess(f.b,f.state.world,f.t).mode,'cover');
 }
});

function supervisor(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pilot-risk-control-'));
 const s=new PilotSupervisor({directory:path.join(dir,'state'),logs:path.join(dir,'logs'),
  bridge:{health:async()=>({ram_percent:70,stopped:false,server:{ready:true,desired_running:true,busy:false,bots_online:8}}),
   world:async()=>{throw Error('Risk settings must not invoke world controls');}}});
 t.after(async()=>{s.server?.closeAllConnections();await s.close();
  assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));fs.rmSync(dir,{recursive:true,force:true});});
 return {s,dir};
}

test('risk controls persist independently of an intentional pilot stop and reject malformed settings',async t=>{
 const {s,dir}=supervisor(t);assert.equal(s.control.enabled,false);
 assert.deepEqual(s.control.risk,{enabled:true,profile:'adaptive',valuableLogs:16});
 s.configureRisk({enabled:false,profile:'conservative',valuableLogs:8});
 assert.equal(s.control.enabled,false);
 const restored=new PilotSupervisor({directory:path.join(dir,'state'),logs:path.join(dir,'logs'),bridge:s.bridge});
 assert.deepEqual(restored.control.risk,s.control.risk);assert.equal(restored.control.enabled,false);await restored.close();
 for(const value of [null,[],{enabled:'false'},{enabled:1},{profile:'aggressive'},{valuableLogs:0},{valuableLogs:65},{valuableLogs:4.5},{command:'op'}])
  assert.throws(()=>riskRequest(value));
});

test('risk endpoint enforces loopback origin and bounded JSON without starting the bot',async t=>{
 const {s}=supervisor(t);s.listen(0);await once(s.server,'listening');const port=s.server.address().port;
 const request=(body,headers={})=>new Promise((resolve,reject)=>{
  const req=http.request({host:'127.0.0.1',port,path:'/risk',method:'POST',headers:{Host:'127.0.0.1:0','Content-Type':'application/json',...headers}},res=>{
   let text='';res.on('data',d=>{text+=d;});res.on('end',()=>resolve({status:res.statusCode,text}));});req.on('error',reject);req.end(body);
 });
 assert.equal((await request(JSON.stringify({enabled:true,profile:'adaptive',valuableLogs:12}))).status,200);
 assert.equal(s.control.risk.valuableLogs,12);assert.equal(s.control.enabled,false);
 assert.equal((await request('{}',{Origin:'https://elsewhere.invalid'})).status,403);
 assert.equal((await request('{')).status,409);assert.equal((await request(' '.repeat(2050))).status,409);
 assert.equal(s.control.risk.valuableLogs,12);assert.equal(s.bot,null);
});
