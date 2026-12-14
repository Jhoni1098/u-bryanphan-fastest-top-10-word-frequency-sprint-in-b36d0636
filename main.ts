// Fastest top-10 word frequency.
//
// One pass over the input Buffer with a custom open-addressing hash table
// (interleaved Int32Array slots: start+1, length, count, hash), so no
// per-word string is ever allocated. Words are runs of bytes a-z; every
// other byte (space, tab, LF, CR, VT, FF, ...) is a separator.
//
// The hash is a base-27 polynomial over letter values 1..26. For words of
// up to 6 letters that value is exact and unique (27^6 < 2^32), so equal
// hash + equal length proves the words equal. Longer words are always
// verified byte for byte on a hash match, so hash collisions (crafted or
// otherwise) can never merge two different words. For very long words the
// hash covers the first 48 letters, the last 16 and the length; the byte
// comparison still decides equality.
//
// The best ten are kept by insertion over the distinct slots: count
// descending, then word ascending in byte order, so ties at 10th place
// keep the lexicographically first words.
const fs = require('node:fs');

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

let size = 1024;
while (size * 12 < n) size <<= 1;
let mask = size - 1;
let tab = new Int32Array(size * 4); // start+1 (0 = empty), len, count, hash
let distinct = new Int32Array(4096);
let nd = 0;
let wsTypes = null; // whitespace bytes present, found lazily on first long word

let i = 0;
while (i < n) {
  let c = buf[i];
  if (c < 97 || c > 122) { i++; continue; }
  const st = i;
  let h = 0;
  const cap = st + 48;
  do {
    h = Math.imul(h, 27) + (c - 96);
    i++;
  } while (i < cap && i < n && (c = buf[i]) >= 97 && c <= 122);
  if (i === cap && i < n && c >= 97 && c <= 122) {
    // Long word: find its end with native indexOf over bounded windows
    // (separators are whitespace bytes: space, LF, tab, CR, VT, FF),
    // searching only for types the file actually contains and narrowing
    // each window to the best hit so far. Then fold in tail + length.
    if (wsTypes === null) {
      wsTypes = [];
      for (const t of [32, 10, 9, 13, 11, 12]) {
        if (buf.indexOf(t) !== -1) wsTypes.push(t);
      }
    }
    let end = -1;
    let from = i;
    while (end === -1) {
      const winEnd = from + 4096 < n ? from + 4096 : n;
      let best = -1;
      for (let t = 0; t < wsTypes.length; t++) {
        const lim = best === -1 ? winEnd : from + best;
        const p = buf.subarray(from, lim).indexOf(wsTypes[t]);
        if (p !== -1) best = p;
      }
      if (best !== -1) end = from + best;
      else if (winEnd === n) end = n;
      else from = winEnd;
    }
    i = end;
    for (let k = i - 16; k < i; k++) h = Math.imul(h, 27) + (buf[k] - 96);
    h = Math.imul(h ^ (i - st), 2654435761);
  }
  const len = i - st;
  let idx = (Math.imul(h ^ (h >>> 16), 2654435761) >>> 0) & mask;
  for (;;) {
    const b = idx << 2;
    const s0 = tab[b];
    if (s0 === 0) {
      tab[b] = st + 1; tab[b + 1] = len; tab[b + 2] = 1; tab[b + 3] = h;
      if (nd === distinct.length) {
        const grown = new Int32Array(nd * 2);
        grown.set(distinct);
        distinct = grown;
      }
      distinct[nd++] = idx;
      if (nd * 2 > size) {
        const old = tab;
        size <<= 1; mask = size - 1;
        tab = new Int32Array(size * 4);
        for (let k = 0; k < nd; k++) {
          const ob = distinct[k] << 2;
          const oh = old[ob + 3];
          let j = (Math.imul(oh ^ (oh >>> 16), 2654435761) >>> 0) & mask;
          while (tab[j << 2] !== 0) j = (j + 1) & mask;
          const nb = j << 2;
          tab[nb] = old[ob]; tab[nb + 1] = old[ob + 1];
          tab[nb + 2] = old[ob + 2]; tab[nb + 3] = oh;
          distinct[k] = j;
        }
      }
      break;
    }
    if (tab[b + 3] === h && tab[b + 1] === len) {
      if (len <= 6) { tab[b + 2]++; break; }
      const a = s0 - 1;
      let eq;
      if (len > 32) {
        eq = buf.compare(buf, st, st + len, a, a + len) === 0;
      } else {
        eq = true;
        for (let k = 0; k < len; k++) {
          if (buf[a + k] !== buf[st + k]) { eq = false; break; }
        }
      }
      if (eq) { tab[b + 2]++; break; }
    }
    idx = (idx + 1) & mask;
  }
}

// Byte-order comparison of two words in the buffer: <0, 0 or >0.
function cmpWord(a, al, b, bl) {
  const m = al < bl ? al : bl;
  for (let k = 0; k < m; k++) {
    const d = buf[a + k] - buf[b + k];
    if (d !== 0) return d;
  }
  return al - bl;
}

const top = [];
for (let k = 0; k < nd; k++) {
  const idx = distinct[k];
  const b = idx << 2;
  const c = tab[b + 2];
  if (top.length === 10) {
    const lb = top[9] << 2;
    const lc = tab[lb + 2];
    if (c < lc) continue;
    if (c === lc && cmpWord(tab[b] - 1, tab[b + 1], tab[lb] - 1, tab[lb + 1]) >= 0) continue;
  }
  let p = top.length < 10 ? top.length : 9;
  while (p > 0) {
    const qb = top[p - 1] << 2;
    const qc = tab[qb + 2];
    if (qc > c) break;
    if (qc === c && cmpWord(tab[qb] - 1, tab[qb + 1], tab[b] - 1, tab[b + 1]) < 0) break;
    top[p] = top[p - 1];
    p--;
  }
  top[p] = idx;
  if (top.length > 10) top.length = 10;
}

let out = '';
for (let k = 0; k < top.length; k++) {
  const b = top[k] << 2;
  out += buf.toString('latin1', tab[b] - 1, tab[b] - 1 + tab[b + 1]) + ' ' + tab[b + 2] + '\n';
}
const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
fs.writeFileSync(outDir + '/' + outName, out);
