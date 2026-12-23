import Link from "next/link";
import { WorkCard } from "@/components/WorkCard";
import { getCatalog } from "@/lib/data";

// A first shelf for new visitors: one entry point per tradition and genre.
const FEATURED = [
  "homer/iliad",
  "plato/apology",
  "sophocles/antigone",
  "virgil/aeneid",
  "cicero/de-amicitia",
  "epictetus/handbook",
];

export default function Home() {
  const { works } = getCatalog();
  const featured = FEATURED.map((id) => works.find((w) => w.id === id)).filter((w) => w !== undefined);
  const authors = new Set(works.map((w) => w.author.id)).size;
  const greek = works.filter((w) => w.tradition === "greek").length;

  return (
    <main className="wrap">
      <section className="hero">
        <h1>Ancient education for the modern learner.</h1>
        <p>
          Classical texts and translations for teachers, students, and anyone teaching
          themselves&mdash;with topics to explore, paths to learn by, and tools to teach with.
        </p>
        <div className="hero-actions">
          <Link className="button" href="/texts/">
            Browse the archive
          </Link>
          <Link className="button secondary" href="/texts/plato/apology/text/">
            Start with Plato&rsquo;s Apology
          </Link>
        </div>
      </section>

      <div className="stats">
        <div>
          <strong>{works.length}</strong> texts
        </div>
        <div>
          <strong>{authors}</strong> authors
        </div>
        <div>
          <strong>{greek}</strong> in Greek
        </div>
        <div>
          <strong>{works.length - greek}</strong> in Latin
        </div>
      </div>

      <h2 className="section-title">Good places to start</h2>
      <ul className="cards">
        {featured.map((w) => (
          <li key={w.id}>
            <WorkCard work={w} />
          </li>
        ))}
      </ul>
    </main>
  );
}
