"use client";

import { useEffect, useMemo, useState } from "react";
import { WorkCard } from "@/components/WorkCard";
import { AUTHOR_ALIASES, ERAS, GENRES, SUBJECTS, STAGES, TRADITIONS, label } from "@/lib/labels";
import type { CatalogEntry } from "@/lib/types";

type FacetKey = "tradition" | "era" | "genre" | "subjects" | "stages";
type Filters = Record<FacetKey, string[]>;

const FACETS: { key: FacetKey; title: string; labels: Record<string, string> }[] = [
  { key: "tradition", title: "Tradition", labels: TRADITIONS },
  { key: "era", title: "Era", labels: ERAS },
  { key: "genre", title: "Genre", labels: GENRES },
  { key: "subjects", title: "Subject", labels: SUBJECTS },
  { key: "stages", title: "Learning stage", labels: STAGES },
];

const SORTS = {
  date: { label: "Oldest first", fn: (a: CatalogEntry, b: CatalogEntry) => a.year - b.year },
  title: { label: "Title", fn: (a: CatalogEntry, b: CatalogEntry) => a.title.localeCompare(b.title) },
  author: {
    label: "Author",
    fn: (a: CatalogEntry, b: CatalogEntry) => a.author.name.localeCompare(b.author.name) || a.year - b.year,
  },
} as const;
type SortKey = keyof typeof SORTS;

const emptyFilters = (): Filters => ({ tradition: [], era: [], genre: [], subjects: [], stages: [] });

const values = (w: CatalogEntry, key: FacetKey): string[] => {
  const v = w[key];
  return Array.isArray(v) ? v : [v];
};

/** Lowercase and strip accents, so "Aeneid" matches "aeneid" and "Ovidius" matches "ovídius". */
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

function searchText(w: CatalogEntry): string {
  return fold(
    [
      w.title,
      w.author.name,
      AUTHOR_ALIASES[w.author.id] ?? "",
      w.versions.translation.translator ?? "",
      w.composed,
      label(GENRES, w.genre),
      ...w.subjects.map((s) => label(SUBJECTS, s)),
    ].join(" "),
  );
}

function matches(w: CatalogEntry, filters: Filters, terms: string[], haystack: string, skip?: FacetKey) {
  for (const f of FACETS) {
    if (f.key === skip) continue;
    const chosen = filters[f.key];
    if (chosen.length && !values(w, f.key).some((v) => chosen.includes(v))) return false;
  }
  return terms.every((t) => haystack.includes(t));
}

export function ArchiveBrowser({ works }: { works: CatalogEntry[] }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sort, setSort] = useState<SortKey>("date");
  const [open, setOpen] = useState(false);

  // Restore state from the URL (e.g. links from a text's subject tags: /texts/?subjects=ethics).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const next = emptyFilters();
    for (const f of FACETS) next[f.key] = params.get(f.key)?.split(",").filter(Boolean) ?? [];
    setFilters(next);
    setQuery(params.get("q") ?? "");
    const s = params.get("sort");
    if (s && s in SORTS) setSort(s as SortKey);
  }, []);

  // Keep the URL in sync so filtered views can be shared or bookmarked.
  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    for (const f of FACETS) if (filters[f.key].length) params.set(f.key, filters[f.key].join(","));
    if (sort !== "date") params.set("sort", sort);
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [query, filters, sort]);

  const haystacks = useMemo(() => new Map(works.map((w) => [w.id, searchText(w)])), [works]);
  const terms = fold(query).split(/\s+/).filter(Boolean);

  const results = works
    .filter((w) => matches(w, filters, terms, haystacks.get(w.id)!))
    .sort(SORTS[sort].fn);

  const facetCounts = (key: FacetKey) => {
    const counts = new Map<string, number>();
    for (const w of works) {
      if (!matches(w, filters, terms, haystacks.get(w.id)!, key)) continue;
      for (const v of values(w, key)) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return counts;
  };

  const toggle = (key: FacetKey, value: string) =>
    setFilters((f) => ({
      ...f,
      [key]: f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value],
    }));

  const active = query !== "" || FACETS.some((f) => filters[f.key].length > 0);
  const clear = () => {
    setQuery("");
    setFilters(emptyFilters());
  };

  return (
    <div className="archive">
      <aside className="filters" data-open={open} aria-label="Filters">
        <button
          type="button"
          className="button secondary filters-toggle"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Hide filters" : "Show filters"}
        </button>
        <div className="filter-groups">
          {FACETS.map((f) => {
            const counts = facetCounts(f.key);
            return (
              <fieldset key={f.key}>
                <legend>{f.title}</legend>
                {Object.keys(f.labels).map((value) => (
                  <label key={value}>
                    <input
                      type="checkbox"
                      checked={filters[f.key].includes(value)}
                      onChange={() => toggle(f.key, value)}
                    />
                    {f.labels[value]}
                    <span className="count">{counts.get(value) ?? 0}</span>
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>
      </aside>

      <section aria-label="Texts">
        <div className="search-row">
          <input
            type="search"
            placeholder="Search titles, authors, translators…"
            aria-label="Search the archive"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <label className="muted" style={{ fontSize: "0.85rem" }}>
            Sort{" "}
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="result-count" aria-live="polite">
          {results.length === works.length ? `All ${works.length} texts` : `${results.length} of ${works.length} texts`}
          {active && (
            <>
              {" · "}
              <button type="button" className="link-button" onClick={clear}>
                Clear filters
              </button>
            </>
          )}
        </p>
        {results.length ? (
          <ul className="cards">
            {results.map((w) => (
              <li key={w.id}>
                <WorkCard work={w} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="empty">
            No texts match.{" "}
            <button type="button" className="link-button" onClick={clear}>
              Clear filters
            </button>
          </p>
        )}
      </section>
    </div>
  );
}
