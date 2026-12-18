"use strict";
(function(){
  var go=document.getElementById("g4-budget-go"); if(!go) return;
  go.addEventListener("click",function(){
    var mb=document.getElementById("g4-budget-mb").value, n=document.getElementById("g4-budget-n").value;
    var per=perPhotoBudgetKB(mb,n), out=document.getElementById("g4-budget-out");
    if(per===null){ out.textContent="Enter a budget above 0 and at least 1 photo."; return; }
    var chip=suggestedPresetKB(per);
    out.textContent="Use about "+per+" KB per photo."+(chip?(" Nearest built-in target at or under that: "+chip+" KB."):" That is under the smallest built-in target (200 KB) \u2014 use the 200 KB target and you will come in under budget.");
  });
})();
