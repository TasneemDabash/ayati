import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { parseQuran } from '../../src/quran';
import { generate, labelText, type Question, type Scope } from '../../src/questions';
import { games, KEY, type Game, type Difficulty } from '../../src/progress';

const file = (name: string) => readFileSync(new URL(`../../public/data/${name}`, import.meta.url), 'utf8');
const quran = parseQuran(file('quran-uthmani.xml'), file('quran-simple.xml'), file('quran-data.xml'));
const clock = new Date('2026-12-15T10:00:00+02:00');
const home = async (page: Page) => {
  await page.clock.setFixedTime(clock);
  await page.goto('./');
  await expect(page.getByRole('heading', { name: /رحلتك مع القرآن/ })).toBeVisible();
};
async function openRoute(page: Page, path: string) {
  await page.goto(`./#${path}`);
}
function audioFixture() {
  const wav = Buffer.alloc(16044);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(16000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  return wav;
}
const fakeAudio = (page: Page) => page.route('https://verses.quran.foundation/**', route =>
  route.fulfill({ status: 200, contentType: 'audio/wav', body: audioFixture() }));
async function answer(page: Page, question: Question, correct = true) {
  if (question.audio) await page.getByRole('button', { name: 'استمع إلى التلاوة', exact: true }).click();
  if (question.format === 'choice') {
    const answerIndex = correct ? question.answer : (question.answer + 1) % question.options.length;
    await page.getByRole('radio').nth(answerIndex).check();
  } else if (question.format === 'blank') {
    await page.getByRole('button', { name: 'كتابة الإجابة' }).click();
    const verse = quran.byRef.get(question.anchor)!;
    for (const [i, group] of question.masks.entries()) {
      await page.locator('.game-round input[lang=ar]').nth(i).fill(group.map(n => verse.words[n].aliases.at(-1)).join(' '));
    }
  } else if (question.format === 'memory') {
    for (const pair of new Set(question.cards.map(card => card.pair))) {
      const indexes = question.cards.flatMap((card, i) => card.pair === pair ? [i] : []);
      await page.locator('.memory-card').nth(indexes[0]).click();
      await page.locator('.memory-card').nth(indexes[1]).click();
    }
  } else {
    for (const label of question.original) {
      const button = page.locator('.tile-tray').getByRole('button', { name: labelText(quran, label).replace(/\s+/gu, ' '), exact: true }).first();
      await button.click();
    }
  }
  if (question.format !== 'memory') await page.getByRole('button', { name: 'تحقّق من الإجابة', exact: true }).click();
  const text = correct ? 'إجابة صحيحة، أحسنت!' : 'راجع الإجابة الصحيحة.';
  await expect(page.locator('.feedback').getByText(text, { exact: true })).toBeVisible();
}
async function playGenerated(page: Page, game: Game, difficulty: Difficulty, scope: Scope, count: number, recent: string[] = [], firstWrong = false) {
  const questions = generate(quran, game, difficulty, scope, +clock, count, recent);
  expect(questions.length).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'ابدأ الجولة' }).click();
  for (const [i, question] of questions.entries()) {
    await answer(page, question, !(i === 0 && firstWrong));
    await page.getByRole('button', { name: i === questions.length - 1 ? 'عرض النتيجة' : 'السؤال التالي', exact: true }).click();
  }
  await expect(page.getByRole('heading', { name: 'نتيجة الجولة' })).toBeVisible();
  return questions;
}

