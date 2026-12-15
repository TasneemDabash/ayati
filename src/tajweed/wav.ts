export const maxRecordingSeconds = 29;

// PCM WAV decoding also works in browsers whose native media decoder cannot
// open local WAV files. Use the browser decoder for other supported formats.
export function readPcm16(bytes: ArrayBuffer) {
  if (bytes.byteLength < 44) return;
  const view = new DataView(bytes);
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57415645) return;

  let format: { channels: number; rate: number; align: number } | undefined;
  let audio: { start: number; length: number } | undefined;
  for (let offset = 12; offset + 8 <= bytes.byteLength;) {
    const tag = view.getUint32(offset);
    const length = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (length > bytes.byteLength - start) return;
    if (tag === 0x666d7420 && length >= 16) {
      const encoding = view.getUint16(start, true);
      const channels = view.getUint16(start + 2, true);
      const rate = view.getUint32(start + 4, true);
      const align = view.getUint16(start + 12, true);
      const bits = view.getUint16(start + 14, true);
      if (encoding !== 1 || bits !== 16 || channels < 1 || channels > 8 || align !== channels * 2 || rate < 8_000 || rate > 192_000) return;
      format = { channels, rate, align };
    }
    if (tag === 0x64617461) audio = { start, length };
    if (format && audio) break;
    offset = start + length + (length % 2);
  }
  if (!format || !audio) return;

  const { channels, rate, align } = format;
  const frames = Math.floor(audio.length / align);
  if (frames < rate || frames > maxRecordingSeconds * rate) throw Error('duration');
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel++) sum += view.getInt16(audio.start + i * align + channel * 2, true);
    samples[i] = sum / (32768 * channels);
  }
  return { samples, rate };
}
