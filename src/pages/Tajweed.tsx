import { AudioLines, Headphones } from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AudioBar, useAudio } from '../audio';
import { useApp } from '../context';
import { markStudy } from '../progress';
import { num } from '../quran';
import AudioPractice from '../tajweed/AudioPractice';
import { positions, ruleGroups, ruleGuide, ruleName } from '../tajweed/rules';
import { Title } from '../ui';
import { QuranText, VerseEnd } from './Reader';

export default function Tajweed() {
  const { quran, profile, update } = useApp();
  const { play, stop } = useAudio();
  const [params] = useSearchParams();
  const [playerArea, setPlayerArea] = useState<'lesson' | 'exercise'>('lesson');
  const requested = quran.surahs[Number(params.get('surah')) - 1] ?? quran.surahs[113];
  const [surah, setSurah] = useState(requested);
  const [number, setNumber] = useState(() => {
    const index = Number(params.get('ayah'));
    return Number.isInteger(index) && index >= 1 && index <= requested.count ? index : Math.min(4, requested.count);
  });
  const verse = surah.verses[number - 1];
  const occurrences = useMemo(() => positions(verse), [verse]);
  const marked = new Set(occurrences.map(item => item.index));

  useEffect(() => stop, [stop]);

  return <>
    <Title title="التجويد" desc="تعلّم أحكام الآيات برواية حفص عن عاصم، واستمع إليها وجرّب تطبيقها." />
    <section className="panel study-card tajweed-lesson" aria-label="أحكام الآية">
      <div className="inline-settings">
        <label>السورة<select value={surah.id} onChange={event => {
          setSurah(quran.surahs[Number(event.target.value) - 1]);
          setNumber(1);
          stop();
        }}>{quran.surahs.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>الآية<select value={number} onChange={event => { setNumber(Number(event.target.value)); stop(); }}>
          {surah.verses.map(ayah => <option value={ayah.number} key={ayah.ref}>{num(ayah.number)}</option>)}
        </select></label>
        <button type="button" className="button secondary" onClick={() => {
          setPlayerArea('lesson');
          play([verse.ref], 0, {
            reciter: profile.settings.reciter, speed: profile.settings.speed,
            onPlayed: key => update(item => markStudy(item, quran, key, 'listen')),
          });
        }}><Headphones size={18} aria-hidden="true" /> استمع إلى الآية</button>
        <button className="button primary" type="button" onClick={() => {
          const panel = document.getElementById('tajweed-check');
          if (panel instanceof HTMLDetailsElement) panel.open = true;
          panel?.querySelector('summary')?.focus();
        }}><AudioLines size={18} aria-hidden="true" /> فحص تسجيل</button>
      </div>
      {playerArea === 'lesson' && <AudioBar />}
      <p className="tajweed-verse" translate="no">
        {verse.words.map((word, index) => <Fragment key={word.start}>
          <QuranText>{verse.text.slice(index ? verse.words[index - 1].end : 0, word.start)}</QuranText>
          <QuranText className={marked.has(index) ? 'tajweed-mark' : ''}>{word.text}</QuranText>
        </Fragment>)}
        <QuranText>{verse.text.slice(verse.words.at(-1)?.end ?? 0)}</QuranText> <VerseEnd number={number} />
      </p>
      <p className="tajweed-context">الأحكام أدناه عند وصل كلمات الآية والوقف في آخرها.</p>
      {!occurrences.length && <p>لا تظهر أحكام من المجموعات المعروضة في هذه الآية.</p>}
      {ruleGroups.map(group => {
        const matching = occurrences.filter(item => (group.rules as readonly string[]).includes(item.rule));
        if (!matching.length) return null;
        return <section key={group.id} className="tajweed-group">
          <h2>{group.title}</h2>
          <ul className="plain-list">{matching.map((item, index) => <li key={`${item.rule}-${item.offset}-${index}`}>
            <div className="tajweed-rule"><strong>{ruleName(item.rule)}</strong><QuranText>{verse.words[item.index].text}</QuranText></div>
            {ruleGuide[item.rule] && <p>{ruleGuide[item.rule]}</p>}
          </li>)}</ul>
        </section>;
      })}
    </section>
    <AudioPractice showPlayer={playerArea === 'exercise'} onListen={() => setPlayerArea('exercise')} />
  </>;
}
