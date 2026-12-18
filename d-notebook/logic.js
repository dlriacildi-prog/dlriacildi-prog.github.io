"use strict";
/* D Notebook — pure logic. Handwriting stays a drawing: NO handwriting-to-text is claimed or faked. */
var PAPERS=["blank","lined","dots","grid","music","cornell"];
var KINDS=["pen","highlight","line","rect","ellipse","arrow"];
function cleanStroke(s){ if(!s||!Array.isArray(s.points)||!s.points.length) return null;
  var pts=s.points.filter(p=>p&&isFinite(p.x)&&isFinite(p.y)).map(p=>{ var o={x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10}; if(isFinite(p.pr)&&p.pr>0) o.pr=Math.round(p.pr*100)/100; return o; });
  if(!pts.length) return null;
  return {color:String(s.color||"#111111"),size:Math.min(40,Math.max(1,Number(s.size)||3)),erase:!!s.erase,
    kind:KINDS.indexOf(s.kind)>=0?s.kind:"pen",points:pts}; }
function cleanItem(it){ if(!it||typeof it!=="object") return null;
  if(it.type==="text"){ var t=String(it.text||"").slice(0,1000); if(!t) return null;
    return {type:"text",x:+it.x||0,y:+it.y||0,text:t,color:String(it.color||"#111111"),size:Math.min(72,Math.max(8,Number(it.size)||20))}; }
  if(it.type==="image"){ var src=String(it.src||""); if(src.indexOf("data:image/")!==0||src.length>3000000) return null;
    return {type:"image",x:+it.x||0,y:+it.y||0,w:Math.min(760,Math.max(20,Number(it.w)||240)),h:Math.min(520,Math.max(20,Number(it.h)||180)),src:src}; }
  return null; }
function cleanPage(p){ if(!p) p={}; return {paper:PAPERS.indexOf(p.paper)>=0?p.paper:"blank",
  strokes:(Array.isArray(p.strokes)?p.strokes:[]).map(cleanStroke).filter(Boolean),
  items:(Array.isArray(p.items)?p.items:[]).map(cleanItem).filter(Boolean)}; }
function cleanBook(b){ if(!b||typeof b.name!=="string") return null;
  var pages=(Array.isArray(b.pages)?b.pages:[]).map(cleanPage).filter(Boolean);
  if(!pages.length) pages=[cleanPage({paper:"lined",strokes:[]})]; /* a book always has at least one page — an empty book used to crash the renderer */
  return {id:String(b.id||""),name:b.name,pages:pages}; }
function serialize(books){ return JSON.stringify(books.map(cleanBook).filter(Boolean)); }
function deserialize(json){ try{ var a=JSON.parse(json); return Array.isArray(a)?a.map(cleanBook).filter(Boolean):[]; }catch(e){ return []; } }
/* True eraser support: distance from a point to a stroke (points are dense, so point distance is a sound test). */
function strokeDistance(s,x,y){ var best=Infinity; if(!s||!s.points) return best;
  for(var i=0;i<s.points.length;i++){ var dx=s.points[i].x-x, dy=s.points[i].y-y, d=dx*dx+dy*dy; if(d<best) best=d; } return Math.sqrt(best); }
function eraseAt(page,x,y,r){ var removed=[]; if(!page||!Array.isArray(page.strokes)) return removed;
  for(var i=page.strokes.length-1;i>=0;i--){ if(strokeDistance(page.strokes[i],x,y)<=r){ removed.unshift({index:i,stroke:page.strokes[i]}); page.strokes.splice(i,1); } } return removed; }
function restoreRemoved(page,removed){ var sorted=removed.slice().sort(function(a,b){return a.index-b.index;});
  sorted.forEach(function(r){ page.strokes.splice(Math.min(r.index,page.strokes.length),0,r.stroke); }); }
/* Search typed text items + notebook/page names (handwriting itself is a drawing and is not searched). */
function searchBooks(books,query){ var q=String(query||"").trim().toLowerCase(), hits=[]; if(!q) return hits;
  (books||[]).forEach(function(b,bi){ if(b.name.toLowerCase().indexOf(q)>=0) hits.push({book:bi,page:0,label:b.name+" (notebook name)"});
    b.pages.forEach(function(p,pi){ (p.items||[]).forEach(function(it){ if(it.type==="text"&&it.text.toLowerCase().indexOf(q)>=0) hits.push({book:bi,page:pi,label:b.name+" — page "+(pi+1)+": "+it.text.slice(0,40)}); }); }); }); return hits; }
/* Minimal valid PDF writer: one JPEG image per page, no library, no network.
   EXTRA feature — export a whole notebook as one multi-page PDF (Goodnotes charges for full export/sync tiers). */
function pdfFromJpegs(images){ // images: [{bytes:Uint8Array,width,height}]
  var parts=[], offsets=[], pos=0;
  /* Byte chunks only — no Node Buffer, so this also runs in a browser (Blob accepts the result). */
  function push(x){ var b; if(typeof x==="string"){ b=new Uint8Array(x.length); for(var i=0;i<x.length;i++) b[i]=x.charCodeAt(i)&0xFF; } else b=(x instanceof Uint8Array)?x:new Uint8Array(x); parts.push(b); pos+=b.length; }
  function obj(num,body){ offsets[num]=pos; push(num+" 0 obj\n"); push(body); push("\nendobj\n"); }
  push("%PDF-1.4\n");
  var n=images.length, kids=[]; for(var i=0;i<n;i++) kids.push((4+i*3)+" 0 R");
  obj(1,"<< /Type /Catalog /Pages 2 0 R >>");
  obj(2,"<< /Type /Pages /Kids ["+kids.join(" ")+"] /Count "+n+" >>");
  obj(3,"<< /Producer (D Notebook) >>");
  images.forEach(function(im,i){ var pageObj=4+i*3, contentObj=5+i*3, imgObj=6+i*3;
    obj(pageObj,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+im.width+" "+im.height+"] /Resources << /XObject << /Im0 "+imgObj+" 0 R >> >> /Contents "+contentObj+" 0 R >>");
    var content="q\n"+im.width+" 0 0 "+im.height+" 0 0 cm\n/Im0 Do\nQ\n";
    offsets[contentObj]=pos; push(contentObj+" 0 obj\n<< /Length "+content.length+" >>\nstream\n"+content+"endstream\nendobj\n");
    offsets[imgObj]=pos; push(imgObj+" 0 obj\n<< /Type /XObject /Subtype /Image /Width "+im.width+" /Height "+im.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+im.bytes.length+" >>\nstream\n");
    push(im.bytes); push("\nendstream\nendobj\n"); });
  var xrefPos=pos, total=4+n*3;
  var xref="xref\n0 "+total+"\n0000000000 65535 f \n";
  for(var k=1;k<total;k++){ xref+=String(offsets[k]).padStart(10,"0")+" 00000 n \n"; }
  push(xref); push("trailer\n<< /Size "+total+" /Root 1 0 R /Info 3 0 R >>\nstartxref\n"+xrefPos+"\n%%EOF\n");
  var merged=new Uint8Array(pos), at=0; parts.forEach(function(p){ merged.set(p,at); at+=p.length; });
  return (typeof Buffer!=="undefined"&&Buffer.from)?Buffer.from(merged):merged; }
var api={PAPERS,KINDS,cleanStroke,cleanItem,cleanPage,cleanBook,serialize,deserialize,strokeDistance,eraseAt,restoreRemoved,searchBooks,pdfFromJpegs};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(typeof window!=="undefined") window.DNotebook=api;
