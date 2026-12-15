import type { Difficulty, Game, Attempt, Session } from './progress';
import { dayKey } from './progress';
import { normalize, num, ref, type Ayah, type Quran, type Ref } from './quran';

export type Scope = { surahs?: readonly number[]; juz?: number; range?: readonly [number, number]; memorized?: readonly Ref[]; mistakes?: readonly Ref[] };
type Span = { ref: Ref; start: number; end: number };
export type Label = { value: string } | { verse: Ref } | { span: Span };
type ChoiceKind = 'missing' | 'next' | 'previous' | 'surah' | 'beginning' | 'ending' | 'position' | 'audio-verse' | 'audio-surah' | 'audio-next' | 'audio-word' | 'audio-sequence';
type Base = { id: string; anchor: Ref; audio?: Ref; related?: Ref[] };
type Choice = Base & { format: 'choice'; kind: ChoiceKind; options: Label[]; answer: number; masks?: number[][] };
type Blank = Base & { format: 'blank'; kind: 'blank'; masks: number[][]; options: Label[] };
type Order = Base & { format: 'order'; kind: 'ayah-order' | 'word-order'; original: Label[]; shuffled: number[] };
type Memory = Base & { format: 'memory'; kind: 'memory'; cards: { label: Label; pair: number }[] };
export type Question = Choice | Blank | Order | Memory;
export type Random = () => number;

