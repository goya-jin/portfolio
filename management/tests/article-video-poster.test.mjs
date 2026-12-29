import test from 'node:test';
import assert from 'node:assert/strict';
import {captureVideoPoster} from '../lib/article-video-poster.mjs';
import {newArticle,newBlock,renderBlocks} from '../lib/article-model.mjs';
import {randomUUID} from 'node:crypto';
class Video extends EventTarget{
 readyState=0;currentTime=0;videoWidth=1920;videoHeight=1080;seeking=false;
 load(){if(this.src){this.readyState=2;this.dispatchEvent(new Event('loadeddata'))}}
 removeAttribute(){this.src='';this.removed=true}
 play(){assert.fail('capture must not play video')}
}
test('captures first frame at time zero, respects aspect ratio, and releases the local URL',async()=>{
 const video=new Video();let revoked,frame;
 const canvas={getContext:()=>({drawImage(v,x,y,w,h){frame=[v.currentTime,w,h]}}),toBlob(cb,type){cb(new Blob(['jpg'],{type}))}};
 const file=new File(['video'],'sample.mov',{type:'video/quicktime'});
 const poster=await captureVideoPoster(file,{createVideo:()=>video,createCanvas:()=>canvas,makeURL:()=> 'blob:local',revokeURL:url=>{revoked=url}});
 assert.equal(poster.type,'image/jpeg');assert.deepEqual(frame,[0,1600,900]);assert.equal(video.muted,true);assert.equal(video.removed,true);assert.equal(revoked,'blob:local');
});
test('remote video capture sets anonymous CORS, and an unavailable frame fails without playing',async()=>{
 const video=new Video();video.load=function(){if(this.src)this.dispatchEvent(new Event('error'))};
 await assert.rejects(captureVideoPoster('https://example.com/video.mp4',{createVideo:()=>video,timeoutMs:100}),/첫 프레임/);
 assert.equal(video.crossOrigin,'anonymous');assert.equal(video.removed,true);
});
test('both language renderings use one stored poster reference and do not change video URLs',()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID),b=newBlock(randomUUID(),'media');
 b.items=[{id:randomUUID(),src:'assets/writing/shared/video.mp4',poster:'assets/writing/shared/poster.jpg',alt:''}];
 for(const lang of ['ko','en']){
  const html=renderBlocks([b],a.translations,lang);
  assert.match(html,/src="\.\.\/\.\.\/assets\/writing\/shared\/video\.mp4"/);
  assert.match(html,/poster="\.\.\/\.\.\/assets\/writing\/shared\/poster\.jpg"/);
 }
});

test('shared GitHub video is decoded as local bytes from same-origin source',async()=>{
 const video=new Video();let blob;
 const path='/api/articles/media?video=assets%2Fwriting%2Fshared%2Fexample.mov';
 const poster=await captureVideoPoster(path,{
  fetchVideo:async(url,opts)=>{assert.equal(url,path);assert.equal(opts.credentials,'same-origin');return new Response('mov',{headers:{'Content-Type':'video/quicktime'}})},
  createVideo:()=>video,makeURL:b=>{blob=b;return 'blob:local'},revokeURL:()=>{},
  createCanvas:()=>({getContext:()=>({drawImage(){}}),toBlob(cb,type){cb(new Blob(['jpg'],{type}))}})
 });
 assert.equal(blob.type,'video/quicktime');assert.equal(video.crossOrigin,undefined);assert.equal(poster.type,'image/jpeg');
});
