import { validRef, type Quran, type Ref } from './quran';

export const difficulties = ['easy', 'medium', 'hard'] as const;
export type Difficulty = typeof difficulties[number];
export const modes = ['read', 'listen', 'hide', 'progressive', 'range'] as const;
export type Mode = typeof modes[number];
export const games = ['choice', 'blank', 'ayah-order', 'memory', 'audio', 'word-order', 'speed', 'challenge'] as const;
export type Game = typeof games[number];
export const themes = ['light', 'dark', 'system'] as const;
export const repeats = [1, 3, 5, 10, 0] as const;
export const speeds = [0.75, 1, 1.25, 1.5] as const;
export const reciters = [
  { id: 'alafasy', name: 'مشاري راشد العفاسي', base: 'https://verses.quran.foundation/Alafasy/mp3' },
  { id: 'husary', name: 'محمود خليل الحصري', base: 'https://everyayah.com/data/Husary_128kbps' },
  { id: 'abdulbasit', name: 'عبد الباسط عبد الصمد', base: 'https://everyayah.com/data/Abdul_Basit_Murattal_192kbps' },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', base: 'https://everyayah.com/data/Minshawy_Murattal_128kbps' },
  { id: 'sudais', name: 'عبد الرحمن السديس', base: 'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps' },
] as const;
export const scheduleDefault = [0, 1, 3, 7, 14, 30];
export type Settings = {
  theme: typeof themes[number]; size: number; goal: number; repeat: number; speed: number; gap: number;
  reciter: typeof reciters[number]['id']; difficulty: Difficulty; motion: boolean; schedule: number[];
};
export type Plan = { mode: Mode; current: number; start: number; end: number };
export type Study = { memorized?: string; read?: string; listened?: string; due?: string; level?: number; errors?: number; reviewed?: string };
export type Attempt = { id: string; ref: Ref; kind: string; correct: boolean; extras?: Ref[] };
export type Session = { id: string; game: Game; difficulty: Difficulty; day: string; score: number; answers: Attempt[] };
export type Event = { day: string; kind: 'read' | 'listen' | 'memorize' | 'review'; ref: Ref };
export type Profile = {
  id: string; name: string; settings: Settings; verses: Record<string, Study>; favorites: number[]; bookmarks: Ref[];
  reading: Record<string, number>; plans: Record<string, Plan>; recent: Record<string, string>; last?: Ref;
  sessions: Session[]; events: Event[]; rewards: Record<string, number>;
};
export type State = { version: 1; active: string; profiles: Profile[] };
export const KEY = 'ayati.progress.v1';
export const newId = (): string => globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const defaultSettings = (): Settings => ({
  theme: 'system', size: 34, goal: 3, repeat: 3, speed: 1, gap: 0, reciter: 'alafasy', difficulty: 'easy', motion: true,
  schedule: [...scheduleDefault],
});
export const newProfile = (name = '', id = newId()): Profile => ({
  id, name, settings: defaultSettings(), verses: {}, favorites: [], bookmarks: [], reading: {}, plans: {}, recent: {},
  sessions: [], events: [], rewards: {},
});
export const initialState = (): State => ({ version: 1, active: 'guest', profiles: [newProfile('', 'guest')] });

