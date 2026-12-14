#!/usr/bin/env python3
from html.parser import HTMLParser
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
POSTER_PREFIX = "assets/video-posters/"

class Videos(HTMLParser):
    def __init__(self):
        super().__init__()
        self.items = []
        self.current = None
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "video":
            self.current = attrs
            self.current["source"] = attrs.get("src", "")
        elif tag == "source" and self.current is not None and not self.current["source"]:
            self.current["source"] = attrs.get("src", "")
    def handle_endtag(self, tag):
        if tag == "video" and self.current is not None:
            self.items.append(self.current)
            self.current = None

def main():
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise SystemExit("ffmpeg is required to generate video posters")
    videos = []
    for page in sorted(ROOT.glob("*.html")):
        parser = Videos()
        parser.feed(page.read_text(encoding="utf-8"))
        for video in parser.items:
            src, poster = video.get("source", ""), video.get("poster", "")
            if page.name == "space-event.html" and src == "https://pkxsjnguqg7smtig.public.blob.vercel-storage.com/portfolio-videos/82f60d70-ae87-42ee-b59c-7273276cc443-tA0OcnkMO59oJOjN1yxJC8xM6bIknM.mp4" and poster == "assets/video-posters/san-jose-full-resolution.jpg":
                videos.append((src, ROOT / poster, page.name))
                continue
            if not src.startswith("assets/"):
                continue
            if not poster.startswith(POSTER_PREFIX) or not poster.endswith(".jpg"):
                raise SystemExit(f"{page.name}: missing generated poster reference for {src}")
            source = ROOT / src.split("?", 1)[0]
            target = ROOT / poster
            if not source.is_file():
                raise SystemExit(f"{page.name}: video file not found: {source}")
            videos.append((source, target, page.name))
    POSTER_DIR = ROOT / POSTER_PREFIX
    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    generated = set()
    for source, target, page in videos:
        if target in generated:
            continue
        generated.add(target)
        target.parent.mkdir(parents=True, exist_ok=True)
        remote_san_jose = isinstance(source, str) and target.name == "san-jose-full-resolution.jpg"
        result = subprocess.run(
            [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(source),
             "-frames:v", "1", *(["-q:v", "1"] if remote_san_jose else ["-vf", "scale='min(960,iw)':-2", "-q:v", "3"]), str(target)],
            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True
        )
        if result.returncode or not target.is_file() or target.stat().st_size == 0:
            if remote_san_jose:
                # Keep the portfolio deployable if the remote video is temporarily inaccessible.
                from urllib.request import urlopen
                try:
                    with urlopen("https://pkxsjnguqg7smtig.public.blob.vercel-storage.com/portfolio-posters/5a160c43-641d-4a91-bc5a-0c0975249bbc-QXzA9oIUj2mFAMvyHF8Wnepp3UABBA.jpg", timeout=20) as response:
                        target.write_bytes(response.read())
                    print("Warning: San Jose full-resolution extraction failed; using previous poster.", file=sys.stderr)
                    continue
                except Exception:
                    print("Warning: San Jose poster unavailable; using native video preview.", file=sys.stderr)
                    target.unlink(missing_ok=True)
                    page_file = ROOT / page
                    page_file.write_text(page_file.read_text(encoding="utf-8").replace(' poster="assets/video-posters/san-jose-full-resolution.jpg"\', ""), encoding="utf-8")
                    continue
            raise SystemExit(f"Could not extract first frame from {source}: {result.stderr.strip()}")
    print(f"Generated {len(generated)} first-frame video posters.")

if __name__ == "__main__":
    main()
