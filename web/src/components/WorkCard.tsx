import Link from "next/link";
import { GENRES, LANGUAGES, label, readingTime } from "@/lib/labels";
import type { CatalogEntry } from "@/lib/types";

export function WorkCard({ work }: { work: CatalogEntry }) {
  const t = work.versions.translation;
  return (
    <Link href={`/texts/${work.id}/`} className="card">
      <h3 className="card-title">{work.title}</h3>
      <p className="card-author">
        {work.author.name} · {work.composed}
      </p>
      <ul className="tags" aria-label="Genre and language">
        <li className="tag">{label(GENRES, work.genre)}</li>
        <li className="tag">{label(LANGUAGES, work.versions.original.language)}</li>
      </ul>
      <p className="card-meta">
        Tr. {t.translator} · ~{readingTime(t.words)} in English
      </p>
    </Link>
  );
}
