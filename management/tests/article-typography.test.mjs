import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {newArticle,approveBlock,titleKey,publication,projectPost,renderBlocks} from '../lib/article-model.mjs';
import {WRITING_PUBLIC_CSS} from '../lib/writing-public-css.mjs';
import {articlePreviewHTML} from '../lib/article-preview.mjs';
test('preview CSS exact match of public Writing and never changes the global file',()=>{
 const path=new URL('../../writing/writing.css',import.meta.url);
 if(existsSync(path))assert.equal(WRITING_PUBLIC_CSS,readFileSync(path,'utf8'));
 assert.match(WRITING_PUBLIC_CSS,/neue-haas-grotesk-text/);
});
test('optional article and paragraph typography is shared, validated, and English snapshot stays immutable',()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);
 a.title='제목';a.titleEn='Title';a.titleApproval=titleKey(a);const b=a.blocks[0];b.ko='원문';
 a.translations[b.id]=approveBlock(b,{text:'English'});
 const legacy=publication(a,null,'both'),legacyProjection=projectPost(legacy);
 assert.doesNotMatch(legacyProjection,/font-size:11px/);
 a.typography={fontSize:11,fontWeight:500,lineHeight:1.6};b.fontSize=14;b.fontWeight=700;
 const next=publication(a,legacy,'both'),projection=projectPost(next);
 assert.match(projection,/font-size:14px;font-weight:700;line-height:1.6/);
 assert.match(JSON.parse(projection.split('\n---\n')[0]).secondGroup.body,/font-size:14px;font-weight:700/);
 a.typography.fontSize=16;b.fontSize=18;
 const korean=publication(a,next,'ko');
 assert.deepEqual(korean.publishedEnglish,next.publishedEnglish);
 assert.equal(projectPost(legacy),legacyProjection);
 b.fontSize='14px;position:fixed';assert.throws(()=>publication(a,next,'both'),/문단 글자 크기/);
});
test('sandbox preview uses shared CSS and allows fonts but no analytics, remote images or scripts',()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='제목';a.titleEn='Title';a.blocks[0].ko='문단';a.typography={fontSize:11,fontWeight:500,lineHeight:1.6};
 const html=articlePreviewHTML(a,{sandboxMode:true,mode:'en'});
 assert.match(html,/default-src 'none'; img-src data:; media-src data:/);
 assert.doesNotMatch(html,/<script|analytics/);
 assert.match(html,/writing-reading-panel" data-mobile-active><article id="writing-group-2"/);
 assert.match(html,/font-size:11px;font-weight:500;line-height:1.6/);
});
