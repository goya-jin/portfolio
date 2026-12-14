'use client';
import {useEffect,useState} from 'react';
export default function Shares(){
 const [links,setLinks]=useState([]),[label,setLabel]=useState(''),[url,setUrl]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function refresh(){try{const r=await fetch('/api/share-links',{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);setLinks(d.links)}catch(e){setError(e.message)}}
 useEffect(()=>{refresh()},[]);
 async function change(method,body){setBusy(true);setError('');try{const r=await fetch('/api/share-links',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),d=await r.json();if(!r.ok)throw Error(d.error);if(d.url){setUrl(d.url);setLabel('')}await refresh()}catch(e){setError(e.message)}finally{setBusy(false)}}
 return <><p>공유 링크만 회수할 수 있습니다. 기존 공개 GitHub Pages 주소와 공개 이미지 파일은 계속 접근 가능합니다. 링크는 생성 시 한 번 표시됩니다. 공개 저장소에는 링크 검증용 해시와 이름만 저장되므로 이름에 개인 정보를 넣지 마세요.</p><form onSubmit={e=>{e.preventDefault();change('POST',{label})}}><label>공유 이름<input value={label} maxLength={100} required onChange={e=>setLabel(e.target.value)} placeholder="Portfolio share 02"/></label><button disabled={busy}>새 링크 발급</button></form>{url&&<div className="notice"><p>새 링크 (복사하여 보관하세요)</p><input readOnly value={url} onFocus={e=>e.target.select()}/><button onClick={()=>navigator.clipboard.writeText(url).catch(()=>setError('링크를 직접 복사해 주세요.'))}>복사</button></div>}{error&&<p role="alert">{error}</p>}<hr/>{links.map(link=><div key={link.id} className="credit"><strong>{link.label}</strong><p>{link.revokedAt?'회수됨':'활성'} · {new Date(link.createdAt).toLocaleDateString('ko-KR')}</p>{!link.revokedAt&&<button disabled={busy} onClick={()=>{if(confirm('이 공유 링크를 회수할까요?'))change('PATCH',{id:link.id})}}>링크 회수</button>}</div>)}</>
}
