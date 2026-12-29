'use client';
import {useState} from 'react';
import {mediaKind} from '../../../lib/article-model.mjs';
import {selectArticleMedia} from '../../../lib/article-image-upload.mjs';
import ArticleImage from './article-image';
export default function VideoPosterSettings({item,disabled,generate,upload,choose,catalog,resolveMedia,sandboxMode}){
 const [images,setImages]=useState(null),[query,setQuery]=useState(''),[error,setError]=useState('');
 async function browse(){try{setError('');setImages((await catalog()).filter(i=>mediaKind(i.src)==='image'))}catch(e){setError(e.message)}}
 return <div className="video-poster-settings">
  <strong>영상 썸네일</strong>
  <small>{item.poster?'포스터 지정됨':'첫 프레임 미지정 · 직접 생성할 수 있습니다.'}</small>
  <div className="article-controls">
   <button type="button" disabled={disabled} onClick={()=>generate()}>첫 프레임으로 지정</button>
   <label>포스터 이미지 선택<input type="file" accept="image/*" disabled={disabled} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)upload(f)}}/></label>
   <button type="button" disabled={disabled} onClick={browse}>기존 사진 선택</button>
   <label>원본 영상에서 추출<input type="file" accept="video/*" disabled={disabled} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)generate(f)}}/></label>
  </div>
  {error&&<p role="status" className="article-upload-status error">{error}</p>}
  {images&&<div className="article-catalog"><div className="article-controls"><input aria-label="포스터 사진 검색" value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" onClick={()=>setImages(null)}>닫기</button></div>
   {selectArticleMedia(images,query).map(i=><div key={i.src} className="document-catalog-item">{i.src.startsWith('assets/writing/shared/')&&<ArticleImage item={i} resolveMedia={resolveMedia} sandboxMode={sandboxMode}/>}<button type="button" disabled={disabled} onClick={()=>{if(choose(i.src)!==false)setImages(null)}}>{i.name}</button></div>)}
  </div>}
 </div>
}
