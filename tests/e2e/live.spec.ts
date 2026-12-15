import { expect, test } from '@playwright/test';

test('Quran Foundation streams an actual Al-Ikhlas verse in the browser', async ({ page }) => {
  test.skip(!process.env.AYATI_VERIFY_AUDIO, 'Set AYATI_VERIFY_AUDIO=1 for the external provider test.');
  await page.goto('./#/read/112');
  const loaded = page.waitForResponse(response => response.url().includes('/Alafasy/mp3/112001.mp3'), { timeout: 30000 });
  await page.getByRole('button', { name: 'استمع إلى الآية ١', exact: true }).click();
  const response = await loaded;
  expect([200, 206]).toContain(response.status());
  expect(response.headers()['content-type']).toMatch(/audio\//i);
  await expect.poll(() => page.locator('audio').evaluate(audio => (audio as HTMLAudioElement).currentTime), { timeout: 20000 }).toBeGreaterThan(0);
});

test('a real Hafs practice recording is processed without an audio upload', async ({ page }) => {
  const filename = process.env.AYATI_TAJWEED_WAV;
  test.skip(!filename, 'Set AYATI_TAJWEED_WAV to a permitted local practice clip.');
  const requests: { method: string; url: string }[] = [];
  page.on('request', request => requests.push({ method: request.method(), url: request.url() }));
  await page.goto('./#/tajweed');
  await page.getByRole('button', { name: 'فحص تسجيل', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles(filename!);
  expect(requests.some(item => item.url.includes('hisnlabs-v2-int8.onnx'))).toBe(false);
  await page.getByRole('button', { name: 'افحص التسجيل', exact: true }).click();
  const findings = page.getByRole('region', { name: 'نتيجة الفحص' });
  await expect(findings.getByText('ملاحظات على المقطع')).toBeVisible({ timeout: 60000 });
  await expect(findings.getByRole('button', { name: 'استمع من الموضع' }).first()).toBeVisible();
  if (process.env.AYATI_TAJWEED_EXPECT) await expect(findings.getByText(process.env.AYATI_TAJWEED_EXPECT, { exact: false })).toBeVisible();
  expect(requests.some(item => item.url.includes('hisnlabs-v2-int8.onnx'))).toBe(true);
  const origin = new URL(page.url()).origin;
  expect(requests.filter(item => !item.url.startsWith('blob:') && (item.method !== 'GET' || new URL(item.url).origin !== origin))).toEqual([]);
});
