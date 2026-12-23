// Display names for the catalog's controlled vocabularies (see pipeline/catalog.toml).

export const TRADITIONS: Record<string, string> = {
  greek: "Greek",
  roman: "Roman",
};

export const ERAS: Record<string, string> = {
  "archaic-greek": "Archaic Greece",
  "classical-greek": "Classical Greece",
  "roman-republic": "Roman Republic",
  augustan: "Augustan Rome",
  "roman-imperial": "Roman Empire",
};

export const GENRES: Record<string, string> = {
  epic: "Epic",
  "didactic-poetry": "Didactic poetry",
  "lyric-poetry": "Lyric poetry",
  tragedy: "Tragedy",
  comedy: "Comedy",
  history: "History",
  dialogue: "Dialogue",
  treatise: "Treatise",
  oration: "Oration",
  handbook: "Handbook",
  biography: "Biography",
  ethnography: "Ethnography",
};

export const SUBJECTS: Record<string, string> = {
  literature: "Literature",
  mythology: "Mythology",
  history: "History",
  philosophy: "Philosophy",
  ethics: "Ethics",
  politics: "Politics",
  rhetoric: "Rhetoric",
  "natural-philosophy": "Natural philosophy",
  religion: "Religion",
};

export const STAGES: Record<string, string> = {
  grammar: "Grammar stage",
  logic: "Logic stage",
  rhetoric: "Rhetoric stage",
};

export const LANGUAGES: Record<string, string> = {
  grc: "Ancient Greek",
  lat: "Latin",
  eng: "English",
};

/** Other spellings and full names people search for. */
export const AUTHOR_ALIASES: Record<string, string> = {
  virgil: "Vergil Publius Vergilius Maro",
  ovid: "Publius Ovidius Naso",
  livy: "Titus Livius",
  cicero: "Marcus Tullius Cicero Tully",
  caesar: "Gaius Julius Caesar",
  horace: "Quintus Horatius Flaccus",
  catullus: "Gaius Valerius Catullus",
  lucretius: "Titus Lucretius Carus",
  sallust: "Gaius Sallustius Crispus",
  tacitus: "Publius Cornelius Tacitus",
  plautus: "Titus Maccius Plautus",
  homer: "Homeros",
  aeschylus: "Aischylos",
  sophocles: "Sophokles",
  aristotle: "Aristoteles",
  thucydides: "Thoukydides",
  herodotus: "Herodotos",
  plato: "Platon",
};

export const label = (map: Record<string, string>, key: string) => map[key] ?? key;

export const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Rough reading time of the English translation at ~230 words a minute. */
export function readingTime(words: number): string {
  const minutes = Math.round(words / 230);
  if (minutes < 60) return `${Math.max(minutes, 1)} min`;
  const hours = minutes / 60;
  return hours < 10 ? `${hours.toFixed(1).replace(/\.0$/, "")} hr` : `${Math.round(hours)} hr`;
}
