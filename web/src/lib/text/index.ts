// Layer 0: words and sentences for a reading page, with each original sentence paired to
// its translation. Pure functions with no data files, cheap enough to run in the browser.

import type { Row } from "../align";
import { matchSentences, type Group, type Span } from "./match";
import { countSpeakerNames, splitColumn, type Column } from "./sentences";
import type { Lang } from "./tokenize";

export { TOKENIZER_VERSION, toLang, normalize, type Lang } from "./tokenize";
export type { Token, Sentence } from "./sentences";
export type { Group } from "./match";

export type Side = "original" | "translation";

export type PageColumn = Column & {
  passageRow: number[]; // row index of each passage in the column
  sentenceGroup: number[]; // group index of each sentence
  sentenceRows: [number, number][]; // first and last row each sentence touches
};

export type PageText = Record<Side, PageColumn> & { groups: Group[] };

/** Positions of a column's sentences, measured in rows (see match.ts). */
function spans(col: Column, passages: Row["original"], passageRow: number[], rowCount: number): Span[] {
  // Each row's text laid end to end: where each part starts, and the row's total length.
  const rowLength = new Float64Array(rowCount);
  const partStart = passages.map((p, pi) =>
    p.parts.map((part) => {
      const r = passageRow[pi];
      const at = rowLength[r];
      rowLength[r] += part.text.length + 1;
      return at;
    }),
  );
  const pos = (ti: number, edge: "start" | "end") => {
    const t = col.tokens[ti];
    const r = passageRow[t.passage];
    return r + (partStart[t.passage][t.part] + t[edge]) / (rowLength[r] || 1);
  };
  return col.sentences.map((s) => ({ start: pos(s.first, "start"), end: pos(s.last, "end"), turn: s.turn }));
}

export function analyzePage(rows: Row[], langs: Record<Side, Lang>): PageText {
  const out = {} as PageText;
  const spansBySide = {} as Record<Side, Span[]>;
  for (const side of ["original", "translation"] as const) {
    const passages = rows.flatMap((r) => r[side]);
    const passageRow = rows.flatMap((r, ri) => r[side].map(() => ri));
    // Look for speaker names in the English only if the original has them (Plato's dialogues).
    const dialogue = side === "translation" && countSpeakerNames(out.original) >= 3;
    const col = splitColumn(passages, langs[side], { dialogue });
    spansBySide[side] = spans(col, passages, passageRow, rows.length);
    out[side] = {
      ...col,
      passageRow,
      sentenceGroup: new Array(col.sentences.length).fill(-1),
      sentenceRows: col.sentences.map((s) => [
        passageRow[col.tokens[s.first].passage],
        passageRow[col.tokens[s.last].passage],
      ]),
    };
  }
  out.groups = matchSentences(spansBySide.original, spansBySide.translation);
  out.groups.forEach((g, gi) => {
    for (const s of g.original) out.original.sentenceGroup[s] = gi;
    for (const s of g.translation) out.translation.sentenceGroup[s] = gi;
  });
  return out;
}
