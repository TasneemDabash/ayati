# AYATI | آياتي

AYATI is a free, Arabic-first Quran study application. It provides the complete Hafs Quran, verse-by-verse streaming recitation, five memorization modes, eight educational games, spaced review, local progress, and printable certificates. The production site is a static React application with hash-based routing. Accounts, analytics, paid services, and a backend are unnecessary.

[Open the live application](https://tasneemdabash.github.io/ayati/) · [Verified GitHub Pages build](https://github.com/TasneemDabash/ayati/actions/runs/49497344253)

## Run locally

Use Node.js 24 LTS and npm. The production build copies the verified text and fonts and generates a versioned service worker. Use a local HTTP server so the browser can load the data and run the PWA.

```sh
npm ci
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Serve the build with `npm run preview`. The output directory is `dist/`. Production uses relative asset URLs and can be hosted at a domain root or any static subpath. GitHub Pages is built and published by `.github/workflows/pages.yml`.

The `tests/e2e/live.spec.ts` check streams real provider audio when `AYATI_VERIFY_AUDIO=1` is set. The offline and audio-retry tests use a local silent WAV fixture for deterministic behavior. Set `AYATI_BASE_URL` to test an existing static deployment and `AYATI_BROWSER` to use an existing Chrome executable.

## Data and progress

The Quran files in `public/data/` are unmodified Tanzil downloads. The build checks their SHA-256 digests. The tests check the 114 Surahs, 6,236 numbered Ayahs, 30 Juz, all source IDs and all displayed source strings, and all game/difficulty combinations across all Surahs. See [sources and licensing](THIRD_PARTY_NOTICES.md).

Learner profiles are stored locally in the current browser under a versioned schema. Export a JSON backup before clearing browser data. Import creates a separate local profile. Memorization is self-reported. Quiz answers, points, and review schedules are derived from activities recorded in this browser. The application never requests the microphone.

## Optional Tajweed practice

Open Tajweed from the navigation or from the reader. The lesson marks Hafs rules using the existing unmodified verse. Optional audio practice checks specific cues for ikhfa and ghunnah using a short excerpt of Al-Ma'idah 5:109. The model and WASM runtime load after an explicit analysis request. The selected audio and results stay in the page's memory.

The phonetic reference was verified against Quran Transcript and the pinned HisnLabs rule engine. A local check used the 159 human-annotated [QDAT benchmark](https://huggingface.co/datasets/obadx/qdat_bench) examples for this excerpt. The conservative audio checks flagged 7 of the 94 missing-ikhfa examples and 9 of the 41 short-ghunnah examples. Neither check flagged an example labeled correct for that rule in this benchmark. These figures apply to this excerpt and dataset. The upstream model also uses the benchmark for evaluation. Other responses offer replay at a located point or report uncertainty.

Set `AYATI_TAJWEED_WAV` to a permitted local recording of the exercise to run the real browser inference check. Set `AYATI_TAJWEED_EXPECT` to text expected in the feedback to verify a specific notice. See [the third-party notices](THIRD_PARTY_NOTICES.md).

## Source layout

- `src/quran.ts`: lossless Quran source parser, lookup and comparison.
- `src/questions.ts`: seeded question generation, authentic spans and scoring.
- `src/progress.ts`, `src/storage.ts`, `src/awards.ts`: study state, scheduling, backup validation and certificates.
- `src/audio.tsx`: one shared player with playback sequencing, retries and rate control.
- `src/pages/`: Arabic RTL reading, memorization, games, revision, progress and privacy pages.
- `scripts/`: source integrity checks and build-time service worker generation.
- `tests/`: deterministic data and game tests, browser journeys and accessibility checks.
