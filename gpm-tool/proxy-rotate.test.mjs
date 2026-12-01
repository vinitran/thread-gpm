import test from 'node:test';
import assert from 'node:assert/strict';
import {rotateProxy} from './proxy-rotate.mjs';

const ok={ok:true,state:'done',changed:true,ip:'171.253.232.116',oldIp:'27.67.136.16',newIp:'171.253.232.116',seconds:12,
 proxy:{host:'157.66.218.113',port:62628,username:'u1',password:'p1',line:'157.66.218.113:62628:u1:p1',http:'http://u1:p1@157.66.218.113:62628'}};
const reply=(status,body)=>({status,ok:status>=200&&status<300,json:async()=>body});
function fake(...responses){const calls=[];return {calls,fetch:async(url,init)=>{calls.push({url,headers:init.headers});const next=responses.shift();if(next instanceof Error)throw next;return next;}};}
const fast={wait:async()=>{}};

test('rotate sends the key in a header and returns the proxy line',async()=>{
 const f=fake(reply(200,ok));
 const r=await rotateProxy(' key-1 ',{fetch:f.fetch,...fast});
 assert.deepEqual(r,{proxy:'157.66.218.113:62628:u1:p1',ip:'171.253.232.116',oldIp:'27.67.136.16',changed:true,seconds:12});
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].headers['X-API-Key'],'key-1');assert.ok(!f.calls[0].url.includes('key-1'));
});

test('rotate waits while the phone is still rotating',async()=>{
 const f=fake(reply(202,{ok:false,state:'running'}),reply(200,ok));
 assert.equal((await rotateProxy('k',{fetch:f.fetch,...fast})).ip,'171.253.232.116');assert.equal(f.calls.length,2);
 const busy=fake(reply(202,{state:'running'}),reply(202,{state:'running'}),reply(202,{state:'running'}));
 await assert.rejects(rotateProxy('k',{fetch:busy.fetch,...fast}),/vẫn đang xoay/);
});

test('rotate builds the line when only host fields are returned',async()=>{
 const f=fake(reply(200,{...ok,proxy:{host:'1.2.3.4',port:8080,username:'a',password:'b'}}));
 assert.equal((await rotateProxy('k',{fetch:f.fetch,...fast})).proxy,'1.2.3.4:8080:a:b');
});

test('rotate explains API errors without leaking the key',async()=>{
 for(const [status,pattern] of [[401,/sai hoặc đã bị thu hồi/],[429,/quá nhiều lần/],[502,/IP không đổi/],[503,/chưa kết nối ADB/],[500,/HTTP 500/]]){
  const f=fake(reply(status,{ok:false,state:'failed'}));
  await assert.rejects(rotateProxy('secret-key',{fetch:f.fetch,...fast}),e=>pattern.test(e.message)&&!e.message.includes('secret-key'));
 }
 await assert.rejects(rotateProxy('k',{fetch:fake(reply(200,{ok:true})).fetch,...fast}),/không trả thông tin proxy/);
 await assert.rejects(rotateProxy('k',{fetch:fake(new Error('ECONNREFUSED')).fetch,...fast}),/Không gọi được API xoay IP: ECONNREFUSED/);
 await assert.rejects(rotateProxy('',{fetch:fake().fetch}),/chưa có khoá API xoay IP/);
});
