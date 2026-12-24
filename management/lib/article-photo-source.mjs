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
