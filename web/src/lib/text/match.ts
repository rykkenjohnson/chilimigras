// Pair the sentences of an original with the sentences of its translation.
//
// The reader already lines passages up in rows. Inside a row, a translation follows its
// original from start to end, so a sentence that sits 40% of the way into a row in Greek
// should sit about 40% of the way in in English. Each sentence gets a position on a common
// scale (row number + fraction of the way through that row's text), and a dynamic program
// (after Gale and Church's length-based method) finds the pairing whose positions agree best.
// One sentence may match two or three on the other side, or none.

// Positions in rows (3.25 = a quarter of the way into row 3), and whether the sentence opens a
// speaker's turn.
export type Span = { start: number; end: number; turn?: boolean };

export type Group = {
  original: number[]; // sentence indices
  translation: number[];
  confident: boolean;
};

// [original sentences, translation sentences, how often a pairing has that shape].
const MOVES: [number, number, number][] = [
  [1, 1, 0.8],
  [1, 2, 0.07],
  [2, 1, 0.07],
  [1, 3, 0.015],
  [3, 1, 0.015],
  [2, 2, 0.01],
  [2, 3, 0.004],
  [3, 2, 0.004],
  [1, 0, 0.005],
  [0, 1, 0.005],
];
const MOVE_COST = MOVES.map(([, , p]) => -Math.log(p));
const SIGMA = 0.15; // how far apart (relative to sentence length) matched positions may drift
const WINDOW = 1.5; // only compare sentences within this many rows of each other
const CONFIDENT = 0.35; // pairings that drift more than this are shown by row instead
// When both sides mark speakers, a pairing should hold the same number of turns on each side:
// "ΣΩ. … ΚΑΛ. …" against "Soc. …" alone has lost a turn.
const TURN_COST = 4;

/** How badly two stretches disagree, relative to their length: 0 is a perfect fit. */
function drift(o: Span, t: Span): number {
  return (Math.abs(o.start - t.start) + Math.abs(o.end - t.end)) / (o.end - o.start + t.end - t.start + 0.004);
}

export function matchSentences(o: Span[], t: Span[]): Group[] {
  const nO = o.length;
  const nT = t.length;
  const useTurns = o.filter((s) => s.turn).length >= 3 && t.filter((s) => s.turn).length >= 3;
  const turnsBefore = (spans: Span[]) => {
    const out = new Int32Array(spans.length + 1);
    spans.forEach((s, i) => (out[i + 1] = out[i] + (s.turn ? 1 : 0)));
    return out;
  };
  const turnsO = turnsBefore(o);
  const turnsT = turnsBefore(t);
  const endO = nO ? o[nO - 1].end : 0;
  const endT = nT ? t[nT - 1].end : 0;
  // Position of the boundary after the first i sentences.
  const bo = (i: number) => (i < nO ? o[i].start : endO);
  const bt = (j: number) => (j < nT ? t[j].start : endT);

  // Band of translation boundaries j worth considering for each original boundary i.
  const firstAtLeast = (x: number) => {
    let a = 0;
    let b = nT;
    while (a < b) {
      const m = (a + b) >> 1;
      if (bt(m) < x) a = m + 1;
      else b = m;
    }
    return a;
  };
  const lo = new Int32Array(nO + 1);
  const hi = new Int32Array(nO + 1);
  for (let i = 0; i <= nO; i++) {
    lo[i] = firstAtLeast(bo(i) - WINDOW);
    hi[i] = Math.max(lo[i], Math.min(nT, firstAtLeast(bo(i) + WINDOW)));
  }
  lo[0] = 0;
  hi[nO] = nT;
  // Keep the band connected: each row must overlap the one before it.
  for (let i = 1; i <= nO; i++) {
    hi[i] = Math.max(hi[i], hi[i - 1]);
    lo[i] = Math.min(lo[i], hi[i - 1]);
  }
  for (let i = nO - 1; i >= 0; i--) lo[i] = Math.min(lo[i], lo[i + 1]);

  const cost: Float64Array[] = [];
  const back: Int8Array[] = [];
  const at = (i: number, j: number) => (j < lo[i] || j > hi[i] ? Infinity : cost[i][j - lo[i]]);

  for (let i = 0; i <= nO; i++) {
    const width = hi[i] - lo[i] + 1;
    cost.push(new Float64Array(width).fill(Infinity));
    back.push(new Int8Array(width).fill(-1));
    for (let j = lo[i]; j <= hi[i]; j++) {
      if (i === 0 && j === 0) {
        cost[0][0] = 0;
        continue;
      }
      let best = Infinity;
      let move = -1;
      for (let m = 0; m < MOVES.length; m++) {
        const [a, b] = MOVES[m];
        if (a > i || b > j) continue;
        const prev = at(i - a, j - b);
        if (prev === Infinity) continue;
        let c = prev + MOVE_COST[m];
        if (a && b) {
          const d = drift(
            { start: o[i - a].start, end: o[i - 1].end },
            { start: t[j - b].start, end: t[j - 1].end },
          );
          c += (d * d) / (2 * SIGMA * SIGMA);
        }
        if (useTurns) {
          const lostTurns = Math.abs(turnsO[i] - turnsO[i - a] - (turnsT[j] - turnsT[j - b]));
          c += TURN_COST * lostTurns;
        }
        if (c < best) {
          best = c;
          move = m;
        }
      }
      cost[i][j - lo[i]] = best;
      back[i][j - lo[i]] = move;
    }
  }

  const groups: Group[] = [];
  let i = nO;
  let j = nT;
  while (i > 0 || j > 0) {
    const m = back[i][j - lo[i]];
    const [a, b] = MOVES[m];
    const og = Array.from({ length: a }, (_, k) => i - a + k);
    const tg = Array.from({ length: b }, (_, k) => j - b + k);
    let confident = false;
    if (a && b) {
      confident =
        drift({ start: o[i - a].start, end: o[i - 1].end }, { start: t[j - b].start, end: t[j - 1].end }) <
        CONFIDENT;
    }
    groups.push({ original: og, translation: tg, confident });
    i -= a;
    j -= b;
  }
  return groups.reverse();
}
