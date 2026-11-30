'use strict';

// The geometry, one dirt/bone/arrow and tree are supplied fixture conditions.
// Legacy adoption, durable reconnect, exit and gathering use native mechanics.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const mf=require('mineflayer'),{Vec3}=require('vec3');
const {PilotLife,actualItems}=require('../pilot/life.cjs'),{open}=require('../pilot/state.cjs');
const inventory=require('../controller/inventory_sync'),burrow=require('../controller/emergency_burrow');
const output=path.resolve(process.argv[2]),channel=path.resolve(process.argv[3]);
if(!output.startsWith(path.resolve('logs')+path.sep)||!channel.startsWith(output+path.sep))throw Error('Private fixture paths required');
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const report={complete:false,setup_is_autonomous_achievement:false,started_at:Date.now(),scenarios:[],trace:[]};
let bot,motor,life,store,scope,setup;
const record=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
const items=()=>actualItems(bot);
const count=name=>items().filter(i=>i.name===name).reduce((n,i)=>n+i.count,0);
const pose=()=>({position:bot.entity.position.toArray(),grounded:bot.entity.onGround,health:bot.health,food:bot.food,inventory:items()});
const block=position=>{const q=new Vec3(...position),v=bot.blockAt(q);return {position,name:v?.name||null,shape:v?.boundingBox||null,waterlogged:!!v?.getProperties?.().waterlogged};};
async function until(check,ms,label){const end=Date.now()+ms;while(Date.now()<end){if(report.client_error)throw Error(report.client_error);const v=await check();if(v)return v;await sleep(100);}throw Error('Timed out: '+label);}
async function host(action){
 const id=crypto.randomUUID().replaceAll('-',''),tmp=path.join(channel,id+'.tmp');
 fs.writeFileSync(tmp,JSON.stringify({id,action}));fs.renameSync(tmp,path.join(channel,id+'.request.json'));
 return until(()=>{try{const s=JSON.parse(fs.readFileSync(path.join(channel,id+'.response.json'),'utf8'));if(s.id!==id)return false;if(!s.ok)throw Error(s.error);return s;}catch(e){if(e.code==='ENOENT'||e instanceof SyntaxError)return false;throw e;}},25000,'private '+action);
}
const options={bounds:[8,31,-72,-46],api:async(route,payload)=>{
 report.api_calls??=[];report.api_calls.push({at:Date.now(),route,teacher:payload?.teacher,skill:payload?.world_skill});
 if(route==='/step')return {action:payload.teacher};
 if(route==='/world/report')return {};
 throw Error('Burrow reconnect fixture refuses unverified operation '+route);
},scan:require('../controller/perception').scan,tasks:require('../controller/tasks')};
async function connect(){
 const joined=mf.createBot({host:'127.0.0.1',port:25571,username:'PilotTest01',auth:'offline',version:'1.21.4',respawn:true});
 bot=joined;inventory.attach(joined);require('../controller/resource_space').attach(joined);
 require('../pilot/neutral_spiders.cjs').attach(joined);
 const driver=require('../controller/locomotion').createMotor(joined,{...require('../config/permissions.json'),attack:true,break_blocks:true,place_blocks:true,inventory:true});
 motor=driver;joined.on('physicsTick',()=>driver.tick());joined.on('error',e=>{report.client_error=e.message;});
 await until(()=>joined.entity&&joined.game,15000,'native fixture connection');await sleep(700);await inventory.sync(joined);
}
async function stage(name,fn){const row={name,started_at:Date.now()};report.scenarios.push(row);try{await fn(row);row.passed=true;}catch(e){row.passed=false;row.error=e.stack||e.message;throw e;}finally{row.finished_at=Date.now();record();}}
function verifyRestored(){
 const s=life.teacher.wilderness.burrow;
 assert.equal(s?.stage,'hidden');assert.equal(s.shellVerified,true);
 assert.deepEqual(s.repairNotch,setup.pocket);
 assert.equal(burrow.safeNotch(bot,new Vec3(...setup.feet),new Vec3(...setup.pocket)),true);
 assert.equal(burrow.walls(bot,new Vec3(...setup.feet),s),true);assert.equal(burrow.sealed(bot,s),true);
 assert.equal(life.teacher.phase,'night_burrow');
 return s;
}
(async()=>{
 try{
  report.sources=Object.fromEntries(['pilot/life.cjs','pilot/state.cjs','controller/emergency_burrow.js','controller/first_night.js',
   'controller/burrow_workspace.js','scripts/verify_pilot_burrow_reconnect.py','scripts/verify_pilot_burrow_reconnect.cjs'].map(file=>
   [file,crypto.createHash('sha256').update(fs.readFileSync(path.resolve(file))).digest('hex')]));
  report.controller_revision=require('../controller/controller_revision');
  await connect();setup=await host('setup');report.setup=setup;await sleep(600);await inventory.sync(bot);
  await until(()=>bot.entity.onGround&&bot.entity.position.distanceTo(new Vec3(...setup.position))<.15,5000,'recorded native shaft pose');
  await until(()=>[[19,62,-59],[20,62,-59],[21,62,-59],[20,63,-59],[20,61,-59],[20,62,-58],[20,62,-60]]
   .every(p=>bot.blockAt(new Vec3(...p))),5000,'loaded native closed-pocket cells');
  scope={worldKey:setup.world_uuid+'/'+bot._client.uuid,identity:bot.username};
  store=open(path.join(output,'state.json'),scope);store.markSession('fixture-legacy-adoption');
  const legacy={feet:setup.feet,cap:setup.feet,lip:[19,64,-58],stage:'hidden',resume:'gather',
   cap_name:'grass_block',lip_name:'grass_block',reason:'Fixture legacy sealed refuge'};
  assert.ok(!Object.hasOwn(legacy,'shellVerified'));assert.ok(!Object.hasOwn(legacy,'repairNotch'));
  store.update({ownership:{plot:{x:27,y:64,z:-51}},construction:{phase:'night_burrow',established:false,
   workPhase:'gather',burrow:legacy},goal:{kind:'survival',status:'working'}},'fixture_legacy_claim_without_notches');
  await stage('legacy hidden burrow adopts only the physically enclosed native pocket',async row=>{
   row.legacy=legacy;row.initial=pose();assert.equal(count('dirt'),1);assert.equal(count('bone'),1);assert.equal(count('arrow'),1);
   row.geometry=[[19,62,-59],[19,63,-59],[19,64,-59],[19,64,-58],[20,62,-59],[21,62,-59],[20,63,-59],[20,61,-59],[20,62,-58],[20,62,-60]].map(block);
   life=new PilotLife(bot,motor,store,options);const s=verifyRestored();row.restored=JSON.parse(JSON.stringify(s));
   life.save(true);row.persisted=store.snapshot().construction.burrow;
   assert.equal(row.persisted.shellVerified,true);assert.deepEqual(row.persisted.repairNotch,setup.pocket);
   assert.equal(count('dirt'),1,'Adoption cannot consume the last real dirt repairing a closed pocket');
  });
  await stage('disconnect and durable reopen preserve checked cover before normal native exit',async row=>{
   const before=pose(),uuid=bot._client.uuid,filename=store.filename;
   life.onDisconnect('fixture_controller_restart_in_closed_burrow');motor.pause();bot.quit('Private durable reconnect check');
   await until(async()=>!(await host('offline')).native.online,8000,'native disconnect confirmation');
   row.confirmed_offline=true;life=null;await connect();
   const native=(await host('inspect')).native;assert.equal(native.position.world_uuid,setup.world_uuid);assert.equal(bot._client.uuid,uuid);
   await until(()=>bot.entity.onGround&&bot.entity.position.distanceTo(new Vec3(...before.position))<.2,5000,'retained shaft position after reconnect');
   await until(()=>[[19,62,-59],[20,62,-59],[21,62,-59],[20,63,-59],[20,61,-59],[20,62,-58],[20,62,-60]]
    .every(p=>bot.blockAt(new Vec3(...p))),5000,'reloaded native closed-pocket cells');
   assert.deepEqual(items().map(i=>[i.name,i.count]).sort(),before.inventory.map(i=>[i.name,i.count]).sort());
   store=open(filename,scope);store.markSession('fixture-reconnected-controller');life=new PilotLife(bot,motor,store,options);
   row.restored=JSON.parse(JSON.stringify(verifyRestored()));row.after_reconnect=pose();
   const started=Date.now();
   await until(async()=>{
    await life.tick();report.trace.push({at:Date.now(),pose:pose(),phase:life.teacher.phase,message:life.message,
     burrow:life.teacher.wilderness.burrow?JSON.parse(JSON.stringify(life.teacher.wilderness.burrow)):null});record();
    if(bot.health<=0)throw Error('Actor died during the required burrow exit');
    return !life.teacher.wilderness.burrow&&bot.entity.onGround&&bot.entity.position.y>=63.9;
   },45000,'normal shared burrow exit after reconnect');
   row.exit_ms=Date.now()-started;row.exit=pose();assert.equal(life.teacher.phase,'gather');assert.equal(bot.health,20);
  });
  await stage('the continuing life resumes real gathering after the verified exit',async row=>{
   row.initial=pose();assert.equal(count('oak_log'),0);const started=Date.now();
   await until(async()=>{
    await life.tick();report.trace.push({at:Date.now(),pose:pose(),phase:life.teacher.phase,message:life.message});record();
    if(bot.health<=0)throw Error('Actor died before resumed gathering was verified');
    return count('oak_log')>0;
   },60000,'actual PilotLife gathering and native log pickup');
   row.elapsed_ms=Date.now()-started;row.result=pose();row.native=(await host('inspect')).native;
   assert.equal(bot.game.gameMode,'survival');assert.equal(bot.health,20);assert.ok(count('oak_log')>0);
   assert.ok(life.teacher.wilderness.burrow==null);row.fixture_tree_supplied=true;
  });
  report.complete=true;
 }catch(e){report.error=e.stack||e.message;process.exitCode=1;}
 finally{motor?.pause();bot?.quit('Private burrow reconnect verification complete');await sleep(600);report.finished_at=Date.now();record();console.log(JSON.stringify({complete:report.complete,error:report.error,cases:report.scenarios.map(x=>({name:x.name,passed:x.passed,error:x.error}))}));setTimeout(()=>process.exit(process.exitCode||0),300);}
})().catch(e=>{console.error(e);process.exitCode=1;});
const deadline=setTimeout(()=>{report.error='Private burrow reconnect actor deadline';record();motor?.pause();bot?.quit();process.exit(1);},180000);deadline.unref();