export function dayKey(date = new Date()): string {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function shiftDay(day: string, offset: number) {
  const [year, month, date] = day.split('-').map(Number);
  return dayKey(new Date(year, month - 1, date + offset, 12));
}
export const percent = (n: number, d: number) => d ? Math.round(n * 100 / d) : 0;
export function streaks(days: readonly string[], today = dayKey()) {
  const ordered = [...new Set(days)].sort();
  let longest = 0;
  let run = 0;
  let previous = '';
  for (const day of ordered) {
    run = previous && shiftDay(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(run, longest);
    previous = day;
  }
  return { current: previous === today || previous === shiftDay(today, -1) ? run : 0, longest };
}

const award = (profile: Profile, key: string, points: number) => { profile.rewards[key] ??= points; };
function activity(profile: Profile, key: Ref, kind: Event['kind'], day: string, logged?: ReadonlySet<Ref>) {
  const previous = profile.verses[key] ??= {};
  const exists = logged ? logged.has(key) : profile.events.some(event => event.day === day && event.ref === key && event.kind === kind);
  if (!exists) {
    profile.events.push({ day, ref: key, kind });
  }
  profile.last = key;
  profile.recent[key.split(':')[0]] = new Date().toISOString();
  return previous;
}
export function recordMemorization(profile: Profile, quran: Quran, keys: readonly Ref[], day = dayKey()) {
  const logged = new Set(profile.events.filter(event => event.day === day && event.kind === 'memorize').map(event => event.ref));
  const chapters = new Set<number>();
  for (const key of keys) {
    const verse = quran.byRef.get(key);
    if (!verse || profile.verses[key]?.memorized) continue;
    const study = activity(profile, key, 'memorize', day, logged);
    study.memorized = day;
    study.due = day;
    award(profile, `memorized.${key}`, 10);
    chapters.add(verse.surah);
  }
  if (!chapters.size) return;

  for (const id of chapters) {
    if (quran.surahs[id - 1].verses.every(item => profile.verses[item.ref]?.memorized)) award(profile, `surah.${id}`, 50);
  }
  const date = new Date(`${day}T12:00:00`);
  const weekStart = shiftDay(day, -((date.getDay() + 6) % 7));
  const weekEnd = shiftDay(weekStart, 6);
  const counts = new Map<string, number>();
  for (const item of Object.values(profile.verses)) {
    const learned = item.memorized;
    if (learned && learned >= weekStart && learned <= weekEnd) counts.set(learned, (counts.get(learned) ?? 0) + 1);
  }
  const goal = profile.settings.goal;
  if ((counts.get(day) ?? 0) >= goal) award(profile, `goal.${day}`, 30);
  if (counts.size === 7 && [...counts.values()].every(count => count >= goal)) award(profile, `weekly.${weekStart}`, 100);
}

export function markStudy(profile: Profile, quran: Quran, key: Ref, kind: Event['kind'], day = dayKey()) {
  if (kind === 'memorize') {
    recordMemorization(profile, quran, [key], day);
    return;
  }
  const verse = quran.byRef.get(key);
  if (!verse) return;
  const study = activity(profile, key, kind, day);
  if (kind === 'read') {
    study.read = day;
    profile.reading[verse.surah] = verse.number;
  } else if (kind === 'listen') {
    study.listened = day;
  } else {
    updateReview(profile, key, true, day);
    award(profile, `review.${day}`, 20);
  }
}
export function updateReview(profile: Profile, key: Ref, correct: boolean, day = dayKey()) {
  const study = profile.verses[key] ??= {};
  study.level = correct ? Math.min((study.level ?? 0) + 1, profile.settings.schedule.length - 1) : 0;
  study.due = shiftDay(day, profile.settings.schedule[study.level]);
  study.errors = correct ? Math.max(0, (study.errors ?? 0) - 1) : (study.errors ?? 0) + 1;
  if (correct) study.reviewed = day;
}
export function finishGame(profile: Profile, session: Session) {
  if (profile.sessions.some(previous => previous.id === session.id)) return;
  profile.sessions.push(session);
  let streak = 0;
  for (const answer of session.answers) {
    const distinct = new Set([answer.ref, ...(answer.extras ?? [])]);
    for (const key of distinct) {
      const study = profile.verses[key];
      if (!answer.correct || study?.due || study?.memorized) updateReview(profile, key, answer.correct, session.day);
      profile.recent[key.split(':')[0]] = new Date().toISOString();
    }
    streak = answer.correct ? streak + 1 : 0;
    if (answer.correct) award(profile, `answer.${answer.id}`, 10 + (streak % 3 === 0 ? 5 : 0));
  }
}

export function revisionQueue(profile: Profile, quran: Quran, today = dayKey()) {
  const accuracy = new Map<number, { total: number; correct: number }>();
  for (const session of profile.sessions) for (const attempt of session.answers) {
    const id = Number(attempt.ref.split(':')[0]);
    const stat = accuracy.get(id) ?? { total: 0, correct: 0 };
    stat.total++;
    stat.correct += Number(attempt.correct);
    accuracy.set(id, stat);
  }
  const candidates = new Map<Ref, number>();
  for (const [key, study] of Object.entries(profile.verses)) {
    if (!validRef(key) || !quran.byRef.has(key) || !study.due || study.due > today) continue;
    const stat = accuracy.get(Number(key.split(':')[0]));
    const overdue = Math.max(0, (Date.parse(today) - Date.parse(study.due)) / 86400000);
    candidates.set(key, (study.errors ?? 0) * 10 + overdue + (stat ? 5 * (1 - stat.correct / stat.total) : 0));
  }
  return [...candidates].sort((a, b) => b[1] - a[1]).map(([key]) => quran.byRef.get(key)!);
}
export function stats(profile: Profile, quran: Quran) {
  const answers = profile.sessions.flatMap(session => session.answers);
  const points = Object.values(profile.rewards).reduce((sum, item) => sum + item, 0);
  const days = [...profile.events.map(event => event.day), ...profile.sessions.filter(session => session.answers.length).map(session => session.day)];
  const entries = Object.entries(profile.verses).filter(([key]) => validRef(key) && quran.byRef.has(key));
  return {
    answers, points, days, streak: streaks(days), stars: Math.floor(points / 50), level: 1 + Math.floor(points / 150),
    learned: entries.filter(([, item]) => item.memorized).length,
    today: entries.filter(([, item]) => item.memorized === dayKey()).length,
    read: entries.filter(([, item]) => item.read).length,
    listened: entries.filter(([, item]) => item.listened).length,
    reviewed: entries.filter(([, item]) => item.reviewed).length,
    completed: quran.surahs.filter(surah => surah.verses.every(ayah => profile.verses[ayah.ref]?.memorized)),
    correct: answers.filter(item => item.correct).length,
  };
}
