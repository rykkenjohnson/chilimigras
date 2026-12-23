import type { Metadata } from "next";
import Link from "next/link";
import { excerpt, getCatalog, getWork, pageRows, readingPages, WHOLE_TEXT } from "@/lib/data";
import { ERAS, GENRES, LANGUAGES, STAGES, SUBJECTS, TRADITIONS, label, readingTime } from "@/lib/labels";

type Params = { author: string; work: string };

export function generateStaticParams(): Params[] {
  return getCatalog().works.map((w) => ({ author: w.author.id, work: w.id.split("/")[1] }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { author, work } = await params;
  const w = getWork(author, work);
  return {
    title: `${w.title} — ${w.author.name}`,
    description: `Read ${w.author.name}'s ${w.title} in the original ${label(LANGUAGES, w.versions.original.language)} with ${w.versions.translation.translator}'s English translation.`,
  };
}

export default async function WorkPage({ params }: { params: Promise<Params> }) {
  const { author, work } = await params;
  const w = getWork(author, work);
  const { original, translation } = w.versions;
  const pages = readingPages(w);
  const words = translation.passages.reduce(
    (n, p) => n + p.parts.reduce((m, x) => m + x.text.split(/\s+/).length, 0),
    0,
  );
  const base = `/texts/${w.id}`;

  return (
    <main className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/texts/">Texts</Link> / {w.author.name}
      </nav>

      <header className="work-head">
        <h1>{w.title}</h1>
        <p className="author">
          {w.author.name}
          {w.author.dates && <span className="muted"> ({w.author.dates})</span>}
        </p>
        <ul className="tags" aria-label="Subjects">
          {w.subjects.map((s) => (
            <li key={s}>
              <Link className="tag" href={`/texts/?subjects=${s}`}>
                {label(SUBJECTS, s)}
              </Link>
            </li>
          ))}
        </ul>
      </header>

      <div className="work-layout">
        <div>
          <p style={{ marginTop: 0 }}>
            <Link className="button" href={`${base}/${pages[0].id}/`}>
              Start reading
            </Link>
          </p>

          <h2>About this text</h2>
          {w.synopsis ? (
            <p>{w.synopsis}</p>
          ) : (
            <p className="note">A synopsis and study guide for this text are coming soon.</p>
          )}

          <h2 style={{ marginTop: 32 }}>Contents</h2>
          {pages.length === 1 && pages[0].id === WHOLE_TEXT ? (
            <p className="muted">
              Read as one page, cited by {original.citation.join(" and ")} (
              {original.passages.length.toLocaleString()} passages).
            </p>
          ) : (
            <ol className="toc">
              {pages.map((p) => {
                const rows = pageRows(w, p.id);
                const preview = excerpt(
                  rows.flatMap((r) => r.translation),
                  18,
                );
                return (
                  <li key={p.id}>
                    <Link href={`${base}/${p.id}/`}>
                      <span className="toc-label">{p.label}</span>
                      <span className="toc-preview">{preview}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <aside className="facts" aria-label="Details">
          <dl>
            <dt>Written</dt>
            <dd>{w.composed}</dd>
            <dt>Tradition</dt>
            <dd>
              {label(TRADITIONS, w.tradition)} · {label(ERAS, w.era)}
            </dd>
            <dt>Genre</dt>
            <dd>{label(GENRES, w.genre)}</dd>
            <dt>Suited to</dt>
            <dd>{w.stages.map((s) => label(STAGES, s)).join(", ")}</dd>
            <dt>Original</dt>
            <dd>
              {label(LANGUAGES, original.language)}
              <br />
              <span className="muted">{original.description}</span>
            </dd>
            <dt>Translation</dt>
            <dd>
              {translation.translator} ({translation.translation_year})
              <br />
              <span className="muted">~{readingTime(words)} reading time</span>
            </dd>
            <dt>Rights</dt>
            <dd>
              Translation: {translation.rights?.status === "public-domain-us" ? "US public domain" : "under review"}.
              Digital text: {w.source.license},{" "}
              <a href="https://www.perseus.tufts.edu" rel="noopener">
                Perseus
              </a>
              .
            </dd>
            <dt>Source files</dt>
            <dd>
              <a href={original.url} rel="noopener">
                Original
              </a>{" "}
              ·{" "}
              <a href={translation.url} rel="noopener">
                Translation
              </a>
            </dd>
          </dl>
        </aside>
      </div>
    </main>
  );
}
