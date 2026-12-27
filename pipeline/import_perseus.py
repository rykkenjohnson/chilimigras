#!/usr/bin/env python3
"""Import texts from the Perseus Digital Library into the chilimigras archive format.

Reads pipeline/catalog.toml, fetches each work's original-language edition and the
chosen English translation (TEI XML, pinned to a commit of PerseusDL/canonical-*Lit),
splits them into citable passages, and writes:

    data/texts/<author>/<slug>.json   one file per work, both versions + metadata
    data/catalog.json                 every work's metadata (no text), for browsing/search

Standard library only (Python 3.11+). Downloads are cached in pipeline/.cache/.

Usage:
    python3 pipeline/import_perseus.py                    # import everything
    python3 pipeline/import_perseus.py plato/apology ...  # import only these works
    python3 pipeline/import_perseus.py --offline          # use the cache, no network

Output format (schema 1) — one work file:

    {
      "schema": 1,
      "id": "plato/apology",              # also the URL path: /texts/plato/apology
      "urn": "urn:cts:greekLit:tlg0059.tlg002",
      "title": ..., "author": {"id", "name", "dates"},
      "tradition", "era", "year", "composed", "genre", "subjects", "stages",
      "synopsis": null,                   # filled in later, by hand or AI + review
      "versions": {
        "original":    <version>,
        "translation": <version>
      },
      "source": {"license", "attribution", "repo", "commit"}
    }

    <version> = {
      "urn": "urn:cts:greekLit:tlg0059.tlg002.perseus-grc2",
      "language": "grc" | "lat" | "eng",
      "label": ...,  "description": ...,  # from Perseus's catalog
      "translator": ..., "translation_year": ..., "rights": {...}   # translation only
      "citation": ["book", "line"],       # names of the citation levels, outer → inner
      "url": <source file>,
      "passages": [<passage>, ...]
    }

    <passage> = {
      "ref": "1.5",                        # canonical citation within this version,
                                           # levels joined by "." (e.g. Iliad book 1 line 5)
      "parts": [                           # runs of text; a new part starts at a speaker
        {"text": "...",                    # change or a finer-grained reference marker
         "speaker": "Antigone",            # optional (drama, dialogue)
         "marks": [{"unit": "section", "n": "17b"}]}  # optional
      ]
    }

Originals and translations are often cited at different granularity (e.g. the Greek
Iliad by line, the English by "card" — a chunk whose number is its first line).
Line/section markers inside a passage are kept as "marks" so a reader can line the two
versions up.
"""

from __future__ import annotations

import argparse
import datetime
import json
import re
import sys
import time
import tomllib
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOG = ROOT / "pipeline" / "catalog.toml"
CACHE = ROOT / "pipeline" / ".cache"
OUT = ROOT / "data"
SCHEMA = 1

TEI = "http://www.tei-c.org/ns/1.0"
CTS = "http://chs.harvard.edu/xmlns/cts"
XML_LANG = "{http://www.w3.org/XML/1998/namespace}lang"
NS = {"tei": TEI, "ti": CTS}

# US copyright: works published more than 95 years ago are in the public domain.
PD_CUTOFF = datetime.date.today().year - 95

# Elements whose content is dropped from reading text (their tail text is kept).
SKIP = {"note", "head", "bibl", "ref", "figure", "fw"}
# Elements whose <reg> child is a gazetteer gloss, not text (see render()).
GLOSSED = {"name", "placeName"}
# Milestone units worth keeping as alignment markers.
MARK_UNITS = {"line", "section", "chapter"}


def t(tag: str) -> str:
    return f"{{{TEI}}}{tag}"


def local(tag) -> str:
    return tag.rsplit("}", 1)[-1] if isinstance(tag, str) else ""


# ------------------------------------------------------------------ fetching


