import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {parseCount,postSignals,promotionGate,baitReason,repeatedAcrossAuthors,screenPosts,authorBlock,authorFromURL,mergeAuthorMemory,pruneAuthorMemory,AUTHOR_COOLDOWN_MS,BAIT_BLOCK_MS} from './extension/post-quality.js';
import {AutoRunner,autoConfig,AUTO_DEFAULTS} from './extension/auto-runner.js';
import {createAuthorMemory} from './gpm-tool/author-memory.mjs';

const NOW=Date.parse('2026-12-17T10:00:00Z');
const ago=minutes=>new Date(NOW-minutes*60000).toISOString();
const post=(author,text,extra={})=>({url:`https://www.threads.com/@${author}/post/${author}1`,author,text,images:[],published_at:ago(120),counts:{likes:'25',replies:'4',reposts:null,shares:null},...extra});

test('counts read from Threads buttons: plain, thousands, K/N/Tr and empty buttons',()=>{
 assert.equal(parseCount('12'),12);assert.equal(parseCount('1.2K'),1200);assert.equal(parseCount('1,2K'),1200);assert.equal(parseCount('1,2 N'),1200);
 assert.equal(parseCount('3 Tr'),3000000);assert.equal(parseCount('1.234'),1234);assert.equal(parseCount(null),0);assert.equal(parseCount(''),0);assert.equal(parseCount('abc'),null);
 assert.deepEqual(postSignals(post('a','x'),NOW),{likes:25,replies:4,age_minutes:120});
 assert.deepEqual(postSignals({text:'x'},NOW),{likes:null,replies:null,age_minutes:null});
 assert.deepEqual(postSignals({counts:{likes:null,replies:'2'},published_at:ago(30)},NOW),{likes:0,replies:2,age_minutes:30});
});

test('promotion gate wants real engagement on a recent post, and lets unknown counts through to AI',()=>{
 assert.equal(promotionGate({likes:25,replies:0,age_minutes:120}),null);
 assert.equal(promotionGate({likes:0,replies:3,age_minutes:120}),null);
 assert.equal(promotionGate({likes:2,replies:1,age_minutes:120}),'low');
 assert.equal(promotionGate({likes:2,replies:1,age_minutes:20}),null,'a post gaining likes in its first hour is fine');
 assert.equal(promotionGate({likes:0,replies:0,age_minutes:20}),'low');
 assert.equal(promotionGate({likes:500,replies:3,age_minutes:25*60}),'old');
 assert.equal(promotionGate({likes:900,replies:400,age_minutes:60}),'crowded');
 assert.equal(promotionGate({likes:null,replies:null,age_minutes:60}),null);
 assert.equal(promotionGate({likes:4,replies:0,age_minutes:120},{minPromotionLikes:3}),null);
});

test('bait posts: short price/link asks, "ib", or a product photo asking where to buy',()=>{
 for(const text of ['Giá bao nhiêu vậy mn','cho mình xin link với ạ','ib giá nha','Em này bn tiền vậy shop','gia bao nhieu z','check ib giúp em'])assert.equal(baitReason({text}),'bait',text);
 assert.equal(baitReason({text:'Ai biết shop nào bán cái này không',images:[{src:'a'}]}),'bait');
 assert.equal(baitReason({text:'Ai biết shop nào bán cái này không'}),null,'without a product photo a "where to buy" question is left to AI');
 for(const text of ['Mình tham gia nhiều hội nhóm mà chưa thấy ai review nồi chiên','Mua sắm quần áo mới ở đâu đẹp các bạn?','Tháng này lỡ chốt 7 đơn trên sàn, ví khóc thật sự'])assert.equal(baitReason({text}),null,text);
 const long='Mình đang muốn mua máy hút bụi cho căn hộ 50m2, nhà có 2 bé mèo rụng lông nhiều, ngân sách tầm 3 triệu, đang phân vân giữa Xiaomi với Deerma, mọi người thấy giá bao nhiêu là hợp lý';
 assert.equal(baitReason({text:long}),null,'a real story that also asks the price goes to AI');
});

test('near-identical posts from different authors are seeding; one author posting twice is not',()=>{
 const a=post('a','Có ai biết em váy hoa nhí này mua ở shop nào không ạ'),b=post('b','có ai biết em váy hoa nhí này mua ở shop nào không ạ 😍'),c=post('a','Có ai biết em váy hoa nhí này mua ở shop nào không ạ',{url:'https://www.threads.com/@a/post/a2'});
 assert.deepEqual([...repeatedAcrossAuthors([a,b])].sort(),[a.url,b.url].sort());
 assert.equal(repeatedAcrossAuthors([a,c]).size,0);
 assert.equal(repeatedAcrossAuthors([post('a','đẹp quá'),post('b','đẹp quá')]).size,0,'too short to call seeding');
});

