import {requireOwner} from '../../../../lib/owner';
import {github} from '../../../../lib/github';
import {articleWritesAllowed,snapshot,listMedia,storeMedia} from '../../../../lib/article-store.mjs';
import {articlePhotoResponse,articleVideoResponse} from '../../../../lib/article-photo-response.mjs';
import {MAX_GIT_MEDIA} from '../../../../lib/article-model.mjs';
const noStore={'Cache-Control':'no-store'};
export async function GET(request){
 const owner=await requireOwner(request);if(owner.error)return owner.error;
 const photo=new URL(request.url).searchParams.get('image');
 if(photo!==null)return articlePhotoResponse(photo,owner.token);
 const video=new URL(request.url).searchParams.get('video');
 if(video!==null)return articleVideoResponse(video,owner.token);
 try{return Response.json({items:listMedia(await snapshot((...args)=>github(owner.token,...args)))},{headers:noStore});}
 catch(e){return Response.json({error:e.message},{status:e.status||400});}
}
export async function POST(request){
 const owner=await requireOwner(request,true);if(owner.error)return owner.error;
 if(!articleWritesAllowed())return Response.json({error:'개발·Preview 환경에서 미디어 저장을 차단했습니다.'},{status:403});
 try{
  if(Number(request.headers.get('content-length')||0)>4*1024*1024)throw Error('파일은 3MiB 이하로 올려 주세요.');
  const data=await request.formData(),file=data.get('file');
  if(!file||typeof file.arrayBuffer!=='function'||file.size>MAX_GIT_MEDIA)throw Error('파일은 3MiB 이하로 올려 주세요.');
  return Response.json(await storeMedia((...args)=>github(owner.token,...args),{bytes:Buffer.from(await file.arrayBuffer()),type:file.type}),{headers:noStore});
 }catch(e){return Response.json({error:e.message},{status:e.status||400});}
}
