import {writingSandbox} from '../../../../lib/preview-policy.mjs';
import {isActive,pagePath,rewritePage,SITE,REGISTRY,TOKEN,SHORT_TOKEN,digest} from '../../../../lib/share-links.mjs';
import {applyPortfolioProfile} from '../../../../lib/portfolio-profiles.mjs';
import {ticket} from '../../../../lib/analytics.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'origin','Content-Type':'text/html; charset=utf-8'};
function message(status,title,body){return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><body style="font:14px Arial,sans-serif;padding:40px"><h1 style="font-size:18px">'+title+'</h1><p>'+body+'</p></body></html>',{status,headers})}
export async function GET(request,{params}){
 if(writingSandbox())return message(403,'Preview only','Live sharing is disabled in this test environment.');
 const {token,path=[]}=await params;
 if(!TOKEN.test(token||''))return message(404,'Link unavailable','This portfolio link is no longer available.');
 try{
  const r=await fetch('https://raw.githubusercontent.com/goya-jin/portfolio/main/'+REGISTRY+'?v='+Date.now(),{cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('Registry unavailable');
  const registry=await r.json();
  if(!isActive(registry,token))return message(404,'Link unavailable','This portfolio link is no longer available.');
  const target=pagePath(path);if(!target)return message(404,'Page unavailable','This page is not part of the shared portfolio.');
  const short=SHORT_TOKEN.test(token);
  if(path.join('/')!==target&&!(short&&path.length===0)){return new Response(null,{status:302,headers:{...headers,Location:(short?'/':'/s/')+token+'/'+target}})}
  const entry=registry.links.find(x=>x.id===digest(token)||x.shortId===digest(token));
  if(entry.profile?.hidden?.includes(target))return message(404,'Page unavailable','This page is not part of the shared portfolio.');
  const upstream=new URL(target,SITE);upstream.searchParams.set('v',String(Date.now()));
  const source=await fetch(upstream,{cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(12000)});
  if(source.status===404)return message(404,'Page unavailable','This page is not part of the shared portfolio.');
  if(!source.ok)throw Error('Portfolio unavailable');
  const id=entry.id;
  const html=rewritePage(applyPortfolioProfile(await source.text(),target,entry.profile),target,short?'/'+token:'').replace(/<script\b[^>]*id=["']portfolio-analytics["'][^>]*>[\s\S]*?<\/script>/gi,'');
  let tag='';try{tag='<script id="portfolio-analytics" defer src="https://goya-jin-management.vercel.app/portfolio-analytics.js?v=2" data-page="'+target+'" data-channel="'+id+'" data-proof="'+ticket(id,target)+'"></script>'}catch{}
  return new Response(html.replace('</head>',tag+'</head>'),{headers});
 }catch{return message(503,'Temporarily unavailable','Please try opening this link again.')}
}
