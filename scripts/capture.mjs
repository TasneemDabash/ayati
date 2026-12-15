import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const base = process.env.AYATI_BASE_URL ?? 'http://127.0.0.1:4174/';
const output = process.env.AYATI_OUTPUT ?? 'delivery';
const browser = await chromium.launch({ executablePath: process.env.AYATI_BROWSER });
await mkdir(output, { recursive: true });
try {
  for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, locale: 'ar', timezoneId: 'Asia/Hebron', colorScheme: 'light' });
    const page = await context.newPage();
    const issues = [];
    page.on('pageerror', error => issues.push(error.message));
    page.on('response', response => { if (response.status() >= 400) issues.push(`${response.status()} ${response.url()}`); });
    await page.goto(base);
    await page.getByRole('heading', { name: /رحلتك مع القرآن/ }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${output}/ayati-${name}.png`, fullPage: false, animations: 'disabled' });
    const fonts = await page.evaluate(() => [...document.fonts].filter(font => font.status === 'loaded').map(font => font.family));
    console.log(JSON.stringify({ name, issues, fonts, width: await page.evaluate(() => document.documentElement.scrollWidth) }));
    if (issues.length) process.exitCode = 1;
    await context.close();
  }
} finally {
  await browser.close();
}
