"use strict";
/* D Calories — pure logic. The food list is a small STARTER list with approximate values,
   stated honestly in-app — not a verified database. Barcode recall never invents values. */
var STARTER=[
["Apple (medium)",95,0,25,0],["Banana (medium)",105,1,27,0],["Orange (medium)",62,1,15,0],
["Egg, boiled (1 large)",78,6,1,5],["White bread (1 slice)",79,3,15,1],["Wholemeal bread (1 slice)",81,4,14,1],
["Rice, cooked (1 cup)",206,4,45,0],["Pasta, cooked (1 cup)",220,8,43,1],["Oats, dry (40 g)",154,5,27,3],
["Milk, full cream (250 ml)",149,8,12,8],["Cheddar cheese (30 g)",121,7,0,10],["Greek yoghurt (170 g)",100,17,6,1],
["Chicken breast, cooked (100 g)",165,31,0,4],["Beef mince, cooked (100 g)",250,26,0,15],["Salmon, cooked (100 g)",208,20,0,13],
["Tinned tuna in water (100 g)",116,26,0,1],["Potato, boiled (150 g)",131,3,30,0],["Sweet potato (150 g)",129,2,30,0],
["Broccoli (100 g)",34,3,7,0],["Carrot (1 medium)",25,1,6,0],["Avocado (half)",120,1,6,11],
["Peanut butter (1 tbsp)",94,4,3,8],["Almonds (30 g)",172,6,6,15],["Honey (1 tbsp)",64,0,17,0],
["Orange juice (250 ml)",112,2,26,1],["Cola (375 ml can)",161,0,40,0],["Beer (375 ml stubby)",146,1,13,0],
["Instant noodles (1 pack)",380,8,52,14],["Chocolate bar (50 g)",268,3,30,16],["Potato chips (50 g)",266,3,26,17]
].map(function(r,i){return {id:"s"+i,name:r[0],kcal:r[1],protein:r[2],carbs:r[3],fat:r[4],approx:true};});
var MEALS=["Breakfast","Lunch","Dinner","Snacks"];
function scaleFood(food,serves){ serves=Math.max(0,Number(serves)||0);
  function r(x){return Math.round(x*10)/10;} return {name:food.name,kcal:Math.round(food.kcal*serves),protein:r(food.protein*serves),carbs:r(food.carbs*serves),fat:r(food.fat*serves)}; }
function dayTotals(entries){ var t={kcal:0,protein:0,carbs:0,fat:0}; (entries||[]).forEach(e=>{t.kcal+=e.kcal||0;t.protein+=e.protein||0;t.carbs+=e.carbs||0;t.fat+=e.fat||0;});
  t.protein=Math.round(t.protein*10)/10;t.carbs=Math.round(t.carbs*10)/10;t.fat=Math.round(t.fat*10)/10; return t; }
function mealTotals(entries){ var out={}; MEALS.forEach(m=>out[m]={kcal:0}); (entries||[]).forEach(e=>{ if(out[e.meal]) out[e.meal].kcal+=e.kcal||0; }); return out; }
function macroSplit(t){ var pk=(t.protein||0)*4, ck=(t.carbs||0)*4, fk=(t.fat||0)*9, tot=pk+ck+fk;
  if(!tot) return {protein:0,carbs:0,fat:0};
  /* Largest-remainder rounding so the three percentages always sum to exactly 100. */
  var raw=[pk/tot*100,ck/tot*100,fk/tot*100], fl=raw.map(function(x){return Math.floor(x);});
  var left=100-fl.reduce(function(a,b){return a+b;},0);
  raw.map(function(x,i){return {i:i,frac:x-fl[i]};}).sort(function(a,b){return b.frac-a.frac;})
    .forEach(function(o){ if(left>0){ fl[o.i]++; left--; } });
  return {protein:fl[0],carbs:fl[1],fat:fl[2]}; }
function goalStatus(total,goal){ goal=Math.max(1,Number(goal)||2000); return {remaining:goal-total, pct:Math.min(100,Math.max(0,Math.round(total/goal*100))), over:total>goal}; }
function searchFoods(foods,q){ q=String(q||"").trim().toLowerCase(); if(!q) return foods.slice(); return foods.filter(f=>f.name.toLowerCase().indexOf(q)>=0); }
/* EXTRA — Barcode recall: a barcode only ever recalls a food the USER saved against it.
   Unknown barcode -> {found:false} so the UI opens the add-your-own form; values are never invented. */
function cleanBarcode(code){ return String(code||"").replace(/\D/g,""); }
function findByBarcode(customFoods,code){ code=cleanBarcode(code); if(!code) return null;
  return (customFoods||[]).find(f=>f.barcode===code)||null; }
/* Local (not UTC) ISO date — toISOString() shows yesterday before 10am in Brisbane. */
function localDateISO(d){ d=d||new Date(); function p(n){return String(n).padStart(2,"0");}
  return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate()); }
function addDaysISO(iso,n){ var p=String(iso).split("-").map(Number); var d=new Date(p[0],(p[1]||1)-1,p[2]||1); d.setDate(d.getDate()+n); return localDateISO(d); }
/* Quick Add (the paid rival paywalls this): log kcal/macros with no food search. */
function quickEntry(name,kcal,protein,carbs,fat,meal){ return {name:String(name||"Quick add"),kcal:Math.max(0,Math.round(Number(kcal)||0)),
  protein:Math.max(0,Number(protein)||0),carbs:Math.max(0,Number(carbs)||0),fat:Math.max(0,Number(fat)||0),meal:MEALS.indexOf(meal)>=0?meal:"Snacks"}; }
