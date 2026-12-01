'use strict';
// Engineered, disposable native conditions; no production actions or supplies.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const {PilotSupervisor,HttpBridge}=require('../pilot/index.cjs'),burrow=require('../controller/emergency_burrow'),helper=require('../pilot/breached_burrow_exit.cjs');
const root=path.resolve(__dirname,'..'),d=JSON.parse(fs.readFileSync(path.join(root,'logs/pilot-breach-native-host.json')));
assert(d.fixture_only&&d.minecraft_port===25571);
const bridge=new HttpBridge('http://127.0.0.1:8102',d.token_file),world='lab_pilot_fixture_breach',identity='PilotTest01';
const out=path.join(root,'logs/pilot-breach-native'),report={fixture_only:true,complete:false};fs.mkdirSync(out,{recursive:true});
const cmd=(action,extra={})=>bridge.world({action,world,...extra}),sleep=ms=>new Promise(r=>setTimeout(r,ms));let s;
async function until(fn,label,work){const end=Date.now()+45000;while(Date.now()<end){if(await fn())return;if(work)await work();else await s?.pulse();await sleep(150);}throw Error('Timed out: '+label);}
(async()=>{try{
 report.realm=await cmd('create',{terrain:'flat',seed:20261201});
 s=new PilotSupervisor({fixture:true,world,identity,serverPort:25571,bridge,directory:path.join(out,'state'),logs:path.join(out,'events')});
 await s.start();await until(()=>s.ready,'connection');await cmd('fixture',{operation:'supply',player:identity});
 await cmd('fixture',{operation:'position_home',player:identity});await cmd('fixture-time',{time:18000});
 const b=s.bot;await until(()=>b.entity.onGround,'standing after test positioning');await sleep(700);
 const feet=b.entity.position.floored(),lip=feet.offset(1,0,0),t=s.life.teacher,frame=s.life.frame;
 const stock=()=>b.inventory.items().filter(i=>['dirt','coarse_dirt','rooted_dirt'].includes(i.name)).reduce((n,i)=>n+i.count,0);
 await require('../controller/inventory_sync').sync(b);await b.equip(b.inventory.items().find(i=>i.name==='dirt'),'hand');
 await b._placeBlockWithOptions(b.blockAt(lip.offset(0,-1,0)),new Vec3(0,1,0),{forceLook:'ignore'});
 assert.equal(b.blockAt(lip).name,'dirt');
 for(let depth=1;depth<=2;depth++){await b.dig(b.blockAt(feet.offset(0,-depth,0)),true);await until(()=>b.entity.onGround&&Math.abs(b.entity.position.y-(feet.y-depth))<.15,'native descent');}
 assert(await burrow.placeCover(b,{},feet,lip,new Vec3(-1,0,0),'dirt'));
 await b.dig(b.blockAt(feet),true);await b.dig(b.blockAt(lip),true);await sleep(1000);
 const claim=t.wilderness.burrow={feet:feet.toArray(),cap:feet.toArray(),lip:lip.toArray(),cap_name:'dirt',lip_name:'dirt',shellVerified:true,
 stage:'hidden',resume:'gather',progressAt:Date.now(),shellRecovery:{at:Date.now()-20000,attempts:6,status:'Bounded repair exhausted'}};
 t.phase='night_burrow';report.before={position:b.entity.position.toArray(),dirt:stock(),cap:b.blockAt(feet).name,lip:b.blockAt(lip).name};
 assert(await helper.repairSupport(t,b,s.motor,frame));assert.equal(b.blockAt(lip).name,'dirt');
 await burrow.tick(t,b,s.motor,frame);assert(burrow.sealed(b,claim));report.closed={position:b.entity.position.toArray(),dirt:stock(),cap:b.blockAt(feet).name,lip:b.blockAt(lip).name};
 await b.dig(b.blockAt(feet),true);await b.dig(b.blockAt(feet.offset(-1,-1,0)),true);await sleep(500);
 s.configureRisk({enabled:true,profile:'aggressive',valuableLogs:16});
 assert(helper.prepare(t,b,frame));await until(()=>!t.wilderness.burrow,'verified native exit',()=>burrow.tick(t,b,s.motor,frame));
 report.after={position:b.entity.position.toArray(),health:b.health,dirt:stock(),milestones:t.milestones};
 assert(Math.abs(b.entity.position.y-feet.y)<.2);assert.equal(b.health,20);assert.deepEqual(t.milestones,[]);report.complete=true;
 }catch(e){report.error=e.stack||e.message;process.exitCode=1;}
 finally{if(s)await s.close();try{report.unload=await cmd('unload');report.retire=await cmd('retire');}catch(e){report.cleanup_error=e.message;process.exitCode=1;}
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));}
})();
