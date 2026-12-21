'use client';
import {useEffect,useRef,useState,useMemo} from 'react';

const PUBLIC='https://goya-jin.github.io/portfolio/';
const STORAGE='portfolio-profile-owned-links-v1';
const defaultProfile=c=>({order:c.cards.map(x=>x.id),featured:c.cards.map(x=>x.id),hidden:[]});
function currentProfile(profile,c){
 if(!profile)return defaultProfile(c);
 const ids=c.cards.map(x=>x.id),paths=c.projects.map(x=>x.path),order=[...new Set((profile.order||[]).filter(x=>ids.includes(x)))];
 return {order:[...order,...ids.filter(x=>!order.includes(x))],featured:(profile.featured||[]).filter(x=>ids.includes(x)),hidden:(profile.hidden||[]).filter(x=>paths.includes(x))};
}
function Icon({name}){
 const paths={desktop:<><rect x="3" y="3" width="18" height="13" rx="1"/><path d="M12 16v5M7 21h10"/></>,mobile:<><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 18h4"/></>,link:<><path d="M10 13a4 4 0 0 0 6 .4l3.5-3.5a4 4 0 0 0-5.7-5.7l-2 2M14 11a4 4 0 0 0-6-.4L4.5 14a4 4 0 0 0 5.7 5.7l2-2"/></>,copy:<><rect x="8" y="8" width="12" height="12" rx="1"/><path d="M16 8V4H4v12h4"/></>,globe:<><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>,eye:<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>};
 return <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function displayTitle(c){
 if(c.id==='lookbook_photography.html#2025')return 'AI Lookbook (2025)';
 if(c.id==='lookbook_photography.html#2023')return 'Photography Lookbook (2023)';
 return c.title;
}
function Preview({profile,mode,setMode}){
 const container=useRef(null),[width,setWidth]=useState(0),[html,setHtml]=useState(''),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const key=JSON.stringify(profile);
 useEffect(()=>{
  if(!container.current)return;const observer=new ResizeObserver(entries=>setWidth(entries[0].contentRect.width));observer.observe(container.current);return()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  const controller=new AbortController();setLoading(true);setError('');
  const timer=setTimeout(async()=>{
   try{const r=await fetch('/api/share-links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'preview',profile:JSON.parse(key)}),signal:controller.signal}),d=await r.json();if(!r.ok)throw Error(d.error);setHtml(d.html)}
   catch(e){if(!controller.signal.aborted)setError(e.message)}
   finally{if(!controller.signal.aborted)setLoading(false)}
  },400);
  return()=>{clearTimeout(timer);controller.abort()};
 },[key]);
 const frameWidth=mode==='mobile'?390:1120,scale=Math.min(1,(width||300)/frameWidth);
 const frameHeight=mode==='mobile'?844:Math.max(720,500/scale);
 function openPreview(){
  if(!html)return;
  // The larger preview stays sandboxed and cannot navigate out or track visits.
  const win=window.open('','_blank');
  if(!win){setError('팝업을 허용해 주세요.');return}
  try{
   win.opener=null;win.document.title='Portfolio draft preview';
   win.document.body.style.cssText='margin:0;background:#ddd;display:flex;justify-content:center;min-height:100vh';
   const frame=win.document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.style.cssText='border:0;background:white;height:100vh;width:'+ (mode==='mobile'?'390px':'100%');frame.srcdoc=html;win.document.body.append(frame);
  }catch{setError('미리보기 창을 열 수 없습니다.')}
 }
 return <aside className="pp-preview">
  <div className="pp-panel-title"><span>미리보기 {loading&&<small> · 업데이트 중</small>}</span><div className="pp-view-switch"><button title="PC" aria-label="PC 미리보기" aria-pressed={mode==='desktop'} onClick={()=>setMode('desktop')}><Icon name="desktop"/></button><button title="모바일" aria-label="모바일 미리보기" aria-pressed={mode==='mobile'} onClick={()=>setMode('mobile')}><Icon name="mobile"/></button></div></div>
  <div className="pp-preview-space" ref={container}>
   {error&&<p role="alert" className="pp-error">{error}</p>}
   {html?<div className="pp-frame-shell" style={{width:frameWidth*scale,height:frameHeight*scale}}><iframe title="Portfolio draft preview" sandbox="allow-scripts" srcDoc={html} style={{width:frameWidth,height:frameHeight,transform:'scale('+scale+')'}}/></div>:<div className="pp-empty">미리보기 불러오는 중…</div>}
  </div>
  <div className="pp-preview-bottom"><small>실제 포트폴리오 기준 · 방문 통계 미기록</small><button disabled={!html||loading} onClick={openPreview}><Icon name="eye"/> 새 창</button></div>
 </aside>
}

export default function PortfolioProfiles(){
 const [catalog,setCatalog]=useState(null),[links,setLinks]=useState([]),[selected,setSelected]=useState('default'),[draft,setDraft]=useState(null),[label,setLabel]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[urls,setUrls]=useState({}),[mode,setMode]=useState('desktop'),[filter,setFilter]=useState('all'),[query,setQuery]=useState('');
 const dragged=useRef(null);
 const [loading,setLoading]=useState(true);
 async function refresh(){
  setLoading(true);setError('');
  try{const r=await fetch('/api/share-links?profiles=1',{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);setCatalog(d.catalog);setLinks(d.links);setDraft(defaultProfile(d.catalog));}
  catch(e){setError(e.message)}
  finally{setLoading(false)}
 }
 useEffect(()=>{refresh();try{setUrls(JSON.parse(localStorage.getItem(STORAGE)||'{}')||{})}catch{}},[]);
 const link=links.find(x=>x.id===selected),readOnly=selected==='default'||!!link?.revokedAt;
 const baseline=useMemo(()=>catalog?currentProfile(link?.profile,catalog):null,[link,catalog]);
 const dirty=!!draft&&selected!=='default'&&(selected==='new'||label!==link?.label||JSON.stringify(draft)!==JSON.stringify(baseline));
 const ordered=draft&&catalog?draft.order.map(id=>catalog.cards.find(c=>c.id===id)).filter(Boolean):[];
 const matched=c=> (filter==='all'||c.group===filter)&&displayTitle(c).toLowerCase().includes(query.toLowerCase());
 const currentURL=selected==='default'?PUBLIC:link?.revokedAt?'':urls[selected]||'';
 function proceed(){return !busy&&(!dirty||window.confirm('저장하지 않은 변경사항을 버릴까요?'))}
 function select(id){
  if(!proceed())return;
  const item=links.find(x=>x.id===id);setSelected(id);setLabel(item?.label||'');setDraft(currentProfile(item?.profile,catalog));setNotice('');setError('');
 }
 function create(duplicate=false){
  if(busy||(!duplicate&&!proceed()))return;
  setSelected('new');setLabel(duplicate?((label||'Default').slice(0,95)+' copy'):'');setDraft(duplicate?structuredClone(draft):defaultProfile(catalog));setNotice('');setError('');
 }
 function toggle(c){
  if(readOnly||busy)return;
  setDraft(p=>{
   const on=p.featured.includes(c.id),ids=new Set(p.featured);
   if(on)ids.delete(c.id);else ids.add(c.id);
   return {...p,featured:p.order.filter(id=>ids.has(id)),hidden:on?p.hidden:p.hidden.filter(x=>x!==c.path)};
  });
 }
 function toggleArchive(path){
  if(readOnly||busy)return;
  setDraft(p=>p.hidden.includes(path)?{...p,hidden:p.hidden.filter(x=>x!==path)}:{...p,hidden:[...p.hidden,path],featured:p.featured.filter(id=>catalog.cards.find(c=>c.id===id)?.path!==path)});
 }
 function move(from,to){
  if(readOnly||busy||from===to)return;
  setDraft(p=>{
   const order=[...p.order],a=order.indexOf(from),b=order.indexOf(to);
   if(a<0||b<0)return p;
   order.splice(a,1);order.splice(b,0,from);
   return {...p,order,featured:order.filter(id=>p.featured.includes(id))};
  });
 }
 function mass(featured){
  if(readOnly||busy)return;
  setDraft(p=>({...p,featured:featured?p.order.filter(id=>!p.hidden.includes(catalog.cards.find(c=>c.id===id)?.path)):[]}));
 }
 async function mutate(method,body){
  const r=await fetch('/api/share-links',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),d=await r.json();
  if(!r.ok)throw Error(d.error||'저장에 실패했습니다.');
  return d;
 }
 function remember(id,url){
  setUrls(prev=>{const next={...prev,[id]:url};try{localStorage.setItem(STORAGE,JSON.stringify(next))}catch{}return next});
 }
 async function save(){
  if(readOnly||busy||!label.trim())return;
  setBusy(true);setError('');setNotice('');
  try{
   const isNew=selected==='new',d=await mutate(isNew?'POST':'PATCH',{action:'profile',id:selected,label,profile:draft});
   setLinks(prev=>isNew?[...prev,d.entry]:prev.map(x=>x.id===d.entry.id?d.entry:x));setSelected(d.entry.id);setLabel(d.entry.label);setDraft(currentProfile(d.entry.profile,catalog));
   if(d.url)remember(d.entry.id,d.url);
   setNotice(isNew?'프로필과 공유 링크를 만들었습니다. 링크를 복사해 보관하세요.':'저장 완료 · 기존 공유 링크에 반영됩니다.');
  }catch(e){setError(e.message)}
  finally{setBusy(false)}
 }
 async function revoke(){
  if(!link||busy||!window.confirm('이 공유 링크를 회수할까요? 기존 수신자도 더 이상 이 링크를 열 수 없습니다.'))return;
  setBusy(true);setError('');setNotice('');
  try{const d=await mutate('PATCH',{id:link.id,action:'revoke'});setLinks(prev=>prev.map(x=>x.id===d.entry.id?d.entry:x));setDraft(currentProfile(d.entry.profile,catalog));setLabel(d.entry.label);setNotice('링크를 회수했습니다.')}
  catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function copy(){
  if(!currentURL)return;
  try{await navigator.clipboard.writeText(currentURL);setNotice('링크가 복사되었습니다.')}catch{setNotice('주소를 직접 복사해 주세요.')}
 }
 async function connectURL(){
  const raw=window.prompt('이 프로필로 이미 발급한 공유 링크를 붙여넣으세요.');
  if(!raw)return;
  try{
   const u=new URL(raw),parts=u.pathname.split('/').filter(Boolean),token=parts[0]==='s'?parts[1]:parts[0];
   if(![window.location.origin,'https://hyunjinkim.vercel.app','https://goya-jin-management.vercel.app'].includes(u.origin)||! /^(?:[-_a-zA-Z0-9]{16}|[-_a-zA-Z0-9]{32})$/.test(token||''))throw Error('올바른 공유 링크를 입력해 주세요.');
   const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)),hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
   if(hash!==link.id&&hash!==link.shortId)throw Error('선택한 프로필과 일치하지 않는 링크입니다.');
   remember(link.id,u.origin+(parts[0]==='s'?'/s/':'/')+token);setNotice('이 브라우저에 링크를 보관했습니다.');
  }catch(e){setError(e.message)}
 }
 useEffect(()=>{if(!dirty)return;const handler=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler)},[dirty]);
 if(!catalog||!draft)return <main className="pp-root"><div className="pp-heading"><h1>Portfolio Profiles</h1></div><div className="pp-loading">{error?<><p role="alert">{error}</p><button onClick={refresh}>다시 시도</button></>:loading?'프로젝트 불러오는 중…':'프로젝트 목록을 확인할 수 없습니다.'}</div></main>;
 const groups=[...new Set(catalog.projects.map(x=>x.group))];
 return <main className="pp-root">
  <div className="pp-heading"><div><h1>Portfolio Profiles</h1><p>지원 목적에 맞춰 공유 링크별 프로젝트 구성과 순서를 설정하세요.</p></div><button className="pp-create" disabled={busy} onClick={()=>create()}>＋ 새 프로필 만들기</button></div>
  <div className="pp-workspace">
   <aside className="pp-library" aria-label="포트폴리오 프로필 목록">
    <button className={'pp-profile '+(selected==='default'?'active':'')} onClick={()=>select('default')}><Icon name="globe"/><span><strong>Default (Public)</strong><small>일반 공개용</small><small>{catalog.cards.length} projects</small></span><i>기본</i></button>
    {links.map(item=><button key={item.id} className={'pp-profile '+(selected===item.id?'active':'')} onClick={()=>select(item.id)}><Icon name="link"/><span><strong>{item.label}</strong><small>{item.revokedAt?'회수됨':item.profile?'활성 · 맞춤 구성':'활성 · 기본 구성'}</small><small>{currentProfile(item.profile,catalog).featured.length} projects</small></span></button>)}
    {selected==='new'&&<button className="pp-profile active" aria-current="true"><Icon name="link"/><span><strong>{label||'New Profile'}</strong><small>저장 전</small><small>{draft.featured.length} projects</small></span></button>}
    <button className="pp-add" onClick={()=>create()} disabled={busy}>＋ 새 프로필 만들기</button>
   </aside>
   <section className="pp-detail">
    <div className="pp-detail-heading"><div className="pp-detail-name">{selected==='default'?<h2>Default (Public)</h2>:<input aria-label="프로필 이름" placeholder="예: OAK Application" value={label} maxLength={100} disabled={readOnly||busy} onChange={e=>setLabel(e.target.value)}/>}
     <div className="pp-linkline">
      {currentURL?<><a href={currentURL} target="_blank" rel="noopener noreferrer">{currentURL.replace(/^https:\/\//,'')} ↗</a><button onClick={copy}><Icon name="copy"/> 복사</button></>:selected==='new'?<small>저장하면 고유 링크가 발급됩니다.</small>:link?.revokedAt?<small>회수된 공유 링크</small>:<><small>기존 링크는 생성 시에만 표시됨</small><button onClick={connectURL}>링크 연결</button></>}
     </div></div>
     <div className="pp-status"><a className="pp-analytics-link" href="/analytics" target="_blank" rel="noopener noreferrer">방문 통계 ↗</a><span className={link?.revokedAt?'revoked':''}>●</span> {link?.revokedAt?'회수됨':selected==='new'?'미저장':'활성'}{link&&!link.revokedAt&&<button disabled={busy} onClick={revoke}>회수</button>}</div>
    </div>
    {selected==='default'&&<div className="pp-default-note">원본은 읽기 전용입니다. 새 프로필을 만들거나 복제해 구성하세요.</div>}
    <div className="pp-columns">
     <section className="pp-editor">
      <div className="pp-panel-title"><strong>프로젝트 구성</strong><span>{draft.featured.length} / {catalog.cards.length} 선택됨</span></div>
      <div className="pp-filters"><input type="search" aria-label="프로젝트 검색" placeholder="프로젝트 검색" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="카테고리" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">전체 카테고리</option>{groups.map(g=><option key={g}>{g}</option>)}</select></div>
      <div className="pp-tools"><span>체크: 랜딩 노출 · 드래그: 순서</span><div><button onClick={()=>mass(true)} disabled={readOnly||busy}>전체 선택</button><button onClick={()=>mass(false)} disabled={readOnly||busy}>해제</button></div></div>
      <div className="pp-list">
       {ordered.filter(matched).map(c=>{
        const pos=draft.order.indexOf(c.id),hidden=draft.hidden.includes(c.path),chosen=draft.featured.includes(c.id);
        return <div key={c.id} className={'pp-row '+(hidden?'hidden-project':'')} onDragOver={e=>{if(!readOnly){e.preventDefault();e.dataTransfer.dropEffect='move'}}} onDrop={e=>{e.preventDefault();if(dragged.current)move(dragged.current,c.id);dragged.current=null}}>
         <button className="pp-grip" title="드래그하여 순서 변경" aria-label={displayTitle(c)+' 드래그'} draggable={!readOnly&&!busy} disabled={readOnly||busy} onDragStart={e=>{dragged.current=c.id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.id)}} onDragEnd={()=>{dragged.current=null}}>⠿</button>
         <input type="checkbox" checked={chosen&&!hidden} disabled={readOnly||busy} aria-label={displayTitle(c)+' 랜딩 노출'} onChange={()=>toggle(c)}/>
         {c.thumb?<img loading="lazy" decoding="async" src={c.thumb} alt=""/>:<span className="pp-thumb-empty"/>}
         <div className="pp-project-name"><span>{displayTitle(c)}</span><small>{c.group}</small></div>
         <button className={'pp-archive-toggle '+(hidden?'hidden':'')} disabled={readOnly||busy} aria-label={displayTitle(c)+(hidden?' 목차 표시':' 목차 숨기기')} title={hidden?'목차에 다시 표시':'랜딩과 목차에서 숨기기'} onClick={()=>toggleArchive(c.path)}>{hidden?'숨김':chosen?'목차 ✓':'목차만'}</button>
         <div className="pp-arrows"><button aria-label={displayTitle(c)+' 위로'} disabled={readOnly||busy||pos===0} onClick={()=>move(c.id,draft.order[pos-1])}>↑</button><button aria-label={displayTitle(c)+' 아래로'} disabled={readOnly||busy||pos===draft.order.length-1} onClick={()=>move(c.id,draft.order[pos+1])}>↓</button></div>
        </div>
       })}
       <div className="pp-archive-heading"><strong>목차 전용 프로젝트</strong><small>원본 랜딩 카드가 없는 프로젝트</small></div>
       {catalog.archive.filter(matched).map(c=><div className={'pp-row archive-only '+(draft.hidden.includes(c.path)?'hidden-project':'')} key={c.path}><div className="pp-project-name"><span>{c.title}</span><small>{c.group}</small></div><button disabled={readOnly||busy} className="pp-archive-toggle" onClick={()=>toggleArchive(c.path)}>{draft.hidden.includes(c.path)?'숨김':'목차 ✓'}</button></div>)}
      </div>
      <div className="pp-list-note">목차에서 숨기면 해당 공유 링크에서 상세페이지도 제외됩니다. 원본 공개 페이지에는 영향이 없습니다. Lookbook 두 카드는 목차에서 하나의 상세페이지를 공유합니다.</div>
     </section>
     <Preview profile={draft} mode={mode} setMode={setMode}/>
    </div>
    <div className="pp-savebar"><div role="status" className="pp-save-status">{error?<span role="alert" className="pp-error">{error}</span>:notice|| (dirty?'● 변경사항이 저장되지 않았습니다.':link?.revokedAt?'회수된 프로필':'저장된 구성')}</div><div className="pp-save-actions"><button disabled={busy} onClick={()=>create(true)}><Icon name="copy"/> 복제해서 만들기</button><button className="pp-primary" disabled={readOnly||busy||!dirty||!label.trim()} onClick={save}>{busy?'저장 중…':'저장하기'}</button></div></div>
    <p className="pp-privacy">프로필 이름과 구성은 공개 저장소에 저장됩니다. 이름에 민감한 정보를 넣지 마세요. 공유 주소 원문은 이 브라우저에만 보관됩니다.</p>
   </section>
  </div>
 </main>
}
