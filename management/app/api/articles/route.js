import {requireOwner} from '../../../lib/owner';
import {github} from '../../../lib/github';
import {articleWritesAllowed,snapshot,listArticles,loadArticle,loadLegacyDraft,publishArticle} from '../../../lib/article-store.mjs';
const noStore={'Cache-Control':'no-store'};
export async function GET(request){
 const owner=await requireOwner(request);if(owner.error)return owner.error;
 try{const api=(...args)=>github(owner.token,...args),s=await snapshot(api),params=new URL(request.url).searchParams,id=params.get('id'),legacy=params.get('legacy');
 return Response.json(legacy?await loadLegacyDraft(api,s,legacy):id?await loadArticle(api,s,id):{articles:await listArticles(api,s),writable:articleWritesAllowed()},{headers:noStore});
 }catch(e){return Response.json({error:e.message},{status:e.status||400,headers:noStore});}
}
export async function POST(request){
 const owner=await requireOwner(request,true);if(owner.error)return owner.error;
 if(!articleWritesAllowed())return Response.json({error:'개발·Preview 환경에서 main 저장을 차단했습니다.'},{status:403});
 try{if(Number(request.headers.get('content-length')||0)>2*1024*1024)throw Error('글 데이터가 너무 큽니다.');
 const input=await request.json();return Response.json(await publishArticle((...args)=>github(owner.token,...args),input),{headers:noStore});
 }catch(e){return Response.json({error:e.message},{status:e.status||400,headers:noStore});}
}
