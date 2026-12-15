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
