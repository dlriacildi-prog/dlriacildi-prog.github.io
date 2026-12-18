"use strict";
/* D Photo Stamp — pure logic. GPS is OPT-IN only (never on by default); the original photo is never changed.
   EXTRA: read the photo's OWN EXIF capture time/GPS when present — never invent values when absent. */
var POSITIONS=["top-left","top-center","top-right","center","bottom-left","bottom-center","bottom-right"];
var SIZES=[{name:"Small",frac:0.028},{name:"Medium",frac:0.04},{name:"Large",frac:0.056},{name:"Extra large",frac:0.075}];
var DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
var MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
/* Date/time stamp formats (id -> label). Default 0 keeps the original DD/MM/YYYY 24h look. */
var FORMATS=[
 {id:"dmy24",label:"14/05/2026 09:30 (day/month/year, 24h)"},
 {id:"dmy24s",label:"14/05/2026 09:30:15 (with seconds)"},
 {id:"mdy12",label:"05/14/2026 9:30 AM (month/day/year, 12h)"},
 {id:"iso",label:"2026-05-14 09:30 (ISO order)"},
 {id:"long",label:"Thursday, 14 May 2026 09:30 (full day name)"},
 {id:"dmy-only",label:"14/05/2026 (date only)"},
 {id:"time-only",label:"09:30 (time only)"}
];
function pad2(x){return String(x).padStart(2,"0");}
function formatDateTime(d,formatId){ if(!(d instanceof Date)||isNaN(d)) return "";
  var dd=pad2(d.getDate()), mm=pad2(d.getMonth()+1), yyyy=d.getFullYear();
  var h24=d.getHours(), h12=h24%12===0?12:h24%12, ap=h24<12?"AM":"PM";
  var t24=pad2(h24)+":"+pad2(d.getMinutes()), t24s=t24+":"+pad2(d.getSeconds());
  var t12=h12+":"+pad2(d.getMinutes())+" "+ap;
  switch(formatId){
    case "dmy24s": return dd+"/"+mm+"/"+yyyy+" "+t24s;
    case "mdy12": return mm+"/"+dd+"/"+yyyy+" "+t12;
    case "iso": return yyyy+"-"+mm+"-"+dd+" "+t24;
    case "long": return DAYS[d.getDay()]+", "+d.getDate()+" "+MONTHS[d.getMonth()]+" "+yyyy+" "+t24;
    case "dmy-only": return dd+"/"+mm+"/"+yyyy;
    case "time-only": return t24;
    default: return dd+"/"+mm+"/"+yyyy+" "+t24;
  } }
function formatCoords(lat,lon){ if(!isFinite(lat)||!isFinite(lon)) return "";
  return Math.abs(lat).toFixed(5)+"° "+(lat>=0?"N":"S")+", "+Math.abs(lon).toFixed(5)+"° "+(lon>=0?"E":"W"); }
function formatDMS(lat,lon){ if(!isFinite(lat)||!isFinite(lon)) return "";
  function dms(v,hem){ var a=Math.abs(v), dg=Math.floor(a), rest=(a-dg)*60, mn=Math.floor(rest), sc=Math.round((rest-mn)*60);
    if(sc===60){ sc=0; mn++; } if(mn===60){ mn=0; dg++; }
    return dg+"°"+pad2(mn)+"'"+pad2(sc)+"\" "+hem; }
  return dms(lat,lat>=0?"N":"S")+", "+dms(lon,lon>=0?"E":"W"); }
var COMPASS=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
function formatHeading(deg){ if(deg==null||!isFinite(deg)) return ""; var d=((deg%360)+360)%360;
  return Math.round(d)+"° "+COMPASS[Math.round(d/22.5)%16]; }
function stampLines(opts){ var lines=[]; var when=opts.when?formatDateTime(opts.when,opts.format):"";
  if(when) lines.push(when); if(opts.place) lines.push(String(opts.place));
  if(opts.customText) lines.push(String(opts.customText));
  if(opts.lat!=null&&opts.lon!=null){ var c=opts.coordStyle==="dms"?formatDMS(opts.lat,opts.lon):formatCoords(opts.lat,opts.lon); if(c) lines.push(c); }
  var extras=[];
  if(opts.altitude!=null&&isFinite(opts.altitude)) extras.push("Alt "+Math.round(opts.altitude)+" m");
  if(opts.accuracy!=null&&isFinite(opts.accuracy)) extras.push("±"+Math.round(opts.accuracy)+" m");
  var hd=formatHeading(opts.heading); if(hd) extras.push("Heading "+hd);
  if(opts.speed!=null&&isFinite(opts.speed)&&opts.speed>=0) extras.push(Math.round(opts.speed*3.6)+" km/h");
  if(extras.length) lines.push(extras.join(" · "));
  if(opts.sourceNote) lines.push(String(opts.sourceNote)); return lines; }
