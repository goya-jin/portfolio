import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {randomUUID} from 'node:crypto';
import {newArticle,newBlock} from '../lib/article-model.mjs';
const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'https://preview.invalid',pretendToBeVisual:true});
for(const key of ['window','document','Node','Element','HTMLElement','Text','DocumentFragment','DOMParser','MutationObserver','Event','MouseEvent','KeyboardEvent','getComputedStyle','localStorage'])Object.defineProperty(globalThis,key,{value:key==='getComputedStyle'?dom.window.getComputedStyle.bind(dom.window):dom.window[key],configurable:true,writable:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
dom.window.Range.prototype.getClientRects=()=>[];
dom.window.Range.prototype.getBoundingClientRect=()=>({top:0,left:0,right:0,bottom:0,width:0,height:0});
globalThis.requestAnimationFrame=dom.window.requestAnimationFrame.bind(dom.window);
globalThis.cancelAnimationFrame=dom.window.cancelAnimationFrame.bind(dom.window);
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const React=await import('react');globalThis.React=React;
const {render,fireEvent,waitFor,cleanup,within,act}=await import('@testing-library/react');
const {default:ArticleWriter}=await import('../app/(owner)/write/article-writer.jsx');
test.afterEach(()=>{cleanup();localStorage.clear()});
test('continuous document hides block details, keeps all paragraphs visible, and restores per-photo source fields',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);
 a.title='연속 편집 테스트';a.blocks[0].ko='첫 번째 문단';
 const media=newBlock(randomUUID(),'media');media.items=[{id:randomUUID(),src:'assets/photo.jpg',alt:'',poster:''}];a.blocks.push(media);
 const last=newBlock(randomUUID());last.ko='세 번째 문단';a.blocks.push(last);
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 globalThis.fetch=async()=>({ok:true,json:async()=>({articles:[],writable:true})});
 const screen=render(<ArticleWriter/>);
 await waitFor(()=>assert.ok(screen.getByLabelText('한국어 문서 본문')));
 await waitFor(()=>assert.match(screen.getByLabelText('한국어 문서 본문').textContent,/세 번째 문단/));
 const main=within(screen.getByLabelText('한국어 문서 본문'));
 fireEvent.click(main.getByRole('button',{name:'미디어 · 출처 설정'}));
 fireEvent.change(main.getByLabelText('주석 또는 출처'),{target:{value:'Document source'}});
 await waitFor(()=>assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks[1].items[0].sourceName,'Document source'));
 fireEvent.click(screen.getByRole('button',{name:'한영 검토'}));
 await waitFor(()=>assert.equal(screen.getByLabelText('한국어 원본 문단 1').value,'첫 번째 문단'));
 assert.equal(screen.getByLabelText('한국어 원본 문단 3').value,'세 번째 문단');
 assert.equal(screen.queryByLabelText('출처 링크 (선택)'),null);
 assert.equal(screen.queryByLabelText('서식'),null);
 fireEvent.click(within(screen.container.querySelector('[data-media-language="ko"]')).getByAltText(''));
 fireEvent.click(screen.getByRole('button',{name:'미디어 · 출처 설정'}));
 fireEvent.change(screen.getByLabelText('주석 또는 출처'),{target:{value:'Research archive'}});
 fireEvent.change(screen.getByLabelText('출처 링크 (선택)'),{target:{value:'https://example.com/source?q=1'}});
 await waitFor(()=>assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks[1].items[0].sourceUrl,'https://example.com/source?q=1'));
 fireEvent.click(screen.getByRole('button',{name:'한국어 작성'}));
 assert.equal(screen.queryByLabelText('English paragraph 1'),null);
 assert.match(screen.getByLabelText('한국어 문서 본문').textContent,/세 번째 문단/);
 fireEvent.click(screen.getByRole('button',{name:'한영 검토'}));
 fireEvent.focus(screen.getByLabelText('한국어 원본 문단 1'));
 fireEvent.keyDown(screen.getByLabelText('한국어 원본 문단 1'),{key:'Enter',ctrlKey:true});
 await waitFor(()=>assert.equal(screen.getByLabelText('한국어 원본 문단 2').value,''));
 assert.equal(screen.getByLabelText('한국어 원본 문단 4').value,'세 번째 문단');
 assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks[2].items[0].sourceName,'Research archive');
});

