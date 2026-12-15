export type Ref = `${number}:${number}`;
export type Word = Readonly<{ start: number; end: number; text: string; aliases: readonly string[] }>;
export type Ayah = Readonly<{ ref: Ref; surah: number; number: number; index: number; juz: number; text: string; words: readonly Word[] }>;
export type Surah = Readonly<{ id: number; name: string; count: number; start: number; type: 'Meccan' | 'Medinan'; basmala?: string; juz: readonly number[]; verses: readonly Ayah[] }>;
export type Quran = Readonly<{ surahs: readonly Surah[]; verses: readonly Ayah[]; byRef: ReadonlyMap<Ref, Ayah>; juzStarts: readonly Ref[] }>;

export const ref = (surah: number, ayah: number): Ref => `${surah}:${ayah}`;
export const digits = (value: string) => value.replace(/[٠-٩۰-۹]/g, letter => String(letter.charCodeAt(0) & 15));
const numberFormat = new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false });
export const num = (value: number) => numberFormat.format(value);
export const normalize = (value: string) => value.normalize('NFC')
  .replace(/[\u0610-\u061A\u0640\u064B-\u0652\u0656-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/gu, '')
  .replace(/ٱ/g, 'ا').trim().replace(/\s+/gu, ' ');
export const searchKey = (value: string) => normalize(digits(value)).replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه');
export const validRef = (value: unknown): value is Ref => typeof value === 'string' && /^(?:[1-9]|[1-9]\d|10\d|11[0-4]):(?:[1-9]|[1-9]\d|1\d\d|2[0-7]\d|28[0-6])$/.test(value);

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const attrs = (xml: string) => Object.fromEntries([...xml.matchAll(/([a-z]+)="([^"]*)"/g)].map(([, key, value]) => [
  key, value.replace(/&(amp|lt|gt|quot|apos);/g, (_, entity: string) => entities[entity]),
]));
function entries(xml: string) {
  return [...xml.matchAll(/<sura\s+([^>]+)>([\s\S]*?)<\/sura>/g)].map(([, header, body]) => ({
    id: Number(attrs(header).index), verses: [...body.matchAll(/<aya\s+([^>]+)\/>/g)].map(match => attrs(match[1])),
  }));
}

function wordSpans(text: string, simple: string): readonly Word[] {
  const spans: { start: number; end: number }[] = [];
  for (const match of text.matchAll(/\S+/gu)) {
    const end = match.index + match[0].length;
    if (!/\p{Letter}/u.test(normalize(match[0])) && spans.length) spans[spans.length - 1].end = end;
    else spans.push({ start: match.index, end });
  }
  const comparison = normalize(simple).split(' ');
  return Object.freeze(spans.map((span, index) => {
    const exact = text.slice(span.start, span.end);
    const original = normalize(exact);
    const alternate = comparison.length === spans.length ? comparison[index] : original;
    return Object.freeze({ ...span, text: exact, aliases: Object.freeze([...new Set([original, alternate])]) });
  }));
}

export function parseQuran(uthmani: string, simple: string, metadata: string): Quran {
  const canonical = entries(uthmani);
  const comparison = entries(simple);
  const chapters = [...metadata.matchAll(/<sura\s+([^>]+)\/>/g)].map(match => attrs(match[1]));
  const boundaries = [...metadata.matchAll(/<juz\s+([^>]+)\/>/g)].map(match => attrs(match[1]));
  if (canonical.length !== 114 || comparison.length !== 114 || chapters.length !== 114 || boundaries.length !== 30) throw Error('Invalid chapter or part count');
  const juzStarts = boundaries.map(({ index, sura, aya }, i) => {
    if (+index !== i + 1) throw Error('Invalid Juz order');
    return ref(+sura, +aya);
  });
  const byRef = new Map<Ref, Ayah>();
  const verses: Ayah[] = [];
  let juz = 0;
  const surahs = chapters.map((chapter, i): Surah => {
    const id = i + 1;
    const count = +chapter.ayas;
    const start = verses.length;
    const source = canonical[i];
    const alternate = comparison[i];
    if ([+chapter.index, source.id, alternate.id].some(n => n !== id) || start !== +chapter.start ||
      source.verses.length !== count || alternate.verses.length !== count ||
      (chapter.type !== 'Meccan' && chapter.type !== 'Medinan')) throw Error(`Invalid metadata at surah ${id}`);
    const rows = source.verses.map((row, j): Ayah => {
      const number = j + 1;
      const key = ref(id, number);
      const simpleRow = alternate.verses[j];
      if (+row.index !== number || +simpleRow.index !== number || !row.text || !simpleRow.text ||
        Boolean(row.bismillah) !== (j === 0 && id !== 1 && id !== 9)) throw Error(`Invalid verse at ${key}`);
      if (key === juzStarts[juz]) juz += 1;
      let words: readonly Word[] | undefined;
      const ayah = Object.freeze({
        ref: key, surah: id, number, index: verses.length, juz, text: row.text,
        get words() { return words ??= wordSpans(row.text, simpleRow.text); },
      });
      verses.push(ayah);
      byRef.set(key, ayah);
      return ayah;
    });
    return Object.freeze({ id, name: chapter.name, type: chapter.type, count, start, basmala: source.verses[0].bismillah,
      juz: Object.freeze([...new Set(rows.map(row => row.juz))]), verses: Object.freeze(rows) });
  });
  if (verses.length !== 6236 || juz !== 30 || verses[0].juz !== 1) throw Error('Invalid Quran totals');
  return Object.freeze({ surahs: Object.freeze(surahs), verses: Object.freeze(verses), byRef, juzStarts: Object.freeze(juzStarts) });
}

let pending: Promise<Quran> | undefined;
export function loadQuran() {
  pending ??= Promise.all(['quran-uthmani.xml', 'quran-simple.xml', 'quran-data.xml'].map(async name => {
    const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
    if (!response.ok) throw Error('Quran data unavailable');
    return response.text();
  })).then(([canonical, simple, metadata]) => parseQuran(canonical, simple, metadata)).catch(error => {
    pending = undefined;
    throw error;
  });
  return pending;
}

export function matchWords(input: string, words: readonly Word[]) {
  const tokens = normalize(input).split(' ');
  return tokens.length === words.length && words.every((word, i) => word.aliases.includes(tokens[i]));
}
