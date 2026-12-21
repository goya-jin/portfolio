import {load} from 'cheerio';
const SITE='https://goya-jin.github.io/portfolio/';

const pathOf=value=>{
 try{
  const u=new URL(value,SITE),p=u.pathname.slice('/portfolio/'.length);
  return u.origin===new URL(SITE).origin&&u.pathname.startsWith('/portfolio/')&&/^[a-z0-9][a-z0-9_-]*\.html$/i.test(p)&&p!=='index.html'?p:null;
 }catch{return null}
};
const clean=s=>s.replace(/[↗︎️]/g,'').replace(/\s+/g,' ').trim();
function groupName($,el){return clean($(el).clone().find('.project-count').remove().end().text());}
function navigation($){
 const result=[],seen=new Set();
 $('.project-accordion details, nav[aria-label="Projects"] details').each((_,el)=>{
  const group=groupName($,$(el).children('summary').first());
  $(el).find('li a[href]').each((_,a)=>{
   const path=pathOf($(a).attr('href'));if(!path||seen.has(path))return;
   seen.add(path);result.push({path,title:clean($(a).text()),group:group||'Projects'});
  });
 });
 return result;
}
const separator=n=>n.type==='text'&&!n.data.trim()||n.type==='tag'&&['br','hr'].includes(n.name);

