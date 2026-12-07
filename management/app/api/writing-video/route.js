import {handleUpload} from '@vercel/blob/client';
import {requireOwner} from '../../../lib/owner';
const allowedContentTypes=['video/mp4','video/webm','video/quicktime','video/x-m4v'];
const maximumSizeInBytes=500*1024*1024;
export async function POST(request){
 try{
  const body=await request.json();
  if(body?.type!=='blob.upload-completed'){
   const owner=await requireOwner(request,true);if(owner.error)return owner.error;
  }
  const result=await handleUpload({body,request,onBeforeGenerateToken:async pathname=>{
   if(!pathname.startsWith('writing-videos/'))throw Error('영상 저장 경로가 올바르지 않습니다.');
   return {allowedContentTypes,maximumSizeInBytes,addRandomSuffix:true,cacheControlMaxAge:31536000};
  }});
  return Response.json(result);
 }catch(error){return Response.json({error:error instanceof Error?error.message:'영상 업로드를 시작하지 못했습니다.'},{status:400})}
}
