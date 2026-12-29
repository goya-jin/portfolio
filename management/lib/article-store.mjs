import {createHash} from 'node:crypto';
import {ID,SLUG,MAX_GIT_MEDIA,mediaKind,publication,projectPost} from './article-model.mjs';
const file=(tree,path)=>tree.find(x=>x.type==='blob'&&x.path===path);
const err=(message,status=400)=>Object.assign(Error(message),{status});
export const articlePath=id=>'content/articles/'+id+'.json';
export const postPath=slug=>'content/posts/'+slug+'.md';
const decode=b=>Buffer.from(b.content,'base64').toString('utf8');
export async function snapshot(api,branch='main'){
 const ref=await api('/git/ref/heads/'+branch),head=ref.object.sha,commit=await api('/git/commits/'+head),base=commit.tree.sha;
 const t=await api('/git/trees/'+base+'?recursive=1');
 if(t.truncated)throw err('저장소 목록을 전부 확인하지 못했습니다.');
 return {head,base,tree:t.tree,branch};
}
export async function commitEntries(api,s,entries,message){
 const tree=await api('/git/trees','POST',{base_tree:s.base,tree:entries});
 const commit=await api('/git/commits','POST',{message,tree:tree.sha,parents:[s.head]});
 if((await api('/git/ref/heads/'+s.branch)).object.sha!==s.head)throw err('동시 수정이 발생했습니다. 초안은 보존됩니다. 최신 글을 확인해 주세요.',409);
 await api('/git/refs/heads/'+s.branch,'PATCH',{sha:commit.sha,force:false});
 return commit.sha;
}
export async function loadArticle(api,s,id){
 if(!ID.test(id))throw err('Article ID 오류');
 const entry=file(s.tree,articlePath(id));if(!entry)throw err('글을 찾을 수 없습니다.',404);
 const article=JSON.parse(decode(await api('/git/blobs/'+entry.sha)));
 const projection=file(s.tree,postPath(article.slug));
 if(!projection)throw err('발행 파일이 누락되었습니다. Git 이력에서 복구해 주세요.',409);
 return {article,sha:entry.sha,postSha:projection.sha};
}
export async function listArticles(api,s){
 const entries=s.tree.filter(x=>x.type==='blob'&&/^content\/articles\/[a-f0-9-]+\.json$/i.test(x.path));
 const results=[];
 for(let i=0;i<entries.length;i+=6)results.push(...await Promise.all(entries.slice(i,i+6).map(async e=>{
  const a=JSON.parse(decode(await api('/git/blobs/'+e.sha)));return {id:a.id,title:a.title,date:a.date,slug:a.slug};
 })));
 return results.sort((a,b)=>b.date.localeCompare(a.date)||a.slug.localeCompare(b.slug));
}
export async function loadLegacyDraft(api,s,slug){
 if(!SLUG.test(slug))throw err('글 주소 오류');
 const post=file(s.tree,postPath(slug));if(!post)throw err('기존 글을 찾을 수 없습니다.',404);
 const {importLegacyArticle}=await import('./article-legacy.mjs');
 const article=importLegacyArticle(decode(await api('/git/blobs/'+post.sha)),slug,post.sha);
 return {article,sha:null,postSha:post.sha};
}
export async function publishArticle(api,input,branch='main'){
 const a=input?.article;
 if(!a||!ID.test(a.id)||!SLUG.test(a.slug))throw err('Article ID 또는 주소 오류');
 const s=await snapshot(api,branch),entry=file(s.tree,articlePath(a.id)),post=file(s.tree,postPath(a.slug));
 let previous=null;
 if(entry){
  const loaded=await loadArticle(api,s,a.id);previous=loaded.article;
  if(loaded.sha!==input.sha||loaded.postSha!==input.postSha||previous.slug!==a.slug)throw err('이 글이 다른 곳에서 변경되었습니다. 초안을 보존하고 다시 불러와 주세요.',409);
  // Refuse an out-of-band edit of the projected HTML even if a caller refreshes its SHA.
  const actual=decode(await api('/git/blobs/'+loaded.postSha));
  if(actual!==projectPost(previous))throw err('발행본이 외부에서 변경되었습니다. 원본을 확인해 주세요.',409);
 }else if(post&&!input.sha&&input.postSha===post.sha){
  const imported=await loadLegacyDraft(api,s,a.slug);
  if(imported.article.id!==a.id)throw err('기존 글의 전환 ID가 변경되었습니다.',409);
  previous=imported.article;
 }else if(input.sha||input.postSha||post)throw err('이미 사용 중인 글 주소입니다.',409);
 const {legacy:_untrustedLegacy,...candidate}=a;
 const published=publication(candidate,previous,input.mode);
 if(previous?.legacy){
  const {legacyFingerprint}=await import('./article-legacy.mjs');
  if(legacyFingerprint(published)!==previous.legacy.baseline)throw err('기존 한국어 글을 보존하려면 원문, 날짜, 서식을 변경하지 않고 영어만 편집해 주세요.',409);
  published.legacy=previous.legacy;
 }
 for(const b of published.blocks.filter(b=>b.type==='media'))for(const i of b.items)for(const src of [i.src,i.poster].filter(Boolean)){
  if(src.startsWith('assets/')&&!file(s.tree,src))throw err('저장소에서 미디어를 찾을 수 없습니다: '+src);
 }
 const content=JSON.stringify(published,null,2)+'\n',projection=projectPost(published);
 const blobs=await Promise.all([content,projection].map(content=>api('/git/blobs','POST',{content,encoding:'utf-8'})));
 const commit=await commitEntries(api,s,[{path:articlePath(a.id),mode:'100644',type:'blob',sha:blobs[0].sha},{path:postPath(a.slug),mode:'100644',type:'blob',sha:blobs[1].sha}],'Publish Writing article: '+published.title);
 return {article:published,sha:blobs[0].sha,postSha:blobs[1].sha,commit,url:'https://goya-jin.github.io/portfolio/writing/'+a.slug+'/index.html?v='+commit.slice(0,12)};
}
const types={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-m4v':'m4v'};
export async function storeMedia(api,{bytes,type},branch='main'){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_GIT_MEDIA||!types[type])throw err('GitHub 업로드는 3MiB 이하의 지원되는 이미지·영상만 가능합니다.');
 const s=await snapshot(api,branch);
 const gitSha=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 const existing=s.tree.find(x=>x.type==='blob'&&x.sha===gitSha&&x.path.startsWith('assets/')&&mediaKind(x.path)&&mediaKind(x.path)===(type.startsWith('image/')?'image':'video'));
 if(existing)return {src:existing.path,reused:true};
 // Bound new asset commits; don't fill the Pages deployment beyond its safe headroom.
 const assetBytes=s.tree.filter(x=>x.type==='blob'&&x.path.startsWith('assets/')).reduce((sum,x)=>sum+(x.size||0),0);
 if(assetBytes+bytes.length>800*1000*1000)throw err('GitHub Pages 파일 용량이 800MB에 근접했습니다. 새 영상은 외부 스토리지를 사용해 주세요.',413);
 const digest=createHash('sha256').update(bytes).digest('hex'),path='assets/writing/shared/'+digest+'.'+types[type];
 if(file(s.tree,path))throw err('미디어 경로 충돌',409);
 const blob=await api('/git/blobs','POST',{content:bytes.toString('base64'),encoding:'base64'});
 await commitEntries(api,s,[{path,mode:'100644',type:'blob',sha:blob.sha}],'Add shared Writing media');
 return {src:path,reused:false};
}
export function listMedia(s){return s.tree.filter(x=>x.type==='blob'&&x.path.startsWith('assets/')&&mediaKind(x.path)).map(x=>({src:x.path,name:x.path.split('/').pop(),kind:mediaKind(x.path),size:x.size}));}
export function articleWritesAllowed(env=process.env){return env.VERCEL_ENV==='production'&&env.VERCEL_GIT_COMMIT_REF==='main';}
