# Writing CMS preview — continuous document and translation

Test only on the `writing-cms-v2` preview deployment. Existing articles and production paths are not migrated. Preview drafts, simulated publications and uploaded test media are browser-local. Do not clear site data until finished testing.

## OpenAI connection (optional)
1. Check OpenAI API project balance and create a dedicated API key at https://platform.openai.com/api-keys.
2. In the Vercel management project, Settings → Environment Variables, add:
   - `OPENAI_API_KEY`: the project API key, server-only.
   - `WRITING_TRANSLATION_PREVIEW_SECRET`: a unique password of at least 24 characters (prefer 32+ randomly generated).
   - Optional `OPENAI_TRANSLATION_MODEL`: default `gpt-5.4-mini`.
3. Select **Preview** only, scoped to **writing-cms-v2**, not Production. Redeploy only the branch preview. Preserve deployment protection.
4. In Writing CMS → 번역 설정 enter the preview secret (not the OpenAI key). It is held in React memory, not browser storage. Configure style and paste representative KR/EN pairs, or save approved examples individually.
5. Use API 없이 예시 초안 테스트 for a free, explicitly marked simulation; or GPT 번역 · 신규/변경 to send selected source text, current article context and style examples after explicit confirmation. Media files and media references are not submitted as fields. Text can itself include links.
6. Compare and apply individual proposals, then approve. Existing English and published snapshots are not overwritten by generation. If source or previous target is edited, the proposal cannot apply.

No automatic billable calls. The endpoint uses server-side credentials, structured output, guards against unsolicited calls with preview secret and same-origin checks, and caps request size. In-memory throttling is per function instance, not a global spending limit. Set a dedicated project's budget/usage alerts and monitor usage; do not share either secret. Actual API response is not exercised until the owner configures credentials and initiates a request.

## Review before production
- Type continuously, Enter, paste text, insert a photo/video at the cursor, edit its source name/link; check the parallel review and public PC/mobile preview.
- Check draft persistence, paragraph IDs when splitting, shared images, and changed-source translation review.
- Verify legacy URLs, share tokens and analytics in a separate read-only regression pass; no production deployment without explicit user approval.
- Current inline formatting follows the existing static Markdown renderer; complex nested formatting is not supported.

## Typography
The public baseline is 11px, 500 weight, 1.4 line height and the existing Neue Haas Grotesk family. New CMS articles start at 11px/500/1.6. Existing drafts without typography retain legacy defaults unless explicitly edited. The toolbar changes article-level size, weight and line height; the selected Korean paragraph can override size/weight. English inherits these on both-language publication; Korean-only publication keeps the older English typography snapshot. The public preview embeds the exact checked snapshot of `writing/writing.css`; desktop uses two independent reading regions and mobile uses one active group. Its navigation/tabs are simulated (the outer preview controls set the language), and the sandbox permits the public Typekit font only in addition to local media. If the font service fails the existing fallback family applies. No public CSS, shared settings JSON, content, links or production deployment is changed by this preview update.


## Production release
The owner /write route opens ArticleWriter by default; the previous Writer remains available through the existing-post switch. The one-off legacy sample comparison stays only on the development branch. Existing posts, URLs, media files, sharing and analytics data are not migrated. Configure OPENAI_API_KEY in Production separately if real GPT draft translation is desired; no preview secret is needed in the owner-authenticated production UI.