def fetch(repo: str, commit: str, path: str, offline: bool) -> bytes:
    """Fetch a file from a pinned GitHub commit, caching it on disk."""
    cached = CACHE / repo.replace("/", "_") / commit / path
    if cached.exists():
        return cached.read_bytes()
    if offline:
        raise RuntimeError(f"not in cache (offline): {path}")
    url = raw_url(repo, commit, path)
    req = urllib.request.Request(url, headers={"User-Agent": "chilimigras-archive-importer"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                body = resp.read()
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise RuntimeError(f"not found: {url}") from None
            err = e
        except (urllib.error.URLError, TimeoutError) as e:
            err = e
        time.sleep(2 * (attempt + 1))
    else:
        raise RuntimeError(f"failed to fetch {url}: {err}")
    cached.parent.mkdir(parents=True, exist_ok=True)
    cached.write_bytes(body)
    return body


def raw_url(repo: str, commit: str, path: str) -> str:
    return f"https://raw.githubusercontent.com/{repo}/{commit}/{path}"


# ------------------------------------------------------------------ CTS metadata


@dataclass
class VersionMeta:
    urn: str
    kind: str  # "edition" | "translation"
    language: str
    label: str
    description: str


def parse_work_cts(xml: bytes) -> dict[str, VersionMeta]:
    """Map version id (e.g. 'perseus-grc2') -> metadata, from a work's __cts__.xml."""
    root = ET.fromstring(xml)
    out = {}
    for kind in ("edition", "translation"):
        for el in root.findall(f"ti:{kind}", NS):
            urn = el.get("urn", "")
            label = el.find("ti:label", NS)
            desc = el.find("ti:description", NS)
            out[urn.rsplit(".", 1)[-1]] = VersionMeta(
                urn=urn,
                kind=kind,
                # Not every file states its language; the version id does (perseus-lat2).
                language=el.get(XML_LANG) or lang_from_id(urn),
                label=squash(label.text if label is not None else ""),
                description=squash(desc.text if desc is not None else ""),
            )
    return out


def lang_from_id(urn: str) -> str:
    m = re.search(r"-(grc|lat|eng)\d*$", urn)
    return m.group(1) if m else ""


def squash(s: str | None) -> str:
    return " ".join((s or "").split())


# ------------------------------------------------------------------ citation scheme


@dataclass
class Step:
    descendant: bool  # "//" axis rather than "/"
    tag: str  # local TEI element name
    cite: bool  # this step carries a citation level (@n='$k')
    filters: dict[str, str]  # other fixed attribute conditions


def citation_scheme(root: ET.Element) -> tuple[list[str], list[Step]] | None:
    """Read the deepest CTS citation pattern from the TEI header.

    Returns (level names outer→inner, traversal steps below <body>), or None if the
    file has no usable CTS refsDecl.
    """
    patterns = []
    for rd in root.iter(t("refsDecl")):
        if rd.get("n") != "CTS":
            continue
        for cp in rd.findall("tei:cRefPattern", NS):
            # Some files backslash-escape the quotes inside the pattern.
            rp = cp.get("replacementPattern", "").replace("\\'", "'").replace('\\"', '"')
            depth = len(re.findall(r"\$\d", rp))
            if depth:
                patterns.append((depth, cp.get("n") or f"level{depth}", rp))
    if not patterns:
        return None
    patterns.sort()
    names = [n for _, n, _ in patterns]
    m = re.search(r"#xpath\((.*)\)\s*$", patterns[-1][2])
    if not m:
        return None
    xpath = m.group(1)
    body_at = xpath.find("tei:body")
    if body_at < 0:
        return None
    rest = xpath[body_at + len("tei:body") :]
    steps = []
    for axis, step in re.findall(r"(//|/)([^/]+)", rest):
        tag = step.split("[", 1)[0].split(":", 1)[-1]
        pred = step[len(step.split("[", 1)[0]) :]
        cite = bool(re.search(r"@n\s*=\s*['\"]\$\d+['\"]", pred))
        filters = {
            a: v for a, v in re.findall(r"@([\w:]+)\s*=\s*['\"]([^'\"$]+)['\"]", pred) if a != "n"
        }
        steps.append(Step(axis == "//", tag, cite, filters))
    if sum(s.cite for s in steps) != len(names):
        # Level names and pattern disagree; fall back to generic names.
        names = [f"level{i + 1}" for i in range(sum(s.cite for s in steps))]
    return names, steps


def walk_steps(el: ET.Element, steps: list[Step], ref: list[str]):
    """Yield (ref parts, leaf element) by following the CTS pattern's steps."""
    if not steps:
        yield ref, el
        return
    step, rest = steps[0], steps[1:]
    candidates = el.iter(t(step.tag)) if step.descendant else el.findall(t(step.tag))
    for child in candidates:
        if child is el:
            continue
        if any(child.get(a) != v for a, v in step.filters.items()):
            continue
        if step.cite:
            n = child.get("n")
            if not n:
                continue
            yield from walk_steps(child, rest, ref + [n.strip()])
        else:
            yield from walk_steps(child, rest, ref)


def walk_textparts(el: ET.Element, ref: list[str], names: list[str], notes: list[str]):
    """Fallback for files without a CTS pattern: nested textpart divs carrying @n."""
    divs = [c for c in el if local(c.tag) == "div"]
    kids = [c for c in divs if c.get("n") and c.get("type") in ("textpart", None)]
    wrappers = [c for c in divs if not c.get("n") or c.get("type") in ("edition", "translation")]
    if not kids and wrappers:
        # Unnumbered wrapper divs (the edition/translation div, unnumbered scenes): look inside.
        for w in wrappers:
            yield from walk_textparts(w, ref, names, notes)
        return
    if not kids:
        # Leaf textpart; if it contains numbered verse lines, cite by line.
        lines = [l for l in el.iter(t("l")) if l.get("n")]
        if lines and ref:
            if len(names) == len(ref):
                names.append("line")
            for l in lines:
                yield ref + [l.get("n").strip()], l
        elif ref:
            yield ref, el
        return
    used: list[str] = []
    for c in kids:
        if len(names) == len(ref):
            names.append(c.get("subtype") or f"level{len(ref) + 1}")
        n = c.get("n").strip()
        if n in used and all(u.isdigit() for u in used):
            # Source error: a numbered division repeats (e.g. book 3 labelled "1").
            fixed = str(max(map(int, used)) + 1)
            notes.append(f"renumbered repeated {c.get('subtype') or 'div'} {n!r} → {fixed!r}")
            n = fixed
        used.append(n)
        yield from walk_textparts(c, ref + [n], names, notes)


# ------------------------------------------------------------------ text extraction


class PartBuilder:
    """Accumulates text into parts, starting a new part at speakers and markers."""

    def __init__(self, speaker: str | None):
        self.parts: list[dict] = []
        self.buf: list[str] = []
        self.speaker = speaker
        self.marks: list[dict] = []

    def write(self, s: str | None):
        if s:
            self.buf.append(s)

    def flush(self):
        text = clean("".join(self.buf))
        if text:
            part = {"text": text}
            if self.speaker:
                part["speaker"] = self.speaker
            if self.marks:
                part["marks"] = self.marks
            self.parts.append(part)
            self.marks = []
        self.buf = []

    def new_speaker(self, name: str):
        self.flush()
        self.speaker = name

    def new_mark(self, unit: str, n: str):
        self.flush()
        self.marks.append({"unit": unit, "n": n})


# Source XML line breaks are just formatting; real breaks are written as these markers.
LINE = "\ue000"  # end of a verse line
PARA = "\ue001"  # paragraph boundary


def clean(s: str) -> str:
    """Normalize whitespace; turn LINE/PARA markers into "\\n" and "\\n\\n"."""
    s = re.sub(r"\s+", " ", s.replace("\u00a0", " "))
    paras = []
    for p in s.split(PARA):
        lines = [line.strip() for line in p.split(LINE)]
        p = "\n".join(line for line in lines if line)
        if p:
            paras.append(p)
    return "\n\n".join(paras)


def render(el: ET.Element, pb: PartBuilder, top: bool = False):
    name = local(el.tag)
    if not top:
        if name in SKIP:
            pb.write(el.tail)
            return
        if name == "speaker":
            pb.new_speaker(squash("".join(el.itertext())))
            pb.write(el.tail)
            return
        if name == "milestone":
            unit, n = el.get("unit", ""), el.get("n")
            if unit in MARK_UNITS and n:
                pb.new_mark(unit, n.strip())
            pb.write(el.tail)
            return
        if name == "gap":
            pb.write(" … ")
            pb.write(el.tail)
            return
        if name == "lb":
            pb.write(" ")
            pb.write(el.tail)
            return
        if name == "p":
            pb.write(PARA)
    pb.write(el.text)
    # Perseus tags some place names with a gazetteer gloss, e.g.
    # <name type="place"><reg>Bodrum [27.466,37.5] (inhabited place), …</reg>
    # <placeName>Halicarnassus</placeName></name>. The <reg> is editorial;
    # keep only the translator's word. (<reg> elsewhere is real text.) The
    # indentation between those children would leave "Halicarnassus , so",
    # so whitespace-only tails inside a glossed name are dropped too.
    glossed = name in GLOSSED and any(local(c.tag) == "reg" for c in el)
    for child in el:
        if glossed and local(child.tag) == "reg":
            pb.write(child.tail)
            continue
        if glossed and not (child.tail or "").strip():
            tail, child.tail = child.tail, None
            render(child, pb)
            child.tail = tail
            continue
        render(child, pb)
    if not top:
        if name == "l":
            pb.write(LINE)
        elif name == "p":
            pb.write(PARA)
        pb.write(el.tail)


def speaker_of(el: ET.Element, parents: dict) -> str | None:
    p = parents.get(el)
    while p is not None:
        if local(p.tag) == "sp":
            sp = p.find("tei:speaker", NS)
            return squash("".join(sp.itertext())) if sp is not None else None
        p = parents.get(p)
    return None


# ------------------------------------------------------------------ version parsing


@dataclass
class ParsedVersion:
    citation: list[str]
    passages: list[dict]
    method: str
    duplicates: int
    notes: list[str]


def parse_version(xml: bytes) -> ParsedVersion:
    root = ET.fromstring(xml)
    body = root.find(".//tei:text/tei:body", NS)
    if body is None:
        raise RuntimeError("no <body> in TEI file")
    parents = {c: p for p in root.iter() for c in p}

    scheme = citation_scheme(root)
    leaves = []
    notes: list[str] = []
    if scheme:
        names, steps = scheme
        leaves = list(walk_steps(body, steps, []))
        method = "cts-pattern"
        if any(len(r) != len(names) for r, _ in leaves):
            leaves = []  # pattern didn't match the file's real structure
    if not leaves:
        names = []
        leaves = list(walk_textparts(body, [], names, notes))
        method = "textpart-divs"
    if not leaves:
        raise RuntimeError("could not find any citable passages")

    passages, seen, dupes = [], {}, 0
    for ref_parts, el in leaves:
        pb = PartBuilder(speaker_of(el, parents))
        render(el, pb, top=True)
        pb.flush()
        if not pb.parts:
            continue
        ref = ".".join(ref_parts)
        if ref in seen:
            # Same citation appears twice (split lines, editorial repeats): merge.
            dupes += 1
            seen[ref]["parts"].extend(pb.parts)
            continue
        passage = {"ref": ref, "parts": pb.parts}
        seen[ref] = passage
        passages.append(passage)
    if method == "textpart-divs":
        passages, names, more = split_by_marks(passages, names)
        dupes += more
    return ParsedVersion(names, passages, method, dupes, notes)


def split_by_marks(passages: list[dict], names: list[str]) -> tuple[list[dict], list[str], int]:
    """Split coarse passages at section (or chapter) milestones inside them.

    Used when a file has no usable citation pattern and only its outer divisions
    (e.g. books) are divs, with sections marked by <milestone> inside the prose.
    """
    units = {m["unit"] for ps in passages for p in ps["parts"] for m in p.get("marks", [])}
    unit = next((u for u in ("section", "chapter") if u in units), None)
    if not unit:
        return passages, names, 0
    out: list[dict] = []
    seen: dict[str, dict] = {}
    dupes = 0

    def start(ref: str) -> dict:
        nonlocal dupes
        if ref in seen:
            dupes += 1
            return seen[ref]
        seen[ref] = {"ref": ref, "parts": []}
        out.append(seen[ref])
        return seen[ref]

    for ps in passages:
        cur = None
        for part in ps["parts"]:
            hit = next((m for m in part.get("marks", []) if m["unit"] == unit), None)
            if hit:
                cur = start(f"{ps['ref']}.{hit['n']}" if ps["ref"] else hit["n"])
                rest = [m for m in part["marks"] if m is not hit]
                part = {k: v for k, v in part.items() if k != "marks"}
                if rest:
                    part["marks"] = rest
            elif cur is None:
                cur = start(ps["ref"])  # text before the first marker
            cur["parts"].append(part)
    return out, names + [unit], dupes


# ------------------------------------------------------------------ rights


def rights_for(work: dict, meta: VersionMeta) -> tuple[dict, list[str]]:
    """Public-domain status of the translation, plus any warnings."""
    warnings = []
    year = work["translation_year"]
    years = [int(y) for y in re.findall(r"\b(1[4-9]\d\d)\b", meta.description)]
    if years and years[0] != year:
        warnings.append(
            f"catalog says translation_year={year}; Perseus description starts with "
            f"{years[0]} ({meta.description[:90]}…)"
        )
    if year < PD_CUTOFF:
        rights = {
            "status": "public-domain-us",
            "basis": f"translation first published {year}, more than 95 years ago",
        }
    else:
        rights = {"status": "review", "basis": f"translation published {year}; check copyright"}
        warnings.append(f"translation year {year} is not before {PD_CUTOFF}: needs rights review")
    return rights, warnings


# ------------------------------------------------------------------ main


def work_path(urn: str) -> tuple[str, str, str]:
    """'urn:cts:greekLit:tlg0059.tlg002' -> ('greekLit', 'tlg0059', 'tlg002')."""
    m = re.fullmatch(r"urn:cts:(\w+):([\w]+)\.([\w]+)", urn)
    if not m:
        raise ValueError(f"bad work URN: {urn}")
    return m.group(1), m.group(2), m.group(3)


def word_count(passages: list[dict]) -> int:
    return sum(len(p["text"].split()) for ps in passages for p in ps["parts"])


def import_work(work: dict, cat: dict, offline: bool) -> tuple[dict, list[str]]:
    collection, group, wk = work_path(work["urn"])
    repo_cfg = cat["source"]["repos"][collection]
    repo, commit = repo_cfg["repo"], repo_cfg["commit"]
    base = f"data/{group}/{wk}"

    versions_meta = parse_work_cts(fetch(repo, commit, f"{base}/__cts__.xml", offline))
    editions = [k for k, v in versions_meta.items() if v.kind == "edition"]
    edition_id = work.get("edition") or (editions[0] if editions else None)
    trans_id = work["translation"]
    if not edition_id or edition_id not in versions_meta:
        raise RuntimeError(f"no original-language edition found (have {list(versions_meta)})")
    if trans_id not in versions_meta:
        raise RuntimeError(f"translation {trans_id} not listed (have {list(versions_meta)})")

    warnings: list[str] = []
    versions = {}
    for role, vid in (("original", edition_id), ("translation", trans_id)):
        meta = versions_meta[vid]
        path = f"{base}/{group}.{wk}.{vid}.xml"
        parsed = parse_version(fetch(repo, commit, path, offline))
        v = {
            "urn": meta.urn,
            "language": meta.language,
            "label": meta.label,
            "description": meta.description,
            "citation": parsed.citation,
            "url": raw_url(repo, commit, path),
            "passages": parsed.passages,
        }
        if role == "translation":
            rights, w = rights_for(work, meta)
            warnings += w
            v = {
                **{k: v[k] for k in ("urn", "language", "label", "description")},
                "translator": work["translator"],
                "translation_year": work["translation_year"],
                "rights": rights,
                **{k: v[k] for k in ("citation", "url", "passages")},
            }
        warnings += [f"{role}: {n}" for n in parsed.notes]
        if parsed.duplicates:
            warnings.append(f"{role}: merged {parsed.duplicates} duplicate refs")
        if parsed.method != "cts-pattern":
            warnings.append(f"{role}: no CTS citation pattern, used {parsed.method}")
        versions[role] = v

    author = cat["authors"][work["author"]]
    doc = {
        "schema": SCHEMA,
        "id": f"{work['author']}/{work['slug']}",
        "urn": work["urn"],
        "title": work["title"],
        "author": {"id": work["author"], "name": author["name"], "dates": author.get("dates")},
        **{k: work[k] for k in ("tradition", "era", "year", "composed", "genre", "subjects", "stages")},
        "synopsis": work.get("synopsis"),
        "versions": versions,
        "source": {
            "license": cat["source"]["license"],
            "attribution": cat["source"]["attribution"],
            "repo": repo,
            "commit": commit,
        },
    }
    return doc, warnings


def catalog_entry(doc: dict) -> dict:
    """Metadata-only summary of a work for data/catalog.json."""
    entry = {k: v for k, v in doc.items() if k not in ("versions", "source", "schema")}
    entry["versions"] = {
        role: {
            "urn": v["urn"],
            "language": v["language"],
            "citation": v["citation"],
            "passages": len(v["passages"]),
            "words": word_count(v["passages"]),
            **({"translator": v["translator"], "rights": v["rights"]["status"]} if role == "translation" else {}),
        }
        for role, v in doc["versions"].items()
    }
    return entry


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("only", nargs="*", help="work ids to import, e.g. plato/apology")
    ap.add_argument("--offline", action="store_true", help="use cached downloads only")
    ap.add_argument("--out", type=Path, default=OUT, help="output directory (default: data/)")
    args = ap.parse_args()

    cat = tomllib.loads(CATALOG.read_text(encoding="utf-8"))
    works = cat["work"]
    if args.only:
        wanted = set(args.only)
        works = [w for w in works if f"{w['author']}/{w['slug']}" in wanted]
        missing = wanted - {f"{w['author']}/{w['slug']}" for w in works}
        if missing:
            print(f"unknown work ids: {', '.join(sorted(missing))}", file=sys.stderr)
            return 2

    texts_dir = args.out / "texts"
    failures = 0
    for w in works:
        wid = f"{w['author']}/{w['slug']}"
        try:
            doc, warnings = import_work(w, cat, args.offline)
        except Exception as e:  # report and keep going
            failures += 1
            print(f"FAIL  {wid}: {e}", file=sys.stderr)
            continue
        dest = texts_dir / w["author"] / f"{w['slug']}.json"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        o, tr = doc["versions"]["original"], doc["versions"]["translation"]
        print(
            f"ok    {wid:34} {o['language']} {len(o['passages']):>6} by {'.'.join(o['citation']) or '?':16}"
            f" eng {len(tr['passages']):>5} by {'.'.join(tr['citation']) or '?'}"
        )
        for msg in warnings:
            print(f"      warning: {msg}")

    # Rebuild the catalog from every work file on disk, so partial runs keep it complete.
    entries = []
    for f in sorted(texts_dir.glob("*/*.json")):
        doc = json.loads(f.read_text(encoding="utf-8"))
        if doc.get("schema") == SCHEMA:
            entries.append(catalog_entry(doc))
    entries.sort(key=lambda e: (e["year"], e["author"]["name"], e["title"]))
    (args.out / "catalog.json").write_text(
        json.dumps(
            {"schema": SCHEMA, "generated": datetime.date.today().isoformat(), "works": entries},
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"\n{len(works) - failures}/{len(works)} imported; catalog has {len(entries)} works")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
