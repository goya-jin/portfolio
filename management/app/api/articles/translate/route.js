import {requireOwner} from '../../../../lib/owner';
import {writingSandbox} from '../../../../lib/preview-policy.mjs';
import {sameOrigin} from '../../../../lib/policy.mjs';
import {translateWithOpenAI,validPreviewSecret} from '../../../../lib/translation-service.mjs';
export const runtime='nodejs';
export const maxDuration=90;
const noStore={'Cache-Control':'no-store'};
const json=(value,status=200)=>Response.json(value,{status,headers:noStore});
let lastMinute=0,count=0,inFlight=false;
export async function POST(request){
 if(!sameOrigin(request))return json({error:'허용되지 않은 요청입니다.'},403);
 if(writingSandbox()){
  if(process.env.VERCEL_ENV!=='preview'&&process.env.WRITING_CMS_SANDBOX!=='1')return json({error:'Preview 번역만 허용합니다.'},403);
  if(!process.env.WRITING_TRANSLATION_PREVIEW_SECRET||!process.env.OPENAI_API_KEY)return json({error:'Preview 환경에 OpenAI 키와 테스트 접속 비밀값을 먼저 설정하세요.'},503);
  if(!validPreviewSecret(request.headers.get('x-writing-preview-secret'),process.env.WRITING_TRANSLATION_PREVIEW_SECRET))return json({error:'Preview 번역 비밀값을 확인하세요.'},403);
 }else{
  const access=await requireOwner(request,true);if(access.error)return access.error;
 }
 if(!process.env.OPENAI_API_KEY)return json({error:'OpenAI API 키가 설정되지 않았습니다.'},503);
 if(Number(request.headers.get('content-length')||0)>400000)return json({error:'요청 크기를 줄여 주세요.'},413);
 const now=Date.now();if(now-lastMinute>60000){lastMinute=now;count=0}
 if(inFlight||count>=5)return json({error:'번역 요청 간격을 두고 다시 시도하세요.'},429);
 inFlight=true;count++;
 try{
  const raw=await request.text();if(raw.length>200000)return json({error:'번역 요청 크기를 줄여 주세요.'},413);
  const result=await translateWithOpenAI(JSON.parse(raw),{key:process.env.OPENAI_API_KEY,model:process.env.OPENAI_TRANSLATION_MODEL||'gpt-5.4-mini'});
  return json(result);
 }catch(e){return json({error:e.name==='TimeoutError'?'번역 응답 시간이 초과되었습니다. 기존 초안은 보존됩니다.':e.message||'번역 오류'},400)}
 finally{inFlight=false}
}
