// Risk policy shared by the survival planner and emergency refuge builder.
const combat=require('./combat');
const WEAPONS=new Set(['wooden','stone','iron','golden','diamond','netherite'].flatMap(m=>[m+'_sword',m+'_axe']));
const HOSTILES=new Set(['zombie','zombie_villager','husk','drowned','skeleton','stray','bogged','creeper','spider','cave_spider','witch','pillager','vindicator','silverfish','endermite','phantom']);
function neutralSpider(b,e,standing=b.entity.position){
 // The continuing pilot may supply a versioned native observation. Without
 // that explicit opt-in, production retains its existing conservative rule.
 if(e.name!=='spider'||typeof b.labPersistentNeutralSpider!=='function')return false;
 try{return b.labPersistentNeutralSpider(e,standing)===true;}catch{return false;}
}
function calmSpider(b,e){
 if(e.name!=='spider')return false;
 if(typeof b.labPersistentCalmSpider!=='function')return neutralSpider(b,e);
 try{return b.labPersistentCalmSpider(e)===true;}catch{return false;}
}
function hostile(b,e){
 if(calmSpider(b,e))return false;
 if(e.name!=='enderman')return HOSTILES.has(e.name);
 // Endermen are neutral until provoked. Default/omitted metadata is false;
 // a known angry or staring state must still trigger the normal risk policy.
 const keys=b.registry?.entitiesByName?.enderman?.metadataKeys||[];
 return ['creepy','stared_at'].some(name=>{const i=keys.indexOf(name);return i>=0&&(e.metadata?.[i]===true||e.metadata?.[i]===1);});
}
function equipped(b){
 const weapon=(b.inventory?.items?.()||[]).some(i=>WEAPONS.has(i.name));
 const armor=[5,6,7,8].some(i=>/_(helmet|chestplate|leggings|boots)$/.test(b.inventory?.slots?.[i]?.name||''));
 return weapon&&armor;
}
function threats(b){return Object.values(b.entities||{}).filter(e=>{
 if(e.isValid===false||!hostile(b,e)||!(e.position?.distanceTo(b.entity.position)<24))return false;
 const key=b.registry?.entitiesByName?.[e.name]?.metadataKeys?.indexOf('health'),hp=key>=0?e.metadata?.[key]:undefined;
 return hp!==0&&combat.visible(b,e);
});}
function danger(b){const time=b.time?.timeOfDay;return !Number.isFinite(time)||time>=12000||threats(b).length>0;}
function underground(b){
 if(!b.blockAt)return false;
 const p=b.entity.position.floored();
 // Natural overhead mass distinguishes a cave from leaves or a wooden hut.
 let solid=0;
 for(const y of [3,5,8,12,16])if(/^(stone|deepslate|dirt|grass_block|granite|diorite|andesite|tuff|sandstone|red_sandstone)$/.test(b.blockAt(p.offset(0,y,0))?.name||''))solid++;
 return solid>=2;
}
function riskOverride(b,w,t,base,visible,extra={}){
 // Only an explicitly attached continuing resident can choose this tradeoff.
 // All production clients retain the original assessment and thresholds.
 if(typeof b.labPersistentRisk!=='function')return null;
 try{
  const result=b.labPersistentRisk({world:w,teacher:t,base,visible,
   nearby:visible.filter(e=>e.position.distanceTo(extra.position||b.entity.position)<18),
   night:base.night,cave:base.underground,...extra});
  if(!result||!['work','fight','cover'].includes(result.mode)||typeof result.reason!=='string'||
     result.risk?.enabled!==true)return null;
  if(result.mode==='fight'&&(!result.engagement?.pilotRisk||!result.engagement.ready||
     !visible.includes(result.engagement.enemy)))return null;
  return result;
 }catch{return null;}
}
function assess(b,w,t=null){
 const time=b.time?.timeOfDay,night=!Number.isFinite(time)||time>=12000,cave=underground(b);
 const visible=threats(b),nearby=visible.filter(e=>e.position.distanceTo(b.entity.position)<( /^(skeleton|stray|bogged|pillager)$/.test(e.name)?18:12));
 const weapon=(b.inventory?.items?.()||[]).some(i=>WEAPONS.has(i.name)),armor=[5,6,7,8].filter(i=>/_(helmet|chestplate|leggings|boots)$/.test(b.inventory?.slots?.[i]?.name||'')).length;
 const capacity=(1.5+(weapon?1:0)+armor*.5)*Math.min(1,(b.health??20)/18);
 const pressure=nearby.reduce((s,e)=>s+(e.name==='enderman'?3:/^(skeleton|stray|bogged|pillager|witch|vindicator|creeper)$/.test(e.name)?2:1),0);
 const overwhelmed=nearby.length>0&&((b.health??20)<12||pressure>capacity);
 const finish=result=>({...result,...(riskOverride(b,w,t,result,visible)||{})});
 let mode='work',reason='No immediate hostile encounter';
 if(w.first_night?.hostiles){
  const engagement=require('./combat_readiness').assess(b,t,w,visible.sort((a,c)=>a.position.distanceTo(b.entity.position)-c.position.distanceTo(b.entity.position)));
  if(engagement)return finish({mode:engagement.ready?'fight':'cover',reason:engagement.reason,engagement,underground:cave,night,enemies:nearby.length,pressure,capacity});
  // The survival defense specialist does not implement creeper combat. Never
  // label one manageable and then fall through to gathering without defending.
  if(nearby.some(e=>e.name==='creeper')){mode='cover';reason='Creeper nearby: disengage and seek cover; explosive combat is not supported';}
  else if(overwhelmed){mode='cover';reason='Outmatched: '+nearby.length+' nearby hostile(s), threat '+pressure+' versus capacity '+capacity.toFixed(1);}
  else if(night&&!cave&&!equipped(b)){mode='cover';reason='Unprotected on the surface at night';}
  else if(nearby.length){mode='fight';reason=(cave?'Underground':'Daytime')+' encounter is manageable';}
 }
 return finish({mode,reason,underground:cave,night,enemies:nearby.length,pressure,capacity});
}
function wantsCover(b,w,t){return assess(b,w,t).mode==='cover';}
module.exports={equipped,threats,danger,underground,assess,wantsCover,neutralSpider,calmSpider,riskOverride};