function stampBox(imgW,imgH,position,sizeIdx,lineCount){ var s=SIZES[Math.min(SIZES.length-1,Math.max(0,sizeIdx||0))];
  var fontPx=Math.max(10,Math.round(imgH*s.frac)); var pad=Math.round(fontPx*0.7);
  var h=lineCount*fontPx*1.35+pad*1.6, w=imgW; /* bar spans full width, clamped inside the image */
  var y; if(position==="center") y=(imgH-h)/2; else y=(position.indexOf("top")===0)?0:imgH-h;
  return {x:0,y:Math.max(0,y),w:w,h:Math.min(h,imgH),fontPx:fontPx,pad:pad,
    align:position.indexOf("right")>0?"right":(position.indexOf("center")>=0?"center":"left")}; }
/* Shrink a font size until the widest line fits the available width. measure(text,px)->width px. */
function fitFontPx(lines,startPx,minPx,availW,measure){ var px=startPx;
  while(px>minPx){ var widest=0; for(var i=0;i<lines.length;i++){ var w=measure(lines[i],px); if(w>widest) widest=w; }
    if(widest<=availW) break; px=Math.max(minPx,Math.floor(px*0.92)); } return px; }
/* --- Minimal JPEG EXIF reader (in-page, no network) --- */
function parseExif(bytes){ var out={dateTimeOriginal:null,lat:null,lon:null,altitude:null};
  try{ if(!bytes||bytes[0]!==0xFF||bytes[1]!==0xD8) return out;
    var dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength); var off=2;
    while(off+4<=bytes.length){ var marker=dv.getUint16(off); if((marker&0xFF00)!==0xFF00) break;
      if(marker===0xFFDA) break; /* start of scan — no more metadata segments */
      var len=dv.getUint16(off+2); if(len<2) break;
      if(marker===0xFFE1&&off+10<=bytes.length&&dv.getUint32(off+4)===0x45786966&&dv.getUint16(off+8)===0){ return readTiff(dv,off+10,out); }
      off+=2+len; }
  }catch(e){} return out; }
function readTiff(dv,tiff,out){ var le=dv.getUint16(tiff)===0x4949; var g16=function(o){return dv.getUint16(o,le);}, g32=function(o){return dv.getUint32(o,le);};
  if(g16(tiff+2)!==42) return out; var ifd0=tiff+g32(tiff+4);
  function entries(ifd){ var map={}, cnt=g16(ifd); for(var i=0;i<cnt;i++){ var e=ifd+2+i*12; map[g16(e)]={type:g16(e+2),count:g32(e+4),valOff:e+8,val:g32(e+8)}; } return map; }
  function str(ent){ var s=""; for(var i=0;i<ent.count;i++){ var c=dv.getUint8(tiff+ (ent.count<=4? (ent.valOff-tiff) : ent.val) +i); if(c===0) break; s+=String.fromCharCode(c);} return s; }
  function rationals(ent,n){ var base=tiff+ent.val, r=[]; for(var i=0;i<n;i++){ var num=g32(base+i*8), den=g32(base+i*8+4); r.push(den?num/den:0);} return r; }
  var m0=entries(ifd0);
  if(m0[0x0132]) out.dateTimeOriginal=str(m0[0x0132]); /* IFD0 DateTime fallback */
  if(m0[0x8769]){ var me=entries(tiff+m0[0x8769].val); if(me[0x9003]) out.dateTimeOriginal=str(me[0x9003]); }
  if(m0[0x8825]){ var mg=entries(tiff+m0[0x8825].val);
    if(mg[0x0006]){ var al=rationals(mg[0x0006],1); if(al.length&&isFinite(al[0])){ out.altitude=al[0]; if(mg[0x0005]&&dv.getUint8(mg[0x0005].valOff)===1) out.altitude=-out.altitude; } }
    if(mg[0x0002]&&mg[0x0004]){ var la=rationals(mg[0x0002],3), lo=rationals(mg[0x0004],3);
      var lat=la[0]+la[1]/60+la[2]/3600, lon=lo[0]+lo[1]/60+lo[2]/3600;
      if(mg[0x0001]&&str(mg[0x0001])==="S") lat=-lat; if(mg[0x0003]&&str(mg[0x0003])==="W") lon=-lon;
      out.lat=Math.round(lat*1e6)/1e6; out.lon=Math.round(lon*1e6)/1e6; } }
  return out; }
function exifDate(str){ if(!str) return null; var m=String(str).match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2})(?::(\d{2}))?/);
  if(!m) return null; return new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0)); }
var api={POSITIONS,SIZES,FORMATS,formatDateTime,formatCoords,formatDMS,formatHeading,stampLines,stampBox,fitFontPx,parseExif,exifDate};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(typeof window!=="undefined") window.DPhotoStamp=api;
