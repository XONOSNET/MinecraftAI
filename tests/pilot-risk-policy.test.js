'use strict';

// Decision and loaded-terrain checks only. Actual combat requests, damage and
// movement are verified separately in the isolated native fixture.
const test=require('node:test'),assert=require('node:assert/strict');
const {Vec3}=require('vec3');
const policy=require('../pilot/risk_policy.cjs');

function fixture({items=[],health=20,food=20,time=18000}={}){
 let now=1000,settings={enabled:true,profile:'adaptive',valuableLogs:16};const cells=new Map(),slots=[];
 const b={username:'HomeAI01',health,food,time:{timeOfDay:time},entities:{},players:{},heldItem:null,
  entity:{id:1,position:new Vec3(.5,64,.5),velocity:new Vec3(0,0,0),onGround:true,yaw:0},
  registry:{itemsByName:{},entitiesByName:{creeper:{metadataKeys:['swell_dir','is_ignited','is_powered']}}},
  inventory:{items:()=>items,slots},world:{raycast:()=>null}};
 b.blockAt=q=>{q=q.floored();const v=cells.get(q.toString())||{name:q.y<64?'stone':'air',props:{}};
  return {name:v.name,position:q,boundingBox:['air','water','lava','fire'].includes(v.name)?'empty':'block',getProperties:()=>v.props};};
 const world={bounds:[-64,64,-64,64],first_night:{hostiles:true}},teacher={plot:{x:40,y:64,z:40},campPlots:[],wilderness:{}};
 const api=policy.attach(b,{settings:()=>settings,clock:()=>now});
 const enemy=(name='zombie',x=3,id=2,y=64)=>{const e={id,name,position:new Vec3(x,y,.5),metadata:[],isValid:true};b.entities[id]=e;return e;};
 const context=(visible=Object.values(b.entities),patch={})=>({world,teacher,visible,nearby:visible,night:!Number.isFinite(b.time.timeOfDay)||b.time.timeOfDay>=12000,cave:false,
  base:{mode:'cover',reason:'Normal conservative shelter policy'},...patch});
 return {b,teacher,world,slots,items,api,enemy,context,cells,assess:patch=>api.assess(context(undefined,patch)),
  get now(){return now;},advance(ms){now+=ms;},setSettings(value){settings=value;},
  set(q,name,props={}){cells.set(q.toString(),{name,props});}};
}

test('only explicit pilot attachment supplies the risk hook; disabled and conservative settings retain baseline behavior',()=>{
 const f=fixture();assert.equal(typeof f.b.labPersistentRisk,'function');f.enemy();
 f.setSettings({enabled:false,profile:'adaptive'});assert.equal(f.assess(),null);
 assert.equal(f.api.report().enabled,false);
 f.setSettings({enabled:true,profile:'conservative'});assert.equal(f.assess(),null);
 f.setSettings({enabled:true,profile:'unsupported'});assert.equal(f.assess(),null,'unknown profiles fail closed');
 for(const value of [null,[],true,{enabled:'false'},{enabled:1},{profile:4},{valuableLogs:'16'},{valuableLogs:0},{valuableLogs:16.5}]){
  f.setSettings(value);assert.equal(f.assess(),null,'malformed saved settings cannot enable bravery');
 }
 assert.equal({}.labPersistentRisk,undefined);assert.deepEqual(policy.DEFAULTS,{enabled:true,profile:'adaptive',valuableLogs:16});
});

test('actual carried wood changes the stakes at sixteen logs or their plank equivalent',()=>{
 for(const [name,count,expected]of [['oak_log',15,'low'],['oak_log',16,'valuable'],['oak_planks',63,'low'],['oak_planks',64,'valuable']]){
  const value=policy.inventoryValue([{name,count}]);assert.equal(value.stakes,expected);assert.equal(value.expendable,expected==='low');
 }
 assert.equal(policy.inventoryValue([{name:'oak_log',count:8}],[],{valuableLogs:8}).stakes,'valuable');
 assert.equal(policy.inventoryValue([{name:'dirt',count:64},{name:'wooden_axe',count:1},{name:'stone_pickaxe',count:1}]).stakes,'low');
});

