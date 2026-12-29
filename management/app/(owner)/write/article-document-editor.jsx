'use client';
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {EditorContent,NodeViewWrapper,ReactNodeViewRenderer,useEditor} from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {NodeSelection} from '@tiptap/pm/state';
import {ArticleParagraph,ArticleMedia,ArticleIds,blocksToDocument,documentToBlocks,insertMediaAtCursor} from '../../../lib/article-document.mjs';
import {FONT_SIZES,FONT_WEIGHTS} from '../../../lib/article-typography.mjs';
import {mediaKind,safeSourceLink,normalizeMedia,moveBlock} from '../../../lib/article-model.mjs';
import ArticleImage from './article-image';
import VideoPosterSettings from './video-poster-settings';
import {photoFallback} from '../../../lib/article-photo-source.mjs';
import {selectArticleMedia,isImageFile} from '../../../lib/article-image-upload.mjs';
const Context=createContext(null);
function Photo({item,resolveMedia,localPhoto,localPoster,sandboxMode}){
 const kind=mediaKind(item.src),src=resolveMedia(item.src);
 return kind==='image'?<ArticleImage item={item} resolveMedia={resolveMedia} localPhoto={localPhoto} sandboxMode={sandboxMode}/>:kind==='video'?<video src={src||undefined} poster={item.poster?(localPoster||(!sandboxMode&&photoFallback(item.poster))||resolveMedia(item.poster)):undefined} controls preload="metadata" playsInline/>:<span>영상 링크 · {item.src}</span>;
}
function MediaNode({node,selected,updateAttributes,deleteNode,editor}){
 const ctx=useContext(Context),b=node.attrs.data, [settings,setSettings]=useState(!b.items.length),[query,setQuery]=useState(''),[catalog,setCatalog]=useState(null);
 const patch=changes=>updateAttributes({data:{...b,...changes}}),itemPatch=(i,changes)=>patch({items:b.items.map(j=>j.id===i.id?{...j,...changes}:j)});
 const attach=async e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';if(f)await ctx.upload(b.id,f)};
 return <NodeViewWrapper className={'document-media '+(selected?'is-selected':'')} contentEditable={false}>
  <div className="document-media-visual" style={{width:b.width+'%',margin:b.align==='center'?'0 auto':b.align==='right'?'0 0 0 auto':'0 auto 0 0'}}>
   <div className="document-media-grid" style={{gridTemplateColumns:'repeat('+b.columns+',minmax(0,1fr))',gap:b.gap}}>{b.items.map(i=><div key={i.id}><Photo item={i} resolveMedia={ctx.resolveMedia} localPhoto={ctx.localPhotos?.[i.src]} localPoster={ctx.localPhotos?.[i.poster]} sandboxMode={ctx.sandboxMode}/>{(i.sourceName||safeSourceLink(i.sourceUrl))&&<small className="document-attribution">{i.sourceUrl?'출처: ':''}{i.sourceName||'원문'}</small>}</div>)}</div>
   {b.items.length>0&&<input className="document-caption" aria-label="한국어 미디어 캡션" placeholder="캡션 추가" value={b.koCaption} onChange={e=>patch({koCaption:e.target.value})} disabled={!editor.isEditable}/>}
  </div>
  <div className="document-media-actions"><span data-drag-handle="" title="드래그하여 미디어 이동" className="document-drag">⠿</span><button type="button" onClick={()=>setSettings(!settings)} aria-expanded={settings}>미디어 · 출처 설정</button></div>
  {ctx.uploadStatus?.[b.id]&&<p role="status" className={'article-upload-status '+ctx.uploadStatus[b.id].state}>{ctx.uploadStatus[b.id].message}</p>}
  {(settings||!b.items.length)&&<div className="document-media-settings">
   {b.items.map((i,index)=><div className="document-item-settings" key={i.id}>
    <div className="article-controls"><small>미디어 {index+1}</small><button type="button" disabled={!index} onClick={()=>patch({items:moveBlock(b.items,i.id,-1)})}>↑</button><button type="button" disabled={index===b.items.length-1} onClick={()=>patch({items:moveBlock(b.items,i.id,1)})}>↓</button><button type="button" onClick={()=>{if(confirm('이 미디어 참조를 제거할까요? 파일은 삭제되지 않습니다.'))patch({items:b.items.filter(j=>j.id!==i.id)})}}>참조 제거</button></div>
    <div className="article-pair"><label>주석 또는 출처<input value={i.sourceName||''} onChange={e=>itemPatch(i,{sourceName:e.target.value})}/></label><label>출처 링크<input type="url" value={i.sourceUrl||''} placeholder="https://…" onChange={e=>itemPatch(i,{sourceUrl:e.target.value})}/>{i.sourceUrl&&!safeSourceLink(i.sourceUrl)&&<small>http 또는 https 주소를 입력하세요.</small>}</label></div>
    <label>대체 텍스트<input value={i.alt} onChange={e=>itemPatch(i,{alt:e.target.value})}/></label>
    {mediaKind(i.src)==='video'&&<VideoPosterSettings item={i} disabled={!ctx.writable||ctx.busy} generate={source=>ctx.generatePoster(b.id,i.id,source)} upload={f=>ctx.upload(b.id,f,i.id)} choose={src=>ctx.choosePoster(b.id,i.id,src)} catalog={ctx.catalog} resolveMedia={ctx.resolveMedia} sandboxMode={ctx.sandboxMode}/>}
   </div>)}
   <div className="article-controls"><label>사진·영상 추가<input type="file" accept="image/*,video/*" disabled={!ctx.writable||ctx.busy} onChange={attach}/></label><button type="button" onClick={async()=>{try{setCatalog(await ctx.catalog())}catch(e){ctx.report(e.message)}}}>기존 미디어 재사용</button>{!ctx.sandboxMode&&<button type="button" onClick={()=>{const url=normalizeMedia(prompt('사진 또는 영상 URL'));if(url)ctx.append(b.id,url);else ctx.report('지원하지 않는 미디어 URL입니다.')}}>URL 추가</button>}</div>
   {catalog&&<div className="article-catalog"><input aria-label="미디어 검색" placeholder="파일 검색" value={query} onChange={e=>setQuery(e.target.value)}/>{selectArticleMedia(catalog,query).map(i=><div className="document-catalog-item" key={i.src}>{i.src.startsWith('assets/writing/shared/')&&mediaKind(i.src)==='image'&&<ArticleImage item={i} resolveMedia={ctx.resolveMedia} localPhoto={ctx.localPhotos?.[i.src]} sandboxMode={ctx.sandboxMode}/>}<button type="button" onClick={()=>{if(ctx.append(b.id,i.src)!==false)setCatalog(null)}}>{i.name}</button></div>)}</div>}
   <div className="article-controls"><label>너비 %<input type="number" min={10} max={100} value={b.width} onChange={e=>patch({width:Number(e.target.value)})}/></label><label>정렬<select value={b.align} onChange={e=>patch({align:e.target.value})}><option value="left">왼쪽</option><option value="center">가운데</option><option value="right">오른쪽</option></select></label><label>열<select value={b.columns} onChange={e=>patch({columns:Number(e.target.value)})}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label><label>간격 px<input type="number" min={0} max={48} value={b.gap} onChange={e=>patch({gap:Number(e.target.value)})}/></label><label>사진 클릭 링크<input value={b.href} onChange={e=>patch({href:e.target.value})}/></label></div>
   <button type="button" onClick={()=>{if(confirm('미디어 블록을 제거할까요? 영어 게시본과 업로드 파일은 발행 전까지 유지됩니다.'))deleteNode()}}>미디어 블록 삭제</button>
  </div>}
 </NodeViewWrapper>
}
const MediaExtension=ArticleMedia.extend({addNodeView(){return ReactNodeViewRenderer(MediaNode)}});
export default function ArticleDocumentEditor(props){
 const latest=useRef(props),editorRef=useRef(null);latest.current=props;
 const last=useRef(props.blocks),fileInput=useRef(null),uploading=useRef(false),syncing=useRef(false),[selectedStyle,setStyle]=useState('paragraph'),[selectedType,setType]=useState({fontSize:null,fontWeight:null});
 const emit=editor=>{const blocks=documentToBlocks(editor.getJSON(),last.current);last.current=blocks;latest.current.onBlocks(blocks)};
 const editor=useEditor({
  immediatelyRender:false,
  extensions:[StarterKit.configure({paragraph:false,heading:false,blockquote:false,codeBlock:false,bulletList:false,orderedList:false,listItem:false,horizontalRule:false,strike:false,underline:false,link:{openOnClick:false}}),ArticleParagraph,MediaExtension,ArticleIds],
  content:blocksToDocument(props.blocks),editable:!props.busy,
  editorProps:{attributes:{class:'article-document-content','aria-label':'한국어 문서 본문',role:'textbox','aria-multiline':'true'},
   handlePaste(view,event){const file=Array.from(event.clipboardData?.files||[]).find(f=>isImageFile(f)||f.type.startsWith('video/'));if(!file)return false;event.preventDefault();insertFile(file);return true},
   handleDrop(view,event,_slice,moved){if(moved)return false;const file=Array.from(event.dataTransfer?.files||[]).find(f=>isImageFile(f)||f.type.startsWith('video/'));if(!file)return false;event.preventDefault();const at=view.posAtCoords({left:event.clientX,top:event.clientY});if(at)editorRef.current?.commands.setTextSelection(at.pos);insertFile(file);return true}},
  onUpdate:({editor})=>{if(!syncing.current)emit(editor);syncType(editor)},onSelectionUpdate:({editor})=>syncType(editor)
 });
 function syncType(e){const a=e.getAttributes('paragraph');setStyle(a.style||'paragraph');setType({fontSize:a.fontSize??null,fontWeight:a.fontWeight??null})}
 editorRef.current=editor;
 function insertEmpty(){
  const editor=editorRef.current;
  if(!editor||latest.current.busy)return null;
  const inserted=insertMediaAtCursor(editor);editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc,inserted.position)));editor.commands.focus(undefined,{scrollIntoView:false});return inserted.id;
 }
 async function insertFile(file){
  if(!file||!editorRef.current||uploading.current||latest.current.busy||!latest.current.writable)return;
  uploading.current=true;try{const id=insertEmpty();if(id)await latest.current.upload(id,file)}finally{uploading.current=false}
 }
 useEffect(()=>{if(editor)editor.setEditable(!props.busy,false)},[editor,props.busy]);
 useLayoutEffect(()=>{
  if(!editor||JSON.stringify(last.current)===JSON.stringify(props.blocks))return;
  const before=editor.getJSON(),next=blocksToDocument(props.blocks);
  last.current=props.blocks;
  // Uploads change only node attributes. Preserve the current cursor and history instead of resetting the document.
  syncing.current=true;try{
  if(before.content.length===next.content.length&&before.content.every((n,i)=>n.type===next.content[i].type&&n.attrs.id===next.content[i].attrs.id&&JSON.stringify(n.content||[])===JSON.stringify(next.content[i].content||[]))){
   const tr=editor.state.tr;let i=0;editor.state.doc.forEach((n,pos)=>{const attrs=next.content[i++].attrs;if(JSON.stringify(n.attrs)!==JSON.stringify(attrs))tr.setNodeMarkup(pos,undefined,attrs)});
   if(tr.docChanged)editor.view.dispatch(tr);
  }else editor.commands.setContent(next,{emitUpdate:false});
  }finally{syncing.current=false}
 },[editor,props.blocks]);
 const mark=name=>{if(!editor)return;const chain=editor.chain().focus(undefined,{scrollIntoView:false});const on=editor.isActive(name);chain.unsetAllMarks();if(!on)chain.setMark(name);chain.run()};
 return <Context.Provider value={props}><div className="document-authoring">
  <div className="document-toolbar" aria-label="문서 편집 도구">
   <button type="button" disabled={!editor||props.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>mark('bold')}><b>B</b></button><button type="button" disabled={!editor||props.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>mark('italic')}><i>I</i></button>
   <button type="button" disabled={!editor||props.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>mark('code')}>코드</button>
   <button type="button" disabled={!editor||props.busy} onMouseDown={e=>e.preventDefault()} onClick={()=>{const url=safeSourceLink(prompt('링크 주소'));if(url)editor.chain().focus(undefined,{scrollIntoView:false}).unsetAllMarks().setLink({href:url}).run()}}>링크</button>
   <select aria-label="문단 서식" value={selectedStyle} disabled={!editor||props.busy} onChange={e=>{editor.chain().focus(undefined,{scrollIntoView:false}).updateAttributes('paragraph',{style:e.target.value}).run();setStyle(e.target.value)}}><option value="paragraph">본문</option><option value="heading">제목</option><option value="quote">인용</option><option value="code">코드 블록</option><option value="list">목록</option></select>
   <select aria-label="선택 문단 크기" value={selectedType.fontSize??''} disabled={!editor||props.busy} onChange={e=>{const value=e.target.value?Number(e.target.value):null;editor.chain().focus(undefined,{scrollIntoView:false}).updateAttributes('paragraph',{fontSize:value}).run();setType(t=>({...t,fontSize:value}))}}><option value="">크기 · 기본</option>{FONT_SIZES.map(n=><option key={n} value={n}>{n}px</option>)}</select>
   <select aria-label="선택 문단 굵기" value={selectedType.fontWeight??''} disabled={!editor||props.busy} onChange={e=>{const value=e.target.value?Number(e.target.value):null;editor.chain().focus(undefined,{scrollIntoView:false}).updateAttributes('paragraph',{fontWeight:value}).run();setType(t=>({...t,fontWeight:value}))}}><option value="">굵기 · 기본</option>{FONT_WEIGHTS.map(n=><option key={n} value={n}>{n}</option>)}</select>
   <button type="button" onMouseDown={e=>e.preventDefault()} disabled={!editor||!props.writable||props.busy} onClick={()=>fileInput.current?.click()}>＋ 사진·영상</button>
   <button type="button" onMouseDown={e=>e.preventDefault()} disabled={!editor||props.busy} onClick={insertEmpty}>미디어 블록</button>
   <button type="button" onMouseDown={e=>e.preventDefault()} disabled={!editor||props.busy} onClick={()=>editor.chain().focus(undefined,{scrollIntoView:false}).undo().run()}>↶</button><button type="button" onMouseDown={e=>e.preventDefault()} disabled={!editor||props.busy} onClick={()=>editor.chain().focus(undefined,{scrollIntoView:false}).redo().run()}>↷</button>
  </div>
  <input ref={fileInput} type="file" hidden accept="image/*,video/*" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';insertFile(f)}}/>
  <EditorContent editor={editor}/>
  <p className="document-short-hint">Enter로 문단을 나누고, 원하는 위치에서 사진·영상을 추가하거나 파일을 끌어다 놓으세요.</p>
 </div></Context.Provider>
}
