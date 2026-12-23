// Shapes of the files written by pipeline/import_perseus.py (schema 1).

export type Mark = { unit: string; n: string };

export type Part = {
  text: string;
  speaker?: string;
  marks?: Mark[];
};

export type Passage = {
  ref: string;
  parts: Part[];
};

export type Version = {
  urn: string;
  language: string;
  label: string;
  description: string;
  citation: string[];
  url: string;
  passages: Passage[];
  translator?: string;
  translation_year?: number;
  rights?: { status: string; basis: string };
};

export type WorkMeta = {
  id: string;
  urn: string;
  title: string;
  author: { id: string; name: string; dates?: string };
  tradition: string;
  era: string;
  year: number;
  composed: string;
  genre: string;
  subjects: string[];
  stages: string[];
  synopsis: string | null;
};

export type Work = WorkMeta & {
  schema: number;
  versions: { original: Version; translation: Version };
  source: { license: string; attribution: string; repo: string; commit: string };
};

export type VersionSummary = {
  urn: string;
  language: string;
  citation: string[];
  passages: number;
  words: number;
  translator?: string;
  rights?: string;
};

export type CatalogEntry = WorkMeta & {
  versions: { original: VersionSummary; translation: VersionSummary };
};

export type Catalog = { schema: number; generated: string; works: CatalogEntry[] };