// Existing landing cards are direct main children: a title/description column set,
// then its media through the next title or footer. Move the actual nodes so all
// responsive gallery attributes and custom styling remain intact.
function landing($){
 const main=$('main').first(),children=main.contents().toArray(),starts=[];
 const footer=children.findIndex(n=>n.type==='tag'&&$(n).is('#explore-more-projects'));
 children.forEach((n,i)=>{
  if(footer>=0&&i>=footer)return;
  if(n.type!=='tag')return;
  const full=$(n).find('a.full-project-link[href]').first();
  if(!full.length)return;
  const path=pathOf(full.attr('href'));if(!path)return;
  const titleLink=$(n).find('column-unit[slot="0"] a[href], a').filter((_,a)=>a!==full[0]&&pathOf($(a).attr('href'))===path).first();
  const title=clean(titleLink.clone().find('br').replaceWith(' ').end().text())||path.replace('.html','');
  starts.push({i,path,title});
 });
 const seen=new Map();
 const blocks=starts.map((s,index)=>{
  const end=starts[index+1]?.i??(footer>=0?footer:children.length);
  let last=end;while(last>s.i+1&&separator(children[last-1]))last--;
  const nodes=children.slice(s.i,last);
  const variant=s.path==='lookbook_photography.html'&&/\b(?:2023|2025)\b/.test(s.title)?'#'+s.title.match(/\b(?:2023|2025)\b/)[0]:'';
  let key=s.path+variant;const duplicate=(seen.get(key)||0)+1;seen.set(key,duplicate);if(duplicate>1)key+='#'+duplicate;
  let thumb='';
  for(const n of nodes){
   if(n.type!=='tag')continue;
   const img=$(n).find('img[src], video[poster]').first();
   const src=img.attr('src')||img.attr('poster');
   if(src){try{const u=new URL(src,SITE);if(u.protocol==='https:')thumb=u.href;}catch{}}
   if(thumb)break;
  }
  return {id:key,path:s.path,title:s.title,thumb,nodes,end};
 });
 return {main,children,blocks,first:starts[0]?.i,footer:footer>=0?footer:children.length};
}
export function profileCatalog(html){
 const $=load(html),nav=navigation($),{blocks}=landing($);
 if(!blocks.length)throw Error('랜딩 프로젝트 구조를 확인할 수 없습니다.');
 const byPath=new Map(nav.map(p=>[p.path,p]));
 const cards=blocks.map(({id,path,title,thumb})=>({id,path,title,thumb,group:byPath.get(path)?.group||'Projects'}));
 const paths=new Set(cards.map(c=>c.path));
 return {cards,archive:nav.filter(p=>!paths.has(p.path)),projects:[...nav,...cards.filter((c,i)=>!byPath.has(c.path)&&cards.findIndex(x=>x.path===c.path)===i).map(({path,title,group})=>({path,title,group}))]};
}
const idList=(value,name)=>{
 if(!Array.isArray(value)||value.length>300||value.some(x=>typeof x!=='string'||!/^[-a-z0-9_]+\.html(?:#[a-z0-9_-]+){0,2}$/i.test(x)))throw Error(name+' 설정을 확인해 주세요.');
 return [...new Set(value)];
};
export function normalizeProfile(value,catalog,{strict=false}={}){
 const ids=catalog.cards.map(c=>c.id),paths=catalog.projects.map(c=>c.path);
 if(value==null)return {order:ids,featured:ids,hidden:[]};
 if(typeof value!=='object'||Array.isArray(value))throw Error('프로필 설정을 확인해 주세요.');
 const order=idList(value.order,'순서'),featured=idList(value.featured,'랜딩'),hidden=idList(value.hidden,'목차');
 if(strict&&(order.some(x=>!ids.includes(x))||featured.some(x=>!ids.includes(x))||hidden.some(x=>!paths.includes(x))))throw Error('프로젝트 목록이 변경되었습니다. 새로고침 후 다시 저장해 주세요.');
 const hiddenSet=new Set(hidden.filter(x=>paths.includes(x)));
 const selected=new Set(featured);
 const resolvedOrder=[...order.filter(x=>ids.includes(x)),...ids.filter(x=>!order.includes(x))];
 const idToPath=new Map(catalog.cards.map(c=>[c.id,c.path]));
 return {order:resolvedOrder,featured:resolvedOrder.filter(x=>selected.has(x)&&!hiddenSet.has(idToPath.get(x))),hidden:[...hiddenSet]};
}

export function applyPortfolioProfile(html,path,profile){
 if(profile==null)return html;
 const $=load(html);
 const hidden=new Set(Array.isArray(profile.hidden)?profile.hidden:[]);
 // Filter every page's sidebar, including detail pages and mobile menu.
 $('.project-accordion details, nav[aria-label="Projects"] details').each((_,el)=>{
  const detail=$(el),summary=detail.children('summary').first(),name=groupName($,summary);
  detail.find('li a[href]').each((_,a)=>{if(hidden.has(pathOf($(a).attr('href'))))$(a).closest('li').remove()});
  const count=detail.find('li a[href]').length,group=detail.attr('data-nav-group');
  const button=$('#explore-more-projects button[data-explore-group]').filter((_,b)=>$(b).attr('data-explore-group')===group);
  if(!count){detail.closest('.nav-section,section').length?detail.closest('.nav-section,section').remove():detail.remove();button.remove();return;}
  if(summary.find('.project-count').length)summary.find('.project-count').text('('+count+')');
  else if(/\(\d+\)$/.test(summary.text().trim()))summary.text(name.replace(/\s*\(\d+\)$/,'')+' ('+count+')');
  else summary.append(' <span class="project-count">('+count+')</span>');
  if(button.length)button.text(name.replace(/\s*\(\d+\)$/,'')+' ('+count+')');
 });
 if(path!=='index.html')return $.html();
 const parsed=landing($);
 if(!parsed.blocks.length)throw Error('Landing project layout unavailable');
 // Use the raw catalog (before hiding entries from the sidebar).
 const settings=normalizeProfile(profile,profileCatalog(html));
 const selected=settings.featured.map(id=>parsed.blocks.find(b=>b.id===id)).filter(Boolean);
 // Keep leading non-project content and footer, remove complete project spans.
 // Only document nodes for selected cards are inserted back.
 for(const node of parsed.children.slice(parsed.first,parsed.footer))$(node).remove();
 const footer=parsed.main.children('#explore-more-projects').first();
 const insert=node=>footer.length?footer.before(node):parsed.main.append(node);
 for(const [i,block] of selected.entries()){
  if(i)insert('<br><br><hr><br><br>');
  for(const n of block.nodes)insert(n);
 }
 if(footer.length&&!footer.find('button').length){
  // Keep the element because the existing inline script binds to it.
  footer.attr('hidden','hidden');
 }
 return $.html();
}
