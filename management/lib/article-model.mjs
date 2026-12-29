import {validTypography,validFontSize,validWeight,blockTypeCSS} from './article-typography.mjs';
// Writing v2: one Korean document, translation approvals, separate published EN revision.
export const VERSION=1;
export const SITE='https://goya-jin.github.io/portfolio/';
export const MAX_GIT_MEDIA=3*1024*1024;
export const ID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const text=(v,max=30000)=>typeof v==='string'&&v.length<=max;
const fail=m=>{throw Error(m)};
const alignments=['left','center','right'];
const styles=['paragraph','heading','quote','code','list'];
export const normalizeParagraphStyle=value=>styles.includes(value)?value:'paragraph';
export const normalizeDraftStyles=a=>({...a,blocks:a.blocks.map(b=>b.type==='text'&&b.style!==normalizeParagraphStyle(b.style)?{...b,style:normalizeParagraphStyle(b.style)}:b)});
export const escapeHTML=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
export function safeLink(v){
 if(!v)return '';
 try{const u=new URL(v);if(!['https:','http:','mailto:'].includes(u.protocol)||u.username||u.password)return '';return u.href}catch{return ''}
}
export function safeSourceLink(v){
 const url=safeLink(v);return /^https?:\/\//i.test(url)?url:'';
}
export function mediaKind(src){
 if(typeof src!=='string'||src.length>2000)return null;
 if(/^assets\/[A-Za-z0-9._%()@+\-/]+$/.test(src)&&!src.split('/').some(p=>p==='.'||p==='..'||!p)&&!/%(?:2e|2f|5c)/i.test(src)){
  return /\.(?:jpe?g|png|webp|gif|avif)$/i.test(src)?'image':/\.(?:mp4|webm|mov|m4v)$/i.test(src)?'video':null;
 }
 try{const u=new URL(src);if(u.protocol!=='https:'||u.username||u.password)return null;
  if(u.hostname.endsWith('.public.blob.vercel-storage.com'))return /\.(?:mp4|webm|mov|m4v)$/i.test(u.pathname)?'video':/\.(?:jpe?g|png|webp|gif|avif)$/i.test(u.pathname)?'image':null;
  if(['www.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)&&/^\/embed\/[\w-]{11}$/.test(u.pathname))return 'embed';
  if(u.hostname==='player.vimeo.com'&&/^\/video\/\d+$/.test(u.pathname))return 'embed';
  if(u.hostname==='superspl.at'&&u.pathname.startsWith('/'))return 'embed';
 }catch{}
 return null;
}
export function normalizeMedia(src){
 if(typeof src!=='string')return '';
 if(src.startsWith(SITE))src=src.slice(SITE.length);
 if(src.startsWith('../../assets/'))src=src.slice(6);
 try{const u=new URL(src);if(['youtube.com','www.youtube.com','youtu.be'].includes(u.hostname)){
 const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.split('/').pop();
 if(/^[\w-]{11}$/.test(id||''))src='https://www.youtube.com/embed/'+id;
 }else if(u.hostname==='vimeo.com'&&/^\/\d+$/.test(u.pathname))src='https://player.vimeo.com/video'+u.pathname;
 }catch{}
 return mediaKind(src)?src:'';
}
export function newArticle(id,date,makeId){
 return {version:VERSION,id,slug:date+'-'+id.replaceAll('-','').slice(0,12),date,title:'',titleEn:'',titleApproval:null,blocks:[newBlock(makeId(),'text')],translations:{},publishedEnglish:null};
}
export function newBlock(id,type='text'){
 return type==='media'?{id,type,items:[],koCaption:'',align:'left',width:100,columns:1,gap:8,spaceAfter:1.2,href:''}:{id,type:'text',style:'paragraph',ko:'',align:'left',spaceAfter:1.2};
}
export const sourceKey=b=>JSON.stringify(b.type==='text'?['text',b.ko]:['media',b.koCaption,b.items.map(i=>[i.id,i.alt]).sort((a,b)=>a[0].localeCompare(b[0]))]);
export const titleKey=a=>JSON.stringify(a.title);
export function blankTranslation(b){return b.type==='text'?{text:'',approvedSource:null}:{caption:'',alts:{},approvedSource:null}}
export function approved(b,t){
 if(!t||t.approvedSource!==sourceKey(b))return false;
 return b.type==='text'?Boolean(t.text?.trim()):(!b.koCaption.trim()||Boolean(t.caption?.trim()))&&b.items.every(i=>!i.alt.trim()||Boolean(t.alts?.[i.id]?.trim()));
}
export function approvalStatus(b,t){return approved(b,t)?'approved':t?.approvedSource?'changed':(t?.text||t?.caption||Object.values(t?.alts||{}).some(Boolean))?'review':'missing'}
export function approveBlock(b,t){
 const candidate={...blankTranslation(b),...t,approvedSource:sourceKey(b)};
 if(!approved(b,candidate))fail('영어 문단 또는 캡션·대체 텍스트를 입력해 주세요.');
 return candidate;
}
export function moveBlock(blocks,id,offset){
 const from=blocks.findIndex(b=>b.id===id),to=from+offset;
 if(from<0||to<0||to>=blocks.length)return blocks;
 const next=blocks.slice();[next[from],next[to]]=[next[to],next[from]];return next;
}
export function validateArticle(a){
 if(!a||a.version!==VERSION||!ID.test(a.id)||!SLUG.test(a.slug)||!/^\d{4}-\d{2}-\d{2}$/.test(a.date)||Number.isNaN(Date.parse(a.date))||new Date(a.date).toISOString().slice(0,10)!==a.date||!text(a.title,200)||!a.title.trim()||!text(a.titleEn,200))fail('제목, 날짜 또는 Article ID를 확인해 주세요.');
 if(a.typography!==undefined&&!validTypography(a.typography))fail('문서 글자 크기, 굵기 또는 행간을 확인해 주세요.');
 if(!Array.isArray(a.blocks)||!a.blocks.length||a.blocks.length>250||!a.translations||typeof a.translations!=='object'||Array.isArray(a.translations))fail('콘텐츠 블록을 확인해 주세요.');
 const ids=new Set();
 for(const b of a.blocks){
  if(!b||!ID.test(b.id)||ids.has(b.id)||!alignments.includes(b.align)||typeof b.spaceAfter!=='number'||!Number.isFinite(b.spaceAfter)||b.spaceAfter<0||b.spaceAfter>5)fail('중복 블록 또는 레이아웃 오류');
  ids.add(b.id);
  if(b.type==='text'){
   if((b.fontSize!=null&&!validFontSize(b.fontSize))||(b.fontWeight!=null&&!validWeight(b.fontWeight)))fail('문단 글자 크기 또는 굵기를 확인해 주세요.');
   if(!styles.includes(b.style))fail('지원되지 않는 문단 서식: '+b.id);if(!text(b.ko,200000))fail('한국어 문단 형식 또는 길이 오류: '+b.id);
  }else if(b.type==='media'){
   if(!text(b.koCaption)||!text(b.href,2000)||(b.href&&!safeLink(b.href))||!Number.isInteger(b.width)||b.width<10||b.width>100||![1,2,3].includes(b.columns)||!Number.isInteger(b.gap)||b.gap<0||b.gap>48||!Array.isArray(b.items)||!b.items.length||b.items.length>12)fail('미디어 배치를 확인해 주세요.');
   const itemIds=new Set();
   for(const i of b.items){if(!i||!ID.test(i.id)||itemIds.has(i.id)||!mediaKind(i.src)||!text(i.alt,1000)||!text(i.poster||'',2000)||(i.poster&&mediaKind(i.poster)!=='image')||!text(i.sourceName??'',1000)||!text(i.sourceUrl??'',2000)||(i.sourceUrl&&!safeSourceLink(i.sourceUrl)))fail('미디어 주소를 확인해 주세요.');itemIds.add(i.id);}
  }else fail('알 수 없는 블록');
  const t=a.translations[b.id];if(t!==undefined){
   if(!t||typeof t!=='object'||(t.approvedSource!==null&&!text(t.approvedSource,50000)))fail('번역 상태 오류');
   if(b.type==='text'&&!text(t.text))fail('영어 문단 오류');
   if(b.type==='media'&&(!text(t.caption)||!t.alts||typeof t.alts!=='object'||Array.isArray(t.alts)||Object.values(t.alts).some(x=>!text(x,1000))))fail('영어 캡션 오류');
  }
 }
 if(JSON.stringify(a).length>500000)fail('글이 너무 깁니다.');
 return a;
}
export function canPublishBoth(a){return Boolean(a.titleEn?.trim()&&a.titleApproval===titleKey(a)&&a.blocks.length&&a.blocks.every(b=>approved(b,a.translations[b.id])))}
// This function intentionally ignores every client-supplied published snapshot.
// Only persisted EN from the previous revision can survive a Korean-only update.
export function publication(a,previous,mode){
 a={...a,blocks:normalizeDraftStyles(a).blocks.filter(b=>b.type!=='text'||typeof b.ko!=='string'||b.ko.replace(/[\u200B-\u200D\uFEFF]/g,'').trim()).filter(b=>b.type!=='media'||!Array.isArray(b.items)||b.items.length)};
 validateArticle(a);
 if(!['both','ko'].includes(mode))fail('발행 대상 오류');
 if(previous&&(previous.id!==a.id||previous.slug!==a.slug))fail('기존 글의 ID/주소는 변경할 수 없습니다.');

 const master={version:VERSION,id:a.id,slug:a.slug,date:a.date,title:a.title,blocks:structuredClone(a.blocks),...(a.typography?{typography:structuredClone(a.typography)}:{})};
 if(mode==='both'){
  const translations=Object.fromEntries(a.blocks.map(b=>[b.id,structuredClone(a.translations[b.id]||blankTranslation(b))]));
  return {...master,titleEn:a.titleEn,titleApproval:a.titleApproval,translations,publishedEnglish:{title:a.titleEn,sourceTitle:a.title,blocks:structuredClone(a.blocks),translations:structuredClone(translations),...(a.typography?{typography:structuredClone(a.typography)}:{})}};
 }
 return {...master,titleEn:previous?.titleEn||'',titleApproval:previous?.titleApproval||null,translations:structuredClone(previous?.translations||{}),publishedEnglish:structuredClone(previous?.publishedEnglish||null)};
}
// Inline formatting is intentionally text-first and escaped. HTML is never accepted from clients.
// Bold, italic, inline code and safe Markdown links are supported.
export function inline(v){
 const s=String(v??'');const re=/\[([^\]\n]+)\]\(([^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`/g;
 let out='',at=0;for(const m of s.matchAll(re)){out+=escapeHTML(s.slice(at,m.index));if(m[1]){const link=safeLink(m[2]);out+=link?'<a href="'+escapeHTML(link)+'" rel="noopener noreferrer">'+escapeHTML(m[1])+'</a>':escapeHTML(m[0]);}else if(m[3])out+='<strong>'+escapeHTML(m[3])+'</strong>';else if(m[4])out+='<em>'+escapeHTML(m[4])+'</em>';else out+='<code>'+escapeHTML(m[5])+'</code>';at=m.index+m[0].length;}
 return (out+escapeHTML(s.slice(at))).replaceAll('\n','<br>');
}
export function mediaURL(src,preview=false){
 return src.startsWith('assets/')?(preview?'https://raw.githubusercontent.com/goya-jin/portfolio/main/':'../../')+src:src;
}
export function renderBlocks(blocks,translations,lang,{preview=false,resolveMedia,typography}={}){
 return blocks.map(b=>{
  const resolve=src=>preview&&resolveMedia?resolveMedia(src):mediaURL(src,preview);
  const t=translations[b.id]||blankTranslation(b),ko=lang==='ko';
  const base='text-align:'+b.align+';margin-bottom:'+b.spaceAfter+'em'+blockTypeCSS(b,typography);
  if(b.type==='text'){
   const style=normalizeParagraphStyle(b.style),str=ko?b.ko:t.text||'',tag={paragraph:'p',heading:'h2',quote:'blockquote',code:'pre',list:'ul'}[style];
   const body=style==='code'?'<code>'+escapeHTML(str)+'</code>':style==='list'?str.split('\n').filter(Boolean).map(x=>'<li>'+inline(x)+'</li>').join(''):inline(str);
   return '<'+tag+' data-writing-block="'+b.id+'" style="'+base+'">'+body+'</'+tag+'>';
  }
  const margin={left:'0 auto 0 0',center:'0 auto',right:'0 0 0 auto'}[b.align];
  const items=b.items.map(i=>{
   const src=escapeHTML(resolve(i.src)),alt=escapeHTML(ko?i.alt:t.alts?.[i.id]||''),kind=mediaKind(i.src);
   let media=kind==='image'?'<img src="'+src+'" alt="'+alt+'" loading="lazy" decoding="async">':kind==='video'?'<video src="'+src+'" controls playsinline preload="metadata" aria-label="'+alt+'"'+(i.poster?' poster="'+escapeHTML(resolve(i.poster))+'"':'')+' style="width:100%;margin:0"></video>':'<iframe src="'+src+'" title="'+alt+'" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
   if(kind==='image'&&b.href)media='<a href="'+escapeHTML(safeLink(b.href))+'" rel="noopener noreferrer">'+media+'</a>';
   const source=safeSourceLink(i.sourceUrl),note=String(i.sourceName||'').trim();
   const attribution=source?'<span data-photo-source="true">'+(ko?'출처: ':'Source: ')+'<a href="'+escapeHTML(source)+'" target="_blank" rel="noopener noreferrer">'+escapeHTML(note||(ko?'원문':'Source'))+'</a></span>':note?'<span data-photo-source="true">'+escapeHTML(note)+'</span>':'';
   return '<div style="min-width:0">'+media+(attribution?'<div style="font-size:.85em;margin-top:.3em">'+attribution+'</div>':'')+'</div>';
  }).join('');
  const cap=ko?b.koCaption:t.caption;
  return '<figure data-writing-block="'+b.id+'" style="width:'+b.width+'%;margin:'+margin+';'+base+'"><div style="display:grid;grid-template-columns:repeat('+b.columns+',minmax(0,1fr));gap:'+b.gap+'px">'+items+'</div>'+(cap?'<figcaption>'+inline(cap)+'</figcaption>':'')+'</figure>';
 }).join('\n');
}
export function projectPost(a){
 const en=a.publishedEnglish;
 if(a.legacy){
  const {meta,body}=a.legacy;
  const next={...meta,articleId:a.id};
  if(en){next.title=!en.title||a.title.includes(en.title)?a.title:a.title+' | '+en.title;next.splitView=true;next.firstGroupEnabled=true;next.secondGroup={enabled:true,body:renderBlocks(en.blocks,en.translations,'en',{typography:en.typography}),css:a.legacy.englishCss||'',format:'html',canvas:true};}
  return JSON.stringify(next)+'\n---\n'+body;
 }
 if(!en){const meta={articleId:a.id,title:a.title,date:a.date,draft:false,format:'html',canvas:true,css:'',splitView:false,firstGroupEnabled:true};return JSON.stringify(meta)+'\n---\n'+renderBlocks(a.blocks,a.translations,'ko',{typography:a.typography})+'\n';}
 const koBody=renderBlocks(a.blocks,a.translations,'ko',{typography:a.typography}),enBody=renderBlocks(en.blocks,en.translations,'en',{typography:en.typography});
 const meta={articleId:a.id,title:a.title+' | '+en.title,date:a.date,draft:false,format:'html',canvas:true,css:'',splitView:true,firstGroupEnabled:true,secondGroup:{enabled:true,body:enBody,css:'',format:'html',canvas:true}};
 return JSON.stringify(meta)+'\n---\n'+koBody+'\n';
}

