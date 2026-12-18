"use strict";
(function(){
  var go=document.getElementById("g4-bd-go"); if(!go) return;
  // Clamp exactly like the timer itself (LIMITS in index.html) so the breakdown never disagrees with the run.
  var LIM={inPrepare:[0,3600],inWork:[1,3600],inRest:[0,3600],inSetRest:[0,3600],inWarmup:[0,3600],inCooldown:[0,3600],inRounds:[1,99],inSets:[1,20]};
  function v(id){ var n=Number(document.getElementById(id).value); if(isNaN(n)) n=LIM[id][0]; return Math.max(LIM[id][0],Math.min(LIM[id][1],Math.floor(n))); }
  go.addEventListener("click",function(){
    var bd=sessionBreakdown({prepare:v("inPrepare"),work:v("inWork"),rest:v("inRest"),setRest:v("inSetRest"),warmup:v("inWarmup"),cooldown:v("inCooldown"),rounds:v("inRounds"),sets:v("inSets")});
    var out=document.getElementById("g4-bd-out");
    if(!bd){ out.textContent="Check the settings above and try again."; return; }
    out.textContent="Total "+bd.totalSec+"s \u00b7 Work "+bd.workSec+"s \u00b7 Rest "+bd.restSec+"s \u00b7 Set breaks "+bd.setRestSec+"s \u00b7 Prepare "+bd.prepareSec+"s"
      +(bd.warmupSec>0?" \u00b7 Warm-up "+bd.warmupSec+"s":"")
      +(bd.cooldownSec>0?" \u00b7 Cool-down "+bd.cooldownSec+"s":"")
      +(bd.workRestRatio===null?" \u00b7 No rest in this timer.":" \u00b7 Work:rest "+bd.workRestRatio+":1.");
  });
})();
