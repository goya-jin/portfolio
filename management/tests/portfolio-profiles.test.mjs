import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {profileCatalog,normalizeProfile,applyPortfolioProfile} from '../lib/portfolio-profiles.mjs';
import {rewritePage,newShare,isActive} from '../lib/share-links.mjs';
const card=(path,title,media)=>'<column-set><column-unit slot="0"><a href="'+path+'">'+title+' ↗</a></column-unit><column-unit slot="2">Description <a class="full-project-link" href="'+path+'">View full project</a></column-unit></column-set><br>'+media;
const nav=(group,name,paths)=>'<section class="nav-section"><details data-nav-group="'+group+'"><summary>'+name+' <span class="project-count">('+paths.length+')</span></summary><ul>'+paths.map(p=>'<li><a href="'+p+'">'+p+'</a></li>').join('')+'</ul></details></section>';
const html='<html><head></head><body><nav class="project-accordion" aria-label="Projects">'+nav(0,'Brand',['jelly.html','bratz.html','bold-2-0-1.html','lookbook_photography.html','jentle-garden.html'])+nav(3,'Explorations',['16-freeze-frames.html'])+'</nav><main><br><br>'+[
 card('jelly.html','Jelly','<img src="assets/jelly.jpg">'),
 card('bratz.html','Bratz','<video src="assets/bratz.mp4"></video>'),
 card('bold-2-0-1.html','Bold 2.0','<img src="assets/bold.jpg">'),
 card('lookbook_photography.html','Gentle Monster 2025 Collection Lookbook','<img src="assets/ai.jpg">'),
 card('lookbook_photography.html','Gentle Monster 2023 Collection Lookbook','<img src="assets/photo.jpg">'),
 card('16-freeze-frames.html','16 freeze frames','<div id="freeze-frames-preview"><img src="assets/a.gif"><img src="assets/b.gif"></div>')
].join('<br><br><hr><br><br>')+'<section id="explore-more-projects"><button data-explore-group="0">Brand (5)</button><button data-explore-group="3">Explorations (1)</button></section></main></body></html>';
const catalog=profileCatalog(html);
const IDs=catalog.cards.map(x=>x.id);
const links=html=>load(html)('main a.full-project-link').map((_,a)=>a.attribs.href).get();
test('catalog identifies unique landing cards and archive projects',()=>{
 assert.ok(catalog.cards.length>0);assert.equal(new Set(IDs).size,IDs.length);
 assert.equal(catalog.cards.filter(c=>c.path==='lookbook_photography.html').length,2);
 assert.ok(catalog.archive.some(x=>x.path==='jentle-garden.html'));
 assert.ok(catalog.cards.every(x=>x.group&&x.title));
});
test('old shares and default original HTML stay unchanged',()=>{
 const {entry,token}=newShare('old link');
 assert.ok(isActive({links:[entry]},token));
 assert.equal(applyPortfolioProfile(html,'index.html',entry.profile),html);
});
test('all cards preserve original order and all media',()=>{
 const $=load(html),result=applyPortfolioProfile(html,'index.html',normalizeProfile(null,catalog)),r=load(result);
 assert.deepEqual(links(result),links(html));
 for(const tag of ['img','video','iframe','source'])assert.equal(r('main '+tag).length,$('main '+tag).length);
 assert.equal(r('#explore-more-projects button').length,$('#explore-more-projects button').length);
});
test('profile selects and orders whole cards without downloading excluded media',()=>{
 const profile={order:['16-freeze-frames.html','jelly.html',...IDs],featured:['jelly.html','16-freeze-frames.html'],hidden:['bratz.html']};
 const result=applyPortfolioProfile(html,'index.html',profile),$=load(result);
 assert.deepEqual(links(result),['16-freeze-frames.html','jelly.html']);
 assert.equal($('main img').length,3);assert.equal($('main iframe, main video').length,0);
 assert.equal($('.project-accordion a[href="bratz.html"]').length,0);
 assert.ok($('.project-accordion a[href="bold-2-0-1.html"]').length); // archive only
 assert.equal($('#explore-more-projects button[data-explore-group="0"]').text(),'Brand (4)');
 assert.equal($('#freeze-frames-preview img').length,2);
});
test('each lookbook card can be selected independently; hiding its shared page removes both',()=>{
 const profile={order:IDs,featured:['lookbook_photography.html#2023'],hidden:[]};
 const $=load(applyPortfolioProfile(html,'index.html',profile));
 assert.equal($('main .full-project-link').length,1);
 assert.match($('main').text(),/2023 Collection Lookbook/);
 assert.doesNotMatch($('main').text(),/2025 Collection Lookbook/);
 const hidden=normalizeProfile({...profile,hidden:['lookbook_photography.html']},catalog);
 assert.deepEqual(hidden.featured,[]);
});
test('hidden category and footer count are removed, remaining empty footer remains script-safe',()=>{
 const h=applyPortfolioProfile(html,'index.html',{order:IDs,featured:[],hidden:catalog.projects.map(c=>c.path)}),$=load(h);
 assert.equal($('main .full-project-link,main img').length,0);
 assert.equal($('.project-accordion a,#explore-more-projects button').length,0);
 assert.equal($('#explore-more-projects').attr('hidden'),'hidden');
});
test('detail content remains intact while shared navigation is filtered and scoped',()=>{
 const detail='<html><head></head><body><nav aria-label="Projects" class="project-accordion"><section class="nav-section"><details data-nav-group="0"><summary>Brand</summary><ul><li><a href="jelly.html">Jelly</a></li><li><a href="bratz.html">Bratz</a></li></ul></details></section></nav><main><img src="assets/detail.jpg"><a href="index.html">Home</a></main></body></html>';
 const $=load(rewritePage(applyPortfolioProfile(detail,'jelly.html',{hidden:['bratz.html']}),'jelly.html','/example-token'));
 assert.equal($('nav a').length,1);assert.equal($('nav summary').text(),'Brand (1)');
 assert.equal($('main img').attr('src'),'https://goya-jin.github.io/portfolio/assets/detail.jpg');
 assert.equal($('main a').attr('href'),'/example-token/index.html');
});
test('new catalog cards do not silently become featured and stale IDs are rejected on save',()=>{
 const original={order:IDs.slice(0,1),featured:IDs.slice(0,1),hidden:[]};
 const normalized=normalizeProfile(original,catalog);
 assert.equal(normalized.order.length,IDs.length);assert.deepEqual(normalized.featured,original.featured);
 assert.throws(()=>normalizeProfile({...original,featured:['missing.html']},catalog,{strict:true}));
 assert.throws(()=>normalizeProfile({...original,hidden:['<script>']},catalog,{strict:true}));
});
