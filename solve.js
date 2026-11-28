// makefun-diff compatible line diff, written from the competition RULES.txt.
// run({old, new}) returns exactly the patch string makefun-diff 1.0.0 returns.
//
// Lines are cut after every '\n' ('\r' is part of a line); a last line with
// no '\n' is a line too. The edit script keeps the common prefix, then the
// common suffix; between them a greedy Myers search runs from the first
// lines: on each diagonal the path reaching furthest into the old text is
// kept, and when a deletion and an insertion reach the same point the
// deletion's path is taken. Every run of equal lines is followed as far as
// it goes, and the first path to reach both ends is the script.
//
// The patch: `makefun-diff/1 old=N new=M hunks=H deleted=D inserted=I`,
// then per hunk `@ os ol ns nl` and one line per covered line, `=` kept,
// `-` deleted, `+` inserted. Each run of changes lists its deletions
// before its insertions and shows up to 3 kept lines before and after it;
// two runs at most 6 kept lines apart share a hunk. A line ending its text
// with no newline is written with one and followed by a line `%`.
// Identical texts are the first line alone.

// Split a text into lines, each keeping its trailing '\n' when it has one.
function splitLines(text) {
  if (text.length === 0) return [];
  const lines = [];
  let start = 0;
  for (;;) {
    const i = text.indexOf('\n', start);
    if (i === -1) break;
    lines.push(text.slice(start, i + 1));
    start = i + 1;
  }
  if (start < text.length) lines.push(text.slice(start));
  return lines;
}

// Greedy Myers on interned line ids. Returns the middle edit ops as an
// array of [type, oldIdx, newIdx] in forward order (type 0 '=', 1 '-', 2 '+').
// A and B are Int32Arrays of line ids.
function myersOps(A, B) {
  const n = A.length;
  const m = B.length;
  const ops = [];
  if (n === 0 && m === 0) return ops;
  const max = n + m;
  const kEnd = n - m; // diagonal of the end point (n, m)
  // Vs[d] is the Int32Array of furthest-x per diagonal k in [-d, d],
  // stored at index k + d, after the snake for that (d, k).
  const Vs = new Array(max + 1);
  let V = new Int32Array(1);
  let x = 0;
  let y = 0;
  while (x < n && y < m && A[x] === B[y]) { x++; y++; }
  V[0] = x;
  Vs[0] = V;
  let D = 0;
  let kFinal = 0;
  let done = x === n && y === m;
  if (!done) {
    for (D = 1; D <= max; D++) {
      V = new Int32Array(2 * D + 1);
      Vs[D] = V;
      const Vp = Vs[D - 1];
      const off = D - 1; // Vp index for diagonal k is k + off
      // Edge diagonal k = -D: insertion only (Vp index 0).
      let xx = Vp[0];
      let k = -D;
      let lim = m + k < n ? m + k : n;
      let yy = xx - k;
      while (xx < lim && A[xx] === B[yy]) { xx++; yy++; }
      V[0] = xx;
      // Interior diagonals: idx = k + off runs 1, 3, ..., 2D-3.
      // Deletion source Vp[idx-1], insertion source Vp[idx+1], V index idx+1.
      // The deletion source of one step is the insertion source of the
      // previous step, so carry it instead of loading it twice.
      let carry = Vp[0];
      for (let idx = 1; idx <= 2 * D - 3; idx += 2) {
        const ins = Vp[idx + 1];
        const del = carry + 1;
        xx = del >= ins ? del : ins; // deletion wins ties
        carry = ins;
        k = idx - off;
        lim = m + k < n ? m + k : n;
        yy = xx - k;
        while (xx < lim && A[xx] === B[yy]) { xx++; yy++; }
        V[idx + 1] = xx;
      }
      // Edge diagonal k = D: deletion only (Vp index 2D-2).
      xx = Vp[2 * D - 2] + 1;
      k = D;
      lim = m + k < n ? m + k : n;
      yy = xx - k;
      while (xx < lim && A[xx] === B[yy]) { xx++; yy++; }
      V[2 * D] = xx;
      // The end point (n, m) sits on diagonal kEnd; only that diagonal can
      // reach it, so one check per level is enough.
      if (kEnd >= -D && kEnd <= D && ((D - kEnd) & 1) === 0 && V[kEnd + D] >= n) {
        kFinal = kEnd;
        done = true;
        break;
      }
    }
  }
  if (!done) throw new Error('myers: no path found');
  // Backtrack from (n, m) at (D, kFinal). Ops are collected reversed.
  let xx = n;
  let yy = m;
  let k = kFinal;
  for (let d = D; d > 0; d--) {
    const Vp = Vs[d - 1];
    const off = d - 1;
    let delMove;
    let kp;
    if (k === -d) { delMove = false; kp = k + 1; }
    else if (k === d) { delMove = true; kp = k - 1; }
    else {
      delMove = Vp[k - 1 + off] + 1 >= Vp[k + 1 + off];
      kp = delMove ? k - 1 : k + 1;
    }
    const x0 = delMove ? Vp[kp + off] + 1 : Vp[kp + off];
    const y0 = x0 - k;
    // Equal run from (x0, y0) to (xx, yy), emitted reversed.
    for (let i = xx - 1; i >= x0; i--) ops.push([0, i, i - k]);
    if (delMove) ops.push([1, x0 - 1, -1]);
    else ops.push([2, -1, y0 - 1]);
    xx = Vp[kp + off];
    yy = xx - kp;
    k = kp;
  }
  // Leading snake from (0, 0) to (xx, yy).
  for (let i = xx - 1; i >= 0; i--) ops.push([0, i, i]);
  ops.reverse();
  return ops;
}

