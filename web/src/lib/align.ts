// Line up an original text with its translation.
//
// Originals and translations are often cited at different granularity:
//   - same scheme, one-to-one           (Plato by Stephanus section, Livy by book.chapter.section)
//   - translation in larger chunks      (Iliad: Greek by line, English by "card" named for its
//                                        first line; Sophocles: English "lines" every few Greek lines)
//   - different depth                   (Tacitus: Latin chapter.section, English chapter)
//   - translation numbers its own lines (Eclogues verse translation: more lines than the Latin)
//
// The result is a list of rows. Each row holds the original passages and the translation
// passages that cover the same stretch of text, so the reader can show them side by side.

import type { Passage } from "./types";

export type Row = {
  key: string; // stable anchor id for the row
  original: Passage[];
  translation: Passage[];
};

type Leaf = [number, string];
type TRow = Row & { order: number; start: Leaf | null };

const prefix = (ref: string, depth: number) => ref.split(".").slice(0, depth).join(".");
const leafOf = (ref: string) => ref.split(".").pop() ?? "";

/** "17a" → [17, "a"]; "pr" → null (not numeric). */
function parseLeaf(s: string): Leaf | null {
  const m = /^(\d+)(.*)$/.exec(s);
  return m ? [Number(m[1]), m[2]] : null;
}

function cmpLeaf(a: Leaf, b: Leaf): number {
  return a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0);
}

export function alignPassages(
  original: Passage[],
  translation: Passage[],
  oCitation: string[],
  tCitation: string[],
): Row[] {
  const oDepth = oCitation.length;
  const tDepth = tCitation.length;

  // keyDepth: how many citation levels identify a row.
  // ranged:   original lines may fall inside a translation chunk that starts earlier.
  let keyDepth: number;
  let ranged = false;
  if (oDepth !== tDepth) {
    keyDepth = Math.min(oDepth, tDepth);
  } else if (translation.length > original.length * 1.15 && oDepth > 1) {
    // Translation is finer than the original under the same scheme: its line numbers are
    // its own, so only the parent division (poem, book) lines up.
    keyDepth = oDepth - 1;
  } else {
    keyDepth = oDepth;
    ranged = true;
  }

  // One row per translation key, in translation order.
  const rows: TRow[] = [];
  const byKey = new Map<string, TRow>();
  const byParent = new Map<string, TRow[]>();
  for (const p of translation) {
    const key = prefix(p.ref, keyDepth);
    let row = byKey.get(key);
    if (!row) {
      row = { key, original: [], translation: [], order: rows.length, start: parseLeaf(leafOf(key)) };
      rows.push(row);
      byKey.set(key, row);
      const parent = prefix(key, keyDepth - 1);
      byParent.set(parent, [...(byParent.get(parent) ?? []), row]);
    }
    row.translation.push(p);
  }

  const out: Row[] = [];
  const emitted = new Set<Row>();
  const lastInParent = new Map<string, TRow>();
  let nextT = 0; // first translation row (by order) not yet emitted

  const emit = (row: Row) => {
    if (!emitted.has(row)) {
      emitted.add(row);
      out.push(row);
    }
  };
  // Emit translation rows up to `order`, so translation-only rows keep their place.
  const emitUpTo = (order: number) => {
    while (nextT <= order && nextT < rows.length) emit(rows[nextT++]);
  };

  for (const p of original) {
    const key = prefix(p.ref, keyDepth);
    const parent = prefix(p.ref, keyDepth - 1);
    let row = byKey.get(key);

    if (!row && ranged) {
      const candidates = byParent.get(parent) ?? [];
      const v = parseLeaf(leafOf(p.ref));
      if (candidates.length && v) {
        // The last translation chunk that starts at or before this line.
        row = candidates[0];
        for (const c of candidates) if (c.start && cmpLeaf(c.start, v) <= 0) row = c;
      } else if (candidates.length) {
        row = lastInParent.get(parent) ?? candidates[0];
      }
    }
    if (!row) {
      // Stretch of original with no translation: its own row, kept in sequence.
      row = { key, original: [], translation: [], order: nextT - 1, start: null };
      byKey.set(key, row);
    }
    lastInParent.set(parent, row);
    emitUpTo(row.order);
    emit(row);
    row.original.push(p);
  }
  emitUpTo(rows.length - 1);

  return out.map(({ key, original, translation }) => ({ key, original, translation }));
}
