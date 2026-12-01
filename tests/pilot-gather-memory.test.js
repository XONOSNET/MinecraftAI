'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const learn=require('../pilot/gather_memory.cjs');
function fixture(){const items=[],t={},b={health:20,entity:{position:new Vec3(.5,64,.5)},inventory:{items:()=>items}};
 return {t,b,items,tick:(now,gathering=true)=>learn.observe(t,b,{now,gathering})};}
test('only observed acquisition rewards a patch; proposals, arrival and initial inventory do not',()=>{
 const f=fixture();f.items.push({name:'oak_log',count:12});f.tick(0);f.tick(1000);f.tick(2000,false);
 assert.equal(learn.report(f.t).updates,0);
 f.tick(3000);f.items[0].count=14;f.tick(4000);f.tick(5000,false);
 const result=learn.report(f.t);assert.equal(result.updates,1);assert.equal(result.last_outcome.logs,2);
 assert.ok(learn.penalty(f.t,[1,64,1],5000)<0);assert.equal(learn.penalty(f.t,[33,64,1],5000),0);
});
test('empty active work, route failure, damage and death lower later patch preference',()=>{
 const f=fixture();for(let now=0;now<=30000;now+=1000)f.tick(now);f.tick(31000,false);
 assert.ok(learn.penalty(f.t,[1,64,1],31000)>0);
 learn.blocked(f.t,[32,64,32],32000);assert.ok(learn.penalty(f.t,[32,64,32],32000)>0);
 f.tick(33000);f.b.health=0;learn.death(f.t,f.b,34000);learn.death(f.t,f.b,35000);
 assert.equal(learn.report(f.t).updates,3);assert.equal(learn.report(f.t).last_outcome.death,true);
 assert.equal(learn.report(f.t).last_outcome.damage,20);
});
test('shelter time, consumption and reconnect inventory do not fabricate rewards or empty work',()=>{
 const f=fixture();f.items.push({name:'oak_log',count:4});f.tick(0);f.items[0].count=0;f.tick(1000);f.tick(2000,false);
 f.tick(3600000,false);assert.equal(learn.report(f.t).updates,0);
 f.items[0].count=30;f.tick(3601000);f.tick(3602000,false);assert.equal(learn.report(f.t).updates,0);
});
test('memory survives serialization, expires influence, and stays bounded across a continuing world',()=>{
 const f=fixture();for(let i=0;i<160;i++)learn.blocked(f.t,[i*16,64,0],1000+i);
 const restored={pilotGatherMemory:JSON.parse(JSON.stringify(f.t.pilotGatherMemory))};
 assert.equal(learn.report(restored).remembered_patches,128);assert.equal(restored.pilotGatherMemory.recent.length,64);
 assert.equal(learn.report(restored).updates,160);
 const fresh=learn.penalty(restored,[159*16,64,0],1159),old=learn.penalty(restored,[159*16,64,0],1801159);
 assert.ok(Math.abs(old-fresh/2)<1e-9);
});