test('local profile, Al-Ikhlas, repetition, games, certificate, backup and theme persistence', async ({ page }) => {
  await fakeAudio(page);
  await home(page);
  await openRoute(page, '/settings');
  await page.getByRole('button', { name: 'ملف جديد' }).click();
  await page.getByLabel('اسم الملف الجديد').fill('ليلى');
  await page.getByRole('button', { name: 'إنشاء الملف' }).click();
  await expect(page.getByLabel('الملف النشط')).toHaveValue(/.{8,}/);
  await openRoute(page, '/library');
  await page.getByLabel('ابحث باسم السورة أو رقمها').fill('١١٢');
  await page.getByRole('link', { name: 'قراءة', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'سورة الإخلاص' })).toBeVisible();
  await expect(page.locator('.verse-row')).toHaveCount(4);
  await page.getByRole('button', { name: 'استمع إلى الآية ١', exact: true }).click();
  await expect(page.getByRole('region', { name: 'مشغّل التلاوة' })).toBeVisible();
  await page.getByRole('button', { name: 'إشارة الآية ١', exact: true }).click();
  await page.getByRole('link', { name: 'ابدأ الحفظ' }).click();
  await page.getByRole('button', { name: 'استمع وكرّر', exact: true }).click();
  await page.getByLabel('مرات التكرار').selectOption('3');
  await page.getByRole('button', { name: 'شغّل التكرار' }).click();
  await expect(page.getByRole('region', { name: 'مشغّل التلاوة' })).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'سجّل الآية كمحفوظة' }).click();
    if (i < 3) await page.getByRole('button', { name: 'التالية', exact: true }).click();
  }
  await expect(page.getByText('أحسنت! سجّلت حفظ السورة كاملةً.')).toBeVisible();
  await openRoute(page, '/games/choice?surah=112');
  const first = await playGenerated(page, 'choice', 'easy', { surahs: [112] }, 5, [], true);
  await expect(page.getByRole('heading', { name: 'مراجعة الأخطاء' })).toBeVisible();
  await openRoute(page, '/games/blank?surah=112');
  const second = await playGenerated(page, 'blank', 'easy', { surahs: [112] }, 5, first.map(item => item.id));
  await openRoute(page, '/progress');
  await expect(page.getByRole('heading', { name: 'تقدّمي' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('من ٦٢٣٦ آية في المصحف')).toBeVisible();
  await openRoute(page, '/games/challenge?surah=112');
  await page.getByLabel('نطاق الأسئلة').selectOption('multiple');
  await page.getByLabel('ابحث لاختيار السور').fill('الناس');
  await page.getByRole('checkbox', { name: 'الناس', exact: true }).check();
  await page.getByLabel('عدد الأسئلة').selectOption('5');
  await playGenerated(page, 'challenge', 'easy', { surahs: [112, 114] }, 5, [...first, ...second].map(item => item.id));
  await expect(page.getByRole('heading', { name: 'الأداء حسب نوع السؤال' })).toBeVisible();

  await openRoute(page, '/settings');
  await page.getByRole('combobox', { name: 'المظهر', exact: true }).selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'تصدير التقدّم' }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('ayati-progress.json');
  await openRoute(page, '/achievements');
  await expect(page.getByRole('heading', { name: 'أول سورة' })).toBeVisible();
  await page.getByRole('combobox', { name: 'الإنجاز', exact: true }).selectOption('surah-112');
  await expect(page.getByRole('heading', { name: 'شهادة إنجاز تعليمي' })).toBeVisible();
  await expect(page.locator('.certificate h3')).toHaveText('ليلى');
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  const waitForCertificate = page.waitForEvent('download');
  await page.getByRole('button', { name: 'تنزيل صورة الشهادة' }).click();
  const png = await waitForCertificate;
  expect(png.suggestedFilename()).toBe('ayati-certificate.png');
  expect(readFileSync((await png.path())!).subarray(1, 4).toString()).toBe('PNG');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('navigation', { name: 'التنقّل على الجوال' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await openRoute(page, '/settings');
  await page.getByLabel('الملف النشط').selectOption('guest');
  await openRoute(page, '/progress');
  await expect(page.getByText('ستظهر الدقّة بعد الجولة الأولى')).toBeVisible();
});

for (const game of games.filter(item => !['choice', 'blank', 'challenge'].includes(item))) {
  test(`completes ${game} independently`, async ({ page }) => {
    await fakeAudio(page);
    await home(page);
    await openRoute(page, `/games/${game}?surah=112`);
    const difficulty = game === 'memory' ? 'medium' : 'easy';
    if (difficulty === 'medium') await page.getByRole('button', { name: 'متوسط', exact: true }).click();
    if (game === 'speed') await page.getByLabel('مدة الجولة').selectOption('0');
    await playGenerated(page, game, difficulty, { surahs: [112] }, game === 'memory' ? 1 : 5);
    await expect(page.getByRole('heading', { name: 'أحسنت على إتمام الجولة!' })).toBeVisible();
  });
}

test('offline reading, text games, safe storage and revision', async ({ page, context }) => {
  await home(page);
  await expect.poll(() => page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    return !!navigator.serviceWorker.controller;
  })).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: /رحلتك مع القرآن/ })).toBeVisible();
  await openRoute(page, '/read/114');
  await expect(page.locator('.verse-row')).toHaveCount(6);
  await openRoute(page, '/memorize/114');
  await page.getByRole('button', { name: 'سجّل الآية كمحفوظة' }).click();
  await openRoute(page, '/review');
  await expect(page.locator('.review-card').getByText('سورة الناس · الآية ١')).toBeVisible();
  await page.getByRole('button', { name: 'تمّت المراجعة' }).click();
  await expect(page.getByText('لا مراجعات مستحقّة اليوم')).toBeVisible();
  await openRoute(page, '/games/word-order?surah=114');
  await playGenerated(page, 'word-order', 'easy', { surahs: [114] }, 5);
  await expect.poll(() => page.evaluate(key => !!localStorage.getItem(key), KEY)).toBe(true);
});

