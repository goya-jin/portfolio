// Browser-only simulation: no network, credentials, live paths or API requests.
import {publication,projectPost,mediaKind} from './article-model.mjs';
const prefix='writing-cms-sandbox-v1:publication:';
const mimeExt={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif','image/avif':'avif','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-m4v':'m4v'};
const dbName='writing-cms-sandbox-v1';
export function sandboxPublications(storage){
 return Object.keys(storage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(storage.getItem(k)));
}
export function publishSandbox(storage,input,mediaPaths){
 const {article,sha,postSha,mode}=input,prior=JSON.parse(storage.getItem(prefix+article.id)||'null');
 if(prior?(prior.sha!==sha||prior.postSha!==postSha):sha||postSha)throw Error('다른 테스트 수정이 있습니다. 최신 게시본을 불러오세요.');
 const saved=publication(article,prior?.article||null,mode);
 for(const block of saved.blocks.filter(b=>b.type==='media'))for(const item of block.items)for(const src of [item.src,item.poster].filter(Boolean))if(!mediaPaths.has(src))throw Error('테스트에 저장한 미디어만 사용해 주세요.');
 const revision=globalThis.crypto.randomUUID(),result={article:saved,sha:revision,postSha:revision,projection:projectPost(saved)};
 storage.setItem(prefix+saved.id,JSON.stringify(result));return result;
}
function openDB(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(dbName,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('media',{keyPath:'src'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
async function dbOperation(mode,invoke){
 const db=await openDB();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('media',mode),req=invoke(tx.objectStore('media'));let result;
  req.onsuccess=()=>{result=req.result};req.onerror=()=>reject(req.error);
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 });}finally{db.close()}
}
export async function sandboxMedia(){
 const records=await dbOperation('readonly',s=>s.getAll());
 return Promise.all(records.map(async ({src,name,blob})=>({
  src,name,size:blob.size,kind:mediaKind(src),url:await new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(reader.result);reader.onerror=()=>rej(reader.error);reader.readAsDataURL(blob)})
 })));
}
export async function storeSandboxMedia(file){
 const ext=mimeExt[file.type];if(!ext||!file.size||file.size>20*1024*1024)throw Error('테스트 영상·이미지 파일은 20MiB 이하의 이미지 또는 지원 영상만 가능합니다.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
 const src='assets/writing/shared/'+hash+'.'+ext;
 const prior=await dbOperation('readonly',s=>s.get(src));
 if(!prior)await dbOperation('readwrite',s=>s.put({src,name:file.name,blob:file.slice(0,file.size,file.type)}));
 return {src,reused:Boolean(prior)};
}
export async function sandboxRequest(url,options={}){
 if(url==='/api/articles/media'){
  if(options.method==='POST')return storeSandboxMedia(options.body.get('file'));
  return {items:await sandboxMedia()};
 }
 if(url==='/api/articles'&&options.method==='POST')return publishSandbox(localStorage,JSON.parse(options.body),new Set((await sandboxMedia()).map(x=>x.src)));
 if(url==='/api/articles')return {articles:sandboxPublications(localStorage).map(d=>({id:d.article.id,title:d.article.title,date:d.article.date})),writable:true};
 if(url.startsWith('/api/articles?id=')){
  const id=new URL(url,'https://preview.invalid').searchParams.get('id'),saved=JSON.parse(localStorage.getItem(prefix+id)||'null');if(!saved)throw Error('테스트 게시본 없음');return saved;
 }
 throw Error('테스트 환경에서 운영 API 호출은 금지됩니다.');
}
