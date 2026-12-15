import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseQuran, ref, matchWords, normalize, num, searchKey, type Ref } from '../src/quran';
import { generate, labelText, makeSession, orderCorrect, scopeVerses } from '../src/questions';
import { dayKey, difficulties, finishGame, games, markStudy, newProfile, recordMemorization, revisionQueue, shiftDay, stats, streaks, KEY } from '../src/progress';
import { importBackup, readState, validateProfile } from '../src/storage';
import { streamUrl } from '../src/audio';
import { certificateOptions } from '../src/awards';
import { assess } from '../src/tajweed/assessment';
import { whisperFeatures } from '../src/tajweed/features';
import { practice, practiceRef, practiceStart } from '../src/tajweed/practice';
import { positions } from '../src/tajweed/rules';
import { readPcm16 } from '../src/tajweed/wav';

const read = (file: string) => readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8');
const raw = read('quran-uthmani.xml');
const quran = parseQuran(raw, read('quran-simple.xml'), read('quran-data.xml'));

describe('Tanzil integrity and display', () => {
  it('preserves every verse and its sequential identifier', () => {
    const exact = [...raw.matchAll(/\s<aya index="(\d+)" text="([^"]+)"/g)];
    expect(exact).toHaveLength(6236);
    expect(quran.byRef.size).toBe(6236);
    expect(quran.surahs).toHaveLength(114);
    expect(quran.surahs.reduce((n, item) => n + item.count, 0)).toBe(6236);
    for (const surah of quran.surahs) {
      expect(surah.count).toBe(surah.verses.length);
      expect(surah.verses.every((ayah, i) => ayah.number === i + 1 && ayah.surah === surah.id && ayah.ref === ref(surah.id, i + 1))).toBe(true);
    }
    for (const [i, ayah] of quran.verses.entries()) {
      expect(ayah.number).toBe(+exact[i][1]);
      expect(ayah.text).toBe(exact[i][2]);
      expect(quran.byRef.get(ayah.ref)).toBe(ayah);
      for (const word of ayah.words) expect(word.text).toBe(ayah.text.slice(word.start, word.end));
    }
  });

  it('keeps the unnumbered opening Basmala separate, and preserves the Basmala in 27:30', () => {
    const opening = quran.byRef.get('1:1')!.text;
    expect(quran.surahs[0].basmala).toBeUndefined();
    expect(quran.surahs[8].basmala).toBeUndefined();
    expect(quran.surahs[1].basmala).toBe(opening);
    expect(quran.surahs[1].verses[0].text.startsWith(opening)).toBe(false);
    expect(quran.byRef.get('27:30')!.text).toContain(opening);
    expect(quran.surahs.filter(item => item.basmala)).toHaveLength(112);
  });

  it('maps all 30 parts and their exact boundaries', () => {
    expect(quran.juzStarts).toHaveLength(30);
    expect(quran.juzStarts[1]).toBe('2:142');
    expect(quran.juzStarts[29]).toBe('78:1');
    for (let i = 0; i < 30; i++) {
      const verse = quran.byRef.get(quran.juzStarts[i])!;
      expect(verse.juz).toBe(i + 1);
      if (i) expect(quran.verses[verse.index - 1].juz).toBe(i);
    }
  });

  it('compares verified parallel spellings while distinguishing different letters', () => {
    const verse = quran.byRef.get('1:2')!;
    expect(matchWords('  الحمدُ   لله رب العالمين ', verse.words)).toBe(true);
    expect(matchWords('الحـمد لله رب العلمين', verse.words)).toBe(true);
    expect(matchWords('الخمد لله رب العالمين', verse.words)).toBe(false);
    expect(matchWords('الحمد لله رب العالمون', verse.words)).toBe(false);
    expect(normalize('أَتَى')).not.toBe(normalize('اتَا'));
    expect(searchKey('  آل عمران  ')).toBe('ال عمران');
    expect(searchKey('۱۱۲')).toBe('112');
  });

  it('constructs exact verse-based recording identifiers', () => {
    expect(streamUrl('1:1')).toBe('https://verses.quran.foundation/Alafasy/mp3/001001.mp3');
    expect(streamUrl('2:286')).toContain('/002286.mp3');
    expect(streamUrl('114:6')).toContain('/114006.mp3');
  });
});

