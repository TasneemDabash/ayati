import type { Ref } from '../quran';
import type { Practice } from './assessment';

// The benchmark uses the last eight words of Al-Ma'idah 5:109. This is a
// non-display reference in Quranic Phonetic Script, including a stop at the end.
const script = 'قَاالُۥۥلَااعِلمَلَنَااااءِننننَكَءَںںںتَعَللَاامُلغُيُۥۥۥۥبڇ';
const ghunnah = script.indexOf('نننن');
const ikhfa = script.indexOf('ںںں');

export const practiceRef: Ref = '5:109';
export const practiceStart = 7;
export const practice: Practice = {
  script,
  sites: [
    { rule: 'ghunnah-mushaddadah', start: ghunnah, end: ghunnah + 4, word: 11 },
    { rule: 'ikhfa-haqiqi', start: ikhfa, end: ikhfa + 3, word: 12 },
  ],
};
