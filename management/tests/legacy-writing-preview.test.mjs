import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readLegacySample} from '../lib/legacy-writing-source.mjs';
import {LEGACY_SOURCE_URL,LEGACY_SLUG,legacyPreviewHTML,parseLegacySource} from '../lib/legacy-writing-preview.mjs';
const bytes=await readFile(new URL('../../content/posts/'+LEGACY_SLUG+'.md',import.meta.url));
test('sample links the exact single-document source without migration or duplication',async()=>{
 const post=await readLegacySample({read:async()=>bytes});
 assert.deepEqual(post.counts,{images:3,embeds:3,quotes:3,sourceNotes:3});
 const raw=parseLegacySource(bytes.toString('utf8'));
 assert.equal(post.body,raw.body);
 const html=legacyPreviewHTML(post,{typography:{fontSize:11,fontWeight:500,lineHeight:1.6},overrides:{1:{fontSize:15,fontWeight:700}},count:post.blocks.length});
 assert.ok(html.includes(post.body));
 assert.match(html,/article>:nth-child\(3\)\{font-size:15px;font-weight:700;/);
 assert.match(html,/frame-src 'none'/);assert.doesNotMatch(html,/<script|analytics/);
 assert.match(html,/base href="https:\/\/raw.githubusercontent.com\/goya-jin\/portfolio\//);
 assert.match(html,/Google Research/);assert.match(html,/data-writing-bubble/);
});
test('pinned public read fallback and source checksum fail closed',async()=>{
 const p=await readLegacySample({read:async()=>{throw Error('no workspace')},fetcher:async(url,options)=>{assert.equal(url,LEGACY_SOURCE_URL);assert.equal(options.redirect,'error');return {ok:true,arrayBuffer:async()=>bytes}}});
 assert.equal(p.counts.images,3);
 await assert.rejects(readLegacySample({read:async()=>Buffer.from('altered')}),/무결성/);
});
test('unsafe typography overrides cannot inject CSS',async()=>{
 const p=await readLegacySample({read:async()=>bytes});
 const html=legacyPreviewHTML(p,{count:p.blocks.length,overrides:{'1}body{background:red':{fontSize:15},1:{fontSize:'14;position:fixed',fontWeight:900}}});
 assert.doesNotMatch(html,/position:fixed|background:red/);
});
