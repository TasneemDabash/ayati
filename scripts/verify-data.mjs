import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const files = {
  'quran-uthmani.xml': '203f0f1bf3158b1e5be4ab9f8f6870e570aab6d9a626fe6192a70b75d4afe0fd',
  'quran-simple.xml': '140787b7c399b11d54bfa72c237075916084232efa8a4cddf704cc8a2a74b1fe',
  'quran-data.xml': '8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a',
};
for (const [filename, expected] of Object.entries(files)) {
  const data = readFileSync(new URL(`../public/data/${filename}`, import.meta.url));
  if (createHash('sha256').update(data).digest('hex') !== expected) {
    throw new Error(`Source checksum mismatch: ${filename}`);
  }
}
console.log('Official Tanzil source checksums verified.');

const model = readFileSync(new URL('../public/tajweed-audio/hisnlabs-v2-int8.onnx', import.meta.url));
const modelHash = createHash('sha256').update(model).digest('hex');
if (modelHash !== '79cca1a2fc7ef81e325a3071a5f26cfec69203ef2c63177549065cdc1022c373') {
  throw Error('Tajweed model checksum mismatch');
}
console.log('Pinned HisnLabs Tajweed model checksum verified.');
