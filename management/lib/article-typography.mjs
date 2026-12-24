// Authoring and publication share the same validated typography values.
export const BASE_TYPOGRAPHY=Object.freeze({fontSize:11,fontWeight:500,lineHeight:1.4});
export const NEW_TYPOGRAPHY=Object.freeze({...BASE_TYPOGRAPHY,lineHeight:1.6});
export const FONT_SIZES=Object.freeze([11,12,13,14,15,16,17,18,19,20,21,22,23,24]);
export const FONT_WEIGHTS=Object.freeze([400,500,600,700]);
export const LINE_HEIGHTS=Object.freeze([1.4,1.5,1.6,1.7,1.8,2]);
export const validFontSize=v=>Number.isInteger(v)&&v>=11&&v<=24;
export const validWeight=v=>FONT_WEIGHTS.includes(v);
export const validLineHeight=v=>Number.isFinite(v)&&v>=1.3&&v<=2.2;
export function validTypography(t){return t&&validFontSize(t.fontSize)&&validWeight(t.fontWeight)&&validLineHeight(t.lineHeight)}
export function resolvedTypography(t){return validTypography(t)?t:BASE_TYPOGRAPHY}
export function textType(b,t){
 const settings=resolvedTypography(t),heading=b.style==='heading';
 return {fontSize:validFontSize(b.fontSize)?b.fontSize:heading?settings.fontSize*1.2:settings.fontSize,fontWeight:validWeight(b.fontWeight)?b.fontWeight:heading?500:settings.fontWeight,lineHeight:heading?1.2:settings.lineHeight};
}
// Only explicit typography generates extra inline declarations, preserving exact legacy projection bytes.
export function blockTypeCSS(b,t){
 if(!t&&b.fontSize==null&&b.fontWeight==null)return '';
 const v=textType(b,t);
 return (t||validFontSize(b.fontSize)?';font-size:'+v.fontSize+'px':'')+(t||validWeight(b.fontWeight)?';font-weight:'+v.fontWeight:'')+(t?';line-height:'+v.lineHeight:'');
}
export function typeVars(t){const v=resolvedTypography(t);return {'--article-font-size':v.fontSize+'px','--article-font-weight':v.fontWeight,'--article-line-height':v.lineHeight}}
