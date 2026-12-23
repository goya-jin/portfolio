import {writingSandbox} from '../../../lib/preview-policy.mjs';
import {handleUpload} from '@vercel/blob/client';
import {requireOwner} from '../../../lib/owner';
const videoTypes=['video/mp4','video/webm','video/quicktime','video/x-m4v'];
const videoMaximum=500*1024*1024;
const posterMaximum=5*1024*1024;
export async function POST(request){
 if(writingSandbox())return Response.json({error:'운영 영상 저장은 테스트에서 차단됩니다.'},{status:403});
 try{
  const body=await request.json();
  if(body?.type!=='blob.upload-completed'){
   const owner=await requireOwner(request,true);if(owner.error)return owner.error;
  }
  const result=await handleUpload({body,request,onBeforeGenerateToken:async pathname=>{
   if(pathname.startsWith('portfolio-videos/')){
    if(!/\.(mp4|webm|mov|m4v)$/i.test(pathname))throw Error('영상 파일 형식을 확인해 주세요.');
    return {allowedContentTypes:videoTypes,maximumSizeInBytes:videoMaximum,addRandomSuffix:true,cacheControlMaxAge:31536000};
   }
   if(pathname.startsWith('portfolio-posters/')){
    if(!/\.jpg$/i.test(pathname))throw Error('썸네일 파일 형식을 확인해 주세요.');
    return {allowedContentTypes:['image/jpeg'],maximumSizeInBytes:posterMaximum,addRandomSuffix:true,cacheControlMaxAge:31536000};
   }
   throw Error('포트폴리오 영상 저장 경로가 올바르지 않습니다.');
  }});
  return Response.json(result);
 }catch(error){return Response.json({error:error instanceof Error?error.message:'영상 업로드를 시작하지 못했습니다.'},{status:400})}
}
