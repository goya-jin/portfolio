
/* Slide disclosure in both directions, keeping native keyboard controls. */
(function(){
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  document.querySelectorAll('.project-accordion details').forEach(detail=>{
    const summary=detail.querySelector('summary');
    let animation=null, target=detail.open;
    summary.addEventListener('click',event=>{
      if(reduced.matches||typeof detail.animate!=='function')return;
      event.preventDefault();
      const start=detail.getBoundingClientRect().height;
      if(animation){animation.cancel();animation=null}
      target=!target;
      detail.open=true;
      detail.style.height='auto';
      const end=target?detail.getBoundingClientRect().height:summary.getBoundingClientRect().height;
      detail.style.overflow='hidden';
      detail.dataset.sliding=target?'opening':'closing';
      animation=detail.animate([{height:start+'px'},{height:end+'px'}],{duration:230,easing:'cubic-bezier(.25,.7,.3,1)'});
      animation.onfinish=()=>{
        detail.open=target;
        detail.style.removeProperty('height');
        detail.style.removeProperty('overflow');
        delete detail.dataset.sliding;
        animation=null;
      };
    });
  });
})();

// Remember expanded categories within this browser tab. Always reveal the current project.
(function(){
  const sections=Array.from(document.querySelectorAll('.project-accordion details[data-nav-group]'));
  if(!sections.length)return;
  const key='portfolio-project-accordion-v1';
  let saved={};
  try{saved=JSON.parse(sessionStorage.getItem(key)||'{}')||{}}catch(e){}
  const current=decodeURIComponent(location.pathname.split('/').pop()||'index.html');
  const home=current==='index.html';
  sections.forEach(section=>{
    const id=section.dataset.navGroup;
    const active=Array.from(section.querySelectorAll('a')).find(a=>a.getAttribute('href')===current);
    if(active)active.setAttribute('aria-current','page');
    section.open=Boolean(active||(!home&&saved[id]));
  });
  sections.forEach(section=>section.addEventListener('toggle',()=>{
    const state=Object.fromEntries(sections.map(s=>[s.dataset.navGroup,s.open]));
    try{sessionStorage.setItem(key,JSON.stringify(state))}catch(e){}
  }));
})();
const menu=document.querySelector('.menu-toggle');
menu.addEventListener('click',()=>{const open=document.body.classList.toggle('menu-open');menu.setAttribute('aria-expanded',String(open));menu.querySelector('span').textContent=open?'Close −':'Menu +'});
const box=document.querySelector('#lightbox');
const lightboxImage=box.querySelector('img');
const lightboxPrev=document.createElement('button');
const lightboxNext=document.createElement('button');
lightboxPrev.type=lightboxNext.type='button';
lightboxPrev.className='lightbox-nav lightbox-prev';
lightboxNext.className='lightbox-nav lightbox-next';
lightboxPrev.setAttribute('aria-label','Previous image');
lightboxNext.setAttribute('aria-label','Next image');
lightboxPrev.textContent='‹';
lightboxNext.textContent='›';
box.append(lightboxPrev,lightboxNext);
let lightboxImages=[],lightboxIndex=0;
function showLightboxImage(index){lightboxIndex=(index+lightboxImages.length)%lightboxImages.length;const image=lightboxImages[lightboxIndex];lightboxImage.src=image.currentSrc||image.src;lightboxImage.alt=image.alt||'Enlarged project image';const multiple=lightboxImages.length>1;lightboxPrev.hidden=lightboxNext.hidden=!multiple}
function stepLightbox(direction){if(lightboxImages.length>1)showLightboxImage(lightboxIndex+direction)}
document.querySelectorAll('main img').forEach(img=>{if(img.closest('a'))return;img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Enlarge project image');const show=()=>{const group=img.closest('.photo-gallery,.gallery');lightboxImages=group?Array.from(group.querySelectorAll('img')).filter(image=>!image.closest('a')&&image.getClientRects().length):[img];if(!lightboxImages.length)lightboxImages=[img];showLightboxImage(lightboxImages.indexOf(img));if(!box.open)box.showModal()};img.addEventListener('click',show);img.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();show()}})});
lightboxPrev.addEventListener('click',()=>stepLightbox(-1));
lightboxNext.addEventListener('click',()=>stepLightbox(1));
box.addEventListener('keydown',event=>{if(event.key==='ArrowLeft'){event.preventDefault();stepLightbox(-1)}if(event.key==='ArrowRight'){event.preventDefault();stepLightbox(1)}});
box.querySelector('button[aria-label="Close image"]').addEventListener('click',()=>box.close());box.addEventListener('click',e=>{if(e.target===box)box.close()});

const emailLink=document.querySelector('aside .nav-tools > a[href^="mailto:"]');
if(emailLink){
  const address=decodeURIComponent(emailLink.getAttribute('href').slice(7).split('?')[0]);
  const panel=document.createElement('div');
  panel.id='email-contact';
  panel.className='email-contact';
  panel.hidden=true;
  const input=document.createElement('input');
  input.type='text';
  input.readOnly=true;
  input.value=address;
  input.setAttribute('aria-label','Email address');
  const copy=document.createElement('button');
  copy.type='button';
  copy.textContent='Copy email';
  const status=document.createElement('p');
  status.setAttribute('role','status');
  panel.append(input,copy,status);
  emailLink.after(panel);
  emailLink.setAttribute('aria-controls',panel.id);
  emailLink.setAttribute('aria-expanded','false');
  const close=()=>{panel.hidden=true;emailLink.setAttribute('aria-expanded','false')};
  emailLink.addEventListener('click',event=>{
    event.preventDefault();
    const opening=panel.hidden;
    panel.hidden=!opening;
    emailLink.setAttribute('aria-expanded',String(opening));
    status.textContent='';
    copy.textContent='Copy email';
    if(opening){input.focus();input.select()}
  });
  copy.addEventListener('click',async()=>{
    try{
      await navigator.clipboard.writeText(address);
      copy.textContent='Copied';
      status.textContent='Email address copied.';
    }catch{
      input.focus();input.select();
      status.textContent='Select and copy the address above.';
    }
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&!panel.hidden){close();emailLink.focus()}
  });
  document.addEventListener('click',event=>{
    if(!panel.hidden&&!panel.contains(event.target)&&!emailLink.contains(event.target))close();
  });
}


// Pair adjacent portrait videos so consecutive vertical clips share a row.
function pairAdjacentPortraitVideos() {
  const isPortrait = video => video.videoWidth > 0 && video.videoHeight / video.videoWidth > 1.12;
  const parents = new Set(Array.from(document.querySelectorAll('main video')).map(video => video.parentElement).filter(Boolean));

  for (const parent of parents) {
    for (const first of Array.from(parent.children)) {
      if (first.tagName !== 'VIDEO' || first.dataset.portraitPaired || !isPortrait(first)) continue;

      const firstCaption = first.nextElementSibling?.tagName === 'P' ? first.nextElementSibling : null;
      const second = firstCaption ? firstCaption.nextElementSibling : first.nextElementSibling;
      if (second?.tagName !== 'VIDEO' || second.dataset.portraitPaired || !isPortrait(second)) continue;
      const secondCaption = second.nextElementSibling?.tagName === 'P' ? second.nextElementSibling : null;

      const pair = document.createElement('div');
      pair.className = 'portrait-video-pair';
      const firstItem = document.createElement('div');
      const secondItem = document.createElement('div');
      firstItem.className = secondItem.className = 'portrait-video-item';

      parent.insertBefore(pair, first);
      pair.append(firstItem, secondItem);
      firstItem.append(first);
      if (firstCaption) firstItem.append(firstCaption);
      secondItem.append(second);
      if (secondCaption) secondItem.append(secondCaption);
      first.dataset.portraitPaired = 'true';
      second.dataset.portraitPaired = 'true';
    }
  }
}

const projectVideos = Array.from(document.querySelectorAll('main video'));
projectVideos.forEach(video => video.addEventListener('loadedmetadata', pairAdjacentPortraitVideos));
pairAdjacentPortraitVideos();

// Instagram's copied embed markup is a placeholder until embed.js processes it.
if(/(?:^|\/)space-event\.html$/i.test(location.pathname)&&document.querySelector('blockquote.instagram-media')){
  const processInstagram=()=>window.instgrm?.Embeds?.process?.();
  const existing=document.querySelector('script[src*="instagram.com/embed.js"]');
  if(existing){existing.addEventListener('load',processInstagram,{once:true});processInstagram()}
  else{const script=document.createElement('script');script.async=true;script.src='https://www.instagram.com/embed.js';script.onload=processInstagram;document.body.append(script)}
}