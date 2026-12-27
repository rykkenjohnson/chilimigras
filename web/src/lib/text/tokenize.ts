// Split a passage's text into words and punctuation.
//
// The same rules run in the browser (to wrap words for highlighting) and in scripts. Later
// data layers key word information by (passage ref, word index), so changing how words are
// split changes those keys: bump TOKENIZER_VERSION whenever the output could change.

export const TOKENIZER_VERSION = 1;

export type Lang = "grc" | "lat" | "en";

/** Map a catalog language code ("grc", "lat", "eng") to a tokenizer language. */
export function toLang(code: string): Lang {
  if (code.startsWith("grc") || code === "greek") return "grc";
  if (code.startsWith("lat")) return "lat";
  return "en";
}

export type RawToken = {
  start: number; // offset in the part's text
  end: number;
  word: boolean; // false for a run of punctuation
};

// Letters (including Greek's elision mark ʼ, a "modifier letter"), combining marks, and digits.
const L = "\\p{L}\\p{M}\\p{N}";
// A word may hold apostrophes or hyphens between letters ("don't", "loud-resounding"), and
// points or commas between digits ("27.466"). Greek and Latin words may also end in an
// apostrophe, used by some editions for elision instead of ʼ.
const WORD_EN = new RegExp(`[${L}]+(?:(?:['’\\-][${L}]+)|(?:[.,]\\d+))*`, "uy");
const WORD_OLD = new RegExp(`[${L}]+(?:(?:['’\\-][${L}]+)|(?:[.,]\\d+))*['’]?`, "uy");
const PUNCT = new RegExp(`[^${L}\\s]+`, "uy");
const SPACE = /\s+/uy;

export function tokenize(text: string, lang: Lang): RawToken[] {
  const word = lang === "en" ? WORD_EN : WORD_OLD;
  const out: RawToken[] = [];
  let i = 0;
  while (i < text.length) {
    for (const [re, isWord] of [
      [SPACE, null],
      [word, true],
      [PUNCT, false],
    ] as const) {
      re.lastIndex = i;
      const m = re.exec(text);
      if (!m) continue;
      if (isWord !== null) out.push({ start: i, end: i + m[0].length, word: isWord });
      i += m[0].length;
      break;
    }
  }
  return out;
}

/**
 * The form used to look a word up: lowercase, Greek grave accents turned acute and elision
 * marks dropped, Latin v/j read as u/i. Two spellings of one word get the same key.
 */
export function normalize(word: string, lang: Lang): string {
  let w = word.normalize("NFD");
  if (lang === "grc") w = w.replace(/̀/g, "́").replace(/[ʼ'’]$/u, "");
  w = w.normalize("NFC").toLowerCase();
  if (lang === "grc") w = w.replace(/ς/g, "σ");
  if (lang === "lat") w = w.replace(/v/g, "u").replace(/j/g, "i").replace(/['’]$/, "");
  return w;
}
