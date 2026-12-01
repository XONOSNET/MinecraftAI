'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const departure=require('../pilot/resource_departure.cjs');
function fixture(){
 const walks=[],items=[],enemy={id:2,name:'zombie',isValid:true,position:new Vec3(-5.5,64,.5)};
 const b={health:1,food:4,players:{},entities:{2:enemy},world:{raycast:()=>null},inventory:{slots:[],items:()=>items},
  entity:{position:new Vec3(.5,64,.5),onGround:true},blockAt:p=>({name:p.y<64?'stone':'air',
   boundingBox:p.y<64?'block':'empty',position:p.floored(),getProperties:()=>({})})};
 const t={plot:{x:0,y:64,z:0},campPlots:[],wilderness:{},navigator:{lastPlan:0},
  walk:async(_b,_m,goal,_f,_a,_s,_t,intent)=>walks.push({goal,intent})};
 const frame={run:'resource-departure-test',world:{bounds:[-64,64,-64,64]}};
 const options={established:false,settings:{enabled:true,profile:'aggressive'},now:10000};
 const tick=()=>departure.tick(t,b,{},frame,null,null,null,options);
 return {b,t,walks,items,enemy,tick,options};
}
test('woodless resident leaves an optional encounter over a hostile-avoiding route even at low health',async()=>{
 const f=fixture();assert.equal(await f.tick(),true);assert.equal(f.walks.length,1);
 assert.ok(f.walks[0].goal[0]>4);assert.equal(f.walks[0].intent.avoidCell([-3,64,0]),true);
 assert.deepEqual(f.b.entity.position.toArray(),[.5,64,.5]);assert.deepEqual(f.items,[]);
 f.enemy.position=new Vec3(...f.walks[0].goal);f.options.now+=200;
 assert.equal(await f.tick(),false);assert.equal(f.walks.length,1);assert.equal(f.t.wilderness.pilotResourceDeparture.goal,null);
});
test('departure yields to owned shelters, earned supplies, unsafe footing and paused risk settings',async()=>{
 for(const change of [f=>f.t.wilderness.burrow={},f=>f.t.wilderness.mine={stage:'mining'},
  f=>f.items.push({name:'oak_log',count:16}),f=>f.b.entity.isInWater=true,
  f=>f.options.established=true,f=>f.options.settings.enabled=false,f=>f.b.blockAt=()=>null]){
  const f=fixture();change(f);assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);
 }
});
test('no reachable departure retains ordinary defense without manufacturing a route',async()=>{
 const f=fixture(),blockAt=f.b.blockAt;f.b.blockAt=p=>Math.abs(p.x)>2||Math.abs(p.z)>2?null:blockAt(p);
 assert.equal(await f.tick(),false);assert.equal(f.walks.length,0);
});

test('a woodless resident starts a distant trip immediately despite an old cover phase and no enemies',async()=>{
 const f=fixture();f.t.phase='night_seek_cover';f.t.wilderness.shelterWatch=true;
 f.t.resources=[];f.b.entities={};f.t.woodReady=()=>false;
 assert.equal(await f.tick(),true);assert.equal(f.t.phase,'gather');
 const r=f.t.wilderness.pilotGatherExpedition,target=[...r.frontier.target];
 assert.ok(Math.hypot(...target)>=60);assert.equal(f.t.wilderness.shelterWatch,false);
 f.options.now+=200;assert.equal(await f.tick(),true);
 assert.deepEqual(r.frontier.target,target);assert.deepEqual(f.walks[0].goal,f.walks[1].goal);
 assert.deepEqual(f.items,[]);assert.deepEqual(f.b.entity.position.toArray(),[.5,64,.5]);
});

test('distant mobs do not forbid an entire outward direction but the walking route keeps hostile exclusion zones',async()=>{
 const f=fixture();f.t.phase='gather';f.t.resources=[];f.t.woodReady=()=>false;
 f.b.entities[3]={id:3,name:'zombie',isValid:true,position:new Vec3(14.5,64,.5)};
 const avoid=departure.clearance(f.b,Object.values(f.b.entities));
 assert.equal(avoid([7,64,0]),false);assert.equal(avoid([13,64,0]),true);
 assert.equal(await f.tick(),true);
 assert.ok(f.walks[0].intent.avoidCell);assert.equal(f.walks[0].intent.avoidCell([13,64,0]),true);
});

test('priority travel senses newly loaded trees and yields to harvesting instead of walking past resources',async ctx=>{
 const f=fixture();f.t.phase='gather';f.t.resources=[];f.t.woodReady=()=>false;f.b.entities={};f.b.findBlocks=()=>[];
 const target=new Vec3(2,64,0),actual=f.b.blockAt;f.b.blockAt=p=>p.equals(target)?{...actual(p),name:'oak_log',boundingBox:'block'}:actual(p);
 let scans=0;ctx.mock.method(require('../controller/resource_scan'),'logs',async()=>{scans++;return [target];});
 ctx.mock.method(require('../controller/tree_target'),'standingTarget',()=>target);
 assert.equal(await f.tick(),false);assert.equal(scans,1);assert.deepEqual(f.t.resources,[target]);
 assert.equal(f.walks.length,0);assert.deepEqual(f.items,[]);
});

test('a short checked landing keeps the resource mission through airborne flags, without granting indefinite movement',async()=>{
 const f=fixture();f.t.phase='gather';f.t.resources=[];f.t.woodReady=()=>false;f.b.entities={};
 assert.equal(await f.tick(),true);f.t.lastNavigation={route_complete:true,cue:[1.5,64.1,.5]};
 f.b.entity.onGround=false;f.b.entity.position.y=64.4;f.options.now+=200;
 assert.equal(await f.tick(),true);assert.equal(f.walks.length,1);
 assert.equal(f.b.entity.onGround,false);assert.equal(f.b.entity.position.y,64.4);
 f.options.now+=1500;assert.equal(await f.tick(),false);
});
