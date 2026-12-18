"use strict";
(function(){
  var mark=document.getElementById("g4-find-mark"); if(!mark) return;
  var KEY="d-detector-findlog-v1";
  function loadLog(){ try{ return JSON.parse(localStorage.getItem(KEY)||"[]"); }catch(e){ return []; } }
  function draw(){
    var list=document.getElementById("g4-find-list"); list.innerHTML="";
    loadLog().forEach(function(f){ var li=document.createElement("li"); li.textContent=f.at+" \u2014 "+f.total+" \u00b5T"+(f.peak===null?"":" (peak "+f.peak+" \u00b5T)"); list.appendChild(li); });
  }
  mark.addEventListener("click",function(){
    var msg=document.getElementById("g4-find-msg");
    var total=parseReadingText(document.getElementById("totalNum").textContent);
    var peak=parseReadingText(document.getElementById("peakVal").textContent);
    var find=makeFind(total,peak,new Date().toISOString());
    if(!find){ msg.textContent="No real reading on screen \u2014 nothing logged."; return; }
    var log=loadLog(); log.push(find);
    try{ localStorage.setItem(KEY,JSON.stringify(log)); }catch(e){}
    msg.textContent="Find logged: "+find.total+" \u00b5T."; draw();
  });
  document.getElementById("g4-find-clear").addEventListener("click",function(){
    try{ localStorage.removeItem(KEY); }catch(e){}
    document.getElementById("g4-find-msg").textContent="Find log cleared."; draw();
  });
  draw();
})();