test('audio route retries on failure and the listening game does not score a skipped clip', async ({ page }) => {
  let calls = 0;
  await page.route('https://verses.quran.foundation/**', async route => {
    calls++;
    if (calls < 2) await route.abort('failed');
    else await route.fulfill({ status: 200, contentType: 'audio/wav', body: audioFixture() });
  });
  await home(page);
  await openRoute(page, '/games/audio?surah=112');
  await page.getByRole('button', { name: 'ابدأ الجولة' }).click();
  await page.getByRole('button', { name: 'استمع إلى التلاوة', exact: true }).click();
  await expect(page.getByText(/تعذّر تشغيل التلاوة/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'تجاوز السؤال دون احتسابه' })).toBeVisible();
  await page.getByRole('button', { name: 'إعادة محاولة التلاوة', exact: true }).click();
  await expect(page.getByRole('radio').first()).toBeEnabled();
  expect(calls).toBeGreaterThanOrEqual(2);
  expect(await page.locator('.round-meta').getByText('٠ نقطة').count()).toBe(1);
});

test('layout and WCAG A/AA automated scan of core pages', async ({ page }) => {
  await home(page);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 940 });
    for (const [url, heading] of [['/', /رحلتك مع القرآن/], ['/library', 'مكتبة السور'], ['/read/112', 'سورة الإخلاص'], ['/games', 'مركز الألعاب'] ] as const) {
      await openRoute(page, url);
      await expect(page.getByRole('heading', { name: heading, exact: typeof heading === 'string' })).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
  for (const url of ['/', '/games', '/read/112', '/memorize/record', '/tajweed', '/settings']) {
    await openRoute(page, url);
    await page.locator('main h1').waitFor();
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations.map(item => ({ id: item.id, nodes: item.nodes.map(node => node.target) }))).toEqual([]);
  }
});

test('a timed round pauses and ends on the countdown', async ({ page }) => {
  await page.clock.install({ time: clock });
  await page.goto('./#/games/speed?surah=112');
  await page.getByLabel('مدة الجولة').selectOption('30');
  await page.getByRole('button', { name: 'ابدأ الجولة' }).click();
  await expect(page.getByRole('timer')).toContainText('٣٠');
  await page.getByRole('button', { name: 'إيقاف مؤقت', exact: true }).click();
  const pausedTime = await page.getByRole('timer').innerText();
  await page.clock.fastForward(31000);
  await expect(page.getByRole('timer')).toHaveText(pausedTime);
  await page.getByRole('button', { name: 'استئناف الجولة' }).click();
  await page.clock.fastForward(31000);
  await expect(page.getByRole('heading', { name: 'نتيجة الجولة' })).toBeVisible();
});

