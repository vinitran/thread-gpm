import {proxy as checkProxy} from './gpm-api.mjs';

// Xoay IP proxy điện thoại (proxy-xoay.hoanxu.com) rồi trả proxy để gán cho profile mới.
// API chờ xoay xong mới trả lời (thường 10–15 giây, tối đa 90 giây); 202 nghĩa là vẫn đang xoay.
export const ROTATE_ENDPOINT='https://proxy-xoay.hoanxu.com/api/rotate';
export const ROTATE_KEY_FILE=new URL('./proxy-rotate-key.enc.json',import.meta.url);
export const THREADS_SIGNUP_URL='https://www.threads.com/login';

const ERRORS={
 401:'Khoá API xoay IP sai hoặc đã bị thu hồi.',
 429:'Sai khoá xoay IP quá nhiều lần; đợi 1 phút rồi thử lại.',
 502:'Điện thoại đã thử 4 lần nhưng IP không đổi; kiểm tra SIM và dữ liệu di động.',
 503:'Điện thoại proxy chưa kết nối ADB; cắm lại cáp và bật USB debugging.'
};

export async function rotateProxy(apiKey,{fetch=globalThis.fetch,endpoint=ROTATE_ENDPOINT,attempts=3,timeoutMs=100000,retryDelayMs=3000,wait=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof apiKey!=='string'||!apiKey.trim())throw Error('App chưa có khoá API xoay IP. Nhập mật khẩu mở app trước.');
 for(let attempt=1;attempt<=attempts;attempt++){
  let response,data;
  try{
   response=await fetch(endpoint,{headers:{'X-API-Key':apiKey.trim(),Accept:'application/json'},signal:AbortSignal.timeout(timeoutMs)});
   data=await response.json().catch(()=>({}));
  }catch(e){throw Error('Không gọi được API xoay IP: '+(e.name==='TimeoutError'?'quá thời gian chờ.':e.message));}
  if(response.status===202||data?.state==='running'){if(attempt<attempts){await wait(retryDelayMs);continue;}throw Error('Điện thoại vẫn đang xoay IP sau nhiều lần chờ; thử lại sau ít phút.');}
  if(ERRORS[response.status])throw Error(ERRORS[response.status]);
  if(!response.ok||data?.ok!==true)throw Error('Xoay IP thất bại'+(data?.message?': '+data.message:' (HTTP '+response.status+').'));
  const p=data.proxy||{};
  const line=typeof p.line==='string'&&p.line?p.line:p.host&&p.port&&p.username?`${p.host}:${p.port}:${p.username}:${p.password??''}`:'';
  if(!line)throw Error('API xoay IP không trả thông tin proxy.');
  return {proxy:checkProxy(line),ip:String(data.newIp||data.ip||''),oldIp:String(data.oldIp||''),changed:data.changed!==false,seconds:Number(data.seconds)||0};
 }
}
