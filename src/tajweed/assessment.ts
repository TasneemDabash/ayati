import type { Token } from './recognition';

export type AudioRule = 'ikhfa-haqiqi' | 'ghunnah-mushaddadah';
export type AudioSite = { rule: AudioRule; start: number; end: number; word: number };
export type Practice = { script: string; sites: readonly AudioSite[] };
export type Finding = { rule: AudioRule; word: number; result: 'located' | 'review' | 'unclear'; at?: number };

function align(reference: readonly string[], heard: readonly Token[]) {
  const width = heard.length + 1;
  const costs = new Uint16Array((reference.length + 1) * width);
  for (let i = 0; i <= reference.length; i++) costs[i * width] = i;
  for (let j = 0; j < width; j++) costs[j] = j;
  for (let i = 1; i <= reference.length; i++) {
    for (let j = 1; j < width; j++) {
      costs[i * width + j] = Math.min(
        costs[(i - 1) * width + j] + 1,
        costs[i * width + j - 1] + 1,
        costs[(i - 1) * width + j - 1] + Number(reference[i - 1] !== heard[j - 1].symbol),
      );
    }
  }

  let i = reference.length;
  let j = heard.length;
  const distance = costs[i * width + j];
  const matched = new Map<number, number>();
  while (i > 0 && j > 0) {
    const same = reference[i - 1] === heard[j - 1].symbol;
    const cost = costs[i * width + j];
    if (cost === costs[(i - 1) * width + j - 1] + Number(!same)) {
      if (same) matched.set(i - 1, j - 1);
      i--;
      j--;
    } else if (cost === costs[(i - 1) * width + j] + 1) {
      i--;
    } else {
      j--;
    }
  }
  return { distance, matched };
}

export function assess(practice: Practice, heard: readonly Token[]): Finding[] {
  const reference = [...practice.script];
  const { distance, matched } = align(reference, heard);
  return practice.sites.map(({ rule, start, end, word }): Finding => {
    const unclear = { rule, word, result: 'unclear' } as const;
    // A distant transcript can be another verse, a partial recording or garbled speech.
    if (distance / reference.length > 0.24) return unclear;
    const before = matched.get(start - 1);
    const after = matched.get(end);
    if (before === undefined || after === undefined || before >= after) return unclear;
    if (heard[before].confidence < 0.55 || heard[after].confidence < 0.55) return unclear;
    const actual = heard.slice(before + 1, after);
    if (!actual.length || actual.some(token => token.confidence < 0.65)) return unclear;

    const symbol = reference[start];
    const allExpected = actual.every(token => token.symbol === symbol);
    const at = actual[0].at;
    if (rule === 'ikhfa-haqiqi') {
      if (allExpected && actual.length >= 2) return { rule, word, result: 'located', at };
      if (actual.every(token => token.symbol === 'ن')) return { rule, word, result: 'review', at };
    } else if (allExpected) {
      if (actual.length >= end - start) return { rule, word, result: 'located', at };
      if (actual.length <= 2 || (actual.length === 3 && actual.every(token => token.confidence >= 0.9))) {
        return { rule, word, result: 'review', at };
      }
    }
    return unclear;
  });
}
