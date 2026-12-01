'use strict';
// Fixed destructive test conditions on the disposable host only. No production
// commands, resources, respawns or world files are touched by this verifier.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {Vec3}=require('vec3'),{PilotSupervisor,HttpBridge}=require('../pilot/index.cjs');
const root=path.resolve(__dirname,'..'),descriptor=JSON.parse(fs.readFileSync(path.join(root,'logs/pilot-safe-spawn-fixture-host.json')));
assert.equal(descriptor.fixture_only,true);assert.equal(descriptor.minecraft_port,25571);
const bridge=new HttpBridge('http://127.0.0.1:8102',descriptor.token_file),world='lab_pilot_fixture_safe_spawn',identity='PilotTest01';
const output=path.join(root,'logs/pilot-safe-spawn-native'),report={fixture_only:true,world,identity,rounds:[],complete:false};
fs.mkdirSync(output,{recursive:true});const write=()=>fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let supervisor;
const cmd=(action,extra={})=>bridge.world({action,world,...extra});
async function until(fn,label,ms=30000){const end=Date.now()+ms;while(Date.now()<end){if(await fn())return;await supervisor?.pulse();await sleep(200);}throw Error('Timed out: '+label);}
async function actual(){return cmd('player',{player:identity});}
async function die(){let deaths=supervisor.store.snapshot().metrics.deaths;await cmd('fixture',{operation:'kill',player:identity});
 await until(()=>supervisor.store.snapshot().metrics.deaths>deaths,'native death');await until(()=>supervisor.ready,'native respawn');await sleep(1400);return actual();}
(async()=>{
 try{
  const realm=await cmd('create',{terrain:'flat',seed:20261201});report.world_uuid=realm.world_uuid;
  report.setup=await cmd('fixture',{operation:'setup_home'});
  supervisor=new PilotSupervisor({fixture:true,world,identity,serverPort:25571,bridge,directory:path.join(output,'state'),logs:path.join(output,'events')});
  await supervisor.start();await until(()=>supervisor.ready,'initial connection');
  const original=await cmd('status');report.anchor=original.spawn;
  await cmd('fixture',{operation:'position_home',player:identity});await sleep(600);
  await cmd('fixture-time',{time:18000});await sleep(300);
  const h=report.setup.home,bed=supervisor.bot.blockAt(new Vec3(h.x+2,h.y,h.z-1));
  await supervisor.bot.sleep(bed);await until(()=>supervisor.bot.isSleeping,'native bed sleep');
  await supervisor.bot.wake();await sleep(500);
  report.bed_claim=await actual();assert.equal(report.bed_claim.respawn_claim_verified,true);
  const bedRespawn=await die();assert(Math.hypot(bedRespawn.position.x-h.x,bedRespawn.position.z-h.z)<7);report.bed_respawn=bedRespawn;
  await cmd('fixture',{operation:'destroy_bed'});report.shaft=await cmd('fixture',{operation:'spawn_shaft'});
  assert(report.shaft.safe_fallback);const anchor=report.anchor;
  for(let i=0;i<3;i++){
   const p=await die();assert.equal(p.position.world_uuid,report.world_uuid);assert.equal(p.health,20);
   assert(p.position.y>=anchor.y-3);assert(Math.hypot(p.position.x-anchor.x,p.position.z-anchor.z)<=24.1);
   const feet=supervisor.bot.entity.position.floored();assert.equal(supervisor.bot.blockAt(feet.offset(0,-1,0)).boundingBox,'block');
   assert.equal(supervisor.bot.blockAt(new Vec3(Math.floor(anchor.x),anchor.y-1,Math.floor(anchor.z))).name,'air','shaft must remain unfilled');
   const state=await cmd('status');assert.deepEqual(state.spawn,anchor,'spawn anchor must stay unchanged');
   report.rounds.push(p);write();
  }
  report.complete=true;
 }catch(e){report.error=e.stack||e.message;process.exitCode=1;}
 finally{
  if(supervisor)await supervisor.close();
  try{report.unload=await cmd('unload');report.retire=await cmd('retire');}catch(e){report.cleanup_error=e.message;process.exitCode=1;}
  write();console.log(JSON.stringify({complete:report.complete,error:report.error,rounds:report.rounds.length,bed_verified:!!report.bed_respawn,cleanup:!report.cleanup_error}));
 }
})();
