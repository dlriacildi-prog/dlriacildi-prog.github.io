"use strict";
// GROUP4 extra logic: per-photo budget calculator (pure, unit-tested)
function perPhotoBudgetKB(totalMB, count){
  totalMB = Number(totalMB); count = Math.floor(Number(count));
  if(!(totalMB>0) || !(count>=1)) return null;
  return Math.floor(totalMB*1000/count);
}
function suggestedPresetKB(perKB){
  var chips=[200,500,1000,2000,5000], best=null;
  for(var i=0;i<chips.length;i++){ if(chips[i]<=perKB) best=chips[i]; }
  return best;
}
if(typeof module!=="undefined"&&module.exports) module.exports={perPhotoBudgetKB:perPhotoBudgetKB,suggestedPresetKB:suggestedPresetKB};
