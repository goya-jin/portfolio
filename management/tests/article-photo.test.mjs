import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {articlePhotoResponse} from '../lib/article-photo-response.mjs';
import {photoFallback,sharedPhotoInfo} from '../lib/article-photo-source.mjs';
const bytes=Buffer.from([255,216,255,217]);
const digest=createHash('sha256').update(bytes).digest('hex');
const src='assets/writing/shared/'+digest+'.jpg';
test('shared image fallback accepts only exact immutable photo paths',()=>{
 assert.equal(sharedPhotoInfo(src).type,'image/jpeg');
 assert.equal(photoFallback(src),'/api/articles/media?image='+encodeURIComponent(src));
 for(const p of ['assets/private.jpg','assets/writing/shared/../'+digest+'.jpg','https://x.org/'+src,src+'?x=1',src.replace('.jpg','.mov')])assert.equal(photoFallback(p),'');
});
test('read-only photo fallback serves verified bytes, never changes files',async()=>{
 let calls=0;
 const r=await articlePhotoResponse(src,'test-token',async(url,opts)=>{
  calls++;assert.equal(url,'https://api.github.com/repos/goya-jin/portfolio/contents/'+src+'?ref=main');
  assert.equal(opts.method,undefined);assert.equal(opts.headers.Accept,'application/vnd.github.raw+json');assert.equal(opts.redirect,'error');return new Response(bytes);
 });
 assert.equal(calls,1);assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');
 assert.match(r.headers.get('cache-control'),/^private/);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
});
test('rejects invalid paths, wrong bytes and oversized responses',async()=>{
 const invalid=await articlePhotoResponse('https://example.com/photo.jpg','token',()=>{assert.fail('must not request arbitrary URL')});
 assert.equal(invalid.status,400);
 assert.equal((await articlePhotoResponse(src,'token',async()=>new Response('not the photo'))).status,502);
 assert.equal((await articlePhotoResponse(src,'token',async()=>new Response(bytes,{headers:{'Content-Length':'4000000'}}))).status,413);
});

test('authenticated video delivery accepts only exact shared video paths and verifies contents',async()=>{
 const {articleVideoResponse}=await import('../lib/article-photo-response.mjs');
 const {videoFallback,sharedVideoInfo}=await import('../lib/article-photo-source.mjs');
 const videoSrc='assets/writing/shared/'+digest+'.mov';
 assert.equal(sharedVideoInfo(videoSrc).type,'video/quicktime');
 assert.match(videoFallback(videoSrc),/^\/api\/articles\/media\?video=/);
 assert.equal(videoFallback('https://example.com/'+videoSrc),'');
 assert.equal(videoFallback(src),'');
 const response=await articleVideoResponse(videoSrc,'test-token',async(url,opts)=>{
  assert.equal(url,'https://api.github.com/repos/goya-jin/portfolio/contents/'+videoSrc+'?ref=main');
  assert.equal(opts.redirect,'error');return new Response(bytes);
 });
 assert.equal(response.status,200);
 assert.equal(response.headers.get('content-type'),'video/quicktime');
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
 assert.equal((await articleVideoResponse(src,'test-token',()=>assert.fail())).status,400);
 assert.equal((await articleVideoResponse(videoSrc,'test-token',async()=>new Response('invalid'))).status,502);
});
