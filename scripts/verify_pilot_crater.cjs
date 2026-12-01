'use strict';
// Private supplied conditions, real native actions; no production operations.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const mf=require('mineflayer'),{Vec3}=require('vec3');
const {PilotLife,actualItems}=require('../pilot/life.cjs'),{open}=require('../pilot/state.cjs');
const risk=require('../pilot/risk_policy.cjs'),contact=require('../pilot/close_defense.cjs'),crater=require('../pilot/crater_escape.cjs');
const inventory=require('../controller/inventory_sync');
const output=path.resolve(process.argv[2]),channel=path.resolve(process.argv[3]);
if(!output.startsWith(path.resolve('logs')+path.sep)||!channel.startsWith(output+path.sep))throw Error('Private output scope required');
const report={complete:false,started_at:Date.now(),setup_is_autonomous_achievement:false,scenarios:[]};
let bot,motor,life,row=null,busy=false,running=false,nextDecision=0,lastHP=null,loopError=null;
const settings={enabled:true,profile:'aggressive',valuableLogs:16};
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const record=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
const pose=()=>({position:bot.entity.position.toArray(),health:bot.health,food:bot.food,grounded:bot.entity.onGround,inventory:actualItems(bot)});
const hp=e=>{const k=bot.registry.entitiesByName[e.name]?.metadataKeys?.indexOf('health');return k>=0?e.metadata?.[k]:null;};
async function until(check,ms,label){const end=Date.now()+ms;while(Date.now()<end){if(loopError)throw loopError;const value=await check();if(value)return value;await sleep(50);}throw Error('Timed out: '+label);}
async function host(action,extra={}){
 const id=crypto.randomUUID().replaceAll('-',''),temp=path.join(channel,id+'.tmp');
 fs.writeFileSync(temp,JSON.stringify({id,action,...extra}));fs.renameSync(temp,path.join(channel,id+'.request.json'));
 return until(()=>{try{const s=JSON.parse(fs.readFileSync(path.join(channel,id+'.response.json'),'utf8'));if(!s.ok)throw Error(s.error);return s;}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return false;throw e;}},60000,'private '+action);
}
const api=async(route,data)=>{
 if(route==='/step'){row?.proposals.push({at:Date.now(),teacher:data.teacher,skill:data.world_skill});return {action:data.teacher};}
 if(route==='/world/report')return {};
 throw Error('Fixture refuses synthetic survival operation '+route);
};
function engine(name,worldId,plot){
 const store=open(path.join(output,'state-'+name+'.json'),{worldKey:worldId+'/'+bot._client.uuid,identity:bot.username});
 store.markSession('native-'+name);store.update({ownership:{plot},construction:{phase:'gather'},recovery:{required:true,phase:'recovering',awaitingRespawn:false}},'supplied_empty_handed_fixture');
 return new PilotLife(bot,motor,store,{bounds:[-48,16,-80,16],combatSettings:()=>settings,api});
}
async function pulse(){
 if(!running||!life||!row||loopError)return;
 if(busy){life.requestCombatPreempt();return;}
 busy=true;
 let availability=null;
 try{
  if(row?.available){
   const enemy=contact.candidate(life.teacher,bot,life.frame,{settings:()=>settings});
   const previous=contact.report(life.teacher),now=Date.now();
   if(enemy&&now-(previous?.last_request_at??-Infinity)>=(previous?.cadence_ms??500)){
    availability={at:now,target:enemy.id,distance:bot.entity.position.distanceTo(enemy.position)};
    row.available.push(availability);
   }
  }
  if(Date.now()>=nextDecision){nextDecision=Date.now()+200;await life.tick();}
  else await life.defendContact();
  if(availability){
   const sent=row.requests.find(q=>q.target===availability.target&&q.at>=availability.at);
   availability.request_at=sent?.at??null;
   availability.still_valid=contact.candidate(life.teacher,bot,life.frame,{settings:()=>settings})?.id===availability.target;
  }
 }catch(error){loopError=error;}
 finally{busy=false;}
}
async function setup(name){
 running=false;await until(()=>!busy,15000,'prior native action to finish');life=null;motor.pause();
 const s=await host('setup',{scenario:name});await sleep(700);await inventory.sync(bot);
 await until(()=>bot.health>0&&bot.entity.onGround,7000,'grounded supplied start');
 await until(()=>bot.time.timeOfDay===18000,3000,'frozen night clock');return s;
}
async function stage(name,fn){
 row={name,started_at:Date.now(),proposals:[],requests:[],available:[],hurt:[],health:[],trace:[],deaths:0};report.scenarios.push(row);loopError=null;
 try{await fn(row);row.passed=true;}catch(error){row.passed=false;row.error=error.stack||error.message;}
 finally{running=false;await until(()=>!busy,20000,'native action completion').catch(()=>{});motor.pause();row.final=pose();row.finished_at=Date.now();record();}
}
(async()=>{
 let timer;
 try{
  report.sources=Object.fromEntries(['pilot/life.cjs','pilot/index.cjs','pilot/state.cjs','pilot/risk_policy.cjs','pilot/close_defense.cjs','pilot/crater_escape.cjs','controller/combat.js','controller/resource_access.js','scripts/verify_pilot_crater.py','scripts/verify_pilot_crater.cjs'].map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
  bot=mf.createBot({host:'127.0.0.1',port:25571,username:'PilotTest01',auth:'offline',version:'1.21.4',respawn:true});
  inventory.attach(bot);require('../controller/resource_space').attach(bot);require('../controller/enderman_gaze').attach(bot);risk.attach(bot,{settings:()=>settings});
  motor=require('../controller/locomotion').createMotor(bot,{...require('../config/permissions.json'),attack:true,break_blocks:true,place_blocks:true,inventory:true});
  bot.on('physicsTick',()=>motor.tick());bot.on('error',e=>{loopError=e;});
  bot.on('death',()=>{if(row)row.deaths++;motor.pause();life?.onDeath('native_fixture_death');});
  bot.on('health',()=>{if(row&&lastHP!==bot.health)row.health.push({at:Date.now(),before:lastHP,after:bot.health});lastHP=bot.health;});
  await until(()=>bot.entity&&bot.game,15000,'fixture admission');await sleep(700);
  const write=bot._client.write.bind(bot._client);
  bot._client.write=(packet,data)=>{
   if(row&&(packet==='attack'||packet==='use_entity'&&data.mouse===1)){
    const id=packet==='attack'?data.entityId:data.target,e=bot.entities[id];
    row.requests.push({at:Date.now(),target:id,distance:e?bot.entity.position.distanceTo(e.position):null,health:e?hp(e):null});
   }
   return write(packet,data);
  };
  bot.on('entityHurt',e=>{if(row&&e.name==='zombie')row.hurt.push({at:Date.now(),target:e.id,health:hp(e)});});
  timer=setInterval(()=>pulse(),50);
  await stage('eight-health empty-handed contact defense repeats native swings in a blocked retreat',async r=>{
   r.setup=await setup('contact');
   const zombie=await until(()=>Object.values(bot.entities).find(e=>e.name==='zombie'&&e.isValid!==false&&hp(e)>0),5000,'frozen supplied zombie');
   life=engine('contact',r.setup.world_uuid,{x:8,y:80,z:8});
   r.release=await host('release-contact');await until(()=>Math.abs(bot.health-8)<.01,3000,'eight health after frozen release');
   r.initial=pose();assert.deepEqual(actualItems(bot),[]);r.initial_mob_hp=hp(zombie);
   nextDecision=0;running=true;
   const end=Date.now()+35000;let lastMob=hp(zombie);r.confirmations=[];
   while(Date.now()<end){
    if(loopError)throw loopError;
    const current=hp(zombie);
    if(typeof current==='number'&&current<lastMob){r.confirmations.push({at:Date.now(),before:lastMob,after:current});lastMob=current;}
    r.trace.push({at:Date.now(),pose:pose(),mob_hp:current,contact:contact.report(life.teacher)});record();
    if(bot.health<=0||current<=0||zombie.isValid===false)break;
    await sleep(100);
   }
   r.mob_hp_after=hp(zombie);r.won=hp(zombie)<=0||zombie.isValid===false;r.player_alive=bot.health>0;
   assert.ok(r.requests.filter(q=>q.target===zombie.id).length>=3,'At least three actual same-target attack packets');
   assert.ok(r.confirmations.length>=3,'At least three independently observed native health decreases');
   r.intervals=r.requests.filter(q=>q.target===zombie.id).slice(1).map((q,i)=>q.at-r.requests.filter(v=>v.target===zombie.id)[i].at);
   assert.ok(r.intervals.every(ms=>ms>=490),'No attack bypasses the native 500 ms cadence');
   const eligible=r.available.filter(e=>e.request_at!==null||e.still_valid);
   assert.ok(eligible.length>=3,'At least three ready, in-reach opportunities were observed');
   assert.ok(eligible.every(e=>e.request_at!==null&&e.request_at-e.at<=200),
    'Every observed opportunity that remained valid requests its native hit within 200 ms');
   r.ready_request_latency_ms=eligible.map(e=>e.request_at-e.at);
   r.native=(await host('inspect')).native;
  });
  await stage('empty-handed continuing life excavates the archived crater and resumes physical work',async r=>{
   r.setup=await setup('crater');r.initial=pose();assert.deepEqual(actualItems(bot),[]);
   life=engine('crater',r.setup.world_uuid,{x:-30,y:72,z:-62});nextDecision=0;running=true;
   const started=Date.now();let lastRecord=0;
   await until(()=>{
    const escape=crater.report(life.teacher);
    if(Date.now()-lastRecord>=500){r.trace.push({at:Date.now(),pose:pose(),escape,phase:life.teacher.phase,message:life.message});lastRecord=Date.now();record();}
    if(bot.health<=0)throw Error('Actor died during native crater excavation');
    if(escape?.status==='deferred')throw Error(escape.lastFailure||'Crater work deferred');
    return life.teacher.wilderness.pilotCraterEscape?.recoveryConsumed===true&&crater.verifiedExit(life.teacher,bot,life.frame);
   },260000,'native excavation, stair traversal and verified natural exit');
   r.escape_ms=Date.now()-started;r.exit=pose();r.escape=crater.report(life.teacher);r.home_credited=life.store.snapshot().home.verified;
   assert.ok(r.escape.digs>0);assert.equal(life.recovering,false);assert.equal(life.store.snapshot().metrics.completedGoals,0);
   const before=bot.entity.position.clone();
   await until(()=>{if(bot.health<=0)throw Error('Actor died before task resumption');return bot.entity.position.distanceTo(before)>.65;},30000,'resumed real lesson movement after crater exit');
   r.resumed=pose();r.native=(await host('inspect')).native;
  });
  report.complete=report.scenarios.length===2&&report.scenarios.every(s=>s.passed);if(!report.complete)process.exitCode=1;
 }catch(error){report.error=error.stack||error.message;process.exitCode=1;}
 finally{running=false;clearInterval(timer);motor?.pause();bot?.quit('Private crater verification complete');await sleep(600);report.finished_at=Date.now();record();console.log(JSON.stringify({complete:report.complete,error:report.error,cases:report.scenarios.map(r=>({name:r.name,passed:r.passed,error:r.error}))}));setTimeout(()=>process.exit(process.exitCode||0),300);}
})().catch(e=>{console.error(e);process.exitCode=1;});
setTimeout(()=>{report.error='Bounded crater actor deadline';record();bot?.quit();process.exit(1);},440000).unref();