test('font controls persist and inherit into English, preview uses public layout',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='글';a.titleEn='Article';a.blocks[0].ko='한국어 문단';
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 globalThis.fetch=async()=>({ok:true,json:async()=>({articles:[],writable:true})});
 const screen=render(<ArticleWriter/>);
 await waitFor(()=>assert.ok(screen.getByLabelText('한국어 문서 본문')));
 assert.equal(screen.getByLabelText('문서 글자 크기').value,'11');
 fireEvent.change(screen.getByLabelText('문서 행간'),{target:{value:'1.6'}});
 await waitFor(()=>assert.equal(screen.getByLabelText('선택 문단 크기').disabled,false));
 await act(async()=>screen.getByLabelText('한국어 문서 본문').editor.commands.setTextSelection(2));
 fireEvent.change(screen.getByLabelText('선택 문단 크기'),{target:{value:'16'}});
 fireEvent.change(screen.getByLabelText('선택 문단 굵기'),{target:{value:'700'}});
 await waitFor(()=>{const a=JSON.parse(localStorage.getItem(key)).article;assert.equal(a.typography.lineHeight,1.6);assert.equal(a.blocks[0].fontSize,16);assert.equal(a.blocks[0].fontWeight,700)});
 fireEvent.click(screen.getByRole('button',{name:'한영 검토'}));
 assert.equal(screen.getByLabelText('English paragraph 1').style.fontSize,'16px');
 assert.equal(screen.getByLabelText('English paragraph 1').style.fontWeight,'700');
 fireEvent.click(screen.getByRole('button',{name:'미리보기'}));
 const iframe=screen.getByTitle('공개 Writing 미리보기');
 assert.match(iframe.getAttribute('srcdoc'),/writing-reading-columns/);
 assert.match(iframe.getAttribute('srcdoc'),/font-size:16px;font-weight:700;line-height:1.6/);
 fireEvent.click(screen.getByRole('button',{name:'모바일 ENG'}));
 assert.match(iframe.getAttribute('srcdoc'),/writing-reading-panel" data-mobile-active><article id="writing-group-2"/);
});

test('uploaded photo appears immediately from the selected file, persists only the GitHub path, and recovers on read failure',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='글';a.blocks[0].ko='한국어 문단';
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 const src='assets/writing/shared/'+('a'.repeat(64))+'.jpg';
 let requests=0;
 globalThis.fetch=async(url,opts)=>({ok:true,json:async()=>{if(url==='/api/articles/media'){requests++;assert.equal(opts.method,'POST');return {src,reused:false}}return {articles:[],writable:true}}});
 const screen=render(<ArticleWriter/>);
 const button=await screen.findByRole('button',{name:'＋ 사진·영상'});
 await waitFor(()=>assert.equal(button.disabled,false));
 await act(async()=>screen.getByLabelText('한국어 문서 본문').editor.commands.setTextSelection(2));
 const input=screen.container.querySelector('input[type=file][hidden]');
 fireEvent.change(input,{target:{files:[new File([new Uint8Array([255,216,255])],'photo.jpg',{type:'image/jpeg'})]}});
 await waitFor(()=>{assert.equal(requests,1);const saved=JSON.parse(localStorage.getItem(key)).article;assert.equal(saved.blocks.find(b=>b.type==='media')?.items[0]?.src,src)});
 const image=()=>screen.container.querySelector('.document-media-grid img');
 await waitFor(()=>assert.match(image().getAttribute('src'),/^blob:/));
 assert.equal(image().getAttribute('loading'),'eager');
 fireEvent.error(image());
 await waitFor(()=>assert.match(image().getAttribute('src'),/^https:\/\/raw\.githubusercontent\.com\//));
 fireEvent.error(image());
 await waitFor(()=>assert.equal(image().getAttribute('src'),'/api/articles/media?image='+encodeURIComponent(src)));
 fireEvent.load(image());
 assert.equal(requests,1);
 assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks.find(b=>b.type==='media').items[0].src,src);
 screen.unmount();
 const reopened=render(<ArticleWriter/>);
 const reopenedImage=()=>reopened.container.querySelector('.document-media-grid img');
 await waitFor(()=>assert.match(reopenedImage().getAttribute('src'),/^https:\/\/raw\.githubusercontent\.com\//));
 fireEvent.error(reopenedImage());
 await waitFor(()=>assert.equal(reopenedImage().getAttribute('src'),'/api/articles/media?image='+encodeURIComponent(src)));
 assert.equal(requests,1);
});

test('photos chosen inside an existing media block still attach when optional compression is unavailable',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='글';a.blocks[0].ko='한국어 문단';
 const media=newBlock(randomUUID(),'media');a.blocks.push(media);
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 const src='assets/writing/shared/'+('b'.repeat(64))+'.jpg';
 let requests=0;
 globalThis.fetch=async(url,opts)=>({ok:true,json:async()=>{if(url==='/api/articles/media'){requests++;assert.equal(opts.method,'POST');return {src,reused:false}}return {articles:[],writable:true}}});
 const savedBitmap=globalThis.createImageBitmap;delete globalThis.createImageBitmap;
 const screen=render(<ArticleWriter/>);
 try{
  const input=await screen.findByLabelText('사진·영상 추가');
  await waitFor(()=>assert.equal(input.disabled,false));
  fireEvent.change(input,{target:{files:[new File([new Uint8Array(800000)],'photo.jpg',{type:'image/jpeg'})]}});
  await waitFor(()=>{assert.equal(requests,1);assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks.find(b=>b.id===media.id).items[0].src,src)});
  await waitFor(()=>assert.match(screen.container.querySelector('.document-media .article-upload-status').textContent,/미디어 연결 완료/));
  assert.ok(screen.container.querySelector('.document-media-grid img'));
  assert.ok(screen.getByLabelText('주석 또는 출처'));
 }finally{if(savedBitmap)globalThis.createImageBitmap=savedBitmap}
});

