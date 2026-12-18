"use strict";
// GROUP4 extra logic: session breakdown, mirroring buildPhases() in index.html exactly (pure, unit-tested)
// warmup/cooldown are optional keys (older saved settings may not carry them) and default to 0.
function sessionBreakdown(s){
  if(!s) return null;
  var opt=["prepare","rest","setRest","warmup","cooldown"];
  for(var i=0;i<opt.length;i++){ if(s[opt[i]]===undefined||s[opt[i]]===null) s[opt[i]]=0; s[opt[i]]=Number(s[opt[i]]); if(isNaN(s[opt[i]])||s[opt[i]]<0) return null; }
  var req=["work","rounds","sets"];
  for(var j=0;j<req.length;j++){ s[req[j]]=Number(s[req[j]]); if(isNaN(s[req[j]])) return null; }
  if(s.work<1||s.rounds<1||s.sets<1) return null;
  var workSec=s.work*s.rounds*s.sets;
  var restSec=s.rest*(s.rounds-1)*s.sets;
  var setRestSec=s.setRest*(s.sets-1);
  var totalSec=s.prepare+s.warmup+workSec+restSec+setRestSec+s.cooldown;
  var restTotal=restSec+setRestSec;
  return {prepareSec:s.prepare,warmupSec:s.warmup,workSec:workSec,restSec:restSec,setRestSec:setRestSec,cooldownSec:s.cooldown,totalSec:totalSec,
    workRestRatio: restTotal>0 ? Math.round((workSec/restTotal)*100)/100 : null};
}
if(typeof module!=="undefined"&&module.exports) module.exports={sessionBreakdown:sessionBreakdown};
