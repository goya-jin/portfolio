import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {load} from 'cheerio';
import {LEGACY_SHA256,LEGACY_SOURCE_URL,LEGACY_SLUG,parseLegacySource} from './legacy-writing-preview.mjs';
export async function readLegacySample({read=readFile,fetcher=fetch}={}){
 let bytes;
 try{bytes=await read(new URL('../../content/posts/'+LEGACY_SLUG+'.md',import.meta.url))}
 catch{
  const response=await fetcher(LEGACY_SOURCE_URL,{cache:'force-cache',redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('원본 파일을 불러올 수 없습니다: '+response.status);
  bytes=Buffer.from(await response.arrayBuffer());
 }
 if(createHash('sha256').update(bytes).digest('hex')!==LEGACY_SHA256)throw Error('원본 무결성 검증에 실패했습니다. 테스트를 중단합니다.');
 const post=parseLegacySource(bytes.toString('utf8'));
 const $=load(post.body,null,false);
 const blocks=$.root().children().toArray().map((node,i)=>({index:i+1,tag:node.tagName,label:$(node).text().replace(/\s+/g,' ').trim().slice(0,90)||$(node).find('img').attr('alt')||node.tagName}));
 return {...post,blocks,counts:{images:$('img').length,embeds:$('iframe').length,quotes:$('blockquote.twitter-tweet').length,sourceNotes:$('[data-photo-source]').length}};
}
