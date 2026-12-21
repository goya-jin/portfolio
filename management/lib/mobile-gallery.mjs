export const MOBILE_GALLERY_CSS="[data-mobile-extra-photo=\"true\"]{display:none!important}\n.mobile-photo-pair{display:block!important;width:100%;margin:0}\n@media(max-width:760px){\n [data-mobile-extra-photo=\"true\"]{display:block!important;min-width:0}\n [data-mobile-extra-photo=\"true\"] img{display:block;width:100%;height:auto}\n .mobile-photo-pair,[data-mobile-gallery-enabled=\"true\"]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px;align-items:start}\n .mobile-photo-pair>figure{width:100%!important;min-width:0;margin:0}\n}\n";

export const MOBILE_PHOTO_FILTER_CSS=`
@media(max-width:760px){
 [data-mobile-hidden-photo="true"]{display:none!important}
 [data-mobile-gallery-filter="true"]{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:var(--mobile-gallery-gap,12px);align-items:start}
 [data-mobile-gallery-filter="true"] .gallery-column{display:contents!important}
 [data-mobile-gallery-filter="true"] figure{width:100%!important;min-width:0;margin:0}
 [data-mobile-gallery-filter="true"] [data-mobile-hidden-photo="true"]{display:none!important}
}`; 
