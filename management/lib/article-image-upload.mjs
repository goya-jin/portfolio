import {MAX_GIT_MEDIA} from './article-model.mjs';
const knownTypes=new Set(['image/jpeg','image/png','image/webp','image/gif','image/avif']);
const extensions={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif',heic:'image/heic',heif:'image/heif',tif:'image/tiff',tiff:'image/tiff',bmp:'image/bmp'};
export function imageFileType(file){
 const type=(file.type||'').toLowerCase();
 if(type==='image/jpg'||type==='image/pjpeg')return 'image/jpeg';
 if(type.startsWith('image/'))return type;
 return (!type||type==='application/octet-stream')?(extensions[file.name?.split('.').pop()?.toLowerCase()]||type):type;
}
export function isImageFile(file){return imageFileType(file).startsWith('image/');}
function asType(file,type){return type===file.type?file:new File([file],file.name,{type,lastModified:file.lastModified});}
async function decodeImage(file){
 if(typeof createImageBitmap==='function'){
  try{const bitmap=await createImageBitmap(file);return {image:bitmap,width:bitmap.width,height:bitmap.height,release:()=>bitmap.close()}}catch{}
 }
 if(typeof Image!=='function'||typeof URL.createObjectURL!=='function')throw Error('브라우저가 이 이미지 형식을 열 수 없습니다.');
 const url=URL.createObjectURL(file),img=new Image();
 try{
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('이미지 열기 시간이 초과되었습니다.')),8000);
   img.onload=()=>{clearTimeout(timer);resolve()};img.onerror=()=>{clearTimeout(timer);reject(Error('브라우저가 이 이미지 형식을 열 수 없습니다.'))};img.src=url;
  });
  return {image:img,width:img.naturalWidth,height:img.naturalHeight,release:()=>URL.revokeObjectURL(url)};
 }catch(e){URL.revokeObjectURL(url);throw e}
}
async function encodeCanvas(canvas,type,quality){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('이미지 압축 시간이 초과되었습니다.')),8000);
  try{canvas.toBlob(blob=>{clearTimeout(timer);blob?resolve(blob):reject(Error('이미지 압축에 실패했습니다.'))},type,quality)}
  catch(e){clearTimeout(timer);reject(e)}
 });
}
// Compression is optional for already uploadable photos; a codec failure must
// never prevent a valid JPG/PNG/WebP from being attached to the document.
export async function prepareArticleImage(file,{decode=decodeImage,encode=encodeCanvas,makeCanvas=()=>document.createElement('canvas')}={}){
 const type=imageFileType(file),original=asType(file,type),supported=knownTypes.has(type);
 if(!file.size)throw Error('빈 파일입니다. 사진을 다시 선택해 주세요.');
 if(type==='image/svg+xml')throw Error('SVG 대신 JPG, PNG 또는 WebP 사진을 선택해 주세요.');
 if(supported&&file.size<=MAX_GIT_MEDIA&&(file.size<700000||type==='image/gif'||type==='image/avif'))return original;
 // Do not flatten animated GIFs or AVIFs when they exceed the size limit.
 if(type==='image/gif'||type==='image/avif')throw Error('GIF/AVIF 파일은 3MiB 이하로 줄여 주세요.');
 let decoded;
 try{
  decoded=await decode(original);
  if(!decoded.width||!decoded.height)throw Error('사진 크기를 확인할 수 없습니다.');
  const canvas=makeCanvas(),targetType=(type==='image/png'||type==='image/webp')?'image/webp':'image/jpeg';
  for(const [max,quality] of [[2000,.84],[1600,.78],[1200,.72],[800,.65]]){
   const scale=Math.min(1,max/Math.max(decoded.width,decoded.height));
   canvas.width=Math.max(1,Math.round(decoded.width*scale));canvas.height=Math.max(1,Math.round(decoded.height*scale));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('이미지 압축 기능을 사용할 수 없습니다.');
   ctx.drawImage(decoded.image,0,0,canvas.width,canvas.height);
   const blob=await encode(canvas,targetType,quality);
   if(!knownTypes.has(blob.type)||!blob.size)continue;
   if(blob.size<=MAX_GIT_MEDIA){
    if(supported&&file.size<=MAX_GIT_MEDIA&&blob.size>=file.size)return original;
    const ext=blob.type==='image/jpeg'?'jpg':blob.type.split('/')[1];
    return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.'+ext,{type:blob.type});
   }
  }
 }catch(e){
  if(supported&&file.size<=MAX_GIT_MEDIA)return original;
  throw Error(supported?'브라우저에서 사진을 압축하지 못했습니다. 3MiB 이하 사진을 선택해 주세요.':'이 사진 형식을 브라우저에서 변환할 수 없습니다. JPG, PNG 또는 WebP로 저장해 다시 선택해 주세요.');
 }finally{decoded?.release?.()}
 if(supported&&file.size<=MAX_GIT_MEDIA)return original;
 throw Error('사진을 3MiB 이하로 압축하지 못했습니다. 더 작은 사진을 선택해 주세요.');
}
export function selectArticleMedia(items,query=''){
 const q=query.toLowerCase();
 // New CMS uploads are first, so previously saved images can be reattached
 // without another upload. Existing asset paths and names remain unchanged.
 return items.filter(i=>i.src.toLowerCase().includes(q)).sort((a,b)=>Number(b.src.startsWith('assets/writing/shared/'))-Number(a.src.startsWith('assets/writing/shared/'))).slice(0,40);
}
