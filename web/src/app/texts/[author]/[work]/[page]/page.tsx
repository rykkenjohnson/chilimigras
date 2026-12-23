import type { Metadata } from "next";
import Link from "next/link";
import { ReaderBar } from "./ReaderBar";
import { getCatalog, getWork, pageRows, readingPages, WHOLE_TEXT } from "@/lib/data";
import { LANGUAGES, label } from "@/lib/labels";
import type { Passage } from "@/lib/types";

type Params = { author: string; work: string; page: string };

export function generateStaticParams(): Params[] {
  return getCatalog().works.flatMap((entry) => {
    const [author, work] = entry.id.split("/");
    return readingPages(getWork(author, work)).map((p) => ({ author, work, page: p.id }));
  });
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { author, work, page } = await params;
  const w = getWork(author, work);
  const p = readingPages(w).find((x) => x.id === page);
  const suffix = p && p.id !== WHOLE_TEXT ? `, ${p.label}` : "";
  return { title: `${w.title}${suffix} — ${w.author.name}` };
}

/** Short passages (single verse lines) are laid out as verse; longer ones as prose. */
function isVerse(passages: Passage[]): boolean {
  if (!passages.length) return false;
  const words = passages.reduce((n, p) => n + p.parts.reduce((m, x) => m + x.text.split(/\s+/).length, 0), 0);
  return words / passages.length < 14;
}

function lineNumber(ref: string): number | null {
  const m = /^(\d+)/.exec(ref.split(".").pop() ?? "");
  return m ? Number(m[1]) : null;
}

export default async function ReaderPage({ params }: { params: Promise<Params> }) {
  const { author, work, page } = await params;
  const w = getWork(author, work);
  const { original, translation } = w.versions;
  const pages = readingPages(w);
  const index = pages.findIndex((p) => p.id === page);
  const rows = pageRows(w, page);

  const oVerse = isVerse(rows.flatMap((r) => r.original));
  const tVerse = isVerse(rows.flatMap((r) => r.translation));
  const shortRef = (ref: string) => (page === WHOLE_TEXT ? ref : ref.slice(page.length + 1) || ref);
  const base = `/texts/${w.id}`;

  // Show a speaker's name only when the speaker changes, tracked separately per column.
  const lastSpeaker = { o: "", t: "" };

  const renderPassages = (passages: Passage[], side: "o" | "t", verse: boolean, first: boolean) =>
    passages.map((p, i) => {
      const n = lineNumber(p.ref);
      // In verse, number every fifth line (and the first line on the page).
      const showRef = !verse || (first && i === 0) || (n !== null && n % 5 === 0);
      return (
        <div className="passage" id={`${side}-${p.ref}`} data-ref={p.ref} key={p.ref}>
          {showRef && (
            <span className="ref">
              <a href={`#${side}-${p.ref}`} aria-label={`Link to ${p.ref}`}>
                {shortRef(p.ref)}
              </a>
            </span>
          )}
          {p.parts.map((part, j) => {
            const speaker = part.speaker && part.speaker !== lastSpeaker[side] ? part.speaker : null;
            if (part.speaker) lastSpeaker[side] = part.speaker;
            return (
              <span className="part" key={j}>
                {speaker && <span className="speaker">{speaker}</span>}
                {part.marks?.map((m) => (
                  <span className="mark" key={`${m.unit}-${m.n}`} title={`${m.unit} ${m.n}`}>
                    {m.n}
                  </span>
                ))}
                {part.text}
              </span>
            );
          })}
        </div>
      );
    });

  return (
    <main>
      <ReaderBar
        workHref={`${base}/`}
        title={w.title}
        author={w.author.name}
        pages={pages.map(({ id, label }) => ({ id, label }))}
        current={page}
        paged={page !== WHOLE_TEXT}
      />

      <div className="reader" id="reader" data-mode="both">
        <div className="col-heads ui">
          <div>
            <strong>{label(LANGUAGES, original.language)}</strong>
            {original.description.split(".").slice(0, 2).join(".")}
          </div>
          <div>
            <strong>English</strong>
            {translation.translator}, {translation.translation_year}
          </div>
        </div>

        {rows.map((row, i) => (
          <section className="row" id={`r-${row.key}`} key={row.key}>
            <div className={`col orig ${oVerse ? "verse" : "prose"}`} lang={original.language === "lat" ? "la" : "grc"}>
              {row.original.length ? (
                renderPassages(row.original, "o", oVerse, i === 0)
              ) : (
                <p className="no-text">Not in this edition.</p>
              )}
            </div>
            <div className={`col trans ${tVerse ? "verse" : "prose"}`} lang="en">
              {row.translation.length ? (
                renderPassages(row.translation, "t", tVerse, i === 0)
              ) : (
                <p className="no-text">Not translated in this edition.</p>
              )}
            </div>
          </section>
        ))}
      </div>

      <nav className="pager" aria-label="Pages">
        <span>
          {index > 0 && <Link href={`${base}/${pages[index - 1].id}/`}>← {pages[index - 1].label}</Link>}
        </span>
        <span>
          {index < pages.length - 1 ? (
            <Link href={`${base}/${pages[index + 1].id}/`}>{pages[index + 1].label} →</Link>
          ) : (
            <Link href={`${base}/`}>Back to {w.title}</Link>
          )}
        </span>
      </nav>
    </main>
  );
}
