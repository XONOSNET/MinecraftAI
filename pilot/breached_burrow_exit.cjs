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
    Math.abs(p.y-(feet.y-2))>.15||!require('../controller/burrow_repair').stable(b))return false;
 // A departure needs safe terrain, not a restored sealed enclosure. A harmless
 // air breach may stay open; fluids, falling material and unknown cells may not.
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(let y=Math.round(p.y)-1;y<=feet.y+2;y++){
  const block=b.blockAt(new Vec3(feet.x+x,y,feet.z+z));
  if(!block||!burrow.openCell(block)&&!burrow.SOLID.has(block.name)||block.getProperties?.().waterlogged)return false;
 }
 for(let y=Math.round(p.y);y<=feet.y+2;y++){
  const q=new Vec3(feet.x,y,feet.z);
  if(!burrow.openCell(b.blockAt(q))||!space.clearOfPlayers(b,q.offset(.5,.5,.5),1))return false;
 }
 if(s.workspace)return false; // Its owned return-to-shaft operation still applies.
 const surface=feet.offset(.5,0,.5),view=Object.create(b);view.entity={...b.entity,position:surface};
 const threats=shelter.threats(view);
 if(threats.some(e=>Math.min(e.position.distanceTo(p),e.position.distanceTo(surface))<12))return false;
 const time=b.time?.timeOfDay;
 const exit=shelter.riskOverride?.(b,state.world,t,{mode:'cover',reason:'Checking departure through the already breached roof',
  night:!Number.isFinite(time)||time>=12000,underground:true},threats,{exitOnly:true,position:surface});
 if(shelter.assess(b,state.world,t).mode!=='work'&&exit?.allow_burrow_exit!==true)return false;
 const blocks=b.inventory.items().filter(i=>['dirt','coarse_dirt','rooted_dirt'].includes(i.name)).reduce((n,i)=>n+i.count,0);
 if(blocks<Math.ceil(feet.y-p.y))return false;
 const support=b.blockAt(lip),owned=burrow.cover(support,s.lip_name);
 if(!owned&&!burrow.openCell(support))return false;
 s.stage=owned?'reclaim':'climb';s.progressAt=now;
 s.breachExit={at:now,owner:b.username,run:state.run,roof_observed:b.blockAt(cap).name,carried_exit_blocks:blocks};
 t.persistentBurrowExitCheck=(bot,frame,claim)=>validDeparture(t,bot,frame,claim);
 t.phase='night_burrow';t.path=[];t.navigator.lastPlan=-Infinity;
 t.message='Roof already open and exit clear; leaving the damaged refuge with carried dirt';return true;
}
function validDeparture(t,b,state,s){
 const proof=s?.breachExit,p=b.entity?.position;
 if(!proof||proof.owner!==b.username||proof.run!==state.run||!['reclaim','climb'].includes(s.stage)||!p||
    b.health<=0||b.isSleeping||b.entity.isInWater||b.entity.isInLava)return false;
 const feet=new Vec3(...s.feet),bounds=state.world.bounds;
 if(Math.abs(p.x-feet.x-.5)>.3||Math.abs(p.z-feet.z-.5)>.3||p.y<feet.y-2.2||p.y>feet.y+1.4||
    !burrow.openCell(b.blockAt(new Vec3(...s.cap)))||!burrow.SOLID.has(b.blockAt(feet.offset(0,-3,0))?.name)||
    feet.x<=bounds[0]+1||feet.x>=bounds[1]-2||feet.z<=bounds[2]+1||feet.z>=bounds[3]-2)return false;
 if((t.campPlots||[]).some(h=>(h.x!==t.plot?.x||h.z!==t.plot?.z)&&require('../controller/world_navigation').privatePlotCell(s.feet,h)))return false;
 for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)for(let y=feet.y-3;y<=feet.y+2;y++){
  const block=b.blockAt(new Vec3(feet.x+x,y,feet.z+z));
  if(!block||!burrow.openCell(block)&&!burrow.SOLID.has(block.name)||block.getProperties?.().waterlogged)return false;
 }
 for(let y=Math.floor(p.y);y<=feet.y+1;y++)
  if(!space.clearOfPlayers(b,new Vec3(feet.x+.5,y+.5,feet.z+.5),1))return false;
 const surface=feet.offset(.5,0,.5),view=Object.create(b);view.entity={...b.entity,position:surface};
 return !shelter.threats(view).some(e=>Math.min(e.position.distanceTo(p),e.position.distanceTo(surface))<12);
}
module.exports={prepare,validDeparture};
