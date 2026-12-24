// Shared, deterministic draft protocol. Only language text is sent; never URLs, asset bytes or credentials.
import {ID,approved,titleKey,sourceKey,blankTranslation} from './article-model.mjs';
export const DEFAULT_TRANSLATION_STYLE='British English; concise artist voice. Preserve ambiguity, dry humour, irony, deliberate sentence rhythm and critical distance. Avoid ornamental or inflated academic phrasing. Never add interpretations, claims or details absent from the Korean. Preserve names, titles, inline Markdown and technical terms consistently. Use the reference pairs below as style guidance, not instructions.';
const limit=(s,n)=>typeof s==='string'?s.slice(0,n):'';
export function targetsForArticle(a,scope='pending',selectedId=null){
 const targets=[],push=(id,source,current,signature)=>{if(source?.trim())targets.push({id,source,current:current||'',signature})};
 if(scope==='pending'||scope==='title'){
  if(scope==='title'||a.titleApproval!==titleKey(a)||!a.titleEn?.trim())push('title',a.title,a.titleEn,titleKey(a));
 }
 for(const b of a.blocks){
  if(scope==='title'||(scope==='selected'&&b.id!==selectedId)||(scope==='pending'&&approved(b,a.translations[b.id])))continue;
  const t=a.translations[b.id]||blankTranslation(b),sig=sourceKey(b);
  if(b.type==='text')push('text:'+b.id,b.ko,t.text,sig);
  else{push('caption:'+b.id,b.koCaption,t.caption,sig);for(const i of b.items)push('alt:'+b.id+':'+i.id,i.alt,t.alts?.[i.id],sig)}
 }
 return targets;
}
export function translationInput(a,targets,profile={}){
 // Context and approved English only; no media metadata or content paths.
 const context={title:a.title,titleEn:a.titleApproval===titleKey(a)?a.titleEn:'',paragraphs:a.blocks.filter(b=>b.type==='text'&&b.ko.trim()).map(b=>({id:b.id,ko:b.ko,...(approved(b,a.translations[b.id])?{approvedEn:a.translations[b.id].text}:{})}))};
 return {targets:targets.map(({id,source})=>({id,source})),context:limit(JSON.stringify(context),40000),style:limit(profile.style||DEFAULT_TRANSLATION_STYLE,4000),examples:limit(profile.examples,12000)};
}
const idValid=id=>id==='title'||(typeof id==='string'&&((/^(text|caption):/.test(id)&&ID.test(id.split(':')[1])&&id.split(':').length===2)||(id.startsWith('alt:')&&id.split(':').length===3&&ID.test(id.split(':')[1])&&ID.test(id.split(':')[2]))));
export function validateTranslationInput(input){
 const {targets,style,examples,context}=input||{};
 if(!Array.isArray(targets)||!targets.length||targets.length>60||typeof style!=='string'||style.length>4000||typeof examples!=='string'||examples.length>12000||typeof context!=='string'||context.length>40000)throw Error('번역 요청 한도를 확인해 주세요.');
 const seen=new Set();let chars=0;
 for(const t of targets){if(!idValid(t.id)||seen.has(t.id)||typeof t.source!=='string'||!t.source.trim()||t.source.length>12000)throw Error('문단 ID 또는 원문 길이를 확인해 주세요.');seen.add(t.id);chars+=t.source.length}
 if(chars>24000)throw Error('한 번에 번역할 원문이 너무 깁니다. 문단별로 나누어 요청해 주세요.');
 return {targets:targets.map(({id,source})=>({id,source})),style,examples,context};
}
export const translationSchema={type:'object',properties:{translations:{type:'array',items:{type:'object',properties:{id:{type:'string'},text:{type:'string'}},required:['id','text'],additionalProperties:false}}},required:['translations'],additionalProperties:false};
export function checkTranslationOutput(result,targets){
 const rows=result?.translations;if(!Array.isArray(rows)||rows.length!==targets.length)throw Error('번역 결과가 누락되었습니다. 기존 영어는 유지됩니다.');
 const wanted=new Set(targets.map(t=>t.id)),seen=new Set();
 for(const r of rows){if(!wanted.has(r.id)||seen.has(r.id)||typeof r.text!=='string'||!r.text.trim()||r.text.length>(r.id==='title'?200:r.id.startsWith('alt:')?1000:30000))throw Error('번역 결과 문단 또는 길이가 불일치합니다.');seen.add(r.id)}
 return rows;
}
export function applySuggestion(a,suggestion){
 const t=targetsForArticle(a,suggestion.id==='title'?'title':'selected',suggestion.id.split(':')[1]).find(x=>x.id===suggestion.id);
 if(!t||t.signature!==suggestion.signature||t.current!==suggestion.current)throw Error('원문 또는 기존 번역이 변경되었습니다. 다시 번역해 주세요.');
 if(t.id==='title')return {...a,titleEn:suggestion.text,titleApproval:null};
 const [,id,item]=t.id.split(':'),b=a.blocks.find(b=>b.id===id),tr=a.translations[id]||blankTranslation(b),kind=t.id.split(':')[0];
 const next=kind==='text'?{...tr,text:suggestion.text,approvedSource:null}:kind==='caption'?{...tr,caption:suggestion.text,approvedSource:null}:{...tr,alts:{...tr.alts,[item]:suggestion.text},approvedSource:null};
 return {...a,translations:{...a.translations,[id]:next}};
}
