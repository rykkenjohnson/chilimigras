// Find sentences in one column of a reading page.
//
// A sentence runs across verse lines, parts, and passages until it reaches end punctuation,
// so it is found over the whole column at once, not passage by passage.

import { normalize, tokenize, type Lang } from "./tokenize";
import type { Passage } from "../types";

export type Token = {
  passage: number; // index into the column's passages, in page order
  part: number; // index into that passage's parts
  start: number; // offsets in the part's text
  end: number;
  kind: "word" | "punct" | "speaker"; // "speaker": a name written into the text ("ΣΩ.", "Soc.")
  word: number; // word index within the passage, or -1 for anything that isn't a word
  norm: string; // lookup form for words, "" otherwise
  sentence: number;
};

export type Sentence = {
  first: number; // token indices, inclusive
  last: number;
  turn: boolean; // starts a new speaker's turn
};

export type Column = { tokens: Token[]; sentences: Sentence[] };

export type ColumnOptions = {
  // Look for English speaker names ("Soc.", "Call."). Only set when the original column has
  // speaker names, since a capitalized word and a point is otherwise too common to trust.
  dialogue?: boolean;
};

// Ancient Greek ends questions with ";" (or the Greek question mark U+037E). In Latin and
// English, ";" only joins clauses. The Greek raised dot "·" is a pause, like a semicolon,
// so it doesn't end a sentence either.
const ENDS: Record<Lang, RegExp> = {
  grc: /[.;;!]/u,
  lat: /[.?!]/,
  en: /[.?!]/,
};
const ANY_END = /[.;;!?·]/u;

// Words written with a point that doesn't end the sentence. Single capitals (initials,
// "M." for Marcus) are always treated as abbreviations.
const ABBREVIATIONS: Record<Lang, Set<string>> = {
  grc: new Set(),
  lat: new Set(
    ["Ap", "Cn", "Mam", "Ser", "Sex", "Sp", "Ti", "Kal", "kal", "Non", "Id", "cos", "coss", "tr", "pl", "a", "d"],
  ),
  en: new Set([
    "Mr", "Mrs", "Dr", "St", "viz", "cf", "vol", "ch", "ibid", "ib", "No",
    "Ap", "Cn", "Mam", "Ser", "Sex", "Sp", "Ti",
  ]),
};

// One-word replies that look like English speaker names ("Yes. I agree.").
const NOT_SPEAKERS = new Set(
  ("Yes No True False Right Wrong Quite Certainly Exactly Perhaps Surely Clearly Indeed Stop Speak " +
    "Answer None Very Why Well What How Who Where When Agreed Granted Impossible Necessarily " +
    "Assuredly Undoubtedly Absolutely Precisely Naturally Obviously Possibly Probably Gladly " +
    "Never Nothing Nobody Rome").split(" "),
);

/** A name written into the text, followed by a point: "ΣΩ." in Greek, "Soc." in English. */
function speakerPattern(lang: Lang): RegExp {
  return lang === "en" ? /^\p{Lu}\p{Ll}{0,11}$/u : /^\p{Lu}{2,6}$/u;
}

export function countSpeakerNames(column: Column): number {
  return column.tokens.filter((t) => t.kind === "speaker").length / 2;
}

