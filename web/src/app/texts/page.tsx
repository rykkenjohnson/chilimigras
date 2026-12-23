import type { Metadata } from "next";
import { ArchiveBrowser } from "./ArchiveBrowser";
import { getCatalog } from "@/lib/data";

export const metadata: Metadata = {
  title: "Texts",
  description: "Browse and search classical Greek and Latin texts with English translations.",
};

export default function ArchivePage() {
  const { works } = getCatalog();
  return (
    <main className="wrap">
      <div className="archive-head">
        <h1>Texts</h1>
        <p className="muted">
          {works.length} Greek and Latin classics, each in the original with a free English
          translation beside it. Search or filter to find what you want to read.
        </p>
      </div>
      <ArchiveBrowser works={works} />
    </main>
  );
}
