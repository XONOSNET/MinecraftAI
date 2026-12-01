'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{Vec3}=require('vec3');
const settle=require('../pilot/blocked_jump_settle.cjs');
function fixture(){let jumping=true,pauses=0;const b={health:20,entity:{position:new Vec3(.3,64,.5),velocity:new Vec3(0,0,0),onGround:false},
 getControlState:k=>k==='jump'&&jumping,blockAt:q=>({name:q.y<64?'stone':'air',position:q,boundingBox:q.y<64?'block':'empty',getProperties:()=>({})})};
 const t={phase:'gather',wilderness:{},navigator:{lastPlan:0},lastNavigation:{cue:[-.5,65.1,.5]}};
 const motor={pause(){pauses++;jumping=false;},committedJump:()=>false},state={run:'settle'};
 return {b,t,motor,state,tick:now=>settle.tick(t,b,motor,state,{now}),get pauses(){return pauses;},jump(){jumping=true;}};}
test('a motionless unsupported-ground flag releases a held jump on actually supported dry feet',()=>{
 const f=fixture();assert.equal(f.tick(1000),false);assert.equal(f.tick(2600),true);assert.equal(f.pauses,1);
 assert.deepEqual(f.b.entity.position.toArray(),[.3,64,.5]);assert.equal(f.b.entity.onGround,false);
 assert.equal(f.tick(2800),true);f.b.entity.onGround=true;assert.equal(f.tick(3400),false);
});
test('normal airborne motion, committed jumps, water and excavation never borrow blocked-jump settling',()=>{
 for(const alter of [f=>f.b.entity.velocity.y=.2,f=>f.motor.committedJump=()=>true,f=>f.b.entity.isInWater=true,
 f=>f.t.wilderness.burrow={},f=>f.b.blockAt=()=>null]){const f=fixture();alter(f);f.tick(1000);assert.equal(f.tick(3000),false);assert.equal(f.pauses,0);}
});
test('repeated settled failures feed the existing bounded crossing rejection',()=>{
 const f=fixture();for(let i=0;i<3;i++){const now=1000+i*4000;f.jump();f.tick(now);f.tick(now+1700);}
 assert.equal(require('../controller/jump_attempts').blocked(f.b,[.3,64,.5],[-.5,65.1,.5],12000),true);
});