/* Exercise logging + net calories. */
function exerciseTotal(entries){ return (entries||[]).reduce(function(a,e){return a+Math.max(0,Number(e&&e.kcal)||0);},0); }
function netKcal(foodKcal,exerciseKcal){ return Math.round((foodKcal||0)-(exerciseKcal||0)); }
/* Personalised calorie budget (Mifflin-St Jeor) — the rival's plan setup, on-device. */
function calorieBudget(o){ o=o||{}; var w=Number(o.weightKg)||0,h=Number(o.heightCm)||0,a=Number(o.age)||0;
  if(!(w>0&&h>0&&a>0)) return null;
  var bmr=10*w+6.25*h-5*a+(o.sex==="female"?-161:5);
  var mult={sedentary:1.2,light:1.375,moderate:1.55,active:1.725,athlete:1.9}[o.activity]||1.2;
  var adj={lose:-500,loseSlow:-250,maintain:0,gain:250}[o.pace]||0;
  return Math.max(1200,Math.round(bmr*mult+adj)); }
/* Macro goals in grams: progress against per-macro targets. */
function macroProgress(t,goals){ var out={}; ["protein","carbs","fat"].forEach(function(k){ var g=Number(goals&&goals[k])||0;
  out[k]={grams:(t&&t[k])||0,goal:g,pct:g>0?Math.min(100,Math.round(((t&&t[k])||0)/g*100)):null}; }); return out; }
/* Net carbs (carbs minus fibre) for entries/foods that carry a fibre figure. */
function netCarbs(carbs,fibre){ return Math.round(((Number(carbs)||0)-Math.max(0,Number(fibre)||0))*10)/10; }
/* Weight log trend. */
function weightTrend(entries){ var es=(entries||[]).filter(function(e){return e&&Number(e.kg)>0;}).slice()
  .sort(function(a,b){return a.date<b.date?-1:1;});
  if(!es.length) return null; var first=es[0], last=es[es.length-1];
  return {count:es.length,latest:last.kg,first:first.kg,change:Math.round((last.kg-first.kg)*10)/10}; }
/* Weekly summary + logging streak, from the day log. */
function weeklySummary(log,endISO){ var days=[]; for(var i=6;i>=0;i--){ var d=addDaysISO(endISO,-i); var es=(log&&log[d])||[];
    days.push({date:d,kcal:dayTotals(es).kcal,logged:es.length>0}); }
  var logged=days.filter(function(x){return x.logged;});
  return {days:days,loggedDays:logged.length,totalKcal:logged.reduce(function(a,x){return a+x.kcal;},0),
    avgKcal:logged.length?Math.round(logged.reduce(function(a,x){return a+x.kcal;},0)/logged.length):0}; }
function streakDays(log,todayISO){ var n=0, d=todayISO;
  if(!((log&&log[d]||[]).length)) d=addDaysISO(d,-1); /* today not logged yet doesn't break the streak */
  while((log&&log[d]||[]).length){ n++; d=addDaysISO(d,-1); } return n; }
/* Frequent foods: most-logged names across the whole log, for one-tap re-adding. */
function frequentFoods(log,limit){ var byName={}; Object.keys(log||{}).forEach(function(d){ (log[d]||[]).forEach(function(e){
    if(!e||!e.name) return; var k=e.name; byName[k]=byName[k]||{count:0,entry:null}; byName[k].count++; byName[k].entry=e; }); });
  return Object.keys(byName).map(function(k){return {name:k,count:byName[k].count,entry:byName[k].entry};})
    .sort(function(a,b){return b.count-a.count;}).slice(0,limit||5); }
/* CSV export of the whole log (the rival paywalls data export). */
function toCSV(log){ function q(s){ return '"'+String(s==null?"":s).replace(/"/g,'""')+'"'; }
  var rows=["date,meal,food,kcal,protein_g,carbs_g,fat_g"];
  Object.keys(log||{}).sort().forEach(function(d){ (log[d]||[]).forEach(function(e){
    rows.push([d,q(e.meal),q(e.name),e.kcal||0,e.protein||0,e.carbs||0,e.fat||0].join(",")); }); });
  return rows.join("\n"); }
/* Intermittent fasting: elapsed hours for a fast started at startTs. */
function fastingHours(startTs,endTs){ if(!(startTs>0)) return 0; var h=((endTs||Date.now())-startTs)/3600000; return h>0?Math.round(h*10)/10:0; }
/* Import/load sanitising: keep only day keys whose value is an array of plain-object entries,
   so a hand-corrupted backup cannot break rendering after restore. */
function sanitizeEntriesMap(map){ if(!map||typeof map!=="object"||Array.isArray(map)) return {};
  var out={}; Object.keys(map).forEach(function(d){ if(!Array.isArray(map[d])) return;
    out[d]=map[d].filter(function(e){ return e&&typeof e==="object"&&!Array.isArray(e); }); }); return out; }
function sanitizeCustom(list){ if(!Array.isArray(list)) return [];
  return list.filter(function(f){ return f&&typeof f==="object"&&!Array.isArray(f)&&typeof f.name==="string"&&f.name.trim()!==""&&Number(f.kcal)>0; }); }
function serialize(x){ return JSON.stringify(x); }
function deserialize(json,fallback){ try{ var v=JSON.parse(json); return v==null?fallback:v; }catch(e){ return fallback; } }
var api={STARTER,MEALS,scaleFood,dayTotals,mealTotals,macroSplit,goalStatus,searchFoods,cleanBarcode,findByBarcode,serialize,deserialize,
localDateISO,addDaysISO,quickEntry,exerciseTotal,netKcal,calorieBudget,macroProgress,netCarbs,weightTrend,weeklySummary,streakDays,frequentFoods,toCSV,fastingHours,sanitizeEntriesMap,sanitizeCustom};
if(typeof module!=="undefined"&&module.exports) module.exports=api;
if(typeof window!=="undefined") window.DCalories=api;
