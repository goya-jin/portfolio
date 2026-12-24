'use client';
import {useState} from 'react';
import {BASE_TYPOGRAPHY,NEW_TYPOGRAPHY,FONT_SIZES,FONT_WEIGHTS,LINE_HEIGHTS} from '../../../lib/article-typography.mjs';
import {legacyPreviewHTML} from '../../../lib/legacy-writing-preview.mjs';
export default function LegacyPreview({post}){
 const [typography,setTypography]=useState({...NEW_TYPOGRAPHY}),[overrides,setOverrides]=useState({}),[selected,setSelected]=useState('1'),[mobile,setMobile]=useState(false),[original,setOriginal]=useState(false);
 const block=overrides[selected]||{};
 const change=(k,v)=>setTypography(s=>({...s,[k]:Number(v)}));
 const changeBlock=(k,v)=>setOverrides(s=>({...s,[selected]:{...s[selected],[k]:v===''?null:Number(v)}}));
 const html=legacyPreviewHTML(post,{typography:original?BASE_TYPOGRAPHY:typography,overrides:original?{}:overrides,count:post.blocks.length});
 return <section className="legacy-preview">
 <p>{post.counts.images}개 이미지 · {post.counts.embeds}개 영상 삽입 · {post.counts.quotes}개 트윗 인용 · {post.counts.sourceNotes}개 출처</p>
 <div className="article-controls"><button aria-pressed={original} onClick={()=>setOriginal(true)}>기존 스타일</button><button aria-pressed={!original} onClick={()=>setOriginal(false)}>개선 스타일</button><button aria-pressed={!mobile} onClick={()=>setMobile(false)}>PC</button><button aria-pressed={mobile} onClick={()=>setMobile(true)}>모바일</button></div>
 <fieldset disabled={original} className="article-fields">
 <div className="article-controls article-typography-tools">
 <label>글자 크기<select aria-label="기존 글 기본 크기" value={typography.fontSize} onChange={e=>change('fontSize',e.target.value)}>{FONT_SIZES.map(n=><option key={n} value={n}>{n}px</option>)}</select></label>
 <label>굵기<select aria-label="기존 글 기본 굵기" value={typography.fontWeight} onChange={e=>change('fontWeight',e.target.value)}>{FONT_WEIGHTS.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
 <label>행간<select aria-label="기존 글 행간" value={typography.lineHeight} onChange={e=>change('lineHeight',e.target.value)}>{LINE_HEIGHTS.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
 </div>
 <div className="article-controls article-typography-tools">
 <label style={{maxWidth:'100%'}}>문단/블록<select aria-label="기존 글 문단 선택" style={{maxWidth:'min(550px, 85vw)'}} value={selected} onChange={e=>setSelected(e.target.value)}>{post.blocks.map(b=><option key={b.index} value={b.index}>{b.index}. {b.tag} · {b.label}</option>)}</select></label>
 <label>문단 크기<select aria-label="기존 글 문단 크기" value={block.fontSize??''} onChange={e=>changeBlock('fontSize',e.target.value)}><option value="">기본</option>{FONT_SIZES.map(n=><option key={n} value={n}>{n}px</option>)}</select></label>
 <label>문단 굵기<select aria-label="기존 글 문단 굵기" value={block.fontWeight??''} onChange={e=>changeBlock('fontWeight',e.target.value)}><option value="">기본</option>{FONT_WEIGHTS.map(n=><option key={n} value={n}>{n}</option>)}</select></label>
 <button onClick={()=>{setTypography({...NEW_TYPOGRAPHY});setOverrides({})}}>초기화</button>
 </div>
 </fieldset>
 <div className={'article-preview-viewport '+(mobile?'mobile':'desktop')}><iframe title="기존 Writing 원본 및 스타일 미리보기" sandbox="" srcDoc={html}/></div>
 <small>원본 제목·본문·이미지 경로·출처·삽입 링크는 변경하지 않습니다. 영상과 트윗은 외부 재생 및 스크립트 호출을 막아 원본 HTML의 정적 형태만 표시합니다. 설정은 이 화면에서만 비교하며 실제 발행하지 않습니다.</small>
 </section>
}
