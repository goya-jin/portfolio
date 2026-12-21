(()=>{
 try{
  const script=document.currentScript;
  const excluded=()=>localStorage.getItem('portfolio-analytics-excluded')==='1'||navigator.globalPrivacyControl||navigator.doNotTrack==='1';
  if(!script||excluded()||/bot|crawler|spider|preview|headless/i.test(navigator.userAgent))return;
  const page=script.dataset.page;if(!page)return;
  const run=()=>{
   if(document.visibilityState!=='visible')return;
   document.removeEventListener('visibilitychange',run);
   if(excluded())return;
   let visitor=localStorage.getItem('portfolio-analytics-visitor');
   if(!visitor){visitor=crypto.randomUUID();localStorage.setItem('portfolio-analytics-visitor',visitor)}
   const common={visitor,channel:script.dataset.channel||'public',proof:script.dataset.proof||'',device:/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)?'mobile':'desktop'};
   const send=payload=>{if(excluded())return;fetch('https://goya-jin-management.vercel.app/api/analytics/collect',{method:'POST',body:JSON.stringify({...common,...payload}),headers:{'Content-Type':'text/plain'},keepalive:true,credentials:'omit'}).catch(()=>{})};
   send({page});
   if(page!=='index.html')return;
   const main=document.querySelector('main');if(!main)return;
   const starts=Array.from(main.children).filter(n=>n.querySelector('a.full-project-link[href]'));
   const seen=new Map(),cards=[];
   for(const [i,node] of starts.entries()){
    const link=node.querySelector('a.full-project-link[href]');
    const path=new URL(link.href,location.href).pathname.split('/').pop();
    if(!/^[a-z0-9_-]+\.html$/i.test(path)||path==='index.html')continue;
    const title=node.querySelector('column-unit[slot="0"] a')?.textContent||'';
    let project=path+(path==='lookbook_photography.html'&&/\b(?:2023|2025)\b/.test(title)?'#'+title.match(/\b(?:2023|2025)\b/)[0]:'');
    const duplicates=(seen.get(project)||0)+1;seen.set(project,duplicates);if(duplicates>1)project+='#'+duplicates;
    cards.push({node,end:starts[i+1]||main.querySelector('#explore-more-projects'),project,since:null,done:false});
   }
   let pending=[],timer=null;
   const flush=()=>{if(timer){clearTimeout(timer);timer=null}if(!pending.length)return;const projects=pending;pending=[];send({kind:'landing_exposure',projects})};
   const record=card=>{card.done=true;pending.push({project:card.project,at:new Date().toISOString()});if(pending.length>=6)flush();else if(!timer)timer=setTimeout(flush,4000)};
   const check=()=>{
    if(document.visibilityState!=='visible'||excluded()){for(const c of cards)c.since=null;return}
    const now=performance.now(),height=window.innerHeight;
    for(const c of cards){if(c.done)continue;const top=c.node.getBoundingClientRect().top,bottom=c.end?c.end.getBoundingClientRect().top:main.getBoundingClientRect().bottom;
     const extent=Math.max(0,bottom-top),visible=Math.max(0,Math.min(height,bottom)-Math.max(0,top));
     if(extent>0&&visible>=Math.min(height*.25,extent*.5)){if(c.since===null)c.since=now;else if(now-c.since>=2000)record(c)}else c.since=null;
    }
   };
   let interval=setInterval(check,250);
   document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){flush();for(const c of cards)c.since=null;clearInterval(interval)}else {clearInterval(interval);interval=setInterval(check,250);check()}});
   window.addEventListener('pagehide',()=>{flush();clearInterval(interval)});
   window.addEventListener('pageshow',()=>{if(document.visibilityState==='visible'){clearInterval(interval);interval=setInterval(check,250)}});
   check();
  };
  if(document.visibilityState==='visible')run();else document.addEventListener('visibilitychange',run);
 }catch{}
})();
