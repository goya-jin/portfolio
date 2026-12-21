import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
const source=readFileSync(new URL('../public/portfolio-analytics.js',import.meta.url),'utf8');
test('landing exposure waits for two seconds, batches, and does not duplicate',()=>{
 let time=0,interval,offset=0;const sent=[];
 const dom=new JSDOM('<main><column-set id="card"><column-unit slot="0"><a href="tekken-8.html">Tekken</a></column-unit><a class="full-project-link" href="tekken-8.html">View</a></column-set><div id="explore-more-projects"></div></main><script data-page="index.html">'+source+'</script>',{url:'https://goya-jin.github.io/portfolio/',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  w.fetch=(url,options)=>{sent.push(JSON.parse(options.body));return Promise.resolve({ok:true})};
  w.setInterval=fn=>{interval=fn;return 1};w.clearInterval=()=>{};
  w.setTimeout=()=>1;w.clearTimeout=()=>{};
  Object.defineProperty(w.performance,'now',{value:()=>time});
  Object.defineProperty(w,'innerHeight',{value:800});
  w.HTMLElement.prototype.getBoundingClientRect=function(){return {top:this.id==='card'?offset:offset+500,bottom:offset+500}};
 }});
 assert.equal(sent.length,1);assert.equal(sent[0].page,'index.html');
 time=1000;interval();assert.equal(sent.length,1);
 offset=-900;time=1500;interval();offset=0;time=2000;interval();
 time=3900;interval();assert.equal(sent.length,1);time=4100;interval();
 dom.window.dispatchEvent(new dom.window.Event('pagehide'));assert.equal(sent.length,2);
 assert.equal(sent[1].kind,'landing_exposure');assert.equal(sent[1].projects[0].project,'tekken-8.html');
 time=7000;interval();dom.window.dispatchEvent(new dom.window.Event('pagehide'));assert.equal(sent.length,2);
 dom.window.close();
});
