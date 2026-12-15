import { difficulties, games, initialState, modes, KEY, reciters, repeats, speeds, themes, type Profile, type State } from './progress';
import { validRef, type Quran } from './quran';

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const list = (value: unknown, max: number, validate: (item: unknown) => boolean) => Array.isArray(value) && value.length <= max && value.every(validate);
const integer = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
const number = (value: unknown, allowed: readonly number[]) => typeof value === 'number' && allowed.includes(value);
const oneOf = (value: unknown, values: readonly string[]) => typeof value === 'string' && values.includes(value);
const string = (value: unknown, length: number) => typeof value === 'string' && value.length <= length;
const date = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const timestamp = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value) && Number.isFinite(Date.parse(value));
const id = (value: unknown) => typeof value === 'string' && /^[\w.-]{1,220}$/.test(value) && !['__proto__', 'constructor', 'prototype'].includes(value);
const optional = (value: unknown, validator: (item: unknown) => boolean) => value === undefined || validator(value);
const map = (value: unknown, max: number, key: (entry: string) => boolean, check: (entry: unknown) => boolean) =>
  record(value) && Object.keys(value).length <= max && Object.entries(value).every(([k, v]) => key(k) && check(v));
const chapter = (value: unknown) => integer(value, 1, 114);
const chapterKey = (value: string) => /^\d{1,3}$/.test(value) && chapter(Number(value));
const verse = (value: unknown) => integer(value, 1, 286);

export function validateProfile(value: unknown, quran?: Quran): value is Profile {
  const reference = (key: unknown) => validRef(key) && (!quran || quran.byRef.has(key));
  if (!record(value) || !id(value.id) || !string(value.name, 60) || !record(value.settings)) return false;
  const settings = value.settings;
  if (!oneOf(settings.theme, themes) || !integer(settings.size, 22, 64) || !integer(settings.goal, 1, 100) ||
    !number(settings.repeat, repeats) || !number(settings.speed, speeds) || !integer(settings.gap, 0, 10) ||
    !oneOf(settings.reciter, reciters.map(item => item.id)) || !oneOf(settings.difficulty, difficulties) ||
    typeof settings.motion !== 'boolean' || !Array.isArray(settings.schedule) || settings.schedule.length !== 6 ||
    settings.schedule[0] !== 0 || !settings.schedule.every((item, i, all) => integer(item, 0, 365) && (!i || item > all[i - 1]))) return false;

  if (!map(value.verses, 6236, reference, item => record(item) && ['memorized', 'read', 'listened', 'due', 'reviewed'].every(field => optional(item[field], date)) &&
    optional(item.level, level => integer(level, 0, 5)) && optional(item.errors, n => integer(n, 0, 10000000)))) return false;
  if (!list(value.favorites, 114, chapter) || !list(value.bookmarks, 6236, reference) ||
    !map(value.reading, 114, chapterKey, verse) || !map(value.recent, 114, chapterKey, timestamp) ||
    !map(value.plans, 114, chapterKey, item => record(item) && oneOf(item.mode, modes) &&
      verse(item.current) && verse(item.start) && verse(item.end) && Number(item.start) <= Number(item.end) && Number(item.start) <= Number(item.current) && Number(item.current) <= Number(item.end)) ||
    !optional(value.last, reference)) return false;
  if (quran) {
    for (const [key, number] of Object.entries(value.reading as Profile['reading'])) {
      if (number > quran.surahs[Number(key) - 1].count) return false;
    }
    for (const [key, plan] of Object.entries(value.plans as Profile['plans'])) {
      if (plan.end > quran.surahs[Number(key) - 1].count) return false;
    }
  }
  const answer = (item: unknown) => record(item) && typeof item.id === 'string' && /^[\w.:,-]{1,220}$/.test(item.id) &&
    reference(item.ref) && oneOf(item.kind, ['missing', 'next', 'previous', 'surah', 'beginning', 'ending', 'position', 'blank', 'ayah-order', 'word-order', 'memory', 'audio-verse', 'audio-surah', 'audio-next', 'audio-word', 'audio-sequence']) &&
    typeof item.correct === 'boolean' && optional(item.extras, refs => list(refs, 12, reference));
  return list(value.sessions, 100000, item => record(item) && id(item.id) && oneOf(item.game, games) && oneOf(item.difficulty, difficulties) &&
    date(item.day) && integer(item.score, 0, 10000) && list(item.answers, 150, answer)) &&
    list(value.events, 500000, item => record(item) && date(item.day) && reference(item.ref) && oneOf(item.kind, ['read', 'listen', 'memorize', 'review'])) &&
    map(value.rewards, 600000, key => /^(memorized|surah|goal|weekly|review|answer)\.[\w.:,-]{1,220}$/.test(key), item => integer(item, 0, 100));
}

export function readState(storage: Pick<Storage, 'getItem'> = localStorage): State {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return initialState();
    const value: unknown = JSON.parse(raw);
    if (record(value) && value.version === 1 && Array.isArray(value.profiles) && value.profiles.length &&
      value.profiles.every(item => validateProfile(item)) && value.profiles.some(profile => profile.id === value.active) &&
      new Set(value.profiles.map(profile => profile.id)).size === value.profiles.length) return value as State;
  } catch {
    return initialState();
  }
  return initialState();
}

export function importBackup(raw: string, quran: Quran) {
  if (raw.length > 10_000_000) throw Error('Backup size');
  const backup: unknown = JSON.parse(raw);
  if (!record(backup) || backup.format !== 'ayati-profile' || backup.version !== 1 || !validateProfile(backup.profile, quran)) throw Error('Invalid backup');
  return backup.profile;
}
