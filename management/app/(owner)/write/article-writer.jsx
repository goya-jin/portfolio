'use client';
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {upload as uploadBlob} from '@vercel/blob/client';
import {newArticle,newBlock,blankTranslation,approvalStatus,approveBlock,moveBlock,titleKey,canPublishBoth,mediaKind,normalizeMedia,MAX_GIT_MEDIA,safeSourceLink,normalizeDraftStyles} from '../../../lib/article-model.mjs';
import {BASE_TYPOGRAPHY,NEW_TYPOGRAPHY,FONT_SIZES,FONT_WEIGHTS,LINE_HEIGHTS,resolvedTypography,textType,typeVars} from '../../../lib/article-typography.mjs';
import {articlePreviewHTML} from '../../../lib/article-preview.mjs';
import ArticleDocumentEditor from './article-document-editor';
import ArticleImage from './article-image';
import VideoPosterSettings from './video-poster-settings';
import {captureVideoPoster} from '../../../lib/article-video-poster.mjs';
import {photoFallback,videoFallback} from '../../../lib/article-photo-source.mjs';
import {isImageFile,prepareArticleImage,selectArticleMedia} from '../../../lib/article-image-upload.mjs';
import {publicationDraft} from '../../../lib/article-document.mjs';
import {DEFAULT_TRANSLATION_STYLE,targetsForArticle,translationInput,applySuggestion,validateTranslationInput,checkTranslationOutput} from '../../../lib/article-translation.mjs';
import {sandboxRequest,sandboxMedia} from '../../../lib/article-sandbox.mjs';
const uid=()=>crypto.randomUUID();
const approvedBlockForExample=(b,t)=>b.type==='text'&&approvalStatus(b,t)==='approved';
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const fresh=()=>({article:{...newArticle(uid(),today(),uid),typography:{...NEW_TYPOGRAPHY}},sha:null,postSha:null});
async function json(url,options){const r=await fetch(url,{cache:'no-store',...options}),d=await r.json();if(!r.ok)throw Error(d.error||'요청에 실패했습니다.');return d;}
const statuses={approved:'승인 완료',changed:'원문 변경',review:'검토 필요',missing:'미번역'};
const inputStyle={paragraph:'본문',heading:'제목',quote:'인용',code:'코드',list:'목록'};
const rawMedia=src=>src.startsWith('assets/')?'https://raw.githubusercontent.com/goya-jin/portfolio/main/'+src:src;
const TypographyContext=createContext(BASE_TYPOGRAPHY);
function Preview({article,mode,setMode,resolveMedia,sandboxMode}){
 const published=article.publishedEnglish;
 return <section className="article-preview"><div className="article-controls"><strong>미리보기</strong>{[['both','PC · 50:50'],['ko','모바일 KOR'],['en','모바일 ENG'],['old','마지막 공개 ENG']].map(([v,l])=><button key={v} type="button" aria-pressed={mode===v} disabled={v==='old'&&!published} onClick={()=>setMode(v)}>{l}</button>)}</div>
 <div className={'article-preview-viewport '+(mode==='both'?'desktop':'mobile')}><iframe title="공개 Writing 미리보기" sandbox="" srcDoc={articlePreviewHTML(article,{mode,resolveMedia,sandboxMode})}/></div>
 <small>PC는 가로 1100px 이상, 모바일은 390px 기준입니다. 위 KOR/ENG 버튼으로 언어를 선택하세요. 현재 작성본에는 미승인 문단이 포함될 수 있으며 운영 페이지는 변경되지 않습니다.</small></section>
}
function TypeControls({value,onChange,block=false}){
 const change=(k,v)=>onChange({...value,[k]:v===''?null:Number(v)});
 return <><label>{block?'문단 크기':'본문 크기'}<select aria-label={block?'문단 글자 크기':'문서 글자 크기'} value={value.fontSize??''} onChange={e=>change('fontSize',e.target.value)}>{block&&<option value="">기본</option>}{FONT_SIZES.map(n=><option key={n} value={n}>{n}px</option>)}</select></label><label>굵기<select aria-label={block?'문단 글자 굵기':'문서 글자 굵기'} value={value.fontWeight??''} onChange={e=>change('fontWeight',e.target.value)}>{block&&<option value="">기본</option>}{FONT_WEIGHTS.map(n=><option key={n} value={n}>{n}</option>)}</select></label>{!block&&<label>행간<select aria-label="문서 행간" value={value.lineHeight} onChange={e=>change('lineHeight',e.target.value)}>{LINE_HEIGHTS.map(n=><option key={n} value={n}>{n}</option>)}</select></label>}</>;
}
function MediaThumb({item,resolveMedia,localPhoto,localPoster,sandboxMode}){
 const kind=mediaKind(item.src);
 return kind==='image'?<ArticleImage item={item} resolveMedia={resolveMedia} localPhoto={localPhoto} sandboxMode={sandboxMode}/>:kind==='video'?<video src={resolveMedia(item.src)} poster={item.poster?(localPoster||(!sandboxMode&&photoFallback(item.poster))||resolveMedia(item.poster)):undefined} controls preload="metadata" playsInline/>:kind==='embed'&&!sandboxMode?<><iframe src={item.src} title={item.alt||"영상"} loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/><a href={item.src} target="_blank" rel="noreferrer">영상 링크 ↗</a></>:<a href={item.src} target="_blank" rel="noreferrer">영상 링크 ↗</a>;
}
function FlowText({value,onChange,label,placeholder,kind='paragraph',onFocus,onKeyDown,focus=false,blockType=null}){
 const ref=useRef(null),typography=useContext(TypographyContext);
 const custom=blockType?textType(blockType,typography):null;
 useLayoutEffect(()=>{
  const el=ref.current;if(!el)return;
  const resize=()=>{el.style.height='0px';const min=parseFloat(window.getComputedStyle(el).lineHeight)||typography.fontSize*typography.lineHeight;el.style.height=Math.ceil(Math.max(el.scrollHeight,min))+'px';};
  resize();let width=el.clientWidth;
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{if(el.clientWidth!==width){width=el.clientWidth;resize();}}):null;
  observer?.observe(el);window.addEventListener('resize',resize);
  return()=>{observer?.disconnect();window.removeEventListener('resize',resize)};
 },[value,kind,typography.fontSize,typography.fontWeight,typography.lineHeight,custom?.fontSize,custom?.fontWeight]);
 useEffect(()=>{if(focus){ref.current?.focus();ref.current?.scrollIntoView?.({block:'nearest'});}},[focus]);
 return <textarea ref={ref} rows={1} className={'article-flow-text style-'+kind} style={custom||undefined} aria-label={label} placeholder={placeholder} value={value} onChange={e=>onChange(e.target.value)} onFocus={onFocus} onKeyDown={onKeyDown}/>;
}
function SourceNote({item}){
 const href=safeSourceLink(item.sourceUrl);return item.sourceName||href?<span className="article-source-note">{href?'출처: ':''}{item.sourceName||'원문 링크'}</span>:null;
}
export default function ArticleWriter({sandboxMode=false,capturePoster=captureVideoPoster}){
 const prefix=sandboxMode?'goya-writing-sandbox-draft-v1:':'goya-writing-article-v1:';
 const draftKey=id=>prefix+id,activeKey=sandboxMode?'goya-writing-sandbox-active-v1':'goya-writing-article-active-v1';
 const request=sandboxMode?sandboxRequest:json;
 const [localMedia,setLocalMedia]=useState([]),[localPhotos,setLocalPhotos]=useState({}),[uploadStatus,setUploadStatus]=useState({});
 const photoUrls=useRef({});
 function rememberPhoto(src,file){
  if(!file.type.startsWith('image/')||photoUrls.current[src]||typeof URL.createObjectURL!=='function')return;
  try{photoUrls.current[src]=URL.createObjectURL(file);setLocalPhotos({...photoUrls.current})}catch{}
 }
 useEffect(()=>()=>{for(const url of Object.values(photoUrls.current))URL.revokeObjectURL(url);photoUrls.current={}},[]);
 const resolveMedia=sandboxMode?src=>localMedia.find(x=>x.src===src)?.url||'':rawMedia;
 async function refreshMedia(){if(sandboxMode)setLocalMedia(await sandboxMedia());}
 const [doc,setDoc]=useState(null),[articles,setArticles]=useState([]),[localDrafts,setLocalDrafts]=useState([]),[writable,setWritable]=useState(false),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[choice,setChoice]=useState(''),[view,setView]=useState('ko'),[preview,setPreview]=useState(false),[previewMode,setPreviewMode]=useState('both'),[catalog,setCatalog]=useState([]),[mediaSearch,setMediaSearch]=useState(''),[catalogFor,setCatalogFor]=useState(null);
 const [legacyPosts,setLegacyPosts]=useState([]),[legacyChoice,setLegacyChoice]=useState('');
 const current=useRef(null),lock=useRef(false),scrollRef=useRef(null),scrollPositions=useRef({});
 const [profile,setProfile]=useState({style:DEFAULT_TRANSLATION_STYLE,examples:''}),[previewSecret,setPreviewSecret]=useState(''),[translating,setTranslating]=useState(false);
 const [selectedId,setSelectedId]=useState(null),[settingsFor,setSettingsFor]=useState(null),[focusId,setFocusId]=useState(null);
 function change(fn){if(!current.current)return;const next=fn(current.current);current.current=next;setDoc(next);}
 function adopt(next){if(current.current?.article.id!==next.article.id){scrollPositions.current={};if(scrollRef.current)scrollRef.current.scrollTop=0;}next={...next,article:normalizeDraftStyles(next.article)};setUploadStatus({});current.current=next;setDoc(next);setChoice(next.article.id);setSelectedId(null);setSettingsFor(null);setFocusId(null);}
 function refreshDrafts(){try{setLocalDrafts(Object.keys(localStorage).filter(k=>k.startsWith(prefix)&&k!==prefix+'translation-profile').map(k=>JSON.parse(localStorage.getItem(k)).article).filter(Boolean).map(x=>({id:x.id,title:x.title||"제목 없는 초안"})));}catch{}}
 function persist(next=current.current){if(!next)return true;try{localStorage.setItem(draftKey(next.article.id),JSON.stringify(next));localStorage.setItem(activeKey,next.article.id);refreshDrafts();return true}catch{setMessage('브라우저 초안 공간이 부족합니다. JSON 백업을 내려받아 주세요.');return false;}}
 async function list(){try{const d=await request('/api/articles');setArticles(d.articles);setWritable(d.writable);if(!sandboxMode){const old=await json('/api/posts');setLegacyPosts(old.posts.filter(p=>!p.draft));}}catch(e){setMessage(e.message);}}
 async function openLegacy(){if(!legacyChoice||busy||translating||!persist())return;setBusy(true);try{
  const imported=await json('/api/articles?legacy='+encodeURIComponent(legacyChoice));
  const local=localStorage.getItem(draftKey(imported.article.id));adopt(local?JSON.parse(local):imported);changeView('en');
  setMessage('기존 글을 번역용 초안으로 열었습니다. 한국어 원본과 공개 URL은 그대로 유지됩니다. 명시적으로 발행할 때만 반영합니다.');
 }catch(e){setMessage(e.message)}finally{setBusy(false)}}
 useEffect(()=>{try{const raw=localStorage.getItem(prefix+'translation-profile');if(raw){const p=JSON.parse(raw);setProfile({style:p.style||DEFAULT_TRANSLATION_STYLE,examples:p.examples||''})}}catch{}},[]);
 function saveProfile(p){setProfile(p);try{localStorage.setItem(prefix+'translation-profile',JSON.stringify(p))}catch{setMessage('번역 스타일을 저장하지 못했습니다.')}}
 useEffect(()=>{try{const id=localStorage.getItem(activeKey),stored=id&&localStorage.getItem(draftKey(id));if(stored)adopt(JSON.parse(stored));else adopt(fresh());}catch{adopt(fresh());setMessage('이전 초안을 자동으로 복원하지 못했습니다.');}list();refreshDrafts();refreshMedia().catch(e=>setMessage(e.message))},[]);
 useEffect(()=>{if(doc)persist(doc)},[doc]);
 useEffect(()=>{const handler=()=>persist();window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler)},[]);
 const a=doc?.article;
 function changeView(next){if(scrollRef.current)scrollPositions.current[view]=scrollRef.current.scrollTop;setView(next);setFocusId(null);setSettingsFor(null);}
 useLayoutEffect(()=>{if(scrollRef.current)scrollRef.current.scrollTop=scrollPositions.current[view]||0},[view]);
 function edit(fn){change(d=>({...d,article:fn(d.article)}));}
 function field(key,value){edit(x=>({...x,[key]:value}));}
 function block(id,fn){edit(x=>({...x,blocks:x.blocks.map(b=>b.id===id?fn(b):b)}));}
 function translation(b,fn){edit(x=>({...x,translations:{...x.translations,[b.id]:fn(x.translations[b.id]||blankTranslation(b))}}));}
 function updateTranslation(b,patch){translation(b,t=>({...t,...patch,approvedSource:null}));}
 function approve(b){try{const t=approveBlock(b,a.translations[b.id]);translation(b,()=>t);setMessage('문단 번역을 승인했습니다.');}catch(e){setMessage(e.message)}}
 function approveAll(){edit(x=>{const translations={...x.translations};for(const b of publicationDraft(x).blocks){try{translations[b.id]=approveBlock(b,translations[b.id])}catch{}}return {...x,translations,titleApproval:x.titleEn.trim()&&x.title.trim()?titleKey(x):x.titleApproval}});setMessage('입력된 영어 번역을 일괄 승인했습니다. 미작성 번역은 그대로 유지됩니다.');}
 function add(type,after){const b=newBlock(uid(),type);edit(x=>{const blocks=x.blocks.slice(),at=after?blocks.findIndex(b=>b.id===after)+1:blocks.length;blocks.splice(at,0,b);return {...x,blocks};});setSelectedId(b.id);if(type==='media'){setSettingsFor(b.id);setFocusId(null);requestAnimationFrame(()=>{const pane=scrollRef.current,node=pane?.querySelector('[data-block-id="'+b.id+'"]');if(!node)return;const r=node.getBoundingClientRect(),p=pane.getBoundingClientRect();if(r.top<p.top||r.top>p.bottom-70)pane.scrollTop+=r.top-p.top-16;})}else{setSettingsFor(null);setFocusId(b.id)}}
 function remove(b){if(!confirm('이 블록을 삭제할까요? 기존 공개 영어는 발행 승인 전까지 유지되며 미디어 파일은 삭제하지 않습니다.'))return;edit(x=>({...x,blocks:x.blocks.filter(i=>i.id!==b.id)}))}
 function appendMedia(id,src){
  const clean=normalizeMedia(src),target=current.current?.article.blocks.find(b=>b.id===id&&b.type==='media');
  if(!clean||(sandboxMode&&!localMedia.some(x=>x.src===clean)&&!clean.startsWith('assets/writing/shared/'))){setMessage('지원되는 미디어 URL이 아닙니다.');return false;}
  if(!target){setMessage('미디어 블록을 찾지 못했습니다. 기존 미디어 재사용에서 저장된 파일을 선택해 주세요.');return false;}
  if(target.items.length>=12){setMessage('한 미디어 블록에 최대 12개까지 넣을 수 있습니다.');return false;}
  const item={id:uid(),src:clean,alt:'',poster:''};block(id,b=>({...b,items:[...b.items,item]}));return item;
 }
 async function openCatalog(id){setCatalogFor(id);setMediaSearch('');try{setCatalog((await request('/api/articles/media')).items)}catch(e){setMessage(e.message)}}
 function reportUpload(id,state,message){setUploadStatus(v=>({...v,[id]:{state,message}}));setMessage(message)}
 function setVideoPoster(blockId,itemId,src){
  const clean=normalizeMedia(src),target=current.current?.article.blocks.find(b=>b.id===blockId&&b.type==='media')?.items.find(i=>i.id===itemId);
  if(!target||mediaKind(target.src)!=='video'||mediaKind(clean)!=='image'||(sandboxMode&&!clean.startsWith('assets/writing/shared/'))){reportUpload(blockId,'error','영상 또는 포스터 이미지 주소를 확인해 주세요.');return false;}
  block(blockId,b=>({...b,items:b.items.map(i=>i.id===itemId?{...i,poster:clean}:i)}));return true;
 }
 function chooseVideoPoster(id,itemId,src){
  if(!setVideoPoster(id,itemId,src))return false;
  reportUpload(id,'success','영상 포스터를 지정했습니다.');return true;
 }
 async function saveFirstFrame(id,itemId,source){
  const poster=await capturePoster(source);
  const form=new FormData();form.append('file',poster);
  const result=await request('/api/articles/media',{method:'POST',body:form});
  if(sandboxMode)await refreshMedia();else rememberPhoto(result.src,poster);
  if(!setVideoPoster(id,itemId,result.src))throw Error('첫 프레임을 영상에 연결하지 못했습니다.');
 }
 async function generatePoster(id,itemId,source){
  if(lock.current||!writable)return;
  const item=current.current?.article.blocks.find(b=>b.type==='media'&&b.id===id)?.items.find(i=>i.id===itemId);
  if(!item||mediaKind(item.src)!=='video')return;
  lock.current=true;setBusy(true);reportUpload(id,'pending','영상 첫 프레임을 추출하는 중…');
  try{
   let input=source||resolveMedia(item.src);
   // Read only the immutable, bounded GitHub video through the authenticated same-origin route.
   // The original video URL and previously saved poster never change on failure.
   if(!source&&!sandboxMode)input=videoFallback(item.src)||input;
   await saveFirstFrame(id,itemId,input);reportUpload(id,'success','영상 첫 프레임을 썸네일로 지정했습니다.')
  }
  catch(e){reportUpload(id,'error','첫 프레임 자동 추출에 실패했습니다. 기존 영상·포스터는 유지됩니다. '+(e?.message||'')+' 원본 영상 또는 포스터 이미지를 직접 선택할 수 있습니다.')}
  finally{lock.current=false;setBusy(false)}
 }
 function appendExisting(id,src){
  const item=appendMedia(id,src);
  if(item&&mediaKind(item.src)==='video')generatePoster(id,item.id);
  return item;
 }
 async function upload(id,file,posterFor){
  if(!file)return;
  if(lock.current||!writable){reportUpload(id,'error','다른 작업이 진행 중이거나 파일 저장이 허용되지 않습니다. 잠시 후 다시 선택해 주세요.');return;}
  const target=current.current?.article.blocks.find(b=>b.id===id&&b.type==='media');
  if(!target||(!posterFor&&target.items.length>=12)){reportUpload(id,'error','사진을 넣을 미디어 블록을 확인해 주세요. 블록당 최대 12개입니다.');return;}
  lock.current=true;setBusy(true);reportUpload(id,'pending','사진·영상 준비 중: '+file.name);
  try{
  const f=isImageFile(file)?await prepareArticleImage(file):file;let src;
  if(!f.type.startsWith('image/')&&!f.type.startsWith('video/'))throw Error('지원하는 사진 또는 영상 파일을 선택해 주세요.');
  if(posterFor&&!f.type.startsWith('image/'))throw Error('영상 포스터는 이미지 파일을 선택해 주세요.');
  reportUpload(id,'pending','저장 중: '+file.name);
  if(sandboxMode){
   const form=new FormData();form.append('file',f);const result=await request('/api/articles/media',{method:'POST',body:form});src=result.src;await refreshMedia();setMessage(result.reused?'테스트 미디어 재사용':'브라우저에 테스트 미디어 저장 완료');
  }else if(f.size<=MAX_GIT_MEDIA){
   const form=new FormData();form.append('file',f);const result=await request('/api/articles/media',{method:'POST',body:form});src=result.src;setMessage(result.reused?'동일 파일을 재사용했습니다.':'GitHub에 공유 미디어를 저장했습니다.');
  }else{
   if(!f.type.startsWith('video/')||posterFor)throw Error('이미지는 압축 후 3MiB 이하로 올려 주세요.');
   if(!confirm('3MiB를 초과한 영상은 Vercel Blob에 저장합니다. 기존 스토리지 사용량에 합산됩니다. 계속할까요?')){reportUpload(id,'error','영상 저장을 취소했습니다.');return;}
   if(f.size>500*1024*1024)throw Error('영상은 500MiB 이하여야 합니다.');
   const ext={'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/x-m4v':'m4v'}[f.type];if(!ext)throw Error('지원되지 않는 영상 형식입니다.');
   const result=await uploadBlob('writing-videos/'+uid()+'.'+ext,f,{access:'public',handleUploadUrl:'/api/writing-video',multipart:true,contentType:f.type});src=result.url;setMessage('Vercel Blob에 영상을 저장했습니다.');
  }
  if(!sandboxMode)rememberPhoto(src,f);
  if(posterFor){
   if(!setVideoPoster(id,posterFor,src))throw Error('포스터를 영상에 연결하지 못했습니다.');
   reportUpload(id,'success','영상 포스터 지정 완료: '+file.name);
  }else{
   const item=appendMedia(id,src);if(!item)throw Error('파일은 저장되었지만 이 블록에 연결하지 못했습니다. 기존 미디어 재사용에서 다시 선택해 주세요.');
   if(mediaKind(item.src)==='video'){
    reportUpload(id,'pending','영상 저장 완료 · 첫 프레임을 추출하는 중…');
    try{await saveFirstFrame(id,item.id,f);reportUpload(id,'success','영상 연결 완료 · 첫 프레임 썸네일 지정')}
    catch(e){reportUpload(id,'error','영상은 저장되었습니다. 첫 프레임을 추출하지 못했으니 포스터 이미지를 직접 선택하거나 다시 시도해 주세요.')}
   }else reportUpload(id,'success','미디어 연결 완료: '+file.name);
  }
 }catch(e){reportUpload(id,'error',e?.message||'미디어를 추가하지 못했습니다.')}finally{lock.current=false;setBusy(false)}}
 async function open(id){if(!id||busy||!persist())return;setBusy(true);try{
  const local=localStorage.getItem(draftKey(id));if(local){adopt(JSON.parse(local));setMessage('이 브라우저의 초안을 열었습니다.');}
  else{adopt(await request('/api/articles?id='+encodeURIComponent(id)));setMessage('게시된 글을 열었습니다.');}
 }catch(e){setMessage(e.message)}finally{setBusy(false)}}
 async function latest(){if(busy||!confirm('현재 초안을 JSON으로 백업하고 최신 게시본을 불러올까요?'))return;backup();setBusy(true);try{adopt(await request('/api/articles?id='+encodeURIComponent(a.id)));setMessage('최신 게시본을 불러왔습니다.');}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 function start(){if(busy||!persist())return;adopt(fresh());setMessage('새 글의 한국어 원본을 작성하세요.');}
 function backup(){const url=URL.createObjectURL(new Blob([JSON.stringify(current.current,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='writing-'+a.slug+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 async function publish(mode){if(busy||translating||lock.current||!writable||!persist())return;
  const candidate=publicationDraft(current.current.article),remaining=new Set(candidate.blocks.map(b=>b.id));
  const removed=(candidate.publishedEnglish?.blocks||[]).filter(b=>!remaining.has(b.id));
  if(mode==='both'&&!canPublishBoth(candidate)&&!confirm('미승인 또는 미작성 영어가 있습니다. 현재 입력된 영어 그대로 발행할까요?'))return;
  if(mode==='both'&&removed.length&&!confirm('기존 영어 게시본의 '+removed.length+'개 대응 블록이 삭제됩니다. 한국어 원문 구조 변경을 영어 게시본에도 반영할까요?'))return;
  if(!confirm(sandboxMode?'브라우저에 테스트 게시본을 저장할까요?':mode==='both'?'현재 한영 콘텐츠를 기존 고정 URL에 발행할까요?':'한국어만 발행하고 기존 영어 게시본은 그대로 유지할까요?'))return;
  lock.current=true;setBusy(true);const submitted={...current.current,article:candidate};
  try{const result=await request('/api/articles',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...submitted,mode})});
   const next=mode==='ko'?{...result,article:{...result.article,titleEn:submitted.article.titleEn,titleApproval:submitted.article.titleApproval,translations:submitted.article.translations}}:result;
   adopt(next);persist(next);setMessage(sandboxMode?'테스트 발행 완료. 운영 사이트에는 반영되지 않습니다.':'발행 저장 완료. GitHub Pages 배포 후 반영됩니다.');list();
  }catch(e){setMessage(e.message+' (브라우저 초안 유지)')}finally{lock.current=false;setBusy(false)}}
 async function translate(scope,selectedId,simulate=false){
  if(!current.current||busy||translating||lock.current)return;
  const original=current.current.article,targets=targetsForArticle(original,scope,selectedId);
  if(!targets.length){setMessage('번역할 새 문단 또는 변경된 원문이 없습니다.');return}
  try{
   const payload=translationInput(original,targets,profile);validateTranslationInput(payload);
   if(!simulate){
    if(sandboxMode&&!previewSecret){setMessage('번역 설정에서 Preview 비밀값을 입력해 주세요.');return}
    if(!confirm('선택된 '+targets.length+'개 텍스트와 전체 글의 맥락·번역 예시를 OpenAI에 전송합니다. API 사용료가 발생합니다. 기존 영어는 변경하지 않습니다. 계속할까요?'))return;
   }
   setTranslating(true);
   let result;
   if(simulate)result={translations:targets.map(t=>({id:t.id,text:t.id==='title'?'Sample translated title':t.id.startsWith('alt:')?'Sample alternative text':'[TEST] Example draft — not an actual translation.'})),model:'simulation'};
   else result=await json('/api/articles/translate',{method:'POST',headers:{'Content-Type':'application/json',...(sandboxMode?{'x-writing-preview-secret':previewSecret}:{})},body:JSON.stringify(payload)});
   const validated=checkTranslationOutput(result,targets),rows=Object.fromEntries(validated.map(r=>[r.id,{...targets.find(t=>t.id===r.id),text:r.text,simulation:simulate}]));
   change(d=>d.article.id===original.id?{...d,suggestions:{...d.suggestions,...rows}}:d);
   changeView('both');setMessage(simulate?'예시 초안 생성 (API 호출 없음). 실제 번역이 아닙니다.':result.model+' 번역 초안 '+validated.length+'개 생성 · 기존 영어는 그대로입니다.'+(result.usage?' · 토큰 '+(result.usage.input+result.usage.output):''));
  }catch(e){setMessage(e.message+' (기존 번역 유지)')}finally{setTranslating(false)}
 }
 function acceptSuggestion(id){
  try{const d=current.current,s=d.suggestions?.[id];if(!s)return;const article=applySuggestion(d.article,s);const rest={...d.suggestions};delete rest[id];change(prev=>({...prev,article,suggestions:rest}));setMessage('초안을 영어 편집란에 적용했습니다. 검토 후 승인하세요.');}catch(e){setMessage(e.message)}
 }
 function rejectSuggestion(id){change(d=>{const suggestions={...d.suggestions};delete suggestions[id];return {...d,suggestions}})}
 function acceptMissing(){
  const d=current.current;if(!d?.suggestions)return;
  let article=d.article;const suggestions={...d.suggestions};let n=0;
  for(const s of Object.values(suggestions)){if(s.current.trim())continue;try{article=applySuggestion(article,s);delete suggestions[s.id];n++}catch{}}
  change(prev=>({...prev,article,suggestions}));setMessage(n+'개 빈 영어 칸에 초안을 적용했습니다. 기존 번역은 변경하지 않았습니다. 검토 후 승인하세요.');
 }
 function remember(b){const t=a.translations[b.id];if(!approvedBlockForExample(b,t))return;const example='KOR: '+b.ko+'\nENG: '+t.text;saveProfile({...profile,examples:(profile.examples+'\n\n'+example).trim().slice(-12000)});setMessage('승인된 문단을 다음 번역의 문체 참고 예시에 추가했습니다.')}
 function renderSuggestion(id){const s=doc.suggestions?.[id];if(!s)return null;return <div className="translation-suggestion"><small>{s.simulation?'테스트 예시 · 번역 아님':'GPT 번역 초안'}</small><p>{s.text}</p><div className="article-controls"><button type="button" onClick={()=>acceptSuggestion(id)}>초안 적용</button><button type="button" onClick={()=>rejectSuggestion(id)}>버리기</button></div></div>}
 if(!a)return <p>편집기를 불러오는 중…</p>;
 const validDraft=publicationDraft(a);
 const active=a.blocks.find(b=>b.id===selectedId)||a.blocks[0],activeIndex=a.blocks.indexOf(active);
 const activeStatus=active?approvalStatus(active,a.translations[active.id]):null;
 const selectBlock=id=>{setSelectedId(id);setSettingsFor(prev=>prev&&prev!==id?null:prev);if(focusId!==id)setFocusId(null)};
 function itemField(b,i,patch){block(b.id,x=>({...x,items:x.items.map(y=>y.id===i.id?{...y,...patch}:y)}))}
 function shortcut(e,b){if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&view!=='en'){e.preventDefault();add('text',b.id)}}
 const typography=resolvedTypography(a.typography);
 return <TypographyContext.Provider value={typography}><section className="article-cms" style={typeVars(typography)}>
  <div className="article-controls article-top"><select aria-label="신규 CMS 게시글" value={choice} onChange={e=>setChoice(e.target.value)} disabled={busy}><option value="">게시된 글 선택</option>{articles.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}{localDrafts.filter(x=>!articles.some(y=>y.id===x.id)).map(x=><option key={x.id} value={x.id}>초안: {x.title}</option>)}</select><button onClick={()=>open(choice)} disabled={busy||translating||!choice}>불러오기</button><button onClick={start} disabled={busy||translating}>새 글</button><button onClick={()=>{if(persist())setMessage('이 브라우저에 초안을 보관했습니다.')}}>초안 저장</button><button onClick={backup}>JSON 백업</button>{(doc.sha||articles.some(x=>x.id===a.id))&&<button disabled={busy||translating} onClick={latest}>최신 게시본</button>}</div>
  {!sandboxMode&&<div className="article-controls"><select aria-label="이전 게시글 선택" value={legacyChoice} onChange={e=>setLegacyChoice(e.target.value)} disabled={busy}><option value="">기존 게시글을 한영 CMS로 가져오기</option>{legacyPosts.map(p=><option key={p.slug} value={p.slug}>{p.title}</option>)}</select><button type="button" onClick={openLegacy} disabled={!legacyChoice||busy||translating}>번역용 초안 열기</button></div>}
  {a.legacy&&<p className="notice">기존 글 보존 모드: 한국어 원본 HTML, 날짜, URL을 유지합니다. 영어만 편집해 주세요. 복합 서식은 영어 편집 화면에서 단순화될 수 있습니다.</p>}
  {!writable&&<p className="notice">읽기 전용 환경입니다. 공개 저장소 발행 및 업로드는 차단됩니다.</p>}

  <details className="article-meta"><summary>게시글 정보 · {a.date}</summary><div className="article-controls"><label>날짜 <input type="date" value={a.date} onChange={e=>field('date',e.target.value)} disabled={busy}/></label><small>{sandboxMode?'테스트 주소 예시 (실제로 발행하지 않음)':'고정 주소'}: /writing/{a.slug}/index.html</small></div></details>
  <div className="article-sticky">
   <div className="article-controls article-view">{[['ko','한국어 작성'],['both','한영 검토'],['en','English']].map(([v,l])=><button key={v} aria-pressed={view===v} onClick={()=>changeView(v)}>{l}</button>)}<button aria-pressed={preview} onClick={()=>setPreview(!preview)}>미리보기</button></div>
   <div className="article-controls article-typography-tools"><TypeControls value={typography} onChange={v=>field('typography',v)}/><button type="button" onClick={()=>field('typography',{...BASE_TYPOGRAPHY})}>기존 기본값</button></div>
   <div className="article-controls"><button type="button" disabled={busy||translating} onClick={()=>translate('pending')}>{translating?'번역 중…':'GPT 번역 · 신규/변경'}</button>{Object.keys(doc.suggestions||{}).length>0&&<button type="button" onClick={acceptMissing}>빈 번역칸에 초안 적용</button>}<details className="translation-profile"><summary>번역 설정</summary><div className="translation-profile-body"><label>나의 번역 지침<textarea value={profile.style} maxLength={4000} onChange={e=>saveProfile({...profile,style:e.target.value})}/></label><label>문체 참고 (한국어–영어 예시)<textarea value={profile.examples} maxLength={12000} placeholder="KOR: … / ENG: …" onChange={e=>saveProfile({...profile,examples:e.target.value})}/></label>{sandboxMode&&<><label>Preview 번역 비밀값<input type="password" value={previewSecret} autoComplete="off" onChange={e=>setPreviewSecret(e.target.value)} placeholder="Vercel에 등록한 테스트 비밀값"/></label><small>비밀값은 이 화면에만 보관하며 API 키는 입력하지 않습니다.</small><button type="button" disabled={busy||translating} onClick={()=>translate('pending',null,true)}>API 없이 예시 초안 테스트</button></>}</div></details></div>
   {view!=='ko'&&<div className="article-controls article-context" aria-label="선택한 블록 도구">
    {active&&<small>{active.type==='text'?'문단':'미디어'} {activeIndex+1}</small>}
    {view!=='en'&&<><button disabled={busy} onClick={()=>add('text',active?.id)}>+ 문단</button><button disabled={busy} onClick={()=>add('media',active?.id)}>+ 미디어</button>{active&&<><button aria-label="선택한 블록 위로 이동" disabled={busy||!activeIndex} onClick={()=>edit(x=>({...x,blocks:moveBlock(x.blocks,active.id,-1)}))}>↑</button><button aria-label="선택한 블록 아래로 이동" disabled={busy||activeIndex===a.blocks.length-1} onClick={()=>edit(x=>({...x,blocks:moveBlock(x.blocks,active.id,1)}))}>↓</button><button aria-pressed={settingsFor===active.id} onClick={()=>setSettingsFor(settingsFor===active.id?null:active.id)}>{active.type==='media'?'미디어 · 출처 설정':'문단 서식'}</button><button disabled={busy} onClick={()=>remove(active)}>삭제</button></>}</>}
    {view==='en'&&active?.type==='media'&&<button aria-pressed={settingsFor===active.id} onClick={()=>setSettingsFor(settingsFor===active.id?null:active.id)}>대체 텍스트</button>}
    {view!=='ko'&&active&&<><span className={'article-status '+activeStatus}>{statuses[activeStatus]}</span><button disabled={busy||activeStatus==='approved'} onClick={()=>approve(active)}>영어 승인</button></>}
    {active&&<button type="button" disabled={busy||translating} onClick={()=>translate('selected',active.id)}>선택 문단 GPT 번역</button>}{active&&approvedBlockForExample(active,a.translations[active.id])&&<button type="button" onClick={()=>remember(active)}>문체 예시로 저장</button>}
   </div>}
   <div className="article-status-bar" role="status" aria-live="polite">{message||'편집할 문단을 선택하거나 본문에서 사진·영상을 추가하세요.'}</div>
  </div>
  <div className="article-editor-scroll" ref={scrollRef} tabIndex={0} role="region" aria-label="글 본문 편집 영역">
  <fieldset disabled={busy||translating} className={'article-fields article-document '+(view==='both'?'parallel':'focused')}>
   <div className={'article-pair article-title-row '+(view==='both'?'':'single')}>
    {view!=='en'&&<div><span className="article-language">KOR · Master</span><FlowText label="한국어 제목" placeholder="제목" kind="title" value={a.title} onChange={v=>field('title',v.slice(0,200))}/></div>}
    {view!=='ko'&&<div><span className="article-language">ENG</span>{renderSuggestion('title')}<FlowText label="English title" placeholder="Title" kind="title" value={a.titleEn} onChange={v=>edit(x=>({...x,titleEn:v.slice(0,200),titleApproval:null}))}/><button className="article-title-approval" type="button" disabled={!a.titleEn.trim()||!a.title.trim()||a.titleApproval===titleKey(a)} onClick={()=>field('titleApproval',titleKey(a))}>{a.titleApproval===titleKey(a)?'제목 승인 완료':'제목 승인'}</button></div>}
   </div>
   {view==='ko'?<ArticleDocumentEditor key={a.id} blocks={a.blocks} onBlocks={blocks=>edit(x=>({...x,blocks}))} busy={busy||translating} writable={writable} resolveMedia={resolveMedia} localPhotos={localPhotos} uploadStatus={uploadStatus} sandboxMode={sandboxMode} upload={upload} append={appendExisting} generatePoster={generatePoster} choosePoster={chooseVideoPoster} catalog={async()=> (await request('/api/articles/media')).items} report={setMessage}/>:a.blocks.map((b,index)=>{
    const t=a.translations[b.id]||blankTranslation(b),status=approvalStatus(b,t),selected=active?.id===b.id;
    const old=a.publishedEnglish?.translations?.[b.id],oldSource=a.publishedEnglish?.blocks?.find(x=>x.id===b.id);
    const settings=settingsFor===b.id||(b.type==='media'&&(!b.items.length&&view!=='en'||b.items.some(i=>doc.suggestions?.['alt:'+b.id+':'+i.id])));
    const select=()=>selectBlock(b.id);
    return <section className={'article-block article-flow-block '+(selected?'selected ':'')+(b.type==='media'?'is-media':'is-text')} key={b.id} data-block-id={b.id} onFocusCapture={select} onClick={select} style={{marginBottom:b.spaceAfter+'em',fontSize:b.type==='text'?textType(b,typography).fontSize:typography.fontSize}}>
     {b.type==='media'&&uploadStatus[b.id]&&<p className={'article-upload-status '+uploadStatus[b.id].state} role="status">{uploadStatus[b.id].message}</p>}
     {b.type==='text'?<div className={'article-pair '+(view==='both'?'':'single')}>
      {view!=='en'&&<FlowText label={'한국어 원본 문단 '+(index+1)} placeholder="문단을 작성하세요…" value={b.ko} kind={b.style} blockType={b} onChange={v=>block(b.id,x=>({...x,ko:v}))} onKeyDown={e=>shortcut(e,b)} focus={focusId===b.id}/>}
      {view!=='ko'&&<div className="article-en-cell"><FlowText label={'English paragraph '+(index+1)} placeholder="English translation…" value={t.text||''} kind={b.style} blockType={b} onChange={v=>updateTranslation(b,{text:v})}/>{renderSuggestion('text:'+b.id)}<button type="button" className={'article-inline-approval '+status} aria-label={'문단 '+(index+1)+' '+statuses[status]} title={statuses[status]} onClick={()=>approve(b)} disabled={status==='approved'}>{status==='approved'?'✓':'○'}</button></div>}
     </div>:<>
      <div className={'article-pair article-media-pair '+(view==='both'?'':'single')}>
       {(view==='both'?['ko','en']:[view]).map(lang=><div key={lang} data-media-language={lang}>
        <div className="article-media-grid" style={{gridTemplateColumns:'repeat('+b.columns+',minmax(0,1fr))',gap:b.gap,width:b.width+'%',margin:b.align==='center'?'0 auto':b.align==='right'?'0 0 0 auto':'0 auto 0 0'}}>
         {b.items.map(i=><div key={i.id}><MediaThumb item={lang==='en'?{...i,alt:t.alts?.[i.id]||i.alt}:i} resolveMedia={resolveMedia} localPhoto={localPhotos[i.src]} localPoster={localPhotos[i.poster]} sandboxMode={sandboxMode}/><SourceNote item={i}/></div>)}
        </div>
        {b.items.length>0&&<div className="article-flow-caption">
         {lang==='ko'?<FlowText label={'한국어 캡션 '+(index+1)} placeholder="캡션 (선택)" value={b.koCaption} onChange={v=>block(b.id,x=>({...x,koCaption:v}))}/>:<div className="article-en-cell"><FlowText label={'English caption '+(index+1)} placeholder="Caption (optional)" value={t.caption||''} onChange={v=>updateTranslation(b,{caption:v})}/>{renderSuggestion('caption:'+b.id)}<button type="button" className={'article-inline-approval '+status} title={statuses[status]} aria-label={'미디어 '+(index+1)+' '+statuses[status]} disabled={status==='approved'} onClick={()=>approve(b)}>{status==='approved'?'✓':'○'}</button></div>}
        </div>}
       </div>)}
      </div>
     </>}
     {settings&&<div className="article-inspector" aria-label={b.type==='media'?'미디어 상세 설정':'문단 상세 설정'}>
      <div className="article-controls"><strong>{b.type==='text'?'문단 서식':'미디어 · 출처 설정'}</strong><button type="button" onClick={()=>setSettingsFor(null)}>닫기</button></div>
      {b.type==='text'&&view!=='en'&&<div className="article-controls"><label>서식 <select value={b.style} onChange={e=>block(b.id,x=>({...x,style:e.target.value}))}>{Object.entries(inputStyle).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label><TypeControls block value={b} onChange={v=>block(b.id,x=>({...x,fontSize:v.fontSize,fontWeight:v.fontWeight}))}/><small>**굵게**, *기울임*, [링크](URL), 인라인 코드</small></div>}
      {b.type==='media'&&<>
       {b.items.map((i,j)=><div className="article-item-settings" key={i.id}>
        <div className="article-controls"><strong>미디어 {j+1}</strong>{view!=='en'&&<><button type="button" disabled={!j} onClick={()=>block(b.id,x=>({...x,items:moveBlock(x.items,i.id,-1)}))}>↑</button><button type="button" disabled={j===b.items.length-1} onClick={()=>block(b.id,x=>({...x,items:moveBlock(x.items,i.id,1)}))}>↓</button><button type="button" onClick={()=>{const src=normalizeMedia(prompt('교체할 미디어 URL',i.src));if(src&&(!sandboxMode||localMedia.some(x=>x.src===src)))itemField(b,i,{src});}}>URL 교체</button><button type="button" onClick={()=>block(b.id,x=>({...x,items:x.items.filter(y=>y.id!==i.id)}))}>참조 제거</button></>}</div>
        {view!=='en'&&mediaKind(i.src)==='video'&&<VideoPosterSettings item={i} disabled={!writable||busy} generate={source=>generatePoster(b.id,i.id,source)} upload={f=>upload(b.id,f,i.id)} choose={src=>chooseVideoPoster(b.id,i.id,src)} catalog={async()=> (await request('/api/articles/media')).items} resolveMedia={resolveMedia} sandboxMode={sandboxMode}/>}
        {view!=='en'&&<div className="article-pair"><label>주석 또는 출처<input value={i.sourceName||''} placeholder="예: Google Research" onChange={e=>itemField(b,i,{sourceName:e.target.value})}/></label><label>출처 링크 (선택)<input type="url" value={i.sourceUrl||''} placeholder="https://…" onChange={e=>itemField(b,i,{sourceUrl:e.target.value})}/>{i.sourceUrl&&!safeSourceLink(i.sourceUrl)&&<small>http:// 또는 https:// 주소를 입력하세요.</small>}</label></div>}
        <div className={'article-pair '+(view==='both'?'':'single')}>{view!=='en'&&<label>한국어 대체 텍스트<input value={i.alt} onChange={e=>itemField(b,i,{alt:e.target.value})}/></label>}{view!=='ko'&&<label>English alt<input value={t.alts?.[i.id]||''} onChange={e=>updateTranslation(b,{alts:{...t.alts,[i.id]:e.target.value}})}/>{renderSuggestion('alt:'+b.id+':'+i.id)}</label>}</div>
       </div>)}
       {view!=='en'&&<><div className="article-controls"><label>사진·영상 추가<input type="file" accept="image/*,video/*" disabled={!writable} onChange={e=>{const file=e.target.files?.[0];e.target.value='';upload(b.id,file)}}/></label><button type="button" onClick={()=>openCatalog(b.id)}>기존 미디어 재사용</button>{!sandboxMode&&<button type="button" onClick={()=>{const src=prompt('미디어 또는 YouTube/Vimeo 주소');if(src)appendExisting(b.id,src)}}>URL 추가</button>}</div>
        {catalogFor===b.id&&<div className="article-catalog"><div className="article-controls"><input aria-label="미디어 검색" value={mediaSearch} onChange={e=>setMediaSearch(e.target.value)} placeholder="파일 검색"/><button onClick={()=>setCatalogFor(null)}>닫기</button></div>{selectArticleMedia(catalog,mediaSearch).map(i=><button type="button" key={i.src} onClick={()=>{appendExisting(b.id,i.src);setCatalogFor(null)}}>{i.name}</button>)}</div>}
        <div className="article-controls"><label>너비 % <input type="number" min={10} max={100} value={b.width} onChange={e=>block(b.id,x=>({...x,width:Number(e.target.value)}))}/></label><label>열 <select value={b.columns} onChange={e=>block(b.id,x=>({...x,columns:Number(e.target.value)}))}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label><label>간격 px <input type="number" min={0} max={48} value={b.gap} onChange={e=>block(b.id,x=>({...x,gap:Number(e.target.value)}))}/></label><label>사진 클릭 링크<input value={b.href} onChange={e=>block(b.id,x=>({...x,href:e.target.value}))}/></label></div></>}
      </>}
      {view!=='en'&&<div className="article-controls"><label>정렬 <select value={b.align} onChange={e=>block(b.id,x=>({...x,align:e.target.value}))}><option value="left">왼쪽</option><option value="center">가운데</option><option value="right">오른쪽</option></select></label><label>아래 여백 em <input type="number" step=".1" min={0} max={5} value={b.spaceAfter} onChange={e=>block(b.id,x=>({...x,spaceAfter:Number(e.target.value)}))}/></label></div>}
     </div>}
     {view!=='ko'&&selected&&old&&status!=='approved'&&<details className="article-compare"><summary>마지막 승인 번역 비교</summary><div className="article-pair"><div><small>이전 한국어</small><pre>{b.type==='text'?oldSource?.ko:oldSource?.koCaption}</pre></div><div><small>이전 영어</small><pre>{b.type==='text'?old.text:old.caption}</pre></div></div></details>}
     {view==='both'&&<div className="article-inline-insert"><button type="button" onClick={e=>{e.stopPropagation();add('media',b.id)}} aria-label={'블록 '+(index+1)+' 뒤에 미디어 추가'}>＋ 사진·영상</button></div>}
    </section>
   })}
   {view==='both'&&<div className="article-controls article-document-end"><button onClick={()=>add('text')}>+ 문단</button><button onClick={()=>add('media')}>+ 미디어</button></div>}
  </fieldset>
  </div>
  {preview&&<Preview article={a} mode={previewMode} setMode={setPreviewMode} resolveMedia={resolveMedia} sandboxMode={sandboxMode}/>}
  <div className="article-controls article-publish"><span>{validDraft.blocks.filter(b=>approvalStatus(b,a.translations[b.id])==='approved').length}/{validDraft.blocks.length} 블록 승인</span><button className="primary" disabled={busy||translating||!writable} onClick={()=>publish('both')}>{sandboxMode?'한영 테스트 발행':'한영 발행'}</button><button disabled={busy||translating||!writable} onClick={()=>publish('ko')}>{sandboxMode?'한국어만 테스트 발행':'한국어만 발행'}</button><button disabled={busy||translating} onClick={approveAll}>전체 영어 승인</button></div>
  {doc.sha&&!sandboxMode&&<a href={'https://goya-jin.github.io/portfolio/writing/'+a.slug+'/index.html'} target="_blank" rel="noreferrer">공개 글 보기 ↗</a>}
 </section></TypographyContext.Provider>
}

