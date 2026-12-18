"use strict";
// The instrument selector now lives in the MAIN tuner card in index.html and
// is wired there, reading TUNINGS from logic.js. There is no separate footer
// tunings card any more (it duplicated the same data). This file stays as a
// no-op guard so older markup with a footer list still renders from the
// same presetNotes data if it is ever restored.
(function(){
  var sel=document.getElementById("g4-tune-sel"), list=document.getElementById("g4-tune-list"); if(!sel||!list) return;
  function draw(){
    var rows=presetNotes(sel.value)||[]; list.innerHTML="";
    rows.forEach(function(r){ var li=document.createElement("li"); li.textContent=r.note+" \u2014 "+r.freq.toFixed(2)+" Hz"; list.appendChild(li); });
  }
  sel.addEventListener("change",draw); draw();
})();
