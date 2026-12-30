import {put} from '@vercel/blob';
import {d1Config,createD1Store} from '../../../../lib/analytics-d1.mjs';
import {writingSandbox} from '../../../../lib/preview-policy.mjs';
import {PREFIX,seal,validPage,validTicket,validProjectKey,normalizeCountry,storageErrorCode} from '../../../../lib/analytics.mjs';
import {randomUUID} from 'node:crypto';
export const runtime='nodejs';
const allowed=new Set(['https://goya-jin.github.io','https://hyunjinkim.vercel.app','https://goya-jin-management.vercel.app']);
function response(request,status){const origin=request.headers.get('origin');return new Response(null,{status,headers:{'Access-Control-Allow-Origin':allowed.has(origin)?origin:'null','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'}})}
export async function OPTIONS(request){return response(request,204)}
export async function POST(request){
 if(writingSandbox())return response(request,403);
 const origin=request.headers.get('origin');if(!allowed.has(origin))return response(request,403);
 try{
  const raw=await request.text();if(raw.length>8192)return response(request,400);
  const b=JSON.parse(raw),exposure=b.kind==='landing_exposure',page=exposure?'index.html':b.page;
  if(!validPage(page)||typeof b.visitor!=='string'||!/^[a-f0-9-]{36}$/.test(b.visitor))return response(request,400);
  if(b.kind&&b.kind!=='page_view'&&!exposure)return response(request,400);
  const channel=b.channel||'public';
  if(channel==='public'){if(origin!=='https://goya-jin.github.io')return response(request,403)}
  else if(!/^[a-f0-9]{64}$/.test(channel)||!validTicket(channel,page,b.proof))return response(request,403);
  const now=Date.now(),at=new Date(now).toISOString();
  const event={at,page,channel,visitor:b.visitor,country:normalizeCountry(request.headers.get('x-vercel-ip-country')),device:b.device==='mobile'?'mobile':'desktop'};
  let payload=event;
  if(exposure){
   if(!Array.isArray(b.projects)||!b.projects.length||b.projects.length>30||b.projects.some(p=>!p||!validProjectKey(p.project)))return response(request,400);
   const seen=new Set();
   payload=b.projects.filter(p=>!seen.has(p.project)&&seen.add(p.project)).map(p=>{
    const t=Date.parse(p.at);
    return {...event,kind:'landing_exposure',project:p.project,at:Number.isFinite(t)&&Math.abs(now-t)<300000?new Date(Math.min(now,t)).toISOString():at};
   });
  }
  const config=d1Config(),id=randomUUID(),encrypted=seal(payload);
  if(config)await createD1Store(config).write(id,encrypted);
  else await put(PREFIX+id+'.txt',encrypted,{access:'public',contentType:'application/octet-stream',addRandomSuffix:true,cacheControlMaxAge:60});
  return response(request,204)
 }catch(error){console.error('analytics collection failed',storageErrorCode(error));return response(request,503)}
}
