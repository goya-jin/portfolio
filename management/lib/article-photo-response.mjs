import {createHash} from 'node:crypto';
import {REPO} from './policy.mjs';
import {MAX_GIT_MEDIA} from './article-model.mjs';
import {sharedPhotoInfo,sharedVideoInfo} from './article-photo-source.mjs';
const failure=(status)=>Response.json({error:'사진 원본을 불러오지 못했습니다.'},{status,headers:{'Cache-Control':'no-store'}});
async function mediaResponse(src,token,info,fetcher){
 if(!info)return failure(400);
 try{
  const r=await fetcher('https://api.github.com/repos/'+REPO+'/contents/'+src+'?ref=main',{
   headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github.raw+json','X-GitHub-Api-Version':'2022-11-28'},
   cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)
  });
  if(!r.ok)return failure(r.status===404?404:502);
  if(Number(r.headers.get('content-length')||0)>MAX_GIT_MEDIA||!r.body)return failure(413);
  const reader=r.body.getReader(),chunks=[];let size=0;
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_GIT_MEDIA){await reader.cancel();return failure(413)}chunks.push(Buffer.from(value))}
  const bytes=Buffer.concat(chunks);
  if(!size||createHash('sha256').update(bytes).digest('hex')!==info.digest)return failure(502);
  return new Response(bytes,{headers:{'Content-Type':info.type,'X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=86400, immutable','Content-Length':String(size)}});
 }catch{return failure(502)}
}

export function articlePhotoResponse(src,token,fetcher=fetch){return mediaResponse(src,token,sharedPhotoInfo(src),fetcher)}
export function articleVideoResponse(src,token,fetcher=fetch){return mediaResponse(src,token,sharedVideoInfo(src),fetcher)}
