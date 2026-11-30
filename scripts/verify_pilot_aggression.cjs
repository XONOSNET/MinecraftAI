'use strict';

// Supplied structures, stock, monsters and time are explicit fixture conditions.
// The profile changes willingness; normal planners and native actuators execute.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const mf=require('mineflayer'),{Vec3}=require('vec3');
const {PilotLife,freshTeacher,actualItems}=require('../pilot/life.cjs'),{open}=require('../pilot/state.cjs');
const inventory=require('../controller/inventory_sync'),shelter=require('../controller/shelter_policy');
const defense=require('../controller/survival_defense'),burrow=require('../controller/emergency_burrow'),risk=require('../pilot/risk_policy.cjs');
const output=path.resolve(process.argv[2]),channel=path.resolve(process.argv[3]);
if(!output.startsWith(path.resolve('logs')+path.sep)||!channel.startsWith(output+path.sep))throw Error('Private fixture paths required');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),settings={enabled:true,profile:'adaptive',valuableLogs:16};
const report={complete:false,setup_is_autonomous_achievement:false,policy:'Unchanged scripted teacher proposals; no checkpoint reads or updates',started_at:Date.now(),scenarios:[]};
let bot,motor,life,currentRow=null,lastHealth=null;
const record=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
const items=()=>actualItems(bot);
const pose=()=>({position:bot.entity.position.toArray(),yaw:bot.entity.yaw,pitch:bot.entity.pitch,grounded:bot.entity.onGround,health:bot.health,food:bot.food,
 inventory:items(),held:bot.heldItem?.name||null});
