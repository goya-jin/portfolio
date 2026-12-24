// Decode an actual first frame without playback. Capture uses only the browser-selected
// local video or the article's existing video resource. No server-side video download.
import {MAX_GIT_MEDIA} from './article-model.mjs';
export async function captureVideoPoster(source,{
 createVideo=()=>document.createElement('video'),
 createCanvas=()=>document.createElement('canvas'),
 makeURL=blob=>URL.createObjectURL(blob),
 revokeURL=url=>URL.revokeObjectURL(url),
 timeoutMs=12000
}={}){
 const local=typeof source!=='string',url=local?makeURL(source):source;
 if(!url)throw Error('영상 주소를 확인해 주세요.');
 const video=createVideo();
 video.preload='auto';video.muted=true;video.playsInline=true;
 if(/^https?:\/\//i.test(url))video.crossOrigin='anonymous';
 let timer,encodeTimer;
 const ready=()=>video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0&&!video.seeking;
 try{
  await new Promise((resolve,reject)=>{
   const fail=()=>reject(Error('영상 첫 프레임을 읽지 못했습니다.'));
   const check=()=>{
    if(Math.abs(video.currentTime||0)>.001){try{video.currentTime=0}catch{fail()}return}
    if(ready())resolve();
   };
   video.addEventListener('loadeddata',check);video.addEventListener('canplay',check);
   video.addEventListener('seeked',check);video.addEventListener('error',fail);
   timer=setTimeout(fail,timeoutMs);
   video.src=url;video.load();check();
  });
  clearTimeout(timer);
  const canvas=createCanvas(),scale=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight));
  canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('첫 프레임 추출을 지원하지 않는 브라우저입니다.');
  ctx.drawImage(video,0,0,canvas.width,canvas.height);
  const blob=await new Promise((resolve,reject)=>{
   encodeTimer=setTimeout(()=>reject(Error('썸네일 이미지 생성 시간이 초과되었습니다.')),8000);
   try{canvas.toBlob(b=>b?resolve(b):reject(Error('썸네일 이미지를 생성하지 못했습니다.')),'image/jpeg',.86)}catch(e){reject(e)}
  });
  if(blob.type!=='image/jpeg'||!blob.size||blob.size>MAX_GIT_MEDIA)throw Error('첫 프레임을 JPG로 저장하지 못했습니다.');
  return new File([blob],'video-first-frame.jpg',{type:'image/jpeg'});
 }finally{
  clearTimeout(timer);clearTimeout(encodeTimer);
  try{video.removeAttribute('src');video.load()}catch{}
  if(local)revokeURL(url);
 }
}
