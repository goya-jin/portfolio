import {createHash,createHmac,randomBytes,createCipheriv,createDecipheriv,timingSafeEqual} from 'node:crypto';
export const PREFIX='portfolio-analytics/v1/';
const key=()=>{if(!process.env.AUTH_SECRET)throw Error('Analytics secret missing');return createHash('sha256').update('portfolio-analytics-v1:'+process.env.AUTH_SECRET).digest()};
export function ticket(id,page){return createHmac('sha256',key()).update(id+'|'+page).digest('hex')}
export function validTicket(id,page,proof){return typeof proof==='string'&&/^[a-f0-9]{64}$/.test(proof)&&timingSafeEqual(Buffer.from(proof,'hex'),Buffer.from(ticket(id,page),'hex'))}
export function seal(value){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);const data=Buffer.concat([c.update(JSON.stringify(value)),c.final()]);return Buffer.concat([iv,c.getAuthTag(),data]).toString('base64url')}
export function unseal(value){const b=Buffer.from(value,'base64url'),d=createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString())}
export const validPage=p=>typeof p==='string'&&p.length<200&&/^(?:[A-Za-z0-9_-]+\.html|writing\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.html)$/.test(p)&&!['analytics-exclude.html','archive.html','writing/archive.html'].includes(p);
const countryNames=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'});
export function normalizeCountry(value){const code=typeof value==='string'?value.trim().toUpperCase():'';return /^[A-Z]{2}$/.test(code)&&!['XX','ZZ','EU','UN','A1','A2'].includes(code)&&countryNames.of(code)?code:'unknown'}
export function summarize(events){events=events.filter(e=>e.kind!=='landing_exposure');const views=new Map(),channels=new Map(),days=new Map(),countries=new Map(),channelCountries=new Map(),visitors=new Set();let last=null;for(const e of events){const person=e.channel+':'+e.visitor;const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(e.at));const country=normalizeCountry(e.country);if(!channelCountries.has(e.channel))channelCountries.set(e.channel,new Map());visitors.add(person);views.set(e.page,(views.get(e.page)||0)+1);for(const [map,k] of [[channels,e.channel],[days,day],[countries,country],[channelCountries.get(e.channel),country]]){if(!map.has(k))map.set(k,{views:0,visitors:new Set(),last:null});const row=map.get(k);row.views++;row.visitors.add(person);if(!row.last||e.at>row.last)row.last=e.at}if(!last||e.at>last)last=e.at}const rows=m=>[...m].map(([name,r])=>({name,views:r.views,visitors:r.visitors.size,last:r.last}));return {total:events.length,visitors:visitors.size,last,channels:rows(channels),countries:rows(countries).sort((a,b)=>b.views-a.views),channelCountries:Object.fromEntries([...channelCountries].map(([channel,map])=>[channel,rows(map).sort((a,b)=>b.views-a.views)])),days:rows(days).sort((a,b)=>b.name.localeCompare(a.name)),pages:[...views].map(([name,views])=>({name,views})).sort((a,b)=>b.views-a.views)}}

export function storageErrorCode(error){
 const message=String(error?.message||'').toLowerCase(),name=String(error?.name||'').toLowerCase(),status=error?.statusCode||error?.status;
 if(/(no|missing|not found|provide|set).{0,35}(token|credential)|(?:token|credential).{0,35}(missing|not found|required|not set)|blob_store_id/.test(message))return 'storage_configuration';
 if(status===401||status===403||/unauthorized|forbidden|invalid token|access denied/.test(message+' '+name))return 'storage_authorization';
 if(status===429||/rate.limit|too many requests/.test(message))return 'storage_rate_limit';
 if(status===404||/store not found|no such store/.test(message))return 'storage_not_found';
 return 'storage_unavailable';
}
export const validProjectKey=p=>typeof p==='string'&&/^[a-z0-9_-]+\.html(?:#[a-z0-9_-]+){0,2}$/i.test(p)&&p!=='index.html'&&p.length<200;
export function validAnalyticsEvent(e){
 return Boolean(e&&validPage(e.page)&&typeof e.visitor==='string'&&typeof e.channel==='string'&&
  (e.channel==='public'||/^[a-f0-9]{64}$/.test(e.channel))&&typeof e.at==='string'&&Number.isFinite(Date.parse(e.at))&&(!e.kind||e.kind==='page_view'||(e.kind==='landing_exposure'&&e.page==='index.html'&&validProjectKey(e.project))));
}

/** Exposure records are separate from actual navigation; legacy page events remain valid. */
export function summarizeActivity(events){
 const pageCounts=new Map(),exposureCounts=new Map(),recentByChannel={},recent=[];
 const increment=(map,channel,name)=>{if(!map.has(channel))map.set(channel,new Map());const m=map.get(channel);m.set(name,(m.get(name)||0)+1)};
 const rows=m=>[...m].map(([name,views])=>({name,views})).sort((a,b)=>b.views-a.views||a.name.localeCompare(b.name));
 const sorted=[...events].sort((a,b)=>b.at.localeCompare(a.at));
 for(const e of sorted){
  const exposure=e.kind==='landing_exposure',name=exposure?e.project:e.page;
  increment(exposure?exposureCounts:pageCounts,e.channel,name);
  increment(exposure?exposureCounts:pageCounts,'all',name);
  const row={at:e.at,channel:e.channel,page:name,kind:exposure?'landing_exposure':'page_view',country:normalizeCountry(e.country),device:e.device==='mobile'?'mobile':e.device==='desktop'?'desktop':'unknown'};
  if(recent.length<300)recent.push(row);
  if(!recentByChannel[e.channel])recentByChannel[e.channel]=[];
  if(recentByChannel[e.channel].length<300)recentByChannel[e.channel].push(row);
 }
 const serialize=counts=>Object.fromEntries([...counts].map(([channel,m])=>[channel,rows(m)]));
 return {channelPages:serialize(pageCounts),channelExposures:serialize(exposureCounts),recent,recentByChannel};
}
