import {isActive,pagePath,rewritePage,SITE,REGISTRY,TOKEN,SHORT_TOKEN} from '../../../../lib/share-links.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'origin','Content-Type':'text/html; charset=utf-8'};
function message(status,title,body){return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><body style="font:14px Arial,sans-serif;padding:40px"><h1 style="font-size:18px">'+title+'</h1><p>'+body+'</p></body></html>',{status,headers})}
export async function GET(request,{params}){
 const {token,path=[]}=await params;
 if(!TOKEN.test(token||''))return message(404,'Link unavailable','This portfolio link is no longer available.');
 try{
  const r=await fetch('https://raw.githubusercontent.com/goya-jin/portfolio/main/'+REGISTRY+'?v='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('Registry unavailable');
  if(!isActive(await r.json(),token))return message(404,'Link unavailable','This portfolio link is no longer available.');
  const target=pagePath(path);if(!target)return message(404,'Page unavailable','This page is not part of the shared portfolio.');
  const short=SHORT_TOKEN.test(token);
  if(path.join('/')!==target&&!(short&&path.length===0)){return new Response(null,{status:302,headers:{...headers,Location:(short?'/':'/s/')+token+'/'+target}})}
  const source=await fetch(new URL(target,SITE),{cache:'no-store',signal:AbortSignal.timeout(12000)});
  if(source.status===404)return message(404,'Page unavailable','This page is not part of the shared portfolio.');
  if(!source.ok)throw Error('Portfolio unavailable');
  return new Response(rewritePage(await source.text(),target,short?'/'+token:''),{headers});
 }catch{return message(503,'Temporarily unavailable','Please try opening this link again.')}
}
