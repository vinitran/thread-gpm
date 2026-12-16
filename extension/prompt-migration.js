// Đổi prompt mặc định cho máy đã cài: chỉ thay prompt còn y nguyên bản mặc định cũ, prompt đã tự sửa giữ nguyên.
export const PROMPT_REVISION='2026-12-17-genz-variation';
// SHA-256 của các prompt mặc định cũ (bỏ khoảng trắng đầu/cuối, xuống dòng kiểu LF).
export const LEGACY_DEFAULT_PROMPT_SHA256=Object.freeze(['a31914989e7829166d0f2e018a7fa9928aa37661fd992601cb89f59bd495496e']);
export async function promptHash(text){
 const bytes=new TextEncoder().encode(String(text).replace(/\r\n/g,'\n').trim());
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export async function isLegacyDefaultPrompt(text){
 return typeof text==='string'&&!!text.trim()&&LEGACY_DEFAULT_PROMPT_SHA256.includes(await promptHash(text));
}
// Trả bản sao đã đổi prompt mặc định cũ sang mới cho settings, sharedSettings và các bộ prompt.
export async function migrateDefaultPrompts(value,nextPrompt){
 const swap=async item=>item&&typeof item==='object'&&await isLegacyDefaultPrompt(item.prompt)?{...item,prompt:nextPrompt}:item;
 const patch={promptRevision:PROMPT_REVISION};let changed=0;
 for(const key of ['settings','sharedSettings']){if(value[key]){const next=await swap(value[key]);if(next!==value[key]){patch[key]=next;changed++;}}}
 if(Array.isArray(value.settingsPresets)){const next=await Promise.all(value.settingsPresets.map(swap));if(next.some((p,i)=>p!==value.settingsPresets[i])){patch.settingsPresets=next;changed+=next.filter((p,i)=>p!==value.settingsPresets[i]).length;}}
 return {patch,changed};
}
