"use strict";
// D Tuner logic: tunings library + equal-temperament maths (pure, unit-tested).
// Single source of truth for every tuning — the main tuner UI, the string
// panel and any footer note all read TUNINGS from here. Frequencies are
// always computed from noteToFreq (equal temperament), never hard-coded.
var SEMI={C:0,"C#":1,Db:1,D:2,"D#":3,Eb:3,E:4,F:5,"F#":6,Gb:6,G:7,"G#":8,Ab:8,A:9,"A#":10,Bb:10,B:11};
function noteToMidi(name){
  var m=/^([A-G](?:#|b)?)(\d)$/.exec(String(name).trim()); if(!m) return null;
  if(typeof SEMI[m[1]]==="undefined") return null;
  return (parseInt(m[2],10)+1)*12+SEMI[m[1]];
}
function noteToFreq(name, refA){
  var midi=noteToMidi(name); if(midi===null) return null;
  var ref=(typeof refA==="number"&&isFinite(refA)&&refA>0)?refA:440;
  return Math.round(ref*Math.pow(2,(midi-69)/12)*100)/100;
}
// Standard tunings, strings listed in the order shown in the string panel.
// Banjo: the short 5th string (G4) is listed first, as specified.
var TUNINGS={
  guitar:["E2","A2","D3","G3","B3","E4"],
  bass:["E1","A1","D2","G2"],
  ukulele:["G4","C4","E4","A4"],
  violin:["G3","D4","A4","E5"],
  viola:["C3","G3","D4","A4"],
  cello:["C2","G2","D3","A3"],
  mandolin:["G3","D4","A4","E5"],
  banjo:["G4","D3","G3","B3","D4"],
  "drop-d":["D2","A2","D3","G3","B3","E4"]
};
var INSTRUMENT_LABELS={
  guitar:"Guitar",
  bass:"Bass",
  ukulele:"Ukulele",
  violin:"Violin",
  viola:"Viola",
  cello:"Cello",
  mandolin:"Mandolin",
  banjo:"Banjo (5-string, open G)",
  "drop-d":"Guitar \u2014 Drop D"
};
function presetNotes(name, refA){
  var notes=TUNINGS[name]; if(!notes) return null;
  return notes.map(function(n){ return {note:n, freq:noteToFreq(n, refA), midi:noteToMidi(n)}; });
}
// Nearest string of an instrument to a heard frequency, at the given A reference.
function nearestString(name, freq, refA){
  var rows=presetNotes(name, refA); if(!rows||!(freq>0)) return null;
  var best=null;
  rows.forEach(function(r, idx){
    var cents=1200*Math.log2(freq/r.freq);
    if(!best||Math.abs(cents)<Math.abs(best.cents)) best={note:r.note, freq:r.freq, midi:r.midi, cents:cents, index:idx};
  });
  return best;
}
if(typeof module!=="undefined"&&module.exports) module.exports={noteToFreq:noteToFreq,noteToMidi:noteToMidi,presetNotes:presetNotes,TUNINGS:TUNINGS,INSTRUMENT_LABELS:INSTRUMENT_LABELS,nearestString:nearestString};
