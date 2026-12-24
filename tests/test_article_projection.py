"""Use the actual Pages builder on a disposable copy: never publish a test article."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
class ArticleProjectionTest(unittest.TestCase):
    def test_bilingual_sample_preserves_existing_sources_and_public_routes(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            for name in ['content','writing','scripts']:
                shutil.copytree(ROOT/name, root/name)
            for pattern in ('*.html','*.js','*.css'):
                for path in ROOT.glob(pattern):
                    shutil.copy2(path, root/path.name)
            def build():
                subprocess.run(['python',str(root/'scripts/build_writing.py')],check=True,cwd=root,capture_output=True)
            old_sources = {p.name:p.read_bytes() for p in (root/'content/posts').glob('*.md')}
            build()
            old_pages = set(p.relative_to(root) for p in (root/'writing').rglob('index.html'))
            code = """
import {randomUUID} from 'node:crypto';
import {newArticle,newBlock,approveBlock,titleKey,publication,projectPost} from './management/lib/article-model.mjs';
const a=newArticle(randomUUID(),'2026-12-24',randomUUID);
a.title='테스트'; a.titleEn='Test'; a.titleApproval=titleKey(a);
a.blocks[0].ko='원본 첫 문단';
const media=newBlock(randomUUID(),'media');
media.items=[{id:randomUUID(),src:'assets/writing/sample.jpg',alt:'사진',poster:''}];
media.koCaption='사진 캡션'; a.blocks.push(media);
a.translations[a.blocks[0].id]=approveBlock(a.blocks[0],{text:'First paragraph'});
a.translations[media.id]=approveBlock(media,{caption:'Image caption',alts:{[media.items[0].id]:'Image'}});
const saved=publication(a,null,'both');
console.log(JSON.stringify({slug:a.slug,projection:projectPost(saved)}));
"""
            result=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=ROOT))
            (root/'content/posts'/f"{result['slug']}.md").write_text(result['projection'],encoding='utf8')
            build()
            pages=set(p.relative_to(root) for p in (root/'writing').rglob('index.html'))
            self.assertTrue(old_pages <= pages)
            for name,original in old_sources.items():
                self.assertEqual((root/'content/posts'/name).read_bytes(),original)
            html=(root/'writing'/result['slug']/'index.html').read_text()
            for marker in ('writing-group-panel-1','writing-group-panel-2','(KOR)','(ENG)','원본 첫 문단','First paragraph','사진 캡션','Image caption','data-site-version'):
                self.assertIn(marker,html)
            self.assertEqual(html.count('src="../../assets/writing/sample.jpg"'),2)
            css=(root/'writing/writing.css').read_text()
            self.assertIn('grid-template-columns:repeat(2,minmax(0,1fr))',css)
            self.assertIn('.writing-group-tabs{display:flex',css)
