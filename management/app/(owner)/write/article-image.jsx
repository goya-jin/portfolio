'use client';
import {useEffect,useState} from 'react';
import {photoFallback} from '../../../lib/article-photo-source.mjs';
// Eager loading is intentional inside the editor. New images use a local object URL
// until the immutable GitHub copy is available; only failed reads use the owner API.
export default function ArticleImage({item,resolveMedia,localPhoto,sandboxMode=false}){
 const primary=resolveMedia(item.src),fallback=sandboxMode?'':photoFallback(item.src);
 const urls=[...new Set([localPhoto,primary,fallback].filter(Boolean))];
 return <PhotoAttempt key={urls.join('|')} urls={urls} alt={item.alt||''}/>;
}
function PhotoAttempt({urls,alt}){
 const [index,setIndex]=useState(0),[loaded,setLoaded]=useState(false);
 const src=urls[index];
 useEffect(()=>{
  if(!src||loaded||index>=urls.length-1)return;
  const timeout=setTimeout(()=>setIndex(i=>i===index?i+1:i),5000);
  return ()=>clearTimeout(timeout);
 },[src,loaded,index,urls.length]);
 if(!src)return <div role="status" className="article-photo-error">사진을 표시하지 못했습니다. 원본 파일은 보존됩니다. <button type="button" onClick={()=>{setLoaded(false);setIndex(0)}}>다시 불러오기</button></div>;
 return <img key={src} src={src} alt={alt} loading="eager" draggable={false} onLoad={()=>setLoaded(true)} onError={()=>{setLoaded(false);setIndex(i=>i===index?i+1:i)}}/>;
}
