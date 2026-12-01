'use strict';

// Explicit continuing-pilot opt-in. This classifies choices using carried stock,
// visible enemies and checked local terrain; the existing combat and movement
// helpers still execute every native action and enforce their physical guards.
const {Vec3}=require('vec3');
const navigation=require('../controller/field_navigation');
const water=require('../controller/water_navigation');
const {proximity}=require('../controller/perception');
const {privatePlotCell}=require('../controller/world_navigation');
const readiness=require('../controller/combat_readiness');
const DEFAULTS=Object.freeze({enabled:true,profile:'adaptive',valuableLogs:16});
const MELEE=new Set(['zombie','zombie_villager','husk','drowned','spider','silverfish','endermite']);
const RANGED=new Set(['skeleton','stray','bogged','pillager']);
const WEAPONS=['netherite_sword','diamond_sword','iron_sword','netherite_axe','diamond_axe','iron_axe',
 'stone_sword','stone_axe','wooden_sword','wooden_axe','golden_sword','golden_axe'];
const FOOD=new Set(['cooked_beef','cooked_porkchop','cooked_mutton','cooked_chicken','cooked_rabbit','cooked_cod','cooked_salmon','bread','baked_potato']);
const tracked=new WeakMap();
const point=value=>Array.isArray(value)&&value.length===3&&value.every(Number.isFinite)?new Vec3(...value):
 value&&['x','y','z'].every(key=>Number.isFinite(value[key]))?new Vec3(value.x,value.y,value.z):null;
const samePlot=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y&&a.z===b.z;

function settings(value={}){
 const object=!!value&&typeof value==='object'&&!Array.isArray(value);
 const valid=object&&(value.enabled===undefined||typeof value.enabled==='boolean')&&
  (value.profile===undefined||['adaptive','aggressive','conservative'].includes(value.profile))&&
  (value.valuableLogs===undefined||Number.isInteger(value.valuableLogs)&&value.valuableLogs>=4&&value.valuableLogs<=64);
 return {enabled:valid&&value.enabled!==false,profile:valid?(value.profile||'adaptive'):'conservative',
  valuableLogs:valid&&value.valuableLogs!==undefined?value.valuableLogs:16};
}

function enchanted(item){
 try{
  if(item.enchants?.length||item.enchantments?.length)return true;
  if(Array.isArray(item.components)&&item.components.some(c=>/enchant/i.test(String(c.type||c.name||''))))return true;
  if(item.components&&Object.keys(item.components).some(key=>/enchant/i.test(key)))return true;
  const tag=item.nbt?.value||{};
  return Object.keys(tag).some(key=>/enchant/i.test(key));
 }catch{return true;}
}

