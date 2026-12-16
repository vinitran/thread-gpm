// Biến tấu từng lượt bình luận để AI không lặp một khuôn câu.
// persona: giọng riêng cố định theo profile (mỗi tài khoản một kiểu gõ).
// brief: hướng viết, độ dài, ý cần nêu và gợi ý câu chữ đổi ngẫu nhiên mỗi lượt.
const pick=(list,random)=>list[Math.floor(random()*list.length)];
function shuffle(list,random){const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const sample=(list,n,random)=>shuffle(list,random).slice(0,n);
export function seededRandom(seed){
 let h=1779033703^String(seed).length;
 for(const c of String(seed)){h=Math.imul(h^c.codePointAt(0),3432918353);h=h<<13|h>>>19;}
 return ()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);h^=h>>>16;return (h>>>0)/4294967296;};
}

const SLANG=['viết tắt ít, gần như đủ dấu, giọng hiền','viết tắt vừa phải (k, đc, r, j, cx, nma, lun)','viết tắt nhiều kiểu teen (ko, hong, khum, z, dị, j, đc, cx, nma, trc, ns, mng)'];
const ADDRESS=['bà','b','ní','mom','chế','mấy bà','cậu'];
const SELF=['tui','t','mình'];
const EMOJI=['hầu như k dùng emoji','thường 1 emoji ở cuối','0 đến 2 emoji','thỉnh thoảng =))) thay emoji','ít emoji, thỉnh thoảng 🥹 hay ✨','không dùng emoji'];
const CASING=['luôn viết chữ thường','luôn viết chữ thường','viết hoa đầu câu'];
const PARTICLES=['á','nha','nè','z','đó','luôn','hen','ha','nhe','nhaa','dị','ó'];
const PUNCT=['ít dấu chấm, hay bỏ dấu cuối câu','dùng dấu phẩy nối ý, cuối câu có khi không chấm'];
export function persona(profileId='default'){
 const r=seededRandom('hoanxu-persona:'+profileId);
 return {slang:pick(SLANG,r),address:sample(ADDRESS,2,r),self:pick(SELF,r),emoji:pick(EMOJI,r),casing:pick(CASING,r),particles:sample(PARTICLES,3,r),punct:pick(PUNCT,r)};
}
export function personaText(p){
 return 'GIỌNG RIÊNG CỦA TÀI KHOẢN NÀY: '+p.slang+'; xưng '+p.self+'; gọi người đăng là '+p.address.join(' hoặc ')+' (hoặc không gọi); '+p.emoji+'; '+p.casing+'; '+p.punct+'; hay dùng tiếng đệm '+p.particles.join(', ')+' (mỗi câu tối đa 1 tiếng đệm cuối, không lặp 2 lần liền).';
}

