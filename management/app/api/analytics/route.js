import {list} from '@vercel/blob';
import {requireOwner} from '../../../lib/owner';
import {PREFIX,unseal,summarize,summarizeActivity,storageErrorCode,validAnalyticsEvent} from '../../../lib/analytics.mjs';
import {github,decodeFile} from '../../../lib/github';
import {REGISTRY} from '../../../lib/share-links.mjs';
import cachedRegistry from '../../../share-links.json';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export const maxDuration=60;
const messages={
 storage_configuration:['통계 저장소 연결 설정이 없습니다.','Vercel 프로젝트의 Storage에서 기존 Blob Store 연결과 Production 환경 변수를 확인해 주세요.'],
 storage_authorization:['통계 저장소 인증에 실패했습니다.','기존 Blob Store가 이 프로젝트의 Production 환경에 연결되어 있는지 확인해 주세요.'],
 storage_not_found:['연결된 통계 저장소를 찾을 수 없습니다.','Vercel Storage에서 기존 Blob Store 연결을 확인해 주세요.'],
 storage_rate_limit:['통계 저장소 요청 한도에 도달했습니다.','잠시 뒤 새로고침해 주세요.'],
 storage_unavailable:['통계 저장소에 접근할 수 없습니다.','잠시 뒤 다시 시도해 주세요. 계속되면 Vercel의 Blob 연결 상태를 확인해 주세요.'],
 analytics_decryption:['저장된 통계를 복호화하지 못했습니다.','기존 AUTH_SECRET이 변경되었는지 확인해 주세요. 기존 기록은 삭제하지 않았습니다.'],
 analytics_read:['저장된 통계 파일을 읽지 못했습니다.','Blob 파일 접근 권한과 저장소 상태를 확인한 뒤 다시 시도해 주세요.']
};
function failure(code){const [error,hint]=messages[code]||messages.storage_unavailable;return Response.json({error,hint,code},{status:503,headers:{'Cache-Control':'private, no-store'}})}
export async function GET(request){
 const owner=await requireOwner(request);if(owner.error)return owner.error;
 const deadline=Date.now()+40000;let cursor,blobs=[],partial=false;
 try{
  do{
   const p=await list({prefix:PREFIX,limit:1000,cursor});
   blobs.push(...p.blobs);cursor=p.hasMore?p.cursor:undefined;
   if(cursor&&(blobs.length>=10000||Date.now()>deadline)){partial=true;break}
  }while(cursor);
 }catch(error){
  const code=storageErrorCode(error);console.error('analytics list failed',code);
  if(!blobs.length)return failure(code);
  partial=true;
 }
 const events=[];let failed=0,decryptionFailed=0,readFailed=0;
 for(let i=0;i<blobs.length;i+=40){
  if(Date.now()>deadline){partial=true;break}
  await Promise.all(blobs.slice(i,i+40).map(async blob=>{
   let payload;
   try{const r=await fetch(blob.url,{cache:'no-store',signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error();payload=await r.text()}
   catch{failed++;readFailed++;return}
   try{const value=unseal(payload),batch=Array.isArray(value)?value:[value];if(!batch.length||batch.length>30||batch.some(e=>!validAnalyticsEvent(e)))throw Error();for(const event of batch)events.push({...event,at:new Date(event.at).toISOString()})}
   catch{failed++;decryptionFailed++}
  }));
 }
 if(blobs.length&&!events.length&&failed&&!partial)return failure(decryptionFailed&&!readFailed?'analytics_decryption':'analytics_read');
 // Link labels are optional. A GitHub outage must not hide the stored view counts.
 let registry=cachedRegistry,labelsStale=false;
 try{const file=await Promise.race([github(owner.token,'/contents/'+REGISTRY+'?ref=main'),new Promise((_,reject)=>setTimeout(()=>reject(Error('label lookup timeout')),3000))]);registry=JSON.parse(decodeFile(file))}
 catch{labelsStale=true}
 const labels=Object.fromEntries((Array.isArray(registry?.links)?registry.links:[]).map(x=>[x.id,x.label]));
 return Response.json({...summarize(events),...summarizeActivity(events),labels,labelsStale,partial,failed,devices:{mobile:events.filter(x=>x.kind!=='landing_exposure'&&x.device==='mobile').length,desktop:events.filter(x=>x.kind!=='landing_exposure'&&x.device==='desktop').length}},{headers:{'Cache-Control':'private, no-store'}});
}
