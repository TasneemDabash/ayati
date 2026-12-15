import { annotate, HAFS_SAKT_SITES, RULE_META, type RuleId } from 'ghunna/core';
import type { Ayah } from '../quran';

export const ruleGroups = [
  { id: 'noon', title: 'النون الساكنة والتنوين', rules: ['izhar-halqi', 'izhar-mutlaq', 'idgham-bighunnah', 'idgham-bila-ghunnah', 'iqlab', 'ikhfa-haqiqi'] },
  { id: 'meem', title: 'الميم الساكنة', rules: ['izhar-shafawi', 'idgham-shafawi', 'ikhfa-shafawi'] },
  { id: 'ghunnah', title: 'الغنّة المشدّدة', rules: ['ghunnah-mushaddadah'] },
  { id: 'other', title: 'المدود والقلقلة', rules: [
    'madd-tabii', 'madd-badal', 'madd-muttasil', 'madd-munfasil', 'madd-arid-lissukun', 'madd-lin',
    'madd-lazim-kalimi-muthaqqal', 'madd-lazim-kalimi-mukhaffaf', 'madd-lazim-harfi-muthaqqal',
    'madd-lazim-harfi-mukhaffaf', 'madd-iwad', 'qalqalah-sughra', 'qalqalah-kubra',
  ] },
] as const satisfies readonly { id: string; title: string; rules: readonly RuleId[] }[];

export const ruleGuide: Partial<Record<RuleId, string>> = {
  'izhar-halqi': 'أظهر النون الساكنة أو التنوين بوضوح قبل أحد حروف الحلق.',
  'izhar-mutlaq': 'أظهر النون الساكنة إذا جاء بعدها الياء أو الواو في الكلمة نفسها في هذا الموضع.',
  'idgham-bighunnah': 'أدغم النون الساكنة أو التنوين في الحرف التالي مع الغنّة.',
  'idgham-bila-ghunnah': 'أدغم النون الساكنة أو التنوين في اللام أو الراء من غير غنّة الإدغام.',
  iqlab: 'اقلب النون الساكنة أو التنوين ميمًا مخفاة مع الغنّة عند الباء.',
  'ikhfa-haqiqi': 'أخفِ النون الساكنة أو التنوين عند الحرف التالي مع الغنّة.',
  'izhar-shafawi': 'أظهر الميم الساكنة بوضوح عند وصلها بالحرف التالي.',
  'idgham-shafawi': 'أدغم الميم الساكنة في الميم التي تليها مع الغنّة.',
  'ikhfa-shafawi': 'أخفِ الميم الساكنة عند الباء مع الغنّة.',
  'ghunnah-mushaddadah': 'أظهر الغنّة في النون أو الميم المشدّدة.',
  'qalqalah-sughra': 'قلقل الحرف الساكن من حروف «قطب جد» من غير أن تضيف حركة.',
  'qalqalah-kubra': 'قلقل حرف القلقلة عند الوقف عليه من غير أن تضيف حركة.',
};

export const ruleName = (rule: RuleId) => RULE_META[rule].name.arabic;

const known = new Set<RuleId>(ruleGroups.flatMap(group => group.rules));

export function positions(verse: Ayah) {
  const offsets = [0];
  for (const point of verse.text) offsets.push(offsets[offsets.length - 1] + point.length);
  const saktAfterWord = HAFS_SAKT_SITES.filter(site => site.surah === verse.surah && site.ayah === verse.number).map(site => site.afterWord);
  const annotations = annotate(verse.text, { mode: 'stop', startFresh: true, saktAfterWord });
  return annotations.filter(item => known.has(item.rule)).flatMap(item => {
    const offset = offsets[item.range[0]];
    const index = verse.words.findIndex(word => offset >= word.start && offset < word.end);
    if (index === -1) return [];
    return [{ rule: item.rule, index, offset, atStop: item.waqfDependent }];
  });
}
