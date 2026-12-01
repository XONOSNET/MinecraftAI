'use strict';
// Resident-local contextual learning. Only executed work and observed inventory
// enter the estimates. Route arrival by itself is never a resource success.
const LOG=/_log$/;
const patch=p=>Math.floor(p[0]/16)+','+Math.floor(p[2]/16);
const logs=b=>b.inventory.items().filter(i=>LOG.test(i.name)).reduce((n,i)=>n+i.count,0);
function memory(t){return t.pilotGatherMemory??={version:1,updates:0,patches:{},recent:[],active:null};}
function record(t,episode,now){
 const m=memory(t),reward=Math.max(-16,Math.min(16,episode.logs*2-episode.seconds/30-episode.damage*.5-(episode.death?8:0)-(episode.blocked?3:0)));
 const old=m.patches[episode.patch],weight=old?Math.min(8,old.samples):0;
 m.patches[episode.patch]={samples:weight+1,value:((old?.value||0)*weight+reward)/(weight+1),at:now};
 m.patches=Object.fromEntries(Object.entries(m.patches).sort((a,b)=>b[1].at-a[1].at).slice(0,128));
 m.recent.push({...episode,reward,at:now});m.recent=m.recent.slice(-64);m.updates++;
}
function finish(t,reason,now,death=false){
 const m=memory(t),a=m.active;if(!a)return;
 m.active=null;
 // Short interruptions provide no evidence that the patch is empty.
 if(a.seconds>=20||a.logs||a.damage||death)
  record(t,{patch:a.patch,logs:a.logs,seconds:a.seconds,damage:a.damage,death,reason},now);
}
function observe(t,b,{now=Date.now(),gathering=false}={}){
 const m=memory(t),a=m.active,p=b.entity.position.toArray(),id=patch(p),count=logs(b);
 if(a){
  a.damage+=Math.max(0,a.health-b.health);a.health=b.health;
  if(gathering&&!b.currentWindow)a.logs+=Math.max(0,count-a.lastLogs);
  if(gathering)a.seconds+=Math.min(2,Math.max(0,(now-a.lastAt)/1000));
  a.lastLogs=count;a.lastAt=now;
  if(!gathering||id!==a.patch)finish(t,gathering?'left_patch':'work_interrupted',now);
 }
 if(gathering&&!m.active)m.active={patch:id,seconds:0,logs:0,damage:0,health:b.health,lastLogs:count,lastAt:now};
}
function death(t,b,now=Date.now()){
 const a=memory(t).active;if(a)a.damage+=Math.max(0,a.health-b.health);
 finish(t,'death',now,true);
}
function blocked(t,goal,now=Date.now()){
 record(t,{patch:patch(goal),logs:0,seconds:0,damage:0,death:false,blocked:true,reason:'checked_route_failed'},now);
}
function penalty(t,goal,now=Date.now()){
 const e=memory(t).patches[patch(goal)];if(!e)return 0;
 // Regrowth/world changes make old failures revisitable; memory never bypasses
 // loaded terrain, reversible routing, bounds, or private-plot checks.
 const freshness=Math.pow(.5,Math.max(0,now-e.at)/1800000);
 return -Math.max(-12,Math.min(12,e.value))*2*freshness;
}
function report(t){const m=memory(t);return {kind:'experience_based_patch_memory',updates:m.updates,
 remembered_patches:Object.keys(m.patches).length,last_outcome:m.recent.at(-1)||null,
 active:m.active?{patch:m.active.patch,logs:m.active.logs,seconds:Math.floor(m.active.seconds)}:null};}
module.exports={memory,observe,finish,death,blocked,penalty,report};
