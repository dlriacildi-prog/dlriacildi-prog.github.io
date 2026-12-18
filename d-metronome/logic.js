"use strict";
// GROUP4 extra logic: practice tempo ramp planner (pure, unit-tested)
function rampBpmAtBar(startBpm,endBpm,totalBars,bar){
  startBpm=Number(startBpm); endBpm=Number(endBpm); totalBars=Math.floor(Number(totalBars)); bar=Math.floor(Number(bar));
  if(!(startBpm>0)||!(endBpm>0)||!(totalBars>=1)) return null;
  bar=Math.max(0,Math.min(totalBars,bar));
  return Math.round((startBpm+(endBpm-startBpm)*(bar/totalBars))*10)/10;
}
function rampPlan(startBpm,endBpm,totalBars){
  if(rampBpmAtBar(startBpm,endBpm,totalBars,0)===null) return null;
  var out=[]; for(var b=0;b<=Math.floor(Number(totalBars));b++) out.push({bar:b,bpm:rampBpmAtBar(startBpm,endBpm,totalBars,b)});
  return out;
}
if(typeof module!=="undefined"&&module.exports) module.exports={rampBpmAtBar:rampBpmAtBar,rampPlan:rampPlan};