function inventoryValue(items=[],slots=[],options={}){
 const config=settings(options),stock=new Map(),seenSlots=new Set(),seenItems=new Set();let unknown=false,enchantments=0;
 const add=(item,slot)=>{
  if(!item)return;
  if(seenItems.has(item)||Number.isInteger(slot)&&seenSlots.has(slot))return;
  seenItems.add(item);if(Number.isInteger(slot))seenSlots.add(slot);
  if(typeof item.name!=='string'||!Number.isFinite(item.count)||item.count<0){unknown=true;return;}
  if(item.count>0&&enchanted(item))enchantments+=item.count;
  const name=item.name.replace(/^minecraft:/,'');stock.set(name,(stock.get(name)||0)+item.count);
 };
 if(!Array.isArray(items)){unknown=true;items=[];}if(!Array.isArray(slots)){unknown=true;slots=[];}
 for(const item of items)add(item,item?.slot);
 for(const slot of [5,6,7,8,45])add(slots[slot],slot);
 let wood=0,logs=0,meals=0,armor=0,metal=0,copperIngots=0,protectedMetal=0,advancedTools=0,stations=0,torches=0,wool=0,stone=0,score=0;
 const reasons=[];
 for(const [name,count]of stock){
  if(/_(log|wood)$/.test(name)){logs+=count;wood+=count*4;score+=count*4;}
  else if(name.endsWith('_planks')){wood+=count;score+=count;}
  if(/_(helmet|chestplate|leggings|boots)$/.test(name)){armor+=count;score+=count*64;}
  if(/^(?:(?:deepslate_)?(?:iron|gold|copper|diamond|emerald|lapis|redstone)_ore|(?:raw_)?(?:iron|gold|copper)_(?:ingot|nugget|block)|(?:diamond|emerald|netherite|lapis|redstone)_block|raw_iron|raw_gold|raw_copper|diamond|emerald|netherite_ingot|netherite_scrap|ancient_debris)$/.test(name)){
   metal+=count;
   // A drowned can drop one copper ingot during basic survival. A small
   // incidental pickup is not a mined reserve worth abandoning all night work
   // for. Keep real ores, other metals/gems and eight-plus copper protected.
   if(name==='copper_ingot'){copperIngots+=count;score+=count*4;}
   else{protectedMetal+=count;score+=count*64;}
  }
  if(/^(iron|golden|diamond|netherite)_(sword|axe|pickaxe|shovel|hoe)$/.test(name)||
     ['shield','bow','crossbow','trident','elytra','totem_of_undying','enchanted_book','shears','flint_and_steel','fishing_rod',
      'golden_apple','enchanted_golden_apple','nether_star','beacon','ender_pearl','blaze_rod'].includes(name)||
     name==='bucket'||name.endsWith('_bucket')){advancedTools+=count;score+=count*64;}
  if(name.endsWith('_bed')||['chest','furnace','blast_furnace','smoker'].includes(name)){stations+=count;score+=count*32;}
  if(FOOD.has(name)){meals+=count;score+=count*4;}
  if(name==='torch'){torches+=count;score+=count;}
  if(name.endsWith('_wool')){wool+=count;score+=count*8;}
  if(['cobblestone','cobbled_deepslate'].includes(name)){stone+=count;score+=count;}
 }
 if(unknown)reasons.push('carried inventory is not fully known');
 if(enchantments){reasons.push('enchanted equipment');score+=enchantments*64;}
 if(wood>=config.valuableLogs*4)reasons.push('a valuable load of building wood');
 if(armor)reasons.push('armor');if(protectedMetal||copperIngots>=8)reasons.push('mined metal or gems');if(advancedTools)reasons.push('valuable tools or shield');
 if(stations)reasons.push('home equipment');if(meals>=8)reasons.push('a food reserve');if(torches>=16)reasons.push('a lighting reserve');
 if(wool>=3)reasons.push('bed materials');if(stone>=32)reasons.push('a building-stone reserve');
 return {stakes:reasons.length?'valuable':'low',expendable:reasons.length===0,value:Math.min(1000000,score),
  logs,wood,meals,armor,metal,copperIngots,advancedTools,stations,torches,wool,stone,enchantments,reasons};
}

function decide(observation,options={}){
 const config=settings(options),o=observation;
 if(!config.enabled||config.profile==='conservative')return null;
 const aggressive=config.profile==='aggressive';
 const value=o.inventory||{stakes:'valuable',expendable:false,value:0,reasons:['unknown inventory']};
 const risk={enabled:true,profile:config.profile,stakes:value.stakes,expendable:value.expendable===true,
  value:value.value,inventory:value,exit_only:!!o.exitOnly};
 const answer=(mode,reason,engagement=null)=>({mode,reason,engagement,risk,
  allow_burrow_exit:!!o.exitOnly&&value.expendable===true&&['work','fight'].includes(mode)});
 const retain=()=>({...o.base,risk,allow_burrow_exit:false});
 if(o.hostiles===false)return retain();
 if(!o.alive)return answer('cover','Waiting for the actual Minecraft respawn');
 if(!o.footing)return o.enemy?answer('cover','No checked dry footing for a risk-taking action'):retain();
 if(o.activeShelter&&!o.exitOnly)return retain();
 if(!value.expendable){
  if(o.threatCount>0&&o.base?.engagement?.ready!==true)return answer('cover','Protecting '+value.reasons.join(', ')+'; using checked cover');
  return retain();
 }
 if(aggressive&&(!o.insideBounds||!o.knownTime))return answer('cover','The risk-taking time or world bounds are not verified');
 if(aggressive&&o.exitOnly){
  if(!o.knownTime||!o.insideBounds)return answer('cover','The departure time or world bounds are not verified');
  if(o.exitCloseCreeper)return answer('cover','Keeping the burrow closed while a creeper blocks the exit');
  if(o.exitCloseUnsupported)return answer('cover','A nearby unsupported threat blocks the departure');
  // Exposure is a choice, not an attack request. The burrow helper still owns
  // the shell, cap, real dirt, headroom and landing checks during departure.
  if(o.exitClear===true)return answer('work','Little carried to lose; leaving cover while the visible threats are farther away');
 }
 if(!o.enemy){
  if(o.visibleCount>0&&!aggressive)return retain();
  if(o.night&&!o.knownTime)return answer('cover','Time is unknown; retaining the normal shelter checks');
  return answer('work',aggressive&&o.visibleCount>0?'Little carried to lose; continuing work while observed threats are distant':
   o.night?'Little carried to lose and no visible threat; continuing checked night work':'Little carried to lose; continuing useful work');
 }
 if(o.deferred)return answer('cover','The last combat attempt stalled; using the existing bounded reassessment');
 if(!o.insideBounds)return answer('cover','The visible encounter is outside checked world bounds');
 if(o.unsupported)return answer('cover','This nearby threat is outside the supported combat mechanics');
 if(aggressive?(o.threatCount>3||o.hasCreeper&&o.threatCount>1):
    (o.mixedRanged||o.threatCount>(o.hasWeapon&&o.allMelee?2:1)))
  return answer('cover','Too many nearby threats for this carried kit; repositioning or taking cover');
 if(!o.exitOnly&&(!o.approach||!o.withdraw||!o.sameHeight))return answer('cover','The approach or withdrawal terrain is not safely checked');
 const style=o.enemy.name==='creeper'?'creeper':RANGED.has(o.enemy.name)?'ranged':'melee';
 if(style==='creeper'){
  // Exiting a shaft cannot execute the defense helper's withdrawal. Keep its
  // roof closed instead of translating a backoff decision into an ascent.
  if(o.exitOnly)return answer('cover','Keeping the burrow closed while a creeper blocks the exit');
  if(!o.hasWeapon||o.charged||o.nearHome||o.cave||o.distance>4.5)return answer('cover','Keeping explosive combat away from homes and unsupported loadouts');
 }else if(style==='ranged'){
  const reach=aggressive?12:o.hasWeapon?(o.shield?9:6):3;
  if(o.distance>reach)return answer('cover','The ranged attacker is beyond this kit’s checked engagement distance');
 }else if(o.distance>(aggressive?12:o.hasWeapon?8:4.5))return answer('cover','The attacker is beyond the bounded close-combat approach');
 return answer('fight','Little carried to lose; '+(o.hasWeapon?'using the carried weapon':'defending with the actual held item or fists')+' against '+o.enemy.name,
  {enemy:o.enemy,ready:true,style,weapon:o.weapon,unarmed:!o.hasWeapon,shield:!!o.shield,pilotRisk:true,
   expendable:true,withdraw:style==='creeper'&&!!o.fuse});
}

