import {escapeHTML,renderBlocks} from './article-model.mjs';
import {BASE_TYPOGRAPHY} from './article-typography.mjs';
import {WRITING_PUBLIC_CSS} from './writing-public-css.mjs';
// Layout and font rules mirror public Writing; no analytics or navigation links in the sandbox.
export function articlePreviewHTML(article,{mode='both',resolveMedia,sandboxMode=false}={}){
 const published=article.publishedEnglish;
 const ko=article.legacy?article.legacy.body.replaceAll('../../assets/','https://raw.githubusercontent.com/goya-jin/portfolio/main/assets/'):renderBlocks(article.blocks,article.translations,'ko',{preview:true,resolveMedia,typography:article.typography});
 const en=renderBlocks(article.blocks,article.translations,'en',{preview:true,resolveMedia,typography:article.typography});
 const old=published?renderBlocks(published.blocks,published.translations,'en',{preview:true,resolveMedia,typography:published.typography}):'';
 const english=mode==='old'?old:en,engActive=mode==='en'||mode==='old';
 const csp=sandboxMode?"<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; img-src data:; media-src data:; style-src 'unsafe-inline' https://use.typekit.net; font-src https://use.typekit.net https://p.typekit.net\">":"";
 const title=escapeHTML(article.title+' | '+(mode==='old'?published?.title||'':article.titleEn));
 return '<!doctype html><html lang="ko" style="--writing-font-size:'+BASE_TYPOGRAPHY.fontSize+'px;--writing-line-height:'+BASE_TYPOGRAPHY.lineHeight+';--writing-paragraph-gap:1.2em"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+csp+'<style>'+WRITING_PUBLIC_CSS+'</style></head><body class="split-post"><header><p>~goya jin</p></header><main><section class="reading-document"><header class="reading-post-heading"><h1>'+title+'</h1><p><time>'+escapeHTML(article.date)+'</time></p></header><div class="writing-group-tabs"><button disabled aria-pressed="'+String(!engActive)+'">(KOR)</button><button disabled aria-pressed="'+String(engActive)+'">(ENG)</button></div><div class="writing-reading-columns"><section class="writing-reading-panel"'+(!engActive?' data-mobile-active':'')+'><article id="writing-group-1">'+ko+'</article></section><section class="writing-reading-panel"'+(engActive?' data-mobile-active':'')+'><article id="writing-group-2">'+english+'</article></section></div></section></main><footer><hr><p>HYUNJIN KIM · Email</p></footer></body></html>';
}