export function splitColumn(passages: Passage[], lang: Lang, options: ColumnOptions = {}): Column {
  const tokens: Token[] = [];
  // Where each sentence break falls: before tokens[i].
  const breaks = new Set<number>([0]);
  const partStarts = new Set<number>([0]);
  const turns = new Set<number>(); // tokens where a new speaker begins
  let speaker: string | undefined;

  passages.forEach((p, pi) => {
    p.parts.forEach((part, j) => {
      partStarts.add(tokens.length);
      // A new speaker always starts a new sentence.
      if (part.speaker && part.speaker !== speaker) {
        breaks.add(tokens.length);
        turns.add(tokens.length);
      }
      if (part.speaker) speaker = part.speaker;
      for (const t of tokenize(part.text, lang)) {
        tokens.push({
          passage: pi,
          part: j,
          start: t.start,
          end: t.end,
          kind: t.word ? "word" : "punct",
          word: -1,
          norm: "",
          sentence: 0,
        });
      }
    });
  });

  const textOf = (t: Token) => passages[t.passage].parts[t.part].text.slice(t.start, t.end);

  // Speaker names: a name and a point at the start of a part or right after end punctuation.
  if (lang !== "en" || options.dialogue) {
    const pattern = speakerPattern(lang);
    const candidates: number[] = [];
    for (let i = 0; i + 1 < tokens.length; i++) {
      const t = tokens[i];
      const next = tokens[i + 1];
      if (t.kind !== "word" || next.kind !== "punct" || !textOf(next).startsWith(".")) continue;
      if (next.passage !== t.passage || next.part !== t.part || next.start !== t.end) continue;
      const atStart = partStarts.has(i) || (tokens[i - 1].kind === "punct" && ANY_END.test(textOf(tokens[i - 1])));
      if (!atStart || !pattern.test(textOf(t))) continue;
      candidates.push(i);
    }
    // In English, only names that recur: a real speaker speaks more than once or twice.
    const counts = new Map<string, number>();
    for (const i of candidates) counts.set(textOf(tokens[i]), (counts.get(textOf(tokens[i])) ?? 0) + 1);
    for (const i of candidates) {
      const name = textOf(tokens[i]);
      if (lang === "en" && ((counts.get(name) ?? 0) < 3 || NOT_SPEAKERS.has(name))) continue;
      tokens[i].kind = "speaker";
      tokens[i + 1].kind = "speaker";
      breaks.add(i);
      turns.add(i);
    }
  }

  // Number the words in each passage and give each its lookup form.
  let lastPassage = -1;
  let word = 0;
  for (const t of tokens) {
    if (t.passage !== lastPassage) {
      lastPassage = t.passage;
      word = 0;
    }
    if (t.kind === "word") {
      t.word = word++;
      t.norm = normalize(textOf(t), lang);
    }
  }

  const ends = ENDS[lang];
  const abbr = ABBREVIATIONS[lang];

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind !== "punct") continue;
    const m = ends.exec(textOf(t));
    if (!m) continue;
    const next = tokens[i + 1];
    if (!next) continue;

    // "27.466", "B.C": a point with a letter right after it, in the same part, is inside a word.
    const sameText = next.passage === t.passage && next.part === t.part;
    if (sameText && next.start === t.end) continue;

    // An abbreviation: only when the point is the first thing after the word.
    const prev = tokens[i - 1];
    if (m[0] === "." && m.index === 0 && prev && prev.kind === "word" && prev.end === t.start) {
      const w = textOf(prev);
      if (/^\p{Lu}$/u.test(w) || abbr.has(w)) continue;
    }

    // English sentences start with a capital (or a quote, bracket, or number); a lowercase
    // word after a point means it was an abbreviation. Greek and Latin editions often start
    // sentences in lowercase, so this test is English only.
    if (lang === "en") {
      let k = i + 1;
      while (k < tokens.length && tokens[k].kind === "punct") k++;
      if (k < tokens.length && tokens[k].kind === "word" && /^\p{Ll}/u.test(textOf(tokens[k]))) continue;
    }

    breaks.add(i + 1);
  }
  // A break falls right after end punctuation, so opening quotes and brackets already
  // belong to the next sentence.
  const sentences: Omit<Sentence, "turn">[] = [];
  let first = 0;
  for (let i = 1; i <= tokens.length; i++) {
    if (i === tokens.length || breaks.has(i)) {
      if (i > first) sentences.push({ first, last: i - 1 });
      first = i;
    }
  }
  // Fold sentences that hold no words (stray punctuation, a name alone) into a neighbor:
  // the one before, or the one after if they come first.
  const merged: Omit<Sentence, "turn">[] = [];
  let pending: number | null = null;
  for (const s of sentences) {
    let hasWord = false;
    for (let i = s.first; i <= s.last; i++) if (tokens[i].kind === "word") hasWord = true;
    if (hasWord) {
      merged.push({ first: pending ?? s.first, last: s.last });
      pending = null;
    } else if (tokens[s.first].kind === "speaker" || !merged.length) {
      pending ??= s.first;
    } else {
      merged[merged.length - 1].last = s.last;
    }
  }
  if (pending !== null) {
    if (merged.length) merged[merged.length - 1].last = tokens.length - 1;
    else merged.push({ first: pending, last: tokens.length - 1 });
  }
  merged.forEach((s, si) => {
    for (let i = s.first; i <= s.last; i++) tokens[i].sentence = si;
  });
  return { tokens, sentences: merged.map((s) => ({ ...s, turn: turns.has(s.first) })) };
}
