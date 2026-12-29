import {createHash} from 'node:crypto';
import {load} from 'cheerio';
import {newArticle,newBlock,normalizeMedia,mediaKind,safeLink,validateArticle} from './article-model.mjs';
const idFor=(key)=>{const h=createHash('sha256').update(key).digest('hex');return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32)};
const fail=m=>{throw Object.assign(Error(m),{status:409})};
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).filter(k=>v[k]!==undefined).sort().map(k=>[k,stable(v[k])])):v;
export const legacyFingerprint=a=>JSON.stringify(stable({date:a.date,title:a.title,blocks:a.blocks,typography:a.typography}));
export function importLegacyArticle(raw,slug,sha){
 const pos=raw.indexOf('\n---\n');if(pos<0)fail('기존 글 형식을 읽을 수 없습니다.');
 const meta=JSON.parse(raw.slice(0,pos)),body=raw.slice(pos+5);
 if(meta.articleId||meta.draft||meta.splitView||meta.firstGroupEnabled===false||meta.secondGroup?.body?.trim()||meta.format!=='html'||meta.css?.trim())fail('공개 상태의 단일 그룹 HTML 글만 안전하게 불러올 수 있습니다. 원본은 변경되지 않았습니다.');
 const $=load(body,null,false),id=idFor('legacy:'+slug+':'+sha);let idx=0;
 const uid=()=>idFor(id+':'+(++idx));
 const a={...newArticle(id,meta.date,uid),slug,title:meta.title,blocks:[]};
 const toText=node=>{
  if(node.type==='text')return node.data||'';
  if(node.type==='comment')return '';
  const tag=node.name,inner=(node.children||[]).map(toText).join('');
  if(tag==='br')return '\n';
  if(['strong','b'].includes(tag))return inner&&!/[*\n]/.test(inner)?'**'+inner+'**':inner;
  if(['em','i'].includes(tag))return inner&&!/[*\n]/.test(inner)?'*'+inner+'*':inner;
  if(tag==='a'){const h=safeLink($(node).attr('href'));return h&&inner&&!/[\]\n]/.test(inner)?'['+inner.replace(/\*\*/g,'')+']('+h+')':inner;}
  if(['p','h1','h2','h3','h4','li'].includes(tag))return inner+'\n';
  return inner;
 };
 const plain=node=>toText(node).trim();
 function add(node){
  if(node.type==='comment')return;
  if(node.type==='text'){const ko=plain(node);if(ko)a.blocks.push({...newBlock(uid()),ko});return;}
  const el=$(node),tag=node.name,css=el.attr('style')||'',align=css.match(/text-align\s*:\s*(left|center|right)/)?.[1]||'left';
  if(['figure','img','iframe','video'].includes(tag)){
   const media=tag==='figure'?el.find('img,iframe,video'):el;
   if(media.length!==1)fail('복합 미디어 블록은 아직 지원하지 않습니다. 원본은 그대로 유지됩니다.');
   const m=media.first(),rawSrc=m.attr('src')||m.find('source').first().attr('src'),src=mediaKind(rawSrc)==='embed'?rawSrc:normalizeMedia(rawSrc);
   if(!mediaKind(src))fail('지원하지 않는 미디어 주소: '+rawSrc);
   const cap=el.find('figcaption').first(),source=cap.find('[data-photo-source]').first(),link=source.find('a').first(),sourceName=link.length?link.text():source.text(),sourceUrl=link.attr('href')||'';
   source.remove();
   const width=Number(css.match(/(?:^|;)\s*width\s*:\s*(\d+)%/)?.[1]||100),poster=m.attr('poster')?normalizeMedia(m.attr('poster')):'';
   if(width<10||width>100||(m.attr('poster')&&!poster))fail('지원하지 않는 미디어 배치입니다.');
   a.blocks.push({...newBlock(uid(),'media'),align,width,koCaption:cap.text().trim(),href:el.find('a').filter((_,x)=>$(x).find('img').length>0).first().attr('href')||'',items:[{id:uid(),src,alt:m.attr('alt')||m.attr('title')||'',poster,sourceName,sourceUrl}]});return;
  }
  if(el.find('img,iframe,video,audio,table').length||['audio','table','script','style','hr'].includes(tag))fail('지원되지 않는 중첩 콘텐츠가 포함된 글입니다. 원본은 변경되지 않았습니다.');
  let ko=plain(node),style=/^h[1-6]$/.test(tag)?'heading':tag==='blockquote'?'quote':tag==='pre'?'code':tag==='ul'?'list':'paragraph';
  if(tag==='ol'){let n=Number(el.attr('start')||1);ko=el.children('li').map((_,li)=>(n++)+'. '+plain(li)).get().join('\n');}
  if(!ko)return;
  a.blocks.push({...newBlock(uid()),ko,style,align});
 }
 $.root().contents().each((_,node)=>add(node));
 validateArticle(a);
 // The original body, including whitespace and unsupported typography, is never reconstructed.
 a.legacy={meta,body,baseline:legacyFingerprint(a)};
 return a;
}
