// Lọc bài trước khi gọi AI, để không comment vào bài ảo:
// - bài mồi chỉ hỏi giá, xin link, "ib" (seeding hay đăng kiểu này),
// - nhiều tác giả đăng cùng một nội dung trong một lượt lướt,
// - tác giả từng đăng bài mồi, hoặc vừa được một tài khoản của mình comment,
// - với lượt giới thiệu: bài ít tương tác thật, quá cũ hoặc quá đông bình luận.
export const QUALITY_DEFAULTS={minPromotionLikes:10,minPromotionReplies:3,maxPostAgeHours:24};
export const CROWDED_REPLIES=150,FRESH_MINUTES=60,FRESH_MIN_ENGAGEMENT=3;
export const AUTHOR_COOLDOWN_MS=3*24*60*60*1000,BAIT_BLOCK_MS=30*24*60*60*1000;
export const REASONS={
 low:'ít tương tác',old:'bài quá cũ',crowded:'quá đông bình luận',
 bait:'bài mồi hỏi giá/xin link',seeding:'nội dung trùng giữa nhiều tác giả',
 'bait-author':'tác giả từng đăng bài mồi','recent-author':'đã comment tác giả này trong 3 ngày'
};

// "12" → 12, "1,2K" / "1.2K" / "1,2 N" → 1200, "3 Tr" → 3000000, "1.234" → 1234; không có số → 0.
export function parseCount(value){
 if(value===null||value===undefined)return 0;
 if(typeof value==='number')return Number.isFinite(value)?Math.max(0,Math.round(value)):null;
 const text=String(value).trim().toLowerCase();
 if(!text)return 0;
 const m=text.match(/(\d+(?:[.,]\d+)*)\s*(nghìn|ngàn|triệu|tỷ|tr|k|n|m|b)?(?!\p{L})/u);
 if(!m)return null;
 const unit=m[2],digits=m[1];
 if(unit){const mult={k:1e3,n:1e3,nghìn:1e3,ngàn:1e3,m:1e6,tr:1e6,triệu:1e6,b:1e9,tỷ:1e9}[unit];return Math.round(Number(digits.replace(',','.'))*mult);}
 if(/^\d{1,3}([.,]\d{3})+$/.test(digits))return Number(digits.replace(/[.,]/g,''));
 return Math.round(Number(digits.replace(',','.')));
}
export function ageMinutes(post,now){
 const at=Date.parse(post?.published_at||'');
 return Number.isFinite(at)?Math.max(0,Math.round((now-at)/60000)):null;
}
// counts thiếu hẳn = không rõ (null); counts có mà nút không hiện số = 0.
export function postSignals(post,now){
 const known=!!post?.counts&&typeof post.counts==='object';
 return {likes:known?parseCount(post.counts.likes):null,replies:known?parseCount(post.counts.replies):null,age_minutes:ageMinutes(post,now)};
}
// Lý do không đủ điều kiện cho lượt giới thiệu, hoặc null khi đạt (hoặc khi không đọc được số liệu).
export function promotionGate(signals,config={}){
 const c={...QUALITY_DEFAULTS,...config};
 if(signals.age_minutes!=null&&signals.age_minutes>c.maxPostAgeHours*60)return 'old';
 if(signals.likes==null&&signals.replies==null)return null;
 const likes=signals.likes||0,replies=signals.replies||0;
 if(replies>CROWDED_REPLIES)return 'crowded';
 if(likes>=c.minPromotionLikes||replies>=c.minPromotionReplies)return null;
 if(signals.age_minutes!=null&&signals.age_minutes<FRESH_MINUTES&&likes+replies>=FRESH_MIN_ENGAGEMENT)return null;
 return 'low';
}

