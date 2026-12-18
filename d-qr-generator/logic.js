'use strict';
/* D QR Generator — QR encoder (byte mode, error-correction levels L/M/Q/H, versions 1-10).
   Pure logic, no DOM. Works in browser (window.DQR) and Node (module.exports).
   Block tables verified against the Thonky QR tutorial's error-correction table
   (thonky.com/qr-code-tutorial/error-correction-table), fetched 17 Dec 2026. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DQR = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  // ---- GF(256) with primitive polynomial 0x11d ----
  const EXP = new Array(512), LOG = new Array(256);
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x; LOG[x] = i;
      x <<= 1; if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function gfMul(a, b) { return (a && b) ? EXP[LOG[a] + LOG[b]] : 0; }

  // ---- Reed-Solomon ----
  function rsGenerator(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], EXP[i]);
      }
      poly = next;
    }
    return poly; // coefficients, highest degree first, leading coeff 1
  }
  function rsEncode(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const res = new Array(ecLen).fill(0);
    for (const d of data) {
      const factor = d ^ res.shift();
      res.push(0);
      for (let i = 0; i < ecLen; i++) res[i] ^= gfMul(gen[i + 1], factor);
    }
    return res;
  }

  // ---- Capacity / block tables, versions 1-10, all EC levels ----
  // Per level+version: [EC codewords per block, [[blocks in group, data codewords per block], ...]]
  const TOTAL = { 1: 26, 2: 44, 3: 70, 4: 100, 5: 134, 6: 172, 7: 196, 8: 242, 9: 292, 10: 346 };
  const EC_TABLE = {
    L: { 1: [7, [[1, 19]]], 2: [10, [[1, 34]]], 3: [15, [[1, 55]]], 4: [20, [[1, 80]]], 5: [26, [[1, 108]]], 6: [18, [[2, 68]]], 7: [20, [[2, 78]]], 8: [24, [[2, 97]]], 9: [30, [[2, 116]]], 10: [18, [[2, 68], [2, 69]]] },
    M: { 1: [10, [[1, 16]]], 2: [16, [[1, 28]]], 3: [26, [[1, 44]]], 4: [18, [[2, 32]]], 5: [24, [[2, 43]]], 6: [16, [[4, 27]]], 7: [18, [[4, 31]]], 8: [22, [[2, 38], [2, 39]]], 9: [22, [[3, 36], [2, 37]]], 10: [26, [[4, 43], [1, 44]]] },
    Q: { 1: [13, [[1, 13]]], 2: [22, [[1, 22]]], 3: [18, [[2, 17]]], 4: [26, [[2, 24]]], 5: [18, [[2, 15], [2, 16]]], 6: [24, [[4, 19]]], 7: [18, [[2, 14], [4, 15]]], 8: [22, [[4, 18], [2, 19]]], 9: [20, [[4, 16], [4, 17]]], 10: [24, [[6, 19], [2, 20]]] },
    H: { 1: [17, [[1, 9]]], 2: [28, [[1, 16]]], 3: [22, [[2, 13]]], 4: [16, [[4, 9]]], 5: [22, [[2, 11], [2, 12]]], 6: [28, [[4, 15]]], 7: [26, [[4, 13], [1, 14]]], 8: [26, [[4, 14], [2, 15]]], 9: [24, [[4, 12], [4, 13]]], 10: [28, [[6, 15], [2, 16]]] }
  };
  const LEVEL_BITS = { L: 1, M: 0, Q: 3, H: 2 }; // format-information EC indicator bits
  const MAXV = 10;
  const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
  const REMAINDER = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0, 8: 0, 9: 0, 10: 0 };
  function normLevel(level) { const l = String(level || 'M').toUpperCase(); return EC_TABLE[l] ? l : 'M'; }
  function dataCapacity(version, level) {
    const e = EC_TABLE[normLevel(level)][version];
    return e[1].reduce((s, g) => s + g[0] * g[1], 0);
  }
  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
    return Array.from(Buffer.from(str, 'utf8'));
  }
  function lenBits(version) { return version <= 9 ? 8 : 16; } // byte-mode length field width
  function maxBytes(level) {
    const cap = dataCapacity(MAXV, level);
    return Math.floor((cap * 8 - 4 - lenBits(MAXV)) / 8);
  }

  function buildDataCodewords(bytes, version, level) {
    const cap = dataCapacity(version, level);
    const bits = [];
    function push(val, len) { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    push(0x4, 4);                    // byte mode
    push(bytes.length, lenBits(version));
    bytes.forEach(b => push(b, 8));
    const capBits = cap * 8;
    const term = Math.min(4, capBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    const out = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      out.push(b);
    }
    const pads = [0xec, 0x11];
    for (let p = 0; out.length < cap; p++) out.push(pads[p % 2]);
    return out;
  }

  function pickVersion(nBytes, level) {
    for (let v = 1; v <= MAXV; v++) {
      if (4 + lenBits(v) + nBytes * 8 <= dataCapacity(v, level) * 8) return v;
    }
    return -1;
  }

  function splitBlocks(data, version, level) {
    const groups = EC_TABLE[normLevel(level)][version][1];
    const blocks = [];
    let off = 0;
    for (const [count, per] of groups) {
      for (let i = 0; i < count; i++) { blocks.push(data.slice(off, off + per)); off += per; }
    }
    return blocks;
  }

  function finalCodewords(bytes, version, level) {
    const data = buildDataCodewords(bytes, version, level);
    const ecLen = EC_TABLE[normLevel(level)][version][0];
    const blocks = splitBlocks(data, version, level);
    const ecBlocks = blocks.map(b => rsEncode(b, ecLen));
    const out = [];
    const maxLen = Math.max.apply(null, blocks.map(b => b.length));
    for (let i = 0; i < maxLen; i++) for (let b = 0; b < blocks.length; b++) if (i < blocks[b].length) out.push(blocks[b][i]);
    for (let i = 0; i < ecLen; i++) for (let b = 0; b < ecBlocks.length; b++) out.push(ecBlocks[b][i]);
    return out;
  }

  // ---- Format information via BCH ----
  function formatBits(mask, level) {
    const data = (LEVEL_BITS[normLevel(level)] << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }

  // ---- Version information (versions 7+): 6-bit version + 12 BCH bits, generator 0x1f25 ----
  function versionBits(version) {
    if (version < 7) return 0;
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1f25);
    return (version << 12) | rem;
  }

  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    (r) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];

  function buildMatrix(codewords, version) {
    const size = 17 + version * 4;
    const m = Array.from({ length: size }, () => new Array(size).fill(null));
    const reserved = Array.from({ length: size }, () => new Array(size).fill(false));
    function set(r, c, v, res) { m[r][c] = v; if (res) reserved[r][c] = true; }
    function finder(r0, c0) {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inSquare = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const dark = inSquare && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
        set(rr, cc, dark, true);
      }
    }
    finder(0, 0); finder(0, size - 7); finder(size - 7, 0);
    for (let i = 8; i < size - 8; i++) { // timing
      set(6, i, i % 2 === 0, true); set(i, 6, i % 2 === 0, true);
    }
    const centers = ALIGN[version];
    for (const r of centers) for (const c of centers) {
      if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1, true);
      }
    }
    set(size - 8, 8, true, true); // dark module
    // reserve format areas
    for (let i = 0; i <= 8; i++) { if (i !== 6) { reserved[8][i] = true; reserved[i][8] = true; } }
    for (let i = 0; i < 8; i++) { reserved[8][size - 1 - i] = true; reserved[size - 1 - i][8] = true; }
    // version information blocks (versions 7+)
    if (version >= 7) {
      const vb = versionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = ((vb >>> i) & 1) === 1;
        set(i % 3 + size - 11, Math.floor(i / 3), bit, true); // bottom-left 6x3
        set(Math.floor(i / 3), i % 3 + size - 11, bit, true); // top-right 3x6
      }
    }
    // place data bits
    const bits = [];
    codewords.forEach(b => { for (let i = 7; i >= 0; i--) bits.push((b >>> i) & 1); });
    for (let i = 0; i < REMAINDER[version]; i++) bits.push(0);
    let idx = 0, upward = true;
    for (let col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (let i = 0; i < size; i++) {
        const row = upward ? size - 1 - i : i;
        for (let dc = 0; dc < 2; dc++) {
          const cc = col - dc;
          if (reserved[row][cc]) continue;
          m[row][cc] = idx < bits.length ? bits[idx] === 1 : false;
          idx++;
        }
      }
      upward = !upward;
    }
    return { matrix: m, reserved, size };
  }

  function applyMaskAndFormat(base, reserved, size, mask, level) {
    const m = base.map(row => row.slice());
    const fn = MASKS[mask];
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (!reserved[r][c] && fn(r, c)) m[r][c] = !m[r][c];
    }
    const fb = formatBits(mask, level);
    // Place the 15-bit format string MSB-first along each copy's cell order
    // (verified against ISO/IEC 18004's worked example: M + mask 5 =
    // 100000011001110, and against the segno reference encoder's output).
    const sBit = k => ((fb >>> (14 - k)) & 1) === 1; // k = 0..14, MSB first
    const copy1 = [];
    for (let i = 0; i <= 5; i++) copy1.push([8, i]);
    copy1.push([8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]);
    copy1.forEach(([r, c], k) => { m[r][c] = sBit(k); });
    const copy2 = [];
    for (let i = 0; i < 7; i++) copy2.push([size - 1 - i, 8]);
    for (let i = 0; i < 8; i++) copy2.push([8, size - 8 + i]);
    copy2.forEach(([r, c], k) => { m[r][c] = sBit(k); });
    m[size - 8][8] = true; // dark module — not part of the format information
    return m;
  }

  function penalty(m) {
    const size = m.length;
    let score = 0;
    function linePenalty(line) {
      let s = 0, run = 1;
      for (let i = 1; i <= line.length; i++) {
        if (i < line.length && line[i] === line[i - 1]) run++;
        else { if (run >= 5) s += run - 2; run = 1; }
      }
      return s;
    }
    for (let r = 0; r < size; r++) score += linePenalty(m[r]);
    for (let c = 0; c < size; c++) score += linePenalty(m.map(row => row[c]));
    for (let r = 0; r < size - 1; r++) for (let c = 0; c < size - 1; c++) {
      if (m[r][c] === m[r][c + 1] && m[r][c] === m[r + 1][c] && m[r][c] === m[r + 1][c + 1]) score += 3;
    }
    const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function patCount(line) {
      let n = 0;
      const b = line.map(v => v ? 1 : 0);
      for (let i = 0; i + 11 <= b.length; i++) {
        const w = b.slice(i, i + 11).join('');
        if (w === patA.join('') || w === patB.join('')) n++;
      }
      return n;
    }
    let pat = 0;
    for (let r = 0; r < size; r++) pat += patCount(m[r]);
    for (let c = 0; c < size; c++) pat += patCount(m.map(row => row[c]));
    score += pat * 40;
    let dark = 0; m.forEach(row => row.forEach(v => { if (v) dark++; }));
    const pct = dark * 100 / (size * size);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encode(text, opts) {
    if (!text) throw new Error('Enter some text or a URL first.');
    let level = 'M', forceMask;
    if (typeof opts === 'number') forceMask = opts;
    else if (opts && typeof opts === 'object') { level = normLevel(opts.level); forceMask = opts.forceMask; }
    const bytes = utf8Bytes(text);
    const version = pickVersion(bytes.length, level);
    if (version < 0) throw new Error('Too long for this maker — max ' + maxBytes(level) + ' bytes at level ' + level + ' (about ' + maxBytes(level) + ' plain characters).');
    const codewords = finalCodewords(bytes, version, level);
    const built = buildMatrix(codewords, version);
    let best = null, bestMask = 0, bestScore = Infinity;
    const masksToTry = (typeof forceMask === 'number') ? [forceMask] : [0, 1, 2, 3, 4, 5, 6, 7];
    for (const mask of masksToTry) {
      const candidate = applyMaskAndFormat(built.matrix, built.reserved, built.size, mask, level);
      const s = penalty(candidate);
      if (s < bestScore) { bestScore = s; best = candidate; bestMask = mask; }
    }
    return { matrix: best, version, size: built.size, mask: bestMask, level, codewords, reserved: built.reserved };
  }

  // ---- SVG export (pure string builder; logo is an embedded data-URL image) ----
  function svgString(result, o) {
    o = o || {};
    const fg = o.fg || '#000000', bg = o.bg || '#ffffff', quiet = 4;
    const size = result.size, cells = size + quiet * 2;
    const px = Math.max(128, Math.min(4096, o.px || 1024));
    let d = '';
    for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
      if (result.matrix[r][c]) d += 'M' + (c + quiet) + ' ' + (r + quiet) + 'h1v1h-1z';
    }
    let logo = '';
    if (o.logoDataUrl) {
      const lw = cells * 0.24, lx = (cells - lw) / 2, pad = cells * 0.015;
      logo = '<rect x="' + (lx - pad) + '" y="' + (lx - pad) + '" width="' + (lw + pad * 2) + '" height="' + (lw + pad * 2) + '" fill="' + bg + '"/>' +
        '<image href="' + o.logoDataUrl + '" x="' + lx + '" y="' + lx + '" width="' + lw + '" height="' + lw + '" preserveAspectRatio="xMidYMid slice"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 ' + cells + ' ' + cells + '">' +
      '<rect width="' + cells + '" height="' + cells + '" fill="' + bg + '"/><path d="' + d + '" fill="' + fg + '"/>' + logo + '</svg>';
  }

  // ---- Payload builders ----
  function escWifi(s) { return String(s || '').replace(/([\\;,:"])/g, '\\$1'); }
  function wifiPayload(o) {
    if (!o || !o.ssid) throw new Error('Wi-Fi needs a network name (SSID).');
    const enc = o.enc || 'WPA';
    let p = 'WIFI:T:' + enc + ';S:' + escWifi(o.ssid) + ';';
    if (enc !== 'nopass') p += 'P:' + escWifi(o.password || '') + ';';
    return p + 'H:' + (o.hidden ? 'true' : 'false') + ';;';
  }
  function escV(s) { return String(s || '').replace(/([\\;:,\n])/g, function (c) { return c === '\n' ? '\\n' : '\\' + c; }); }
  function vcardPayload(o) { if (!o || !o.name) throw new Error('vCard needs a name.'); var L = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + escV(o.name)]; if (o.phone) L.push('TEL:' + escV(o.phone)); if (o.email) L.push('EMAIL:' + escV(o.email)); if (o.org) L.push('ORG:' + escV(o.org)); if (o.url) L.push('URL:' + escV(o.url)); L.push('END:VCARD'); return L.join('\n'); }
  function smsPayload(num, msg) { if (!num) throw new Error('SMS needs a number.'); return 'SMSTO:' + num + ':' + (msg || ''); }
  function mailPayload(to, subj, body) { if (!to) throw new Error('Email needs an address.'); let p = 'mailto:' + to; const q = []; if (subj) q.push('subject=' + encodeURIComponent(subj)); if (body) q.push('body=' + encodeURIComponent(body)); return q.length ? p + '?' + q.join('&') : p; }
  function telPayload(num) { if (!num) throw new Error('Phone needs a number.'); return 'tel:' + String(num).replace(/[\s()-]/g, ''); }
  function geoPayload(lat, lng) {
    const la = parseFloat(lat), ln = parseFloat(lng);
    if (!isFinite(la) || !isFinite(ln)) throw new Error('Location needs a latitude and longitude.');
    if (la < -90 || la > 90 || ln < -180 || ln > 180) throw new Error('Latitude must be -90 to 90, longitude -180 to 180.');
    return 'geo:' + la + ',' + ln;
  }
  function whatsappPayload(phone, msg) {
    const digits = String(phone || '').replace(/\D/g, '');
    if (!digits) throw new Error('WhatsApp needs a phone number with country code.');
    return 'https://wa.me/' + digits + (msg ? '?text=' + encodeURIComponent(msg) : '');
  }
  function icsDate(s) { // 'YYYY-MM-DDTHH:MM' (datetime-local) -> 'YYYYMMDDTHHMMSS'
    const t = String(s || '').replace(/[-:]/g, '').replace('T', 'T');
    if (!/^\d{8}T\d{4}/.test(t)) throw new Error('Event needs a start and end date/time.');
    return t.length === 13 ? t + '00' : t.slice(0, 15);
  }
  function eventPayload(o) {
    if (!o || !o.title) throw new Error('Event needs a title.');
    const L = ['BEGIN:VEVENT', 'SUMMARY:' + escV(o.title), 'DTSTART:' + icsDate(o.start), 'DTEND:' + icsDate(o.end)];
    if (o.location) L.push('LOCATION:' + escV(o.location));
    L.push('END:VEVENT');
    return L.join('\n');
  }
  function contrastRatio(hex1, hex2) { function lum(h) { var c = h.replace('#', ''); var rgb = [0, 2, 4].map(function (i) { var v = parseInt(c.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; } var l1 = lum(hex1), l2 = lum(hex2); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
  return {
    encode, maxBytes, dataCapacity, wifiPayload, vcardPayload, smsPayload, mailPayload, telPayload, geoPayload, whatsappPayload, eventPayload, contrastRatio, svgString,
    _internals: { gfMul, rsGenerator, rsEncode, buildDataCodewords, finalCodewords, formatBits, versionBits, penalty, splitBlocks, EXP, LOG, EC_TABLE, TOTAL }
  };
});
