import { leadSeconds } from './features';

// HisnLabs Tajweed v2 vocabulary, in the order specified by its pinned config.json.
const symbols = ['',
  'ء', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن',
  'ه', 'و', 'ي', 'ا', 'ۦ', 'ۥ', 'َ', 'ُ', 'ِ', '۪', 'ـ', 'ٲ', 'ڇ', 'ں', '۾', 'ۜ', 'ؙ',
];

export type Token = { symbol: string; confidence: number; at: number };
export type AudioRequest = { pcm: Float32Array; assetBase: string };
export type AudioResponse = { tokens: Token[] } | { issue: 'unavailable' | 'silent' };
export type AudioMessage = AudioResponse | { phase: 'loading' | 'analyzing' };

export function decodeTokens(logProbabilities: Float32Array, frames: number, columns: number, duration: number): Token[] {
  if (columns !== symbols.length || logProbabilities.length !== frames * columns) throw Error('Unsupported output shape');
  const tokens: Token[] = [];
  let previous = 0;
  for (let frame = 0; frame < frames; frame++) {
    let id = 0;
    const row = frame * columns;
    for (let i = 1; i < columns; i++) {
      if (logProbabilities[row + i] > logProbabilities[row + id]) id = i;
    }
    if (id !== 0) {
      const confidence = Math.exp(logProbabilities[row + id]);
      const at = Math.max(0, (frame + 0.5) * duration / frames - leadSeconds);
      if (id !== previous) tokens.push({ symbol: symbols[id], confidence, at });
      else if (confidence > tokens[tokens.length - 1].confidence) tokens[tokens.length - 1] = { symbol: symbols[id], confidence, at };
    }
    previous = id;
  }
  return tokens;
}
