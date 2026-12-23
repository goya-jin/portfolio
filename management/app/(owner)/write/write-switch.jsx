'use client';
import {useState} from 'react';
import Writer from './writer';
import ArticleWriter from './article-writer';
export default function WriteSwitch(){
 const [mode,setMode]=useState('article');
 return <><nav className="toolbar" aria-label="Writing 편집기"><button type="button" aria-pressed={mode==='article'} onClick={()=>setMode('article')}>한영 병렬 편집 · 새 CMS</button><button type="button" aria-pressed={mode==='legacy'} onClick={()=>setMode('legacy')}>기존 게시물 편집</button></nav>
 {mode==='article'?<ArticleWriter/>:<Writer/>}</>;
}
