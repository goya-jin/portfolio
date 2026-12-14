import {createHash,randomBytes} from 'node:crypto';
import {posix} from 'node:path';
import {load} from 'cheerio';
export const REGISTRY='management/share-links.json';
export const SITE='https://goya-jin.github.io/portfolio/';
export const SHORT_TOKEN=/^[A-Za-z0-9_-]{16}$/;
export const TOKEN=/^(?:[A-Za-z0-9_-]{16}|[A-Za-z0-9_-]{32})$/;
export const digest=token=>createHash('sha256').update(token).digest('hex');
export function newShare(label){const token=randomBytes(24).toString('base64url');return {token,entry:{id:digest(token),label,createdAt:new Date().toISOString(),revokedAt:null}}}
export function isActive(registry,token){return typeof token==='string'&&TOKEN.test(token)&&registry?.links?.some(x=>(x.id===digest(token)||x.shortId===digest(token))&&!x.revokedAt)===true}
export function pagePath(parts=[]){
 if(!Array.isArray(parts)||parts.some(p=>!p||!(/^[A-Za-z0-9._-]+$/.test(p))||p==='.'||p==='..'))return null;
 let path=parts.join('/')||'index.html';
 if(path==='writing'||(path.startsWith('writing/')&&!path.endsWith('.html')))path+='/index.html';
 return /^(?:[A-Za-z0-9_-]+\.html|writing\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.html)$/.test(path)?path:null;
}
function localURL(value,upstream){try{const u=new URL(value,upstream);return u.origin===new URL(SITE).origin&&u.pathname.startsWith('/portfolio/')?u:null}catch{return null}}
export function rewritePage(html,path,prefix=''){
 const upstream=new URL(path,SITE),$=load(html);
 $('base,script#site-freshness,meta[http-equiv="refresh"]').remove();
 $('meta[name="referrer" i]').remove();
 $('head').append('<meta name="referrer" content="origin"><meta name="robots" content="noindex, nofollow, noarchive">');
 $('a[href]').each((_,el)=>{const a=$(el),value=a.attr('href');if(!value||value.startsWith('#'))return;const u=localURL(value,upstream);if(!u)return;let target=pagePath(u.pathname.slice('/portfolio/'.length).split('/').filter(Boolean));if(target){const relative=posix.relative(posix.dirname(path),target)||posix.basename(target);a.attr('href',(prefix?prefix+'/'+target:relative)+u.search+u.hash)}else a.attr('href',u.href)});
 for(const attr of ['src','poster','data-src','data-poster','data-original','href']){
  const selector=attr==='href'?'link[href]':'['+attr+']';
  $(selector).each((_,el)=>{const e=$(el),v=e.attr(attr);if(!v||v.startsWith('#'))return;const u=localURL(v,upstream);if(u)e.attr(attr,u.href)});
 }
 $('[srcset]').each((_,el)=>{const e=$(el),v=e.attr('srcset');if(!v||v.includes('data:'))return;e.attr('srcset',v.split(',').map(part=>{const [url,...rest]=part.trim().split(/\s+/);const u=localURL(url,upstream);return [u?.href||url,...rest].join(' ')}).join(', '))});
 $('iframe[src]').each((_,el)=>{const frame=$(el);try{const u=new URL(frame.attr('src'),upstream);if(['www.youtube.com','youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(u.hostname))frame.attr('referrerpolicy','strict-origin-when-cross-origin')}catch{}});
 return $.html();
}