const hp=e=>{const k=bot.registry.entitiesByName[e.name]?.metadataKeys?.indexOf('health');return k>=0?e.metadata?.[k]:undefined;};
const enemy=name=>Object.values(bot.entities).find(e=>e.name===name&&e.isValid!==false&&hp(e)!==0&&e.position.distanceTo(bot.entity.position)<24);
async function until(check,ms,label){const end=Date.now()+ms;while(Date.now()<end){if(report.client_error)throw Error(report.client_error);const v=await check();if(v)return v;await sleep(100);}throw Error('Timed out: '+label);}
async function host(action,extra={}){
 const id=crypto.randomUUID().replaceAll('-',''),tmp=path.join(channel,id+'.tmp');
 fs.writeFileSync(tmp,JSON.stringify({id,action,...extra}));fs.renameSync(tmp,path.join(channel,id+'.request.json'));
 return until(()=>{try{const s=JSON.parse(fs.readFileSync(path.join(channel,id+'.response.json'),'utf8'));if(s.id!==id)return false;if(!s.ok)throw Error(s.error);return s;}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return false;throw e;}},25000,'private '+action);
}
const state={run:'pilot-aggression-native',world:{mission:'first_night',bounds:[-24,24,-24,24],first_night:{hostiles:true},min_y:60}};
const scan=require('../controller/perception').scan,tasks=require('../controller/tasks');
const api=async(route,payload)=>{
 if(route==='/step'){
  currentRow.proposals.push({at:Date.now(),skill:payload.world_skill,teacher:payload.teacher,selected:payload.teacher,
   position:payload.position,health:payload.health,metrics:payload.metrics});
  return {action:payload.teacher};
 }
 if(route==='/world/report')return {};
 throw Error('Aggression fixture refuses unverified native operation '+route);
};
function view(t,w=state.world){
 const r=shelter.assess(bot,w,t),e=r.engagement;
 return {mode:r.mode,reason:r.reason,night:r.night,risk:risk.report(bot),engagement:e?{ready:!!e.ready,style:e.style,
  weapon:e.weapon,unarmed:!!e.unarmed,pilotRisk:!!e.pilotRisk,enemy_id:e.enemy?.id}:null};
}
async function setup(name){
 motor.pause();life=null;const supplied=await host('setup',{scenario:name});await sleep(450);await inventory.sync(bot);
 const y=name==='burrow'?78:80;
 await until(()=>bot.entity.onGround&&Math.abs(bot.entity.position.y-y)<.1&&Math.hypot(bot.entity.position.x-.5,bot.entity.position.z-.5)<.2,
  5000,'assigned native '+name+' pose');
 await until(()=>bot.time.timeOfDay===18000,3000,'confirmed frozen native night clock');
 assert.equal(bot.health,20);return supplied;
}
async function stage(name,fn){
 const row={name,started_at:Date.now(),proposals:[],attack_requests:[],events:[],trace:[],deaths:0};
 report.scenarios.push(row);currentRow=row;
 try{await fn(row);row.passed=true;}catch(e){row.passed=false;row.error=e.stack||e.message;}
 finally{
  motor?.pause();row.finished_at=Date.now();row.final=bot?.entity?pose():null;
  row.damage_after_observation=row.events.filter(e=>e.kind==='native_player_health'&&e.at>=(row.observation_at||Infinity)&&
   Number.isFinite(e.before)&&Number.isFinite(e.after)).reduce((n,e)=>n+Math.max(0,e.before-e.after),0);
  record();currentRow=null;
 }
}
(async()=>{
 try{
  assert.equal(risk.settings({...settings,profile:'aggressive'}).profile,'aggressive','The explicit profile must be implemented before native launch');
  report.sources=Object.fromEntries(['pilot/risk_policy.cjs','pilot/life.cjs','controller/shelter_policy.js','controller/first_night.js',
   'controller/emergency_burrow.js','controller/survival_defense.js','controller/combat.js',
   'scripts/verify_pilot_aggression.py','scripts/verify_pilot_aggression.cjs'].map(file=>
   [file,crypto.createHash('sha256').update(fs.readFileSync(path.resolve(file))).digest('hex')]));
  report.controller_revision=require('../controller/controller_revision');
  bot=mf.createBot({host:'127.0.0.1',port:25571,username:'PilotTest01',auth:'offline',version:'1.21.4',respawn:true});
  inventory.attach(bot);require('../controller/resource_space').attach(bot);require('../pilot/neutral_spiders.cjs').attach(bot);
  risk.attach(bot,{settings:()=>settings});
  motor=require('../controller/locomotion').createMotor(bot,{...require('../config/permissions.json'),attack:true,break_blocks:true,place_blocks:true,inventory:true});
  bot.on('physicsTick',()=>motor.tick());bot.on('error',e=>{report.client_error=e.message;});
  bot.on('entityHurt',e=>{if(currentRow&&['zombie','skeleton'].includes(e.name))currentRow.events.push({at:Date.now(),kind:'native_entity_hurt',id:e.id,health:hp(e)});});
  bot.on('health',()=>{if(currentRow&&lastHealth!==bot.health)currentRow.events.push({at:Date.now(),kind:'native_player_health',before:lastHealth,after:bot.health});lastHealth=bot.health;});
  bot.on('death',()=>{currentRow&&(currentRow.deaths++,currentRow.events.push({at:Date.now(),kind:'native_death'}));motor?.pause();});
  await until(()=>bot.entity&&bot.game,15000,'native admission');await sleep(700);
  // Observe the actual outgoing protocol request after plugin injection. An
  // early bot.attack wrapper can be overwritten when Mineflayer installs it.
  const write=bot._client.write.bind(bot._client);
  bot._client.write=function(packet,data){
   if(currentRow&&(packet==='attack'||packet==='use_entity'&&data.mouse===1)){
    const id=packet==='attack'?data.entityId:data.target,e=bot.entities[id];
    currentRow.attack_requests.push({at:Date.now(),packet,target_id:id,mob_health:e?hp(e):null,
     distance:e?bot.entity.position.distanceTo(e.position):null,pose:pose()});
   }
   return write(packet,data);
  };
  await stage('aggressive leaves checked cover at night despite a distant observed skeleton and resumes lesson movement',async row=>{
   settings.profile='adaptive';row.setup=await setup('burrow');row.initial=pose();row.observation_at=Date.now();
   const mob=await until(()=>enemy('skeleton'),5000,'native distant skeleton');
   row.skeleton={id:mob.id,position:mob.position.toArray(),distance_from_exit:mob.position.distanceTo(new Vec3(.5,80,.5)),frozen_setup:true};
   assert.ok(row.skeleton.distance_from_exit>=13.5&&row.skeleton.distance_from_exit<=14.5);
   assert.equal(items().find(i=>i.name==='wooden_sword')?.count,1);
   const store=open(path.join(output,'burrow-state.json'),{worldKey:row.setup.world_uuid+'/'+bot._client.uuid,identity:bot.username});
   store.markSession('fixture-night-departure');store.update({ownership:{plot:{x:-12,y:80,z:-8}},
    construction:{phase:'night_burrow',established:false,workPhase:'gather',burrow:{feet:[0,80,0],cap:[0,80,0],lip:[0,80,1],
     stage:'hidden',resume:'gather',cap_name:'dirt',lip_name:'dirt',reason:'Supplied sealed nighttime start'}},
    goal:{kind:'survival',status:'working'}},'fixture_night_departure_claim');
   life=new PilotLife(bot,motor,store,{bounds:state.world.bounds,api,scan,tasks});
   assert.equal(life.teacher.wilderness.burrow?.stage,'hidden');
   await life.tick();row.adaptive={pose:pose(),risk:risk.report(bot),burrow:burrow.report(life.teacher),message:life.message};
   assert.equal(life.teacher.wilderness.burrow?.stage,'hidden');assert.equal(bot.blockAt(new Vec3(0,80,0)).name,'dirt');
   assert.equal(bot.entity.position.y,78);assert.ok(life.teacher.wilderness.burrow.waitReason);
   settings.profile='aggressive';const started=Date.now();
   await until(async()=>{
    await life.tick();row.trace.push({at:Date.now(),pose:pose(),phase:life.teacher.phase,message:life.message,risk:risk.report(bot),burrow:burrow.report(life.teacher)});record();
    if(row.deaths)throw Error('Actor died before required nighttime departure');
    return !life.teacher.wilderness.burrow&&bot.entity.onGround&&bot.entity.position.y>=79.9;
   },45000,'native aggressive nighttime burrow exit');
   row.exit_ms=Date.now()-started;row.exit=pose();assert.equal(life.teacher.phase,'gather');
   const start=bot.entity.position.clone(),tree=new Vec3(-5.5,80,.5),distance=start.distanceTo(tree),walkAt=Date.now();
   await until(async()=>{
    await life.tick();row.trace.push({at:Date.now(),pose:pose(),phase:life.teacher.phase,message:life.message,risk:risk.report(bot)});record();
    if(row.deaths)throw Error('Actor died before required lesson-directed movement');
    return !life.teacher.wilderness.burrow&&start.distanceTo(bot.entity.position)>1&&bot.entity.position.distanceTo(tree)<distance-.7;
   },45000,'actual continuing-life movement toward the visible gathering lesson');
   row.lesson_movement={elapsed_ms:Date.now()-walkAt,distance:start.distanceTo(bot.entity.position),distance_to_tree:bot.entity.position.distanceTo(tree),pose:pose(),risk:view(life.teacher,life.frame.world)};
   assert.equal(row.lesson_movement.risk.mode,'work');assert.equal(bot.health,20);assert.equal(row.deaths,0);
   row.native=(await host('inspect')).native;
  });
  if(!report.client_error)await stage('aggressive accepts a five-metre unarmed approach and lands a native hit',async row=>{
   settings.profile='adaptive';row.setup=await setup('zombie');row.initial=pose();row.observation_at=Date.now();assert.deepEqual(items(),[]);
   const mob=await until(()=>enemy('zombie'),5000,'native five-metre zombie');
   const distance=mob.position.distanceTo(bot.entity.position);assert.ok(distance>4.5&&distance<=5.5);
   const t=freshTeacher(bot,state,{construction:{phase:'gather'},ownership:{plot:{x:20,y:80,z:20}}});
   row.adaptive=view(t);assert.equal(row.adaptive.mode,'cover');settings.profile='aggressive';
   row.aggressive=view(t);assert.equal(row.aggressive.mode,'fight');assert.equal(row.aggressive.engagement.unarmed,true);
   const before=hp(mob);assert.equal(typeof before,'number');assert.equal((mob.metadata?.[0]||0)&1,0);
   row.mob_health_before=before;row.release=await host('release-zombie');
   await until(async()=>{
    if(row.deaths)throw Error('Actor died before required confirmed native hit');
    await defense.tick(t,bot,motor,state,api,scan);row.trace.push({at:Date.now(),pose:pose(),risk:view(t),mob_health:hp(mob),distance:mob.position.distanceTo(bot.entity.position)});record();
    return row.attack_requests.some(x=>x.target_id===mob.id)&&typeof hp(mob)==='number'&&hp(mob)<before;
   },20000,'real unarmed approach, teacher proposal, attack request and native health decrease');
   row.mob_health_after=hp(mob);row.confirmed_attack=true;assert.equal((mob.metadata?.[0]||0)&1,0);
   assert.ok(row.proposals.some(x=>x.skill==='combat'&&x.selected===6));assert.equal(row.deaths,0);
   row.native=(await host('inspect')).native;
  });
  report.complete=report.scenarios.length===2&&report.scenarios.every(x=>x.passed);
  if(!report.complete){report.error='One or more independent native aggression checks failed';process.exitCode=1;}
 }catch(e){report.error=e.stack||e.message;process.exitCode=1;}
 finally{motor?.pause();bot?.quit('Private aggression verification complete');await sleep(600);report.finished_at=Date.now();record();console.log(JSON.stringify({complete:report.complete,error:report.error,cases:report.scenarios.map(x=>({name:x.name,passed:x.passed,error:x.error}))}));setTimeout(()=>process.exit(process.exitCode||0),300);}
})().catch(e=>{console.error(e);process.exitCode=1;});
const deadline=setTimeout(()=>{report.error='Private aggression actor deadline';record();motor?.pause();bot?.quit();process.exit(1);},180000);deadline.unref();
