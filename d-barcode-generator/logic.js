'use strict';
/* D Barcode Generator — CODE128 (set B, with set C for long digit runs),
   EAN-13 and EAN-8 encoders. Pure logic, no DOM.
   Code 128 width table: standard ISO/IEC 15417 patterns, values 0-106. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DBarcode = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  const WIDTHS = ('212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 ' +
    '221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 ' +
    '221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
    '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 ' +
    '231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 ' +
    '231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
    '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 ' +
    '112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
    '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
    '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 ' +
    '114131 311141 411131 211412 211214 211232 2331112').split(' ');
  const STOP = 106, START_B = 104, START_C = 105, TO_C = 99, TO_B = 100;

  function widthsToModules(widths) {
    // alternate bar/space starting with a bar: 1 = bar module, 0 = space module
    let out = '';
    widths.split('').forEach((w, i) => { out += (i % 2 === 0 ? '1' : '0').repeat(+w); });
    return out;
  }

  /* Encode text as Code 128 values. Printable ASCII 32-126 (set B).
     Runs of 4+ digits are encoded in set C to keep the barcode short. */
  function code128Values(text) {
    if (!text) throw new Error('Enter something to encode first.');
    for (const ch of text) {
      const code = ch.charCodeAt(0);
      if (code < 32 || code > 126) throw new Error('Code 128 here supports printable characters (letters, numbers, symbols) — no control or accented characters.');
    }
    const values = [];
    let i = 0;
    const digitRun = (pos) => { let k = 0; while (pos + k < text.length && /\d/.test(text[pos + k])) k++; return k; };
    let inC = false;
    if (digitRun(0) >= 4 && digitRun(0) % 2 === 0) { values.push(START_C); inC = true; }
    else values.push(START_B);
    while (i < text.length) {
      if (inC) {
        if (digitRun(i) >= 2) { values.push(parseInt(text.substr(i, 2), 10)); i += 2; }
        else { values.push(TO_B); inC = false; }
      } else {
        const run = digitRun(i);
        if (run >= 4) {
          if (run % 2 === 1) { values.push(text.charCodeAt(i) - 32); i++; } // one digit in B so the rest pairs up
          values.push(TO_C); inC = true;
        } else { values.push(text.charCodeAt(i) - 32); i++; }
      }
    }
    let sum = values[0];
    for (let k = 1; k < values.length; k++) sum += values[k] * k;
    values.push(sum % 103);
    values.push(STOP);
    return values;
  }
  function code128(text) {
    const values = code128Values(text);
    return { values, modules: values.map(v => widthsToModules(WIDTHS[v])).join('') };
  }

  // ---- EAN ----
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  const R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  const PARITY13 = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function eanChecksum(digits, weights) {
    let sum = 0;
    digits.split('').forEach((d, i) => { sum += (+d) * weights[i % weights.length]; });
    return (10 - (sum % 10)) % 10;
  }
  function ean13(input) {
    const d = String(input).replace(/\s/g, '');
    if (!/^\d{12,13}$/.test(d)) throw new Error('EAN-13 needs 12 digits (the check digit is added for you) or the full 13.');
    const check = eanChecksum(d.slice(0, 12), [1, 3]);
    if (d.length === 13 && +d[12] !== check) throw new Error('That check digit is wrong — for those 12 digits it should be ' + check + '.');
    const full = d.slice(0, 12) + check;
    const parity = PARITY13[+full[0]];
    let modules = '101';
    for (let i = 1; i <= 6; i++) modules += (parity[i - 1] === 'L' ? L : G)[+full[i]];
    modules += '01010';
    for (let i = 7; i <= 12; i++) modules += R[+full[i]];
    modules += '101';
    return { digits: full, check, modules };
  }
  function ean8(input) {
    const d = String(input).replace(/\s/g, '');
    if (!/^\d{7,8}$/.test(d)) throw new Error('EAN-8 needs 7 digits (the check digit is added for you) or the full 8.');
    const check = eanChecksum(d.slice(0, 7), [3, 1]);
    if (d.length === 8 && +d[7] !== check) throw new Error('That check digit is wrong — for those 7 digits it should be ' + check + '.');
    const full = d.slice(0, 7) + check;
    let modules = '101';
    for (let i = 0; i < 4; i++) modules += L[+full[i]];
    modules += '01010';
    for (let i = 4; i < 8; i++) modules += R[+full[i]];
    modules += '101';
    return { digits: full, check, modules };
  }

  function upcA(input){ const d=String(input).replace(/\s/g,''); if(!/^\d{11,12}$/.test(d)) throw new Error('UPC-A needs 11 digits (check digit added) or the full 12.'); const r=ean13('0'+d.slice(0,11)); const full=r.digits.slice(1); if(d.length===12 && d!==full) throw new Error('That UPC-A check digit is wrong — it should be '+full[11]+'.'); return { digits: full, check: +full[11], modules: r.modules }; }
  const C39={ '0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn','K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn','U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn','*':'nwnnwnwnn' };
  function code39(text){ const s=String(text||'').toUpperCase(); if(!s) throw new Error('Enter something to encode first.'); for(const ch of s){ if(!C39[ch]||ch==='*') throw new Error('Code 39 supports A-Z, 0-9, - . space $ / + % — not "'+ch+'".'); } const full='*'+s+'*'; let modules=''; full.split('').forEach(function(ch,i){ if(i) modules+='0'; const pat=C39[ch]; for(let k=0;k<9;k++){ const wide=pat[k]==='w'; modules+=(k%2===0?'1':'0').repeat(wide?3:1); } }); return { digits:s, modules: modules + '0' }; }
  // ---- ITF (Interleaved 2 of 5) ----
  // Each digit: 5 elements (bars for the first of a pair, spaces for the
  // second), exactly two wide. 1 = wide element.
  const ITF_PAT = ['00110', '10001', '01001', '11000', '00101', '10100', '01100', '00011', '10010', '01010'];
  function itf(input) {
    let d = String(input).replace(/[\s-]/g, '');
    if (!/^\d+$/.test(d)) throw new Error('ITF needs digits only.');
    if (d.length % 2 === 1) d = '0' + d; // pad to an even count
    let modules = '1010'; // start: narrow bar/space/bar/space
    for (let i = 0; i < d.length; i += 2) {
      const bars = ITF_PAT[+d[i]], spaces = ITF_PAT[+d[i + 1]];
      for (let k = 0; k < 5; k++) {
        modules += '1'.repeat(bars[k] === '1' ? 2 : 1);
        modules += '0'.repeat(spaces[k] === '1' ? 2 : 1);
      }
    }
    modules += '11010'; // stop: wide bar, narrow space, narrow bar, trailing space
    return { digits: d, modules };
  }

  // ---- Codabar (NW-7) ----
  // 7 elements per character, bar first; 1 = wide element.
  const CODABAR_PAT = { '0': '0000011', '1': '0000110', '2': '0001001', '3': '1100000', '4': '0010010', '5': '1000010', '6': '0100001', '7': '0100100', '8': '0110000', '9': '1001000', '-': '0001100', '$': '0011000', ':': '1000101', '/': '1010100', '.': '1010001', '+': '0010101', 'A': '0011010', 'B': '0101001', 'C': '0001011', 'D': '0001110' };
  function codabar(input) {
    let s = String(input || '').toUpperCase().replace(/\s/g, '');
    if (!s) throw new Error('Enter something to encode first.');
    if (!/^[A-D]/.test(s)) s = 'A' + s;
    if (!/[A-D]$/.test(s)) s = s + 'A';
    if (s.length < 2) throw new Error('Codabar needs at least one character between its start and stop letters.');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (!CODABAR_PAT[ch]) throw new Error('Codabar supports 0-9, - $ : / . + and A-D start/stop letters — not "' + ch + '".');
      if (/[A-D]/.test(ch) && i !== 0 && i !== s.length - 1) throw new Error('Codabar start/stop letters (A-D) can only go at the very start and end.');
    }
    let modules = '';
    s.split('').forEach(function (ch, idx) {
      if (idx) modules += '0'; // narrow inter-character gap
      const pat = CODABAR_PAT[ch];
      for (let k = 0; k < 7; k++) modules += (k % 2 === 0 ? '1' : '0').repeat(pat[k] === '1' ? 3 : 1);
    });
    return { digits: s, modules: modules + '0' };
  }

  // ---- UPC-E ----
  // Parity (L=odd, G=even) chosen by check digit; number system 1 swaps L/G.
  const UPCE_PARITY0 = ['EEEOOO', 'EEOEOO', 'EEOOEO', 'EEOOOE', 'EOEEOO', 'EOOEEO', 'EOOOEE', 'EOEOEO', 'EOEOOE', 'EOOEOE'];
  function upcEExpand(ns, d) { // d = 6 digits -> 11-digit UPC-A base
    const last = d[5];
    if (last <= '2') return ns + d[0] + d[1] + last + '00' + '00' + d[2] + d[3] + d[4];
    if (last === '3') return ns + d[0] + d[1] + d[2] + '000' + '00' + d[3] + d[4];
    if (last === '4') return ns + d[0] + d[1] + d[2] + d[3] + '0' + '0000' + d[4];
    return ns + d[0] + d[1] + d[2] + d[3] + d[4] + '0000' + last;
  }
  function upcE(input) {
    const d = String(input).replace(/[\s-]/g, '');
    if (!/^[01]\d{6,7}$/.test(d)) throw new Error('UPC-E needs a 0 or 1, then 6 digits (the check digit is added for you) or the full 8 digits.');
    const ns = d[0], six = d.slice(1, 7);
    const base = upcEExpand(ns, six); // 11 digits
    let sum = 0;
    base.split('').forEach((ch, i) => { sum += (+ch) * (i % 2 === 0 ? 3 : 1); });
    const check = (10 - (sum % 10)) % 10;
    if (d.length === 8 && +d[7] !== check) throw new Error('That UPC-E check digit is wrong — it should be ' + check + '.');
    const full = ns + six + check;
    let parity = UPCE_PARITY0[check];
    if (ns === '1') parity = parity.split('').map(p => p === 'E' ? 'O' : 'E').join('');
    let modules = '101';
    for (let i = 0; i < 6; i++) modules += (parity[i] === 'O' ? L : G)[+six[i]];
    modules += '010101';
    return { digits: full, check, modules };
  }

  // ---- ISBN (13 via EAN-13; 10 converted) ----
  function isbn(input) {
    const d = String(input).replace(/[\s-]/g, '').toUpperCase();
    if (/^\d{9}[\dX]$/.test(d)) {
      let sum = 0;
      for (let i = 0; i < 10; i++) sum += (10 - i) * (d[i] === 'X' ? 10 : +d[i]);
      if (sum % 11 !== 0) throw new Error('That ISBN-10 check digit is wrong.');
      const r = ean13('978' + d.slice(0, 9));
      return { digits: r.digits, check: r.check, modules: r.modules, isbn10: d };
    }
    if (/^\d{12,13}$/.test(d)) {
      if (!/^(978|979)/.test(d)) throw new Error('An ISBN-13 starts with 978 or 979.');
      const r = ean13(d);
      return { digits: r.digits, check: r.check, modules: r.modules };
    }
    throw new Error('ISBN needs a 10-digit ISBN (hyphens are fine) or 12/13 digits starting 978 or 979.');
  }

  // ---- Code 93 ----
  // 9 modules per character; two mod-47 checksums (C and K) before the stop.
  const C93 = { '0': '100010100', '1': '101001000', '2': '101000100', '3': '101000010', '4': '100101000', '5': '100100100', '6': '100100010', '7': '101010000', '8': '100010010', '9': '100001010', 'A': '110101000', 'B': '110100100', 'C': '110100010', 'D': '110010100', 'E': '110010010', 'F': '110001010', 'G': '101101000', 'H': '101100100', 'I': '101100010', 'J': '100110100', 'K': '100011010', 'L': '101011000', 'M': '101001100', 'N': '101000110', 'O': '100101100', 'P': '100010110', 'Q': '110110100', 'R': '110110010', 'S': '110101100', 'T': '110100110', 'U': '110010110', 'V': '110011010', 'W': '101101100', 'X': '101100110', 'Y': '100110110', 'Z': '100111010', '-': '100101110', '.': '111010100', ' ': '111010010', '$': '111001010', '/': '101101110', '+': '101110110', '%': '110101110', '*': '101011110' };
  const C93_ORDER = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
  // Patterns by value 0-46: 0-42 are the characters above, 43-46 are the
  // shift characters (only ever used as check characters).
  const C93_BY_VALUE = C93_ORDER.split('').map(ch => C93[ch]).concat(['100100110', '111011010', '111010110', '100110010']);
  function code93(text) {
    const s = String(text || '').toUpperCase();
    if (!s) throw new Error('Enter something to encode first.');
    for (const ch of s) if (!C93[ch] || ch === '*') throw new Error('Code 93 here supports A-Z, 0-9, - . space $ / + % — not "' + ch + '".');
    const values = s.split('').map(ch => C93_ORDER.indexOf(ch));
    const checkValue = (vals, maxWeight) => {
      let sum = 0;
      for (let i = 0; i < vals.length; i++) sum += vals[vals.length - 1 - i] * ((i % maxWeight) + 1);
      return sum % 47;
    };
    const cVal = checkValue(values, 20);
    const kVal = checkValue(values.concat([cVal]), 15);
    const modules = C93['*'] + values.map(v => C93_BY_VALUE[v]).join('') + C93_BY_VALUE[cVal] + C93_BY_VALUE[kVal] + C93['*'] + '1'; // + termination bar
    return { digits: s, modules };
  }

  // ---- QR Code ----
  /* Byte mode, error-correction level M, versions 1-10, automatic mask
     selection by the standard penalty rules. Pure logic, no DOM. */
  const QR_GF_EXP = [], QR_GF_LOG = [];
  (function () {
    let x = 1;
    for (let i = 0; i < 255; i++) { QR_GF_EXP.push(x); QR_GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
    for (let i = 255; i < 512; i++) QR_GF_EXP.push(QR_GF_EXP[i - 255]);
  })();
  function qrGfMul(a, b) { return a && b ? QR_GF_EXP[QR_GF_LOG[a] + QR_GF_LOG[b]] : 0; }
  function qrRsDivisor(deg) { // generator coefficients, highest degree first, leading 1 dropped at use
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= qrGfMul(poly[j], QR_GF_EXP[i]);
      }
      poly = next;
    }
    return poly;
  }
  function qrRsRemainder(data, divisor) { // divisor includes leading 1
    const deg = divisor.length - 1;
    const result = new Array(deg).fill(0);
    for (const b of data) {
      const factor = b ^ result.shift();
      result.push(0);
      for (let j = 0; j < deg; j++) result[j] ^= qrGfMul(divisor[j + 1], factor);
    }
    return result;
  }
  // version -> [ecPerBlock, [[blockCount, dataCodewordsPerBlock], ...]]
  const QR_M = [null,
    [10, [[1, 16]]], [16, [[1, 28]]], [26, [[1, 44]]], [18, [[2, 32]]], [24, [[2, 43]]],
    [16, [[4, 27]]], [18, [[4, 31]]], [22, [[2, 38], [2, 39]]], [22, [[3, 36], [2, 37]]], [26, [[4, 43], [1, 44]]]];
  const QR_ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const QR_REMAINDER = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0];
  const QR_FORMAT_M = ['101010000010010', '101000100100101', '101111001111100', '101101101001011', '100010111111001', '100000011001110', '100111110010111', '100101010100000'].map(s => parseInt(s, 2));
  const QR_VERSION_INFO = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };
  const QR_MASKS = [
    (r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0,
    (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];

  function qrDataCodewords(bytes, version) {
    const totalData = QR_M[version][1].reduce((a, g) => a + g[0] * g[1], 0);
    const bits = [];
    const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    push(0x4, 4); // byte mode
    push(bytes.length, version <= 9 ? 8 : 16);
    bytes.forEach(b => push(b, 8));
    const cap = totalData * 8;
    push(0, Math.min(4, cap - bits.length));
    while (bits.length % 8) bits.push(0);
    const out = [];
    for (let i = 0; i < bits.length; i += 8) out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    for (let pad = 0xec; out.length < totalData; pad ^= 0xec ^ 0x11) out.push(pad);
    return out;
  }
  function qrInterleave(data, version) {
    const [ecLen, groups] = QR_M[version];
    const divisor = qrRsDivisor(ecLen);
    const blocks = [], ecBlocks = [];
    let off = 0;
    for (const [count, len] of groups) for (let k = 0; k < count; k++) {
      const block = data.slice(off, off + len); off += len;
      blocks.push(block);
      ecBlocks.push(qrRsRemainder(block, divisor));
    }
    const out = [];
    const maxLen = Math.max.apply(null, blocks.map(b => b.length));
    for (let i = 0; i < maxLen; i++) blocks.forEach(b => { if (i < b.length) out.push(b[i]); });
    for (let i = 0; i < ecLen; i++) ecBlocks.forEach(b => out.push(b[i]));
    return out;
  }
  function qrDrawMatrix(codewords, version, mask) {
    const size = version * 4 + 17;
    const mod = [], fn = [];
    for (let i = 0; i < size; i++) { mod.push(new Array(size).fill(false)); fn.push(new Array(size).fill(false)); }
    const set = (x, y, v) => { mod[y][x] = !!v; fn[y][x] = true; };
    // timing
    for (let i = 0; i < size; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    // finders
    function finder(cx, cy) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy, dist = Math.max(Math.abs(dx), Math.abs(dy));
        if (0 <= x && x < size && 0 <= y && y < size) set(x, y, dist !== 2 && dist !== 4);
      }
    }
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    // alignment
    const centres = QR_ALIGN[version];
    centres.forEach((cy, i) => centres.forEach((cx, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === centres.length - 1) || (i === centres.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
        set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    // format info (reserve + draw for this mask)
    const fmt = QR_FORMAT_M[mask];
    const bit = i => (fmt >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, 1); // dark module
    // version info
    if (version >= 7) {
      const vbits = QR_VERSION_INFO[version];
      for (let i = 0; i < 18; i++) {
        const v = (vbits >>> i) & 1;
        set(size - 11 + (i % 3), Math.floor(i / 3), v);
        set(Math.floor(i / 3), size - 11 + (i % 3), v);
      }
    }
    // data in zigzag, right to left, skipping column 6
    const totalBits = codewords.length * 8 + QR_REMAINDER[version];
    let idx = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!fn[y][x]) {
          let v = false;
          if (idx < codewords.length * 8) v = ((codewords[Math.floor(idx / 8)] >>> (7 - (idx % 8))) & 1) === 1;
          idx++;
          if (QR_MASKS[mask](y, x)) v = !v;
          mod[y][x] = v;
        }
      }
    }
    return mod;
  }
  function qrPenalty(m) {
    const size = m.length;
    let pen = 0;
    const runPenalty = (line) => {
      let p = 0, run = 1;
      for (let i = 1; i <= line.length; i++) {
        if (i < line.length && line[i] === line[i - 1]) run++;
        else { if (run >= 5) p += run - 2; run = 1; }
      }
      return p;
    };
    for (let y = 0; y < size; y++) {
      pen += runPenalty(m[y]);
      pen += runPenalty(m.map(row => row[y]));
    }
    for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++)
      if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) pen += 3;
    const finderLike = (line) => {
      let p = 0;
      const s = line.map(b => b ? '1' : '0').join('');
      for (let i = 0; i + 11 <= s.length; i++) {
        const w = s.substr(i, 11);
        if (w === '10111010000' || w === '00001011101') p += 40;
      }
      return p;
    };
    for (let y = 0; y < size; y++) { pen += finderLike(m[y]); pen += finderLike(m.map(row => row[y])); }
    let black = 0;
    m.forEach(row => row.forEach(v => { if (v) black++; }));
    const total = size * size;
    const k = Math.ceil(Math.abs(black * 20 - total * 10) / total) - 1;
    pen += Math.max(0, k) * 10;
    return pen;
  }
  function qrEncode(text, forcedMask) {
    const bytes = [];
    const str = String(text == null ? '' : text);
    // UTF-8 encode
    for (let i = 0; i < str.length; i++) {
      let cp = str.charCodeAt(i);
      if (cp < 0x80) bytes.push(cp);
      else if (cp < 0x800) { bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f)); }
      else if (cp >= 0xd800 && cp <= 0xdbff && i + 1 < str.length) {
        cp = 0x10000 + ((cp - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00);
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    }
    if (!bytes.length) throw new Error('Enter something to encode first.');
    let version = 0;
    for (let v = 1; v <= 10; v++) {
      const totalData = QR_M[v][1].reduce((a, g) => a + g[0] * g[1], 0);
      const lenBits = v <= 9 ? 8 : 16;
      if (bytes.length <= Math.floor((totalData * 8 - 4 - lenBits) / 8)) { version = v; break; }
    }
    if (!version) throw new Error('That is too much text for one QR code here (about 200 characters max). Shorten it and try again.');
    const codewords = qrInterleave(qrDataCodewords(bytes, version), version);
    let best = null, bestPen = Infinity, bestMask = 0;
    for (let mask = 0; mask < 8; mask++) {
      if (forcedMask != null && mask !== forcedMask) continue;
      const m = qrDrawMatrix(codewords, version, mask);
      const p = qrPenalty(m);
      if (p < bestPen) { bestPen = p; best = m; bestMask = mask; }
    }
    return { version, mask: bestMask, size: best.length, matrix: best.map(row => row.map(v => v ? '1' : '0').join('')) };
  }

  return { code128, code128Values, ean13, ean8, upcA, code39, itf, codabar, upcE, isbn, code93, qr: qrEncode, _internals: { WIDTHS, widthsToModules, L, G, R, C39, ITF_PAT, CODABAR_PAT, UPCE_PARITY0, C93, qrRsDivisor, qrRsRemainder } };
});
