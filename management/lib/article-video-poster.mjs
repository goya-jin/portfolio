// Decode a video frame using local bytes when available. No external server download
// except the authenticated, content-addressed, <=3MiB GitHub media endpoint.
import {MAX_GIT_MEDIA} from './article-model.mjs';
export async function captureVideoPoster(source,{
 createVideo=()=>document.createElement('video'),
 createCanvas=()=>document.createElement('canvas'),
 makeURL=blob=>URL.createObjectURL(blob),
 revokeURL=url=>URL.revokeObjectURL(url),
 fetchVideo=(...args)=>fetch(...args),
 timeoutMs=20000
}={}){
 if(typeof source==='string'&&source.startsWith('/api/articles/media?video=')){
  const r=await fetchVideo(source,{credentials:'same-origin',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('저장된 영상 원본을 불러오지 못했습니다.');
  if(Number(r.headers.get('content-length')||0)>MAX_GIT_MEDIA)throw Error('영상 원본 크기가 제한을 초과했습니다.');
  const blob=await r.blob();
  if(!blob.size||blob.size>MAX_GIT_MEDIA||!blob.type.startsWith('video/'))throw Error('저장된 영상 원본 형식을 확인해 주세요.');
  source=blob;
 }
 const local=typeof source!=='string',url=local?makeURL(source):source;
 if(!url)throw Error('영상 주소를 확인해 주세요.');
 const video=createVideo();
 video.preload='auto';video.muted=true;video.playsInline=true;
 if(/^https?:\/\//i.test(url))video.crossOrigin='anonymous';
 // Some mobile browsers defer decoding detached media. Keep it in the document but
 // out of the visible layout, and always remove it again.
 if(video.nodeType===1&&typeof document!=='undefined'){
  video.setAttribute('aria-hidden','true');
  video.style.cssText='position:fixed;left:-10000px;top:0;width:2px;height:2px;pointer-events:none';
  document.body.appendChild(video);
 }
 let timer,encodeTimer,poll,settled=false;const listeners=[];
 const ready=()=>video.readyState>=2&&video.videoWidth>0&&video.videoHeight>0&&!video.seeking;
 const on=(name,listener)=>{video.addEventListener(name,listener);listeners.push([name,listener])};
 try{
  await new Promise((resolve,reject)=>{
   const finish=(err)=>{if(settled)return;settled=true;err?reject(err):resolve()};
   const fail=()=>finish(Error('영상 첫 프레임을 읽지 못했습니다. 브라우저의 영상 형식 지원을 확인해 주세요.'));
   const check=()=>{
    if(settled)return;
    if(Math.abs(video.currentTime||0)>.001){try{video.currentTime=0}catch{fail()}return}
    if(ready())finish();
   };
   for(const e of ['loadedmetadata','loadeddata','canplay','seeked','progress','durationchange'])on(e,check);
   on('error',fail);
   timer=setTimeout(()=>finish(Error('영상 첫 프레임을 읽는 시간이 초과되었습니다.')),timeoutMs);
   poll=setInterval(check,150);
   video.src=url;video.load();check();
  });
  clearTimeout(timer);clearInterval(poll);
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
  clearTimeout(timer);clearInterval(poll);clearTimeout(encodeTimer);
  for(const [name,fn] of listeners)video.removeEventListener(name,fn);
  try{video.removeAttribute('src');video.load();video.remove?.()}catch{}
  if(local)revokeURL(url);
 }
}