test('screening drops bait, seeding, blocked authors and (for promotions only) low engagement',()=>{
 const good=post('good','Sắp sinh nhật bạn thân mà chưa biết mua quà gì, tầm 300k thì nên chọn gì mọi người'),low=post('low','Đang phân vân mua nồi chiên không dầu loại nào cho nhà 3 người ăn',{counts:{likes:'1',replies:null}});
 const bait=post('bait','giá bao nhiêu vậy ạ'),baitAgain=post('bait','Đồ ngủ lụa mặc mát lắm mọi người ơi',{url:'https://www.threads.com/@bait/post/b2'});
 const recent=post('recent','Có nên mua máy lọc không khí cho phòng ngủ nhỏ không ta'),unknown=post('unknown','Tết này mua gì biếu bố mẹ cho ý nghĩa nhỉ',{counts:undefined});
 const memory={recent:{commentedAt:NOW-60000}};
 const promo=screenPosts([good,low,bait,baitAgain,recent,unknown],{now:NOW,kind:'promotion',memory});
 assert.deepEqual(promo.keep.map(p=>p.author),['good','unknown']);
 assert.deepEqual(Object.fromEntries(promo.dropped.map(d=>[d.post.url,d.reason])),{[low.url]:'low',[bait.url]:'bait',[baitAgain.url]:'bait-author',[recent.url]:'recent-author'});
 assert.deepEqual(promo.baitAuthors,[{author:'bait',reason:'bait'}]);
 assert.deepEqual(promo.keep[0].engagement,{likes:25,replies:4,age_minutes:120});assert.equal(promo.keep[0].promotionReady,true);
 const regular=screenPosts([good,low],{now:NOW,kind:'regular',memory});
 assert.deepEqual(regular.keep.map(p=>[p.author,p.promotionReady]),[['good',true],['low',false]]);
});

test('author memory: cooldown after a comment, a month off for bait, newest mark wins, old marks pruned',()=>{
 assert.equal(authorFromURL('https://www.threads.com/@mai.anh/post/abc'),'mai.anh');assert.equal(authorFromURL('nope'),null);
 assert.equal(authorBlock('x',{x:{commentedAt:NOW-AUTHOR_COOLDOWN_MS+1000}},NOW),'recent-author');
 assert.equal(authorBlock('x',{x:{commentedAt:NOW-AUTHOR_COOLDOWN_MS-1000}},NOW),null);
 assert.equal(authorBlock('x',{x:{baitAt:NOW-BAIT_BLOCK_MS+1000}},NOW),'bait-author');
 assert.deepEqual(mergeAuthorMemory({x:{commentedAt:1}},{x:{commentedAt:5,baitAt:2}},null),{x:{commentedAt:5,baitAt:2}});
 assert.deepEqual(Object.keys(pruneAuthorMemory({old:{commentedAt:NOW-BAIT_BLOCK_MS-1},fresh:{baitAt:NOW}},NOW)),['fresh']);
});

test('run settings keep the filter thresholds and reject nonsense',()=>{
 assert.equal(AUTO_DEFAULTS.minPromotionLikes,10);assert.equal(autoConfig({}).maxPostAgeHours,24);
 assert.equal(autoConfig({minPromotionLikes:0,minPromotionReplies:0}).minPromotionLikes,0);
 assert.throws(()=>autoConfig({maxPostAgeHours:0}),/maxPostAgeHours/);assert.throws(()=>autoConfig({minPromotionLikes:-1}),/minPromotionLikes/);
});

function fixture(batches){
 let saved,time=NOW,receipts={},sent=[];const remembered=[],classified=[];
 const deps={now:()=>time,random:()=>0,read:async()=>structuredClone(saved),write:async s=>{saved=structuredClone(s);},prepare:async()=>{},source:async()=>1,closeSource:async()=>{},newSource:async()=>9,replaceSource:async()=>2,schedule:async()=>{},clear:async()=>{},keepAlive:()=>1,endKeepAlive:()=>{},
  receipts:async()=>structuredClone(receipts),capture:async()=>({posts:batches.shift()||[],self:'me'}),scroll:async()=>{},idleScroll:async()=>{},refresh:async()=>{},savePosts:async()=>{},
  classify:async posts=>{classified.push(posts);return posts.map(p=>({url:p.url,score:90,topic:'mua sắm'}));},generate:async()=>({text:'ok'}),
  post:async url=>{sent.push(url);return receipts[url]={state:'posted',comment_url:url+'/reply',verified_at:new Date(time).toISOString()};},check:async url=>receipts[url],
  authorMemory:async()=>({other:{commentedAt:NOW-3600000}}),rememberAuthor:async entry=>remembered.push(entry)};
 return {deps,runner:new AutoRunner(deps),advance(){time=Math.max(time+1,saved?.nextAt||0,!saved?.current?(saved?.commentCycle?.slots[saved.commentCycle.index]?.at||0):0);},saved:()=>saved,sent,remembered,classified};
}

