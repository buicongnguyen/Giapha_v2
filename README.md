# Giapha v2 — Family Tree & Heritage

Giapha v2 is a local-first family tree and heritage workspace. It keeps the
living-family "state tracker" of v1 and adds the genealogy features that real
family-history apps (MyHeritage, Ancestry, FamilySearch, RootsMagic, Gramps)
are built around — most importantly **GEDCOM import/export**, a **relationship
calculator**, and dedicated **pedigree** and **descendant** charts.

> v2 is a separate app from the original [Giapha](https://github.com/buicongnguyen/Giapha)
> and deploys independently. Nothing here changes v1.

**Live:** https://buicongnguyen.github.io/Giapha_v2/

## What's new in v2

| Area | v1 | v2 |
| --- | --- | --- |
| Interoperability | JSON only | **GEDCOM 5.5.1 import/export** + JSON |
| Charts | One flat tree | **Tree**, **Ancestors (pedigree)**, **Descendants** views |
| Navigation | Zoom buttons | **Drag‑to‑pan**, Ctrl+scroll zoom, click‑to‑focus |
| Kinship | — | **Relationship calculator** (e.g. *"first cousin once removed"*) |
| Insight | Metric strip | **Statistics dashboard** (generations, surnames, places, lifespans) |
| Sharing | — | **Export any chart as PNG** |
| Presentation | Light only | **Dark mode**, **photo avatars**, **upcoming birthdays** |

## Feature list

- **GEDCOM 5.5.1 import & export** — round-trips individuals, families
  (`HUSB`/`WIFE`/`CHIL`), names, sexes, birth/death dates and places, occupation,
  residence, notes, and photo objects. Drop in a `.ged` from any major app.
- **Relationship calculator** — finds the nearest common ancestor between any two
  people and names the exact kinship (parent, sibling, aunt/uncle, niece/nephew,
  Nth cousin M times removed, grandparent chains, partners).
- **Pedigree (ancestors) chart** — classic right-growing binary ancestor chart for
  the focused person, up to five generations.
- **Descendants chart** — tidy top-down descendant tree from the focused person.
- **Interactive tree** — drag to pan, Ctrl+scroll or buttons to zoom, fit-to-view,
  and click any node to focus it everywhere.
- **Statistics dashboard** — totals, living/deceased, generation depth, birth-year
  span, average lifespan and living age, surname/place/gender distributions.
- **Export charts as PNG** — every chart view has a one-click PNG download.
- **Dark mode** with persisted preference, **photo avatars** (with initials
  fallback), and an **upcoming-birthdays** panel for living relatives.
- Carried over from v1: editable profiles, add parent/partner/child, dated
  timeline, source ledger, memories, the data-quality "problem spotter",
  privacy-safe public export, and localStorage persistence — no backend.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build          # type-check + production bundle
npm run build:pages    # bundle for GitHub Pages (base = /Giapha_v2/)
```

## Tech

React 19 · TypeScript · Vite 7 · SVG charts · lucide-react icons.
No backend; all data lives in the browser and in the files you import/export.

## Research

The feature direction was mined from current genealogy apps and best-practice
write-ups (GEDCOM standard, pedigree/descendant/relationship charts, interactive
pan-zoom trees). The original v1 plan is in `RESEARCH_AND_PLAN.md`; v2 implements
the items v1 deferred — GEDCOM, ancestor discovery, and fan/tree views.
