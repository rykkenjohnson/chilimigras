// Build-time access to the archive data in ../data (written by pipeline/import_perseus.py).
// Only used by server components and generateStaticParams; never shipped to the browser.

import fs from "node:fs";
import path from "node:path";
import { alignPassages, type Row } from "./align";
import { capitalize } from "./labels";
import type { Catalog, CatalogEntry, Passage, Work } from "./types";

const DATA_DIR = path.join(process.cwd(), "..", "data");

let catalogCache: Catalog | null = null;
const workCache = new Map<string, Work>();

export function getCatalog(): Catalog {
  if (!catalogCache) {
    const file = path.join(DATA_DIR, "catalog.json");
    if (!fs.existsSync(file)) {
      throw new Error(
        `No archive data at ${file}. Run: python3 pipeline/import_perseus.py (from the repo root)`,
      );
    }
    catalogCache = JSON.parse(fs.readFileSync(file, "utf8")) as Catalog;
  }
  return catalogCache;
}

export function getEntry(author: string, slug: string): CatalogEntry | undefined {
  return getCatalog().works.find((w) => w.id === `${author}/${slug}`);
}

export function getWork(author: string, slug: string): Work {
  const id = `${author}/${slug}`;
  let work = workCache.get(id);
  if (!work) {
    const file = path.join(DATA_DIR, "texts", author, `${slug}.json`);
    work = JSON.parse(fs.readFileSync(file, "utf8")) as Work;
    workCache.set(id, work);
  }
  return work;
}

// ------------------------------------------------------------------ reading pages

/** The id used for the reading page of a work that isn't split into divisions. */
export const WHOLE_TEXT = "text";

export type ReadingPage = {
  id: string; // URL segment: a top-level division ("1") or WHOLE_TEXT
  label: string; // "Book 1", "Speech 2", or "Full text"
  passages: number; // passages in the original
};

// Works split into a page per top-level division (book, speech…) when both versions are
// divided that way and there aren't too many divisions. Otherwise: one page.
const MAX_DIVISIONS = 40;

export function readingPages(work: Work): ReadingPage[] {
  const { original, translation } = work.versions;
  const top = (p: Passage) => p.ref.split(".")[0];
  const divisions: string[] = [];
  const counts = new Map<string, number>();
  for (const p of original.passages) {
    const d = top(p);
    if (!counts.has(d)) divisions.push(d);
    counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  for (const p of translation.passages) {
    const d = top(p);
    if (!counts.has(d)) {
      divisions.push(d);
      counts.set(d, 0);
    }
  }
  const paged =
    original.citation.length > 1 && translation.citation.length > 1 && divisions.length <= MAX_DIVISIONS;
  if (!paged) {
    return [{ id: WHOLE_TEXT, label: "Full text", passages: original.passages.length }];
  }
  const unit = capitalize(translation.citation[0] || original.citation[0] || "part");
  return divisions.map((d) => ({ id: d, label: `${unit} ${d}`, passages: counts.get(d) ?? 0 }));
}

export function pageRows(work: Work, pageId: string): Row[] {
  const { original, translation } = work.versions;
  const inPage = (p: Passage) => pageId === WHOLE_TEXT || p.ref.split(".")[0] === pageId;
  return alignPassages(
    original.passages.filter(inPage),
    translation.passages.filter(inPage),
    original.citation,
    translation.citation,
  );
}

/** First words of a passage list, for previews. */
export function excerpt(passages: Passage[], words = 30): string {
  const text = passages
    .flatMap((p) => p.parts.map((x) => x.text))
    .join(" ")
    .split(/\s+/);
  return text.slice(0, words).join(" ") + (text.length > words ? " …" : "");
}
