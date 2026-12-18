'use strict';
/* D Meme Maker — text layout maths (wrap + shrink-to-fit). Pure logic.
   `measure(text, fontPx)` is injected so the same code runs on a canvas
   in the browser and with a stub in tests. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DMeme = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  /* caps defaults to true (classic meme look); pass false to keep the
     user's own capitalisation (modern-format memes use sentence case). */
  function prepare(text, caps) {
    var s = String(text || '').trim().replace(/\s+/g, ' ');
    return caps === false ? s : s.toUpperCase();
  }

  function wrap(text, maxWidth, fontPx, measure, caps) {
    const clean = prepare(text, caps);
    if (!clean) return [];
    const words = clean.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const trial = line ? line + ' ' + word : word;
      if (measure(trial, fontPx) <= maxWidth || !line) line = trial;
      else { lines.push(line); line = word; }
    }
    if (line) lines.push(line);
    return lines;
  }

  /* Largest font size (<= maxPx, >= minPx) whose wrapped lines all fit
     maxWidth and whose total height fits maxHeight. */
  function fit(text, maxWidth, maxHeight, measure, maxPx, minPx, caps) {
    maxPx = maxPx || 120; minPx = minPx || 10;
    let best = { fontPx: minPx, lines: wrap(text, maxWidth, minPx, measure, caps) };
    for (let px = maxPx; px >= minPx; px -= 2) {
      const lines = wrap(text, maxWidth, px, measure, caps);
      const lineH = px * 1.15;
      const fits = lines.every(l => measure(l, px) <= maxWidth) && lines.length * lineH <= maxHeight;
      if (fits) { best = { fontPx: px, lines }; break; }
    }
    return best;
  }

  /* Y positions: top block grows down from the top edge, bottom block
     grows up from the bottom edge. Returns one baseline per line. */
  function baselines(lines, fontPx, canvasH, position, margin) {
    const lineH = fontPx * 1.15;
    if (position === 'middle') {
      var start = canvasH / 2 - ((lines.length - 1) * lineH) / 2 + fontPx * 0.35;
      return lines.map((_, i) => start + i * lineH);
    }
    return lines.map((_, i) => position === 'top'
      ? margin + fontPx + i * lineH
      : canvasH - margin - (lines.length - 1 - i) * lineH);
  }
  /* Demotivational-poster geometry: black frame + caption band under the photo. */
  function posterLayout(w, h) {
    if (w <= 0 || h <= 0) throw new Error('Bad image size.');
    var border = Math.max(8, Math.round(w * 0.04));
    var band = Math.max(48, Math.round(h * 0.22));
    return { border: border, band: band, width: w + border * 2, height: h + border * 2 + band, imageX: border, imageY: border };
  }
  /* Font choices (Mematic-class makers gate extra fonts behind Pro; free here). */
  function fontStack(name) {
    var map = {
      impact: '900 %spx Impact, "Arial Black", sans-serif',
      bold: '900 %spx "Arial Black", Arial, sans-serif',
      serif: '700 %spx Georgia, "Times New Roman", serif',
      typewriter: '700 %spx "Courier New", monospace',
      comic: '700 %spx "Comic Sans MS", "Comic Neue", cursive'
    };
    return map[name] || map.impact;
  }
  function fontFor(name, px) { return fontStack(name).replace('%s', px); }
  /* Outline thickness choice: returns the stroke divisor for a font size. */
  function strokeDivisor(level) {
    if (level === 'thin') return 20;
    if (level === 'thick') return 7;
    return 12;
  }
  /* EXTRA: two-panel then-vs-now split — two photos stacked with a gap,
     a template category paid makers sell, free here. */
  function splitLayout(w, h, gap) {
    if (w <= 0 || h <= 0) throw new Error('Bad canvas size.');
    gap = Math.max(0, Math.min(gap || 0, Math.floor(h / 4)));
    var panelH = (h - gap) / 2;
    return {
      width: w, height: h, gap: gap,
      top: { x: 0, y: 0, w: w, h: panelH },
      bottom: { x: 0, y: panelH + gap, w: w, h: panelH }
    };
  }
  /* Side-by-side split: two photos left/right (the classic two-panel
     reaction format), gap-clamped like splitLayout. */
  function sideSplitLayout(w, h, gap) {
    if (w <= 0 || h <= 0) throw new Error('Bad canvas size.');
    gap = Math.max(0, Math.min(gap || 0, Math.floor(w / 4)));
    var panelW = (w - gap) / 2;
    return {
      width: w, height: h, gap: gap,
      left: { x: 0, y: 0, w: panelW, h: h },
      right: { x: panelW + gap, y: 0, w: panelW, h: h }
    };
  }
  /* 2x2 collage grid of the user's own photos (Mematic gates all collage
     layouts behind Pro; free here). */
  function gridLayout(w, h, gap) {
    if (w <= 0 || h <= 0) throw new Error('Bad canvas size.');
    gap = Math.max(0, Math.min(gap || 0, Math.floor(Math.min(w, h) / 8)));
    var pw = (w - gap) / 2, ph = (h - gap) / 2;
    return {
      width: w, height: h, gap: gap,
      cells: [
        { x: 0, y: 0, w: pw, h: ph }, { x: pw + gap, y: 0, w: pw, h: ph },
        { x: 0, y: ph + gap, w: pw, h: ph }, { x: pw + gap, y: ph + gap, w: pw, h: ph }
      ]
    };
  }
  /* Modern format: white caption band above the photo, dark text. */
  function modernLayout(w, h) {
    if (w <= 0 || h <= 0) throw new Error('Bad image size.');
    var band = Math.max(64, Math.round(h * 0.28));
    return { band: band, width: w, height: h + band, imageY: band };
  }
  /* Cap the export long edge so phone canvases stay within mobile canvas
     limits and downloads don't silently fail on huge photos. */
  function exportSize(w, h, maxDim) {
    maxDim = maxDim || 2048;
    if (w <= 0 || h <= 0) throw new Error('Bad image size.');
    var s = Math.min(1, maxDim / Math.max(w, h));
    return { width: Math.max(1, Math.round(w * s)), height: Math.max(1, Math.round(h * s)), scale: s };
  }
  /* X + textAlign for a caption block under a left/centre/right choice. */
  function alignX(align, width, margin) {
    if (align === 'left') return { x: margin, textAlign: 'left' };
    if (align === 'right') return { x: width - margin, textAlign: 'right' };
    return { x: width / 2, textAlign: 'center' };
  }
  /* Anchor point for a sticker placed in a named corner/centre. */
  function stickerAnchor(pos, w, h, pad) {
    pad = pad || 0;
    var map = {
      'top-left': { x: pad, y: pad, textAlign: 'left', textBaseline: 'top' },
      'top-right': { x: w - pad, y: pad, textAlign: 'right', textBaseline: 'top' },
      'bottom-left': { x: pad, y: h - pad, textAlign: 'left', textBaseline: 'bottom' },
      'bottom-right': { x: w - pad, y: h - pad, textAlign: 'right', textBaseline: 'bottom' },
      'centre': { x: w / 2, y: h / 2, textAlign: 'center', textBaseline: 'middle' }
    };
    return map[pos] || map['bottom-right'];
  }
  return { prepare, wrap, fit, baselines, posterLayout, fontStack, fontFor, strokeDivisor, splitLayout, sideSplitLayout, gridLayout, modernLayout, exportSize, alignX, stickerAnchor };
});
