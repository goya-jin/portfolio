import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareArticleImage,imageFileType,selectArticleMedia} from '../lib/article-image-upload.mjs';
const image=(size,type='image/jpeg',name='file.jpg')=>new File([new Uint8Array(size)],name,{type});
const fail=async()=>{throw Error('unsupported browser codec')};
test('optional compression failures preserve an uploadable JPEG or PNG',async()=>{
 for(const type of ['image/jpeg','image/png','image/webp']){
  const f=image(800000,type);
  assert.strictEqual(await prepareArticleImage(f,{decode:fail}),f);
 }
});
test('extension and JPEG aliases recover blank/incorrect MIME metadata',async()=>{
 const f=image(100,'','PHOTO.JPG');
 assert.equal(imageFileType(f),'image/jpeg');
 assert.equal((await prepareArticleImage(f)).type,'image/jpeg');
 assert.equal((await prepareArticleImage(image(100,'image/pjpeg'))).type,'image/jpeg');
});
test('large images try decreasing sizes and retain actual encoder format',async()=>{
 const decoded={image:{},width:4000,height:3000,release(){released++}};
 let released=0;const dimensions=[];
 const canvas={getContext:()=>({drawImage(){}})};
 const result=await prepareArticleImage(image(4000000,'image/png','large.png'),{
  decode:async()=>decoded,makeCanvas:()=>canvas,encode:async(c,t,q)=>{dimensions.push([c.width,c.height,t,q]);return new Blob([new Uint8Array(dimensions.length===1?3500000:1000000)],{type:'image/webp'})}});
 assert.equal(result.type,'image/webp');assert.equal(result.name,'large.webp');
 assert.ok(dimensions[0][0]>dimensions[1][0]);assert.equal(released,1);
});
test('unsupported HEIC and large undecodable inputs have clear errors rather than silent failure',async()=>{
 await assert.rejects(prepareArticleImage(image(4000000),{decode:fail}),/3MiB/);
 await assert.rejects(prepareArticleImage(image(900000,'image/heic','pic.heic'),{decode:fail}),/JPG, PNG 또는 WebP/);
});
test('already uploaded shared images are surfaced before the legacy assets',()=>{
 const items=Array.from({length:45},(_,i)=>({src:'assets/old-'+i+'.jpg'}));
 items.push({src:'assets/writing/shared/photo.jpg'});
 assert.equal(selectArticleMedia(items)[0].src,'assets/writing/shared/photo.jpg');
 assert.equal(selectArticleMedia(items,'shared').length,1);
});