test('armor, mined valuables and meaningful supply reserves raise caution using actual inventory and equipped slots',()=>{
 for(const item of [{name:'iron_ingot',count:1},{name:'diamond',count:1},{name:'iron_pickaxe',count:1},
  {name:'leather_boots',count:1},{name:'shield',count:1},{name:'white_bed',count:1},{name:'furnace',count:1},
  {name:'diamond_block',count:1},{name:'iron_ore',count:1},{name:'deepslate_gold_ore',count:1},{name:'raw_copper_block',count:1},
  {name:'bow',count:1},{name:'crossbow',count:1},{name:'trident',count:1},{name:'elytra',count:1},{name:'totem_of_undying',count:1},
  {name:'enchanted_book',count:1},{name:'bucket',count:1},{name:'water_bucket',count:1},{name:'shears',count:1},
  {name:'cooked_beef',count:8},{name:'torch',count:16},{name:'white_wool',count:3},{name:'cobblestone',count:32}]){
  assert.equal(policy.inventoryValue([item]).stakes,'valuable',item.name);
 }
 const worn={name:'iron_helmet',count:1,slot:5},slots=[];slots[5]=worn;
 const value=policy.inventoryValue([worn],slots);assert.equal(value.armor,1,'one actual equipped stack cannot count twice');
 assert.equal(value.stakes,'valuable');assert.equal(policy.inventoryValue([{name:'oak_log'}]).stakes,'valuable','unknown quantities are not disposable');
 for(const extra of [{enchants:[{name:'efficiency',lvl:1}]},{components:[{type:'minecraft:enchantments',data:{}}]},
  {nbt:{value:{Enchantments:{type:'list',value:{value:[]}}}}}]){
  assert.equal(policy.inventoryValue([{name:'wooden_axe',count:1,...extra}]).stakes,'valuable','enchanted starter tools are not cheap');
 }
});

test('a low-stakes living bot can defend with empty hands at low health and hunger',()=>{
 const f=fixture({health:2,food:0}),z=f.enemy();const result=f.assess();
 assert.equal(result.mode,'fight');assert.equal(result.engagement.enemy,z);assert.equal(result.engagement.style,'melee');
 assert.equal(result.engagement.weapon,undefined);assert.equal(result.engagement.unarmed,true);
 assert.equal(result.engagement.pilotRisk,true);assert.equal(result.engagement.expendable,true);assert.equal(result.risk.expendable,true);
 assert.equal(f.b.health,2);assert.equal(f.items.length,0,'policy cannot supply equipment or health');
});

test('incidental copper ingots do not become a protected mined reserve until eight are actually carried',()=>{
 for(const count of [1,7,8,16]){
  const value=policy.inventoryValue([{name:'copper_ingot',count}]);
  assert.equal(value.metal,count);assert.equal(value.copperIngots,count);
  assert.equal(value.expendable,count<8);assert.equal(value.stakes,count<8?'low':'valuable');
 }
 const split=policy.inventoryValue([{name:'copper_ingot',count:4,slot:9},{name:'minecraft:copper_ingot',count:4,slot:10}]);
 assert.equal(split.expendable,false,'split stacks still form a protected reserve');
 for(const item of [{name:'copper_ore',count:1},{name:'raw_copper',count:1},{name:'copper_block',count:1},
   {name:'iron_ingot',count:1},{name:'copper_ingot',count:1,enchants:[{name:'unbreaking',lvl:1}]}])
  assert.equal(policy.inventoryValue([item]).expendable,false,item.name);
});

test('holding a real nonweapon still uses its native held-item path for an expendable punch',()=>{
 const f=fixture({items:[{name:'dirt',count:8}]});f.b.heldItem={name:'dirt',count:8};f.enemy();
 const result=f.assess();assert.equal(result.mode,'fight');assert.equal(result.engagement.unarmed,true);
 assert.equal(result.engagement.weapon,'dirt');
});

test('a usable carried wooden weapon permits a bounded eight-block approach and two supported melee enemies',()=>{
 const f=fixture({items:[{name:'wooden_axe',count:1,maxDurability:59,durabilityUsed:2}]});
 f.enemy('zombie',7);f.enemy('spider',6,3);
 const result=f.assess();assert.equal(result.mode,'fight');assert.equal(result.engagement.weapon,'wooden_axe');
 assert.equal(result.engagement.unarmed,false);assert.equal(result.engagement.style,'melee');
 f.enemy('zombie',5,4);assert.equal(f.assess().mode,'cover');
});

