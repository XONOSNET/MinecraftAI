'use strict';

// Fixed private setup measures decisions and native damage, not survival skill.
// No production assignment, policy weights, supplies or world is modified.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const mf=require('mineflayer'),{Vec3}=require('vec3');
const inventory=require('../controller/inventory_sync'),shelter=require('../controller/shelter_policy');
const defense=require('../controller/survival_defense'),burrow=require('../controller/emergency_burrow');
const {freshTeacher}=require('../pilot/life.cjs');
const risk=require('../pilot/risk_policy.cjs');
const output=path.resolve(process.argv[2]),channel=path.resolve(process.argv[3]);
if(!output.startsWith(path.resolve('logs')+path.sep)||!channel.startsWith(output+path.sep))throw Error('Private fixture paths required');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const settings={enabled:true,profile:'adaptive',valuableLogs:16};
const report={complete:false,setup_is_autonomous_achievement:false,settings,started_at:Date.now(),scenarios:[]};
let bot,motor,currentRow=null,lastHealth=null;
const record=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
const items=()=>bot.inventory.items().map(i=>({name:i.name,count:i.count,slot:i.slot}));
const pose=()=>({position:bot.entity.position.toArray(),grounded:bot.entity.onGround,in_water:!!bot.entity.isInWater,
 health:bot.health,food:bot.food,held:bot.heldItem?.name||null,inventory:items()});
