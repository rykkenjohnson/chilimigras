"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Mode = "both" | "original" | "translation";
const MODES: { id: Mode; label: string }[] = [
  { id: "both", label: "Side by side" },
  { id: "original", label: "Original" },
  { id: "translation", label: "English" },
];
const MODE_KEY = "chilimigras:reader-mode";

type Props = {
  workHref: string;
  title: string;
  author: string;
  pages: { id: string; label: string }[];
  current: string;
  paged: boolean;
};

/** Split "1.12a" into comparable pieces: [1, [12, "a"]]. */
function parts(ref: string): (string | number)[] {
  return ref.split(".").flatMap((s) => {
    const m = /^(\d+)(.*)$/.exec(s);
    return m ? [Number(m[1]), m[2]] : [s, ""];
  });
}

function cmp(a: (string | number)[], b: (string | number)[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (typeof a[i] === "number" && typeof b[i] === "number") return (a[i] as number) - (b[i] as number);
    return String(a[i]) < String(b[i]) ? -1 : 1;
  }
  return a.length - b.length;
}

/** The passage for a citation on this page: exact match, else the nearest one before it. */
function findPassage(ref: string): HTMLElement | null {
  const exact = document.getElementById(`o-${ref}`) ?? document.getElementById(`t-${ref}`);
  if (exact) return exact;
  const target = parts(ref);
  let best: HTMLElement | null = null;
  for (const el of document.querySelectorAll<HTMLElement>(".col.orig .passage[data-ref]")) {
    if (cmp(parts(el.dataset.ref!), target) <= 0) best = el;
    else break;
  }
  return best;
}

function reveal(el: HTMLElement) {
  const row = el.closest<HTMLElement>(".row") ?? el;
  row.scrollIntoView({ block: "start" });
  row.classList.add("flash");
  window.setTimeout(() => row.classList.remove("flash"), 2000);
}

export function ReaderBar({ workHref, title, author, pages, current, paged }: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("both");
  const [goto, setGoto] = useState("");
  const [msg, setMsg] = useState("");

  // Remember the reader's preferred layout (per browser; it's only a convenience).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(MODE_KEY) as Mode | null;
      if (saved && MODES.some((m) => m.id === saved)) setMode(saved);
    } catch {
      /* storage unavailable: keep the default */
    }
  }, []);

  useEffect(() => {
    document.getElementById("reader")?.setAttribute("data-mode", mode);
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      /* ignore */
    }
  }, [mode]);

  // Arriving from another page's "Go to" (…/#goto=1.25).
  useEffect(() => {
    const m = /^#goto=(.+)$/.exec(window.location.hash);
    if (!m) return;
    const el = findPassage(decodeURIComponent(m[1]));
    if (el) reveal(el);
  }, []);

  const onGoto = (e: React.FormEvent) => {
    e.preventDefault();
    const ref = goto.trim().replace(/\s+/g, "").replace(/[,:]/g, ".");
    if (!ref) return;
    const division = ref.split(".")[0];
    if (paged && division !== current) {
      if (pages.some((p) => p.id === division)) {
        router.push(`${workHref}${division}/#goto=${encodeURIComponent(ref)}`);
        setMsg("");
      } else {
        setMsg(`No ${pages[0]?.label.split(" ")[0].toLowerCase() ?? "section"} ${division}`);
      }
      return;
    }
    const el = findPassage(ref);
    if (el) {
      reveal(el);
      setMsg("");
    } else {
      setMsg(`${ref} not found`);
    }
  };

  const pageLabel = pages.find((p) => p.id === current)?.label;
  const example = paged ? `${current}.1` : "e.g. 100";

  return (
    <div className="reader-bar">
      <div className="reader-bar-inner">
        <div className="reader-title">
          <Link href={workHref}>
            <em>{title}</em>
          </Link>{" "}
          <span className="div-label">
            · {author}
            {paged && pageLabel ? ` · ${pageLabel}` : ""}
          </span>
        </div>

        {paged && (
          <label>
            <span className="visually-hidden">Go to division</span>
            <select
              value={current}
              onChange={(e) => router.push(`${workHref}${e.target.value}/`)}
              aria-label="Choose a division"
            >
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="segmented" role="group" aria-label="Layout">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>

        <form className="goto" onSubmit={onGoto} role="search">
          <input
            value={goto}
            onChange={(e) => setGoto(e.target.value)}
            placeholder={example}
            aria-label="Go to citation"
          />
          <button type="submit" className="button secondary" style={{ padding: "5px 10px" }}>
            Go
          </button>
          {msg && (
            <span className="goto-msg" role="status">
              {msg}
            </span>
          )}
        </form>
      </div>
    </div>
  );
}