export function run(input) {
  const oldLines = splitLines(input.old);
  const newLines = splitLines(input.new);
  const n = oldLines.length;
  const m = newLines.length;
  // Common prefix.
  let p = 0;
  const pLim = n < m ? n : m;
  while (p < pLim && oldLines[p] === newLines[p]) p++;
  // Common suffix of what is left.
  let so = n;
  let sn = m;
  while (so > p && sn > p && oldLines[so - 1] === newLines[sn - 1]) { so--; sn--; }
  // Intern the middle lines to integer ids for fast comparison.
  const A = oldLines.slice(p, so);
  const B = newLines.slice(p, sn);
  const ids = new Map();
  const intern = (arr) => {
    const out = new Int32Array(arr.length);
    for (let i = 0; i < arr.length; i++) {
      const s = arr[i];
      let id = ids.get(s);
      if (id === undefined) { id = ids.size; ids.set(s, id); }
      out[i] = id;
    }
    return out;
  };
  const Ai = intern(A);
  const Bi = intern(B);
  const mid = myersOps(Ai, Bi);
  // Full op list as [type, line]: type 0 '=', 1 '-', 2 '+'.
  const ops = [];
  for (let i = 0; i < p; i++) ops.push([0, oldLines[i]]);
  for (const [t, oi, ni] of mid) {
    if (t === 0) ops.push([0, oldLines[p + oi]]);
    else if (t === 1) ops.push([1, oldLines[p + oi]]);
    else ops.push([2, newLines[p + ni]]);
  }
  for (let i = so; i < n; i++) ops.push([0, oldLines[i]]);
  // Within each run of changes, list deletions before insertions.
  for (let i = 0; i < ops.length;) {
    if (ops[i][0] === 0) { i++; continue; }
    let j = i;
    while (j < ops.length && ops[j][0] !== 0) j++;
    // Stable partition [i, j): '-' first, then '+'.
    const dels = [];
    const inss = [];
    for (let t = i; t < j; t++) {
      if (ops[t][0] === 1) dels.push(ops[t]); else inss.push(ops[t]);
    }
    for (let t = 0; t < dels.length; t++) ops[i + t] = dels[t];
    for (let t = 0; t < inss.length; t++) ops[i + dels.length + t] = inss[t];
    i = j;
  }
  // Prefix counts of old/new lines, for hunk headers.
  const L = ops.length;
  const prefOld = new Int32Array(L + 1);
  const prefNew = new Int32Array(L + 1);
  for (let i = 0; i < L; i++) {
    prefOld[i + 1] = prefOld[i] + (ops[i][0] !== 2 ? 1 : 0);
    prefNew[i + 1] = prefNew[i] + (ops[i][0] !== 1 ? 1 : 0);
  }
  // Group into hunks: context 3, merge runs at most 6 kept lines apart.
  const CONTEXT = 3;
  const hunks = [];
  let i = 0;
  let prevEnd = 0;
  while (i < L) {
    while (i < L && ops[i][0] === 0) i++;
    if (i >= L) break;
    const start = Math.max(prevEnd, i - CONTEXT);
    let end = i;
    for (;;) {
      while (end < L && ops[end][0] !== 0) end++;
      let gap = 0;
      while (end + gap < L && ops[end + gap][0] === 0) gap++;
      if (end + gap >= L) { end += Math.min(CONTEXT, gap); break; }
      if (gap > 2 * CONTEXT) { end += CONTEXT; break; }
      end += gap; // merge: gap lines join the hunk, next run follows
    }
    hunks.push([start, end]);
    prevEnd = end;
    i = end;
  }
  // Counts.
  let deleted = 0;
  let inserted = 0;
  for (const [t] of ops) { if (t === 1) deleted++; else if (t === 2) inserted++; }
  // Emit.
  let out = `makefun-diff/1 old=${n} new=${m} hunks=${hunks.length} deleted=${deleted} inserted=${inserted}\n`;
  for (const [hs, he] of hunks) {
    const os = 1 + prefOld[hs];
    const ol = prefOld[he] - prefOld[hs];
    const ns = 1 + prefNew[hs];
    const nl = prefNew[he] - prefNew[hs];
    out += `@ ${os} ${ol} ${ns} ${nl}\n`;
    for (let t = hs; t < he; t++) {
      const [ty, line] = ops[t];
      const mark = ty === 0 ? '=' : ty === 1 ? '-' : '+';
      out += mark + line;
      if (!line.endsWith('\n')) out += '\n%\n';
    }
  }
  return out;
}
