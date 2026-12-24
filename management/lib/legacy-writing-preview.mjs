import {escapeHTML} from './article-model.mjs';
import {WRITING_PUBLIC_CSS} from './writing-public-css.mjs';
import {BASE_TYPOGRAPHY,resolvedTypography,validFontSize,validWeight} from './article-typography.mjs';
// Pinned public source; not a new post or a migrated copy.
export const LEGACY_SLUG='2026-09-06-cc2f386cd193';
export const LEGACY_REVISION='13a1332e625bbb1610a7fa545979c4d218cc759a';
export const LEGACY_SOURCE_URL='https://raw.githubusercontent.com/goya-jin/portfolio/'+LEGACY_REVISION+'/content/posts/'+LEGACY_SLUG+'.md';
export const LEGACY_SHA256='081658b04c7780729d9be9258a09d3d08bbf33554d77053775f9268e35c11188';
export function parseLegacySource(source){
 const at=source.indexOf('\n---\n');
 if(at<0)throw new Error('원본 형식 오류');
 const meta=JSON.parse(source.slice(0,at)),body=source.slice(at+5);
 if(meta.format!=='html'||meta.splitView||meta.secondGroup||meta.css||typeof meta.title!=='string'||typeof meta.date!=='string')throw new Error('이 테스트에서 지원하지 않는 기존 글 구조입니다.');
 return {title:meta.title,date:meta.date,body};
}
export function legacyPreviewHTML(post,{typography=BASE_TYPOGRAPHY,overrides={},count=0}={}){
 const t=resolvedTypography(typography);
 // Bound and validate every selector and declaration. The exact source body is inserted unedited.
 const styles=Object.entries(overrides).flatMap(([index,v])=>{
  const n=Number(index);if(!Number.isInteger(n)||n<1||n>count||String(n)!==index||!v)return [];
  const rules=[validFontSize(v.fontSize)?'font-size:'+v.fontSize+'px;':'',validWeight(v.fontWeight)?'font-weight:'+v.fontWeight+';':''].join('');
  return rules?['article>:nth-child('+(n+2)+'){'+rules+'}']:[];
 }).join('');
 const csp="default-src 'none'; img-src https://raw.githubusercontent.com; media-src 'none'; frame-src 'none'; style-src 'unsafe-inline' https://use.typekit.net; font-src https://use.typekit.net https://p.typekit.net; base-uri https://raw.githubusercontent.com; form-action 'none'";
 const base='https://raw.githubusercontent.com/goya-jin/portfolio/'+LEGACY_REVISION+'/writing/'+LEGACY_SLUG+'/index.html';
 const custom='article{font-weight:'+t.fontWeight+'}article a{pointer-events:none;}'+styles;
 return '<!doctype html><html lang="ko" style="--writing-font-size:'+t.fontSize+'px;--writing-line-height:'+t.lineHeight+';--writing-paragraph-gap:1.2em"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><base href="'+base+'"><style>'+WRITING_PUBLIC_CSS+'\n'+custom+'</style></head><body><header><p>~goya jin</p><nav>About · Posts · Portfolio</nav></header><main><article><h1>'+escapeHTML(post.title)+'</h1><p><time>'+escapeHTML(post.date)+'</time></p>'+post.body+'</article></main><footer><hr><p>HYUNJIN KIM · Email</p></footer></body></html>';
}
