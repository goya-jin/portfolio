import {requireOwner} from '../../../lib/owner';
import {github,decodeFile,saveFile} from '../../../lib/github';
import {newShare,REGISTRY,rewritePage} from '../../../lib/share-links.mjs';
import {profileCatalog,normalizeProfile,applyPortfolioProfile} from '../../../lib/portfolio-profiles.mjs';
import {load} from 'cheerio';
export const dynamic='force-dynamic';
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function read(token){const file=await github(token,'/contents/'+REGISTRY+'?ref=main');return {file,registry:JSON.parse(decodeFile(file))}}
async function index(token){return decodeFile(await github(token,'/contents/index.html?ref=main'))}
async function save(token,file,registry,message){await saveFile(token,{path:REGISTRY,sha:file.sha,content:JSON.stringify(registry,null,2)+'\n',message})}
const validLabel=label=>typeof label==='string'&&label.trim()&&label.trim().length<=100;
export async function GET(request){
 const access=await requireOwner(request);if(access.error)return access.error;
 try{
  const {registry}=await read(access.token);
  if(new URL(request.url).searchParams.get('profiles')==='1')return response({links:registry.links,catalog:profileCatalog(await index(access.token))});
  return response({links:registry.links});
 }catch(e){return response({error:e.message},502)}
}
export async function POST(request){
 const access=await requireOwner(request,true);if(access.error)return access.error;
 try{
  const body=await request.json();
  if(body.action==='preview'){
   const html=await index(access.token),catalog=profileCatalog(html),profile=normalizeProfile(body.profile,catalog,{strict:true});
   const $=load(rewritePage(applyPortfolioProfile(html,'index.html',profile),'index.html'));
   $('script#portfolio-analytics,script[src*="portfolio-analytics"],script#site-freshness').remove();
   // A draft preview is non-tracking and does not leave the sandbox.
   $('a[href]').attr('href','#');
   return response({html:$.html()});
  }
  if(!validLabel(body.label))return response({error:'공유 이름을 100자 이내로 입력하세요.'},400);
  const {file,registry}=await read(access.token),{token,entry}=newShare(body.label.trim());
  if(body.profile!==undefined)entry.profile=normalizeProfile(body.profile,profileCatalog(await index(access.token)),{strict:true});
  registry.links.push(entry);await save(access.token,file,registry,'Create portfolio share link');
  return response({entry,url:new URL('/s/'+token+'/index.html',request.url).href});
 }catch(e){return response({error:e.message},400)}
}
export async function PATCH(request){
 const access=await requireOwner(request,true);if(access.error)return access.error;
 try{
  const body=await request.json(),{file,registry}=await read(access.token),entry=registry.links.find(x=>x.id===body.id);
  if(!entry)return response({error:'링크를 찾을 수 없습니다.'},404);
  if(body.action==='profile'){
   if(entry.revokedAt)return response({error:'회수된 링크는 수정할 수 없습니다.'},400);
   if(!validLabel(body.label))return response({error:'공유 이름을 100자 이내로 입력하세요.'},400);
   entry.profile=normalizeProfile(body.profile,profileCatalog(await index(access.token)),{strict:true});
   entry.label=body.label.trim();
   await save(access.token,file,registry,'Update portfolio profile');
  }else if(body.action==='revoke'||body.action===undefined){
   if(!entry.revokedAt){entry.revokedAt=new Date().toISOString();await save(access.token,file,registry,'Revoke portfolio share link')}
  }else return response({error:'지원하지 않는 작업입니다.'},400);
  return response({entry});
 }catch(e){return response({error:e.message},400)}
}
