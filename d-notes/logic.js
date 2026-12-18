"use strict";
/* D Notes — pure logic. Personal notes only: no sync, no team workspace (stated honestly in-app). */
function cleanNote(n){ if(!n || (typeof n.title!=="string" && typeof n.body!=="string")) return null;
  var updated=Number(n.updatedAt)||0;
  return {id:String(n.id||"").replace(/[^A-Za-z0-9._-]/g,""), title:String(n.title||""), body:String(n.body||""), pinned:!!n.pinned,
    tags:Array.isArray(n.tags)?n.tags.filter(t=>typeof t==="string").slice(0,20):[],
    createdAt:Number(n.createdAt)||updated, updatedAt:updated,
    reminderAt:Number(n.reminderAt)||0, deletedAt:Number(n.deletedAt)||0}; }
function wordCount(text){ var m=String(text||"").trim().match(/\S+/g); return m?m.length:0; }
function charCount(text){ return String(text||"").length; }
/* Search: every word in the query must match somewhere (title, body or tags),
   case-insensitive — so "shop milk" finds a note titled "Shop" containing "milk". */
function searchNotes(notes,q){ var terms=String(q||"").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(!terms.length) return notes.slice();
  return notes.filter(n=>{ var hay=(n.title+" "+n.body+" "+n.tags.join(" ")).toLowerCase();
    return terms.every(t=>hay.indexOf(t)>=0); }); }
function sortNotes(notes,mode){ var s=notes.slice();
  if(mode==="title") return s.sort((a,b)=> (b.pinned-a.pinned) || String(a.title||"").localeCompare(String(b.title||"")) || (b.updatedAt-a.updatedAt));
  if(mode==="created") return s.sort((a,b)=> (b.pinned-a.pinned) || ((b.createdAt||b.updatedAt)-(a.createdAt||a.updatedAt)));
  return s.sort((a,b)=> (b.pinned-a.pinned) || (b.updatedAt-a.updatedAt)); }
function liveNotes(notes){ return notes.filter(n=>!n.deletedAt); }
function trashedNotes(notes){ return notes.filter(n=>n.deletedAt); }
function tagList(notes){ var seen={}, out=[];
  liveNotes(notes).forEach(n=>n.tags.forEach(t=>{ var k=t.toLowerCase(); if(!seen[k]){seen[k]=1;out.push(t);} }));
  return out.sort((a,b)=>a.toLowerCase().localeCompare(b.toLowerCase())); }
function filterByTag(notes,tag){ if(!tag) return notes.slice(); var k=String(tag).toLowerCase();
  return notes.filter(n=>n.tags.some(t=>t.toLowerCase()===k)); }
function isDue(n,now){ return !!(n && !n.deletedAt && n.reminderAt && n.reminderAt<=now); }
/* Checklists live inside the note body as "- [ ] task" / "- [x] task" lines (Bear/Evernote style). */
var CHECK_RE=/^(\s*[-*] \[)( |x|X)(\]\s+.*)$/;
function toggleChecklist(body,lineIndex){ var lines=String(body||"").split("\n");
  if(lineIndex<0||lineIndex>=lines.length) return null; var m=lines[lineIndex].match(CHECK_RE);
  if(!m) return null; lines[lineIndex]=m[1]+(m[2]===" "?"x":" ")+m[3]; return lines.join("\n"); }
function countChecks(body){ var done=0,total=0;
  String(body||"").split("\n").forEach(l=>{ var m=l.match(CHECK_RE); if(m){ total++; if(m[2]!==" ") done++; } });
  return {done:done,total:total}; }
/* Plain-text snippet of a note body for list previews: strips markdown markers. */
function snippet(body,max){ var t=String(body||"").replace(/^\s*[-*] \[( |x|X)\]\s+/gm,"")
  .replace(/^#{1,6}\s+/gm,"").replace(/[*_`~]/g,"").replace(/\s+/g," ").trim();
  max=max||240; return t.length>max?t.slice(0,max).trimEnd()+"…":t; }
function duplicateNote(n,newId,now){ var c=cleanNote(n); if(!c) return null;
  c.id=String(newId); c.title=(c.title?c.title+" copy":"(untitled) copy");
  c.createdAt=now; c.updatedAt=now; c.deletedAt=0; return c; }
/* First non-empty body line makes a sensible title when the user leaves the title blank. */
function deriveTitle(title,body){ var t=String(title||"").trim(); if(t) return t;
  var line=String(body||"").split("\n").map(s=>s.replace(/^#{1,6}\s+/,"").trim()).filter(Boolean)[0]||"";
  return line.slice(0,80); }
/* EXTRA — Backup & restore all: export every note as JSON; import merges by id,
   keep-newer wins, importing the same backup twice creates no duplicates. */
function exportAll(notes){ return JSON.stringify({app:"D Notes",version:1,exportedAt:Date.now(),notes:notes.map(cleanNote).filter(Boolean)},null,2); }
function importAll(existing,json){ var data; try{ data=JSON.parse(json); }catch(e){ return {notes:existing.slice(),added:0,skipped:0,error:"not-json"}; }
  if(!data||!Array.isArray(data.notes)) return {notes:existing.slice(),added:0,skipped:0,error:"no-notes"};
  var byId={}, out=existing.slice(); out.forEach(n=>{byId[n.id]=n;}); var added=0,skipped=0;
  data.notes.map(cleanNote).filter(Boolean).forEach(n=>{ if(!n.id){skipped++;return;}
    var cur=byId[n.id]; if(!cur){ out.push(n); byId[n.id]=n; added++; }
    else if(n.updatedAt>cur.updatedAt){ out[out.indexOf(cur)]=n; byId[n.id]=n; added++; } else skipped++; });
  return {notes:out,added:added,skipped:skipped,error:null}; }
function serialize(notes){ return JSON.stringify(notes.map(cleanNote).filter(Boolean)); }
function deserialize(json){ try{ var a=JSON.parse(json); return Array.isArray(a)?a.map(cleanNote).filter(Boolean):[]; }catch(e){ return []; } }
var api={cleanNote,wordCount,charCount,searchNotes,sortNotes,liveNotes,trashedNotes,tagList,filterByTag,isDue,
  toggleChecklist,countChecks,snippet,duplicateNote,deriveTitle,exportAll,importAll,serialize,deserialize};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(typeof window!=="undefined") window.DNotes=api;
