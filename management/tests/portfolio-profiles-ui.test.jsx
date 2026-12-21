import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
const dom=new JSDOM('<!doctype html><html><body></body></html>',{url:'https://goya-jin-management.vercel.app',pretendToBeVisual:true});
for(const key of ['window','document','Node','Element','HTMLElement','Event','MouseEvent','KeyboardEvent','localStorage'])Object.defineProperty(globalThis,key,{value:dom.window[key],configurable:true,writable:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.ResizeObserver=class{observe(){ } disconnect(){ }};
globalThis.React=await import('react');
const {render,fireEvent,waitFor,cleanup}=await import('@testing-library/react');
const {default:Profiles}=await import('../app/(owner)/portfolio-profiles/profiles.jsx');
const cards=['Jelly','Bratz','Bold'].map(title=>({id:title.toLowerCase()+'.html',path:title.toLowerCase()+'.html',title,group:'Brand',thumb:''}));
const archive=[{path:'fig.html',title:'Fig',group:'Film'}];
const catalog={cards,archive,projects:[...cards,...archive]};
test.afterEach(()=>{cleanup();localStorage.clear()});
function setup(){
 let calls=[],links=[{id:'existing',label:'Existing share',createdAt:'2026-12-01',revokedAt:null}];
 globalThis.fetch=async(url,options={})=>{
  if(!options.method)return {ok:true,json:async()=>({links,catalog})};
  const body=JSON.parse(options.body);calls.push({method:options.method,...body});
  if(body.action==='preview')return {ok:true,json:async()=>({html:'<p>Draft preview</p>'})};
  if(options.method==='POST'){
   const entry={id:'new-id',label:body.label,profile:body.profile,createdAt:'2026-12-21',revokedAt:null};links=[...links,entry];
   return {ok:true,json:async()=>({entry,url:'https://goya-jin-management.vercel.app/s/example/index.html'})};
  }
  const entry={...links.find(x=>x.id===body.id),label:body.label,profile:body.profile};
  links=links.map(x=>x.id===entry.id?entry:x);return {ok:true,json:async()=>({entry})};
 };
 return calls;
}
test('default is read-only; create, choose, order, hide, preview mode, save and duplicate',async()=>{
 const calls=setup(),screen=render(<Profiles/>);
 await waitFor(()=>assert.ok(screen.getByRole('checkbox',{name:'Jelly 랜딩 노출'}).disabled));
 fireEvent.click(screen.getAllByRole('button',{name:'＋ 새 프로필 만들기'})[0]);
 fireEvent.change(screen.getByRole('textbox',{name:'프로필 이름'}),{target:{value:'OAK Application'}});
 fireEvent.click(screen.getByRole('checkbox',{name:'Bratz 랜딩 노출'}));
 fireEvent.click(screen.getByRole('button',{name:'Bold 위로'}));
 fireEvent.click(screen.getByRole('button',{name:'Jelly 목차 숨기기'}));
 fireEvent.click(screen.getByRole('button',{name:'모바일 미리보기'}));
 assert.equal(screen.getByRole('button',{name:'모바일 미리보기'}).getAttribute('aria-pressed'),'true');
 fireEvent.click(screen.getByRole('button',{name:'저장하기'}));
 await waitFor(()=>assert.ok(screen.getByText(/프로필과 공유 링크를 만들었습니다/)));
 const call=calls.find(c=>c.method==='POST'&&c.action==='profile');
 assert.deepEqual(call.profile.order,['jelly.html','bold.html','bratz.html']);
 assert.deepEqual(call.profile.featured,['bold.html']);assert.deepEqual(call.profile.hidden,['jelly.html']);
 assert.ok(localStorage.getItem('portfolio-profile-owned-links-v1').includes('new-id'));
 fireEvent.click(screen.getByRole('button',{name:'복제해서 만들기'}));
 assert.equal(screen.getByRole('textbox',{name:'프로필 이름'}).value,'OAK Application copy');
 assert.equal(screen.getByRole('checkbox',{name:'Bold 랜딩 노출'}).checked,true);
});
test('editing an already-issued link PATCHes the same id, preserving link identity',async()=>{
 const calls=setup(),screen=render(<Profiles/>);
 await waitFor(()=>assert.ok(screen.getByRole('button',{name:/Existing share/})));
 fireEvent.click(screen.getByRole('button',{name:/Existing share/}));
 fireEvent.click(screen.getByRole('checkbox',{name:'Bratz 랜딩 노출'}));
 fireEvent.click(screen.getByRole('button',{name:'저장하기'}));
 await waitFor(()=>assert.ok(screen.getByText(/기존 공유 링크에 반영됩니다/)));
 const update=calls.find(c=>c.method==='PATCH');
 assert.equal(update.id,'existing');assert.deepEqual(update.profile.featured,['jelly.html','bold.html']);
 assert.equal(calls.filter(c=>c.method==='POST'&&c.action==='profile').length,0);
});
