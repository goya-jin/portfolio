import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {writingSandbox,previewPath} from '../lib/preview-policy.mjs';
import {publishSandbox,sandboxPublications,sandboxRequest} from '../lib/article-sandbox.mjs';
import {newArticle,newBlock,approveBlock,titleKey,projectPost,renderBlocks} from '../lib/article-model.mjs';
function storage(){
 const store={};
 Object.defineProperties(store,{getItem:{value:k=>store[k]??null},setItem:{value:(k,v)=>{store[k]=String(v)}}});
 return store;
}
function sample(){
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);
 a.title='테스트 글';a.titleEn='Test article';a.titleApproval=titleKey(a);
 a.blocks[0].ko='첫 문단';
 a.translations[a.blocks[0].id]=approveBlock(a.blocks[0],{text:'First paragraph'});
 const m=newBlock(randomUUID(),'media');m.items=[{id:randomUUID(),src:'assets/writing/shared/example.jpg',alt:'',poster:''}];a.blocks.push(m);a.translations[m.id]=approveBlock(m,{caption:'',alts:{}});
 return a;
}
test('preview or sandbox cannot use production routes; production main unchanged',()=>{
 assert.equal(writingSandbox({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main'}),false);
 assert.equal(writingSandbox({VERCEL_ENV:'preview'}),true);
 assert.equal(writingSandbox({VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'writing-cms-v2'}),true);
 assert.equal(writingSandbox({WRITING_CMS_SANDBOX:'1'}),true);
 for(const p of ['/api/articles','/api/articles/media','/api/writing-video','/api/portfolio-video','/api/analytics/collect','/api/auth/session','/s/test','/8qkHf6vgNEpuyXuF','/portfolio-analytics.js','/profile'])assert.equal(previewPath(p),'block');
 assert.equal(previewPath('/api/articles/translate'),'translation');assert.equal(previewPath('/writing-cms-preview'),'allow');assert.equal(previewPath('/writing-cms-preview/legacy'),'block');assert.equal(previewPath('/write'),'redirect');
});
test('isolated sample publish uses same validation, stable block IDs and projection, no network',()=>{
 const s=storage(),a=sample(),paths=new Set([a.blocks[1].items[0].src]);
 const saved=publishSandbox(s,{article:a,mode:'both',sha:null,postSha:null},paths);
 assert.equal(saved.projection,projectPost(saved.article));assert.equal(sandboxPublications(s).length,1);
 assert.equal(saved.article.publishedEnglish.blocks[1].items[0].src,a.blocks[1].items[0].src);
 a.blocks[0].ko='바뀐 원문';
 assert.throws(()=>publishSandbox(s,{article:a,mode:'both',sha:saved.sha,postSha:saved.postSha},paths),/승인/);
 const k=publishSandbox(s,{article:a,mode:'ko',sha:saved.sha,postSha:saved.postSha},paths);
 assert.deepEqual(k.article.publishedEnglish,saved.article.publishedEnglish);
 assert.throws(()=>publishSandbox(s,{article:a,mode:'ko',sha:saved.sha,postSha:saved.postSha},paths),/다른 테스트 수정/);
});
test('preview refuses references outside its local media catalog and never calls live API',async()=>{
 const s=storage(),a=sample();assert.throws(()=>publishSandbox(s,{article:a,mode:'both'},new Set()),/테스트에 저장한 미디어/);
 await assert.rejects(sandboxRequest('/api/analytics/collect',{method:'POST'}),/금지/);
});
test('preview resolves local media only for rendering; public projection unchanged',()=>{
 const a=sample(),m=a.blocks[1].items[0].src;
 const html=renderBlocks(a.blocks,a.translations,'ko',{preview:true,resolveMedia:src=>src===m?'data:image/png;base64,TEST':''});
 assert.match(html,/data:image\/png;base64,TEST/);
 assert.match(renderBlocks(a.blocks,a.translations,'ko'),/\.\.\/\.\.\/assets\/writing\/shared\/example\.jpg/);
});