describe('question generation over 114 surahs, 8 games and 3 difficulty levels', () => {
  it('only produces unique, source-backed and solvable questions', () => {
    for (const surah of quran.surahs) for (const game of games) for (const level of difficulties) {
      const questions = generate(quran, game, level, { surahs: [surah.id] }, 42, 5);
      expect(new Set(questions.map(item => item.id)).size).toBe(questions.length);
      if (game === 'choice' || game === 'challenge') expect(questions.length).toBeGreaterThan(0);
      for (const question of questions) {
        const anchor = quran.byRef.get(question.anchor)!;
        expect(anchor.surah).toBe(surah.id);
        for (const key of [...(question.related ?? []), ...(question.audio ? [question.audio] : [])]) expect(quran.byRef.has(key)).toBe(true);
        const labels = question.format === 'choice' || question.format === 'blank' ? question.options :
          question.format === 'order' ? question.original : question.cards.map(card => card.label);
        for (const label of labels) {
          const text = labelText(quran, label);
          expect(text).not.toBe('');
          if ('span' in label) expect(quran.byRef.get(label.span.ref)!.text.includes(text)).toBe(true);
        }
        if (question.format === 'choice') {
          expect(question.answer).toBeLessThan(question.options.length);
          expect(new Set(question.options.map(label => normalize(labelText(quran, label)))).size).toBe(question.options.length);
        }
        if (question.format === 'order') {
          expect(orderCorrect(quran, question, question.original.map((_, i) => i))).toBe(true);
          expect(orderCorrect(quran, question, question.shuffled)).toBe(false);
        }
        if (question.format === 'memory') {
          const labelsByPair = question.cards.map(card => normalize(labelText(quran, card.label)));
          question.cards.forEach((card, i) => {
            expect(question.cards.filter(other => other.pair === card.pair)).toHaveLength(2);
            expect(labelsByPair.every((label, j) => label !== labelsByPair[i] || question.cards[j].pair === card.pair)).toBe(true);
          });
        }
      }
    }
  });

  it('is repeatable, supports scopes, and mixes challenge formats', () => {
    expect(scopeVerses(quran, { surahs: [112], range: [2, 3] }).map(item => item.ref)).toEqual(['112:2', '112:3']);
    expect(scopeVerses(quran, { juz: 30 }).every(item => item.juz === 30)).toBe(true);
    expect(scopeVerses(quran, { memorized: [] })).toHaveLength(0);
    const scope = { surahs: [112, 113, 114] };
    const round = generate(quran, 'challenge', 'hard', scope, 112, 15);
    expect(new Set(round.map(item => item.format)).size).toBeGreaterThanOrEqual(4);
    expect(round).toEqual(generate(quran, 'challenge', 'hard', scope, 112, 15));
    expect(round.some(item => item.audio)).toBe(true);
    expect(generate(quran, 'blank', 'easy', { mistakes: ['112:1'] }, 112, 5).every(item => item.anchor === '112:1')).toBe(true);
    expect(generate(quran, 'choice', 'easy', { surahs: [108] }, 5, 5).some(item => item.format === 'choice' && item.answer > 0)).toBe(true);
  });

  it('accepts equivalent order for repeated words and rejects duplicate tile use', () => {
    const verse = quran.byRef.get('114:3')!;
    const a = { verse: verse.ref };
    const b = { verse: '114:4' as Ref };
    const order = { id: 'test', anchor: verse.ref, kind: 'ayah-order', format: 'order', original: [a, b, a], shuffled: [2, 0, 1] } as const;
    expect(orderCorrect(quran, { ...order, original: [...order.original], shuffled: [...order.shuffled] }, [2, 1, 0])).toBe(true);
    expect(orderCorrect(quran, { ...order, original: [...order.original], shuffled: [...order.shuffled] }, [0, 1, 0])).toBe(false);
    const vowelOrder = { ...order, kind: 'word-order' as const, original: [{ value: 'مِنْ' }, { value: 'مَنْ' }], shuffled: [1, 0] };
    expect(orderCorrect(quran, vowelOrder, [1, 0])).toBe(false);
  });
});

