import '../(owner)/write/article-writer.css';
import {notFound} from 'next/navigation';
import {writingSandbox} from '../../lib/preview-policy.mjs';
import ArticleWriter from '../(owner)/write/article-writer';
export const dynamic='force-dynamic';
export default function WritingCMSPreview(){
 if(!writingSandbox())notFound();
 return <main className="projects-workspace"><h1>Writing CMS · 테스트</h1><p className="notice">운영 사이트와 완전히 분리된 테스트입니다. 입력, 미디어, 발행본은 이 브라우저에만 저장됩니다. 실제 GitHub 및 Vercel 저장소, 공유 링크, 방문 기록은 변경되지 않습니다.</p><nav className="article-controls"><a href="/writing-cms-preview/legacy">기존 글 스타일 테스트 · 초파리</a></nav><ArticleWriter sandboxMode/></main>;
}
