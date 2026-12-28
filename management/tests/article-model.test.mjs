import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {newArticle,newBlock,approveBlock,approvalStatus,titleKey,publication,projectPost,moveBlock,renderBlocks,normalizeMedia,canPublishBoth} from '../lib/article-model.mjs';
import {publishArticle,storeMedia,articleWritesAllowed} from '../lib/article-store.mjs';
function fixture(){
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);
 a.title='새 글';a.titleEn='New article';a.titleApproval=titleKey(a);
 a.blocks[0].ko='첫 문단 **강조**';
 const m=newBlock(randomUUID(),'media');m.items=[{id:randomUUID(),src:'assets/example.jpg',alt:'사진',poster:''}];m.koCaption='캡션';
 const last=newBlock(randomUUID(),'text');last.ko='마지막 문단';a.blocks.push(m,last);
 a.translations[a.blocks[0].id]=approveBlock(a.blocks[0],{text:'First paragraph **bold**'});
 a.translations[m.id]=approveBlock(m,{caption:'Caption',alts:{[m.items[0].id]:'Photo'}});
 a.translations[last.id]=approveBlock(last,{text:'Last paragraph'});
 return a;
}
test('master order and shared media are inherited in both languages, one stored asset',()=>{
 const a=fixture(),published=publication(a,null,'both');
 const p=projectPost(published),[metadata,ko]=p.split('\n---\n'),en=JSON.parse(metadata).secondGroup.body;
 for(const html of [ko,en]){
  assert.equal((html.match(/src="\.\.\/\.\.\/assets\/example.jpg"/g)||[]).length,1);
  assert.ok(html.indexOf(a.blocks[0].id)<html.indexOf(a.blocks[1].id));
  assert.ok(html.indexOf(a.blocks[1].id)<html.indexOf(a.blocks[2].id));
 }
 a.blocks=moveBlock(a.blocks,a.blocks[1].id,-1);
 assert.equal(canPublishBoth(a),true);
 const moved=publication(a,published,'both');
 assert.equal(moved.publishedEnglish.blocks[0].id,a.blocks[0].id);
});
test('source edit invalidates only changed paragraph; Korean publish preserves entire previous English',()=>{
 const a=fixture(),old=publication(a,null,'both'),en=old.publishedEnglish;
 const first=a.blocks[0];first.ko='원문 변경';
 assert.equal(approvalStatus(first,a.translations[first.id]),'changed');
 assert.equal(approvalStatus(a.blocks[1],a.translations[a.blocks[1].id]),'approved');
 const newBlockId=randomUUID(),next=newBlock(newBlockId);next.ko='신규';a.blocks.push(next);
 assert.equal(approvalStatus(next,undefined),'missing');
 a.blocks.splice(1,1); // remove shared media from master; old public EN remains
 a.translations[first.id].text='UNAPPROVED';
 assert.equal(publication(a,old,'both').translations[first.id].text,'UNAPPROVED');
 const koOnly=publication(a,old,'ko');
 assert.deepEqual(koOnly.publishedEnglish,en);
 assert.equal(koOnly.translations[first.id].text,'First paragraph **bold**');
 assert.throws(()=>publication({...a,slug:'changed'},old,'ko'),/주소/);
});
test('new media reuses the path; reference replacement and layout do not erase translations',()=>{
 const a=fixture(),old=publication(a,null,'both'),m=a.blocks[1];m.items[0].src='assets/new.mp4';m.width=60;m.align='center';
 assert.equal(approvalStatus(m,a.translations[m.id]),'approved');
 const p=publication(a,old,'both');
 for(const lang of ['ko','en'])assert.match(renderBlocks(p.blocks,p.translations,lang),/<video src="..\/..\/assets\/new.mp4" controls playsinline preload="metadata"/);
});
test('escape markup and reject invalid input / unsafe references',()=>{
 const a=fixture();a.blocks[0].ko='<script>alert(1)</script> [bad](javascript:alert)';
 assert.doesNotMatch(renderBlocks(a.blocks,a.translations,'ko'),/<script>|href="javascript:/);
 assert.equal(normalizeMedia('assets/%2e%2e/evil.jpg'),'');
 assert.equal(normalizeMedia('https://youtu.be/BaW_jenozKc'),'https://www.youtube.com/embed/BaW_jenozKc');
 a.blocks[1].items[0].src='javascript:alert(1)';assert.throws(()=>publication(a,null,'both'),/미디어/);
});
function fakeAPI({race=false,legacySlug=null,assetBytes=null}={}){
 const calls=[],blobs=new Map(),entries=[{path:'assets/example.jpg',type:'blob',sha:assetBytes?createHash('sha1').update('blob '+assetBytes.length+'\0').update(assetBytes).digest('hex'):'asset',size:10}];
 if(legacySlug)entries.push({path:'content/posts/'+legacySlug+'.md',type:'blob',sha:'legacy'});
 let reads=0;
 const api=async(path,method='GET',body)=>{
  calls.push({path,method,body});
  if(path==='/git/ref/heads/dev')return {object:{sha:race&&reads++?'changed':'head'}};
  if(path==='/git/commits/head')return {tree:{sha:'base'}};
  if(path==='/git/trees/base?recursive=1')return {tree:entries};
  if(path==='/git/blobs'){const sha='blob'+blobs.size;blobs.set(sha,body);return {sha};}
  if(path==='/git/trees')return {sha:'tree'};
  if(path==='/git/commits')return {sha:'commit'};
  if(path==='/git/refs/heads/dev')return {};
  throw Error('Unexpected '+path);
 };
 return {api,calls,blobs};
}
test('new article commits only master and projection atomically to development branch',async()=>{
 const a=fixture(),f=fakeAPI(),result=await publishArticle(f.api,{article:a,mode:'both'},'dev');
 const tree=f.calls.find(c=>c.path==='/git/trees').body.tree;
 assert.deepEqual(tree.map(x=>x.path),['content/articles/'+a.id+'.json','content/posts/'+a.slug+'.md']);
 assert.equal(result.article.slug,a.slug);assert.equal(f.calls.at(-1).path,'/git/refs/heads/dev');assert.equal(f.calls.at(-1).body.force,false);
});
test('legacy slug collision and racing ref cannot overwrite a post',async()=>{
 const a=fixture(),f=fakeAPI({legacySlug:a.slug}),g=fakeAPI({race:true});
 await assert.rejects(publishArticle(f.api,{article:a,mode:'both'},'dev'),e=>e.status===409);
 await assert.rejects(publishArticle(g.api,{article:a,mode:'both'},'dev'),e=>e.status===409);
 for(const x of [f,g])assert.equal(x.calls.some(c=>c.method==='PATCH'),false);
});
test('same Git media bytes reuse old path without any Git write',async()=>{
 const bytes=Buffer.from('same bytes'),f=fakeAPI({assetBytes:bytes});
 assert.deepEqual(await storeMedia(f.api,{bytes,type:'image/jpeg'},'dev'),{src:'assets/example.jpg',reused:true});
 assert.ok(f.calls.every(c=>c.method==='GET'));
});
test('nonproduction environment can never write through new APIs',()=>{
 for(const env of [{},{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'main'},{VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'dev'}])assert.equal(articleWritesAllowed(env),false);
 assert.equal(articleWritesAllowed({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main'}),true);
});

test('each photo can carry its own shared attribution URL and note, separate from click link',()=>{
 const a=fixture(),media=a.blocks[1],item=media.items[0];
 media.href='https://example.com/click';
 item.sourceName='Google Research';
 item.sourceUrl='https://research.google/blog/?a=1&b=2';
 const second={id:randomUUID(),src:'assets/second.jpg',alt:'',poster:'',sourceName:'Archive note',sourceUrl:''};
 media.items.push(second);a.translations[media.id]=approveBlock(media,a.translations[media.id]);
 const saved=publication(a,null,'both'),[metadata,ko]=projectPost(saved).split('\n---\n'),en=JSON.parse(metadata).secondGroup.body;
 for(const html of [ko,en]){
  assert.match(html,/https:\/\/research.google\/blog\/\?a=1&amp;b=2/);
  assert.match(html,/Google Research/);
  assert.match(html,/https:\/\/example.com\/click/);
  assert.match(html,/Archive note/);
  assert.equal((html.match(/data-photo-source="true"/g)||[]).length,2);
 }
 assert.match(ko,/출처: /);assert.match(en,/Source: /);
 assert.equal(saved.publishedEnglish.blocks[1].items[0].sourceUrl,item.sourceUrl);
});
test('photo sources are optional for earlier articles, reject executable links and escape notes',()=>{
 const a=fixture(),item=a.blocks[1].items[0];
 const old=projectPost(publication(a,null,'both'));
 assert.doesNotMatch(old,/data-photo-source/);
 item.sourceName='<img src=x onerror=alert(1)>';
 assert.match(projectPost(publication(a,null,'both')),/&lt;img/);
 for(const url of ['javascript:alert(1)','mailto:foo@example.com','data:text/html,foo']){
  item.sourceUrl=url;assert.throws(()=>publication(a,null,'both'),/미디어 주소/);
 }
});

test('Korean first publication and blank scaffolding; unapproved English may publish',()=>{const a=fixture();a.titleEn='';a.titleApproval=null;a.blocks.push(newBlock(randomUUID()),newBlock(randomUUID(),'media'));const p=publication(a,null,'ko');assert.equal(p.blocks.length,3);assert.equal(p.publishedEnglish,null);assert.equal(JSON.parse(projectPost(p).split('\n---\n')[0]).splitView,false);a.titleEn='Draft';a.translations={};const both=publication(a,p,'both');assert.equal(both.publishedEnglish.title,'Draft');assert.equal(both.blocks.length,3);assert.doesNotThrow(()=>projectPost(both));});


test('pasted CSS styles normalize without changing text, translations or media',()=>{const a=fixture();a.blocks[0].style='font-weight: 400; color: black';a.blocks[2].style='quote';const original=structuredClone(a);for(const mode of ['ko','both']){const p=publication(a,null,mode);assert.deepEqual(p.blocks,[{...original.blocks[0],style:'paragraph'},...original.blocks.slice(1)]);assert.doesNotMatch(projectPost(p),/<undefined/);if(mode==='both')assert.deepEqual(p.translations,original.translations);}assert.deepEqual(a,original);});
