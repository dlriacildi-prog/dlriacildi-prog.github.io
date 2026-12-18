"use strict";
/* D Flashcards — pure logic. One original beginner Spanish set (36 cards) plus decks and
   cards you make yourself. Everything runs and is saved only on this device. System fonts only. */
var BUILTIN=[
["Hola","Hello"],["Buenos días","Good morning"],["Buenas tardes","Good afternoon"],["Buenas noches","Good night"],
["Gracias","Thank you"],["Por favor","Please"],["Perdón","Excuse me"],["De nada","You're welcome"],
["Sí","Yes"],["No","No"],["Adiós","Goodbye"],["Hasta luego","See you later"],
["Uno","One"],["Dos","Two"],["Tres","Three"],["Cuatro","Four"],["Cinco","Five"],
["Seis","Six"],["Siete","Seven"],["Ocho","Eight"],["Nueve","Nine"],["Diez","Ten"],
["Agua","Water"],["Pan","Bread"],["Leche","Milk"],["Queso","Cheese"],["Manzana","Apple"],
["¿Dónde está…?","Where is…?"],["El baño","The bathroom"],["La estación","The station"],["El aeropuerto","The airport"],
["¿Cuánto cuesta?","How much does it cost?"],["La cuenta, por favor","The bill, please"],["Necesito ayuda","I need help"],
["No entiendo","I don't understand"],["Más despacio, por favor","More slowly, please"]
].map(function(r,i){return {id:"es"+i,front:r[0],back:r[1],builtin:true,deck:"Spanish Basics"};});
var DAY=86400000;
/* Spaced repetition — Leitner boxes 1–5 PLUS real calendar scheduling (the way the big
   paid apps do it): when a review is marked with the current time, the card gets a due
   date. Known pushes the due date out (box 2: +1 day, 3: +2, 4: +4, 5: +7, staying at
   box 5: +15). Still learning makes it due again straight away. Cards with no due date
   (older saves) fall back to the session cadence: box B is due every Bth session. */
var INTERVAL_DAYS={2:1,3:2,4:4,5:7};
function boxOf(card){ var b=Number(card&&card.box); return b>=1&&b<=5?Math.floor(b):1; }
function markKnown(card,now){ var b=boxOf(card); card.box=Math.min(5,b+1);
  card.reviews=(Number(card.reviews)||0)+1; card.correct=(Number(card.correct)||0)+1;
  if(typeof now==="number"&&isFinite(now)){ var days=card.box===b?15:(INTERVAL_DAYS[card.box]||1); card.dueAt=now+days*DAY; }
  return card; }
function markLearning(card,now){ card.box=1; card.reviews=(Number(card.reviews)||0)+1;
  if(typeof now==="number"&&isFinite(now)){ card.dueAt=now; } return card; }
function isDue(card,session,now){ if(typeof now==="number"&&isFinite(now)&&typeof card.dueAt==="number"&&isFinite(card.dueAt)) return card.dueAt<=now;
  var b=boxOf(card); if(b===1) return true; return (Math.max(1,Math.floor(session)||1)%b)===0; }
function dueCards(cards,session,now){ return cards.filter(function(c){return isDue(c,session,now);}); }
function boxCounts(cards){ var out={1:0,2:0,3:0,4:0,5:0}; cards.forEach(function(c){out[boxOf(c)]++;}); return out; }
function stats(cards){ var reviews=0,correct=0,mastered=0,starred=0;
  cards.forEach(function(c){ reviews+=Number(c.reviews)||0; correct+=Number(c.correct)||0; if(boxOf(c)===5)mastered++; if(c.starred)starred++; });
  return {total:cards.length,mastered:mastered,starred:starred,reviews:reviews,correct:correct,accuracy:reviews?Math.round(correct/reviews*100):0}; }
function shuffle(cards,rand){ var a=cards.slice(); rand=rand||Math.random;
  for(var i=a.length-1;i>0;i--){ var j=Math.floor(rand()*(i+1)); var t=a[i];a[i]=a[j];a[j]=t; } return a; }
/* Quiz: multiple choice, distractors drawn from the same deck. Distractors are de-duplicated
   by answer text, so two cards that share an answer never produce repeated options. */
function makeQuiz(cards,count,rand){ rand=rand||Math.random; count=Math.min(count||10,cards.length);
  var picked=shuffle(cards,rand).slice(0,count);
  return picked.map(function(card){ var seen={}; seen[card.back]=true; var others=[];
    shuffle(cards.filter(function(c){return c.id!==card.id;}),rand).forEach(function(c){ if(!seen[c.back]){seen[c.back]=true;others.push(c);} });
    var options=shuffle([card].concat(others.slice(0,3)),rand);
    return {cardId:card.id,front:card.front,options:options.map(function(o){return o.back;}),answer:card.back}; }); }
