import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {persona,personaText,promotionBrief,briefText,variationText,recentText,tidyComment,seededRandom} from './extension/comment-style.js';
import {replySettings,requestBody,finalizeReply} from './extension/ai.js';
import {isLegacyDefaultPrompt,migrateDefaultPrompts,PROMPT_REVISION} from './extension/prompt-migration.js';

const post={url:'https://www.threads.com/@demo/post/abc',text:'Bài test',images:[]};

test('each profile keeps one voice, and different profiles get different voices',()=>{
 assert.deepEqual(persona('profile-a'),persona('profile-a'));
 const voices=new Set(Array.from({length:12},(_,i)=>personaText(persona('p'+i))));
 assert.ok(voices.size>=10,'personas should differ between profiles');
});

test('promotion brief changes every turn but always asks for Hoàn Xu once, an invite and the cashback',()=>{
 const random=seededRandom('brief');
 const briefs=Array.from({length:20},()=>briefText(promotionBrief(random)));
 assert.ok(new Set(briefs).size>=18);
 for(const b of briefs){
  assert.match(b,/tên Hoàn Xu đúng 1 lần/);assert.match(b,/rủ tải hoặc dùng thử/);assert.match(b,/được hoàn tiền/);
  assert.match(b,/Không kể mình hay mua/);
 }
});

test('recent comments are listed with their openers so the next turn avoids them',()=>{
 const text=recentText(['T thấy ship 25k chát ghê','ủa 7 đơn hả bà','','a','b','c','d']);
 assert.ok(!text.includes('T thấy ship'),'only the last 5 comments are sent');
 assert.match(text,/5\. d/);assert.match(text,/Không mở đầu bằng: /);
 assert.equal(recentText([]),'');
});

test('regular turns get a voice but nothing about the app',()=>{
 const text=variationText({kind:'regular',profileId:'x',recent:['món này ngon ghê']});
 assert.doesNotMatch(text,/hoàn\s*xu|tải|hoàn tiền/i);
 assert.match(text,/món này ngon ghê/);
});

test('tidyComment removes quotes, long dashes and line breaks the composer cannot match',()=>{
 assert.equal(tidyComment('“7 đơn” nghe — xỉu\n\nà mà 2–3 ly - thôi'),'7 đơn nghe, xỉu à mà 2 tới 3 ly, thôi');
 assert.equal(tidyComment('in-ear ổn nha'),'in-ear ổn nha');
});

test('variation is sent after the saved prompt and stays out of the prompt used for caching',()=>{
 const settings={apiKey:'k',model:'m',prompt:'PROMPT',profileId:'p1'};
 const promo=replySettings(settings,'promotion',false,{recent:['câu cũ nè']});
 assert.ok(promo.prompt.startsWith('PROMPT'));assert.doesNotMatch(promo.prompt,/GIỌNG RIÊNG/);
 assert.match(promo.variation,/GIỌNG RIÊNG/);assert.match(promo.variation,/câu cũ nè/);
 const body=requestBody(post,promo,null);
 assert.ok(body.messages[0].content.startsWith(promo.prompt+'\n\n'));assert.ok(body.messages[0].content.endsWith(promo.variation));
 assert.equal(requestBody(post,settings,null).messages[0].content,'PROMPT');
 const regular=replySettings(settings,'regular');assert.doesNotMatch(regular.prompt+regular.variation,/PROMPT/);
});

test('finalizeReply tidies both kinds before the existing checks',()=>{
 assert.equal(finalizeReply('“xinh” ghê — mua liền','regular'),'xinh ghê, mua liền');
 assert.equal(finalizeReply('tải Hoàn Xu nha\nđặt qua app có hoàn','promotion',true),'tải Hoàn Xu nha đặt qua app có hoàn @hoanxu.app');
});

test('only an untouched old default prompt is replaced by the new default',async()=>{
 let old;try{old=execFileSync('git',['show','fc67ff8:extension/default-prompt.txt'],{encoding:'utf8'});}catch{}
 const next=readFileSync(new URL('./extension/default-prompt.txt',import.meta.url),'utf8');
 assert.equal(await isLegacyDefaultPrompt(next),false);assert.equal(await isLegacyDefaultPrompt(''),false);
 const custom={prompt:'prompt tự viết',model:'m'};
 if(old){
  assert.equal(await isLegacyDefaultPrompt(old.replace(/\n/g,'\r\n')+'\n\n'),true);
  const {patch,changed}=await migrateDefaultPrompts({settings:{prompt:old,model:'m'},sharedSettings:custom,settingsPresets:[{id:'default',prompt:old},{id:'b',prompt:'riêng'}]},next);
  assert.equal(changed,2);assert.equal(patch.settings.prompt,next);assert.equal(patch.settings.model,'m');
  assert.equal(patch.sharedSettings,undefined);assert.equal(patch.settingsPresets[0].prompt,next);assert.equal(patch.settingsPresets[1].prompt,'riêng');
 }
 const {patch,changed}=await migrateDefaultPrompts({settings:custom},next);
 assert.equal(changed,0);assert.deepEqual(patch,{promptRevision:PROMPT_REVISION});
});
