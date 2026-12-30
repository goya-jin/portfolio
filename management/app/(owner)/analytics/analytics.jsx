'use client';
import React,{useEffect,useState} from 'react';
const countryNames=new Intl.DisplayNames(['ko'],{type:'region'});
const countryLabel=code=>code==='unknown'?'국가 미확인':countryNames.of(code)+' ('+code+')';
function Countries({rows=[]}){return rows.length?<table><thead><tr><th>국가</th><th>방문 브라우저</th><th>조회</th></tr></thead><tbody>{rows.map(x=><tr key={x.name}><td>{countryLabel(x.name)}</td><td>{x.visitors}</td><td>{x.views}</td></tr>)}</tbody></table>:<p>아직 기록이 없습니다.</p>}
const pageLabel=name=>{
 if(name==='index.html')return 'Landing / Home';
 const lookup={'short-film-fig.html':'Fig','1960-altibzz-altiverb.html':'1960 Altibzz Altiverb','16-freeze-frames.html':'16 freeze frames','tekken-8.html':'TEKKEN 8','lookbook_photography.html#2025':'AI Lookbook (2025)','lookbook_photography.html#2023':'Photography Lookbook (2023)'};
 return lookup[name]||name.replace(/\.html(?=#|$)/,'').replace(/[-_]/g,' ');
};
const linkLabel=(d,id)=>id==='all'?'모든 링크':id==='public'?'일반 공개 사이트':d.labels?.[id]||'공유 링크';
export function ProjectActivity({d,date}){
 const [channel,setChannel]=useState('all'),[kind,setKind]=useState('all');
 const channels=[...new Set([...d.channels.map(x=>x.name),...Object.keys(d.channelExposures||{}).filter(x=>x!=='all')])];
 const chosen=channel==='all'||channels.includes(channel)?channel:'all';
 const pageRows=d.channelPages?.[chosen]||[],exposureRows=d.channelExposures?.[chosen]||[];
 const pageMap=new Map(pageRows.map(x=>[x.name,x.views])),exposureMap=new Map(exposureRows.map(x=>[x.name,x.views]));
 const projects=[...new Set([...pageMap.keys(),...exposureMap.keys()])].sort((a,b)=>(pageMap.get(b)||0)+(exposureMap.get(b)||0)-(pageMap.get(a)||0)-(exposureMap.get(a)||0));
 const recent=(chosen==='all'?d.recent:d.recentByChannel?.[chosen])||[];
 const rows=recent.filter(x=>kind==='all'||x.kind===kind);
 return <section style={{marginTop:'2rem'}}><h2>링크별 프로젝트 열람</h2>
 <label>공유 링크 <select aria-label="공유 링크 필터" value={chosen} onChange={e=>setChannel(e.target.value)}><option value="all">모든 링크</option>{channels.map(id=><option key={id} value={id}>{linkLabel(d,id)}</option>)}</select></label>
 <p>상세페이지 조회와 랜딩에서 프로젝트가 화면에 표시된 횟수를 별도로 집계합니다.</p>
 <div style={{overflowX:'auto'}}><table><thead><tr><th>페이지 / 프로젝트</th><th>페이지 조회</th><th>랜딩 노출 (2초+)</th></tr></thead><tbody>{projects.map(p=><tr key={p}><td>{pageLabel(p)}</td><td>{pageMap.get(p)||0}</td><td>{exposureMap.get(p)||0}</td></tr>)}</tbody></table></div>
 {!projects.length&&<p>아직 해당 링크의 기록이 없습니다.</p>}
 <h2 style={{marginTop:'2rem'}}>최근 열람 기록 (한국 시간)</h2>
 <label>기록 유형 <select aria-label="기록 유형 필터" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">전체</option><option value="page_view">페이지 조회</option><option value="landing_exposure">랜딩 노출</option></select></label>
 <div style={{overflowX:'auto'}}><table><thead><tr><th>접속 시간</th><th>공유 링크</th><th>페이지 / 프로젝트</th><th>유형</th><th>국가</th><th>기기</th></tr></thead><tbody>{rows.map((x,i)=><tr key={x.at+'-'+x.channel+'-'+x.page+'-'+i}><td style={{whiteSpace:'nowrap'}}>{date(x.at)}</td><td>{linkLabel(d,x.channel)}</td><td>{pageLabel(x.page)}</td><td>{x.kind==='landing_exposure'?'랜딩 노출':'페이지 조회'}</td><td>{countryLabel(x.country)}</td><td>{x.device==='mobile'?'모바일':x.device==='desktop'?'PC':'미확인'}</td></tr>)}</tbody></table></div>
 {!rows.length&&<p>아직 해당 유형의 기록이 없습니다.</p>}
 <p>최근 최대 300건 표시. 랜딩 노출은 프로젝트 영역이 화면에 일정 크기 이상 2초 이상 나타났을 때 한 번 기록합니다. 실제 시선이나 관심을 확인할 수 없고, 기존 방문의 랜딩 노출은 소급되지 않습니다.</p>
 </section>
}
export default function Analytics(){const [d,setD]=useState(null),[error,setError]=useState('');async function refresh(){setError('');try{const r=await fetch('/api/analytics',{cache:'no-store'}),j=await r.json();if(!r.ok)throw Error([j.error||'통계를 불러올 수 없습니다.',j.hint].filter(Boolean).join(' '));setD(j)}catch(e){setD(null);setError(e.message)}}useEffect(()=>{refresh()},[]);const date=v=>v?new Date(v).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'—';const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());return <><section><h2>내 방문 제외</h2><p>사용하는 브라우저마다 아래 주소 세 곳을 열어 제외 설정을 저장하세요. 이전 방문에는 소급 적용되지 않습니다.</p>{[['공개 사이트','https://goya-jin.github.io/portfolio/analytics-exclude.html#exclude'],['공유 사이트','https://hyunjinkim.vercel.app/analytics-exclude.html#exclude'],['관리 도메인의 공유 사이트','https://goya-jin-management.vercel.app/analytics-exclude.html#exclude']].map(([n,u])=><p key={n}><a href={u} target="_blank" rel="noopener noreferrer">{n} 방문 제외 ↗</a></p>)}</section><button onClick={refresh}>새로고침</button>{error&&<p role="alert">{error}</p>}{!d&&!error&&<p>통계 불러오는 중…</p>}{d&&<><p>오늘 방문 브라우저: <strong>{d.days.find(x=>x.name===today)?.visitors||0}</strong> · 전체 방문 브라우저: <strong>{d.visitors}</strong> · 페이지 조회: <strong>{d.total}</strong></p><p>최근 조회: {date(d.last)} · 모바일 {d.devices.mobile} / PC {d.devices.desktop} (조회 기준)</p>{d.legacyUnavailable&&<p role="status">기존 Vercel Blob 기록이 일부 또는 전부 포함되지 않았습니다. 저장소 접근이 복구되면 다시 연결할 수 있습니다.</p>}{d.labelsStale&&<p>공유 링크 이름은 마지막 저장된 설정을 표시합니다. 잠시 뒤 새로고침해 주세요.</p>}{(d.partial||d.failed>0)&&<p>일부 기록만 표시됩니다. 읽기 실패: {d.failed}</p>}<h2>공유 링크별</h2><table><thead><tr><th>링크</th><th>방문 브라우저</th><th>조회</th><th>최근 조회</th></tr></thead><tbody>{d.channels.map(x=><tr key={x.name}><td>{x.name==='public'?'일반 공개 사이트':d.labels[x.name]||'공유 링크'}</td><td>{x.visitors}</td><td>{x.views}</td><td>{date(x.last)}</td></tr>)}</tbody></table><h2>국가별 방문</h2><Countries rows={d.countries}/><p>접속 국가만 기록합니다. IP 주소는 통계에 저장하지 않으며 기존 기록 및 국가를 알 수 없는 접속은 미확인으로 표시됩니다.</p>{d.channels.filter(x=>x.name!=='public').map(x=><section key={x.name}><h3>{d.labels[x.name]||'공유 링크'} · 국가별</h3><Countries rows={d.channelCountries?.[x.name]}/></section>)}<h2>날짜별 (한국 시간)</h2><table><thead><tr><th>날짜</th><th>방문 브라우저</th><th>조회</th></tr></thead><tbody>{d.days.map(x=><tr key={x.name}><td>{x.name}</td><td>{x.visitors}</td><td>{x.views}</td></tr>)}</tbody></table><ProjectActivity d={d} date={date}/><p>브라우저 단위 추정치이며 실제 사람 수나 신원은 알 수 없습니다. 공유 링크와 일반 사이트의 방문자는 별도로 계산합니다.</p></>}</>}