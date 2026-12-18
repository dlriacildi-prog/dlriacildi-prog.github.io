"use strict";
// GROUP4 extra logic: parking cost estimator, pro-rata (pure, unit-tested)
function parkingCost(elapsedMinutes, ratePerHour, freeMinutes){
  elapsedMinutes=Number(elapsedMinutes); ratePerHour=Number(ratePerHour); freeMinutes=Number(freeMinutes||0);
  if(!(elapsedMinutes>=0)||!(ratePerHour>=0)||!(freeMinutes>=0)) return null;
  var billable=Math.max(0, elapsedMinutes-freeMinutes);
  var costCents=Math.round((billable/60)*ratePerHour*100);
  return {billableMinutes:billable, costCents:costCents, cost:"$"+(costCents/100).toFixed(2)};
}
if(typeof module!=="undefined"&&module.exports) module.exports={parkingCost:parkingCost};
