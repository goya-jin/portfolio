// Only content-addressed photos written by the article uploader may use this fallback.
const sharedPhoto=/^assets\/writing\/shared\/([a-f0-9]{64})\.(jpg|png|webp|gif|avif)$/;
const mime={jpg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
export function sharedPhotoInfo(src){
 const m=typeof src==='string'&&sharedPhoto.exec(src);
 return m?{digest:m[1],type:mime[m[2]]}:null;
}
export function photoFallback(src){
 return sharedPhotoInfo(src)?'/api/articles/media?image='+encodeURIComponent(src):'';
}

// Only immutable, content-addressed videos uploaded through this CMS may be proxied.
const sharedVideo=/^assets\/writing\/shared\/([a-f0-9]{64})\.(mp4|mov|webm|m4v)$/;
const videoMime={mp4:'video/mp4',mov:'video/quicktime',webm:'video/webm',m4v:'video/x-m4v'};
export function sharedVideoInfo(src){
 const m=typeof src==='string'&&sharedVideo.exec(src);
 return m?{digest:m[1],type:videoMime[m[2]]}:null;
}
export function videoFallback(src){
 return sharedVideoInfo(src)?'/api/articles/media?video='+encodeURIComponent(src):'';
}
