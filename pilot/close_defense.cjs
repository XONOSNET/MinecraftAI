'use strict';

// Stationary last-resort defense is separate from permission to approach a mob.
// A blocked withdrawal route must not prevent a disposable resident from using
// the native attack helper against a visible attacker already within reach.
const {Vec3}=require('vec3');
const combat=require('../controller/combat');
const shelter=require('../controller/shelter_policy');
const risk=require('./risk_policy.cjs');
const HOSTILES=new Set(['zombie','zombie_villager','husk','drowned','skeleton','stray','bogged','pillager','spider','silverfish','endermite']);
const WEAPONS=['netherite_sword','diamond_sword','iron_sword','netherite_axe','diamond_axe','iron_axe',
 'stone_sword','stone_axe','wooden_sword','wooden_axe','golden_sword','golden_axe'];
const HAZARDS=new Set(['water','lava','bubble_column','fire','soul_fire','magma_block','campfire','soul_campfire',
 'cactus','powder_snow','cobweb','sweet_berry_bush','sand','red_sand','gravel']);
const finite=p=>!!p&&['x','y','z'].every(key=>Number.isFinite(p[key]));

function authorized(b,source){
 if(typeof b.labPersistentRisk!=='function')return false;
 const supplied=typeof source==='function'?source():source;
 if(!supplied)return false;
 const config=risk.settings(supplied);
 if(!config.enabled||config.profile!=='aggressive')return false;
 const items=b.inventory?.items?.();
 return Array.isArray(items)&&risk.inventoryValue(items,b.inventory.slots||[],config).expendable===true;
}

function observer(b){
 let state=b.labPilotCloseDefenseObserver;
 if(state)return state;
 state={dead:new WeakSet()};b.labPilotCloseDefenseObserver=state;
 b.on?.('entityDead',entity=>{if(entity&&typeof entity==='object')state.dead.add(entity);});
 return state;
}

function dryBody(b){
 const p=b.entity?.position;
 if(!finite(p)||b.health<=0||b.isSleeping||b.entity.isInWater||b.entity.isInLava||typeof b.blockAt!=='function')return false;
 const min={x:p.x-.29,y:p.y+.05,z:p.z-.29},max={x:p.x+.29,y:p.y+1.75,z:p.z+.29};
 for(let x=Math.floor(min.x);x<=Math.floor(max.x);x++)for(let z=Math.floor(min.z);z<=Math.floor(max.z);z++)
  for(let y=Math.floor(min.y);y<=Math.floor(max.y);y++){
   const v=b.blockAt(new Vec3(x,y,z));
   if(!v||HAZARDS.has(v.name)||v.getProperties?.().waterlogged)return false;
   const shapes=v.shapes||(v.boundingBox==='block'?[[0,0,0,1,1,1]]:[]);
   if(shapes.some(a=>x+a[0]<max.x&&x+a[3]>min.x&&z+a[2]<max.z&&z+a[5]>min.z&&y+a[1]<max.y&&y+a[4]>min.y))return false;
  }
 // No walking is requested. A narrow supported stance or a short knockback
 // above known dry support is sufficient, even when there is no retreat lane.
 let supported=false;
 for(const dx of [-.25,0,.25])for(const dz of [-.25,0,.25]){
  const x=Math.floor(p.x+dx),z=Math.floor(p.z+dz);
  for(let y=Math.floor(p.y-.01);y>=Math.floor(p.y-2.5);y--){
   const v=b.blockAt(new Vec3(x,y,z));
   if(!v||HAZARDS.has(v.name)||v.getProperties?.().waterlogged)return false;
   const lx=p.x+dx-x,lz=p.z+dz-z;
   if((v.shapes||(v.boundingBox==='block'?[[0,0,0,1,1,1]]:[])).some(a=>lx>=a[0]&&lx<=a[3]&&lz>=a[2]&&lz<=a[5]&&
      y+a[4]<=p.y+.1&&y+a[4]>=p.y-2.5))supported=true;
  }
 }
 return supported;
}

function inBounds(b,w,e=null){
 const bounds=w?.bounds,p=b.entity?.position,minY=b.game?.minY??-64,maxY=minY+(b.game?.height??384)-1;
 const inside=q=>finite(q)&&Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isFinite)&&
  q.x>bounds[0]&&q.x<bounds[1]&&q.z>bounds[2]&&q.z<bounds[3]&&q.y>=minY&&q.y<=maxY;
 return inside(p)&&(!e||inside(e.position));
}

