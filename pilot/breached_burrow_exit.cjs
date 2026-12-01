'use strict';
const {Vec3}=require('vec3'),burrow=require('../controller/emergency_burrow');
const shelter=require('../controller/shelter_policy'),space=require('../controller/resource_space');
// An owned roof that is already gone must not trap a continuing resident in
// an exhausted repair loop. This selects the existing native exit, not a seal.
function prepare(t,b,state,{now=Date.now()}={}){
 const s=t.wilderness?.burrow,p=b.entity?.position;
 if(!s||s.stage!=='hidden'||!s.shellVerified||!s.cap_name||!burrow.EARTH.has(s.cap_name)||!p||
    b.health<=0||b.isSleeping||b.entity.onGround!==true||b.entity.isInWater||b.entity.isInLava)return false;
 if(![s.feet,s.cap,s.lip].every(q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite)))return false;
 const feet=new Vec3(...s.feet),cap=new Vec3(...s.cap),lip=new Vec3(...s.lip);
 const bounds=state.world.bounds;
 if(feet.x<=bounds[0]+1||feet.x>=bounds[1]-2||feet.z<=bounds[2]+1||feet.z>=bounds[3]-2||
   (t.campPlots||[]).some(h=>(h.x!==t.plot?.x||h.z!==t.plot?.z)&&require('../controller/world_navigation').privatePlotCell(s.feet,h)))return false;
 if(!cap.equals(feet)||!burrow.openCell(b.blockAt(cap))||Math.abs(p.x-feet.x-.5)>.3||Math.abs(p.z-feet.z-.5)>.3||
    Math.abs(p.y-(feet.y-2))>.15||!require('../controller/burrow_repair').stable(b)||!burrow.walls(b,feet,s))return false;
 for(let y=Math.round(p.y);y<=feet.y+2;y++){
  const q=new Vec3(feet.x,y,feet.z);
  if(!burrow.openCell(b.blockAt(q))||!space.clearOfPlayers(b,q.offset(.5,.5,.5),1))return false;
 }
 if(s.workspace)return false; // Its owned return-to-shaft operation still applies.
 const threats=shelter.threats(b);
 if(threats.some(e=>e.position.distanceTo(p)<12)||shelter.assess(b,state.world,t).mode!=='work')return false;
 const blocks=b.inventory.items().filter(i=>['dirt','coarse_dirt','rooted_dirt'].includes(i.name)).reduce((n,i)=>n+i.count,0);
 if(blocks<Math.ceil(feet.y-p.y))return false;
 const support=b.blockAt(lip),owned=burrow.cover(support,s.lip_name);
 if(!owned&&!burrow.openCell(support))return false;
 s.stage=owned?'reclaim':'climb';s.progressAt=now;
 s.breachExit={at:now,roof_observed:b.blockAt(cap).name,carried_exit_blocks:blocks};
 t.phase='night_burrow';t.path=[];t.navigator.lastPlan=-Infinity;
 t.message='Roof already open and exit clear; leaving the damaged refuge with carried dirt';return true;
}
module.exports={prepare};