export const fold=text=>String(text||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase();
export const plainWords=text=>fold(text).replace(/https?:\/\/\S+/g,' ').replace(/[#@][^\s]+/g,' ').replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean);
const STRONG=[/\bgia bao nhieu\b/,/\bbao nhieu tien\b/,/\bbn tien\b/,/(?<!\b(tham|quoc|chuyen|an) )\bgia (bn|nhieu|sao|ntn|the nao)\b/,/\b(xin|check|bao) gia\b/,/\bxin (cai |cho )?link\b/,/\bcho (minh |em |tui |t )?xin link\b/,/\blink (dau|mua|sp|shop|o dau)\b/,/\bai co link\b/,/\bcheck (ib|inbox)\b/,/\b(ib|inbox)\b/,/\bxin (info|ten sp|ten san pham)\b/];
const WEAK=[/\bmua (o )?dau\b/,/\bshop nao\b/,/\bten shop\b/,/\bai biet (mua|shop|ten|cho|o dau)\b/,/\b(order|dat) o dau\b/,/\b(cho nao|o dau) ban\b/,/\bten (sp|san pham)\b/];
// Bài ngắn chỉ hỏi giá/xin link/"ib", hoặc ảnh sản phẩm kèm một câu hỏi mua ở đâu: kiểu bài seeding.
export function baitReason(post){
 const words=plainWords(post?.text);if(!words.length)return null;
 const text=words.join(' ');
 const media=(post.images?.length||0)+(post.videos?.length||0)+(post.mediaTypes?.length||0)>0;
 if(words.length<=25&&STRONG.some(r=>r.test(text)))return 'bait';
 if(words.length<=14&&media&&WEAK.some(r=>r.test(text)))return 'bait';
 return null;
}
// Khóa của các bài mà một tác giả khác cũng đăng gần y hệt (từ 4 chữ trở lên, trùng ≥80% số chữ).
export function repeatedAcrossAuthors(posts,key=p=>p.url){
 const items=posts.map(p=>({p,words:new Set(plainWords(p.text))})).filter(x=>x.words.size>=4),hit=new Set();
 for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
  const a=items[i],b=items[j];if(!a.p.author||a.p.author===b.p.author)continue;
  let shared=0;for(const w of a.words)if(b.words.has(w))shared++;
  if(shared/(a.words.size+b.words.size-shared)>=.8){hit.add(key(a.p));hit.add(key(b.p));}
 }
 return hit;
}
export function authorBlock(author,memory,now){
 const m=memory?.[author];if(!m)return null;
 if(m.baitAt&&now-m.baitAt<BAIT_BLOCK_MS)return 'bait-author';
 if(m.commentedAt&&now-m.commentedAt<AUTHOR_COOLDOWN_MS)return 'recent-author';
 return null;
}
export function authorFromURL(url){try{const part=new URL(url).pathname.split('/')[1]||'';return part.startsWith('@')?part.slice(1):null;}catch{return null;}}
// Gộp nhiều nguồn {author:{commentedAt,baitAt}}, giữ mốc mới nhất.
export function mergeAuthorMemory(...sources){
 const out={};
 for(const source of sources)for(const [author,m] of Object.entries(source||{})){
  if(!author||!m)continue;const o=out[author]??={};
  for(const key of ['commentedAt','baitAt'])if(Number.isFinite(m[key]))o[key]=Math.max(o[key]||0,m[key]);
 }
 return out;
}
export function pruneAuthorMemory(memory,now,limit=3000){
 const keep=Object.entries(memory||{}).filter(([,m])=>Math.max(m.commentedAt||0,m.baitAt||0)>now-BAIT_BLOCK_MS)
  .sort((a,b)=>Math.max(b[1].commentedAt||0,b[1].baitAt||0)-Math.max(a[1].commentedAt||0,a[1].baitAt||0)).slice(0,limit);
 return Object.fromEntries(keep);
}
// Chia bài thành bài giữ lại (kèm engagement cho AI) và bài bị loại (kèm lý do).
export function screenPosts(posts,{now,kind='promotion',config={},memory={}}={}){
 const keep=[],dropped=[],baitAuthors=new Map();
 const repeated=repeatedAcrossAuthors(posts);
 for(const post of posts){
  const engagement=postSignals(post,now),gate=promotionGate(engagement,config);
  const reason=authorBlock(post.author,memory,now)||(baitReason(post)||(repeated.has(post.url)?'seeding':null))||(kind==='promotion'?gate:null);
  if(reason){dropped.push({post,reason});if(['bait','seeding'].includes(reason)&&post.author)baitAuthors.set(post.author,reason);continue;}
  keep.push({...post,engagement,promotionReady:gate===null});
 }
 // Bài khác của tác giả vừa bị phát hiện đăng bài mồi trong cùng lượt cũng bỏ.
 const kept=keep.filter(post=>{if(!baitAuthors.has(post.author))return true;dropped.push({post,reason:'bait-author'});return false;});
 return {keep:kept,dropped,baitAuthors:[...baitAuthors].map(([author,reason])=>({author,reason}))};
}
export function droppedSummary(dropped){
 const counts={};for(const {reason} of dropped)counts[reason]=(counts[reason]||0)+1;
 return Object.entries(counts).sort((a,b)=>b[1]-a[1]).map(([r,n])=>n+' '+(REASONS[r]||r)).join(', ');
}