test('fists remain close and isolated; broken tools do not fabricate a weapon capability',()=>{
 const f=fixture();f.enemy('zombie',5.1);assert.equal(f.assess().mode,'cover');
 f.b.entities={};f.enemy('zombie',3);f.enemy('spider',4,3);assert.equal(f.assess().mode,'cover');
 const broken=fixture({items:[{name:'wooden_axe',count:1,maxDurability:59,durabilityUsed:58}]});broken.enemy('zombie',6);
 assert.equal(broken.assess().mode,'cover');
});

test('a valuable load retreats rather than using the expendable low-health exception',()=>{
 const f=fixture({items:[{name:'oak_log',count:16}],health:3,food:5});f.enemy();
 const result=f.assess();assert.equal(result.mode,'cover');assert.equal(result.engagement,null);
 assert.equal(result.risk.expendable,false);assert.match(result.reason,/Protecting/);assert.equal(result.allow_burrow_exit,false);
});

test('valuable fully equipped combat can retain a baseline-authorized encounter without inheriting expendable permission',()=>{
 const f=fixture({items:[{name:'iron_sword',count:1}]});const e=f.enemy();
 const engagement={enemy:e,ready:true,style:'melee',weapon:'iron_sword'};
 const result=f.assess({base:{mode:'fight',reason:'Native conservative readiness passed',engagement}});
 assert.equal(result.mode,'fight');assert.equal(result.engagement,engagement);assert.equal(result.risk.expendable,false);
 assert.equal(result.engagement.pilotRisk,undefined);
});

test('clear night work remains conditional on visible threats and actual inventory, without an arbitrary shelter timer',()=>{
 const f=fixture({health:3,food:2});
 assert.equal(f.assess().mode,'work');f.advance(600000);assert.equal(f.assess().mode,'work');
 f.enemy('skeleton',20);assert.equal(f.assess().mode,'cover','a distant visible threat removes the clear-night exception');
 f.b.entities={};f.items.push({name:'oak_log',count:16});assert.equal(f.assess().mode,'cover');
 f.items.length=0;f.b.time.timeOfDay=undefined;assert.equal(f.assess().mode,'cover');
});

test('clear daylight can continue ordinary movement when optional risk-taking footing is unavailable',()=>{
 const f=fixture({time:6000});f.b.entity.onGround=false;
 const result=f.assess({base:{mode:'work',reason:'Normal airborne route is already guarded'}});
 assert.equal(result.mode,'work');assert.equal(result.engagement,undefined);
});

test('water, lava, unloaded support, changed approach and missing withdrawal keep fight permission closed',()=>{
 for(const hazard of ['water','lava']){
  const f=fixture();f.enemy();f.set(new Vec3(0,64,0),hazard);assert.equal(f.assess().mode,'cover',hazard);
 }
 const unloaded=fixture();unloaded.enemy();unloaded.b.blockAt=()=>null;assert.equal(unloaded.assess().mode,'cover');
 const blocked=fixture({items:[{name:'wooden_sword',count:1}]});blocked.enemy('zombie',7);
 for(let z=-3;z<=3;z++)for(let y=64;y<=65;y++)blocked.set(new Vec3(1,y,z),'stone');
 assert.equal(blocked.assess().mode,'cover','the approach cannot see through a loaded wall');
 const noRear=fixture();noRear.enemy();noRear.set(new Vec3(-1,64,0),'stone');noRear.set(new Vec3(-1,65,0),'stone');
 assert.equal(noRear.assess().mode,'cover');
});

test('supported ranged combat remains close, isolated, and honest about an absent shield',()=>{
 const unarmed=fixture();unarmed.enemy('skeleton',3);const result=unarmed.assess();
 assert.equal(result.mode,'fight');assert.equal(result.engagement.style,'ranged');assert.equal(result.engagement.shield,false);
 unarmed.b.entities[2].position.x=4;assert.equal(unarmed.assess().mode,'cover');
 const armed=fixture({items:[{name:'wooden_sword',count:1}]});armed.enemy('skeleton',6);
 assert.equal(armed.assess().mode,'fight');armed.enemy('zombie',3,3);assert.equal(armed.assess().mode,'cover');
});

