# Third-party notices

## Tanzil Quran Text and Quran Metadata

Both Quran text files are verbatim Tanzil XML downloads with the original copyright and use notices intact. Copyright © Tanzil Project. The embedded notice identifies text version 1.1 and the Creative Commons Attribution 3.0 license, subject to Tanzil's verbatim-only terms. See the [official download](https://tanzil.net/download/) and [text license](https://tanzil.net/docs/Text_License). The XML metadata retains its original Tanzil.info copyright and CC BY annotation. See [Tanzil metadata](https://tanzil.net/docs/quran_metadata).

| File | Version | Retrieval date (Asia/Hebron) | SHA-256 |
| --- | --- | --- | --- |
| [quran-uthmani.xml](https://tanzil.net/pub/download/index.php?quranType=uthmani&outType=xml&agree=true) | 1.1 | 2026-12-15 | `203f0f1bf3158b1e5be4ab9f8f6870e570aab6d9a626fe6192a70b75d4afe0fd` |
| [quran-simple.xml](https://tanzil.net/pub/download/index.php?quranType=simple-clean&outType=xml&agree=true) | 1.1 | 2026-12-15 | `140787b7c399b11d54bfa72c237075916084232efa8a4cddf704cc8a2a74b1fe` |
| [quran-data.xml](https://tanzil.net/res/text/metadata/quran-data.xml) | 1.0 | 2026-12-15 | `8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a` |

The app uses each original XML `text` field verbatim for verse display. It displays the separate `bismillah` field outside the numbering. Exercises reference verses and exact spans, visually mask positions, and present shuffled items as individual exercise cards. After submission, references link back to the intact source verse. The Simple (Clean) edition is used as a private comparison representation for Arabic text entry. Its spellings are accepted per aligned word only where canonical and comparison token counts agree. Only the Uthmani text is displayed.

## Quran Foundation recitations

AYATI streams Hafs from Asim recitations by Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary, Abdul Basit Abdus Samad, Muhammad Siddiq Al-Minshawi, and Abdurrahman As-Sudais. Alafasy streams from Quran Foundation's documented verse host. The other four use EveryAyah, which Quran Foundation operates. On 2026-12-15, the public EveryAyah directory for each of the five reciters listed all 6,236 verse identifiers. [Reciter directories](https://everyayah.com/data/). The app includes no recording files, API data exports, or provider credentials, and the service worker precaches only its own origin's application assets. Copyright in recordings remains with the applicable rights holders. The application uses Section 3.1's direct streaming provision and credits both Quran Foundation and the reciter. [Official audio URL documentation](https://api-docs.quran.foundation/docs/content_apis_versioned/4.0.0/recitation-audio-files/), [developer terms](https://api-docs.quran.foundation/legal/developer-terms/).

## Fonts and icons

- Cairo, SIL Open Font License 1.1. [Bundled license](public/fonts/Cairo-OFL.txt).
- Amiri Quran, SIL Open Font License 1.1. [Bundled license](public/fonts/AmiriQuran-OFL.txt).
- Lucide, ISC / MIT. [Project license](https://lucide.dev/license).
- The AYATI logo and decorative illustration are original to this project.

## Optional Tajweed practice

- [Ghunna 0.1.1](https://ghunna.com/) by Melissa Wiederrecht, MIT. AYATI uses the corpus-free core with its existing canonical Tanzil data. Rule annotations are displayed alongside the unchanged verse and its verse reference. See the [library license](public/tajweed-audio/GHUNNA-MIT.txt).
- [HisnLabs Tajweed v2](https://huggingface.co/Hisnlabs/tajweed-v2), Apache-2.0. The optional 16 kHz Hafs phoneme recognizer is the published INT8 ONNX export at revision `b3b0503d32b4d9a8a0447880b4564fd3e9d69c15`, with SHA-256 `79cca1a2fc7ef81e325a3071a5f26cfec69203ef2c63177549065cdc1022c373`. AYATI uses the phoneme head and produces its own conservative practice feedback. The upstream acknowledgments credit the Apache-2.0 Tarteel AI Whisper encoder and Quran Muaalem for its teacher labels. See the [model license](public/tajweed-audio/APACHE-2.0.txt).
- [ONNX Runtime Web 1.31.1](https://github.com/microsoft/onnxruntime), Microsoft, MIT. The WASM build runs in a browser worker and receives local audio samples in memory. See the [runtime license](public/tajweed-audio/ONNX-RUNTIME-MIT.txt).
