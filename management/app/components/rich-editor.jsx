'use client';
import React,{useEffect,useRef,useState} from 'react';
import {upload as uploadBlob} from '@vercel/blob/client';
import {EditorContent,NodeViewWrapper,ReactNodeViewRenderer,useEditor} from '@tiptap/react';
import {Node} from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {TableKit} from '@tiptap/extension-table';
import {photoWidth,draggedPhotoWidth} from '../../lib/photo-size.mjs';
import {iframeSource} from '../../lib/iframe-source.mjs';
import {flowExtensions,columnContent,scopeFlowCSS} from './flow-extensions.mjs';
import {BUBBLE_STYLE} from '../../lib/bubble.mjs';
const SITE='https://goya-jin.github.io/portfolio/',RAW='https://raw.githubusercontent.com/goya-jin/portfolio/main/';
const escape=s=>String(s||'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let activeUploads=0,uploadQueue=Promise.resolve();
export function usePendingUploads(){const [n,setN]=useState(activeUploads);useEffect(()=>{const update=()=>setN(activeUploads),before=e=>{if(activeUploads){e.preventDefault();e.returnValue=''}};window.addEventListener('rich-upload',update);window.addEventListener('beforeunload',before);return()=>{window.removeEventListener('rich-upload',update);window.removeEventListener('beforeunload',before)}},[]);return n}
export const textHTML=s=>String(s||'').split(/\n\s*\n/).map(p=>'<p>'+escape(p).replaceAll('\n','<br>')+'</p>').join('')||'<p></p>';
export function plainText(html){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('br').forEach(e=>e.replaceWith('\n'));doc.querySelectorAll('p,h1,h2,h3,li,figcaption').forEach(e=>e.append('\n'));return doc.body.textContent.replace(/\n{3,}/g,'\n\n').trim()}
export function storedHTML(html){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('[data-upload-id]').forEach(e=>(e.closest('figure')||e).remove());return doc.body.innerHTML}
export function moveBlock(editor,pos,direction){const {doc}=editor.state,$pos=doc.resolve(pos),start=$pos.depth?$pos.before(1):pos,index=doc.resolve(start).index(0),next=index+direction;if(next<0||next>=doc.childCount)return;const node=doc.child(index),neighbor=doc.child(next),to=direction<0?start-neighbor.nodeSize:start+neighbor.nodeSize;editor.view.dispatch(editor.state.tr.delete(start,start+node.nodeSize).insert(to,node));editor.commands.focus()}
export function PhotoCaption({value='',onCommit,label='사진 설명',placeholder='사진 설명 (선택)',type='text'}){
 const [draft,setDraft]=useState(value),composing=useRef(false),lastCommitted=useRef(value),commit=useRef(onCommit);commit.current=onCommit;
 useEffect(()=>{if(!composing.current){lastCommitted.current=value;setDraft(value)}},[value]);
 const save=next=>{if(next!==lastCommitted.current){lastCommitted.current=next;commit.current(next)}};
 return <input className="image-caption" contentEditable={false} type={type} aria-label={label} placeholder={placeholder} value={draft} onCompositionStart={()=>{composing.current=true}} onCompositionEnd={e=>{composing.current=false;setDraft(e.currentTarget.value);save(e.currentTarget.value)}} onChange={e=>{const next=e.target.value;setDraft(next);if(!composing.current&&!e.nativeEvent.isComposing)save(next)}} onBlur={e=>{if(!composing.current)save(e.currentTarget.value)}}/>;
}
export function photoSourceHref(value){try{const url=new URL(String(value||'').trim());return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.href:''}catch{return ''}}
function photoAttributes(el){const caption=el.querySelector('figcaption'),sourceSpan=caption?.querySelector('[data-photo-source]'),source=sourceSpan?.querySelector('a'),copy=caption?.cloneNode(true);copy?.querySelectorAll('[data-photo-source]').forEach(e=>e.remove());const sourceName=(source?.textContent||sourceSpan?.textContent||'').replace(/^출처:\s*/,'').trim();return {src:el.querySelector('img')?.getAttribute('src')||'',alt:el.querySelector('img')?.getAttribute('alt')||'',caption:copy?.textContent?.trimEnd()||'',sourceName,sourceUrl:source?.getAttribute('href')||'',width:photoWidth(el.style.width||100),mobileOnly:el.getAttribute('data-mobile-extra-photo')==='true'}}
// Pair an existing single image with one extra image on mobile.
function mobilePairLocation(editor,pos){
 if(!Number.isInteger(pos))return null;
 const doc=editor.state.doc,node=doc.nodeAt(pos),resolved=doc.resolve(pos);
 if(node?.type.name!=='writingImage')return null;
 if(resolved.parent.type.name==='writingImageRow'){
  if(resolved.parent.childCount!==1)return null;
  return {node,row:resolved.parent,rowPos:resolved.before(resolved.depth)};
 }
 return {node,row:null,rowPos:pos};
}
function addMobilePhoto(editor,pos,attrs){
 const location=mobilePairLocation(editor,pos);if(!location)return false;
 const {node,row}=location,types=editor.state.schema.nodes,extra=types.writingImage.create({...attrs,mobileOnly:true});
 const tr=editor.state.tr;
 if(row)tr.insert(pos+node.nodeSize,extra);
 else tr.replaceWith(pos,pos+node.nodeSize,types.writingImageRow.create(null,[node,extra]));
 editor.view.dispatch(tr);return true;
}
function removeMobilePhoto(editor,pos){
 if(!Number.isInteger(pos))return;
 const resolved=editor.state.doc.resolve(pos),row=resolved.parent;
 if(row.type.name!=='writingImageRow'){editor.commands.deleteRange({from:pos,to:pos+1});return}
 const start=resolved.before(resolved.depth),remaining=[];
 row.forEach((child,offset)=>{if(start+1+offset!==pos)remaining.push(child)});
 const tr=editor.state.tr;
 if(remaining.length===1)tr.replaceWith(start,start+row.nodeSize,remaining[0]);
 else tr.delete(start,start+row.nodeSize);
 editor.view.dispatch(tr);
}
function PhotoView({node,editor,getPos,updateAttributes,deleteNode}){
 const a=node.attrs,width=photoWidth(a.width),drag=useRef(null),mobileInput=useRef(null),[size,setSize]=useState(String(width)),[mobileBusy,setMobileBusy]=useState(false),[mobileMessage,setMobileMessage]=useState('');
 function position(){try{return getPos()}catch{return null}}
 async function uploadMobile(event){
  const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(!file||!editor.isEditable)return;
  if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)){setMobileMessage('지원하는 사진 파일을 선택해 주세요.');return}
  setMobileBusy(true);setMobileMessage('사진 업로드 중…');editor.storage.richEditorUpload?.begin();
  try{
   const compressed=await compressImage(file);if(compressed.size>3*1024*1024)throw Error('사진은 3MB 이하로 올려 주세요.');
   const form=new FormData();form.append('files',compressed);
   const response=await fetch('/api/writing-media',{method:'POST',body:form}),data=await response.json();
   if(!response.ok)throw Error(data.error);
   if(editor.isDestroyed)return;
   const pos=position(),current=Number.isInteger(pos)?editor.state.doc.nodeAt(pos):null;
   if(current?.type.name!=='writingImage'||current.attrs.src!==a.src||current.attrs.mobileOnly!==a.mobileOnly)throw Error('사진 위치가 바뀌었습니다. 다시 선택해 주세요.');
   if(a.mobileOnly)updateAttributes({src:data.items[0].src,alt:file.name,uploadId:null,previewSrc:null});
   else if(!addMobilePhoto(editor,pos,{src:data.items[0].src,alt:file.name}))throw Error('사진 한 장이 있는 위치를 다시 선택해 주세요.');
   setMobileMessage('모바일 전용 사진을 지정했습니다.');
  }catch(error){setMobileMessage(error.message||'사진을 올리지 못했습니다.')}
  finally{editor.storage.richEditorUpload?.end();setMobileBusy(false)}
 }
 useEffect(()=>{if(!drag.current)setSize(String(width))},[width]);
 const src=a.previewSrc||(a.src.startsWith(SITE+'assets/')?RAW+a.src.slice(SITE.length):a.src);
 const commit=value=>{const next=photoWidth(value);setSize(String(next));updateAttributes({width:next})};
 function startResize(e){
  if(!editor.isEditable||e.button!==0)return;e.preventDefault();e.stopPropagation();
  const figure=e.currentTarget.closest('figure'),container=figure?.parentElement;if(!figure||!container)return;
  const row=container.matches('[data-writing-image-row]')?container:null,gap=row?(parseFloat(getComputedStyle(row).columnGap)||0):0,available=row?(container.getBoundingClientRect().width-gap)/2:container.getBoundingClientRect().width;if(!available)return;
  drag.current={figure,startX:e.clientX,startPixels:figure.getBoundingClientRect().width,available,original:width,current:width};
  e.currentTarget.setPointerCapture?.(e.pointerId);
 }
 function moveResize(e){const state=drag.current;if(!state)return;e.preventDefault();state.current=draggedPhotoWidth(state.startPixels,e.clientX-state.startX,state.available);state.figure.style.width=state.current+'%';setSize(String(state.current))}
 function endResize(e,cancel=false){const state=drag.current;if(!state)return;drag.current=null;const next=cancel?state.original:state.current;state.figure.style.width=next+'%';setSize(String(next));if(!cancel)updateAttributes({width:next});if(e.currentTarget.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}
 const disabled=!editor.isEditable;
 return <NodeViewWrapper as="figure" className="editor-image" data-mobile-extra-photo={a.mobileOnly?'true':undefined} style={{width:width+'%'}}>
  <div className="image-handle" contentEditable={false}><span data-drag-handle="">⠿ 사진 이동</span>{a.uploadId&&<span>업로드 중…</span>}</div>
  <div className="image-stage" contentEditable={false}><img src={src} alt={a.alt||a.caption||'사진'} draggable={false}/><button type="button" role="slider" aria-label="사진 모서리 크기 조절" aria-valuemin={1} aria-valuemax={100} aria-valuenow={photoWidth(size)} aria-valuetext={photoWidth(size)+'%'} disabled={disabled} className="image-resize-handle" title="드래그해서 사진 크기 조절" onPointerDown={startResize} onPointerMove={moveResize} onPointerUp={e=>endResize(e)} onPointerCancel={e=>endResize(e,true)} onLostPointerCapture={e=>endResize(e,true)} onKeyDown={e=>{const step=e.shiftKey?10:1;if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();commit(e.key==='Home'?1:e.key==='End'?100:width+(['ArrowLeft','ArrowDown'].includes(e.key)?-step:step))}}}/></div>
  <div className="image-tools" contentEditable={false}><button type="button" disabled={disabled} aria-label="사진 위로 이동" onClick={()=>moveBlock(editor,getPos(),-1)}>↑</button><button type="button" disabled={disabled} aria-label="사진 아래로 이동" onClick={()=>moveBlock(editor,getPos(),1)}>↓</button><input type="range" aria-label="사진 너비 조절" min="1" max="100" step="0.1" disabled={disabled} value={photoWidth(size)} onChange={e=>commit(e.target.value)}/><label className="image-width-number"><input type="number" aria-label="사진 너비 (%)" min="1" max="100" step="0.1" disabled={disabled} value={size} onChange={e=>{const value=e.target.value;setSize(value);const n=Number.parseFloat(value);if(n>=1&&n<=100)updateAttributes({width:photoWidth(n)})}} onBlur={()=>commit(size)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commit(size)}}}/> %</label>{<button type="button" disabled={disabled||mobileBusy} onClick={()=>{if(!a.mobileOnly&&!mobilePairLocation(editor,position())){setMobileMessage('사진이 한 장인 위치에서 추가해 주세요.');return}mobileInput.current?.click()}}>{a.mobileOnly?'모바일 사진 교체':'모바일 전용 사진 추가'}</button>}
   <input hidden ref={mobileInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={uploadMobile}/>
   <button type="button" disabled={disabled||mobileBusy} onClick={()=>a.mobileOnly?removeMobilePhoto(editor,position()):deleteNode()}>{a.mobileOnly?'모바일 사진 삭제':'사진 삭제'}</button>
   {a.mobileOnly&&<span>모바일 전용</span>}{mobileMessage&&<span role="status">{mobileMessage}</span>}</div>
  <PhotoCaption value={a.caption||''} onCommit={caption=>updateAttributes({caption,alt:caption})}/><div className="image-source" contentEditable={false}><PhotoCaption label="주석 또는 출처" placeholder="주석 또는 출처 텍스트" value={a.sourceName||''} onCommit={sourceName=>updateAttributes({sourceName})}/><PhotoCaption type="url" label="출처 링크 (선택)" placeholder="출처 링크 · https://… (선택)" value={a.sourceUrl||''} onCommit={sourceUrl=>updateAttributes({sourceUrl})}/>{a.sourceUrl&&(photoSourceHref(a.sourceUrl)?<a href={photoSourceHref(a.sourceUrl)} target="_blank" rel="noopener noreferrer">출처: {a.sourceName||'링크 열기'}</a>:<small>출처 URL은 https:// 또는 http://로 시작해야 합니다.</small>)}</div>
 </NodeViewWrapper>
}

export const WritingImage=Node.create({name:'writingImage',group:'block',atom:true,draggable:true,
 addAttributes(){return {src:{default:''},alt:{default:''},caption:{default:''},sourceName:{default:''},sourceUrl:{default:''},width:{default:100},mobileOnly:{default:false},uploadId:{default:null},previewSrc:{default:null}}},
 parseHTML(){return [{tag:'figure[data-writing-image]',getAttrs:photoAttributes},{tag:'figure',getAttrs:photoAttributes},{tag:'img[src]',getAttrs:el=>({src:el.getAttribute('src'),alt:el.getAttribute('alt')||''})}]},
 renderHTML({node}){const a=node.attrs,href=photoSourceHref(a.sourceUrl),note=String(a.sourceName||'').trim();return ['figure',{'data-writing-image':'true',style:`width:${photoWidth(a.width)}%`,...(a.mobileOnly?{'data-mobile-extra-photo':'true'}:{})},['img',{src:a.src,alt:a.alt,...(a.uploadId?{'data-upload-id':a.uploadId}:{})}],...((a.caption||note||href)?[['figcaption',{},...(a.caption?[a.caption]:[]),...(note||href?[...(a.caption?[' ']:[]),href?['span',{'data-photo-source':'true'},'출처: ',['a',{href,target:'_blank',rel:'noopener noreferrer'},note||'원문']]:['span',{'data-photo-source':'true'},note]]:[])]]:[])]},addNodeView(){return ReactNodeViewRenderer(PhotoView)}});
export const WritingImageRow=Node.create({name:'writingImageRow',group:'block',content:'writingImage{1,2}',defining:true,parseHTML(){return [{tag:'div[data-writing-image-row]'}]},renderHTML({node}){return ['div',{'data-writing-image-row':'true',...(node.lastChild?.attrs.mobileOnly?{'data-writing-mobile-pair':'true'}:{})},0]}});
export function cleanEmbed(html){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('script,style,iframe,object,embed,link,meta').forEach(n=>n.remove());const tags=new Set(['P','BR','A','BLOCKQUOTE','STRONG','EM','VIDEO','AUDIO','SOURCE']);doc.body.querySelectorAll('*').forEach(el=>{if(!tags.has(el.tagName)){el.replaceWith(...el.childNodes);return}for(const attr of [...el.attributes]){const name=attr.name;if(['src','poster','href'].includes(name)){if(!/^https:\/\//i.test(attr.value))el.removeAttribute(name)}else if(!['controls','playsinline','preload'].includes(name)&&!(name==='class'&&attr.value==='twitter-tweet'))el.removeAttribute(name)}});return doc.body.innerHTML}
export function videoPosterURL(html){try{return new DOMParser().parseFromString(String(html||''),'text/html').querySelector('video')?.getAttribute('poster')||''}catch{return ''}}
export function hasVideoMedia(html){try{return Boolean(new DOMParser().parseFromString(String(html||''),'text/html').querySelector('video'))}catch{return false}}
export function videoPosterHTML(html,poster){const doc=new DOMParser().parseFromString(String(html||''),'text/html'),video=doc.querySelector('video'),url=photoSourceHref(poster);if(!video)throw Error('영상 요소를 찾을 수 없습니다.');if(url)video.setAttribute('poster',url);else video.removeAttribute('poster');return doc.body.innerHTML}
function EmbedView({node,deleteNode,updateAttributes,editor,getPos}){
 const a=node.attrs,[posterBusy,setPosterBusy]=useState(false),[posterMessage,setPosterMessage]=useState(''),videoMedia=a.kind==='media'&&hasVideoMedia(a.html),poster=videoMedia?videoPosterURL(a.html):'';
 async function selectPoster(event){
  const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(!file)return;
  if(!/^image\/(jpeg|png|webp|gif|avif)$/.test(file.type)){setPosterMessage('JPG, PNG, WebP, GIF, AVIF 이미지를 선택해 주세요.');return}
  const upload=editor.storage.richEditorUpload;setPosterBusy(true);upload?.begin?.();upload?.report?.('영상 썸네일을 업로드하고 있습니다.');
  const work=async()=>{try{const selected=await compressImage(file);if(selected.size>3*1024*1024)throw Error('썸네일은 3MB 이하의 이미지를 사용해 주세요.');const form=new FormData();form.append('files',selected);const response=await fetch('/api/writing-media',{method:'POST',body:form}),data=await response.json();if(!response.ok)throw Error(data.error||'썸네일을 업로드하지 못했습니다.');const position=getPos();if(typeof position!=='number'||editor.state.doc.nodeAt(position)?.type.name!=='writingEmbed')throw Error('영상이 편집기에서 이동되어 썸네일을 적용하지 못했습니다. 다시 선택해 주세요.');updateAttributes({html:videoPosterHTML(a.html,data.items[0].src)});setPosterMessage('영상 썸네일을 설정했습니다.');upload?.report?.('영상 썸네일을 설정했습니다.')}catch(error){setPosterMessage(error.message);upload?.report?.(error.message)}finally{setPosterBusy(false);upload?.end?.()}};uploadQueue=uploadQueue.then(work,work)
 }
 function removePoster(){try{updateAttributes({html:videoPosterHTML(a.html,'')});setPosterMessage('영상 썸네일을 지웠습니다.')}catch(error){setPosterMessage(error.message)}}
 return <NodeViewWrapper className="editor-embed"><div contentEditable={false}>{a.kind==='video'?<iframe title="영상 미리보기" src={a.src} allowFullScreen/>:<div dangerouslySetInnerHTML={{__html:cleanEmbed(a.html)}}/>}{videoMedia&&videoPosterURL(a.html)&&<div className="media-poster-tools"><label className="media-poster-upload">{posterBusy?'업로드 중…':'썸네일 바꾸기'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={posterBusy} onChange={selectPoster}/></label><button type="button" disabled={posterBusy} onClick={removePoster}>썸네일 제거</button><small>썸네일 이미지가 재생 전 미리보기로 표시됩니다.</small></div>}{videoMedia&&!videoPosterURL(a.html)&&<div className="media-poster-tools"><label className="media-poster-upload">{posterBusy?'업로드 중…':'썸네일 이미지 선택'}<input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" disabled={posterBusy} onChange={selectPoster}/></label><small>재생 전에 표시할 JPG, PNG, WebP 이미지를 선택하세요.</small></div>}{posterMessage&&<p className="media-poster-message" role="status">{posterMessage}</p>}<button type="button" onClick={deleteNode}>임베드 삭제</button></div></NodeViewWrapper>
}
export const WritingEmbed=Node.create({name:'writingEmbed',group:'block',atom:true,draggable:true,addAttributes(){return {kind:{default:'video'},src:{default:''},html:{default:''},title:{default:'영상'}}},parseHTML(){return [{tag:'iframe[src]',getAttrs:e=>({kind:'video',src:e.getAttribute('src'),title:e.getAttribute('title')||'영상'})},{tag:'blockquote.twitter-tweet',priority:100,getAttrs:e=>({kind:'tweet',html:e.outerHTML})},{tag:'div[data-writing-embed="tweet"],div[data-writing-embed="media"]',getAttrs:e=>({kind:e.getAttribute('data-writing-embed'),html:e.getAttribute('data-source')||''})}]},renderHTML({node}){const a=node.attrs;return a.kind!=='video'?['div',{'data-writing-embed':a.kind,'data-source':a.html}]:['iframe',{src:a.src,title:a.title,width:560,height:315,allowfullscreen:'',loading:'lazy'}]},addNodeView(){return ReactNodeViewRenderer(EmbedView)}});
export const WritingBubble=Node.create({name:'writingBubble',group:'block',content:'block+',defining:true,parseHTML(){return [{tag:'div[data-writing-bubble]'}]},renderHTML(){return ['div',{'data-writing-bubble':'true',style:BUBBLE_STYLE},0]}});
export function editorExtensions(layout=false){return [...(layout?flowExtensions():[]),StarterKit.configure({heading:{levels:[1,2,3]},link:{openOnClick:false}}),WritingImage,WritingImageRow,WritingEmbed,WritingBubble,TextAlign.configure({types:['heading','paragraph']}),TableKit]}
export function embedNode(url){const pasted=iframeSource(url);if(pasted)return {type:'writingEmbed',attrs:{kind:'video',src:pasted}};try{const u=new URL(url);if(['youtube.com','www.youtube.com','youtu.be'].includes(u.hostname)){const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||/^\/(?:shorts|embed)\/([^/]+)/.exec(u.pathname)?.[1];if(/^[\w-]{11}$/.test(id||''))return {type:'writingEmbed',attrs:{kind:'video',src:'https://www.youtube.com/embed/'+id}}}if(u.hostname==='superspl.at')return {type:'writingEmbed',attrs:{kind:'video',src:u.href}};if(/\.(mp4|mov|webm|m4v)$/i.test(u.pathname))return {type:'writingEmbed',attrs:{kind:'media',html:'<video controls playsinline preload="metadata" src="'+escape(u.href)+'"></video>'}};if(['vimeo.com','www.vimeo.com'].includes(u.hostname)){const id=/^\/(\d+)/.exec(u.pathname)?.[1];if(id)return {type:'writingEmbed',attrs:{kind:'video',src:'https://player.vimeo.com/video/'+id}}}if(['x.com','www.x.com','twitter.com','www.twitter.com'].includes(u.hostname)&&/^\/[\w]+\/status\/\d+/.test(u.pathname))return {type:'writingEmbed',attrs:{kind:'tweet',html:'<blockquote class="twitter-tweet"><p><a href="'+escape(u.href)+'">X 게시물 보기</a></p></blockquote>'}}}catch{}return null}
export async function compressImage(file){if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size<700000)return file;const image=await createImageBitmap(file),scale=Math.min(1,2000/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);image.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,file.type==='image/png'?'image/webp':'image/jpeg',.84));return blob&&blob.size<file.size?new File([blob],file.name.replace(/\.[^.]+$/,blob.type==='image/webp'?'.webp':'.jpg'),{type:blob.type}):file}
export default function RichEditor({value='',onChange,onBusyChange,onMessage,label='내용',images=true,compact=false,disabled=false,previewStyle,publicationLayout='single',layout=false,css='',onReady}){
 const input=useRef(null),videoInput=useRef(null),filePosition=useRef(null),handler=useRef(null),pending=useRef(0),alive=useRef(true),urls=useRef(new Set()),change=useRef(onChange),message=useRef(onMessage),lastEmitted=useRef(value),[revision,setRevision]=useState(0),[videoBusy,setVideoBusy]=useState(false);change.current=onChange;message.current=onMessage;
 const [flowCSS,setFlowCSS]=useState('');useEffect(()=>{setFlowCSS(layout?scopeFlowCSS(css):'')},[layout,css]);
 const editor=useEditor({immediatelyRender:false,extensions:editorExtensions(layout),content:value||'<p></p>',editable:!disabled,editorProps:{attributes:{role:'textbox','aria-label':label,'aria-multiline':'true'},handleDrop:(view,event,moved)=>{const files=Array.from(event.dataTransfer?.files||[]).filter(f=>f.type.startsWith('image/'));if(moved||!images||!files.length)return false;event.preventDefault();handler.current?.(files,view.posAtCoords({left:event.clientX,top:event.clientY})?.pos);return true},handlePaste:(view,event)=>{const source=iframeSource(event.clipboardData?.getData('text/plain'));if(images&&source){event.preventDefault();view.dispatch(view.state.tr.replaceSelectionWith(view.state.schema.nodes.writingEmbed.create({kind:'video',src:source})).scrollIntoView());return true}const files=Array.from(event.clipboardData?.files||[]).filter(f=>f.type.startsWith('image/'));if(!images||!files.length)return false;event.preventDefault();handler.current?.(files);return true}},onTransaction:({transaction})=>{if(filePosition.current)filePosition.current=filePosition.current.map(transaction.mapping)},onUpdate:({editor})=>{const html=storedHTML(editor.getHTML());lastEmitted.current=html;change.current?.(html,...(layout?[css]:[]));setRevision(n=>n+1)},onSelectionUpdate:()=>setRevision(n=>n+1)});
 useEffect(()=>{if(editor)onReady?.(async()=>({body:storedHTML(editor.getHTML()),css,canvas:layout}))},[editor,css]);
 useEffect(()=>{if(!editor||value===lastEmitted.current||pending.current||editor.view.composing)return;lastEmitted.current=value;if(value!==storedHTML(editor.getHTML()))editor.commands.setContent(value||'<p></p>',{emitUpdate:false})},[editor,value]);
 useEffect(()=>{editor?.setEditable(!disabled,false)},[editor,disabled]);useEffect(()=>{alive.current=true;return()=>{alive.current=false;urls.current.forEach(u=>URL.revokeObjectURL(u))}},[]);
 function report(text){message.current?.(text)}
 function setPending(delta){pending.current+=delta;activeUploads+=delta;window.dispatchEvent(new Event('rich-upload'));if(alive.current){onBusyChange?.(pending.current>0);setRevision(n=>n+1)}}
 async function upload(files,pos){if(!editor||disabled)return;if(files.length>8||files.some(f=>!/^image\/(jpeg|png|webp|gif|avif)$/.test(f.type))){report('한 번에 JPG, PNG, WebP, GIF, AVIF 사진 8개까지 선택해 주세요.');return}const ids=files.map(()=>crypto.randomUUID()),previews=files.map(f=>{const u=URL.createObjectURL(f);urls.current.add(u);return u});const imageNodes=files.map((f,i)=>({type:'writingImage',attrs:{src:'',alt:f.name,uploadId:ids[i],previewSrc:previews[i]}})),content=[];for(let i=0;i<imageNodes.length;i+=2)content.push(imageNodes[i+1]?{type:'writingImageRow',content:[imageNodes[i],imageNodes[i+1]]}:imageNodes[i]);content.push({type:'paragraph'});editor.chain().focus().insertContentAt(pos??editor.state.selection.from,content).run();setPending(files.length);report('사진을 업로드하고 있습니다.');
  const work=async()=>{try{const selected=await Promise.all(files.map(compressImage));if(selected.reduce((n,f)=>n+f.size,0)>3*1024*1024)throw Error('사진은 한 번에 합계 3MB까지입니다. 몇 장씩 나누어 넣어 주세요.');const form=new FormData();selected.forEach(f=>form.append('files',f));const r=await fetch('/api/writing-media',{method:'POST',body:form}),data=await r.json();if(!r.ok)throw Error(data.error);if(editor.isDestroyed)return;const tr=editor.state.tr;editor.state.doc.descendants((node,position)=>{const i=ids.indexOf(node.attrs.uploadId);if(i>=0)tr.setNodeMarkup(position,undefined,{...node.attrs,src:data.items[i].src,uploadId:null})});editor.view.dispatch(tr);change.current?.(storedHTML(editor.getHTML()));report(files.length>1?'사진을 업로드했습니다. 두 장씩 나란히 배치했습니다. 끌거나 ↑↓ 버튼으로 위치를 바꿀 수 있습니다.':'사진을 업로드했습니다. 끌거나 ↑↓ 버튼으로 위치를 바꿀 수 있습니다.')}catch(error){if(!editor.isDestroyed){const remove=[];editor.state.doc.descendants((node,position)=>{if(ids.includes(node.attrs.uploadId))remove.push([position,node.nodeSize])});const tr=editor.state.tr;remove.reverse().forEach(([p,size])=>tr.delete(p,p+size));editor.view.dispatch(tr)}report(error.message)}finally{setPending(-files.length)}};uploadQueue=uploadQueue.then(work,work);
 }
 async function uploadVideo(file){
  const types={'mp4':'video/mp4','webm':'video/webm','mov':'video/quicktime','m4v':'video/x-m4v'},extension=file.name.split('.').pop()?.toLowerCase(),contentType=types[extension];
  if(!contentType||file.type&&file.type!==contentType){report('MP4, WebM, MOV, M4V 영상 파일을 선택해 주세요.');return}
  if(file.size>500*1024*1024){report('영상은 한 개당 500MB 이하로 올려 주세요.');return}
  if(!editor||disabled)return;
  setVideoBusy(true);setPending(1);report('영상 업로드를 준비하고 있습니다.');
  try{
   const blob=await uploadBlob('writing-videos/'+crypto.randomUUID()+'.'+extension,file,{access:'public',handleUploadUrl:'/api/writing-video',multipart:true,contentType,onUploadProgress:({percentage})=>report('영상 업로드 중: '+Math.round(percentage)+'%')});
   let pos;try{pos=filePosition.current?.resolve(editor.state.doc).from}catch{filePosition.current=null;throw Error('영상은 업로드됐지만 편집 위치가 바뀌었습니다. 본문에 영상 주소를 다시 넣어 주세요: '+blob.url)}if(!Number.isInteger(pos))throw Error('영상은 업로드됐지만 편집 위치를 찾지 못했습니다. 본문에 영상 주소를 다시 넣어 주세요: '+blob.url)
   filePosition.current=null;
   if(editor.isDestroyed)return;
   const node=embedNode(blob.url);if(!node)throw Error('영상은 업로드됐지만 주소를 본문에 넣지 못했습니다: '+blob.url);
   editor.chain().focus().insertContentAt(pos,[node,{type:'paragraph'}]).run();
   report('영상을 업로드해 본문에 넣었습니다.');
  }catch(error){report(error.message||'영상을 업로드하지 못했습니다.')}finally{filePosition.current=null;setVideoBusy(false);setPending(-1)}
 }
 handler.current=upload;
 useEffect(()=>{if(!editor)return;editor.storage.richEditorUpload={begin:()=>setPending(1),end:()=>setPending(-1),report};return()=>{delete editor.storage.richEditorUpload}},[editor]);
 if(!editor)return <p className="muted">편집기를 준비하는 중…</p>;
 const run=fn=>{fn(editor.chain().focus()).run();setRevision(n=>n+1)};
 function link(){const url=window.prompt('연결할 주소',editor.getAttributes('link').href||'');if(url===null)return;if(!url.trim())return run(c=>c.unsetLink());if(!/^(https?:\/\/|mailto:)/i.test(url))return report('https://로 시작하는 주소를 입력해 주세요.');run(c=>c.extendMarkRange('link').setLink({href:url.trim()}))}
 function embed(){const url=window.prompt('YouTube, Vimeo, X 주소 또는 영상 삽입 코드');if(!url)return;const node=embedNode(url.trim());if(node)run(c=>c.insertContent([node,{type:'paragraph'}]));else report('YouTube, Vimeo, X 게시물 주소를 확인해 주세요.')}
 const style=editor.isActive('heading',{level:1})?'h1':editor.isActive('heading',{level:2})?'h2':editor.isActive('heading',{level:3})?'h3':'p';
 return <div className={'rich-editor'+(compact?' compact':'')+(layout?' writing-flow':'')+' publication-layout-'+publicationLayout} style={previewStyle} data-revision={revision}><div className="rich-toolbar" role="toolbar" aria-label={label+' 서식'}><select aria-label="문단 스타일" value={style} disabled={disabled} onChange={e=>run(c=>e.target.value==='p'?c.setParagraph():c.setHeading({level:Number(e.target.value.slice(1))}))}><option value="p">본문</option><option value="h1">큰 제목</option><option value="h2">제목</option><option value="h3">작은 제목</option></select>{[['굵게','B','bold',c=>c.toggleBold()],['기울임','I','italic',c=>c.toggleItalic()],['밑줄','U','underline',c=>c.toggleUnderline()],['취소선','S','strike',c=>c.toggleStrike()]].map(([name,text,mark,fn])=><button key={mark} type="button" aria-label={name} aria-pressed={editor.isActive(mark)} disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>run(fn)}><span className={'format-'+mark}>{text}</span></button>)}<button type="button" disabled={disabled} onClick={()=>run(c=>c.setTextAlign('left'))}>왼쪽</button><button type="button" disabled={disabled} onClick={()=>run(c=>c.setTextAlign('center'))}>가운데</button><button type="button" disabled={disabled} onClick={()=>run(c=>c.toggleBulletList())}>• 목록</button><button type="button" disabled={disabled} onClick={()=>run(c=>c.toggleOrderedList())}>1. 목록</button><button type="button" disabled={disabled} onClick={link}>링크</button><button type="button" disabled={disabled} onClick={()=>run(c=>c.toggleBlockquote())}>인용</button><button type="button" aria-label="구분선 넣기" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>run(c=>c.setHorizontalRule())}>구분선</button><button type="button" disabled={disabled} aria-pressed={editor.isActive('writingBubble')} onMouseDown={e=>e.preventDefault()} onClick={()=>run(c=>c.toggleWrap('writingBubble'))}>말풍선</button>{images&&<><button type="button" disabled={disabled} onMouseDown={e=>e.preventDefault()} onClick={()=>{filePosition.current=editor.state.selection.getBookmark();input.current?.click()}}>사진 넣기</button><button type="button" disabled={disabled||videoBusy} onMouseDown={e=>e.preventDefault()} onClick={()=>{filePosition.current=editor.state.selection.getBookmark();videoInput.current?.click()}}>{videoBusy?'영상 업로드 중…':'영상 파일 업로드'}</button><button type="button" disabled={disabled} onClick={embed}>영상 링크·X</button></>}{layout&&<select aria-label="열 추가" defaultValue="" disabled={disabled} onChange={e=>{run(c=>c.insertContent(columnContent(Number(e.target.value))));e.target.value=''}}><option value="" disabled>열 추가</option><option value="2">2열</option><option value="3">3열</option></select>}<button type="button" aria-label="실행 취소" disabled={disabled||!editor.can().undo()} onClick={()=>run(c=>c.undo())}>↶</button><button type="button" aria-label="다시 실행" disabled={disabled||!editor.can().redo()} onClick={()=>run(c=>c.redo())}>↷</button></div>{flowCSS&&<style>{flowCSS}</style>}<EditorContent editor={editor}/>{images&&<><input hidden ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';if(files.length){let pos;try{pos=filePosition.current?.resolve(editor.state.doc).from}catch{filePosition.current=null;report('사진을 넣을 위치를 다시 클릭한 뒤 선택해 주세요.');return}filePosition.current=null;upload(files,pos)}}}/><input hidden ref={videoInput} type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v" disabled={videoBusy} onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)uploadVideo(file)}}/></>}</div>
}