// Câu tham khảo giọng gen Z, chủ đề khác hẳn bài thật để AI học nhịp chứ không chép ý.
const VOICE=['ủa đôi này lên chân xinh dữ z, màu kem dễ phối ghê','đọc tới khúc deadline 2h sáng là thấy mình trong đó r','son màu này mùa đông đánh lên là auto có sức sống','mèo nhìn mặt láo mà cưng xỉu','đà lạt mùa này đêm xuống lạnh gắt lắm, nhớ mang áo dày nha','nghe thôi là thấy mệt giùm á, nay nghỉ ngơi xíu đi','set đồ ngủ nhìn mềm mềm muốn rinh liền','trời ơi mưa vậy còn phải ra đường là thương ghê','đúng kiểu đời sinh viên, đọc mà cười xỉu','kệ lắp xong nhìn gọn hẳn, góc nhỏ để vầy là hết bừa','giá này mà ra chất vậy là ổn áp r','real luôn, mua về xong mới thấy mình k cần lắm =)))','cứu, nhìn mlem quá giờ này đói thiệt','nghe hợp lý mà sao ví phản đối','chời ơi xinh xỉu, mặc đi cà phê là hết nước chấm','khúc cuối đúng plot twist luôn á','mấy món nhỏ nhỏ cộng lại mới sợ chứ món to còn tính trước đc','màu này hợp da ngăm nè, lên ảnh tươi hẳn','thề nhìn cái giá xong tỉnh cả ngủ','ai mà chịu nổi combo này trời'];
const ANGLES=['trả lời hoặc góp ý thật cho bài trước, phần app để cuối như vừa sực nhớ','đồng cảm 1 câu ngắn rồi rủ thử app','gắn app thẳng vào câu trả lời cho bài, không tách thành phần riêng','hỏi lại người đăng 1 câu ngắn về bài rồi chen chuyện app','trêu nhẹ chi tiết trong bài rồi mới nhắc app (bài buồn hoặc nghiêm túc thì bỏ trêu)','góp 1 mẹo nhỏ liên quan bài, app là mẹo kèm theo','khen hoặc phản ứng 1 chi tiết rồi nhắc app thật gọn'];
const OPENERS=['vào thẳng chi tiết trong bài','1 tiếng cảm thán rồi vào chuyện','1 câu hỏi ngắn','nêu ý kiến của mình','nhắc lại 1 chi tiết trong bài rồi phản ứng'];
const LENGTHS=[[70,140,'rất ngắn, 1 đến 2 câu'],[110,190,'ngắn'],[150,240,'vừa'],[200,300,'dài hơn chút']];
const TRANSITIONS=['à mà','nói nhỏ nè','tip nhỏ','btw','nhân tiện','à quên','mà nếu vẫn mua thì','mà mua thì nhớ','mẹo nhỏ là','nếu có đặt thì','còn vụ tiết kiệm thì','sẵn nói lun','à còn nữa'];
const INVITES=['tải hoàn xu về xài thử','cài hoàn xu thử đi','down app hoàn xu về','xài thử hoàn xu coi','lên store tải hoàn xu','thử app hoàn xu nha','cài con app hoàn xu','tải hoàn xu mà xài','kiếm app hoàn xu cài vô'];
const FACTS={
 cashback:['đặt qua app là có tiền hoàn','mua qua đó còn được hoàn tiền','đơn nào đi qua app cũng có hoàn','mỗi đơn đều được hoàn','mua xong có tiền hoàn về','đặt đơn qua đó là ăn thêm tiền hoàn','mua y chang mà còn có hoàn','đi đơn qua app là được hoàn','có khoản hoàn lại cho từng đơn','chốt đơn xong còn nhận lại ít tiền','mua như bình thường mà có hoàn','lên đơn bằng hoàn xu là có tiền về'],
 stk:['tiền hoàn tự về stk','tiền tự đổ về tk khỏi làm j','tự chuyển về stk lun','hoàn xong nằm sẵn trong stk'],
 unlimited:['k giới hạn','bao nhiêu đơn cũng hoàn','hoàn k giới hạn','k có giới hạn j hết'],
 voucher:['vẫn áp voucher sàn như thường','săn mã sàn xong vẫn có hoàn','mã giảm của sàn vẫn xài đc','áp voucher xong vẫn được hoàn tiếp'],
 used:['t xài r, hoàn nhanh lắm','tui có dùng, tiền về stk lẹ','mình xài thấy hoàn nhanh á','t dùng r nên mới chỉ á']
};
// Cụm AI hay lặp; mỗi lượt cấm ngẫu nhiên 2 cụm để câu chữ phải đổi.
const WORN=['đặt qua app','được hoàn tiền','voucher sàn vẫn áp','tải về xài thử','dùng thấy hoàn nhanh','tiền tự về stk','qua app trên sàn','dùng thử nha','tiện thì','à mà','trên sàn S thì','thì tải Hoàn Xu'];
const FACT_NAMES={platform:'đúng 1 nền tảng hợp với bài (đồ ăn → S food, đồ trên tiktok shop → tíc tóc, còn lại → sàn S)',stk:'tiền tự về stk',unlimited:'không giới hạn',voucher:'vẫn áp voucher sàn',used:'mình đã dùng, hoàn nhanh'};
export function promotionBrief(random=Math.random){
 const length=pick(LENGTHS,random);
 const others=['stk','unlimited','voucher','used'];
 const extras=random()<.65?['platform',...sample(others,random()<.45?1:0,random)]:sample(others,random()<.6?1:2,random);
 const hints=[...sample(FACTS.cashback,2,random),...extras.filter(k=>FACTS[k]).flatMap(k=>sample(FACTS[k],2,random))];
 return {angle:pick(ANGLES,random),opener:pick(OPENERS,random),length,extras,transitions:sample(TRANSITIONS,3,random),invites:sample(INVITES,2,random),hints,voice:sample(VOICE,3,random),avoid:sample(WORN,2,random)};
}
export function briefText(b){
 return ['YÊU CẦU RIÊNG CHO LƯỢT NÀY (ưu tiên hơn hướng dẫn chung nếu khác; điều nào không hợp bài thì bỏ qua):',
  '- Hướng viết: '+b.angle+'.',
  '- Mở đầu bằng '+b.opener+'.',
  '- Độ dài: '+b.length[2]+', khoảng '+b.length[0]+' đến '+b.length[1]+' ký tự.',
  '- Về Hoàn Xu chỉ cần: tên Hoàn Xu đúng 1 lần, 1 lời rủ tải hoặc dùng thử, ý được hoàn tiền'+(b.extras.length?'; thêm '+b.extras.map(k=>FACT_NAMES[k]).join('; '):'')+'. Các ý cố định khác về app lượt này bỏ qua.',
  '- Không kể mình hay mua, hay đặt món gì, kể cả qua app; không kể thói quen chi tiêu hay chuyện riêng của mình.',
  '- Lượt này không dùng các cụm: '+b.avoid.join(', ')+'.',
  '- Gợi ý câu chữ, chỉ để lấy ý, phải tự nói theo cách khác: chuyển ý kiểu '+b.transitions.join(' / ')+'; rủ kiểu '+b.invites.join(' / ')+'; ý app kiểu '+b.hints.join(' / ')+'.',
  '- Nhịp gõ gen Z tham khảo (chủ đề khác, đừng chép): '+b.voice.join(' / ')+'.'
 ].join('\n');
}
export function regularBrief(random=Math.random){
 const length=pick([[40,90,'rất ngắn'],[60,130,'ngắn'],[100,180,'vừa']],random);
 return {angle:pick(['phản ứng cảm xúc thật với 1 chi tiết','trả lời đúng câu hỏi của bài bằng 1 ý cụ thể','hỏi lại người đăng 1 câu tò mò','trêu nhẹ thân thiện (bài nghiêm túc thì bỏ)','đồng cảm ngắn gọn','khen 1 chi tiết cụ thể'],random),length,voice:sample(VOICE,3,random)};
}
export function regularBriefText(b){
 return ['YÊU CẦU RIÊNG CHO LƯỢT NÀY: '+b.angle+'; '+b.length[2]+', khoảng '+b.length[0]+' đến '+b.length[1]+' ký tự.',
  'Viết như user gen Z Threads gõ vội: chữ thường, viết tắt tự nhiên, không giọng trợ lý, không khuyên kiểu chuyên gia, không gọi người đăng là bạn, không kể chuyện hay thói quen của bản thân, không ngoặc kép, không gạch ngang.',
  'Nhịp gõ tham khảo (chủ đề khác, đừng chép): '+b.voice.join(' / ')+'.'].join('\n');
}
export function recentText(recent=[],kind='promotion'){
 const list=recent.filter(t=>typeof t==='string'&&t.trim()).slice(-5);
 if(!list.length)return '';
 const openers=[...new Set(list.map(t=>t.trim().split(/\s+/).slice(0,2).join(' ').replace(/[,.!?]+$/,'').toLowerCase()))];
 return 'BÌNH LUẬN GẦN ĐÂY CỦA TÀI KHOẢN NÀY, lượt này phải khác hẳn: không dùng lại câu mở đầu, '+(kind==='regular'?'cách phản ứng':'cách chuyển ý, cách rủ tải, cách nói về app')+' hay bất kỳ cụm nào từ 4 chữ trở lên trong đây:\n'+list.map((t,i)=>(i+1)+'. '+t.replace(/\s+/g,' ').slice(0,500)).join('\n')+'\nKhông mở đầu bằng: '+openers.join(' / ')+'.';
}
// Ghép phần biến tấu gửi kèm system prompt; không tính vào chữ ký cache.
export function variationText({kind='promotion',profileId,recent=[],random=Math.random}={}){
 const p=personaText(persona(profileId));
 if(kind==='regular')return [p,regularBriefText(regularBrief(random)),recentText(recent,'regular')].filter(Boolean).join('\n\n');
 return [p,briefText(promotionBrief(random)),recentText(recent)].filter(Boolean).join('\n\n');
}
// Dọn dấu kiểu AI: ngoặc kép, gạch ngang dài, xuống dòng (ô comment so khớp nguyên văn).
export function tidyComment(text){
 return text.replace(/[“”„«»"]/g,'').replace(/(\d)\s*[–—]\s*(\d)/g,'$1 tới $2').replace(/\s+[–—-]\s+|[–—]/g,', ').replace(/\s*\n+\s*/g,' ').replace(/ {2,}/g,' ').replace(/\s+([,.!?])/g,'$1').replace(/,\s*,/g,',').trim();
}