function alive(b,e){
 if(!e||e.isValid===false||b.entities?.[e.id]!==e||observer(b).dead.has(e)||e.health<=0)return false;
 const index=b.registry?.entitiesByName?.[e.name]?.metadataKeys?.indexOf('health'),health=index>=0?e.metadata?.[index]:undefined;
 return !(typeof health==='number'&&health<=0);
}

function candidates(t,b,w){
 const visible=shelter.threats(b);
 // Contact defense cannot implement explosive withdrawal. Leave that decision
 // with the existing creeper helper instead of holding still beside a fuse.
 const readiness=require('../controller/combat_readiness');
 if(visible.some(e=>e.name==='creeper'&&b.entity.position.distanceTo(e.position)<
    (readiness.metadata(b,e,'is_powered')===true?12:readiness.fuse(b,e)?6:4.5)))return [];
 return visible.filter(e=>HOSTILES.has(e.name)&&alive(b,e)&&inBounds(b,w,e)&&b.entity.position.distanceTo(e.position)<=3)
  .sort((a,c)=>b.entity.position.distanceTo(a.position)-b.entity.position.distanceTo(c.position));
}

function candidate(t,b,frame,{settings}={}){
 if(!t.wilderness||!frame.world?.first_night?.hostiles||!authorized(b,settings)||!inBounds(b,frame.world)||!dryBody(b))return null;
 const nearby=candidates(t,b,frame.world);
 return nearby.find(e=>e.id===t.wilderness.pilotCloseDefense?.targetId)||nearby[0]||null;
}

async function tick(t,b,motor,frame,{settings,now=Date.now()}={}){
 const enemy=candidate(t,b,frame,{settings});
 if(!enemy)return false;
 const r=t.wilderness.pilotCloseDefense??={runtime:{},attackRequests:0,equipRequests:0};
 const items=b.inventory.items();
 const usable=item=>(item.maxDurability??b.registry?.itemsByName?.[item.name]?.maxDurability??Infinity)-(item.durabilityUsed||0)>3;
 const weapon=WEAPONS.find(name=>items.some(i=>i.name===name&&usable(i)))||b.heldItem?.name||undefined;
 const minY=b.game?.minY??-64;
 const task={kind:'combat',mobs:[enemy.name],mob_label:'',target_id:enemy.id,bounds:frame.world.bounds,
  min_y:minY,max_y:minY+(b.game?.height??384)-1,weapon,shield:false,kill_target:1,
  critical_hits:false,stationary:true,pilot_close_defense:true,safe_walk:true,avoid_players:true};
 const valid=()=>authorized(b,settings)&&dryBody(b)&&alive(b,enemy)&&inBounds(b,frame.world,enemy)&&
  b.entity.position.distanceTo(enemy.position)<=3&&combat.visible(b,enemy);
 if(!valid())return false;
 r.targetId=enemy.id;r.enemy=enemy.name;r.lastSeenAt=now;
 motor.pause();b.deactivateItem?.();
 const sensed=combat.observe(b,task,r.runtime,now);
 r.cooldownMs=Math.max(0,combat.attackDelay(task)-(now-(r.runtime.lastAttack??-Infinity)));
 r.cadenceMs=combat.attackDelay(task);
 if(!sensed.gear.ready){
  if(!valid())return false;
  await combat.interact(b,task,sensed,r.runtime,5,{combat_practice:true,jump:false},now);
  r.equipRequests++;r.state='equipping';t.message='Close defense: equipping the actual carried weapon';return true;
 }
 if(sensed.cooldown>0){r.state='cooldown';t.message='Close defense: holding position for the next ready hit ('+Math.ceil(r.cooldownMs)+' ms)';return true;}
 const attacked=await combat.interact(b,task,sensed,r.runtime,6,
  {combat_practice:true,jump:false,pilot_close_validate:valid},now);
 if(attacked){r.attackRequests++;r.lastRequestAt=now;t.lastProgress=Date.now();}
 r.state=attacked?'attack_requested':'rechecking';
 t.message=attacked?'Close defense: native attack requested against '+enemy.name:'Close defense: rechecking native reach and sight';
 return true;
}

function report(t){const r=t.wilderness?.pilotCloseDefense;return r?{target_id:r.targetId,enemy:r.enemy,state:r.state,
 attack_requests:r.attackRequests,equip_requests:r.equipRequests,cadence_ms:r.cadenceMs,cooldown_ms:r.cooldownMs,
 last_request_at:r.lastRequestAt??null}:null;}
module.exports={tick,candidate,report,authorized,dryBody};