test('inside-block upload shows a local error then can retry without duplicating the photo or changing the video',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='글';a.blocks[0].ko='한국어 문단';
 const video=newBlock(randomUUID(),'media');video.items=[{id:randomUUID(),src:'assets/video.mov',alt:'',poster:''}];
 const photo=newBlock(randomUUID(),'media');a.blocks.push(video,photo);
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 const src='assets/writing/shared/'+('c'.repeat(64))+'.jpg';
 let requests=0;
 globalThis.fetch=async(url,opts)=>{
  if(url==='/api/articles/media'&&opts?.method==='POST'){
   requests++;
   return {ok:requests>1,json:async()=>requests>1?{src,reused:true}:{error:'파일 형식을 확인하세요.'}};
  }
  return {ok:true,json:async()=>({articles:[],writable:true})};
 };
 const screen=render(<ArticleWriter/>);
 await waitFor(()=>assert.ok(screen.container.querySelector('.document-media-grid video')));
 const target=()=>screen.container.querySelectorAll('.document-media')[1];
 const input=await screen.findByLabelText('사진·영상 추가');
 await waitFor(()=>assert.equal(input.disabled,false));
 const file=new File(['photo'],'photo.jpg',{type:'image/jpeg'});
 fireEvent.change(input,{target:{files:[file]}});
 await waitFor(()=>assert.match(target().querySelector('.article-upload-status.error').textContent,/파일 형식을 확인하세요/));
 assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks.find(b=>b.id===photo.id).items.length,0);
 fireEvent.change(input,{target:{files:[file]}});
 await waitFor(()=>assert.match(target().querySelector('.article-upload-status.success').textContent,/연결 완료/));
 const saved=JSON.parse(localStorage.getItem(key)).article;
 assert.equal(saved.blocks.find(b=>b.id===photo.id).items.length,1);
 assert.equal(saved.blocks.find(b=>b.id===photo.id).items[0].src,src);
 assert.equal(saved.blocks.find(b=>b.id===video.id).items[0].src,'assets/video.mov');
 assert.equal(requests,2);
});

