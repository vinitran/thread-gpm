import test from 'node:test';import assert from 'node:assert/strict';import {installNativePointer} from '../extension/pointer-input.js';
function fixture(){let active=true;const events=[],waits=[],target={center:{x:130,y:180},scrollPoint:{x:200,y:200},inView:true,disabled:false,covered:false,scrollTop:0};const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,p){events.push(p);}},scripting:{async executeScript({func}){return [{frameId:0,result:func.name==='pointerTarget'?structuredClone(target):{__input:{kind:'click',token:'fixture'},result:{clicked:true}}}];}}};
 installNativePointer(api,{shouldContinue:()=>active,random:()=>0,wait:async ms=>waits.push(ms)});return {api,events,waits,target,stop(){active=false;}};
}
test('click moves through intermediate coordinates before press/release and returns result only after clicking',async()=>{
 const f=fixture();function replyAction(){};const result=await f.api.scripting.executeScript({target:{tabId:1},func:replyAction,args:['prepare',{}]});assert.equal(result[0].result.clicked,true);
 assert.ok(f.events.slice(0,10).every(e=>e.type==='mouseMoved'));assert.deepEqual(f.events.filter(e=>e.type!=='mouseMoved').map(e=>e.type),['mousePressed','mouseReleased']);assert.ok(f.waits.reduce((a,b)=>a+b,0)>=750);
});
test('blocked, disabled or stopped targets never receive mouse-down',async()=>{
 for(const mode of ['covered','disabled','stopped']){const f=fixture();if(mode==='stopped')f.stop();else f.target[mode]=true;await assert.rejects(()=>f.api.pointer.click({tabId:1},{token:'fixture'}));assert.equal(f.events.some(e=>e.type==='mousePressed'),false);}
});
test('Stop during movement prevents clicking, while Stop after down still releases the button',async()=>{
 let active=true;const events=[];const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,e){events.push(e.type);if(e.type==='mousePressed')active=false;}},scripting:{async executeScript(){return [{result:{center:{x:20,y:20},inView:true}}];}}};
 installNativePointer(api,{shouldContinue:()=>active,random:()=>0,wait:async()=>{}});await assert.rejects(()=>api.pointer.click({tabId:1},{x:20,y:20}),/Đã dừng/);assert.deepEqual(events.slice(-2),['mousePressed','mouseReleased']);
});

test('Stop in the middle of moving the pointer cancels before mouse-down',async()=>{
 let active=true;const events=[];const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,e){events.push(e.type);}},scripting:{async executeScript(){return [];}}};
 installNativePointer(api,{shouldContinue:()=>active,wait:async()=>{active=false;}});await assert.rejects(()=>api.pointer.click({tabId:1},{x:20,y:20}),/Đã dừng/);assert.deepEqual(events,['mouseMoved']);
});

test('scroll emits paced mouse-wheel events and mouse movement instead of changing DOM scroll positions',async()=>{
 const events=[];const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,e){events.push(e);}},scripting:{async executeScript({func}){return [{frameId:0,result:func.name==='pointerTarget'?{scrollPoint:{x:100,y:200},scrollTop:0}:{__input:{kind:'wheel',token:'fixture',deltaY:360},result:{scrolled:true}}}];}}};
 installNativePointer(api,{random:()=>0,wait:async()=>{}});function autoPage(){};assert.equal((await api.scripting.executeScript({target:{tabId:1},func:autoPage,args:['scroll']}))[0].result.scrolled,true);
 assert.ok(events.slice(0,10).every(e=>e.type==='mouseMoved'));const wheel=events.filter(e=>e.type==='mouseWheel');assert.equal(wheel.length,16);assert.ok(Math.abs(wheel.reduce((sum,e)=>sum+e.deltaY,0)-360)<1e-9);assert.ok(wheel.every(e=>e.deltaY>0));assert.ok(wheel.every(e=>e.deltaX===0));
});

test('feed wheel rechecks the target after moving and stops if another pane covers it',async()=>{
 const events=[],point={x:300,y:200};let reads=0;
 const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,p){events.push(p);}},scripting:{async executeScript({func}){return [{frameId:0,result:func.name==='pointerTarget'?{scrollPoint:++reads===1?point:null,scrollTop:0,scrollMax:1000}:{__input:{kind:'wheel',token:'feed',deltaY:300,exactScroller:true},result:{}}}];}}};
 installNativePointer(api,{random:()=>0,wait:async()=>{}});function autoPage(){};
 await api.scripting.executeScript({target:{tabId:1},func:autoPage,args:['scroll']});
 assert.ok(events.some(e=>e.type==='mouseMoved'));assert.equal(events.some(e=>e.type==='mouseWheel'),false);
});

