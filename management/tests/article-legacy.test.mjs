import test from 'node:test';
import assert from 'node:assert/strict';
import {importLegacyArticle,legacyFingerprint} from '../lib/article-legacy.mjs';
import {loadLegacyDraft,publishArticle} from '../lib/article-store.mjs';
const slug='2026-09-06-example',sha='legacy-sha';
const body='<h3><strong>안녕</strong><br>문단</h3><figure style="width: 50%;"><img src="../../assets/example.jpg" alt="사진"><figcaption>캡션 <span data-photo-source="true">출처: <a href="https://example.com/">Example</a></span></figcaption></figure><blockquote class="twitter-tweet"><p>quoted text</p></blockquote><iframe src="https://www.youtube.com/embed/BaW_jenozKc?si=example"></iframe><div data-writing-bubble="true"><h3>강조</h3></div><h3></h3>\n';
const raw=JSON.stringify({title:'기존 글',date:'2026-09-06',draft:false,format:'html',canvas:true,css:''})+'\n---\n'+body;
function fake(){
 const calls=[],blobs=new Map([[sha,{content:Buffer.from(raw).toString('base64')}]]);
 const entries=[{type:'blob',path:'content/posts/'+slug+'.md',sha},{type:'blob',path:'assets/example.jpg',sha:'asset'}];
 const api=async(path,method='GET',payload)=>{
  calls.push({path,method,payload});
  if(path==='/git/ref/heads/main')return {object:{sha:'head'}};
  if(path==='/git/commits/head')return {tree:{sha:'base'}};
  if(path==='/git/trees/base?recursive=1')return {tree:entries};
  if(path.startsWith('/git/blobs/'))return blobs.get(path.split('/').at(-1));
  if(path==='/git/blobs'){const id='new'+blobs.size;blobs.set(id,payload);return {sha:id};}
  if(path==='/git/trees')return {sha:'tree'};
  if(path==='/git/commits')return {sha:'commit'};
  if(path==='/git/refs/heads/main')return {};
  throw Error(path);
 };
 return {api,calls,blobs,entries};
}
test('legacy draft reads original without writes and has deterministic IDs, ordered shared media',async()=>{
 const f=fake(),draft=await loadLegacyDraft(f.api,{tree:f.entries},slug),a=draft.article;
 assert.equal(a.slug,slug);assert.equal(draft.postSha,sha);
 assert.deepEqual(importLegacyArticle(raw,slug,sha),a);
 assert.equal(a.blocks.length,5);assert.equal(a.blocks[1].width,50);assert.equal(a.blocks[1].items[0].src,'assets/example.jpg');assert.equal(a.blocks[1].items[0].sourceName,'Example');assert.equal(a.blocks[3].items[0].src,'https://www.youtube.com/embed/BaW_jenozKc?si=example');
 assert.equal(a.legacy.body,body);assert.equal(legacyFingerprint(a),a.legacy.baseline);
 assert.ok(f.calls.every(c=>c.method==='GET'));
});
test('explicit publish atomically updates only original post and new article; original Korean HTML is exact',async()=>{
 const f=fake(),d=await loadLegacyDraft(f.api,{tree:f.entries},slug);d.article.titleEn='Existing article';d.article.translations[d.article.blocks[0].id]={text:'Hello',approvedSource:null};
 const result=await publishArticle(f.api,{...d,mode:'both'});
 const projected=f.blobs.get(result.postSha).content,p=projected.indexOf('\n---\n'),meta=JSON.parse(projected.slice(0,p));
 assert.equal(projected.slice(p+5),body);assert.equal(meta.articleId,d.article.id);assert.equal(meta.date,'2026-09-06');assert.equal(meta.splitView,true);assert.match(meta.secondGroup.body,/Hello/);assert.match(meta.secondGroup.body,/width:50%/);
 assert.deepEqual(f.calls.find(c=>c.path==='/git/trees').payload.tree.map(x=>x.path),['content/articles/'+d.article.id+'.json','content/posts/'+slug+'.md']);
});
test('stale source, modified original, hidden, and unsupported split fail without writes',async()=>{
 for(const mutate of [d=>{d.postSha='stale'},d=>{d.article.blocks[0].ko='changed'},d=>{d.article.id='12345678-1234-4123-8123-123456789abc'}]){
  const f=fake(),d=await loadLegacyDraft(f.api,{tree:f.entries},slug);mutate(d);
  await assert.rejects(publishArticle(f.api,{...d,mode:'both'}),e=>e.status===409);
  assert.ok(f.calls.every(c=>c.method==='GET'));
 }
 assert.throws(()=>importLegacyArticle(raw.replace('"draft":false','"draft":true'),slug,sha),/원본/);
 assert.throws(()=>importLegacyArticle(raw.replace('"canvas":true','"splitView":true,"canvas":true'),slug,sha),/원본/);
});
