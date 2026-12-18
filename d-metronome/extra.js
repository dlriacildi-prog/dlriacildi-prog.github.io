"use strict";
(function(){
  var go=document.getElementById("g4-ramp-go"); if(!go) return;
  go.addEventListener("click",function(){
    var a=document.getElementById("g4-ramp-a").value,b=document.getElementById("g4-ramp-b").value,bars=document.getElementById("g4-ramp-bars").value;
    var plan=rampPlan(a,b,bars), out=document.getElementById("g4-ramp-out");
    if(!plan){ out.textContent="Enter BPM values above 0 and at least 1 bar."; return; }
    var step=plan.length>1 ? Math.round((plan[1].bpm-plan[0].bpm)*10)/10 : 0;
    var dir=step>0?"rising":(step<0?"falling":"holding steady at");
    var stepTxt=step===0?(" "+plan[0].bpm+" BPM"):(Math.abs(step)+" BPM per bar");
    out.textContent="Bar 0: "+plan[0].bpm+" BPM \u00b7 Bar "+plan[plan.length-1].bar+": "+plan[plan.length-1].bpm+" BPM \u00b7 "+plan.length+" steps, "+dir+" "+stepTxt+".";
    // Stash the plan so the main app can run it as a live practice ramp.
    window.__dMetronomeRamp={start:Number(a),end:Number(b),bars:Math.floor(Number(bars))};
    var apply=document.getElementById("g4-ramp-apply");
    if(apply){ apply.disabled=false; }
  });
})();
