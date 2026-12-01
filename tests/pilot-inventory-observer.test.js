'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {Vec3}=require('vec3');
const {PilotSupervisor}=require('../pilot/index.cjs');
const observer=require('../controller/inventory_observer');
const WORLD='pilot-inventory-world',PLAYER='ce6d7043-a833-4cdb-badc-e298b097c320';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function fixture(t){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'pilot-inventory-'));
 const dir=path.join(root,'data/inventory-observer');
 await fs.mkdir(dir,{recursive:true});await fs.mkdir(path.join(root,'server'));
 const s=new PilotSupervisor({directory:path.join(root,'pilot-state'),logs:path.join(root,'pilot-logs'),
  bridge:{world:async()=>({}),health:async()=>({})}});
 const write=(file,value)=>fs.writeFile(path.join(root,file),JSON.stringify(value));
 const sessions={Xonosnet:{player:'Xonosnet',target:'HomeAI01',enabled:true,attached:true},
  Visitor:{player:'Visitor',target:'HomeAI01',enabled:true,attached:true},
  Expired:{player:'Expired',target:'HomeAI01',enabled:true,attached:true}};
 await write('server/ops.json',[{name:'Xonosnet'},{name:'Expired'}]);await write('data/observers.json',sessions);
 for(const owner of Object.keys(sessions))await fs.writeFile(path.join(dir,'request-'+owner),'');
 await fs.utimes(path.join(dir,'request-Expired'),new Date(0),new Date(0));
 const fresh=()=>fs.utimes(path.join(dir,'request-Xonosnet'),new Date(),new Date());
 const view=owner=>fs.readFile(path.join(dir,'snapshot-'+owner+'.json'),'utf8').then(JSON.parse);
 const makeBot=(health=13)=>({username:'HomeAI01',_client:{uuid:PLAYER,ended:false},health,food:11,labOxygen:17,
  experience:{level:2,progress:.25},quickBarSlot:4,entity:{id:1,position:new Vec3(.5,64,.5)},
  inventory:{slots:Array.from({length:46},(_,slot)=>slot===40?{name:'oak_log',count:7}:null),items:()=>[{name:'oak_log',count:7,slot:40}]},
  quit(){this._client.ended=true;}});
 const ready=bot=>{
  s.bot=bot;s.ready=true;s.control.enabled=true;s.control.world_uuid=WORLD;s.control.player_uuid=PLAYER;
  s.world={loaded:true,world:'lab_persistent_pilot',world_uuid:WORLD};
  s.inspector={online:true,game_mode:'SURVIVAL',position:{world_uuid:WORLD},player_uuid:PLAYER};
 };
 ready(makeBot());
 t.after(async()=>{await s.close();await fs.rm(root,{recursive:true,force:true});});
 return {root,s,dir,write,sessions,view,makeBot,ready,fresh};
}

test('continuing pilot publishes real inventory, selected slot and vitals only for a fresh attached operator',async t=>{
 const f=await fixture(t);await f.s.publishInventory(f.root);
 const view=await f.view('Xonosnet');assert.equal(view.bot,'HomeAI01');assert.equal(view.selected,4);
 assert.deepEqual(view.player[40],{id:'minecraft:oak_log',count:7});
 assert.deepEqual(view.vitals,{health:13,food:11,air:17,level:2,xp:.25});
 for(const owner of ['Visitor','Expired'])await assert.rejects(f.view(owner),{code:'ENOENT'});
 for(const patch of [{target:'LabAI0'},{attached:false},{enabled:false}]){
  f.sessions.Xonosnet={player:'Xonosnet',target:'HomeAI01',enabled:true,attached:true,...patch};
  await f.write('data/observers.json',f.sessions);await f.fresh();await f.s.publishInventory(f.root);
  assert.deepEqual(await f.view('Xonosnet'),view);
 }
});

test('unready, stopped, ended, fixture and wrong-world/player states cannot publish pilot data',async t=>{
 const f=await fixture(t);
 const cases=[()=>{f.s.ready=false;},()=>{f.s.control.enabled=false;},()=>{f.s.bot._client.ended=true;},
  ()=>{f.s.resourceHold=true;},()=>{f.s.world.world_uuid='other-world';},()=>{f.s.inspector.position.world_uuid='other-world';},
  ()=>{f.s.inspector.player_uuid='other-player';},()=>{f.s.control.player_uuid='other-player';},
  ()=>{f.s.bot.username='LabAI0';},()=>{f.s.inspector.game_mode='CREATIVE';},()=>{f.s.options.fixture=true;}];
 for(const change of cases){
  f.s.options.fixture=false;f.s.resourceHold=false;f.ready(f.makeBot());change();
  await f.s.publishInventory(f.root);await assert.rejects(f.view('Xonosnet'),{code:'ENOENT'});
 }
});

test('owned 250ms timer uses the current reconnect bot and stops after pause or close',async t=>{
 const f=await fixture(t),s=f.s;
 s.pulse=async()=>{};s.decision=async()=>{};s.contactDefense=async()=>{};
 const publish=s.publishInventory.bind(s);s.publishInventory=()=>publish(f.root);
 s.listen(0);
 const waitFor=async expected=>{
  for(let i=0;i<30;i++){try{if((await f.view('Xonosnet')).vitals.health===expected)return;}catch{}await sleep(50);}
  assert.fail('Owned inventory timer did not publish current bot health '+expected);
 };
 await waitFor(13);
 const old=s.bot;await s.disconnect('test_reconnect');assert.equal(old._client.ended,true);
 const replacement=f.makeBot(19);f.ready(replacement);await f.fresh();await waitFor(19);
 await s.stop();const stopped=await f.view('Xonosnet');await sleep(550);assert.deepEqual(await f.view('Xonosnet'),stopped);
 f.ready(f.makeBot(7));await f.fresh();await waitFor(7);
 await s.close();const closed=await f.view('Xonosnet');await sleep(550);assert.deepEqual(await f.view('Xonosnet'),closed);
 assert.equal(s.closing,true);
});

test('optional publication is serialized and a local read error never interrupts pilot work',async t=>{
 const f=await fixture(t),original=observer.publish;let calls=0,release;
 observer.publish=async()=>{calls++;await new Promise(resolve=>{release=resolve;});throw Error('Optional snapshot unavailable');};
 try{
  const first=f.s.publishInventory(f.root);await f.s.publishInventory(f.root);assert.equal(calls,1);
  release();await assert.doesNotReject(first);assert.equal(f.s.inventoryObserverBusy,false);
  assert.equal(f.s.ready,true);assert.equal(f.s.control.enabled,true);assert.equal(f.s.bot.health,13);
 }finally{observer.publish=original;}
 await f.s.publishInventory(f.root);assert.equal((await f.view('Xonosnet')).bot,'HomeAI01');
});
