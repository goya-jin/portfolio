import '../../(owner)/write/article-writer.css';
import {notFound} from 'next/navigation';
import {writingSandbox} from '../../../lib/preview-policy.mjs';
import {readLegacySample} from '../../../lib/legacy-writing-source.mjs';
import LegacyPreview from './legacy-preview';
export const dynamic='force-dynamic';
export default async function LegacySample(){
 if(!writingSandbox())notFound();
 let post;
 try{post=await readLegacySample()}catch(e){return <main className="projects-workspace"><a href="/writing-cms-preview">← 새 CMS</a><h1>기존 Writing 테스트</h1><p role="alert">{e.message}</p></main>}
 return <main className="projects-workspace"><a href="/writing-cms-preview">← 새 CMS</a><h1>기존 Writing · 스타일 테스트</h1><p className="notice">초파리 글 한 편을 고정된 원본에서 읽어 옵니다. 기존 게시글과 신규 CMS 데이터는 수정하지 않습니다. 현재 원본은 단일 문서로 보존합니다.</p><LegacyPreview post={post}/></main>;
}
