'use client';
import React,{useEffect,useRef,useState} from 'react';
import 'grapesjs/dist/css/grapes.min.css';
import {compressImage} from './media-utils.mjs';
import {upload as uploadBlob} from '@vercel/blob/client';
import {BUBBLE_STYLE} from '../../lib/bubble.mjs';
import {imageReferences} from '../../lib/image-layout.mjs';
import {MOBILE_GALLERY_CSS,MOBILE_PHOTO_FILTER_CSS} from '../../lib/mobile-gallery.mjs';
import {selectedPhotoGallery,mobileGalleryPhoto,setMobileGalleryPhoto,removeMobileGalleryPhoto,galleryPhotoChoices,setMobilePhotoVisible,pagePhotoChoices} from './canvas-tools.mjs';
import {installCanvasTypes,setCanvasColumns,captureCanvasCaret,nearestColumns,flushCanvasText,activeTextDraft,restoreActiveText,mainComponent,isInMain,selectedBlock,insertCanvasBlock,columnHTML,photoHTML,pairNextPhoto,splitPhotoRow,exportCanvas,escapeHTML} from './canvas-tools.mjs';
import {installTextColumns,makeTextColumns,mergeTextColumns,textColumns,textCell,setTextRatio,TEXT_COLUMNS_CSS} from './text-columns.mjs';
import {photoSpacingTarget,spacingValue,setPhotoSpacing} from './photo-spacing.mjs';
function PhotoSpacingField({target,property,label,disabled}){
 const current=spacingValue(target,property),[value,setValue]=useState(String(current));
 useEffect(()=>setValue(String(current)),[target,current]);
 return <label style={{display:'inline-flex',alignItems:'center',gap:6,margin:0}}>{label}<input type="number" min="0" max="240" step="1" aria-label={label} disabled={disabled} value={value} style={{width:72,margin:0,padding:'4px 6px'}} onChange={e=>{setValue(e.target.value);setPhotoSpacing(target,property,e.target.value)}} onBlur={()=>{if(value==='')setValue(String(spacingValue(target,property)))}}/>px</label>;
}
const BASE='https://goya-jin.github.io/portfolio/',RAW='https://raw.githubusercontent.com/goya-jin/portfolio/main/';
const previewPhotoSrc=src=>src?.startsWith('assets/')?RAW+src:src?.startsWith(BASE+'assets/')?RAW+src.slice(BASE.length):src;
async function waitForMediaEvent(media,eventName,timeoutMs=12000){
 return new Promise((resolve,reject)=>{const done=event=>{clearTimeout(timer);media.removeEventListener(eventName,done);media.removeEventListener('error',fail);resolve(event)},fail=()=>{clearTimeout(timer);media.removeEventListener(eventName,done);reject(Error('영상 프레임을 읽지 못했습니다.'))},timer=setTimeout(()=>{media.removeEventListener(eventName,done);media.removeEventListener('error',fail);reject(Error('영상 프레임을 읽지 못했습니다.'))},timeoutMs);media.addEventListener(eventName,done,{once:true});media.addEventListener('error',fail,{once:true})});
}
async function seekMedia(video,time){
 if(Math.abs(video.currentTime-time)<0.04)return;
 const seeking=waitForMediaEvent(video,'seeked');video.currentTime=time;await seeking;
}
function frameScore(video){
 const canvas=document.createElement('canvas');canvas.width=40;canvas.height=23;const context=canvas.getContext('2d',{willReadFrequently:true});context.drawImage(video,0,0,canvas.width,canvas.height);
 const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;let sum=0,visible=0,count=pixels.length/4;
 for(let i=0;i<pixels.length;i+=4){const luminance=pixels[i]*0.2126+pixels[i+1]*0.7152+pixels[i+2]*0.0722;sum+=luminance;if(luminance>24)visible++}
 return {mean:sum/count,visible:visible/count};
}
async function makeVideoPoster(video,name){
 const duration=Number.isFinite(video.duration)?video.duration:0,horizon=duration>0?Math.max(0,Math.min(10,duration-0.05)):8,step=0.25;
 let best={time:0,score:-1},chosen=0;
 for(let time=0;time<=horizon+0.001;time+=step){
  const sample=Math.min(time,horizon);
  try{if(sample>0)await seekMedia(video,sample);const score=frameScore(video),combined=score.mean+score.visible*50;if(combined>best.score)best={time:sample,score:combined};if(score.mean>9&&score.visible>0.06){chosen=sample;break}chosen=best.time}catch{continue}
 }
 await seekMedia(video,chosen);
 const scale=Math.min(1,640/video.videoWidth),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(Error('썸네일 이미지를 만들지 못했습니다.')),'image/jpeg',0.82));
 return new File([blob],name,{type:'image/jpeg'});
}
async function firstFrame(file){
 const objectURL=URL.createObjectURL(file),video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='auto';
 try{const loaded=waitForMediaEvent(video,'loadeddata');video.src=objectURL;await loaded;if(!video.videoWidth||!video.videoHeight)throw Error('영상 프레임 크기를 확인하지 못했습니다.');return await makeVideoPoster(video,file.name.replace(/\.[^.]+$/,'')+'-poster.jpg')}
 finally{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(objectURL)}
}
async function posterFromURL(source,name){
 const video=document.createElement('video');video.crossOrigin='anonymous';video.muted=true;video.playsInline=true;video.preload='auto';
 try{const loaded=waitForMediaEvent(video,'loadeddata');video.src=source;await loaded;if(!video.videoWidth||!video.videoHeight)throw Error('영상 프레임 크기를 확인하지 못했습니다.');return await makeVideoPoster(video,name)}
 finally{video.pause();video.removeAttribute('src');video.load()}
}
export default function ProjectCanvas({document:source,path,sha,disabled=false,onChange,onReady,onMessage,onBusyChange,onDirty,typography,chromeTitle,chromeDate,demo=false,initialItems=[]}){
 const lastText=useRef(null),uploadLock=useRef(false),caret=useRef(null),host=useRef(null),editor=useRef(null),shelf=useRef(null),file=useRef(null),videoFile=useRef(null),mobilePhotoFile=useRef(null),catalog=useRef([]),callbacks=useRef({onChange,onReady,onMessage,onBusyChange,onDirty});callbacks.current={onChange,onReady,onMessage,onBusyChange,onDirty};
 const [editingText,setEditingText]=useState(false);
 const [ready,setReady]=useState(false),[items,setItems]=useState([]),[chosen,setChosen]=useState([]),[uploading,setUploading]=useState(false),[selection,setSelection]=useState(null),[device,setDevice]=useState('desktop'),[search,setSearch]=useState(''),[all,setAll]=useState(false),[mobileOpen,setMobileOpen]=useState(false),[error,setError]=useState('');catalog.current=items;
 const [,refreshSelection]=useState(0);
 const notify=message=>callbacks.current.onMessage?.(message);
 useEffect(()=>{let alive=true;if(demo){setItems(initialItems);return()=>{alive=false}}fetch('/api/writing-media',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);if(alive)setItems(d.items||[])}).catch(e=>alive&&setError(e.message));return()=>{alive=false}},[]);
 useEffect(()=>{
  let alive=true,instance,timer,dirty=false,initializing=true;
  (async()=>{
   const {default:grapesjs}=await import('grapesjs');if(!alive)return;
   instance=grapesjs.init({container:host.current,height:'72vh',width:'auto',storageManager:false,noticeOnUnload:false,fromElement:false,allowScripts:false,avoidInlineStyle:false,panels:{defaults:[]},assetManager:{custom:true},styleManager:{sectors:[]},richTextEditor:{actions:[]},canvas:{styles:[...new Set(['https://use.typekit.net/ubo8ofm.css',...(source.styles||[]).map(url=>/\/(?:styles|writing)\.css(?:\?|$)/.test(url)?url.split('?')[0]+'?v=neue-web-20261124':url)])],scripts:(String(path||'').toLowerCase().endsWith('space-event.html')&&(source.body||'').includes('instagram-media'))?['https://www.instagram.com/embed.js']:[]},deviceManager:{devices:[{id:'desktop',name:'Desktop',width:''},{id:'mobile',name:'Mobile',width:'390px',widthMedia:'760px'}]},plugins:[e=>{installCanvasTypes(e);installTextColumns(e)}]});
   editor.current=instance;
   instance.setStyle(source.customCSS||'');instance.setComponents(source.body);
   instance.getWrapper().find('iframe').forEach(frame=>{try{const url=new URL(frame.getAttributes().src||'');if(['youtube.com','www.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(url.hostname)&&url.pathname.startsWith('/embed/'))frame.addAttributes({referrerpolicy:'strict-origin-when-cross-origin'})}catch{}});
   const changed=()=>{if(initializing||!alive)return;dirty=true;callbacks.current.onDirty?.();clearTimeout(timer);timer=setTimeout(()=>{
    const canvas=exportCanvas(instance);callbacks.current.onChange?.(canvas);
    try{localStorage.setItem('goya-project-canvas:'+path,JSON.stringify({sha,canvas,project:instance.getProjectData(),active:activeTextDraft(instance)}))}catch{notify('초안 보관 공간이 부족합니다. 저장·사이트 반영을 눌러 주세요.')}
   },180)};
   instance.on('update',changed);
   const storeDraft=()=>{if(dirty)try{localStorage.setItem('goya-project-canvas:'+path,JSON.stringify({sha,canvas:exportCanvas(instance),project:instance.getProjectData(),active:activeTextDraft(instance)}))}catch{}};window.addEventListener('beforeunload',storeDraft);instance.on('destroy',()=>window.removeEventListener('beforeunload',storeDraft));
   instance.on('component:selected',c=>{lastText.current=null;if(isInMain(c))setSelection(c);else setSelection(null)});
   instance.on('component:deselected',()=>setSelection(null));
   instance.on('component:styleUpdate',()=>refreshSelection(n=>n+1));
   instance.on('asset:custom',()=>shelf.current?.scrollIntoView({behavior:'smooth',block:'center'}));
   instance.on('rte:disable',()=>{setEditingText(false);instance.Canvas.getDocument()?.body.classList.remove('goya-text-editing')});
   instance.on('rte:enable',view=>{
    lastText.current=view.model;setSelection(view.model);setEditingText(true);instance.Canvas.getDocument()?.body.classList.add('goya-text-editing');
    // A reference becomes a real image immediately when Enter is pressed.
    const el=view.el;const key=e=>{if(e.key!=='Enter'||e.isComposing)return;const refs=imageReferences(el.textContent);if(!refs)return;const photos=refs.map(ref=>catalog.current.find(i=>i.ref===ref));if(photos.some(i=>!i)){e.preventDefault();notify('첨부함에 표시된 이미지 번호를 사용해 주세요.');return}e.preventDefault();flushCanvasText(instance).then(()=>{const added=view.model.replaceWith(photoHTML(photos));instance.select(Array.isArray(added)?added[0]:added)})};
    el.addEventListener('keydown',key);instance.once('rte:disable',()=>el.removeEventListener('keydown',key));
   });
   const prepareFrame=()=>{
    const doc=instance.Canvas.getDocument();if(!doc)return;doc.defaultView?.frameElement?.removeAttribute('title');
    let style=doc.getElementById('portfolio-document-styles');if(!style){style=doc.createElement('style');style.id='portfolio-document-styles';doc.head.append(style)}
    style.textContent=(source.css||'')+'\n'+MOBILE_GALLERY_CSS+'\n'+MOBILE_PHOTO_FILTER_CSS+'\n'+TEXT_COLUMNS_CSS+'\nbody{margin:0;background:#fff;font-family:"neue-haas-grotesk-text",Helvetica,Arial,sans-serif;font-weight:500}b,strong{font-weight:700}main img{cursor:pointer}p:empty{min-height:1.4em}body.goya-text-editing .gjs-selected,[data-text-cell].gjs-selected{outline:none!important}[data-text-cell]{cursor:text}[data-text-cell]:focus{outline:none!important}';
    let base=doc.querySelector('base');if(!base){base=doc.createElement('base');base.href=BASE;doc.head.prepend(base)}
    doc.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()});
    doc.addEventListener('paste',e=>{const photos=Array.from(e.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));if(photos.length){e.preventDefault();upload(photos,true)}});
    doc.addEventListener('drop',e=>{const photos=Array.from(e.dataTransfer?.files||[]).filter(f=>f.type.startsWith('image/'));if(photos.length){e.preventDefault();e.stopPropagation();upload(photos,true)}},true);
    doc.querySelectorAll('img[src]').forEach(img=>{const src=img.getAttribute('src');if(src?.startsWith('assets/'))img.src=RAW+src;else if(src?.startsWith(BASE+'assets/'))img.src=RAW+src.slice(BASE.length)});
    if(String(path||'').toLowerCase().endsWith('space-event.html')&&doc.querySelector('blockquote.instagram-media')){const processInstagram=()=>doc.defaultView?.instgrm?.Embeds?.process?.();doc.querySelectorAll('script[src*="instagram.com/embed.js"]').forEach(script=>script.addEventListener('load',processInstagram,{once:true}));processInstagram();setTimeout(processInstagram,500)}
   };
   instance.on('canvas:frame:load',prepareFrame);instance.on('load',prepareFrame);prepareFrame();
   instance.on('component:mount',component=>{if(component.get('tagName')==='img'){const src=component.getAttributes().src||'',el=component.getEl();if(el){if(src.startsWith('assets/'))el.src=RAW+src;else if(src.startsWith(BASE+'assets/'))el.src=RAW+src.slice(BASE.length)}}});
   instance.on('load',()=>{
    if(!alive)return;
    let recovered=false;try{const draft=JSON.parse(localStorage.getItem('goya-project-canvas:'+path)||'null');if(draft?.sha===sha&&draft.project&&window.confirm('저장하지 않은 이 페이지의 초안을 복원할까요?')){instance.loadProjectData(draft.project);restoreActiveText(instance,draft.active);recovered=true}}catch{}
    initializing=false;setReady(true);callbacks.current.onReady?.(async()=>{await flushCanvasText(instance);const canvas=exportCanvas(instance);clearTimeout(timer);return canvas});
    if(recovered)changed();
   });
   instance.on('destroy',()=>clearTimeout(timer));
   // GrapesJS can finish its first load synchronously with cached styles.
   if(instance.getModel().get('ready')){initializing=false;setReady(true);callbacks.current.onReady?.(async()=>{await flushCanvasText(instance);return exportCanvas(instance)})}
  })().catch(e=>notify('편집기를 열지 못했습니다. '+e.message));
  return()=>{alive=false;clearTimeout(timer);instance?.destroy();editor.current=null};
 },[source,path,sha]);
 useEffect(()=>{const doc=editor.current?.Canvas.getDocument();if(!doc)return;const title=doc.querySelector('[data-canvas-title]'),date=doc.querySelector('[data-canvas-date]');if(title&&chromeTitle!==undefined)title.textContent=chromeTitle;if(date&&chromeDate!==undefined)date.textContent=chromeDate;if(typography){doc.documentElement.style.setProperty('--writing-font-size',typography.fontSize+'px');doc.documentElement.style.setProperty('--writing-line-height',typography.lineHeight);doc.documentElement.style.setProperty('--writing-paragraph-gap',typography.paragraphGap+'em')}},[ready,typography,chromeTitle,chromeDate]);
 const insert=async html=>{try{await insertCanvasBlock(editor.current,html,caret.current);caret.current=null;notify('선택한 요소 아래에 넣었습니다. 끌어서 위치를 바꿀 수 있습니다.')}catch(e){notify(e.message)}};
 async function uploadVideo(file){
  if(!file)return;
  const extension=file.name.split('.').pop()?.toLowerCase(),types={mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',m4v:'video/x-m4v'},contentType=types[extension];
  if(!contentType||file.size>500*1024*1024){notify('MP4·WebM·MOV·M4V 영상 파일을 파일당 500MB 이하로 올려 주세요.');return}
  if(uploadLock.current)return;
  uploadLock.current=true;setUploading(true);const position=captureCanvasCaret(editor.current);if(position)caret.current=position;callbacks.current.onBusyChange?.(true);
  try{
   let posterURL='';
   try{notify('검은 시작 화면을 건너뛰어 썸네일을 만드는 중…');const poster=await firstFrame(file);const uploadedPoster=await uploadBlob('portfolio-posters/'+crypto.randomUUID()+'.jpg',poster,{access:'public',handleUploadUrl:'/api/portfolio-video',contentType:'image/jpeg'});posterURL=uploadedPoster.url}catch(error){notify('썸네일 생성은 건너뛰고 영상을 업로드합니다.')}
   notify('영상을 저장 공간에 업로드하는 중…');
   const uploaded=await uploadBlob('portfolio-videos/'+crypto.randomUUID()+'.'+extension,file,{access:'public',handleUploadUrl:'/api/portfolio-video',multipart:true,contentType});
   const posterAttribute=posterURL?' poster="'+escapeHTML(posterURL)+'"':'';
   await insertCanvasBlock(editor.current,'<video controls playsinline preload="metadata" src="'+escapeHTML(uploaded.url)+'"'+posterAttribute+' style="display:block;width:100%;height:auto"></video>',caret.current);caret.current=null;
   notify(posterURL?'영상과 화면이 보이는 프레임 썸네일을 넣었습니다. 저장·사이트 반영을 눌러 공개하세요.':'영상을 넣었습니다. 저장·사이트 반영을 눌러 공개하세요.');
  }catch(error){notify(error instanceof Error?error.message:'영상 업로드를 완료하지 못했습니다.')}
  finally{uploadLock.current=false;setUploading(false);callbacks.current.onBusyChange?.(false)}
 }
 async function regeneratePosterFor(component){
  const source=component?.getAttributes().src||'';if(!source)throw Error('영상 주소를 확인할 수 없습니다.');
  const poster=await posterFromURL(new URL(source,BASE).href,'video-poster.jpg');
  const uploaded=await uploadBlob('portfolio-posters/'+crypto.randomUUID()+'.jpg',poster,{access:'public',handleUploadUrl:'/api/portfolio-video',contentType:'image/jpeg'});
  component.addAttributes({poster:uploaded.url});
 }
 async function regeneratePoster(){
  if(!videoSelection||uploadLock.current)return;
  uploadLock.current=true;setUploading(true);callbacks.current.onBusyChange?.(true);
  try{notify('검은 시작 화면을 건너뛰어 썸네일을 만드는 중…');await regeneratePosterFor(videoSelection);notify('썸네일을 바꿨습니다. 저장·사이트 반영을 눌러 공개하세요.')}
  catch(error){notify(error instanceof Error?error.message:'썸네일을 다시 만들지 못했습니다. 영상 호스트의 CORS 설정을 확인해 주세요.')}
  finally{uploadLock.current=false;setUploading(false);callbacks.current.onBusyChange?.(false)}
 }
 async function regeneratePagePosters(){
  const videos=(editor.current?.getWrapper().find('video')||[]).filter(component=>component.getAttributes().src);
  if(!videos.length||uploadLock.current)return;
  uploadLock.current=true;setUploading(true);callbacks.current.onBusyChange?.(true);
  let completed=0,failed=0;
  try{
   for(let index=0;index<videos.length;index++){
    try{notify('페이지 썸네일을 다시 만드는 중… '+(index+1)+'/'+videos.length);await regeneratePosterFor(videos[index]);completed++}
    catch{failed++}
   }
   notify('썸네일 '+completed+'개를 교체했습니다.'+(failed?' '+failed+'개는 영상 호스트에서 프레임을 읽지 못했습니다.':'')+' 저장·사이트 반영을 눌러 공개하세요.')
  }finally{uploadLock.current=false;setUploading(false);callbacks.current.onBusyChange?.(false)}
 }
 async function upload(files,immediate=false,mobileGallery=null){
  if(uploadLock.current||!files.length)return;if(files.length>8||files.some(f=>!/^image\/(jpeg|png|gif|webp|avif)$/.test(f.type))){notify('사진은 한 번에 8개까지 선택해 주세요.');return}
  uploadLock.current=true;setUploading(true);const position=captureCanvasCaret(editor.current);if(position)caret.current=position;callbacks.current.onBusyChange?.(true);notify('사진을 사이트에 업로드하는 중…');
  try{const compressed=await Promise.all(files.map(compressImage));if(compressed.reduce((n,f)=>n+f.size,0)>3*1024*1024)throw Error('사진은 한 번에 합계 3MB까지입니다.');
   const form=new FormData();compressed.forEach(f=>form.append('files',f));let d;if(demo){d={items:await Promise.all(compressed.map(async(f,i)=>({name:f.name,ref:'image'+(catalog.current.length+i+1),src:await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(f)})})))};}else{const r=await fetch('/api/writing-media',{method:'POST',body:form});d=await r.json();if(!r.ok)throw Error(d.error);}
   setItems(current=>[...current,...d.items.filter(i=>!current.some(n=>n.src===i.src))]);setError('');
   if(mobileGallery){const updated=d.items[0]&&setMobileGalleryPhoto(mobileGallery,d.items[0]);if(updated){editor.current.select(updated);notify('모바일 전용 사진을 지정했습니다. 저장·사이트 반영을 눌러 공개하세요.')}else notify('사진을 다시 선택해 주세요.')}else if(immediate){await insertCanvasBlock(editor.current,photoHTML(d.items),caret.current);caret.current=null;setChosen([]);notify('사진을 넣었습니다.')}else{setChosen(d.items.slice(0,2).map(i=>i.ref));notify('첨부했습니다. 본문 위치를 선택하고 사진을 넣으세요.')}
  }catch(e){notify(e.message)}finally{uploadLock.current=false;setUploading(false);callbacks.current.onBusyChange?.(false)}
 }
 const action=(command,value)=>{const e=editor.current,rte=e?.RichTextEditor.globalRte;if(!rte?.enabled){notify('본문을 클릭해 편집하고, 서식을 바꿀 부분을 선택하세요.');return}const nativeSelection=rte.doc.getSelection(),range=nativeSelection?.rangeCount?nativeSelection.getRangeAt(0).cloneRange():null;rte.el.focus({preventScroll:true});if(range){nativeSelection.removeAllRanges();nativeSelection.addRange(range)}rte.doc.execCommand('styleWithCSS',false,true);rte.exec(command,value)};
 function align(value){const e=editor.current,c=selectedBlock(e);if(c&&c!==mainComponent(e))c.addStyle({'text-align':value})}
 function indent(delta){const c=selectedBlock(editor.current);if(c&&c!==mainComponent(editor.current)){const old=parseInt(c.getStyle()['padding-left'])||0;c.addStyle({'padding-left':Math.max(0,old+delta)+'px'})}}
 function link(){const url=window.prompt('연결할 주소 · 비우면 링크 해제');if(url===null)return;if(!url.trim())action('unlink');else if(/^(https?:\/\/|mailto:)/i.test(url))action('createLink',url.trim());else notify('https:// 또는 mailto:로 시작하는 주소를 넣어 주세요.')}
 function video(){const url=window.prompt('YouTube 또는 Vimeo 주소');if(!url)return;let src='';try{const u=new URL(url),id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||/^\/(?:embed|shorts)\/([^/]+)/.exec(u.pathname)?.[1];if(['youtu.be','youtube.com','www.youtube.com'].includes(u.hostname)&&/^[\w-]{11}$/.test(id||''))src='https://www.youtube.com/embed/'+id;else if(['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(u.hostname)&&/\d+/.test(u.pathname))src='https://player.vimeo.com/video/'+u.pathname.match(/\d+/)[0]}catch{}if(!src)return notify('YouTube 또는 Vimeo 영상 주소를 확인해 주세요.');insert(`<iframe src="${src}" title="영상" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy" style="width:100%;aspect-ratio:16/9;border:0"></iframe>`)}
 const image=selection?.get('tagName')==='img'?selection:selection?.get('tagName')==='figure'?selection.find('img')[0]:null;
 const videoSelection=selection?.get('tagName')==='video'?selection:null;
 const gallery=selectedPhotoGallery(selection),extraPhoto=mobileGalleryPhoto(gallery),galleryPhotos=galleryPhotoChoices(gallery),pagePhotos=mobileOpen?pagePhotoChoices(editor.current):[];
 const simpleColumns=textColumns(selection),columns=nearestColumns(selection),photoLayout=photoSpacingTarget(selection),photoRow=photoLayout&&(photoLayout.get('tagName')==='column-set'||photoLayout.getAttributes()['data-visual-photos']||/(?:^|\s)gallery(?:\s|$)/.test(photoLayout.getAttributes().class||''));
 const locked=disabled||!ready||uploading,matching=items.filter(i=>(i.name+' '+i.ref).toLowerCase().includes(search.toLowerCase())),photos=all||search?matching:matching.slice(-12);
 return <div className={'visual-editor'+(editingText?' is-writing':'')} onMouseDownCapture={()=>{const current=captureCanvasCaret(editor.current);if(current)caret.current=current}} onMouseDown={e=>{if(!e.target.closest('.canvas-host'))e.stopPropagation()}}>
  <div className="canvas-toolbar" aria-label="페이지 편집 도구" role="toolbar">
   <button type="button" disabled={locked} onMouseDown={e=>e.preventDefault()} onClick={()=>file.current?.click()}>사진</button>
   <button type="button" disabled={locked} onMouseDown={e=>e.preventDefault()} onClick={()=>{if(!gallery){notify('본문에서 사진 또는 갤러리를 먼저 클릭해 주세요.');return}setMobileOpen(true)}}>모바일 전용 사진</button><button type="button" disabled={locked} onClick={()=>insert('<p data-gjs-type="text" style="min-height:1.4em"><br></p>')}>글</button>
   <button type="button" disabled={locked} onMouseDown={e=>e.preventDefault()} onClick={async()=>{try{await makeTextColumns(editor.current,lastText.current)}catch(e){notify(e.message)}}}>텍스트 2열</button><button type="button" disabled={locked} onClick={video}>영상 주소</button><button type="button" disabled={locked} onMouseDown={e=>e.preventDefault()} onClick={()=>videoFile.current?.click()}>영상 파일</button><button type="button" disabled={locked} onClick={()=>insert('<hr>')}>구분선</button><button type="button" disabled={locked} onClick={()=>insert('<table style="border-collapse:collapse;width:100%"><tbody>'+Array.from({length:2},()=>'<tr>'+Array.from({length:2},()=>'<td style="border:1px solid #bbb;padding:10px"><p data-gjs-type="text"><br></p></td>').join('')+'</tr>').join('')+'</tbody></table>')}>표</button>
   <span className="toolbar-spacer"/><button type="button" aria-pressed={device==='desktop'} onClick={()=>{setDevice('desktop');editor.current?.Devices.select('desktop')}}>PC</button><button type="button" aria-pressed={device==='mobile'} onClick={()=>{setDevice('mobile');editor.current?.Devices.select('mobile')}}>모바일</button>
  </div>
  <div className="canvas-toolbar text-tools" aria-label="텍스트 서식" role="toolbar" onMouseDown={e=>{e.stopPropagation();if(e.target.tagName==='BUTTON')e.preventDefault()}}>
   <select aria-label="문단 서식" disabled={locked} defaultValue="" onChange={e=>{action('formatBlock',e.target.value);e.target.value=''}}><option value="" disabled>본문·제목</option><option value="p">본문</option><option value="h1">큰 제목</option><option value="h2">제목</option><option value="h3">작은 제목</option></select>
   {[['굵게','B','bold'],['기울임','I','italic'],['밑줄','U','underline'],['취소선','S','strikeThrough']].map(([title,label,command])=><button key={title} type="button" title={title} aria-label={title} className={'text-'+command} disabled={locked} onClick={()=>action(command)}>{label}</button>)}
   <select aria-label="글자 크기" defaultValue="" disabled={locked} onChange={e=>{const c=selectedBlock(editor.current);if(c&&c!==mainComponent(editor.current))c.addStyle({'font-size':e.target.value+'px'});e.target.value=''}}><option value="" disabled>크기</option>{[11,12,14,16,18,20,24,32].map(n=><option key={n} value={n}>{n}px</option>)}</select><input type="color" aria-label="글자 색상" defaultValue="#262626" disabled={locked} onChange={e=>action('foreColor',e.target.value)}/>
   <button type="button" disabled={locked} onClick={link}>링크</button><select aria-label="정렬" defaultValue="left" disabled={locked} onChange={e=>align(e.target.value)}><option value="left">왼쪽 정렬</option><option value="center">가운데 정렬</option><option value="right">오른쪽 정렬</option><option value="justify">양쪽 정렬</option></select>
   <button type="button" disabled={locked} onClick={()=>action('insertUnorderedList')}>목록</button><button type="button" disabled={locked} onClick={()=>action('insertOrderedList')}>번호 목록</button><button type="button" disabled={locked} onClick={()=>indent(20)}>들여쓰기</button><button type="button" disabled={locked} onClick={()=>indent(-20)}>내어쓰기</button>
   <details className="toolbar-more"><summary>더보기</summary><div><button type="button" onClick={()=>insert('<div data-writing-bubble="true" style="'+BUBBLE_STYLE+'"><p data-gjs-type="text" style="min-height:1.4em"><br></p></div>')}>말풍선</button><button type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>action('formatBlock','blockquote')}>인용문</button><button type="button" onMouseDown={e=>e.preventDefault()} onClick={()=>action('removeFormat')}>서식 지우기</button><select aria-label="줄 간격" defaultValue="" onChange={e=>{const c=selectedBlock(editor.current);if(c&&c!==mainComponent(editor.current))c.addStyle({'line-height':e.target.value});e.target.value=''}}><option value="" disabled>줄 간격</option>{[1.3,1.4,1.6,1.8,2].map(n=><option key={n}>{n}</option>)}</select></div></details>
   <span className="toolbar-spacer"/><button type="button" disabled={locked} onClick={()=>editor.current?.UndoManager.undo()}>되돌리기</button><button type="button" disabled={locked} onClick={()=>editor.current?.UndoManager.redo()}>다시 실행</button>
  </div>
  {videoSelection&&<div className="selection-tools" role="group" aria-label="영상 썸네일"><span>선택한 영상</span><button type="button" disabled={locked} onClick={regeneratePoster}>선택 영상 썸네일</button><button type="button" disabled={locked} onClick={regeneratePagePosters}>이 페이지 영상 전체</button><span className="muted">검은 시작 구간을 건너뛰어 첫 화면을 찾습니다.</span></div>}
  {image&&<div className="selection-tools"><span>선택한 사진</span><select aria-label="선택한 사진 너비" value={image.parent()?.getStyle().width||'100%'} onChange={e=>image.parent()?.addStyle({width:e.target.value})}>{['100%','75%','50%','25%'].map(v=><option key={v}>{v}</option>)}</select><button type="button" onClick={()=>{if(!pairNextPhoto(editor.current))notify('바로 다음에도 사진이 있어야 나란히 묶을 수 있습니다.')}}>다음 사진과 나란히</button><button type="button" onClick={()=>splitPhotoRow(editor.current)}>세로로 분리</button><button type="button" onClick={()=>{const parent=image.parent(),figure=parent?.get('tagName')==='figure'?parent:null;if(!figure)return;let caption=figure.find('figcaption')[0];if(!caption)caption=figure.append({tagName:'figcaption',type:'text',content:'<br>'})[0];editor.current.select(caption);caption.trigger('active')}}>캡션 편집</button></div>}
  {gallery&&mobileOpen&&<div className="selection-tools" role="group" aria-label="모바일 전용 사진"><span>모바일 사진 설정</span>
   <button type="button" onClick={()=>setMobileOpen(false)}>설정 닫기</button>
   {galleryPhotos.length>1&&<div style={{display:'flex',flexWrap:'wrap',gap:10,width:'100%'}}>{galleryPhotos.map(({target,img,name,visible},index)=><label key={img.cid} style={{display:'inline-flex',alignItems:'center',gap:5}}><input type="checkbox" checked={visible} disabled={locked||target===gallery} onChange={e=>{if(setMobilePhotoVisible(gallery,target,e.target.checked)){editor.current.select(gallery);refreshSelection(n=>n+1);notify('모바일 표시를 변경했습니다. 저장·사이트 반영을 눌러 공개하세요.')}}}/><img alt="" src={previewPhotoSrc(galleryPhotos[index].src)} style={{width:42,height:42,objectFit:'cover'}}/><span>사진 {index+1} 모바일 표시</span></label>)}</div>}
   {pagePhotos.length>0&&<details style={{width:'100%'}}><summary>이 페이지의 PC 사진에서 추가</summary><div style={{display:'flex',flexWrap:'wrap',gap:8,maxHeight:220,overflowY:'auto'}}>{pagePhotos.map((item,index)=><button type="button" key={item.src} disabled={locked||galleryPhotos.some(photo=>photo.src===item.src)} title={item.name} onClick={()=>{const updated=setMobileGalleryPhoto(gallery,item);if(updated){editor.current.select(updated);refreshSelection(n=>n+1);notify('PC 사진을 모바일 전용으로 추가했습니다. 저장·사이트 반영을 눌러 공개하세요.')}}} style={{padding:3}}><img src={previewPhotoSrc(item.src)} alt={item.name} loading="lazy" style={{width:64,height:50,objectFit:'cover',display:'block'}}/><small>{index+1}</small></button>)}</div></details>}
   <select aria-label="모바일 전용 사진 선택" value="" disabled={locked} onChange={e=>{const item=items.find(i=>i.ref===e.target.value);const updated=item&&setMobileGalleryPhoto(gallery,item);if(updated){editor.current.select(updated);refreshSelection(n=>n+1);notify('모바일 전용 사진을 지정했습니다. 저장·사이트 반영을 눌러 공개하세요.')}}}>
    <option value="">{extraPhoto?'첨부 사진으로 교체':'첨부 사진에서 선택'}</option>{items.map(i=><option key={i.ref} value={i.ref}>{i.ref} · {i.name}</option>)}
   </select>
   <button type="button" disabled={locked} onClick={()=>mobilePhotoFile.current?.click()}>새 사진 업로드</button>
   {extraPhoto&&<button type="button" disabled={locked} onClick={()=>{const updated=removeMobileGalleryPhoto(gallery);if(updated)editor.current.select(updated);refreshSelection(n=>n+1);notify('모바일 전용 사진을 삭제했습니다.')}}>추가 사진 삭제</button>}
   {extraPhoto&&<span className="muted">지정됨 · {extraPhoto.find('img')[0]?.getAttributes().alt||'사진'} · 모바일에서만 표시</span>}{!extraPhoto&&<span className="muted">모바일에서만 갤러리에 추가됩니다.</span>}
  </div>}
  {photoLayout&&<div className="selection-tools" role="group" aria-label="사진 간격"><span>{photoRow?'사진 묶음 간격':'사진 간격'}</span>{[['margin-top','위 여백'],['margin-bottom','아래 여백'],...(photoRow?[['column-gap','가로 간격'],['row-gap','세로 간격']]:[])].map(([property,label])=><PhotoSpacingField key={photoLayout.cid+property} target={photoLayout} property={property} label={label} disabled={locked}/>)}</div>}
  {simpleColumns&&<div className="selection-tools" role="group" aria-label="텍스트 2열 배치"><span>텍스트 2열</span><select aria-label="텍스트 열 너비" disabled={locked} value={simpleColumns.getAttributes()['data-text-ratio']||'equal'} onChange={e=>{setTextRatio(simpleColumns,e.target.value);refreshSelection(n=>n+1)}}><option value="equal">같은 너비</option><option value="left">왼쪽 넓게</option><option value="right">오른쪽 넓게</option></select>{[['column-gap','열 사이 간격'],['margin-top','텍스트 위 여백'],['margin-bottom','텍스트 아래 여백']].map(([property,label])=><PhotoSpacingField key={simpleColumns.cid+property} target={simpleColumns} property={property} label={label} disabled={locked}/>)}<button type="button" disabled={locked} onMouseDown={e=>e.preventDefault()} onClick={async()=>{try{await mergeTextColumns(editor.current,lastText.current)}catch(e){notify(e.message)}}}>1열로 합치기</button></div>}
  {columns&&!simpleColumns&&<div className="selection-tools"><span>열 배치</span><select aria-label="열 개수" value={columns.components().length} onChange={e=>setCanvasColumns(editor.current,Number(e.target.value))}>{columns.components().length>3&&<option value={columns.components().length}>기존 {columns.components().length}열</option>}{[1,2,3].map(n=><option key={n} value={n}>{n===1?'1열 · 일반 본문':n+'열'}</option>)}</select><details><summary>배치 설정</summary><select aria-label="열 너비 비율" defaultValue="equal" onChange={e=>{const units=columns.components();units.forEach((c,i)=>c.addStyle({flex:e.target.value==='left'?(i===0?'2':'1'):e.target.value==='right'?(i===units.length-1?'2':'1'):'1'}))}}><option value="equal">같은 너비</option><option value="left">왼쪽 넓게</option><option value="right">오른쪽 넓게</option></select>{!photoLayout&&<PhotoSpacingField key={columns.cid+'column-gap'} target={columns} property="column-gap" label="열 사이 간격" disabled={locked}/>}</details></div>}
  <div ref={host} inert={disabled?true:undefined} className={'canvas-host'+(disabled?' is-saving':'')} aria-label="공개 페이지와 같은 화면에서 편집"/>
  <p className="canvas-hint">본문을 클릭해 입력하세요. 텍스트 2열을 누르면 바로 좌우로 작성할 수 있습니다.</p>
  <section className="canvas-attachments" ref={shelf} aria-label="첨부 사진">
   <div className="shelf-heading"><h3>첨부 사진 <small>{items.length}</small></h3><button type="button" disabled={locked} onClick={()=>file.current?.click()}>사진 업로드</button></div>
   <input hidden type="file" ref={mobilePhotoFile} aria-label="모바일 전용 사진 업로드" accept="image/jpeg,image/png,image/gif,image/webp,image/avif" onChange={e=>{const selected=e.target.files?.[0],target=gallery;e.target.value='';if(selected&&target)upload([selected],false,target)}}/>
   <input hidden type="file" ref={file} aria-label="사진 업로드" multiple accept="image/jpeg,image/png,image/gif,image/webp,image/avif" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';upload(files,true)}}/><input hidden type="file" ref={videoFile} aria-label="영상 파일 업로드" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v" onChange={e=>{const selected=e.target.files?.[0];e.target.value='';uploadVideo(selected)}}/>
   {items.length>12&&<input type="search" aria-label="사진 검색" placeholder="파일 이름 또는 image 번호" value={search} onChange={e=>setSearch(e.target.value)}/>}
   <div className="attachment-strip">{photos.map(i=><button type="button" className="attachment-photo" key={i.ref} aria-label={'첨부 '+i.ref} aria-pressed={chosen.includes(i.ref)} disabled={locked} onClick={()=>setChosen(current=>{if(current.includes(i.ref))return current.filter(v=>v!==i.ref);if(current.length>=8){notify('갤러리는 최대 8장까지 선택할 수 있습니다.');return current}return [...current,i.ref]})}><img loading="lazy" src={i.src.startsWith(BASE+'assets/')?RAW+i.src.slice(BASE.length):i.src} alt={i.name}/><span>{'{'+i.ref+'}'}</span></button>)}</div>
   {items.length>12&&!all&&!search&&<button type="button" onClick={()=>setAll(true)}>전체 사진 보기</button>}
   <div className="attachment-actions"><button type="button" disabled={locked||!chosen.length} onClick={()=>{insert(photoHTML(chosen.map(ref=>items.find(i=>i.ref===ref)).filter(Boolean)));setChosen([])}}>{chosen.length>1?'갤러리로 넣기':'선택한 위치에 넣기'}</button>{chosen.length>0&&<button type="button" onClick={()=>setChosen([])}>선택 해제</button>}</div>
   <p className="muted">여러 장을 선택해 갤러리로 넣을 수 있습니다. 갤러리 사진을 누르면 크게 보고 좌우 화살표로 넘길 수 있어요. 글에 {'{image1}'} 또는 {'{image1} {image2}'}를 쓰고 Enter를 눌러도 됩니다. 사진은 본문에서 빼도 첨부함에 남습니다.</p>{error&&<p role="alert">{error}</p>}
  </section>
 </div>
}