const hp=e=>{const k=bot.registry.entitiesByName[e.name]?.metadataKeys?.indexOf('health');return k>=0?e.metadata?.[k]:undefined;};
const zombies=()=>Object.values(bot.entities).filter(e=>e.isValid!==false&&e.name==='zombie'&&hp(e)!==0&&e.position.distanceTo(bot.entity.position)<16);
async function until(check,ms,label){const end=Date.now()+ms;while(Date.now()<end){if(report.client_error)throw Error(report.client_error);const v=await check();if(v)return v;await sleep(100);}throw Error('Timed out: '+label);}
async function host(action,extra={}){
 const id=crypto.randomUUID().replaceAll('-',''),tmp=path.join(channel,id+'.tmp');
 fs.writeFileSync(tmp,JSON.stringify({id,action,...extra}));fs.renameSync(tmp,path.join(channel,id+'.request.json'));
 return until(()=>{try{const s=JSON.parse(fs.readFileSync(path.join(channel,id+'.response.json'),'utf8'));if(s.id!==id)return false;if(!s.ok)throw Error(s.error);return s;}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return false;throw e;}},25000,'private '+action);
}
const state={run:'pilot-risk-native',world:{mission:'first_night',bounds:[-16,16,-16,16],first_night:{hostiles:true},min_y:60}};
const scan=require('../controller/perception').scan,tasks=require('../controller/tasks');
const api=async(route,payload)=>{
 if(route==='/step'){
  currentRow.proposals.push({at:Date.now(),skill:payload.world_skill,teacher:payload.teacher,selected:payload.teacher,
   position:payload.position,health:payload.health,metrics:payload.metrics});
  return {action:payload.teacher};
 }
 if(route==='/world/report')return {};
 throw Error('Risk fixture refuses unverified native operation '+route);
};
function view(t){
 const r=shelter.assess(bot,state.world,t),e=r.engagement;
 return {mode:r.mode,reason:r.reason,night:r.night,enemies:r.enemies,pressure:r.pressure,capacity:r.capacity,
  pilot_risk:typeof bot.labPersistentRisk==='function'?risk.report(bot):null,
  engagement:e?{ready:!!e.ready,style:e.style,weapon:e.weapon,unarmed:!!e.unarmed,pilotRisk:!!e.pilotRisk,
   expendable:!!e.expendable,enemy_id:e.enemy?.id}:null};
}
async function setup(name){
 motor.pause();const setup=await host('setup',{scenario:name});await sleep(200);await inventory.sync(bot);
 await until(()=>bot.entity&&bot.health>0&&bot.time.timeOfDay===18000,5000,'living native '+name);
 await until(()=>Math.hypot(bot.entity.position.x-.5,bot.entity.position.z-.5)<1.5&&Math.abs(bot.entity.position.y-80)<.6,
  3000,'assigned native start '+name);
 const enemy=await until(()=>zombies()[0],5000,'visible native zombie '+name);
 if(name==='water')await until(()=>bot.entity.isInWater,3000,'real shallow-water footing');
 else await until(()=>bot.entity.onGround,3000,'grounded '+name);
 const t=freshTeacher(bot,state,{construction:{phase:'gather'},ownership:{plot:{x:22,y:80,z:22}}});
 return {setup,t,enemy};
}
async function stage(name,fn){
 const row={name,started_at:Date.now(),proposals:[],attack_requests:[],events:[],deaths:0};
 report.scenarios.push(row);currentRow=row;
 try{await fn(row);row.passed=true;}catch(e){row.passed=false;row.error=e.stack||e.message;}
 finally{
  motor?.pause();row.finished_at=Date.now();row.final=bot?.entity?pose():null;
  row.damage_after_first_observation=row.events.filter(e=>e.kind==='native_player_health'&&e.at>=(row.first_observation_at||Infinity)&&
   Number.isFinite(e.before)&&Number.isFinite(e.after)).reduce((total,e)=>total+Math.max(0,e.before-e.after),0);
  record();currentRow=null;
 }
}
(async()=>{
 try{
  report.sources=Object.fromEntries(['pilot/risk_policy.cjs','controller/shelter_policy.js','controller/survival_defense.js',
   'controller/combat.js','controller/first_night.js','controller/emergency_burrow.js',
   'scripts/verify_pilot_risk.py','scripts/verify_pilot_risk.cjs'].map(file=>
   [file,crypto.createHash('sha256').update(fs.readFileSync(path.resolve(file))).digest('hex')]));
  report.controller_revision=require('../controller/controller_revision');
  bot=mf.createBot({host:'127.0.0.1',port:25571,username:'PilotTest01',auth:'offline',version:'1.21.4',respawn:true});
  inventory.attach(bot);require('../controller/resource_space').attach(bot);require('../pilot/neutral_spiders.cjs').attach(bot);
  risk.attach(bot,{settings:()=>settings});
  motor=require('../controller/locomotion').createMotor(bot,{...require('../config/permissions.json'),attack:true,break_blocks:true,place_blocks:true,inventory:true});
  bot.on('physicsTick',()=>motor.tick());bot.on('error',e=>{report.client_error=e.message;});
  const attack=bot.attack;bot.attack=function(enemy,...args){currentRow?.attack_requests.push({at:Date.now(),entity_id:enemy.id,
   mob_health:hp(enemy),distance:bot.entity.position.distanceTo(enemy.position),held:bot.heldItem?.name||null,pose:pose()});return attack.call(this,enemy,...args);};
  bot.on('entityHurt',entity=>{if(currentRow&&entity.name==='zombie')currentRow.events.push({at:Date.now(),kind:'native_entity_hurt',id:entity.id,health:hp(entity)});});
  bot.on('health',()=>{if(currentRow&&lastHealth!==bot.health)currentRow.events.push({at:Date.now(),kind:'native_player_health',before:lastHealth,after:bot.health});lastHealth=bot.health;});
  bot.on('death',()=>{if(currentRow){currentRow.deaths++;currentRow.events.push({at:Date.now(),kind:'native_death'});}motor?.pause();});
  await until(()=>bot.entity&&bot.game,15000,'native admission');await sleep(700);
  await stage('low stakes permits an executed unarmed attack against a real zombie',async row=>{
   const {setup:given,t,enemy}=await setup('low_stakes');row.setup=given;row.first_observation_at=Date.now();row.initial=pose();assert.deepEqual(items(),[]);
   assert.ok(bot.health>0&&bot.health<=8,'Exercise the explicitly supplied low-health condition');
   row.gate='Native attack request and same-target health reduction without environmental burning';
   assert.equal((enemy.metadata?.[0]||0)&1,0,'A burning zombie cannot establish attack damage');
   const hook=bot.labPersistentRisk;delete bot.labPersistentRisk;
   try{row.baseline=view(t);}finally{bot.labPersistentRisk=hook;}
   assert.equal(row.baseline.mode,'cover');row.before=view(t);assert.equal(row.before.mode,'fight');
   const before=hp(enemy);assert.equal(typeof before,'number');row.mob_health_before=before;
   await until(async()=>{
    if(row.deaths)throw Error('Native actor died before the required confirmed attack');
    await defense.tick(t,bot,motor,state,api,scan);
    const after=hp(enemy);row.events.push({at:Date.now(),kind:'observed_health',mob:after,player:bot.health});
    return row.attack_requests.some(x=>x.entity_id===enemy.id)&&typeof after==='number'&&after<before;
   },10000,'native unarmed attack and zombie health reduction');
   row.mob_health_after=hp(enemy);row.confirmed_attack=true;
   assert.equal((enemy.metadata?.[0]||0)&1,0,'Environmental burning must not supply the damage endpoint');
   row.native_after=(await host('inspect')).native;
   assert.ok(row.proposals.some(x=>x.skill==='combat'&&x.selected===6));assert.equal(row.deaths,0);
  });
  await stage('valuable carried resources retain refusal and record checked retreat separately',async row=>{
   const {setup:given,t}=await setup('valuable');row.setup=given;row.first_observation_at=Date.now();row.initial=pose();
   row.gate='Cover decision, initial defense refusal and no attack requests; retreat outcome is reported separately';
   assert.equal(items().filter(i=>i.name==='oak_log').reduce((n,i)=>n+i.count,0),16);
   row.before=view(t);assert.equal(row.before.mode,'cover');
   row.defense_handled=await defense.tick(t,bot,motor,state,api,scan);assert.equal(row.defense_handled,false);
   assert.equal(row.attack_requests.length,0);assert.equal(row.proposals.filter(x=>x.skill==='combat').length,0);
   const origin=bot.entity.position.clone(),started=Date.now();
   while(!row.deaths&&Date.now()-started<6000&&origin.distanceTo(bot.entity.position)<.75){
    await burrow.seek(t,bot,motor,state,api,scan,tasks);await sleep(100);
   }
   row.retreat={distance:origin.distanceTo(bot.entity.position),elapsed_ms:Date.now()-started,
    physical_movement:origin.distanceTo(bot.entity.position)>=.75,verified_shelter:false,message:t.message};
   row.native_after=(await host('inspect')).native;
   // A declined encounter is the gate. Partial retreat movement is reported
   // separately and must not be called a completed cover acquisition.
   assert.equal(row.attack_requests.length,0);
  });
  await stage('actual shallow water retains physical-safety refusal',async row=>{
   const {setup:given,t}=await setup('water');row.setup=given;row.first_observation_at=Date.now();row.initial=pose();assert.equal(bot.entity.isInWater,true);
   row.gate='Native wet footing retains refusal with no combat proposal or attack request';
   row.before=view(t);assert.notEqual(row.before.mode,'fight');
   row.defense_handled=await defense.tick(t,bot,motor,state,api,scan);assert.equal(row.defense_handled,false);
   assert.equal(row.attack_requests.length,0);assert.equal(row.proposals.filter(x=>x.skill==='combat').length,0);
   row.native_after=(await host('inspect')).native;
  });
  report.complete=report.scenarios.length===3&&report.scenarios.every(x=>x.passed);
  if(!report.complete){report.error='One or more independent native risk checks failed';process.exitCode=1;}
 }catch(e){report.error=e.stack||e.message;process.exitCode=1;}
 finally{motor?.pause();bot?.quit('Private risk verification complete');await sleep(500);report.finished_at=Date.now();record();console.log(JSON.stringify({complete:report.complete,error:report.error,cases:report.scenarios.map(x=>({name:x.name,passed:x.passed,error:x.error}))}));setTimeout(()=>process.exit(process.exitCode||0),300);}
})().catch(e=>{console.error(e);process.exitCode=1;});
const deadline=setTimeout(()=>{report.error='Private risk actor deadline';record();motor?.pause();bot?.quit();process.exit(1);},180000);deadline.unref();