export function seeded(seed: number): Random {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}
export function shuffle<T>(values: readonly T[], random: Random): T[] {
  const items = [...values];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
export const verseLabel = (key: Ref): Label => ({ verse: key });
const valueLabel = (value: string): Label => ({ value });
export function labelText(quran: Quran, label: Label): string {
  if ('value' in label) return label.value;
  if ('verse' in label) return quran.byRef.get(label.verse)!.text;
  return quran.byRef.get(label.span.ref)!.text.slice(label.span.start, label.span.end);
}
const textKey = (quran: Quran, label: Label) => normalize(labelText(quran, label));
function span(ayah: Ayah, first: number, last = first): Label {
  return { span: { ref: ayah.ref, start: ayah.words[first].start, end: ayah.words[last].end } };
}

export function scopeVerses(quran: Quran, scope: Scope) {
  const chapters = scope.surahs ? new Set(scope.surahs) : null;
  const memorized = scope.memorized ? new Set(scope.memorized) : null;
  const mistakes = scope.mistakes ? new Set(scope.mistakes) : null;
  const candidates = chapters ? quran.surahs.filter(surah => chapters.has(surah.id)).flatMap(surah => surah.verses) : quran.verses;
  return candidates.filter(ayah => (!scope.juz || ayah.juz === scope.juz) &&
    (!scope.range || (ayah.number >= scope.range[0] && ayah.number <= scope.range[1])) &&
    (!memorized || memorized.has(ayah.ref)) && (!mistakes || mistakes.has(ayah.ref)));
}

type Context = { quran: Quran; anchors: Ayah[]; pool: Ayah[]; refs: Set<Ref>; random: Random; difficulty: Difficulty };
const limits = { easy: 3, medium: 5, hard: 8 };
function neighbors(context: Context, start: Ayah, length: number) {
  const sequence: Ayah[] = [];
  for (let i = 0; i < length; i++) {
    const ayah = context.quran.byRef.get(ref(start.surah, start.number + i));
    if (!ayah || !context.refs.has(ayah.ref)) break;
    sequence.push(ayah);
  }
  return sequence;
}

function choices(context: Context, anchor: Ayah, kind: ChoiceKind, correct: Label, alternatives: Label[], detail: Partial<Choice> = {}): Choice | undefined {
  const { quran, random } = context;
  const original = textKey(quran, correct);
  const seen = new Set([original]);
  const options = [correct];
  for (const candidate of alternatives) {
    const key = textKey(quran, candidate);
    if (key && !seen.has(key)) {
      seen.add(key);
      options.push(candidate);
      if (options.length === 4) break;
    }
  }
  if (options.length < 2) return;
  const shuffled = shuffle(options, random);
  const suffix = detail.masks?.flat().join('-');
  return { id: `${kind}.${anchor.ref}${suffix ? `.${suffix}` : ''}`, format: 'choice', kind, anchor: anchor.ref,
    options: shuffled, answer: shuffled.indexOf(correct), ...detail };
}

function alternatives(context: Context, anchor: Ayah) {
  const shuffled = shuffle(context.pool.length > 60 ? context.pool.slice(Math.max(0, context.pool.indexOf(anchor) - 15), Math.max(0, context.pool.indexOf(anchor) - 15) + 45) : context.pool, context.random);
  if (context.difficulty === 'easy') return shuffled;
  return shuffled.sort((a, b) => Math.abs(a.words.length - anchor.words.length) - Math.abs(b.words.length - anchor.words.length));
}
function wordOptions(ayahs: Ayah[], target: Ayah, indexes: number[]) {
  const words = indexes.map(index => target.words[index]);
  const count = words.length;
  return ayahs.flatMap(ayah => ayah.words.slice(0, ayah === target ? undefined : 8).flatMap((_, i) => {
    if (i + count > ayah.words.length) return [];
    if (words.every((word, k) => word.aliases.some(alias => ayah.words[i + k].aliases.includes(alias)))) return [];
    return [span(ayah, i, i + count - 1)];
  }));
}

function makeChoice(context: Context, anchor: Ayah, kind: ChoiceKind): Choice | undefined {
  const { quran, difficulty, random, pool } = context;
  const candidates = alternatives(context, anchor);
  const audio = kind.startsWith('audio-') ? anchor.ref : undefined;
  if (kind === 'surah' || kind === 'audio-surah') {
    const key = normalize(anchor.text);
    if (pool.some(ayah => ayah.surah !== anchor.surah && normalize(ayah.text) === key)) return;
    const names = [...new Set(candidates.map(ayah => ayah.surah))].map(id => valueLabel(quran.surahs[id - 1].name));
    return choices(context, anchor, kind, valueLabel(quran.surahs[anchor.surah - 1].name), names, { audio });
  }
  if (kind === 'position') {
    const same = pool.filter(ayah => ayah.surah === anchor.surah);
    const key = normalize(anchor.text);
    if (quran.surahs[anchor.surah - 1].verses.some(ayah => ayah !== anchor && normalize(ayah.text) === key)) return;
    return choices(context, anchor, kind, valueLabel(num(anchor.number)), shuffle(same, random).map(ayah => valueLabel(num(ayah.number))));
  }
  if (kind === 'next' || kind === 'previous' || kind === 'audio-next') {
    const adjacent = quran.byRef.get(ref(anchor.surah, anchor.number + (kind === 'previous' ? -1 : 1)));
    if (!adjacent || !context.refs.has(adjacent.ref)) return;
    return choices(context, anchor, kind, verseLabel(adjacent.ref), candidates.filter(ayah => ayah !== anchor).map(ayah => verseLabel(ayah.ref)), { audio, related: [adjacent.ref] });
  }
  if (kind === 'audio-verse' || kind === 'audio-sequence') {
    if (kind === 'audio-verse') return choices(context, anchor, kind, verseLabel(anchor.ref), candidates.map(ayah => verseLabel(ayah.ref)), { audio });
    const previous = quran.byRef.get(ref(anchor.surah, anchor.number - 1));
    if (!previous || !context.refs.has(previous.ref) || pool.some(ayah => ayah.surah === anchor.surah && ayah !== anchor && normalize(ayah.text) === normalize(anchor.text))) return;
    return choices(context, anchor, kind, verseLabel(previous.ref), candidates.filter(ayah => ayah !== anchor).map(ayah => verseLabel(ayah.ref)), { audio, related: [previous.ref] });
  }
  const count = anchor.words.length;
  if (count < 2) return;
  const size = difficulty === 'hard' && count > 4 && kind !== 'missing' && kind !== 'audio-word' ? 2 : 1;
  const start = kind === 'beginning' ? 0 : kind === 'ending' ? count - size : Math.floor(random() * (count - size + 1));
  const indexes = Array.from({ length: size }, (_, offset) => start + offset);
  return choices(context, anchor, kind, span(anchor, start, start + size - 1), shuffle(wordOptions(candidates, anchor, indexes), random), { masks: [indexes], audio });
}

function blank(context: Context, anchor: Ayah, variant: number): Blank | undefined {
  const count = anchor.words.length;
  if (count < 2) return;
  const size = context.difficulty === 'easy' ? 1 : Math.min(context.difficulty === 'hard' ? 3 : 2, count - 1);
  const start = variant % 4 === 0 ? 0 : variant % 4 === 1 ? count - size : Math.floor(context.random() * (count - size + 1));
  const masks = context.difficulty === 'hard' && count >= 6 && variant % 4 >= 2 ?
    [[0], [count - 2, count - 1]] : [Array.from({ length: size }, (_, i) => start + i)];
  const options: Label[] = masks.flat().map(i => span(anchor, i));
  const extras = shuffle(wordOptions(alternatives(context, anchor), anchor, [masks[0][0]]), context.random);
  const seen = new Set(options.map(label => textKey(context.quran, label)));
  for (const label of extras) {
    const key = textKey(context.quran, label);
    if (key && !seen.has(key)) { seen.add(key); options.push(label); }
    if (options.length >= masks.flat().length + (context.difficulty === 'easy' ? 2 : 4)) break;
  }
  return { id: `blank.${anchor.ref}.${masks.flat().join('-')}`, format: 'blank', kind: 'blank', anchor: anchor.ref, masks,
    options: shuffle(options, context.random) };
}

export function orderCorrect(quran: Quran, question: Order, arranged: readonly number[]) {
  return arranged.length === question.original.length && new Set(arranged).size === arranged.length &&
    arranged.every((value, i) => question.original[value] && labelText(quran, question.original[value]) === labelText(quran, question.original[i]));
}
function order(context: Context, anchor: Ayah, kind: Order['kind']): Order | undefined {
  const length = limits[context.difficulty];
  const rows = kind === 'ayah-order' ? neighbors(context, anchor, length) : [anchor];
  const count = Math.min(anchor.words.length, length + 1);
  const start = kind === 'word-order' ? Math.floor(context.random() * (anchor.words.length - count + 1)) : 0;
  const original = kind === 'ayah-order' ? rows.map(ayah => verseLabel(ayah.ref)) :
    Array.from({ length: count }, (_, index) => span(anchor, start + index));
  const keys = original.map(label => labelText(context.quran, label));
  if (new Set(keys).size < 2) return;
  const shuffled = shuffle(original.map((_, i) => i), context.random);
  const question: Order = { id: `${kind}.${anchor.ref}.${start}.${original.length}`, format: 'order', kind, anchor: anchor.ref, original,
    shuffled, related: rows.slice(1).map(ayah => ayah.ref) };
  if (orderCorrect(context.quran, question, shuffled)) {
    const other = shuffled.findIndex(i => keys[i] !== keys[shuffled[0]]);
    [shuffled[0], shuffled[other]] = [shuffled[other], shuffled[0]];
  }
  return question;
}

function memory(context: Context, anchor: Ayah, variant: number): Memory | undefined {
  const { quran, difficulty, random } = context;
  const candidates = [anchor, ...alternatives(context, anchor).filter(ayah => ayah !== anchor)];
  const pairs: { labels: Label[]; ayah: Ayah }[] = [];
  const used = new Set<string>();
  for (const ayah of candidates) {
    const excerpt = span(ayah, 0, Math.min(2, ayah.words.length - 1));
    const identity = valueLabel(`سورة ${quran.surahs[ayah.surah - 1].name} · آية ${num(ayah.number)}`);
    let labels = [excerpt, excerpt];
    if (difficulty !== 'easy' && variant % 3 === 1) labels = [excerpt, identity];
    if (difficulty === 'hard' && variant % 3 === 2) {
      if (ayah.words.length < 2) continue;
      labels = [span(ayah, 0), span(ayah, ayah.words.length - 1)];
    }
    if (difficulty !== 'easy' && variant % 3 === 0) labels = [excerpt, valueLabel(quran.surahs[ayah.surah - 1].name)];
    const keys = labels.map(label => textKey(quran, label));
    if (keys.some(key => used.has(key))) continue;
    keys.forEach(key => used.add(key));
    pairs.push({ labels, ayah });
    if (pairs.length === limits[difficulty]) break;
  }
  if (pairs.length < 2) {
    if (difficulty !== 'easy' && variant % 3 !== 1) return memory(context, anchor, 1);
    return;
  }
  const related = pairs.slice(1).map(pair => pair.ayah.ref);
  return { id: `memory.${pairs.map(pair => pair.ayah.ref).sort().join(',')}`, format: 'memory', kind: 'memory',
    anchor: pairs[0].ayah.ref, related, cards: shuffle(pairs.flatMap(({ labels }, pair) => labels.map(label => ({ label, pair }))), random) };
}

const writtenKinds: ChoiceKind[] = ['missing', 'next', 'previous', 'surah', 'beginning', 'ending', 'position'];
const audioKinds: ChoiceKind[] = ['audio-verse', 'audio-surah', 'audio-next', 'audio-word', 'audio-sequence'];
export function generate(quran: Quran, game: Game, difficulty: Difficulty, scope: Scope, seed: number, count: number, seen: readonly string[] = []): Question[] {
  const random = seeded(seed);
  const anchors = scopeVerses(quran, scope);
  const pool = scope.mistakes ? scopeVerses(quran, { ...scope, mistakes: undefined }) : anchors;
  const context: Context = { quran, anchors, pool, refs: new Set(pool.map(ayah => ayah.ref)), random, difficulty };
  const questions: Question[] = [];
  const used = new Set<string>();
  const recent = new Set(seen);
  const ordered = shuffle(anchors, random);
  const formats: Game[] = game === 'challenge' ? ['choice', 'blank', 'ayah-order', 'memory', 'audio', 'word-order'] :
    game === 'speed' ? ['choice', 'blank', 'word-order'] : [game];
  const maxQuestions = Math.max(0, Math.floor(count));
  const make = (format: Game, anchor: Ayah, variant: number): Question | undefined => {
    if (format === 'blank') return blank(context, anchor, variant);
    if (format === 'word-order' || format === 'ayah-order') return order(context, anchor, format);
    if (format === 'memory') return memory(context, anchor, variant);
    const types = format === 'audio' ? audioKinds : writtenKinds;
    for (let offset = 0; offset < types.length; offset++) {
      const question = makeChoice(context, anchor, types[(variant + offset) % types.length]);
      if (question && !used.has(question.id)) return question;
    }
  };

  for (let pass = 0; pass < 5 && questions.length < maxQuestions; pass++) {
    for (const [index, anchor] of ordered.entries()) {
      for (let offset = 0; offset < formats.length; offset++) {
        const format = formats[(questions.length + offset) % formats.length];
        const question = make(format, anchor, questions.length + index + pass);
        if (!question || used.has(question.id) || (pass === 0 && recent.has(question.id))) continue;
        questions.push(question);
        used.add(question.id);
        break;
      }
      if (questions.length >= maxQuestions) break;
    }
  }
  return questions;
}

export const instructions: Record<Question['kind'], string> = {
  missing: 'اختر الكلمة الناقصة', next: 'اختر الآية التالية', previous: 'اختر الآية السابقة', surah: 'من أي سورة هذه الآية؟',
  beginning: 'اختر بداية الآية', ending: 'اختر خاتمة الآية', position: 'ما رقم هذه الآية في سورتها؟', blank: 'أكمل موضع الفراغ',
  'word-order': 'رتّب الكلمات كما وردت في الآية', 'ayah-order': 'رتّب الآيات حسب ترتيبها في السورة',
  memory: 'اكشف بطاقتين للعثور على كل زوج', 'audio-verse': 'استمع، ثم اختر الآية التي سمعتها', 'audio-surah': 'استمع، ثم حدّد السورة',
  'audio-next': 'استمع، ثم اختر الآية التي تلي التلاوة', 'audio-word': 'استمع، ثم اختر الكلمة الناقصة',
  'audio-sequence': 'استمع، ثم اختر الآية التي تسبق التلاوة',
};
export function makeSession(id: string, game: Game, difficulty: Difficulty, answers: Attempt[]): Session {
  let score = 0;
  let streak = 0;
  for (const answer of answers) {
    streak = answer.correct ? streak + 1 : 0;
    if (answer.correct) score += 10 + (streak % 3 === 0 ? 5 : 0);
  }
  return { id, game, difficulty, answers, day: dayKey(), score };
}
