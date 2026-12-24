// Preview builds must never reach the live site's owner, share or analytics APIs.
export function writingSandbox(env=process.env){
 return env.VERCEL_ENV==='preview'||env.VERCEL_GIT_COMMIT_REF==='writing-cms-v2'||env.WRITING_CMS_SANDBOX==='1';
}
export function previewPath(path){
 if(path==='/api/articles/translate')return 'translation';
 if(path==='/'||path==='/write')return 'redirect';
 if(path==='/writing-cms-preview'||path==='/writing-cms-preview/legacy'||path.startsWith('/_next/static/')||path==='/favicon.ico')return 'allow';
 return 'block';
}
