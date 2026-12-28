import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {randomUUID} from 'node:crypto';
import {newBlock} from '../lib/article-model.mjs';
const dom=new JSDOM('<!doctype html><html><body></body></html>',{pretendToBeVisual:true});
for(const key of ['window','document','Node','Element','HTMLElement','Text','DocumentFragment','DOMParser','MutationObserver','Event','KeyboardEvent','getComputedStyle'])Object.defineProperty(globalThis,key,{value:key==='getComputedStyle'?dom.window.getComputedStyle.bind(dom.window):dom.window[key],configurable:true,writable:true});
Object.defineProperty(globalThis,'navigator',{value:dom.window.navigator,configurable:true});
const {Editor}=await import('@tiptap/core');
const {default:StarterKit}=await import('@tiptap/starter-kit');
const {ArticleParagraph,ArticleMedia,ArticleIds,blocksToDocument,documentToBlocks,publicationDraft,insertMediaAtCursor}=await import('../lib/article-document.mjs');
function editor(blocks){return new Editor({element:document.createElement('div'),extensions:[StarterKit.configure({paragraph:false,heading:false,blockquote:false,codeBlock:false,bulletList:false,orderedList:false,listItem:false,horizontalRule:false,strike:false,underline:false}),ArticleParagraph,ArticleMedia,ArticleIds],content:blocksToDocument(blocks)})}
test('continuous document preserves source bytes and shared photo metadata; media splits at cursor',()=>{
 const p={...newBlock(randomUUID()),ko:'앞부분 뒷부분'},q={...newBlock(randomUUID()),ko:'**강조** [출처](https://example.com)'};
 const m={...newBlock(randomUUID(),'media'),items:[{id:randomUUID(),src:'assets/photo.jpg',alt:'caption',sourceName:'Archive',sourceUrl:'https://example.com?q=1'}]};
 const old=[p,m,q],e=editor(old);
 try{
  assert.deepEqual(documentToBlocks(e.getJSON(),old),old);
  e.commands.setTextSelection(5);
  const inserted=insertMediaAtCursor(e);
  const rows=documentToBlocks(e.getJSON(),old);
  assert.equal(rows[0].id,p.id);assert.equal(rows[0].ko,'앞부분 ');assert.equal(rows[1].id,inserted.id);assert.equal(rows[2].ko,'뒷부분');
  assert.deepEqual(rows[3],m);assert.deepEqual(rows[4],q);assert.equal(new Set(rows.map(b=>b.id)).size,5);
 }finally{e.destroy()}
});
test('Enter splits into unique IDs; empty scaffolding stays in draft only',()=>{
 const p={...newBlock(randomUUID()),ko:'첫 문단'},e=editor([p]);
 try{e.commands.setTextSelection(1+p.ko.length);e.commands.splitBlock();
  const rows=documentToBlocks(e.getJSON(),[p]);assert.equal(rows.length,2);assert.equal(rows[0].id,p.id);assert.notEqual(rows[1].id,p.id);
  assert.equal(rows[1].ko,'');assert.equal(publicationDraft({blocks:rows}).blocks.length,1);
 }finally{e.destroy()}
});


test('pasted inline CSS cannot become a paragraph type; headings and saved source survive',()=>{const p={...newBlock(randomUUID()),ko:'**Original**',style:'color:red; font-weight:400'},e=editor([p]);try{assert.deepEqual(documentToBlocks(e.getJSON(),[p]),[{...p,style:'paragraph'}]);e.commands.setContent('<p style="color:red">Pasted</p><h2 style="color:blue">Heading</h2>');const rows=documentToBlocks(e.getJSON());assert.deepEqual(rows.map(b=>b.style),['paragraph','heading']);assert.deepEqual(rows.map(b=>b.ko),['Pasted','Heading']);}finally{e.destroy()}});