test('moves take longer for far or small targets and follow a curve, ending exactly on the point',async()=>{
 async function moveTime(from,to,size){
  const events=[],waits=[];let reads=0;
  const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,p){events.push(p);}},scripting:{async executeScript({func}){return [{frameId:0,result:{center:to,point:to,size,viewport:{width:2000,height:2000},inView:true}}];}}};
  installNativePointer(api,{random:()=>.5,wait:async ms=>waits.push(ms)});
  await api.pointer.click({tabId:1},from);events.length=0;waits.length=0;
  await api.pointer.click({tabId:1},{token:'t'});
  const moves=events.filter(e=>e.type==='mouseMoved');
  return {moves,time:waits.slice(0,moves.length).reduce((a,b)=>a+b,0)};
 }
 const near=await moveTime({x:100,y:100},{x:150,y:100},40),far=await moveTime({x:100,y:100},{x:1500,y:100},40),small=await moveTime({x:100,y:100},{x:1500,y:100},8);
 assert.ok(far.time>near.time*1.8);assert.ok(small.time>far.time);
 assert.deepEqual({x:far.moves.at(-1).x,y:far.moves.at(-1).y},{x:1500,y:100});
 assert.ok(far.moves.length>=8&&far.moves.length<=80);
});
test('click presses the aimed spot inside the target, or the centre when that spot is not the target',async()=>{
 for(const point of [{x:140,y:175},undefined]){
  const events=[],aims=[];
  const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,p){events.push(p);}},scripting:{async executeScript({func,args}){aims.push(args[3]);return [{frameId:0,result:{center:{x:130,y:180},...(point?{point}:{}),size:40,viewport:{width:800,height:600},inView:true}}];}}};
  installNativePointer(api,{wait:async()=>{}});
  await api.pointer.click({tabId:1},{token:'t'});
  const down=events.find(e=>e.type==='mousePressed');
  assert.deepEqual({x:down.x,y:down.y},point||{x:130,y:180});
  assert.ok(aims.every(a=>a&&Math.abs(a.x)<=.3&&Math.abs(a.y)<=.3));
  assert.equal(new Set(aims.map(a=>JSON.stringify(a))).size,1);
 }
});

test('a long reach lands near the target first, then corrects onto it; wheel deltas are whole pixels',async()=>{
 const events=[];
 const api={debugger:{async attach(){},async detach(){},async sendCommand(t,m,p){events.push(p);}},scripting:{async executeScript(){return [{frameId:0,result:{center:{x:900,y:500},point:{x:900,y:500},size:40,viewport:{width:1200,height:800},inView:true}}];}}};
 installNativePointer(api,{random:()=>.1,wait:async()=>{}});
 await api.pointer.click({tabId:1},{x:100,y:100});events.length=0;
 await api.pointer.click({tabId:1},{token:'t'});
 const moves=events.filter(e=>e.type==='mouseMoved').map(e=>Math.hypot(e.x-900,e.y-500));
 // Distance to the target falls, stalls near it (landing short), then reaches zero.
 assert.equal(moves.at(-1),0);assert.ok(moves.some(d=>d>5&&d<80));
 assert.ok(moves.every(d=>d<1000));
 const wheelEvents=[];const wapi={debugger:{async attach(){},async detach(){},async sendCommand(t,m,p){wheelEvents.push(p);}},scripting:{async executeScript({func}){return [{frameId:0,result:func.name==='pointerTarget'?{scrollPoint:{x:100,y:200},scrollTop:0}:{__input:{kind:'wheel',token:'w',deltaY:333.7},result:{}}}];}}};
 installNativePointer(wapi,{random:Math.random,wait:async()=>{}});function autoPage(){};
 await wapi.scripting.executeScript({target:{tabId:1},func:autoPage,args:['scroll']});
 const deltas=wheelEvents.filter(e=>e.type==='mouseWheel').map(e=>e.deltaY);
 assert.ok(deltas.every(Number.isInteger));assert.ok(Math.abs(deltas.reduce((a,b)=>a+b,0)-333.7)<=1);
});
