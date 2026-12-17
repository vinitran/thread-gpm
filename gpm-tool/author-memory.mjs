import {DatabaseSync} from 'node:sqlite';
import {BAIT_BLOCK_MS} from '../extension/post-quality.js';

// Danh sách tác giả dùng chung cho mọi profile (cùng file tool.sqlite): ai vừa được một tài khoản của mình
// comment, ai từng đăng bài mồi. Nhờ vậy nhiều tài khoản không cùng vào một tác giả, và bài ảo bị chặn cho cả dàn.
function open(file){
 const db=new DatabaseSync(file);
 try{
  db.exec('PRAGMA busy_timeout=10000;');
  db.exec('CREATE TABLE IF NOT EXISTS author_memory (author TEXT PRIMARY KEY, commented_at INTEGER, bait_at INTEGER, reason TEXT, profile TEXT, updated_at INTEGER NOT NULL)');
  return db;
 }catch(error){db.close();throw error;}
}
export function createAuthorMemory(file,{profile='',now=Date.now}={}){
 return {
  async read(){
   const db=open(file);
   try{
    const since=now()-BAIT_BLOCK_MS;
    db.prepare('DELETE FROM author_memory WHERE updated_at<?').run(since);
    const out={};
    for(const row of db.prepare('SELECT author,commented_at,bait_at FROM author_memory').all())out[row.author]={...(row.commented_at?{commentedAt:row.commented_at}:{}),...(row.bait_at?{baitAt:row.bait_at}:{})};
    return out;
   }finally{db.close();}
  },
  async remember({author,kind,reason=null,at=now()}){
   if(typeof author!=='string'||!author)return;
   const column=kind==='bait'?'bait_at':'commented_at',db=open(file);
   try{
    db.prepare(`INSERT INTO author_memory(author,${column},reason,profile,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(author) DO UPDATE SET ${column}=MAX(COALESCE(${column},0),excluded.${column}),reason=COALESCE(excluded.reason,reason),profile=excluded.profile,updated_at=MAX(updated_at,excluded.updated_at)`)
     .run(author,at,reason,profile,at);
   }finally{db.close();}
  }
 };
}