function gradeQuiz(quiz,answers){ var correct=0,wrong=[];
  quiz.forEach(function(q,i){ if(answers[i]===q.answer) correct++; else wrong.push({front:q.front,answer:q.answer,given:answers[i]==null?null:answers[i]}); });
  return {correct:correct,total:quiz.length,pct:quiz.length?Math.round(correct/quiz.length*100):0,wrong:wrong}; }
/* Typed answers (type-the-answer study): forgiving compare — case, extra spaces and
   trailing punctuation do not count against you. */
function normalizeAnswer(s){ return String(s==null?"":s).trim().toLowerCase().replace(/\s+/g," ").replace(/[.!?¡¿]+$/,""); }
function gradeTyped(expected,given){ var e=normalizeAnswer(expected); return e!==""&&e===normalizeAnswer(given); }
function cleanCard(c){ if(!c||typeof c.front!=="string"||typeof c.back!=="string"||!c.front.trim()||!c.back.trim()) return null;
  var out={id:String(c.id||"")||("c"+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36)),
    front:c.front.trim(),back:c.back.trim(),builtin:!!c.builtin,box:boxOf(c),
    deck:typeof c.deck==="string"&&c.deck.trim()?c.deck.trim():"My Cards",starred:!!c.starred,
    reviews:Math.max(0,Math.floor(Number(c.reviews)||0)),correct:Math.max(0,Math.floor(Number(c.correct)||0))};
  if(typeof c.dueAt==="number"&&isFinite(c.dueAt)) out.dueAt=c.dueAt;
  return out; }
function deckNames(cards){ var seen={},out=[]; cards.forEach(function(c){ var d=c.deck||"My Cards"; if(!seen[d]){seen[d]=true;out.push(d);} }); return out; }
function searchCards(cards,q){ q=String(q||"").trim().toLowerCase(); if(!q) return cards.slice();
  return cards.filter(function(c){ return c.front.toLowerCase().indexOf(q)>=0||c.back.toLowerCase().indexOf(q)>=0; }); }
/* Import: paste or load text in any of the common flashcard shapes —
   JSON array, tab-separated, comma/semicolon CSV (quotes honoured), or "front - back" lines. */
function splitCsvLine(line,delim){ var out=[],cur="",q=false;
  for(var i=0;i<line.length;i++){ var ch=line[i];
    if(q){ if(ch==='"'){ if(line[i+1]==='"'){cur+='"';i++;} else q=false; } else cur+=ch; }
    else if(ch==='"') q=true; else if(ch===delim){ out.push(cur); cur=""; } else cur+=ch; }
  out.push(cur); return out; }
function parseImport(text,deck){ var cards=[]; text=String(text||"").trim(); if(!text) return cards;
  if(text.charAt(0)==="["){ try{ var a=JSON.parse(text); if(Array.isArray(a)){ a.forEach(function(r){ var c=cleanCard({id:r.id,front:r.front||r.term||r.question,back:r.back||r.definition||r.answer,deck:r.deck||deck}); if(c)cards.push(c); }); return cards; } }catch(e){} }
  text.split(/\r?\n/).forEach(function(line,idx){ line=line.trim(); if(!line) return;
    var parts=null,joiner=", ";
    if(line.indexOf("\t")>=0) parts=line.split("\t");
    else if(line.indexOf(";")>=0) parts=splitCsvLine(line,";");
    else if(line.indexOf(",")>=0) parts=splitCsvLine(line,",");
    else if(line.indexOf(" - ")>=0){ parts=line.split(" - "); joiner=" - "; }
    if(!parts||parts.length<2) return;
    var c=cleanCard({id:"imp"+Date.now().toString(36)+idx,front:parts[0],back:parts.slice(1).join(joiner),deck:deck});
    if(c) cards.push(c); });
  return cards; }
function toCSV(cards){ function q(s){ s=String(s); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; }
  return cards.map(function(c){ return q(c.front)+","+q(c.back); }).join("\n"); }
function serialize(cards){ return JSON.stringify(cards.map(cleanCard).filter(Boolean)); }
function deserialize(json){ try{ var a=JSON.parse(json); return Array.isArray(a)?a.map(cleanCard).filter(Boolean):[]; }catch(e){ return []; } }
var api={BUILTIN:BUILTIN,boxOf:boxOf,markKnown:markKnown,markLearning:markLearning,isDue:isDue,dueCards:dueCards,boxCounts:boxCounts,stats:stats,shuffle:shuffle,makeQuiz:makeQuiz,gradeQuiz:gradeQuiz,normalizeAnswer:normalizeAnswer,gradeTyped:gradeTyped,cleanCard:cleanCard,deckNames:deckNames,searchCards:searchCards,parseImport:parseImport,toCSV:toCSV,serialize:serialize,deserialize:deserialize};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(typeof window!=="undefined") window.DFlashcards=api;
