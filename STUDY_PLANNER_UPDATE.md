# Study Planner and Research Lab update

23 November 2026 (IST). This updates the existing terminal in place; the question dataset and research engines are retained.

## Changes by task

1. **Two views:** new visitors open the public `#planner`. The Study Planner / Research Lab tabs link to `#planner` and `#lab`, remember the last choice with guarded browser storage, and support keyboard navigation with ARIA tab state and focus restoration. Explicit deep links take precedence over the remembered choice.
2. **An immediate study answer:** a computed hero and ten ranked subject rows use the same canonical question records as the Lab. Rows show historical question share, an inline bar, and recent-versus-earlier comparisons. Evidence links apply matching subject, year and review filters in the Lab. One CSV action downloads the same priority figures.
3. **Preserved research:** the Lab retains its charts, filters, exports, question search, raw data links and methodology. First-use definitions explain technical terms. The former private dated planner remains available as `#study-plan`; its APIs, stored data and forms are unchanged, including the sign-in return destination.
4. **Startup and fallback:** dependencies load sequentially behind a skeleton and real static content. A build-time HTML snapshot provides four key statistics, the ranked list and CSV link with no JavaScript. Failed data or asset loading shows a retry state while retaining that static answer.
5. **Compatibility:** layouts were checked at 375, 768 and 1280 pixels. Keyboard tab switching, Ctrl+K, the skip link, the existing themes, matching evidence filters and a failed-load/retry recovery were checked.

## Data and assumptions

- Priority means recorded question frequency, not a forecast, personal diagnosis, marks weighting or prescribed study time.
- The full corpus contains **520 questions from eight annual papers, 2019–2026**, with ten canonical subjects. Planner figures are independent of a visitor's existing Lab filters.
- General Aptitude has **80 questions: 15.4%** when displayed to one decimal place. The three most frequent subjects have **205 questions: 39.4%**. Calculations and CSV retain unrounded shares.
- Trends compare mean annual question shares for **2019–2022** with **2023–2026**, retaining zero-count subject years. Missing comparisons remain unavailable rather than being invented.
- Research Lab continues to use the existing `#lab` workspace, with the research overview and every other research tool still reachable through navigation.

## Files changed

| Area | Files |
| --- | --- |
| Routing and startup | `src/app/bootstrap.js`, `src/app/routes.js`, `src/app/startup.js` |
| Priority calculation | `src/domains/study-priorities.mjs` |
| Feature integration | `src/features/index.mjs`, `src/features/personal.mjs`, `src/features/study-planner.mjs`, `src/features/study-planner.css` |
| Shared shell | `src/ui/index.html`, `src/ui/research-workspace.js` |
| Build and render harness | `scripts/build-study-snapshot.mjs`, `scripts/build-frontend.mjs`, `scripts/package-hosting.py`, `scripts/research-render-fixture.mjs` |
| Tests | `tests/backend.http.test.mjs`, `tests/feature-host.test.mjs`, `tests/feature-service-flow.test.mjs`, `tests/navigation-workspaces.test.mjs`, `tests/personal-ui.test.mjs`, `tests/planner-startup.test.mjs`, `tests/research-ui-regression.cjs`, `tests/study-planner-ui.test.mjs`, `tests/study-priorities.test.mjs`, `tests/ui-foundation.test.mjs` |
| Handoff | `STUDY_PLANNER_UPDATE.md` |

Generated `dist/` interface bundles and `public/` outputs are rebuilt, rather than committed. The required legacy analytical assets in `dist/` remain source inputs.

## Verification and how to test

Use Node 24 from the repository root:

```sh
npm ci
npm run verify
```

The portable build passed **297 tests** and the hosted build passed **290 tests**, plus the retained research regression suites, including 2,051 exact topic/cohort comparisons. Normal browser checks reported no console errors. A deliberate failed request produced the expected 503 and recovered through Retry.

For manual review, open a fresh browser storage context without a fragment and confirm the hero and ten rows appear. Switch to Research Lab with arrow keys, check the selected tab and focus, and use Ctrl+K. From a subject row, select See the evidence: Engineering Mathematics must show **71 of 520** over the full 2019–2026 scope. Download the CSV and compare its values. Repeat at 375, 768 and 1280 pixels and switch themes.

The native browser's JavaScript-disabled setting was unavailable to the browser tool. The no-JavaScript content was instead verified with a scriptless fixture of the generated HTML, showing the four statistics, list and CSV link; build tests also verify the generated values and asset links. No research feature or dataset was removed, and no new heavy dependency was added.
