// Pure DOM inspection, shared by CDP and the managed Chrome extension.
// `aim`: where to press inside the target, as a fraction of its size from the centre ({x:.1,y:-.05}).
export function pointerTarget(token,exactScroller=false,preferredPoint,aim){
 const e=document.querySelector('[data-hoanxu-pointer="'+token+'"]');if(!e||!e.isConnected)throw Error('Mục tiêu chuột không còn trên trang.');
 const r=e.getBoundingClientRect(),style=getComputedStyle(e);
 if(!r.width||!r.height||style.visibility==='hidden'||style.display==='none')throw Error('Mục tiêu chuột đang ẩn.');
 const viewport={width:innerWidth,height:innerHeight},center={x:(r.left+r.right)/2,y:(r.top+r.bottom)/2};
 if(exactScroller){
  const region=document.querySelector('[data-hoanxu-scroll-region="'+token+'"]');
  const root=document.scrollingElement,box=region===root?{left:0,right:innerWidth,top:0,bottom:innerHeight}:region?.getBoundingClientRect();
  const scrollMax=Math.max(0,e.scrollHeight-e.clientHeight);
  if(!scrollMax||e!==root&&!/^(auto|scroll|overlay)$/.test(style.overflowY))return {scrollPoint:null,scrollTop:e.scrollTop,scrollMax};
  const left=Math.max(0,box?.left??0),right=Math.min(innerWidth,box?.right??0),top=Math.max(0,box?.top??0),bottom=Math.min(innerHeight,box?.bottom??0);
  const accepts=({x,y})=>{
   if(!region||!e.contains(region)||x<=left||x>=right||y<=top||y>=bottom)return false;
   const hit=document.elementFromPoint(x,y);
   if(!hit||!region.contains(hit)||hit.closest('aside,nav,[role="complementary"],[role="navigation"],[role="dialog"],[role="menu"],[aria-modal="true"]'))return false;
   // Do not send a wheel event over a nested scrolling area or an overlapping column.
   for(let n=hit;n&&n!==e;n=n.parentElement){
    const overflow=getComputedStyle(n).overflowY;
    if(/^(auto|scroll|overlay)$/.test(overflow)&&n.scrollHeight>n.clientHeight+1)return false;
   }
   return true;
  };
  const points=preferredPoint?[preferredPoint]:[.5,.35,.65,.2,.8].flatMap(x=>[.5,.35,.65,.2,.8].map(y=>({x:left+(right-left)*x,y:top+(bottom-top)*y})));
  return {scrollPoint:points.find(accepts)||null,scrollTop:e.scrollTop,scrollMax};
 }
 let scroll=e;while(scroll&&scroll!==document.body){const s=getComputedStyle(scroll);if(scroll.clientHeight>100&&scroll.scrollHeight>scroll.clientHeight+20&&/auto|scroll/.test(s.overflowY))break;scroll=scroll.parentElement;}
 scroll=scroll&&scroll!==document.body?scroll:document.scrollingElement;
 const sr=scroll===document.scrollingElement?{left:0,top:0,right:innerWidth,bottom:innerHeight}:scroll.getBoundingClientRect();
 const box={left:Math.max(0,sr.left),top:Math.max(0,sr.top),right:Math.min(innerWidth,sr.right),bottom:Math.min(innerHeight,sr.bottom)};
 const inView=center.x>Math.max(0,box.left)&&center.x<Math.min(innerWidth,box.right)&&center.y>Math.max(0,box.top)&&center.y<Math.min(innerHeight,box.bottom);
 const hit=inView?document.elementFromPoint(center.x,center.y):null;
 // A person presses near the centre, not on its exact pixel; fall back to the centre if that spot is not the target.
 let point=center;
 if(aim&&inView){const p={x:center.x+aim.x*r.width,y:center.y+aim.y*r.height},h=p.x>box.left&&p.x<box.right&&p.y>box.top&&p.y<box.bottom?document.elementFromPoint(p.x,p.y):null;if(h&&(h===e||e.contains(h)))point=p;}
 return {center,point,size:Math.min(r.width,r.height),viewport,inView,covered:!!hit&&hit!==e&&!e.contains(hit),disabled:e.disabled||e.getAttribute('aria-disabled')==='true',scrollTop:scroll?.scrollTop||0,scrollPoint:{x:(box.left+box.right)/2,y:(box.top+box.bottom)/2},scrollCenterY:(box.top+box.bottom)/2};
}
export function installNativePointer(api,{shouldContinue=()=>true,random=Math.random,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 const execute=api.scripting.executeScript.bind(api.scripting),attach=api.debugger.attach.bind(api.debugger),detach=api.debugger.detach.bind(api.debugger),attached=new Set(),positions=new Map();
 api.debugger.attach=async target=>{if(!attached.has(target.tabId)){await attach(target,'1.3');attached.add(target.tabId);}};
 api.debugger.detach=async target=>{try{return await detach(target);}finally{attached.delete(target.tabId);}};
 api.debugger.onDetach?.addListener(target=>attached.delete(target.tabId));
 const active=()=>{if(!shouldContinue())throw Error('Đã dừng · hủy thao tác chuột.');};
 const send=async(id,params)=>{active();await api.debugger.attach({tabId:id});active();await api.debugger.sendCommand({tabId:id},'Input.dispatchMouseEvent',params);};
 const pause=async ms=>{let left=ms;while(left>0){active();const part=Math.min(100,left);await wait(part);left-=part;}active();};
 const read=async(id,token,exactScroller=false,point,aim)=>{active();const result=(await execute({target:{tabId:id},func:pointerTarget,args:exactScroller?[token,true,...(point?[point]:[])]:aim?[token,false,null,aim]:[token]}))[0]?.result;if(!result)throw Error('Không đọc được vị trí mục tiêu chuột.');return result;};
 // Roughly normal from the injected uniform source (sum of four), so tests with a fixed `random` stay exact.
 const gauss=()=>(random()+random()+random()+random()-2)*Math.sqrt(3);
 // Minimum-jerk easing: starts and ends at rest, fastest in the middle.
 const smooth=u=>u**3*(10+u*(-15+6*u));
 /**
  * One stroke along a slightly curved path. Time follows Fitts' law: 100 + 95·log2(1 + distance / size) ms, ±10%,
  * so a far or small target takes longer. The path bows up to 8% of the distance away from the straight line,
  * the hand trembles by under a pixel, and events come at uneven gaps, as a real mouse reports them.
  */
 async function stroke(id,from,to,size,fit){
  const dx=to.x-from.x,dy=to.y-from.y,distance=Math.hypot(dx,dy);if(distance<1)return;
  const duration=(100+95*Math.log2(1+distance/Math.max(8,size)))*(.9+random()*.2),bend=(random()*2-1)*.08;
  const steps=Math.max(4,Math.min(40,Math.round(duration/16))),tremor=Math.min(1,distance/200)*.5;
  const gaps=Array.from({length:steps},()=>.75+random()*.5),total=gaps.reduce((a,b)=>a+b,0);
  for(let i=1;i<=steps;i++){
   const t=smooth(i/steps),off=4*bend*t*(1-t);
   const p=i===steps?to:fit({x:from.x+dx*t-dy*off+tremor*gauss(),y:from.y+dy*t+dx*off+tremor*gauss()});
   await send(id,{type:'mouseMoved',x:p.x,y:p.y});await pause(duration*gaps[i-1]/total);
  }
 }
 /**
  * Moves to `point`. A long reach is usually a fast primary stroke aimed at the general area, landing a little
  * short (sometimes past) and to the side, then a short corrective stroke onto the target.
  */
 async function move(id,point,{size=30,viewport}={}){
  const fit=p=>({x:Math.max(1,viewport?Math.min(viewport.width-1,p.x):p.x),y:Math.max(1,viewport?Math.min(viewport.height-1,p.y):p.y)});
  let start=positions.get(id);
  if(!start){const angle=random()*Math.PI*2,radius=150+random()*250;start={x:point.x+Math.cos(angle)*radius,y:point.y+Math.sin(angle)*radius};}
  start=fit(start);
  const dx=point.x-start.x,dy=point.y-start.y,distance=Math.hypot(dx,dy);
  if(distance>Math.max(120,size*3)&&random()<.7){
   const along=distance*(random()<.75?-(.02+random()*.06):.01+random()*.04),side=(random()*2-1)*Math.min(size*.5,distance*.02);
   const landing=fit({x:point.x+dx/distance*along-dy/distance*side,y:point.y+dy/distance*along+dx/distance*side});
   await stroke(id,start,landing,Math.max(size,distance*.1),fit);await pause(30+random()*60);
   await stroke(id,landing,point,size,fit);
  }else await stroke(id,start,point,size,fit);
  positions.set(id,point);
 }
 async function wheel(id,point,deltaY,exactToken){
  if(!point||Math.abs(deltaY)<=0.5)return;
  await move(id,point);let remaining=deltaY;
  while(Math.abs(remaining)>0.5){
   let available=Infinity;
   if(exactToken){
    const t=await read(id,exactToken,true,point);if(!t.scrollPoint)return;
    available=remaining>0?t.scrollMax-t.scrollTop:t.scrollTop;
    if(available<=0.5)return;
   }
   const delta=Math.sign(remaining)*Math.min(Math.abs(remaining),90+random()*70,available);
   // One flick is several small wheel events that speed up and slow down, as from a trackpad.
   // Whole-pixel deltas, like the wheel events a browser receives.
   const whole=Math.round(delta),parts=4+Math.floor(random()*5);let sent=0;
   for(let i=1;i<=parts;i++){const part=Math.round(whole*smooth(i/parts))-sent;if(part){await send(id,{type:'mouseWheel',...point,deltaX:0,deltaY:part});sent+=part;}if(i<parts)await pause(12+random()*10);}
   remaining-=whole||delta;await pause(140+random()*140);
  }
 }
 async function reveal(id,token,aim){
  for(let i=0;i<12;i++){const target=await read(id,token,false,undefined,aim);if(target.inView)return target;
   const delta=Math.max(-400,Math.min(400,target.center.y-target.scrollCenterY));if(Math.abs(delta)<1)throw Error('Mục tiêu nằm ngoài vùng chuột có thể thao tác.');
   await wheel(id,target.scrollPoint,delta);await pause(180);
  }
  throw Error('Chưa cuộn được đến mục tiêu chuột.');
 }
 async function click(id,point){
  // One spot per click, kept while the target is re-read: up to 30% of its size from the centre.
  const aim=point.token?{x:Math.max(-.3,Math.min(.3,.12*gauss())),y:Math.max(-.3,Math.min(.3,.12*gauss()))}:null;
  const at=t=>t.point||t.center,near=t=>({size:t.size,viewport:t.viewport});
  let target=point.token?await reveal(id,point.token,aim):null;await move(id,target?at(target):point,target?near(target):{});await pause(220+random()*220);
  if(point.token){target=await read(id,point.token,false,undefined,aim);if(!target.inView||target.covered||target.disabled)throw Error('Mục tiêu chuột đã thay đổi, bị che hoặc chưa khả dụng.');const previous=positions.get(id);if(previous&&Math.hypot(previous.x-at(target).x,previous.y-at(target).y)>4){await move(id,at(target),near(target));await pause(150);const fresh=await read(id,point.token,false,undefined,aim);if(!fresh.inView||fresh.covered||fresh.disabled||Math.hypot(fresh.center.x-target.center.x,fresh.center.y-target.center.y)>4)throw Error('Mục tiêu chuột chưa ổn định.');target=fresh;}
   // Usually already there; if the spot shifted, glide to it instead of jumping.
   await move(id,at(target),near(target));}
  const location=target?at(target):point;await send(id,{type:'mousePressed',...location,button:'left',clickCount:1});
  // Complete mouse-up even when Stop arrives after mouse-down; never leave a button held.
  await wait(Math.round(Math.max(55,Math.min(200,95*Math.exp(.25*gauss())))));await api.debugger.sendCommand({tabId:id},'Input.dispatchMouseEvent',{type:'mouseReleased',...location,button:'left',clickCount:1});await pause(200+random()*200);
 }
 async function perform(id,input){
  for(const step of Array.isArray(input)?input:[input]){
   active();if(step.kind==='click')await click(id,{token:step.token});else if(step.kind==='reveal')await reveal(id,step.token);
   else if(step.kind==='wheel'){const t=await read(id,step.token,step.exactScroller);await wheel(id,t.scrollPoint,step.top===undefined?step.deltaY:step.top-t.scrollTop,step.exactScroller?step.token:undefined);}
   else throw Error('Thao tác chuột không hợp lệ.');
   if(step.pauseMs)await pause(step.pauseMs);
  }
 }
 api.scripting.executeScript=async options=>{
  const args=[...(options.args||[])],name=options.func.name;
  if(name==='replyAction')args[1]={...args[1],__nativeInput:true};
  if(name==='autoPage')args[1]={...args[1],__nativeInput:true};
  if(name==='engagementPage')args[0]={...args[0],__nativeInput:true};
  for(let attempt=0;attempt<3;attempt++){
   const frames=await execute({...options,args}),frame=frames.find(f=>f.frameId===0)||frames[0],value=frame?.result;
   if(!value?.__input)return frames;
   await perform(options.target.tabId,value.__input);
   if(value.__rerun){if(name==='replyAction')args[1].__pointerReady=true;continue;}frame.result=value.result;return frames;
  }
  throw Error('Mục tiêu chuột vẫn chưa ổn định.');
 };
 api.pointer={click:(target,point)=>click(target.tabId,point)};return api;
}