test('imports a backup into its own profile and confirms destructive changes', async ({ page }) => {
  await home(page);
  await openRoute(page, '/read/112');
  await page.getByRole('button', { name: 'إشارة الآية ١', exact: true }).click();
  await openRoute(page, '/settings');
  const waitForDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'تصدير التقدّم' }).click();
  const download = await waitForDownload;
  await page.locator('input[type=file]').setInputFiles((await download.path())!);
  const profile = page.getByRole('combobox', { name: 'الملف النشط' });
  await expect(profile.locator('option')).toHaveCount(2);
  await expect(profile).not.toHaveValue('guest');
  await page.getByRole('button', { name: 'تصفير التقدّم' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'إلغاء', exact: true }).click();
  await openRoute(page, '/read/112');
  await expect(page.getByRole('button', { name: 'إشارة الآية ١', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await openRoute(page, '/settings');
  await page.getByRole('button', { name: 'تصفير التقدّم' }).click();
  await page.getByRole('button', { name: 'تأكيد', exact: true }).click();
  await openRoute(page, '/read/112');
  await expect(page.getByRole('button', { name: 'إشارة الآية ١', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('records independently memorized surahs and selected ayahs together on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await home(page);
  await openRoute(page, '/memorize/112');
  await page.getByRole('link', { name: 'تسجيل الحفظ' }).click();
  await expect(page.getByRole('heading', { name: 'تسجيل الحفظ' })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'ابحث عن سورة' });
  await search.fill('١١٢');
  const ikhlas = page.getByRole('checkbox', { name: /^الإخلاص/ });
  await ikhlas.focus();
  await ikhlas.press('Space');
  await expect(ikhlas).toBeChecked();
  await search.fill('الفلق');
  await page.getByRole('checkbox', { name: /^الفلق/ }).check();

  await page.getByRole('button', { name: 'آيات محدّدة' }).click();
  await page.getByRole('combobox', { name: 'السورة', exact: true }).selectOption('114');
  await page.getByRole('combobox', { name: 'من الآية' }).selectOption('2');
  await page.getByRole('combobox', { name: 'إلى الآية' }).selectOption('3');
  await page.getByRole('button', { name: 'حدّد النطاق', exact: true }).click();
  await page.getByRole('checkbox', { name: /^الآية ٥ / }).check();
  await expect(page.getByText('عدد الآيات المحدّدة: ١٢')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'سجّل الحفظ', exact: true }).click();
  await expect(page.getByText('تم تسجيل الحفظ. عدد الآيات المضافة: ١٢.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'سجّل الحفظ', exact: true })).toBeDisabled();

  await openRoute(page, '/');
  await expect(page.getByText('١٢ من ٣ آيات')).toBeVisible();
  await openRoute(page, '/library');
  await page.getByRole('combobox', { name: 'الحالة' }).selectOption('completed');
  await expect(page.getByRole('heading', { name: 'الإخلاص', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'الفلق', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'الناس', exact: true })).toHaveCount(0);

  await page.getByRole('link', { name: 'تسجيل الحفظ' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'آيات محدّدة' }).click();
  await page.getByRole('combobox', { name: 'السورة', exact: true }).selectOption('114');
  await expect(page.getByRole('checkbox', { name: /^الآية ٢ / })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: /^الآية ٤ / })).toBeEnabled();
});

test('Tajweed is easy to find and only processes selected audio on request', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const heavyRequests: string[] = [];
  page.on('request', request => {
    if (/\.onnx$|\.wasm$/.test(request.url())) heavyRequests.push(request.url());
  });
  await home(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.getByRole('navigation', { name: 'التنقّل على الجوال' }).getByRole('link', { name: 'التجويد' }).click();
  await expect(page.getByRole('heading', { name: 'التجويد', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'النون الساكنة والتنوين' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'افحص التسجيل' })).toBeHidden();
  await page.getByRole('button', { name: 'فحص تسجيل', exact: true }).click();
  const submit = page.getByRole('button', { name: 'افحص التسجيل', exact: true });
  await expect(submit).toBeDisabled();
  await page.locator('input[type=file]').setInputFiles({ name: 'quiet.wav', mimeType: 'audio/wav', buffer: audioFixture() });
  await expect(page.getByText('جارٍ تحليل التسجيل على جهازك…')).toBeHidden();
  expect(heavyRequests).toEqual([]);
  await submit.click();
  await expect(page.getByText('الصوت منخفض جدًا. جرّب تسجيلًا أوضح.')).toBeVisible();
  expect(heavyRequests).toEqual([]);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

  await openRoute(page, '/read/105?ayah=4');
  await page.getByRole('link', { name: 'أحكام التجويد', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'السورة', exact: true })).toHaveValue('105');
  await expect(page.getByRole('combobox', { name: 'الآية', exact: true })).toHaveValue('4');
  await expect(page.getByRole('heading', { name: 'الميم الساكنة', exact: true })).toBeVisible();
});