test('new video gets a first-frame poster, and a custom image replaces only its poster reference',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='영상 썸네일';
 const media=newBlock(randomUUID(),'media');a.blocks.push(media);
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 const videoSrc='assets/writing/shared/'+('1'.repeat(64))+'.mp4',posterSrc='assets/writing/shared/'+('2'.repeat(64))+'.jpg',customSrc='assets/writing/shared/'+('3'.repeat(64))+'.jpg';
 const posted=[];let captureInput;
 globalThis.fetch=async(url,opts)=>{
  if(url==='/api/articles/media'&&opts?.method==='POST'){
   const f=opts.body.get('file');posted.push(f.name);
   return {ok:true,json:async()=>({src:f.type.startsWith('video/')?videoSrc:f.name==='video-first-frame.jpg'?posterSrc:customSrc})};
  }
  return {ok:true,json:async()=>({articles:[],writable:true})};
 };
 const screen=render(<ArticleWriter capturePoster={async source=>{captureInput=source;return new File(['frame'],'video-first-frame.jpg',{type:'image/jpeg'})}}/>);
 const input=await screen.findByLabelText('사진·영상 추가');
 await waitFor(()=>assert.equal(input.disabled,false));
 const video=new File(['video'],'clip.mp4',{type:'video/mp4'});
 fireEvent.change(input,{target:{files:[video]}});
 const getItem=()=>JSON.parse(localStorage.getItem(key)).article.blocks.find(b=>b.id===media.id).items[0];
 await waitFor(()=>assert.equal(getItem()?.poster,posterSrc));
 assert.equal(getItem().src,videoSrc);assert.equal(captureInput.name,'clip.mp4');
 assert.deepEqual(posted,['clip.mp4','video-first-frame.jpg']);
 assert.ok(screen.container.querySelector('.document-media-grid video').poster);
 const imageInput=screen.getByLabelText('포스터 이미지 선택');
 fireEvent.change(imageInput,{target:{files:[new File(['custom'],'poster.jpg',{type:'image/jpeg'})]}});
 await waitFor(()=>assert.equal(getItem().poster,customSrc));
 assert.equal(getItem().src,videoSrc);assert.equal(posted.length,3);
 // The first-frame control can restore the generated poster without replacing the video.
 fireEvent.click(screen.getByRole('button',{name:'첫 프레임으로 지정'}));
 await waitFor(()=>assert.equal(getItem().poster,posterSrc));
 assert.equal(getItem().src,videoSrc);
 assert.match(captureInput,/^\/api\/articles\/media\?video=/);
});
test('video remains attached when first-frame capture fails',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='영상';
 const media=newBlock(randomUUID(),'media');a.blocks.push(media);
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 const videoSrc='assets/writing/shared/'+('4'.repeat(64))+'.mp4';
 let requests=0;
 globalThis.fetch=async(url,opts)=>url==='/api/articles/media'&&opts?.method==='POST'?(requests++,{ok:true,json:async()=>({src:videoSrc})}):{ok:true,json:async()=>({articles:[],writable:true})};
 const screen=render(<ArticleWriter capturePoster={async()=>{throw Error('cannot decode')}}/>);
 const input=await screen.findByLabelText('사진·영상 추가');await waitFor(()=>assert.equal(input.disabled,false));
 fireEvent.change(input,{target:{files:[new File(['video'],'clip.mp4',{type:'video/mp4'})]}});
 await waitFor(()=>assert.match(screen.container.querySelector('.article-upload-status.error').textContent,/영상은 저장되었습니다/));
 const item=JSON.parse(localStorage.getItem(key)).article.blocks.find(b=>b.id===media.id).items[0];assert.equal(item.src,videoSrc);assert.equal(item.poster,'');assert.equal(requests,1);
});
test('an existing photo can be selected as a video poster without reupload; failed recapture keeps it',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='영상';
 const media=newBlock(randomUUID(),'media');media.items=[{id:randomUUID(),src:'assets/video.mov',poster:'assets/old.jpg',alt:''}];a.blocks.push(media);
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 let uploads=0;
 globalThis.fetch=async(url,opts)=>{
  if(url==='/api/articles/media'){if(opts?.method==='POST')uploads++;return {ok:true,json:async()=>({items:[{name:'Library photo',src:'assets/library.jpg',kind:'image'},{name:'Other video',src:'assets/other.mov',kind:'video'}]})}}
  return {ok:true,json:async()=>({articles:[],writable:true})};
 };
 const screen=render(<ArticleWriter capturePoster={async()=>{throw Error('remote frame unavailable')}}/>);
 await waitFor(()=>assert.ok(screen.container.querySelector('video')));
 fireEvent.click(screen.getByRole('button',{name:'미디어 · 출처 설정'}));
 await waitFor(()=>assert.equal(screen.getByRole('button',{name:'기존 사진 선택'}).disabled,false));
 fireEvent.click(screen.getByRole('button',{name:'기존 사진 선택'}));
 const choice=await screen.findByRole('button',{name:'Library photo'});
 assert.equal(screen.queryByRole('button',{name:'Other video'}),null);
 fireEvent.click(choice);
 const item=()=>JSON.parse(localStorage.getItem(key)).article.blocks.find(b=>b.id===media.id).items[0];
 await waitFor(()=>assert.equal(item().poster,'assets/library.jpg'));
 fireEvent.click(screen.getByRole('button',{name:'첫 프레임으로 지정'}));
 await waitFor(()=>assert.match(screen.container.querySelector('.article-upload-status.error').textContent,/기존 영상·포스터는 유지/));
 assert.equal(item().poster,'assets/library.jpg');assert.equal(item().src,'assets/video.mov');assert.equal(uploads,0);
});

