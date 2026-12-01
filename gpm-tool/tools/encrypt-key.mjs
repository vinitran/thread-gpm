// Tạo gpm-tool/bundled-key.enc.json từ API key và mật khẩu mở app.
// Key đọc từ HOANXU_API_KEY (ví dụ: node --env-file=.env tools/encrypt-key.mjs).
// Thêm --proxy để mã hoá khoá API xoay IP (HOANXU_PROXY_API_KEY) vào proxy-rotate-key.enc.json.
// Mật khẩu đọc từ HOANXU_KEY_PASSWORD, hoặc hỏi ẩn trong terminal nếu không đặt biến.
// Dùng cùng một mật khẩu cho cả hai file: app mở khoá cả hai trong một lần nhập.
// File tạo ra chỉ chứa key đã mã hoá nên được phép commit; không commit .env.
import {writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {BUNDLED_KEY_FILE,encryptKey,decryptKey} from '../bundled-key.mjs';
import {ROTATE_KEY_FILE} from '../proxy-rotate.mjs';

const forProxy=process.argv.includes('--proxy'),envName=forProxy?'HOANXU_PROXY_API_KEY':'HOANXU_API_KEY',target=forProxy?ROTATE_KEY_FILE:BUNDLED_KEY_FILE;

async function ask(question){
 if(!process.stdin.isTTY)throw Error('Đặt biến HOANXU_KEY_PASSWORD hoặc chạy script trong terminal để nhập mật khẩu.');
 process.stdout.write(question);process.stdin.setRawMode(true);process.stdin.resume();
 let value='';
 return new Promise((resolve,reject)=>{
  const done=()=>{process.stdin.off('data',onData);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');};
  const onData=chunk=>{
   for(const ch of chunk.toString('utf8')){
    if(ch==='\r'||ch==='\n'){done();return resolve(value);}
    if(ch==='\u0003'){done();return reject(Error('Đã huỷ.'));}
    if(ch==='\u007f'||ch==='\b'){value=value.slice(0,-1);continue;}
    value+=ch;
   }
  };
  process.stdin.on('data',onData);
 });
}

const apiKey=process.env[envName]?.trim();
if(!apiKey)throw Error('Chưa có '+envName+'. Chạy: node --env-file=.env tools/encrypt-key.mjs'+(forProxy?' --proxy':''));
let password=process.env.HOANXU_KEY_PASSWORD;
if(!password){
 password=await ask('Mật khẩu mở app: ');
 if(password!==await ask('Nhập lại mật khẩu: '))throw Error('Hai lần nhập mật khẩu không khớp.');
}
const bundle=await encryptKey(apiKey,password);
if(await decryptKey(bundle,password)!==apiKey)throw Error('Kiểm tra giải mã thất bại.');
await writeFile(target,JSON.stringify(bundle,null,2)+'\n');
console.log('Đã ghi '+fileURLToPath(target)+' · mã key '+bundle.id);
console.log('Máy nào đã mở khoá mã cũ sẽ được hỏi mật khẩu 1 lần nữa sau khi cập nhật.');