test('runner filters before AI, shares bait and commented authors, and records the post facts of each comment',async()=>{
 const good=post('good','Sắp sinh nhật bạn thân mà chưa biết mua quà gì, tầm 300k thì nên chọn gì mọi người');
 const low=post('low','Đang phân vân mua nồi chiên không dầu loại nào cho nhà 3 người ăn',{counts:{likes:'1',replies:null}});
 const bait=post('bait','cho mình xin link với ạ'),other=post('other','Mua máy sấy tóc loại nào cho tóc mỏng dễ gãy vậy mọi người');
 const f=fixture([[good,low,bait,other]]);
 await f.runner.start();f.advance();await f.runner.tick();
 assert.deepEqual(f.classified[0].map(p=>p.author),['good'],'only the engaged, non-bait post from a fresh author reaches AI');
 const seen=f.classified[0][0].engagement;assert.equal(seen.likes,25);assert.equal(seen.replies,4);assert.ok(seen.age_minutes>=120&&seen.age_minutes<130);
 assert.deepEqual(f.sent,[good.url]);
 const h=f.saved().history;
 assert.deepEqual([h[low.url],h[bait.url],h[other.url]],[{state:'filtered',reason:'low'},{state:'filtered',reason:'bait'},{state:'filtered',reason:'recent-author'}]);
 assert.equal(h[good.url].state,'posted');assert.equal(h[good.url].likes,25);assert.equal(h[good.url].score,90);assert.equal(h[good.url].kind,'promotion');assert.equal(h[good.url].author,'good');
 assert.deepEqual(f.remembered.map(e=>[e.author,e.kind]),[['bait','bait'],['good','commented']]);
 assert.ok(f.saved().authorMemory.bait.baitAt&&f.saved().authorMemory.good.commentedAt);
 assert.ok(f.saved().events.some(e=>/Lọc trước AI: bỏ 3\/4 bài/.test(e.message)));
});

test('a second post by an author already commented is skipped later, even from the queue',async()=>{
 const first=post('mai','Sắp sinh nhật bạn thân mà chưa biết mua quà gì, tầm 300k thì nên chọn gì mọi người');
 const again=post('mai','Mua son màu gì cho da ngăm đi làm hằng ngày ta',{url:'https://www.threads.com/@mai/post/mai2'});
 const f=fixture([[first],[again]]);
 await f.runner.start();f.advance();await f.runner.tick();assert.deepEqual(f.sent,[first.url]);
 f.advance();await f.runner.tick();
 assert.deepEqual(f.sent,[first.url]);assert.deepEqual(f.saved().history[again.url],{state:'filtered',reason:'recent-author'});
 // Two posts by one author in one batch: only the best one is queued.
 const f2=fixture([[post('lan','Sắp sinh nhật bạn thân mà chưa biết mua quà gì, tầm 300k thì nên chọn gì mọi người'),post('lan','Mua son màu gì cho da ngăm đi làm hằng ngày ta',{url:'https://www.threads.com/@lan/post/lan2'})]]);
 await f2.runner.start();f2.advance();await f2.runner.tick();assert.equal(f2.saved().queue.length,0);assert.equal(f2.sent.length,1);
});

test('shared author table in tool.sqlite: every profile sees comments and bait marks, old rows expire',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'authors-')),file=path.join(dir,'tool.sqlite');let now=NOW;
 try{
  const a=createAuthorMemory(file,{profile:'profile:a',now:()=>now}),b=createAuthorMemory(file,{profile:'profile:b',now:()=>now});
  await a.remember({author:'mai',kind:'commented'});await b.remember({author:'seed',kind:'bait',reason:'bait'});await b.remember({author:'mai',kind:'commented',at:NOW-5000});
  assert.deepEqual(await b.read(),{mai:{commentedAt:NOW},seed:{baitAt:NOW}});
  now=NOW+BAIT_BLOCK_MS+1;assert.deepEqual(await a.read(),{});
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
