# Marks-based Study Planner update

28 November 2026 (IST). Existing application improved in place; Research Lab and its analytical source assets retained. Target: https://gate-ec-intel.onrender.com/. Publication uses GitHub only, as requested; no Render workspace, environment, service or permission was changed.

## Work completed

| Task | Change | Commit |
| --- | --- | --- |
| 1 | Data audit | [116dbb49](https://github.com/ap1-star/gate-ec-intel/commit/116dbb49ac80040bbfc9be49db5838e043963701) |
| 2 | Marks ranking | [132e6b3c](https://github.com/ap1-star/gate-ec-intel/commit/132e6b3c0d54f624f17c5295559940ce4dc62723) |
| 3 | Core insight and annual allocations | [76ccd4a0](https://github.com/ap1-star/gate-ec-intel/commit/76ccd4a02a9339bcf6ccc6f9e639129fb8379b5a) |
| 4 | Topic evidence | [ec1da060](https://github.com/ap1-star/gate-ec-intel/commit/ec1da060448771dfeb5df4c8c0d510a08c0e53cf) |
| 5 | Personalization | [856daa1b](https://github.com/ap1-star/gate-ec-intel/commit/856daa1b3bee56489df7de2428b81528f457eee9) |
| 6 | CSV parity | [ec82c10a](https://github.com/ap1-star/gate-ec-intel/commit/ec82c10a8c5ae0a5e5374f836fec3c9fa3e0cf12) |
| 7 | Methodology | [d764da48](https://github.com/ap1-star/gate-ec-intel/commit/d764da48f23aff7136a3ee340c0a6814164e19ec) |
| 8 | Loading, metadata, tap targets and final review | This document is part of the Task 8 commit. |

1. Reproducible data audit: `node scripts/audit-study-dataset.mjs` prints marks per subject per year and writes the schema audit, JSON and CSV under `research/study-planner/`. No UI changed in that commit.
2. Core EC subjects rank by allocated marks / all recorded marks. GA and Engineering Mathematics are separate common sections. Trends compare pooled shares in 2024–2026 with 2019–2021; all eight annual allocations remain visible.
3. Default first three: Communications (86 marks), Analog Circuits (85), Digital Circuits (77), together 248 of 800 marks (31%). Both largest risers, Analog and Signals and Systems, are named at +2 percentage points. Every value is computed; the hero follows the actual displayed order after personalization.
4. Native topic disclosures show up to five topics per core subject, subject-relative marks shares, recent questions and recorded paper frequency. All 39 displayed topic links were reconciled to real question cohorts. Missing tags and missing source identities are explicitly labelled.
5. Ten Strong/Average/Weak selectors work without login. A non-Average core selection activates share × trend factor × strength factor. Weak/Average/Strong weights are 1.3/1/0.7; trend factor is clamp(1 + change / 100, 0.8, 1.2). Common-only choices and weeks do not reorder core subjects. Preferences persist with guarded localStorage; Reset restores defaults. Weeks are context, not an effort estimate.
6. One CSV action exports the displayed core order, strengths and scores, followed by unranked common sections. Required nine columns are present, with ranking_basis, question_count and question_share added for explicit fallback context. The static CSV uses default Average settings. Values retain full precision.
7. A plain calculation guide is linked from Planner and Lab and included in the no-script snapshot. Original methodology, CSV/JSON exports and expert tools remain in place.
8. Initial HTML hides the unfinished shell before scripts arrive. Critical scripts preload but execute in their original sequence. Slow assets get a friendly message after three seconds; required files have a bounded 45-second timeout. Failure keeps the computed answer and Retry. Noncritical image/stylesheet failures no longer discard the workspace. SVG favicon, page title, canonical URL and Open Graph/Twitter text metadata are configured. Relevant controls have 44px targets; skip navigation clears the sticky header.

## Dataset and trust limits

- 520 unique questions, 800 allocated marks, eight recorded annual papers, 2019–2026. Each recorded year totals 100 marks. The original Lab aggregates reconcile exactly.
- All records contain numeric one- or two-mark values, year, subject, type, topic, topic family and microtopic. There are 59 subject/topic groups. No topic feature was skipped.
- Explicit paper/set ID fields are absent. Recent frequency describes recorded year/source PDFs; it does not claim complete coverage of all possible exam sets.
- Explicit per-question official-marks comparison metadata exists on 390 records; 2022–2023 lack that particular flag. AI-assisted/source-review metadata is not independent human certification. Review flags and source limitations remain in the audit.
- Allocated marks include marks-to-all questions to stay consistent with the Lab. Priority scores are chosen planning heuristics, not probabilities, difficulty ratings or predictions. No validated effort factor was introduced.
- If any retained marks become invalid or unavailable, every ranking uses question counts with a visible note. Missing marks stay blank in exports; partial marks never bias the ranking.

## Verification

Node 24.22.3: 334 tests passed, zero failed, plus retained research regressions including 2,051 topic/cohort comparisons and 520 inspectors. Baseline tests confirm unchanged datasets and analytical engines. A separate exhaustive check covered all 6,561 core-strength combinations and 27 common/weeks-only cases without modifying historical statistics.

Browser checks: 375, 768 and 1280px without horizontal document overflow; 44px visible controls; dark/light themes; arrow-key tabs; Ctrl+K; skip link; persistence, Reset and weeks blur; real CSV download matching displayed order; topic drilldown; Communications Lab evidence at 86 of 800 marks. Normal local-page console errors: zero. A simulated data failure retained the 31% snapshot and Retry restored the live list. A six-second data delay recovered with the static answer retained.

The browser tool could not toggle its JavaScript engine off. The generated HTML was tested through a script-free fixture with noscript styling active, including native topic disclosures, four statistics, methodology and CSV. The actual browser setting remains a manual verification step.

An application cannot paint its own message before a sleeping Render server sends HTML. The friendly message covers slow interactive assets after HTML arrives; host-level initial-response delay remains outside this code change.

## How to test

Use Node 24:

```sh
npm ci
npm run verify
npm run build
npm run dev
```

Open the printed local URL at `#planner`. Choose Communications → Strong: Analog becomes first and the first-three allocation becomes 237/800 marks. Reload, download the CSV, compare ranks and scores, then Reset. Expand Communications → Information Theory and Coding: 27 marks, 31.4% of the subject, eight recent questions in three recorded recent papers. Follow the question link. Check Lab evidence and every original research navigation/export. Test the three widths, themes, Ctrl+K and skip link. Disable JavaScript and reload to verify the generated static answer and CSV.

## Main changed files

- `scripts/audit-study-dataset.mjs`, `research/study-planner/*`
- `src/domains/study-priorities.mjs`, `study-presentation.mjs`, `study-personalization.mjs`, `study-export.mjs`
- `src/features/study-planner.mjs`, `study-planner.css`, `study-planner-topics.mjs`, `study-methodology.mjs`, `index.mjs`
- `scripts/build-study-snapshot.mjs`, `src/app/startup.js`, `src/ui/index.html`, `src/ui/research-workspace.js`
- Marks, topics, personalization, CSV, methodology, startup, metadata and UI regression tests under `tests/`.

Generated interface assets and hosting exports are rebuilt; they are not added to GitHub. Required legacy research assets remain source inputs. No new dependency was added. Historical handoffs describe earlier versions; this document describes the marks-based update.

