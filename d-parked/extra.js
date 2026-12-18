"use strict";
(function(){
  var go=document.getElementById("g4-cost-go"); if(!go) return;
  go.addEventListener("click",function(){
    var r=parkingCost(document.getElementById("g4-cost-min").value, document.getElementById("g4-cost-rate").value, document.getElementById("g4-cost-free").value);
    var out=document.getElementById("g4-cost-out");
    if(!r){ out.textContent="Enter numbers 0 or above."; return; }
    out.textContent="About "+r.cost+" so far (pro-rata, "+r.billableMinutes+" billable minutes). Meters that charge per started hour may cost more.";
  });
})();
