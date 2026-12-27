// Run Layer 0 over every reading page and report how well sentences pair up.
//
//   npm run sentences:report                          one line per work
//   npm run sentences:report -- plato/apology/text 20 show the first 20 pairings on a page

import { getCatalog, getWork, pageRows, readingPages } from "../src/lib/data";
import { analyzePage, toLang, type PageColumn, type PageText } from "../src/lib/text";
import type { Row } from "../src/lib/align";

function analyze(author: string, slug: string, page: string): { rows: Row[]; text: PageText; ms: number } {
  const work = getWork(author, slug);
  const rows = pageRows(work, page);
  const t0 = performance.now();
  const text = analyzePage(rows, {
    original: toLang(work.versions.original.language),
    translation: toLang(work.versions.translation.language),
  });
  return { rows, text, ms: performance.now() - t0 };
}

function sentenceText(rows: Row[], col: PageColumn, side: "original" | "translation", si: number): string {
  const passages = rows.flatMap((r) => r[side]);
  const s = col.sentences[si];
  return col.tokens
    .slice(s.first, s.last + 1)
    .map((t) => passages[t.passage].parts[t.part].text.slice(t.start, t.end))
    .join(" ");
}

function show(id: string, count: number) {
  const [author, slug, page] = id.split("/");
  const { rows, text } = analyze(author, slug, page);
  for (const g of text.groups.slice(0, count)) {
    const o = g.original.map((s) => sentenceText(rows, text.original, "original", s)).join(" ‖ ");
    const t = g.translation.map((s) => sentenceText(rows, text.translation, "translation", s)).join(" ‖ ");
    console.log(`── ${g.original.length}:${g.translation.length}${g.confident ? "" : "  (by row)"}`);
    console.log(`   ${o || "—"}`);
    console.log(`   ${t || "—"}`);
  }
}

function report() {
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");
  console.log(
    ["work", "pages", "sent o", "sent t", "1:1", "confident", "words/sent o", "longest o", "longest t", "slowest page"].join("\t"),
  );
  const total = { o: 0, t: 0, oneToOne: 0, confident: 0 };
  for (const entry of getCatalog().works) {
    const [author, slug] = entry.id.split("/");
    const pages = readingPages(getWork(author, slug));
    let o = 0;
    let t = 0;
    let oneToOne = 0;
    let confident = 0;
    let words = 0;
    let longO = 0;
    let longT = 0;
    let slowest = 0;
    for (const p of pages) {
      const { text, ms } = analyze(author, slug, p.id);
      slowest = Math.max(slowest, ms);
      o += text.original.sentences.length;
      t += text.translation.sentences.length;
      for (const g of text.groups) {
        if (g.original.length === 1 && g.translation.length === 1) oneToOne++;
        if (g.confident) confident += g.original.length;
      }
      const wordCount = (col: PageColumn, si: number) => {
        const s = col.sentences[si];
        let n = 0;
        for (let i = s.first; i <= s.last; i++) if (col.tokens[i].word !== -1) n++;
        return n;
      };
      text.original.sentences.forEach((_, si) => {
        const n = wordCount(text.original, si);
        words += n;
        longO = Math.max(longO, n);
      });
      text.translation.sentences.forEach((_, si) => (longT = Math.max(longT, wordCount(text.translation, si))));
    }
    total.o += o;
    total.t += t;
    total.confident += confident;
    console.log(
      [entry.id, pages.length, o, t, oneToOne, pct(confident, o), (words / o).toFixed(1), longO, longT, `${slowest.toFixed(0)} ms`].join("\t"),
    );
  }
  console.log(`\nAll works: ${total.o} original sentences, ${total.t} translation sentences, ${pct(total.confident, total.o)} of original sentences matched with confidence.`);
}

const [id, count] = process.argv.slice(2);
if (id) show(id, Number(count) || 20);
else report();
