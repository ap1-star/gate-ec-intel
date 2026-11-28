# Study Planner dataset audit

Canonical input: `dist/research-data.js`. Dataset version: `4.0-quality-release-candidate`; supplied generated date: 2026-11-12.
SHA-256: `8384bb23168535decf71ca5d7778c9b2efc8f61a84a517e1480659cbf258dcc4`. Re-run `node scripts/audit-study-dataset.mjs`; no network access or UI changes are required.

The current corpus has **520 questions**, **800 marks**, **8 annual papers** (2019–2026), **10 subjects** and **59 topic families**.

## Field coverage

| Field | Present | Missing | Valid | Distinct values |
| --- | ---: | ---: | ---: | ---: |
| id | 520 | 0 | 520 | 520 |
| stem | 520 | 0 | 520 | 456 |
| question_text | 0 | 520 | 0 | 0 |
| questionText | 0 | 520 | 0 | 0 |
| options | 520 | 0 | 520 | 1 |
| marks | 520 | 0 | 520 | 2 |
| subject | 520 | 0 | 520 | 10 |
| topic | 520 | 0 | 520 | 224 |
| microtopic | 520 | 0 | 520 | 496 |
| topic_family | 520 | 0 | 520 | 59 |
| year | 520 | 0 | 520 | 8 |
| section | 520 | 0 | 520 | 2 |
| paper_order | 520 | 0 | 520 | 65 |
| official_number | 520 | 0 | 520 | 65 |
| type | 520 | 0 | 520 | 3 |
| paper | 0 | 520 | 0 | 0 |
| set | 0 | 520 | 0 | 0 |
| paper_id | 0 | 520 | 0 | 0 |
| paper_set | 0 | 520 | 0 | 0 |

Marks distribution: 1-mark: 240; 2-mark: 280. Question types: MCQ: 315; MSQ: 50; NAT: 155.

## Question identity and actual text

Question IDs: 520/520 nonblank strings, 520 distinct values, 0 duplicated ID values. 520 records can be addressed uniquely by ID.

The public question-text field is `stem`: it is populated on 520 records, but 520 records contain source-link notices instead of question wording. **Non-placeholder question-text candidates: 0/520.**

| Candidate text field | Nonblank strings | Source-link notices | Other text candidates |
| --- | ---: | ---: | ---: |
| stem | 520 | 520 | 0 |
| question | 0 | 0 | 0 |
| text | 0 | 0 | 0 |
| question_text | 0 | 0 | 0 |
| questionText | 0 | 0 | 0 |
| full_text | 0 | 0 | 0 |
| fullText | 0 | 0 | 0 |

Empty option objects: 520/520. Certified complete transcriptions: 0/520. The stored public text policy is retained in the JSON report; this audit does not add or redistribute question wording.

**Identifiable metadata/source views:** 520. **Unique-ID records with actual text candidates:** 0. Do not report these as the same kind of inspectable question.

Valid HTTP(S) official source links: 520/520; valid links with a recorded positive PDF page: 520/520. A stored preview filename is not proof that its image is publicly available or licensed for redistribution.

### Link degradation

- **textUnavailable:** Keep an identifiable metadata/source view clearly labelled as such. Show the actual question ID, year, marks and tags plus a valid official-paper link; do not present a source-link notice, topic name or review rationale as question wording.
- **idMissingOrDuplicated:** Do not create an inspector ID or route from the row index, repeated notice text or guessed paper/set. Disable the ambiguous direct-record action; retain available cohort filters and a valid official-paper link.
- **sourceUnavailable:** If no safe official source URL is recorded, show Source link unavailable and retain available metadata; do not fabricate an outbound link.
- **bothIdAndTextUnavailable:** Do not advertise a complete question view. Retain aggregate/cohort evidence and any independently valid official-paper link.

Text classification identifies the known public source-notice template. Any other nonblank body is only a text candidate, not a certification that equations, figures, options or full wording are complete.

## Marks per subject per year

| Subject | 2019 | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 | Total | Share of all marks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Analog Circuits | 9 | 11 | 9 | 11 | 10 | 10 | 13 | 12 | 85 | 10.625% |
| Communications | 10 | 9 | 16 | 12 | 7 | 10 | 12 | 10 | 86 | 10.75% |
| Control Systems | 10 | 10 | 6 | 8 | 9 | 8 | 10 | 7 | 68 | 8.5% |
| Digital Circuits | 10 | 11 | 9 | 8 | 6 | 11 | 9 | 13 | 77 | 9.625% |
| Electromagnetics | 9 | 8 | 8 | 4 | 11 | 6 | 8 | 7 | 61 | 7.625% |
| Electronic Devices | 11 | 10 | 6 | 10 | 7 | 12 | 7 | 7 | 70 | 8.75% |
| Engineering Mathematics | 13 | 13 | 13 | 16 | 13 | 12 | 13 | 9 | 102 | 12.75% |
| General Aptitude | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 15 | 120 | 15% |
| Networks | 5 | 5 | 10 | 9 | 8 | 6 | 6 | 7 | 56 | 7% |
| Signals and Systems | 8 | 8 | 8 | 7 | 14 | 10 | 7 | 13 | 75 | 9.375% |
| TOTAL | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 800 | 100% |

