import {Node,Extension} from '@tiptap/core';
import {Plugin} from '@tiptap/pm/state';
import {validFontSize,validWeight} from './article-typography.mjs';
import {ID,newBlock,safeLink,normalizeParagraphStyle,normalizeDraftStyles} from './article-model.mjs';
const makeId=()=>globalThis.crypto.randomUUID();
const markPattern=/\[([^\]\n]+)\]\(([^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|\x60([^\x60\n]+)\x60/g;
function textNodes(s,marks=[]){
 const result=[];String(s||'').split('\n').forEach((part,i)=>{if(i)result.push({type:'hardBreak'});if(part)result.push({type:'text',text:part,...(marks.length?{marks}: {})})});return result;
}
function inlineNodes(s,style){
 if(style==='code')return textNodes(s);
 let at=0,out=[];for(const m of String(s||'').matchAll(markPattern)){
  out.push(...textNodes(s.slice(at,m.index)));const href=m[1]&&safeLink(m[2]);
  if(m[1])out.push(...textNodes(href?m[1]:m[0],href?[{type:'link',attrs:{href}}]:[]));
  else out.push(...textNodes(m[3]||m[4]||m[5],[{type:m[3]?'bold':m[4]?'italic':'code'}]));
  at=m.index+m[0].length;
 }
 return out.concat(textNodes(String(s||'').slice(at)));
}
function inlineString(nodes,style){
 return (nodes||[]).map(n=>{
  if(n.type==='hardBreak')return '\n';if(n.type!=='text')return '';
  const value=n.text||'';if(style==='code')return value;
  const marks=n.marks||[],link=marks.find(m=>m.type==='link'),href=safeLink(link?.attrs?.href),has=k=>marks.some(m=>m.type===k);
  // Match the existing static renderer's inline grammar; do not serialize nested markup.
  if(href&&!/[\]\n]/.test(value))return '['+value+']('+href+')';
  if(has('code')&&!value.includes('\x60'))return '\x60'+value+'\x60';
  if(has('bold')&&!value.includes('*'))return '**'+value+'**';
  if(has('italic')&&!value.includes('*'))return '*'+value+'*';
  return value;
 }).join('');
}
export function blocksToDocument(blocks,uid=makeId){
 return {type:'doc',content:(blocks?.length?blocks:[newBlock(uid())]).map(b=>b.type==='media'?{type:'articleMedia',attrs:{id:b.id,data:b}}:{type:'paragraph',attrs:{id:b.id,style:normalizeParagraphStyle(b.style),align:b.align,spaceAfter:b.spaceAfter,fontSize:b.fontSize??null,fontWeight:b.fontWeight??null},content:inlineNodes(b.ko,normalizeParagraphStyle(b.style))})};
}
export function documentToBlocks(doc,previous=[],uid=makeId){
 const old=new Map(previous.map(b=>[b.id,b])),used=new Set();
 return (doc.content||[]).map(n=>{
  let id=n.attrs?.id;if(!ID.test(id||'')||used.has(id))id=uid();used.add(id);
  if(n.type==='articleMedia')return {...newBlock(id,'media'),...n.attrs.data,id,type:'media'};
  const style=normalizeParagraphStyle(n.attrs?.style),last=old.get(id),actual=inlineString(n.content,style);
  // Keep exact source bytes and approvals when the editor's normalized representation is unchanged.
  const was=last?.type==='text'?inlineString(inlineNodes(last.ko,normalizeParagraphStyle(last.style)),normalizeParagraphStyle(last.style)):null;
  const {fontSize:_size,fontWeight:_weight,...rest}=last||{};
  return {...newBlock(id),...rest,...(validFontSize(n.attrs?.fontSize)?{fontSize:n.attrs.fontSize}:{}),...(validWeight(n.attrs?.fontWeight)?{fontWeight:n.attrs.fontWeight}:{}),id,type:'text',style,align:n.attrs?.align||'left',spaceAfter:n.attrs?.spaceAfter??1.2,ko:last?.type==='text'&&normalizeParagraphStyle(last.style)===style&&actual===was?last.ko:actual};
 });
}
export function publicationDraft(a){return {...a,blocks:normalizeDraftStyles(a).blocks.filter(b=>b.type==='text'?b.ko.replace(/[\u200B-\u200D\uFEFF]/g,'').trim():b.type!=='media'||b.items.length)}}
export const ArticleParagraph=Node.create({
 name:'paragraph',priority:1000,group:'block',content:'inline*',
 addAttributes(){return {id:{default:null,rendered:false},style:{default:'paragraph',rendered:false,parseHTML:element=>element.hasAttribute('data-article-style')?normalizeParagraphStyle(element.getAttribute('data-article-style')):/^H[1-6]$/.test(element.tagName)?'heading':'paragraph'},align:{default:'left',rendered:false},spaceAfter:{default:1.2,rendered:false},fontSize:{default:null,rendered:false},fontWeight:{default:null,rendered:false}}},
 parseHTML(){return [{tag:'p'},{tag:'h1',getAttrs:()=>({style:'heading'})},{tag:'h2',getAttrs:()=>({style:'heading'})},{tag:'h3',getAttrs:()=>({style:'heading'})}]},
 renderHTML({node}){return ['p',{'data-article-paragraph':node.attrs.id||'','data-article-style':normalizeParagraphStyle(node.attrs.style),class:'document-style-'+normalizeParagraphStyle(node.attrs.style),style:'text-align:'+node.attrs.align+';margin-bottom:'+node.attrs.spaceAfter+'em'+(validFontSize(node.attrs.fontSize)?';font-size:'+node.attrs.fontSize+'px':'')+(validWeight(node.attrs.fontWeight)?';font-weight:'+node.attrs.fontWeight:'')},0]}
});
export const ArticleMedia=Node.create({
 name:'articleMedia',group:'block',atom:true,selectable:true,draggable:true,
 addAttributes(){return {id:{default:null,rendered:false},data:{default:null,rendered:false}}},
 parseHTML(){return []},renderHTML(){return ['div',{'data-article-media':'true'}]}
});
export const ArticleIds=Extension.create({
 name:'articleIds',
 addProseMirrorPlugins(){return [new Plugin({
  appendTransaction(transactions,oldState,state){
   if(!transactions.some(t=>t.docChanged))return null;
   const previous=new Map(),groups=new Map(),invalid=[];
   oldState.doc.forEach(n=>{if(n.attrs.id)previous.set(n.attrs.id,n)});
   state.doc.forEach((n,pos)=>{const id=n.attrs.id;if(!ID.test(id||'')){invalid.push({n,pos});return}if(!groups.has(id))groups.set(id,[]);groups.get(id).push({n,pos})});
   for(const [id,list] of groups){if(list.length<2)continue;const old=previous.get(id);
    const keep=list.find(x=>old&&x.n.type===old.type&&x.n.content.eq(old.content))||list.find(x=>x.n.textContent.trim())||list[0];invalid.push(...list.filter(x=>x!==keep))}
   if(!invalid.length)return null;const tr=state.tr;
   for(const {n,pos} of invalid){const id=makeId();tr.setNodeMarkup(pos,undefined,{...n.attrs,id,...(n.type.name==='articleMedia'?{data:{...n.attrs.data,id}}:{})})}
   return tr.setMeta('addToHistory',false);
  }
 })]}
});
// Split at the live cursor without removing selected text. Keep original ID on the surviving original paragraph.
export function insertMediaAtCursor(editor,{uid=makeId}={}){
 const {state,view}=editor,{$from}=state.selection,schema=state.schema;
 const id=uid(),media=schema.nodes.articleMedia.create({id,data:newBlock(id,'media')});
 const following=()=>schema.nodes.paragraph.create({id:uid()});
 const tr=state.tr;let position;
 if($from.depth===1&&$from.parent.type.name==='paragraph'){
  const p=$from.parent,start=$from.before(1),end=$from.after(1),offset=$from.parentOffset;
  const before=p.content.cut(0,offset),after=p.content.cut(offset);
  const nodes=[];
  if(before.size)nodes.push(p.type.create(p.attrs,before,p.marks));
  nodes.push(media);
  if(after.size)nodes.push(p.type.create({...p.attrs,id:before.size?uid():p.attrs.id},after,p.marks));
  else nodes.push(following());
  position=start+(before.size?nodes[0].nodeSize:0);
  tr.replaceWith(start,end,nodes);
 }else{
  const pos=$from.depth?$from.after(1):$from.pos;position=pos;tr.insert(pos,[media,following()]);
 }
 view.dispatch(tr);
 return {id,position};
}