test('creepers require a real weapon, checked withdrawal and distance from structures; fuse state requests withdrawal',()=>{
 const unarmed=fixture();unarmed.enemy('creeper',3);assert.equal(unarmed.assess().mode,'cover');
 const f=fixture({items:[{name:'wooden_sword',count:1}]});const e=f.enemy('creeper',3);
 let result=f.assess();assert.equal(result.mode,'fight');assert.equal(result.engagement.style,'creeper');assert.equal(result.engagement.withdraw,false);
 e.metadata[0]=1;result=f.assess();assert.equal(result.engagement.withdraw,true);
 e.metadata[2]=true;assert.equal(f.assess().mode,'cover');e.metadata[2]=false;
 f.teacher.plot={x:1,y:64,z:0};assert.equal(f.assess().mode,'cover');
});

test('poison, unsupported threats and current deferred encounters do not bypass the normal recovery checks',()=>{
 for(const name of ['cave_spider','witch','vindicator','enderman']){
  const f=fixture();f.enemy(name,3);assert.equal(f.assess().mode,'cover',name);
 }
 const f=fixture();const e=f.enemy();f.teacher.wilderness.defenseDeferred=new Map([[e.id,f.now+30000]]);
 assert.equal(f.assess().mode,'cover');f.advance(30001);assert.equal(f.assess().mode,'fight');
});

test('a burrow exit cannot turn a creeper withdrawal into opening the roof and climbing toward it',()=>{
 const f=fixture({items:[{name:'wooden_sword',count:1}]});
 f.teacher.wilderness.burrow={stage:'hidden'};const e=f.enemy('creeper',3,2,66);
 for(const fuse of [0,1]){
  e.metadata[0]=fuse;
  const result=f.assess({exitOnly:true,position:new Vec3(.5,66,.5)});
  assert.equal(result.mode,'cover');assert.equal(result.allow_burrow_exit,false);
  assert.equal(result.engagement,null);assert.match(result.reason,/creeper blocks the exit/);
 }
});

test('a verified calm spider remains outside the fight selection and never becomes a provocation target',()=>{
 const f=fixture({time:6000});const spider=f.enemy('spider',3);f.b.labPersistentCalmSpider=e=>e===spider;
 const result=f.assess();assert.equal(result.mode,'work');assert.equal(result.engagement,null);
});

test('burrow-exit permission uses a prospective stance without pretending its route or the shell is verified',()=>{
 const f=fixture();f.teacher.wilderness.burrow={stage:'hidden'};f.enemy('zombie',3,2,66);
 let result=f.assess();assert.equal(result.mode,'cover');assert.equal(result.allow_burrow_exit,false,'ordinary assessment cannot cancel active cover');
 result=f.assess({exitOnly:true,position:new Vec3(.5,66,.5)});
 assert.equal(result.mode,'fight');assert.equal(result.allow_burrow_exit,true);assert.equal(result.risk.exit_only,true);
 f.items.push({name:'oak_log',count:16});assert.equal(f.assess({exitOnly:true,position:[.5,66,.5]}).allow_burrow_exit,false);
});

test('foreign homes, world boundaries and a dead player never gain a risk-taking combat exception',()=>{
 const f=fixture();f.enemy();f.teacher.campPlots=[{x:3,y:64,z:0}];assert.equal(f.assess().mode,'cover');
 f.teacher.campPlots=[];f.b.entities[2].position.x=65;assert.equal(f.assess().mode,'cover');
 f.b.entities[2].position.x=3;f.b.health=0;assert.equal(f.assess().mode,'cover');
});

test('the hook fails closed when live observations are missing and reports the last actual risk decision',()=>{
 const f=fixture();f.enemy();const result=f.assess();assert.equal(policy.report(f.b).mode,result.mode);
 assert.equal(policy.report(f.b).stakes,'low');assert.equal(f.api.assess({world:f.world}),null);
 assert.equal(f.api.report().mode,'baseline');assert.equal(policy.report({}),null);
});