describe('learning history and backup validation', () => {
  it('records a mixed selection as completed memorization exactly once', () => {
    const profile = newProfile();
    const today = dayKey();
    const yesterday = shiftDay(today, -1);
    markStudy(profile, quran, '112:1', 'memorize', yesterday);
    const due = shiftDay(today, 14);
    profile.verses['112:1'].due = due;
    const selection: Ref[] = [
      ...quran.surahs.slice(111, 113).flatMap(surah => surah.verses.map(ayah => ayah.ref)),
      '114:2', '114:2', '114:9',
    ];
    recordMemorization(profile, quran, selection, today);
    recordMemorization(profile, quran, selection, today);

    const summary = stats(profile, quran);
    expect(summary.learned).toBe(10);
    expect(summary.today).toBe(9);
    expect(summary.completed.map(surah => surah.id)).toEqual([112, 113]);
    expect(summary.points).toBe(230);
    expect(revisionQueue(profile, quran, today)).toHaveLength(9);
    expect(profile.events).toHaveLength(10);
    expect(profile.verses['112:1']).toMatchObject({ memorized: yesterday, due });
    expect(validateProfile(profile, quran)).toBe(true);
  });

  it('awards study and session points only once and separates quiz performance', () => {
    const profile = newProfile('A');
    markStudy(profile, quran, '112:1', 'memorize', '2026-12-15');
    markStudy(profile, quran, '112:1', 'memorize', '2026-12-15');
    expect(stats(profile, quran).points).toBe(10);
    const answer = { id: 'missing.112:1.1', ref: '112:1' as Ref, kind: 'missing', correct: true };
    const session = makeSession('session', 'choice', 'easy', [answer, { ...answer, id: 'b.112:1' }, { ...answer, id: 'c.112:1' }]);
    expect(session.score).toBe(35);
    finishGame(profile, session);
    finishGame(profile, session);
    expect(profile.sessions).toHaveLength(1);
    expect(stats(profile, quran).correct).toBe(3);
    expect(stats(profile, quran).learned).toBe(1);
    expect(stats(profile, quran).points).toBe(45);
    expect(validateProfile(profile, quran)).toBe(true);
  });

  it('schedules review from correct and incorrect recall and computes streaks across months', () => {
    const profile = newProfile();
    markStudy(profile, quran, '112:1', 'memorize', '2026-12-15');
    expect(revisionQueue(profile, quran, '2026-12-15')[0].ref).toBe('112:1');
    markStudy(profile, quran, '112:1', 'review', '2026-12-15');
    expect(profile.verses['112:1'].due).toBe('2026-12-16');
    expect(revisionQueue(profile, quran, '2026-12-15')).toHaveLength(0);
    finishGame(profile, { ...makeSession('mistake', 'choice', 'easy', [{ id: 'missing.112:1', ref: '112:1', kind: 'missing', correct: false }]), day: '2026-12-15' });
    expect(revisionQueue(profile, quran, '2026-12-15')).toHaveLength(1);
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(streaks(['2026-12-31', '2027-01-01', '2027-01-01'], '2027-01-02')).toEqual({ current: 2, longest: 2 });
  });

  it('round-trips progress, validates imported backups, and keeps profiles separate', () => {
    const learner = newProfile('ليلى', 'a');
    const second = newProfile('عمر', 'b');
    markStudy(learner, quran, '114:1', 'read', dayKey());
    const rawState = JSON.stringify({ version: 1, active: 'b', profiles: [learner, second] });
    const stored = readState({ getItem: key => key === KEY ? rawState : null });
    expect(stored.active).toBe('b');
    expect(stored.profiles[0].reading['114']).toBe(1);
    expect(stored.profiles[1].reading['114']).toBeUndefined();
    const serialize = (profile: unknown) => JSON.stringify({ format: 'ayati-profile', version: 1, profile });
    expect(importBackup(serialize(learner), quran)).toEqual(learner);
    expect(() => importBackup(serialize({ ...learner, reading: { 114: 286 } }), quran)).toThrow();
    expect(() => importBackup(serialize({ ...learner, verses: { '114:9': { memorized: dayKey() } } }), quran)).toThrow();
    expect(() => importBackup(serialize({ ...learner, settings: { ...learner.settings, schedule: [0, 0, 0, 0, 0, 0] } }), quran)).toThrow();
    expect(() => importBackup('<script>', quran)).toThrow();
  });

  it('issues an accurately labeled certificate after every verse is self-reported', () => {
    const profile = newProfile('ليلى');
    const surah = quran.surahs[111];
    expect(certificateOptions(profile, quran, [], 30)).toHaveLength(0);
    for (const ayah of surah.verses) markStudy(profile, quran, ayah.ref, 'memorize', '2026-12-15');
    expect(certificateOptions(profile, quran, [], 30)).toContainEqual({
      id: 'surah-112', title: `إتمام حفظ سورة ${surah.name}`, date: '2026-12-15', self: true,
    });
    expect(num(112)).toBe('١١٢');
  });
});

