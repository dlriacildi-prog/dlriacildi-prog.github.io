'use strict';
/* D Photo Collage — grid layout + cover-crop maths. Pure logic, no DOM.
   Originals are never modified: the app only reads the files you pick and
   draws them onto a new canvas. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DCollage = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  /* Pick a near-square grid for n photos. */
  function gridFor(n) {
    if (!Number.isInteger(n) || n < 1) throw new Error('Need at least 1 photo.');
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    return { cols, rows };
  }
  /* Shrink a requested gap to the largest value that still leaves every
     cell at least 1px. Each limit is the max gap allowed by one dimension;
     normal gaps pass through unchanged. Prevents negative/zero cells when
     many photos meet a large gap on a small canvas. */
  function fitGap(gap, limits) {
    var g = gap;
    for (var i = 0; i < limits.length; i++) g = Math.min(g, Math.floor(limits[i]));
    return Math.max(0, g);
  }
  /* Cell rectangles for a canvas of W x H with a gap (px) around and between cells. */
  function layout(n, W, H, gap) {
    const { cols, rows } = gridFor(n);
    gap = fitGap(gap, [(W - cols) / (cols + 1), (H - rows) / (rows + 1)]);
    const cellW = (W - gap * (cols + 1)) / cols;
    const cellH = (H - gap * (rows + 1)) / rows;
    if (cellW <= 0 || cellH <= 0) throw new Error('Canvas too small for that gap.');
    const cells = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      cells.push({ x: gap + c * (cellW + gap), y: gap + r * (cellH + gap), w: cellW, h: cellH });
    }
    return { cols, rows, cells };
  }
  /* Source rectangle that fills the destination cell (cover). fx/fy are the
     focal point (0..1, default centre) so the user can drag which part of
     the photo shows instead of always losing the same edges. */
  function coverCrop(srcW, srcH, dstW, dstH, fx, fy) {
    if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) throw new Error('Bad image size.');
    const scale = Math.max(dstW / srcW, dstH / srcH);
    const w = dstW / scale, h = dstH / scale;
    var cx = (typeof fx === 'number' && isFinite(fx)) ? Math.min(1, Math.max(0, fx)) : 0.5;
    var cy = (typeof fy === 'number' && isFinite(fy)) ? Math.min(1, Math.max(0, fy)) : 0.5;
    return { sx: (srcW - w) * cx, sy: (srcH - h) * cy, sw: w, sh: h };
  }
  /* Destination rectangle that shows the WHOLE photo inside the cell
     (contain / "fit"), centred — the no-crop alternative to cover. */
  function containRect(srcW, srcH, dstX, dstY, dstW, dstH) {
    if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) throw new Error('Bad image size.');
    const scale = Math.min(dstW / srcW, dstH / srcH);
    const w = srcW * scale, h = srcH * scale;
    return { x: dstX + (dstW - w) / 2, y: dstY + (dstH - h) / 2, w: w, h: h };
  }
  /* Output size: keep each cell about cellPx on the long edge of the grid. */
  function outputSize(n, cellPx, gap) {
    const { cols, rows } = gridFor(n);
    return { width: cols * cellPx + gap * (cols + 1), height: rows * cellPx + gap * (rows + 1) };
  }
  /* Social canvas sizes for a named aspect ratio, long edge = base px. */
  function aspectSize(ratio, base) {
    base = base || 1200;
    var map = { '1:1': [1, 1], '4:5': [4, 5], '3:2': [3, 2], '16:9': [16, 9], '9:16': [9, 16] };
    var r = map[ratio] || map['1:1'];
    if (r[0] >= r[1]) return { width: base, height: Math.round(base * r[1] / r[0]) };
    return { width: Math.round(base * r[0] / r[1]), height: base };
  }
  /* Layout templates: 'grid' (default), 'hero' (first photo big, rest in a
     column), 'strip' (one row, or one column on a portrait canvas). */
  function layoutTemplate(template, n, W, H, gap) {
    if (!template || template === 'grid' || n < 2) return layout(n, W, H, gap);
    if (template === 'strip') {
      var vertical = H > W;
      gap = fitGap(gap, [((vertical ? H : W) - n) / (n + 1), ((vertical ? W : H) - 1) / 2]);
      var cells = [];
      for (var i = 0; i < n; i++) {
        if (vertical) { var ch = (H - gap * (n + 1)) / n; cells.push({ x: gap, y: gap + i * (ch + gap), w: W - gap * 2, h: ch }); }
        else { var cw = (W - gap * (n + 1)) / n; cells.push({ x: gap + i * (cw + gap), y: gap, w: cw, h: H - gap * 2 }); }
      }
      return { cols: vertical ? 1 : n, rows: vertical ? n : 1, cells: cells };
    }
    if (template === 'bigtop' || template === 'bigbottom') {
      var restN = n - 1;
      gap = fitGap(gap, [(H - 2) / 3, (W - restN) / (restN + 1)]);
      var heroH = Math.round((H - gap * 3) * 0.62), restH = H - gap * 3 - heroH;
      var cellW2 = (W - gap * (restN + 1)) / restN, cellsT = [];
      var heroY = template === 'bigtop' ? gap : gap * 2 + restH, restY = template === 'bigtop' ? gap * 2 + heroH : gap;
      cellsT.push({ x: gap, y: heroY, w: W - gap * 2, h: heroH });
      for (var k = 0; k < restN; k++) cellsT.push({ x: gap + k * (cellW2 + gap), y: restY, w: cellW2, h: restH });
      return { cols: restN, rows: 2, cells: cellsT };
    }
    if (template === 'mosaic') {
      /* Alternating wide/tall pattern: rows alternate 2 cells / 3 cells. */
      var rowsM = [], idx = 0, per = 2;
      while (idx < n) { var take = Math.min(per, n - idx); rowsM.push(take); idx += take; per = per === 2 ? 3 : 2; }
      var maxPer = Math.max.apply(null, rowsM);
      gap = fitGap(gap, [(W - maxPer) / (maxPer + 1), (H - rowsM.length) / (rowsM.length + 1)]);
      var rowH = (H - gap * (rowsM.length + 1)) / rowsM.length, cellsM = [];
      rowsM.forEach(function (count, r) {
        var wEach = (W - gap * (count + 1)) / count;
        for (var c2 = 0; c2 < count; c2++) cellsM.push({ x: gap + c2 * (wEach + gap), y: gap + r * (rowH + gap), w: wEach, h: rowH });
      });
      return { cols: Math.max.apply(null, rowsM), rows: rowsM.length, cells: cellsM };
    }
    if (template === 'hero') {
      var rest = n - 1;
      gap = fitGap(gap, [(W - 2) / 3, (H - rest) / (rest + 1), (H - 1) / 2]);
      var heroW = Math.round((W - gap * 3) * 0.62), sideW = W - gap * 3 - heroW;
      var sideH = (H - gap * (rest + 1)) / rest, cells2 = [{ x: gap, y: gap, w: heroW, h: H - gap * 2 }];
      for (var j = 0; j < rest; j++) cells2.push({ x: gap * 2 + heroW, y: gap + j * (sideH + gap), w: sideW, h: sideH });
      return { cols: 2, rows: rest, cells: cells2 };
    }
    return layout(n, W, H, gap);
  }
  /* Photo effect -> CSS filter string applied on-device at draw time
     (PicCollage-class filters, free here). Unknown name = no effect. */
  function filterCss(name) {
    var map = {
      none: 'none',
      mono: 'grayscale(1) contrast(1.05)',
      warm: 'sepia(0.35) saturate(1.25) brightness(1.03)',
      cool: 'saturate(0.9) hue-rotate(18deg) brightness(1.02)',
      vivid: 'saturate(1.45) contrast(1.08)'
    };
    return map[name] || map.none;
  }
  /* EXTRA: free high-resolution export. Base long edge 1200px at 1x,
     2400px at 2x (rivals gate high-resolution downloads behind VIP). */
  function exportBase(scale) { return scale === 2 ? 2400 : 1200; }
  /* Rounded-corner radius for a cell, as a named choice. */
  function cornerRadius(name, cellW, cellH) {
    var m = Math.min(cellW, cellH);
    if (name === 'soft') return Math.round(m * 0.06);
    if (name === 'round') return Math.round(m * 0.16);
    return 0;
  }
  return { gridFor, layout, coverCrop, containRect, outputSize, aspectSize, layoutTemplate, filterCss, exportBase, cornerRadius };
});
