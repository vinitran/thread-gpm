import {MIN_SCORE} from './ai.js';
import {QUALITY_DEFAULTS,screenPosts,droppedSummary,authorBlock,authorFromURL,mergeAuthorMemory,pruneAuthorMemory,REASONS} from './post-quality.js';
const COMMENT_REST_MIN=120,COMMENT_REST_MAX=180;
const LEGACY_TOPICS='mua sắm, mua đồ, mua quà, shopping, shopee, săn sale, đồ ăn, ăn gì, đặt đồ ăn, quán ăn, nhà hàng, trà sữa, thời trang, quần áo, outfit, phối đồ, váy, giày, túi xách';
export const AUTO_DEFAULTS={minRestSeconds:COMMENT_REST_MIN,maxRestSeconds:COMMENT_REST_MAX,searchDelaySeconds:30,stepSeconds:2,idleScroll:true,tagHoanxu:false,typingDelayMs:60,...QUALITY_DEFAULTS,keywords:'mua sắm online, hỏi mua đồ, xin review, đánh giá sản phẩm, so sánh sản phẩm, săn sale, mã giảm giá, voucher, freeship, giỏ hàng, chốt đơn, shopee, sàn S, tiktok shop, tíc tóc, lazada, mua quà, đồ gia dụng, đồ dùng học tập, phụ kiện điện thoại, mỹ phẩm, skincare, quần áo, thời trang, outfit, váy, giày, túi xách, đồ ăn đặt online'};
export function autoConfig(input={}){
 const c={...AUTO_DEFAULTS,...input};if(c.keywords===LEGACY_TOPICS)c.keywords=AUTO_DEFAULTS.keywords;delete c.followBeforeComment;delete c.maxComments;delete c.minMinutes;delete c.maxMinutes;
 delete c.restAverageSeconds;c.minRestSeconds=COMMENT_REST_MIN;c.maxRestSeconds=COMMENT_REST_MAX;
 for(const [key,min,max] of [['searchDelaySeconds',1,180],['stepSeconds',.5,10],['typingDelayMs',0,500],['minPromotionLikes',0,100000],['minPromotionReplies',0,10000],['maxPostAgeHours',1,720]])if(!Number.isFinite(c[key])||c[key]<min||c[key]>max)throw Error('Cấu hình tự động không hợp lệ: '+key);
 if(typeof c.tagHoanxu!=='boolean')throw Error('Tùy chọn tag không hợp lệ.');
 if(typeof c.idleScroll!=='boolean')throw Error('Chế độ cuộn khi nghỉ không hợp lệ.');
 if(c.idleEngagement!==undefined&&typeof c.idleEngagement!=='boolean')throw Error('Chế độ Thả tim khi nghỉ không hợp lệ.');
 if(c.maxRestSeconds<c.minRestSeconds||typeof c.keywords!=='string'||!c.keywords.trim()||c.keywords.length>1000)throw Error('Kiểm tra khoảng nghỉ và từ khóa.');
 return c;
}
export function eligible(post,config,self,history,receipts){
 return !!post.url&&!!post.author&&post.author!==self&&!history[post.url]&&!receipts[post.url];
}
export function searchWaitMs(seconds,random=Math.random){return Math.round(Math.max(1,Math.min(180,seconds*(.7+random()*.6)))*1000);}
export const CYCLE_ACTIVE_MS=3*60*60*1000;
export const CYCLE_REST_MS=3*60*60*1000;
// Mỗi chu kỳ 3 giờ chọn ngẫu nhiên 5–7 lượt giới thiệu; mỗi lượt kèm 1–2 trả lời thông thường.
export const PROMOTIONS_MIN=5,PROMOTIONS_MAX=7;
export function promotionsForCycle(random=Math.random){return PROMOTIONS_MIN+Math.min(PROMOTIONS_MAX-PROMOTIONS_MIN,Math.floor(random()*(PROMOTIONS_MAX-PROMOTIONS_MIN+1)));}
export function createCommentCycle(now,random=Math.random){
 const promotions=promotionsForCycle(random),slots=[],groupMs=CYCLE_ACTIVE_MS/promotions;
 for(let group=0;group<promotions;group++){
  const replies=1+Math.min(1,Math.floor(random()*2));
  for(let i=0;i<=replies;i++)slots.push({kind:i===0?'promotion':'regular',at:Math.round(now+group*groupMs+(i+.08+random()*.35)*groupMs/(replies+1))});
 }
 for(let i=0;i<slots.length;i++)slots[i].expiresAt=slots[i+1]?.at||now+CYCLE_ACTIVE_MS;
 return {version:1,startedAt:now,endsAt:now+CYCLE_ACTIVE_MS,index:0,promotions,slots};
}
export const sessionSendCount=stats=>(stats?.posted||0)+Math.max(stats?.sent||0,stats?.unknown||0);
export class AutoRunner{
 constructor(deps){this.d=deps;this.state=null;this.running=false;this.starting=false;this.stopEpoch=0;}
 async load(){
  if(!this.state){
   this.loading??=this.d.read();this.state=await this.loading||{status:'idle',history:{},events:[]};
   if(this.state.config)this.state.config=autoConfig(this.state.config);
   if(this.state.status==='running'&&!this.state.commentCycle){
    this.state.commentCycle=createCommentCycle(this.d.now(),this.d.random);
    if(this.state.sessionRest)this.state.sessionRest.until=Math.max(this.state.sessionRest.until,this.d.now()+CYCLE_REST_MS);
    else if(this.state.current?.phase==='posting'){this.state.commentCycle.slots[0].attemptedAt=this.d.now();this.state.commentCycle.index=1;}
    else if(!this.state.current&&!this.state.selectionBatch)this.state.nextAt=Math.max(this.d.now()+15000,this.state.commentCycle.slots[0].at);
    this.event('Đã chuyển sang lịch 5–7 bình luận giới thiệu / 3 giờ, xen kẽ trả lời thông thường, nghỉ 3 giờ');await this.save();
   }
   // Phiên đang nghỉ theo lịch cũ (4 giờ) được rút về nghỉ 3 giờ tính từ lúc hết chu kỳ.
   if(this.state.sessionRest&&this.state.commentCycle?.endsAt&&this.state.sessionRest.until>this.state.commentCycle.endsAt+CYCLE_REST_MS){this.state.sessionRest.until=this.state.commentCycle.endsAt+CYCLE_REST_MS;this.state.nextAt=this.state.sessionRest.until;await this.save();}
  }
  return this.state;
 }
 async save(){
  this.state.history=Object.fromEntries(Object.entries(this.state.history||{}).slice(-5000));
  const snapshot=structuredClone(this.state);
  this.saving=(this.saving||Promise.resolve()).catch(()=>{}).then(()=>this.d.write(snapshot));await this.saving;
 }
 event(message){this.state.events=[{time:new Date(this.d.now()).toISOString(),message},...(this.state.events||[])].slice(0,200);}
 async activity(phase,message){
  if(this.state.activity?.phase===phase&&this.state.activity?.message===message)return;
  this.state.activity={phase,message,since:this.d.now()};this.event(message);await this.save();
 }
 async progress(message){
  if(!this.state?.current)return;
  this.state.current.step=message;await this.activity(/xác minh|URL comment|kiểm tra bình luận|lấy link/.test(message)?'verifying':'commenting',message);
 }
 active(){return this.state.status==='running';}
 canIdleEngage(){const s=this.state;return !!this.d.idleCandidates&&!!this.d.idleEngage&&s.config.idleEngagement!==false&&!s.current&&!s.sessionRest&&['waiting','resting'].includes(s.activity?.phase)&&s.nextAt>this.d.now()+5000;}
 engagementDelay(){return 20000+Math.floor(this.d.random()*25001);}
 async scheduleNext(){
  const s=this.state;if(!this.active())return;
  if(s.sessionRest){await this.d.schedule(this.d.closeSession&&!s.sessionRest.profileClosed?Math.min(s.sessionRest.until,this.d.now()+60000):s.sessionRest.until);return;}
  s.nextIdleAt??=this.d.now()+15000;
  const times=[s.nextAt];if(s.config.idleScroll&&s.current?.phase!=='posting')times.push(s.nextIdleAt);
  if(this.canIdleEngage()){
   if(s.engagementWait?.until!==s.nextAt){s.engagementWait={until:s.nextAt,attempts:0,limit:2+Math.min(3,Math.floor(this.d.random()*4)),nextAt:this.d.now()+this.engagementDelay()};await this.save();}
   if(!Number.isInteger(s.engagementWait.limit)){s.engagementWait.limit=2+Math.min(3,Math.floor(this.d.random()*4));await this.save();}
   if(s.engagementWait.attempts<s.engagementWait.limit&&s.engagementWait.nextAt<s.nextAt-5000)times.push(s.engagementWait.nextAt);
  }
  await this.d.schedule(Math.min(this.state.commentCycle?.endsAt??Infinity,...times));
 }
 async engageIdle(){
  const s=this.state,window=s.engagementWait;
  if(!this.canIdleEngage()||!window||window.until!==s.nextAt||window.attempts>=window.limit||window.nextAt>this.d.now())return;
  const history=s.idleEngagementHistory??={};
  try{
   const result=await this.d.idleCandidates(s.source);
   if(!this.active()||!this.canIdleEngage())return;
   const candidates=(result.posts||[]).filter(p=>p.url&&!history[p.url]);
   if(!candidates.length){window.attempts=window.limit;this.event('Thả tim khi nghỉ · '+(result.skipped||'không còn bài mới khả dụng'));await this.save();return;}
   const post=candidates[Math.min(candidates.length-1,Math.floor(this.d.random()*candidates.length))];
   window.attempts++;history[post.url]={state:'attempting',created_at:new Date(this.d.now()).toISOString()};await this.save();
   if(!this.active()||!this.canIdleEngage())return;
   const outcome=await this.d.idleEngage(s.source,post.url,window.until-1000);
   history[post.url]={...history[post.url],state:'attempted',...outcome};
   this.event('Thả tim khi nghỉ · bài '+window.attempts+'/'+window.limit+' · '+post.url+' · Like: '+(outcome.like||'skipped'));
  }catch(e){
   window.attempts=window.limit;
   this.event('Thả tim khi nghỉ chưa hoàn tất: '+e.message);
   if(/đăng nhập|kiểm tra hoặc giới hạn/.test(e.message)){await this.finish('attention',e.message);return;}
  }
  window.nextAt=this.d.now()+this.engagementDelay();await this.save();
 }
 async idle(){
  if(this.state.current?.phase==='posting'||(!this.state.config.idleScroll&&!this.canIdleEngage()))return;
  this.running=true;
  try{await this.engageIdle();if(this.active()&&this.state.config.idleScroll&&(this.state.nextIdleAt||0)<=this.d.now()){
    await this.d.idleScroll(this.state.source);
    this.event('Đang nghỉ · đã cuộn nhẹ lên/xuống và trở về vị trí quét');
    this.state.nextIdleAt=this.d.now()+20000+Math.floor(this.d.random()*25001);await this.save();
  }}catch(e){this.event('Cuộn khi nghỉ chưa thực hiện: '+e.message);this.state.nextIdleAt=this.d.now()+60000;await this.save();}
  finally{this.running=false;if(this.state.status==='stopping')await this.finish('stopped','Đã dừng');}
 }
 async start(input){
  const epoch=this.stopEpoch;await this.load();if(epoch!==this.stopEpoch)return this.state;if(this.starting||this.running||['running','stopping'].includes(this.state.status))throw Error('Phiên tự động đang chạy.');
  const config=autoConfig(input);this.starting=true;try{await this.d.prepare();if(epoch!==this.stopEpoch)return this.state;const source=await this.d.source();if(epoch!==this.stopEpoch)return this.state;
  this.state={commentCycle:createCommentCycle(this.d.now(),this.d.random),imageRepliesSinceTag:this.state.imageRepliesSinceTag||0,status:'running',config,source,current:null,queue:[],selectionBatch:null,needsScroll:false,idleEngagementHistory:this.state.idleEngagementHistory||{},authorMemory:this.state.authorMemory||{},history:Object.fromEntries(Object.entries(this.state.history||{}).filter(([,v])=>v.state!=='queued')),events:[],stats:{scanned:0,selected:0,posted:0,failed:0,unknown:0},authors:[],emptyScans:0,nextAt:this.d.now()+15000,startedAt:new Date(this.d.now()).toISOString()};
  this.event('Bắt đầu chu kỳ 3 giờ · '+this.state.commentCycle.promotions+' lượt giới thiệu, sau mỗi lượt là 1–2 trả lời thông thường · sau đó nghỉ 3 giờ');await this.activity('waiting','Đang chờ trang chủ Threads tải xong');await this.scheduleNext();return this.state;}finally{this.starting=false;}
 }
 async stop(){this.stopEpoch++;await this.load();this.state.status=this.running?'stopping':'stopped';await this.activity(this.running?'stopping':'stopped',this.running?'Đã yêu cầu dừng · đang kết thúc thao tác hiện tại':'Đã dừng');await this.d.clear();return this.state;}
 async finish(status,message){this.state.status=status;this.state.nextAt=null;await this.activity(status,message);await this.d.clear();}
 async restBetweenSessions(){
  const s=this.state;if(!this.active())return this.finish('stopped','Đã dừng');
  if(!s.sessionRest){
   s.current=null;s.queue=[];s.selectionBatch=null;
   s.sessionRest={until:(s.commentCycle?.endsAt||this.d.now())+CYCLE_REST_MS,oldTabId:s.source,closed:false};s.nextAt=s.sessionRest.until;
   s.sessionHistory=[...(s.sessionHistory||[]),{startedAt:s.startedAt,endedAt:new Date(this.d.now()).toISOString(),stats:{...s.stats}}].slice(-100);
   await this.activity('session-rest','Đã hết chu kỳ 3 giờ · nghỉ 3 giờ, sau đó tự mở '+(this.d.openSession?'profile GPM':'tab mới')+' và chạy tiếp');
   await this.scheduleNext();
  }
  if(!s.sessionRest.closed||(this.d.closeSession&&!s.sessionRest.profileClosed)){
   try{
    if(this.d.closeSession){await this.d.closeSession();s.sessionRest.profileClosed=true;}
    else await this.d.closeSource(s.sessionRest.oldTabId);
    s.sessionRest.closed=true;s.source=null;this.event('Đã đóng '+(this.d.closeSession?'profile GPM':'tab Threads của phiên')+' · chờ đến '+new Date(s.sessionRest.until).toLocaleTimeString('vi-VN'));await this.save();
   }catch(e){this.event('Chưa đóng được '+(this.d.closeSession?'profile GPM':'tab phiên cũ')+': '+e.message);await this.save();}
  }
  if(!this.active())return;
  if(this.d.now()<s.sessionRest.until){await this.scheduleNext();return;}
  if(!s.sessionRest.closed||(this.d.closeSession&&!s.sessionRest.profileClosed)){await this.d.schedule(this.d.now()+60000);return;}
  if(this.d.openSession)await this.d.openSession();
  if(!this.active())return this.finish('stopped','Đã dừng · hủy phiên tiếp theo');
  const source=await this.d.newSource();s.source=source;
  if(!this.active()){if(this.d.closeSession)await this.d.closeSession();else await this.d.closeSource(source);return this.finish('stopped','Đã dừng · hủy phiên tiếp theo');}
  s.commentCycle=createCommentCycle(this.d.now(),this.d.random);s.sessionRest=null;s.current=null;s.queue=[];s.selectionBatch=null;s.recovery=null;s.recoveryAttempts=0;s.browserRetries=0;s.nextImageAt=null;s.nextCommentAt=null;s.needsScroll=false;s.emptyScans=0;s.authors=[];
  s.history=Object.fromEntries(Object.entries(s.history).filter(([,v])=>v.state!=='queued'));
  s.stats={scanned:0,selected:0,posted:0,sent:0,failed:0,unknown:0};s.startedAt=new Date(this.d.now()).toISOString();s.nextAt=this.d.now()+15000;s.nextIdleAt=s.nextAt+15000;
  await this.activity('waiting','Đã nghỉ đủ 3 giờ · mở '+(this.d.openSession?'profile GPM':'tab mới')+', bắt đầu chu kỳ 3 giờ với '+s.commentCycle.promotions+' lượt giới thiệu tiếp theo');await this.scheduleNext();
 }
 async recover(reason){
  const s=this.state;
  if(!this.active())return this.finish('stopped','Đã dừng · không mở tab khôi phục');
  if(!s.recovery){
   s.recoveryAttempts=(s.recoveryAttempts||0)+1;
   if(s.recoveryAttempts>3)return this.finish('attention','Khôi phục tab 3 lần liên tiếp vẫn lỗi: '+reason);
   if(s.current&&(!s.history[s.current.post.url]||s.history[s.current.post.url].state==='queued'))s.history[s.current.post.url]={state:'error',error:reason};
   s.recovery={reason,oldTabId:s.source,newTabId:null};
   await this.activity('recovering','Thử lại chưa thành công · đang mở trang chủ trong tab mới: '+reason);
  }
  try{
   const source=await this.d.replaceSource(s.recovery.oldTabId,{
    newTabId:s.recovery.newTabId,shouldContinue:()=>this.active(),
    onCreated:async id=>{s.source=id;s.recovery.newTabId=id;await this.save();},
    onProgress:message=>this.activity('recovering',message).catch(console.error)
   });
   s.source=source;
   for(const post of s.queue||[])if(s.history[post.url]?.state==='queued')delete s.history[post.url];
   s.current=null;s.queue=[];s.selectionBatch=null;s.needsScroll=false;s.emptyScans=0;s.browserRetries=0;s.recovery=null;
   if(!this.active())return this.finish('stopped','Đã dừng trong lúc khôi phục tab');
   s.nextAt=this.d.now()+15000;s.nextIdleAt=s.nextAt+15000;
   await this.activity('waiting','Đã khôi phục tab · chờ trang chủ tải 15 giây rồi tìm bài mới');await this.scheduleNext();
  }catch(e){await this.finish(this.active()?'attention':'stopped','Không khôi phục được tab: '+e.message);}
 }
 async authorMemory(receipts={}){
  const s=this.state,fromReceipts={};
  for(const [url,r] of Object.entries(receipts||{})){const author=authorFromURL(url),at=Date.parse(r?.verified_at||r?.clicked_at||r?.created_at||'');if(author&&Number.isFinite(at))fromReceipts[author]={commentedAt:Math.max(fromReceipts[author]?.commentedAt||0,at)};}
  let shared={};try{shared=await this.d.authorMemory?.()||{};}catch(e){this.event('Chưa đọc được danh sách tác giả dùng chung: '+e.message);}
  return mergeAuthorMemory(fromReceipts,s.authorMemory,shared);
 }
 async rememberAuthor(author,entry,reason){
  if(!author)return;const s=this.state,now=this.d.now();
  s.authorMemory=pruneAuthorMemory({...s.authorMemory,[author]:{...s.authorMemory?.[author],[entry]:now}},now);
  try{await this.d.rememberAuthor?.({author,kind:entry==='baitAt'?'bait':'commented',reason:reason||null,at:now});}catch(e){this.event('Chưa ghi được tác giả vào danh sách dùng chung: '+e.message);}
 }
 rememberCommented(author){return this.rememberAuthor(author,'commentedAt');}
 rememberBait(author,reason){return this.rememberAuthor(author,'baitAt',reason);}
 // Số liệu của bài lúc comment, để sau này thống kê loại bài nào đáng comment.
 postFacts(item){const p=item.post||{};return {kind:item.replyKind||'promotion',author:p.author||null,score:p.aiScore??null,topic:p.aiTopic||'',likes:p.engagement?.likes??null,replies:p.engagement?.replies??null,age_minutes:p.engagement?.age_minutes??null};}
 async settle(receipt){
  const s=this.state,item=s.current;
  if(!item.kindCounted&&['posted','sent_unverified'].includes(receipt.state)){const key=item.replyKind==='regular'?'regular':'promotions';s.stats[key]=(s.stats[key]||0)+1;item.kindCounted=true;}
  if(item.replyKind!=='regular'&&!item.tagCycleCounted&&['posted','sent_unverified'].includes(receipt.state)){
   if(item.tagHoanxu)s.imageRepliesSinceTag=0;
   else if(item.withImages&&s.config.tagHoanxu)s.imageRepliesSinceTag=Math.min(4,(s.imageRepliesSinceTag||0)+1);
   item.tagCycleCounted=true;
  }
  if(receipt.state==='posted'&&receipt.comment_url){if(item.rechecks||item.receiptCounted)s.stats.unknown=Math.max(0,s.stats.unknown-1);s.stats.posted++;s.authors.push(item.post.author);s.history[item.post.url]={state:'posted',comment_url:receipt.comment_url,time:receipt.verified_at,...this.postFacts(item)};await this.rememberCommented(item.post.author);this.event('Đã đăng: '+receipt.comment_url);}
  else if(receipt.state==='sent_unverified'){s.stats.sent=(s.stats.sent||0)+1;if(!item.receiptCounted&&!item.rechecks)s.stats.unknown++;s.history[item.post.url]={state:'sent_unverified',time:receipt.clicked_at,...this.postFacts(item)};await this.rememberCommented(item.post.author);this.event('Đã bấm Post · chưa xác minh: '+item.post.url);}
  else{
   if(!item.rechecks&&!item.receiptCounted)s.stats.unknown++;
   item.rechecks=(item.rechecks||0)+1;s.history[item.post.url]={state:'unknown'};
   if(this.active()&&item.rechecks<=2&&this.d.now()<s.commentCycle.endsAt){this.event('Chờ kiểm tra lại URL comment (không gửi lại): '+item.post.url);s.nextAt=this.d.now()+60000;await this.activity('resting','Đang nghỉ 1 phút trước khi kiểm tra lại URL comment');await this.scheduleNext();return;}
   this.event('Chưa xác minh được: '+item.post.url);
  }
  s.current=null;if(!s.queue.length)s.needsScroll=true;
  if(this.d.now()>=s.commentCycle.endsAt)return this.restBetweenSessions();
  if(receipt.navigation_error)return this.recover('Chưa quay lại trang chủ: '+receipt.navigation_error);
  if(!['posted','sent_unverified'].includes(receipt.state))return this.recover('Chưa xác minh được lần gửi · bỏ qua bài này, không gửi lại');
  s.recoveryAttempts=0;s.browserRetries=0;
  if(!this.active())return this.finish('stopped','Đã dừng sau lần gửi đang xử lý');
  for(const post of s.queue){if(s.history[post.url]?.state==='queued')delete s.history[post.url];}s.queue=[];s.needsScroll=false;
  const restSeconds=Math.floor(s.config.minRestSeconds+this.d.random()*(s.config.maxRestSeconds-s.config.minRestSeconds+1));
  const slot=s.commentCycle.slots[s.commentCycle.index];
  s.nextAt=slot?Math.min(s.commentCycle.endsAt,Math.max(slot.at,this.d.now()+Math.min(restSeconds,s.config.maxRestSeconds)*1000)):s.commentCycle.endsAt;
  await this.activity('resting',slot?'Đã về trang chủ · chờ lượt '+(slot.kind==='promotion'?'giới thiệu':'trả lời thông thường')+' lúc '+new Date(s.nextAt).toLocaleTimeString('vi-VN'):'Đã hoàn tất các lượt dự kiến · chờ hết chu kỳ 3 giờ rồi nghỉ 3 giờ');await this.scheduleNext();
 }
 async tick(){
  await this.load();if(this.running||!this.active())return;
  if(this.state.sessionRest||(this.d.now()>=this.state.commentCycle.endsAt&&this.state.current?.phase!=='posting')){
   this.running=true;try{await this.restBetweenSessions();}catch(e){await this.finish(this.active()?'attention':'stopped','Chưa mở được phiên mới: '+e.message);}finally{this.running=false;if(this.state.status==='stopping')await this.finish('stopped','Đã dừng · hủy lần chạy tiếp');}return;
  }
  if(this.d.now()>=this.state.commentCycle.endsAt&&this.state.current?.phase==='posting')this.state.nextAt=0;
  if(!this.state.current&&!this.state.recovery){
   this.running=true;
   try{
    const cycle=this.state.commentCycle;
    while(cycle.slots[cycle.index]?.expiresAt<=this.d.now()){cycle.slots[cycle.index].skipped=true;cycle.index++;this.event('Đã bỏ qua lượt quá giờ · không đăng bù dồn');await this.save();}
    const slot=cycle.slots[cycle.index];if(!slot||slot.at>this.d.now())this.state.nextAt=Math.min(cycle.endsAt,Math.max(this.state.nextAt||0,slot?.at||cycle.endsAt));
   }finally{this.running=false;if(this.state.status==='stopping')await this.finish('stopped','Đã dừng');}
   if(!this.active())return;
  }
  if(this.state.nextAt>this.d.now()){await this.idle();await this.scheduleNext();return;}
  this.running=true;const keep=this.d.keepAlive();
  try{
   const s=this.state;s.nextAt=null;
   if(s.recovery)return await this.recover(s.recovery.reason);
   const receipts=await this.d.receipts();
   // A persisted submitting job is reconciled, never automatically resubmitted.
   if(s.current?.phase==='posting'){
    if(!receipts[s.current.post.url])return await this.recover('Phiên bị gián đoạn trước khi ghi nhận lần gửi · bỏ qua bài đang xử lý');
    await this.activity('verifying','Đang kiểm tra lại URL comment: '+s.current.post.url);
    return await this.settle(await this.d.check(s.current.post.url));
   }
   if(!s.current){
    const slotKind=s.commentCycle.slots[s.commentCycle.index]?.kind==='regular'?'regular':'promotion',minScore=MIN_SCORE[slotKind];
    // A post queued for an ordinary reply is never reused for a promotion slot.
    const weak=(s.queue||[]).filter(p=>(p.aiScore??100)<minScore||(slotKind==='promotion'&&p.promotionReady===false));
    if(weak.length){for(const p of weak)s.history[p.url]={state:'ai-skipped',score:p.aiScore};s.queue=s.queue.filter(p=>!weak.includes(p));}
    if(!s.queue.length){
     if(s.needsScroll){
      await this.activity('searching','Đã xử lý hết nhóm bài · đang cuộn tìm nhóm mới');await this.d.scroll(s.source);s.needsScroll=false;s.nextAt=this.d.now()+searchWaitMs(s.config.searchDelaySeconds,this.d.random);
      await this.activity('waiting','Đang chờ các bài mới tải sau khi cuộn');await this.scheduleNext();return;
     }
     let pending=s.selectionBatch;
     if(!pending){
      await this.activity('searching','Đang lấy đầy đủ nội dung các bài mới…');
      const excludeURLs=[...new Set([...Object.keys(s.history),...Object.keys(receipts)])];
      const batch=await this.d.capture(s.source,excludeURLs);
      const unique=[...new Map(batch.posts.map(p=>[p.url,p])).values()];
      const fresh=unique.filter(p=>eligible(p,s.config,batch.self,s.history,receipts));
      for(const p of unique)if(!fresh.includes(p)&&!s.history[p.url])s.history[p.url]={state:'skipped'};
      s.stats.scanned+=fresh.length;
      // Lọc trước AI: bài mồi/seeding, tác giả cần tránh và (lượt giới thiệu) bài ít tương tác thật.
      const screened=screenPosts(fresh,{now:this.d.now(),kind:slotKind,config:s.config,memory:await this.authorMemory(receipts)}),posts=screened.keep;
      for(const {post,reason} of screened.dropped){s.history[post.url]={state:'filtered',reason};s.stats.filtered=(s.stats.filtered||0)+1;}
      for(const {author,reason} of screened.baitAuthors)await this.rememberBait(author,reason);
      if(screened.dropped.length)this.event(`Lọc trước AI: bỏ ${screened.dropped.length}/${fresh.length} bài (${droppedSummary(screened.dropped)})`);
      pending=s.selectionBatch={posts,batch,retries:0};await this.d.savePosts(batch);await this.save();
     }
     if(!this.active())return;
     let selected=[];
     if(pending.posts.length){
      await this.activity('filtering',`Đang gọi AI lọc ${pending.posts.length} bài mới theo chủ đề`);
      const rated=await this.d.classify(pending.posts,s.config.keywords);
      const allowed=new Set(pending.posts.map(p=>p.url));
      if(!Array.isArray(rated))throw Error('AI lọc bài trả URL không thuộc nhóm đang xét.');
      const picks=rated.map(p=>typeof p==='string'?{url:p,score:100,topic:''}:p);
      if(picks.some(p=>!allowed.has(p?.url)||!Number.isFinite(p.score)))throw Error('AI lọc bài trả URL không thuộc nhóm đang xét.');
      const scores=new Map(picks.map(p=>[p.url,p])),byURL=new Map(pending.posts.map(p=>[p.url,p]));
      const fit=[...scores.values()].filter(p=>p.score>=minScore).sort((a,b)=>b.score-a.score);
      const authorsSeen=new Set();selected=fit.map(p=>({...byURL.get(p.url),aiScore:p.score,aiTopic:p.topic||''})).filter(p=>!p.author||!authorsSeen.has(p.author)&&authorsSeen.add(p.author));
      const chosen=new Set(fit.map(p=>p.url));
      for(const p of pending.posts)s.history[p.url]={state:chosen.has(p.url)?'queued':'ai-skipped',...(scores.has(p.url)?{score:scores.get(p.url).score}:{})};
     }
     s.queue=selected;s.stats.selected+=s.queue.length;const top=s.queue[0];
     this.event(`AI đã xét ${pending.posts.length} bài · chọn ${s.queue.length} bài đạt từ ${minScore} điểm cho lượt ${slotKind==='regular'?'trả lời thường':'giới thiệu'}`+(top?` · ưu tiên @${top.author} ${top.aiScore} điểm${top.aiTopic?' · chủ đề '+top.aiTopic:''}`:''));
     s.selectionBatch=null;s.emptyScans=s.queue.length?0:s.emptyScans+1;await this.save();
     if(!this.active())return;
     if(!s.queue.length){
      if(s.emptyScans>=15&&!pending.posts.length){
       await this.activity('searching','Chưa có bài mới phù hợp · đang làm mới bảng tin');
       await this.d.refresh(s.source);s.emptyScans=0;s.nextAt=this.d.now()+searchWaitMs(s.config.searchDelaySeconds,this.d.random);await this.activity('waiting','Đang chờ bài mới sau khi làm mới bảng tin');await this.scheduleNext();return;
      }
      await this.activity('searching','Đang cuộn để tìm thêm bài');await this.d.scroll(s.source);s.nextAt=this.d.now()+searchWaitMs(s.config.searchDelaySeconds,this.d.random);await this.activity('waiting','Đang chờ bài mới tải sau khi cuộn');await this.scheduleNext();return;
     }
    }
    const post=s.queue.shift();
    const blocked=authorBlock(post.author,await this.authorMemory(receipts),this.d.now());
    if(blocked&&!receipts[post.url]){s.history[post.url]={state:'filtered',reason:blocked};s.nextAt=this.d.now()+2000;await this.activity('waiting','Bỏ qua bài của @'+post.author+' · '+REASONS[blocked]);await this.scheduleNext();return;}
    if(receipts[post.url]){s.nextAt=this.d.now()+searchWaitMs(s.config.searchDelaySeconds,this.d.random);await this.activity('waiting','Bỏ qua bài đã gửi · chờ lượt tiếp theo');await this.scheduleNext();return;}
    const slot=s.commentCycle.slots[s.commentCycle.index];
    s.current={post,phase:'generating',replyKind:slot.kind,cycleIndex:s.commentCycle.index,withImages:slot.kind==='promotion'};await this.save();
   }
   const post=s.current.post;
   await this.activity('ai','Đang gọi AI lấy response cho @'+post.author);
   s.current.replyKind??=s.commentCycle.slots[s.commentCycle.index]?.kind||'promotion';s.current.cycleIndex??=s.commentCycle.index;
   s.current.withImages=s.current.replyKind==='promotion';
   s.current.tagHoanxu=s.current.replyKind==='promotion'&&s.config.tagHoanxu===true&&(s.imageRepliesSinceTag||0)>=4;
   if(s.current.tagHoanxu)s.current.withImages=false;
   await this.d.generate(post,s.current.withImages,s.current.tagHoanxu,s.current.replyKind);this.event('Đã nhận response AI cho @'+post.author);
   if(!this.active())return;
   if(this.d.now()>=s.commentCycle.endsAt)return await this.restBetweenSessions();
   if(s.commentCycle.slots[s.current.cycleIndex].expiresAt<=this.d.now()){s.commentCycle.index=s.current.cycleIndex+1;s.current=null;s.nextAt=this.d.now();await this.activity('waiting','Lượt AI đã quá khung giờ · bỏ qua, không đăng bù');await this.scheduleNext();return;}
   s.current.phase='posting';
   // Reserve before the click: a restart or uncertain receipt must never reuse this slot.
   s.commentCycle.slots[s.current.cycleIndex].attemptedAt=this.d.now();
   s.commentCycle.index=Math.max(s.commentCycle.index,s.current.cycleIndex+1);await this.save();
   await this.activity('commenting',(s.current.replyKind==='regular'?'Đang chuẩn bị trả lời thông thường: ':s.current.withImages?'Đang chuẩn bị comment giới thiệu + 3 ảnh: ':s.current.tagHoanxu?'Đang chuẩn bị comment chữ + @hoanxu.app: ':'Đang chuẩn bị comment chữ: ')+post.url);
   if(!this.active())return;
   const result=await this.d.post(post.url,s.config.stepSeconds*1000,()=>this.active(),s.config.typingDelayMs,s.current.withImages);
   await this.settle(result);
  }catch(e){
   const s=this.state;
   const aiJob=s.selectionBatch||(s.current?.phase==='generating'?s.current:null),aiPolicy=this.d.aiRetryPolicy;
   const retryableAI=aiPolicy?.retryAllErrors||(/fetch|network|timeout|timed out|HTTP 50[234]/i.test(e.message)&&!/quota|429|giới hạn/i.test(e.message));
   if(this.active()&&aiJob&&retryableAI){
    const maxRetries=aiPolicy?.maxRetries??2;
    if((aiJob.retries||0)<maxRetries){
     aiJob.retries=(aiJob.retries||0)+1;const delayMs=aiPolicy?.delayMs??60000*aiJob.retries;s.nextAt=this.d.now()+delayMs;
     this.event('AI lỗi: '+e.message);await this.activity('resting','Đang nghỉ '+delayMs/1000+' giây trước khi thử gọi AI lại · lần '+aiJob.retries+'/'+maxRetries);await this.scheduleNext();return;
    }
    if(aiPolicy?.retryAllErrors){
     s.stats.failed++;if(s.current)s.history[s.current.post.url]={state:'error',error:e.message};
     await this.finish('attention','AI vẫn lỗi sau '+maxRetries+' lần gọi lại: '+e.message);return;
    }
   }
   if(this.active()&&!/quota|429|đăng nhập|HTTP 40[13]/i.test(e.message)&&(s.current?.phase==='posting'||/Bước |Tab nguồn|No tab|tab.*(closed|removed|not found)|Tabs cannot be edited|Cannot access|Receiving end does not exist|Không nhận được kết quả DOM|Không đọc được dữ liệu|frame.*removed|debugger|target.*closed/i.test(e.message))){
    s.browserRetries=(s.browserRetries||0)+1;this.event('Lỗi thao tác Threads: '+e.message);
    const receipts=await this.d.receipts();
    if(s.current&&receipts[s.current.post.url]&&!s.current.receiptCounted&&!s.current.rechecks){s.stats.unknown++;s.current.receiptCounted=true;}
    if(this.d.now()>=s.commentCycle.endsAt)return await this.restBetweenSessions();
    if(s.browserRetries<=2&&(!s.current||s.current.phase!=='posting'||receipts[s.current.post.url])){
     s.nextAt=this.d.now()+30000;await this.activity('waiting','Đang chờ 30 giây trước khi thử lại thao tác · lần '+s.browserRetries+' (không bấm gửi lại)');await this.scheduleNext();return;
    }
    s.stats.failed++;return await this.recover(e.message);
   }
   s.stats.failed++;if(s.current)s.history[s.current.post.url]={state:'error',error:e.message};
   await this.finish(this.active()?'attention':'stopped',e.message);
  }finally{this.d.endKeepAlive(keep);this.running=false;if(this.state.status==='stopping')await this.finish('stopped','Đã dừng');}
 }
}