test('body is a dedicated scrolling region with stable independent language view positions and inline media insertion',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='긴 글';a.blocks[0].ko='첫 문단';
 for(let i=0;i<15;i++){const b=newBlock(randomUUID());b.ko='문단 '+i;a.blocks.push(b)}
 const key='goya-writing-article-v1:'+a.id;
 localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 globalThis.fetch=async()=>({ok:true,json:async()=>({articles:[],writable:true})});
 const screen=render(<ArticleWriter/>);const pane=await screen.findByRole('region',{name:'글 본문 편집 영역'});
 await waitFor(()=>assert.ok(pane.querySelector('.document-toolbar')));
 assert.ok(!pane.contains(screen.getByRole('button',{name:'초안 저장'})));
 assert.ok(!pane.contains(screen.container.querySelector('.article-status-bar')));
 pane.scrollTop=180;
 fireEvent.click(screen.getByRole('button',{name:'한영 검토'}));
 assert.equal(pane.scrollTop,0);
 pane.scrollTop=90;
 fireEvent.click(screen.getByRole('button',{name:'English'}));
 assert.equal(pane.scrollTop,0);
 fireEvent.click(screen.getByRole('button',{name:'한국어 작성'}));
 assert.equal(pane.scrollTop,180);
 fireEvent.click(screen.getByRole('button',{name:'한영 검토'}));
 assert.equal(pane.scrollTop,90);
 fireEvent.click(screen.getByRole('button',{name:'블록 2 뒤에 미디어 추가'}));
 await waitFor(()=>{const blocks=JSON.parse(localStorage.getItem(key)).article.blocks;assert.equal(blocks[2].type,'media');assert.equal(blocks[3].id,a.blocks[2].id)});
});

test('parallel review mirrors every shared photo, local video and embed in both language columns without duplicating stored references',async()=>{
 const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='Shared media';a.blocks[0].ko='한국어';
 const media=newBlock(randomUUID(),'media');media.width=50;media.items=[{id:randomUUID(),src:'assets/photo.jpg',alt:'Photo',poster:''},{id:randomUUID(),src:'assets/video.mp4',alt:'Video',poster:''},{id:randomUUID(),src:'https://www.youtube.com/embed/BaW_jenozKc',alt:'Embed',poster:''}];a.blocks.push(media);
 const key='goya-writing-article-v1:'+a.id;localStorage.setItem(key,JSON.stringify({article:a,sha:null,postSha:null}));localStorage.setItem('goya-writing-article-active-v1',a.id);
 globalThis.fetch=async url=>({ok:true,json:async()=>url==='/api/posts'?{posts:[]}:{articles:[],writable:true}});
 const screen=render(<ArticleWriter/>);await waitFor(()=>assert.ok(screen.getByLabelText('한국어 문서 본문')));
 fireEvent.click(screen.getByRole('button',{name:'한영 검토'}));
 for(const lang of ['ko','en']){
  const column=screen.container.querySelector('[data-media-language="'+lang+'"]');
  assert.equal(column.querySelector('img').getAttribute('src'), 'https://raw.githubusercontent.com/goya-jin/portfolio/main/assets/photo.jpg');
  assert.match(column.querySelector('video').getAttribute('src'),/assets\/video\.mp4$/);
  assert.equal(column.querySelector('iframe').getAttribute('src'),'https://www.youtube.com/embed/BaW_jenozKc');
  assert.equal(column.querySelector('.article-media-grid').style.width,'50%');
 }
 assert.equal(JSON.parse(localStorage.getItem(key)).article.blocks[1].items.length,3);
 fireEvent.click(screen.getByRole('button',{name:'English'}));
 assert.equal(screen.container.querySelectorAll('[data-media-language]').length,1);
 assert.ok(screen.container.querySelector('[data-media-language="en"] iframe'));
});
