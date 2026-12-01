'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function dashboard(){
 const html=fs.readFileSync(path.join(__dirname,'../pilot/dashboard.html'),'utf8'),elements=new Map(),requests=[];
 for(const match of html.matchAll(/id="([^"]+)"/g))elements.set(match[1],{value:'',checked:false,disabled:false,textContent:'',children:[],
  replaceChildren(...children){this.children=children;},append(child){this.children.push(child);}});
 for(const [id,value] of [['viewer','Viewer_2'],['camera-distance','8'],['camera-height','7'],['risk-profile','adaptive'],['risk-logs','16']])elements.get(id).value=value;
 const get=id=>elements.get(id);
 const context={document:{getElementById:get,createElement:()=>({})},setInterval(){},fetch:async(url,options)=>{
  if(url==='/status')return {ok:true,json:async()=>({state:{},events:[],risk:{settings:{}}})};
  requests.push({url,payload:JSON.parse(options.body)});return {ok:true,json:async()=>({message:'Viewer updated'})};
 }};
 vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);
 return {get,requests,context};
}

test('Over shoulder restores the preset through the existing endpoint and preserves viewer preferences',async()=>{
 const f=dashboard();f.get('night-vision').checked=false;
 await f.get('watch').onclick();
 assert.deepEqual(f.requests,[{url:'/camera/start',payload:{player:'Viewer_2',distance:3,height:3,night_vision:false}}]);
 assert.equal(f.get('camera-distance').value,3);assert.equal(f.get('camera-height').value,3);
 assert.match(f.get('camera-status').textContent,/Over shoulder requested/);
});

test('custom framing applies without resetting distance, height, viewer or brightness',async()=>{
 const f=dashboard();f.get('night-vision').checked=true;
 await f.get('camera-apply').onclick();
 assert.deepEqual(f.requests,[{url:'/camera/start',payload:{player:'Viewer_2',distance:8,height:7,night_vision:true}}]);
 assert.equal(f.get('camera-distance').value,'8');assert.equal(f.get('camera-height').value,'7');
 await f.get('unwatch').onclick();
 assert.deepEqual(f.requests[1],{url:'/camera/stop',payload:{player:'Viewer_2'}});
 assert.equal(f.requests.some(r=>r.url.startsWith('/control/')),false);
});

test('camera actions serialize while pending and surface a rejected request without sticking controls',async()=>{
 const f=dashboard();let finish;
 f.context.fetch=async()=>new Promise(resolve=>{finish=()=>resolve({ok:false,json:async()=>({error:'Join Minecraft first'})});});
 const pending=f.get('camera-apply').onclick();
 for(const id of ['watch','camera-apply','unwatch'])assert.equal(f.get(id).disabled,true);
 await f.get('watch').onclick();assert.equal(f.get('camera-distance').value,'8','a blocked click cannot reset current settings');
 finish();await pending;
 assert.equal(f.get('camera-status').textContent,'Join Minecraft first');
 for(const id of ['watch','camera-apply','unwatch'])assert.equal(f.get(id).disabled,false);
});
