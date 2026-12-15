import { percent, shiftDay, stats, type Profile } from './progress';
import type { Quran, Surah } from './quran';

type Milestone = { id: string; title: string; desc: string; done: boolean; date?: string };
const last = (values: readonly (string | undefined)[]) => values.filter((item): item is string => !!item).sort().at(-1);
export function surahDate(profile: Profile, surah: Surah) {
  return last(surah.verses.map(ayah => profile.verses[ayah.ref]?.memorized));
}

export function milestones(profile: Profile, quran: Quran): Milestone[] {
  const summary = stats(profile, quran);
  const days = [...new Set(summary.days)].sort();
  const streakDate = (length: number) => days.find((day, i) => i >= length - 1 && days[i - length + 1] === shiftDay(day, 1 - length));
  const dates = Object.values(profile.verses).flatMap(item => item.memorized ? [item.memorized] : []).sort();
  const review = profile.events.find(item => item.kind === 'review');
  const word = profile.sessions.find(item => item.game === 'word-order' && item.answers.length && item.answers.every(answer => answer.correct));
  const memory = profile.sessions.find(item => item.game === 'memory' && item.answers.length && item.answers.every(answer => answer.correct));
  const amma = quran.verses.filter(ayah => ayah.juz === 30);
  const first = summary.completed.map(surah => surahDate(profile, surah)).filter(Boolean).sort()[0];
  return [
    { id: 'begin', title: 'بداية الرحلة', desc: 'سجّل أول نشاط دراسي.', done: days.length > 0, date: days[0] },
    { id: 'first', title: 'أول سورة', desc: 'سجّل حفظ سورة كاملة.', done: !!first, date: first },
    { id: 'steady', title: 'حافظ مثابر', desc: 'سجّل حفظ عشر آيات.', done: dates.length >= 10, date: dates[9] },
    { id: 'review', title: 'نجم المراجعة', desc: 'أكمل مراجعة آية.', done: !!review, date: review?.day },
    { id: 'words', title: 'إتقان الكلمات', desc: 'أجب إجابة صحيحة في كل أسئلة جولة ترتيب الكلمات.', done: !!word, date: word?.day },
    { id: 'memory', title: 'ذاكرة مميّزة', desc: 'أكمل جولة الذاكرة دون أخطاء.', done: !!memory, date: memory?.day },
    { id: 'amma', title: 'رحلة جزء عمّ', desc: 'سجّل حفظ جميع آيات الجزء الثلاثين.', done: amma.every(ayah => profile.verses[ayah.ref]?.memorized), date: last(amma.map(ayah => profile.verses[ayah.ref]?.memorized)) },
    { id: 'week', title: 'أسبوع من المثابرة', desc: 'استمر في الدراسة سبعة أيام متتالية.', done: summary.streak.longest >= 7, date: streakDate(7) },
    { id: 'month', title: 'شهر من الاستمرار', desc: 'استمر في الدراسة ثلاثين يومًا متتاليًا.', done: summary.streak.longest >= 30, date: streakDate(30) },
    { id: 'hundred', title: 'إنجاز مئة آية', desc: 'سجّل حفظ مئة آية.', done: dates.length >= 100, date: dates[99] },
  ];
}
export function certificateOptions(profile: Profile, quran: Quran, ids: number[], juz: number) {
  const summary = stats(profile, quran);
  const selected = summary.completed.filter(surah => ids.includes(surah.id));
  const juzVerses = quran.verses.filter(ayah => ayah.juz === juz);
  const finishedJuz = juzVerses.length && juzVerses.every(ayah => profile.verses[ayah.ref]?.memorized);
  const records = [
    ...summary.completed.map(surah => ({ id: `surah-${surah.id}`, title: `إتمام حفظ سورة ${surah.name}`, date: surahDate(profile, surah)!, self: true })),
    ...(selected.length >= 2 ? [{ id: `group-${selected.map(item => item.id).join('-')}`, title: `إتمام حفظ سور ${selected.map(item => item.name).join('، ')}`,
      date: last(selected.map(item => surahDate(profile, item)))!, self: true }] : []),
    ...(finishedJuz ? [{ id: `juz-${juz}`, title: `إتمام حفظ الجزء ${juz.toLocaleString('ar-u-nu-arab')}`,
      date: last(juzVerses.map(ayah => profile.verses[ayah.ref]?.memorized))!, self: true }] : []),
    ...milestones(profile, quran).filter(item => item.done && item.date).map(item => ({
      id: item.id, title: item.title, date: item.date!, self: ['first', 'steady', 'amma', 'hundred'].includes(item.id),
    })),
  ];
  const challenge = profile.sessions.find(session => session.game === 'challenge' && session.answers.length >= 5 &&
    percent(session.answers.filter(answer => answer.correct).length, session.answers.length) >= 70);
  if (challenge) records.push({ id: 'revision-challenge', title: 'إتمام تحدّي المراجعة الشامل', date: challenge.day, self: false });
  return records;
}