describe('Hafs Tajweed practice', () => {
  it('locates noon and meem rules in the unchanged Tanzil text', () => {
    const verse = quran.byRef.get('105:4')!;
    const rules = positions(verse);
    expect(rules.map(item => item.rule)).toEqual(expect.arrayContaining(['ikhfa-shafawi', 'ikhfa-haqiqi', 'idgham-bighunnah']));
    for (const item of rules) {
      const word = verse.words[item.index];
      expect(verse.text.slice(word.start, word.end)).toBe(word.text);
      expect(item.offset).toBeGreaterThanOrEqual(word.start);
      expect(item.offset).toBeLessThan(word.end);
    }
    const current = quran.byRef.get(practiceRef)!;
    for (const site of practice.sites) {
      expect(site.word).toBeGreaterThanOrEqual(practiceStart);
      expect(positions(current)).toEqual(expect.arrayContaining([expect.objectContaining({ index: site.word, rule: site.rule })]));
    }
  });

  it('covers every source ayah with valid rule positions', () => {
    for (const ayah of quran.verses) {
      const found = positions(ayah);
      if (found.some(item => !ayah.words[item.index])) throw Error(`Invalid rule position at ${ayah.ref}`);
    }
  });

  it('abstains on ambiguous or wrong recordings and flags a clear noon substitution', () => {
    const tokens = (script: string, confidence: number) => [...script].map((symbol, i) => ({ symbol, confidence, at: i / 10 }));
    expect(assess(practice, tokens(practice.script, 0.98)).every(finding => finding.result === 'located')).toBe(true);
    const substitution = practice.script.replace('ںںں', 'نن');
    expect(assess(practice, tokens(substitution, 0.98)).find(finding => finding.rule === 'ikhfa-haqiqi')?.result).toBe('review');
    const shortened = practice.script.replace('نننن', 'ننن');
    expect(assess(practice, tokens(shortened, 0.98)).find(finding => finding.rule === 'ghunnah-mushaddadah')?.result).toBe('review');
    expect(assess(practice, tokens(shortened, 0.75)).find(finding => finding.rule === 'ghunnah-mushaddadah')?.result).toBe('unclear');
    expect(assess(practice, tokens(practice.script, 0.3)).every(finding => finding.result === 'unclear')).toBe(true);
    expect(assess(practice, tokens(practice.script.slice(35), 0.99)).every(finding => finding.result === 'unclear')).toBe(true);
  });

  it('produces the 80-band log-mel shape expected by the pinned model', () => {
    const { features, frames } = whisperFeatures(new Float32Array(16_000));
    expect(frames).toBe(180);
    expect(features).toHaveLength(80 * frames);
    expect(features.every(value => value === -1.5)).toBe(true);
  });

  it('decodes local stereo PCM WAV and rejects a truncated chunk', () => {
    const frames = 8_000;
    const wave = Buffer.alloc(44 + frames * 4);
    wave.write('RIFF', 0);
    wave.writeUInt32LE(wave.length - 8, 4);
    wave.write('WAVEfmt ', 8);
    wave.writeUInt32LE(16, 16);
    wave.writeUInt16LE(1, 20);
    wave.writeUInt16LE(2, 22);
    wave.writeUInt32LE(8_000, 24);
    wave.writeUInt32LE(32_000, 28);
    wave.writeUInt16LE(4, 32);
    wave.writeUInt16LE(16, 34);
    wave.write('data', 36);
    wave.writeUInt32LE(frames * 4, 40);
    wave.writeInt16LE(16_384, 44);
    const bytes = new Uint8Array(wave).buffer;
    expect(readPcm16(bytes)?.rate).toBe(8_000);
    expect(readPcm16(bytes)?.samples[0]).toBe(0.25);
    expect(readPcm16(bytes.slice(0, bytes.byteLength - 1))).toBeUndefined();
  });
});
