"use strict";
// GROUP4 extra logic: find log. NEVER invents a reading: a find can only be
// made from a real numeric total already on screen (pure, unit-tested).
function parseReadingText(text){
  if(text===null||text===undefined) return null;
  var t=String(text).trim();
  if(!t||/[^0-9.\-]/.test(t)) return null;
  var v=Number(t); return isFinite(v)?v:null;
}
function makeFind(total, peak, isoTime){
  if(total===null||total===undefined||!isFinite(Number(total))) return null;
  return {total:Math.round(Number(total)*10)/10, peak:(peak===null||peak===undefined||!isFinite(Number(peak)))?null:Math.round(Number(peak)*10)/10, at:String(isoTime||"")};
}
if(typeof module!=="undefined"&&module.exports) module.exports={parseReadingText:parseReadingText,makeFind:makeFind};