function dryFooting(b){
 const p=point(b.entity?.position);
 if(!p||b.entity.onGround!==true||b.entity.isInWater||b.entity.isInLava||typeof b.blockAt!=='function')return false;
 const x=Math.floor(p.x),y=Math.round(p.y),z=Math.floor(p.z);
 return navigation.standable(b,x,y,z)&&water.cell(b,x,y,z)?.wet===false;
}

function observe(b,context,options,now){
 const t=context.teacher,w=context.world||{},p=point(context.position)||point(b.entity?.position),actual=point(b.entity?.position);
 if(!p||!actual||!Array.isArray(context.visible)||!t?.wilderness)return null;
 const items=b.inventory?.items?.();if(!Array.isArray(items))return null;
 const value=inventoryValue(items,b.inventory.slots||[],options);
 const durable=item=>(item.maxDurability??b.registry?.itemsByName?.[item.name]?.maxDurability??Infinity)-(item.durabilityUsed||0)>3;
 const weapon=WEAPONS.find(name=>items.some(item=>item.name===name&&durable(item)));
 const slots=b.inventory.slots||[],shield=slots[45]?.name==='shield'&&durable(slots[45]);
 const calm=e=>{try{return e.name==='spider'&&b.labPersistentCalmSpider?.(e)===true;}catch{return false;}};
 const visible=context.visible.filter(e=>e?.isValid!==false&&point(e.position)&&!calm(e));
 const aggressive=options.profile==='aggressive';
 const dangerousCreeper=e=>e.name==='creeper'&&(readiness.metadata(b,e,'is_powered')===true||readiness.fuse(b,e));
 const exitLimit=e=>e.name==='creeper'?(dangerousCreeper(e)?12:8):MELEE.has(e.name)||RANGED.has(e.name)?6:12;
 const enemies=visible.filter(e=>{
  const distance=p.distanceTo(e.position);
  if(!aggressive)return distance<(RANGED.has(e.name)?18:12);
  if(e.name==='creeper')return distance<(dangerousCreeper(e)?12:8);
  return MELEE.has(e.name)||RANGED.has(e.name)?distance<=12:distance<12;
 }).sort((a,c)=>p.distanceTo(a.position)-p.distanceTo(c.position));
 const enemy=enemies[0],distance=enemy?p.distanceTo(enemy.position):Infinity,exitOnly=context.exitOnly===true;
 const bounds=w.bounds,inside=position=>Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isFinite)&&
  position.x>bounds[0]+.5&&position.x<bounds[1]-.5&&position.z>bounds[2]+.5&&position.z<bounds[3]-.5;
 const foreign=(t.campPlots||[]).filter(h=>h&&!samePlot(h,t.plot));
 let footing=false,approach=false,withdraw=false;
 try{
  footing=dryFooting(b);
  if(enemy&&footing&&value.expendable&&!t.wilderness.burrow&&!exitOnly){
   const yaw=Math.atan2(-(enemy.position.x-p.x),-(enemy.position.z-p.z)),local=proximity(b,{recovery:false});
   withdraw=local.canWalk(yaw+Math.PI,enemy.name==='creeper'?1.8:.9)===true;
   if(distance<=2.7)approach=true;
   else{
    const goal=enemy.position.plus(p.minus(enemy.position).scaled(2.25/Math.max(distance,.001))).floored();
    approach=inside(goal)&&local.canWalk(yaw,.75)===true&&navigation.route(b,[goal.x+.5,goal.y+.1,goal.z+.5],aggressive?20:12,aggressive?768:512,true,
     {bounds,reversible:true,forbidden:q=>foreign.some(h=>privatePlotCell(q,h))}).reached===true;
   }
  }
 }catch{return null;}
 const time=b.time?.timeOfDay;
 return {inventory:value,base:context.base||{mode:'cover',reason:'No validated baseline encounter decision'},
  hostiles:w.first_night?.hostiles!==false,alive:b.health>0,footing,activeShelter:!!t.wilderness.burrow,exitOnly,
  night:context.night??(!Number.isFinite(time)||time>=12000),knownTime:Number.isFinite(time)&&time>=0&&time<24000,cave:!!context.cave,
  visibleCount:visible.length,threatCount:enemies.length,enemy,distance,hasWeapon:!!weapon,weapon:weapon||b.heldItem?.name||undefined,shield,
  hasCreeper:enemies.some(e=>e.name==='creeper'),
  exitClear:visible.every(e=>p.distanceTo(e.position)>=exitLimit(e)),
  exitCloseCreeper:visible.some(e=>e.name==='creeper'&&p.distanceTo(e.position)<exitLimit(e)),
  exitCloseUnsupported:visible.some(e=>!MELEE.has(e.name)&&!RANGED.has(e.name)&&e.name!=='creeper'&&p.distanceTo(e.position)<12),
  insideBounds:inside(p)&&(!enemy||inside(enemy.position))&&!foreign.some(h=>enemy&&privatePlotCell(enemy.position.floored().toArray(),h)),
  deferred:enemy&&(t.wilderness.defenseDeferred?.get(enemy.id)||0)>now,
  unsupported:enemies.some(e=>!MELEE.has(e.name)&&!RANGED.has(e.name)&&e.name!=='creeper'),
  allMelee:enemies.every(e=>MELEE.has(e.name)),mixedRanged:enemies.length>1&&enemies.some(e=>RANGED.has(e.name)||e.name==='creeper'),
  sameHeight:!enemy||Math.abs(p.y-enemy.position.y)<=1.4,approach,withdraw,
  nearHome:enemy&&[...(t.campPlots||[]),t.plot].filter(Boolean).some(h=>[p,enemy.position].some(v=>Math.hypot(v.x-h.x-.5,v.z-h.z-.5)<12)),
  charged:enemy?.name==='creeper'&&readiness.metadata(b,enemy,'is_powered')===true,
  fuse:enemy?.name==='creeper'&&readiness.fuse(b,enemy)};
}

function attach(b,{settings:getSettings=()=>DEFAULTS,clock=Date.now}={}){
 if(typeof getSettings!=='function'||typeof clock!=='function')throw Error('Pilot risk policy needs settings and a clock');
 const record={last:null};
 const assess=context=>{
  const config=settings(getSettings());
  if(!config.enabled||config.profile==='conservative'){record.last={enabled:config.enabled,profile:config.profile,mode:'baseline'};return null;}
  const o=observe(b,context,config,clock()),result=o?decide(o,config):null;
  record.last=result?{...result.risk,mode:result.mode,reason:result.reason,allow_burrow_exit:result.allow_burrow_exit}:
   {enabled:true,profile:config.profile,mode:'baseline',reason:'Required live observations are unavailable'};
  return result;
 };
 b.labPersistentRisk=assess;
 const api={assess,report:()=>record.last};tracked.set(b,api);return api;
}
const report=b=>tracked.get(b)?.report()||null;
module.exports={attach,report,decide,inventoryValue,settings,dryFooting,DEFAULTS};
