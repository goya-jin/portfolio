import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {newArticle,newBlock,approveBlock,titleKey} from '../lib/article-model.mjs';
import {targetsForArticle,translationInput,applySuggestion,validateTranslationInput,checkTranslationOutput} from '../lib/article-translation.mjs';
import {translateWithOpenAI,validPreviewSecret} from '../lib/translation-service.mjs';
function article(){const a=newArticle(randomUUID(),'2026-12-24',randomUUID);a.title='제목';a.titleEn='Title';a.titleApproval=titleKey(a);a.blocks[0].ko='원문';a.translations[a.blocks[0].id]=approveBlock(a.blocks[0],{text:'Approved English'});return a}
test('only changed text is a target, existing translation preserved until explicit apply, stale proposals rejected',()=>{
 const a=article(),b=a.blocks[0];assert.equal(targetsForArticle(a).length,0);b.ko='새 원문';
 const t=targetsForArticle(a)[0];assert.equal(t.current,'Approved English');const s={...t,text:'New English'};
 const after=applySuggestion(a,s);assert.equal(a.translations[b.id].text,'Approved English');assert.equal(after.translations[b.id].text,'New English');assert.equal(after.translations[b.id].approvedSource,null);
 assert.throws(()=>applySuggestion(after,s),/변경/);b.ko='다시 수정';assert.throws(()=>applySuggestion(a,s),/변경/);
});
test('server sends structured text only to OpenAI; strict ID response and usage; secret required',async()=>{
 const a=article(),m={...newBlock(randomUUID(),'media'),items:[{id:randomUUID(),src:'assets/private.jpg',alt:'사진',sourceUrl:'https://example.com/private'}]};a.blocks.push(m);
 const targets=targetsForArticle(a),input=translationInput(a,targets,{style:'Dry and concise',examples:'KOR / ENG'});assert.equal(targets.length,1);assert.doesNotMatch(JSON.stringify(input),/assets\/private|example.com/);
 const rows=targets.map(t=>({id:t.id,text:'Photo'}));
 const result=await translateWithOpenAI(input,{key:'test-only',fetcher:async(url,request)=>{assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(request.body);assert.equal(body.store,false);assert.equal(body.text.format.strict,true);assert.equal(body.model,'gpt-5.4-mini');return {ok:true,json:async()=>({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify({translations:rows})}]}],usage:{input_tokens:10,output_tokens:3}})}}});
 assert.deepEqual(result.translations,rows);assert.deepEqual(result.usage,{input:10,output:3});
 assert.throws(()=>checkTranslationOutput({translations:[{id:'title',text:'wrong'}]},targets),/불일치/);
 assert.throws(()=>validateTranslationInput({...input,targets:[...input.targets,...input.targets]}),/문단/);
 assert.equal(validPreviewSecret('x'.repeat(24),'x'.repeat(24)),true);assert.equal(validPreviewSecret('wrong','x'.repeat(24)),false);assert.equal(validPreviewSecret('short','short'),false);
});