All subject/year aggregate crosschecks against the existing Lab's stored subject_stats and year_stats match.

## Core ranking and three-year trend

Share denominator: all 800 recorded marks, including common sections. Trend compares 2019, 2020, 2021 with 2024, 2025, 2026. Each period uses its own observed total marks; no year values are invented.

| Core rank | Subject | Marks | All-marks share | Change (percentage points) |
| ---: | --- | ---: | ---: | ---: |
| 1 | Communications | 86 | 10.75% | -1 |
| 2 | Analog Circuits | 85 | 10.625% | 2 |
| 3 | Digital Circuits | 77 | 9.625% | 1 |
| 4 | Signals and Systems | 75 | 9.375% | 2 |
| 5 | Electronic Devices | 70 | 8.75% | -0.333333 |
| 6 | Control Systems | 68 | 8.5% | -0.333333 |
| 7 | Electromagnetics | 61 | 7.625% | -1.333333 |
| 8 | Networks | 56 | 7% | -0.333333 |

The top three core subjects (Communications, Analog Circuits, Digital Circuits) carry 248 of 800 marks (31%).

## Review evidence and limitations

Stored reviewed flags: 520/520; stored source-visual-review flags: 520/520; explicit marks-specific official comparison metadata: 390/520.

Records without that marks-specific metadata: 2022: 65; 2023: 65. Absence of a flag is not proof that a value is wrong.

Stored quality states: no_open_flagged_issue: 300; requires_review: 220. Candidate-response records with positive sample size: 0.

- A populated stem is not proof of question-text availability. Public source-link notices are classified separately; non-placeholder text is only a candidate and still needs transcription/source review. Microtopics and review rationales must not be substituted for the actual question wording.
- An ID-based metadata inspector and a full-question-text view are different capabilities. Require a nonblank unique ID for a direct-record action; additionally require actual non-placeholder wording before labelling a view as full question text. Follow the recorded degradation policy when either is missing.
- Paper/set is not an explicit per-question field. The dataset has one official source URL per recorded year; section and question number are recorded. Do not infer or invent additional sets from filenames.
- Marks and topic labels are present on every current question; presence is separate from independent verification. Marks-specific official-comparison metadata is absent on some reviewed records, as counted above.
- Subject/topic labels were reviewed using AI semantic and official-source comparison. This audit computes stored values; it does not independently solve questions, re-open official PDFs or certify full transcriptions.
- Stored quality flags can still require review. Preserve those flags and source links when displaying aggregates; do not translate a complete schema into a claim of complete data integrity.
- Use the existing versioned topic_family labels for comparable topic groups across years; preserve the original reviewed topic and microtopic for evidence. Do not create new topic aliases silently.
- Empirical solve-time, difficulty and candidate-response measurements are unavailable. Legacy uncalibrated time/IRT estimates must not be used as effort data.
- If any record has missing/invalid marks in a future corpus, do not impute one or two marks or mix partial marks with complete counts: make the affected comparison unavailable or fall back consistently to question counts with a visible marks-data-unavailable label.
- If topic data is missing, show Topic data not available yet (or an explicitly untagged bucket for partial coverage) rather than invent a topic. If fewer than six distinct years exist, the non-overlapping three-year trend is unavailable.
- Share denominators include the common sections. Common sections remain visible separately from core-subject priority. Historical shares are not forecasts of future papers.

## Official source manifest

- 2019: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2019/ec_2019.pdf); source SHA-256 `73c7b52338e5e1eb568639d6305df1a95b884f144230c1596d5b869bf00f6daa`.
- 2020: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2020/ec_2020.pdf); source SHA-256 `f6b51c7f9f433cd7eaaeb276e66abe5b9e9b2e7b8b14034d551515b6d6e7de2d`.
- 2021: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2021/ec_2021.pdf); source SHA-256 `cab9167225d3c92c96e7397bce53f3ebdc0f39a64c9740996a166e9913ff415c`.
- 2022: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2022/ec_2022.pdf); source SHA-256 `890d52a60173aee6a8a5e01fc057ccf53bc1969e47324a25b219825dee2b709d`.
- 2023: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2023/ec_2023.pdf); source SHA-256 `38bf51bcd3ab44ddc8febcc39ebc5f09641cf28a045a33492da17fbb52e8d970`.
- 2024: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2024/EC24S7.pdf); source SHA-256 `4f7f4b0af084b3b6a1c2aa9a844515722dfa63ae61e02a583e90917933b2bde8`.
- 2025: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2025/EC2025.pdf); source SHA-256 `fe940ace98711b8cb21505fa265044b23b382e649f427d2aea933696a67932ef`.
- 2026: [Official question paper](https://gate2026.iitg.ac.in/doc/download/2026/QPs/EC.pdf); source SHA-256 `ba2ca8d147480695485cea9411020d5f7b6ff5766529bd8f95b6a0b850ca0773`.
