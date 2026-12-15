export const sampleRate = 16_000;
export const leadSeconds = 0.4;
const fftSize = 400;
const hop = 160;
const bins = fftSize / 2 + 1;
const bands = 80;

function hzToMel(hz: number) {
  return hz < 1000 ? hz * 0.015 : 15 + Math.log(hz / 1000) * (27 / Math.log(6.4));
}
function melToHz(mel: number) {
  return mel < 15 ? mel / 0.015 : 1000 * Math.exp((mel - 15) * (Math.log(6.4) / 27));
}

function melFilters() {
  const ends = Array.from({ length: bands + 2 }, (_, i) => melToHz(hzToMel(sampleRate / 2) * i / (bands + 1)));
  return ends.slice(0, bands).map((left, index) => {
    const center = ends[index + 1];
    const right = ends[index + 2];
    const coeffs = new Float32Array(bins);
    const step = sampleRate / fftSize;
    const start = Math.ceil(left / step);
    const end = Math.min(bins, Math.ceil(right / step));
    for (let bin = start; bin < end; bin++) {
      const hz = bin * step;
      coeffs[bin] = Math.max(0, Math.min((hz - left) / (center - left), (right - hz) / (right - center))) * 2 / (right - left);
    }
    return { coeffs, start, end };
  });
}

function dftBasis() {
  const re = new Float32Array(bins * fftSize);
  const im = new Float32Array(re.length);
  for (let i = 0; i < fftSize; i++) {
    const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / fftSize);
    for (let bin = 0; bin < bins; bin++) {
      const angle = -2 * Math.PI * bin * i / fftSize;
      re[bin * fftSize + i] = Math.cos(angle) * window;
      im[bin * fftSize + i] = Math.sin(angle) * window;
    }
  }
  return { re, im };
}

export function whisperFeatures(samples: Float32Array) {
  const lead = sampleRate * leadSeconds;
  const audio = new Float32Array(samples.length + 2 * lead);
  audio.set(samples, lead);
  const frames = Math.min(3000, 2 * Math.floor(audio.length / (2 * hop)));
  const features = new Float32Array(bands * frames);
  const { re, im } = dftBasis();
  const filters = melFilters();
  const frame = new Float32Array(fftSize);
  const power = new Float32Array(bins);
  let peak = -Infinity;

  for (let k = 0; k < frames; k++) {
    for (let i = 0; i < fftSize; i++) {
      const at = k * hop + i - fftSize / 2;
      const reflected = at < 0 ? -at : at >= audio.length ? 2 * audio.length - at - 2 : at;
      frame[i] = audio[reflected];
    }
    for (let bin = 0; bin < bins; bin++) {
      let real = 0;
      let imaginary = 0;
      const offset = bin * fftSize;
      for (let i = 0; i < fftSize; i++) {
        real += frame[i] * re[offset + i];
        imaginary += frame[i] * im[offset + i];
      }
      power[bin] = real ** 2 + imaginary ** 2;
    }
    for (const [band, filter] of filters.entries()) {
      let energy = 0;
      for (let bin = filter.start; bin < filter.end; bin++) energy += filter.coeffs[bin] * power[bin];
      const log = Math.log10(Math.max(1e-10, energy));
      features[band * frames + k] = log;
      peak = Math.max(peak, log);
    }
  }
  for (let i = 0; i < features.length; i++) features[i] = (Math.max(features[i], peak - 8) + 4) / 4;
  return { features, frames, duration: audio.length / sampleRate };
}
