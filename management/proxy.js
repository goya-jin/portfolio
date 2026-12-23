import {NextResponse} from 'next/server';
import {writingSandbox,previewPath} from './lib/preview-policy.mjs';
export function proxy(request){
 if(!writingSandbox())return NextResponse.next();
 const action=previewPath(request.nextUrl.pathname);
 if(action==='redirect'&&request.method==='GET')return NextResponse.redirect(new URL('/writing-cms-preview',request.url));
 if(action==='translation'&&request.method==='POST')return NextResponse.next();
 if(action==='allow'&&['GET','HEAD'].includes(request.method))return NextResponse.next();
 return new Response('Isolated Writing CMS preview: live routes disabled.',{status:403,headers:{'Cache-Control':'no-store'}});
}
export const config={matcher:['/((?!_next/static|favicon.ico).*)']};
