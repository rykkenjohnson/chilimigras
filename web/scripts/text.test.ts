// Tests for Layer 0 (src/lib/text). Run with: npm test

import test from "node:test";
import assert from "node:assert/strict";
import { tokenize, normalize } from "../src/lib/text/tokenize";
import { splitColumn } from "../src/lib/text/sentences";
import { matchSentences } from "../src/lib/text/match";
import type { Passage } from "../src/lib/types";

const words = (text: string, lang: "grc" | "lat" | "en") =>
  tokenize(text, lang)
    .filter((t) => t.word)
    .map((t) => text.slice(t.start, t.end));

const sentences = (passages: Passage[], lang: "grc" | "lat" | "en") => {
  const col = splitColumn(passages, lang);
  return col.sentences.map((s) =>
    col.tokens
      .slice(s.first, s.last + 1)
      .filter((t) => t.word !== -1)
      .map((t) => passages[t.passage].parts[t.part].text.slice(t.start, t.end))
      .join(" "),
  );
};

const one = (...texts: string[]): Passage[] => [{ ref: "1", parts: texts.map((text) => ({ text })) }];

test("Greek elision stays with its word", () => {
  assert.deepEqual(words("ἐγὼ δʼ οὖν καὶ αὐτὸς ὑπʼ αὐτῶν", "grc"), ["ἐγὼ", "δʼ", "οὖν", "καὶ", "αὐτὸς", "ὑπʼ", "αὐτῶν"]);
});

test("English contractions, hyphens, and decimals stay whole", () => {
  assert.deepEqual(words("I don't know the loud-resounding sea [27.466,37.5].", "en"), [
    "I", "don't", "know", "the", "loud-resounding", "sea", "27.466,37.5",
  ]);
});

test("normalize evens out accents and Latin spelling", () => {
  assert.equal(normalize("τὸν", "grc"), normalize("τόν", "grc"));
  assert.equal(normalize("δʼ", "grc"), "δ");
  assert.equal(normalize("virorvm", "lat"), "uiroru" + "m");
  assert.equal(normalize("Iulius", "lat"), normalize("Julius", "lat"));
});

test("Greek: ; ends a question, · does not end a sentence", () => {
  assert.deepEqual(sentences(one("τί φῄς; οὐκ οἶδα· ἀλλὰ λέγε."), "grc"), ["τί φῄς", "οὐκ οἶδα ἀλλὰ λέγε"]);
});

test("Latin: ; joins clauses, praenomina are not sentence ends", () => {
  assert.deepEqual(sentences(one("M. Tullius et Cn. Pompeius venerunt; illi abierunt. hi manserunt."), "lat"), [
    "M Tullius et Cn Pompeius venerunt illi abierunt",
    "hi manserunt",
  ]);
});

test("English: abbreviations and lowercase after a point don't split", () => {
  assert.deepEqual(sentences(one("In 61 B.C. Orgetorix formed a plot, viz. a conspiracy. He failed."), "en"), [
    "In 61 B C Orgetorix formed a plot viz a conspiracy",
    "He failed",
  ]);
});

test("sentences run across verse lines and passages", () => {
  const passages: Passage[] = [
    { ref: "1", parts: [{ text: "Sing, goddess, the wrath" }] },
    { ref: "2", parts: [{ text: "of Achilles. It brought woe" }] },
  ];
  assert.deepEqual(sentences(passages, "en"), ["Sing goddess the wrath of Achilles", "It brought woe"]);
});

test("a change of speaker starts a new sentence", () => {
  const passages: Passage[] = [
    { ref: "1", parts: [{ text: "Do you know", speaker: "Antigone" }, { text: "I know nothing", speaker: "Ismene" }] },
  ];
  assert.deepEqual(sentences(passages, "en"), ["Do you know", "I know nothing"]);
});

test("speaker names written into the text open a sentence and aren't words", () => {
  const greek = splitColumn(one("ΚΑΛ. πολέμου φασὶ χρῆναι. ΣΩ. ἀλλʼ ἦ κατόπιν ἥκομεν;"), "grc");
  assert.equal(greek.sentences.length, 2);
  assert.deepEqual(
    greek.tokens.filter((t) => t.kind === "speaker").map((t) => t.word),
    [-1, -1, -1, -1],
  );
  assert.equal(greek.tokens.find((t) => t.kind === "word")?.word, 0);
  // English names only count in a dialogue, and only when they recur.
  const english = one("Soc. Who? Call. Me. Soc. Why? Call. So. Soc. And? Call. Yes. Yes. I agree.");
  assert.equal(splitColumn(english, "en", { dialogue: true }).sentences.length, 8);
  assert.equal(splitColumn(english, "en").sentences.length, 14);
});

test("matching pairs sentences by position, allowing one-to-two", () => {
  // One row. Original: two sentences, halves of the row. Translation: three, the last two
  // splitting the second half.
  const groups = matchSentences(
    [
      { start: 0, end: 0.5 },
      { start: 0.5, end: 1 },
    ],
    [
      { start: 0, end: 0.48 },
      { start: 0.48, end: 0.75 },
      { start: 0.75, end: 1 },
    ],
  );
  assert.deepEqual(
    groups.map((g) => [g.original, g.translation]),
    [
      [[0], [0]],
      [[1], [1, 2]],
    ],
  );
  assert.ok(groups.every((g) => g.confident));
});

test("matching handles an empty side", () => {
  const groups = matchSentences([{ start: 0, end: 1 }], []);
  assert.deepEqual(groups, [{ original: [0], translation: [], confident: false }]);
});
