import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import wasmModule from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url';
import wasmBinary from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { whisperFeatures } from './features';
import { decodeTokens, type AudioMessage, type AudioRequest, type AudioResponse } from './recognition';

async function getAsset(url: URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(150_000) });
  if (!response.ok) throw Error('Tajweed resource unavailable');
  return response.arrayBuffer();
}

async function analyze({ pcm, assetBase }: AudioRequest): Promise<AudioResponse> {
  let energy = 0;
  for (const sample of pcm) energy += sample * sample;
  if (!pcm.length || Math.sqrt(energy / pcm.length) < 0.002) return { issue: 'silent' };
  const loading: AudioMessage = { phase: 'loading' };
  self.postMessage(loading);
  const [model, wasm] = await Promise.all([
    getAsset(new URL('hisnlabs-v2-int8.onnx', assetBase)),
    getAsset(new URL(wasmBinary, self.location.href)),
  ]);
  env.wasm.numThreads = 1;
  env.wasm.wasmBinary = wasm;
  env.wasm.wasmPaths = {
    mjs: new URL(wasmModule, self.location.href).href,
  };
  const analyzing: AudioMessage = { phase: 'analyzing' };
  self.postMessage(analyzing);
  const session = await InferenceSession.create(model, { executionProviders: ['wasm'] });
  try {
    const { features, frames, duration } = whisperFeatures(pcm);
    const result = await session.run({
      mel: new Tensor('float32', features, [1, 80, frames]),
      riwaya: new Tensor('int64', [0n], [1]),
    });
    const output = result[session.outputNames[0]];
    if (!(output.data instanceof Float32Array) || output.dims.length !== 3) throw Error('Unsupported model output');
    return { tokens: decodeTokens(output.data, output.dims[1], output.dims[2], duration) };
  } finally {
    await session.release();
  }
}

self.addEventListener('message', (event: MessageEvent<AudioRequest>) => {
  void analyze(event.data).then(result => self.postMessage(result), () => {
    const result: AudioResponse = { issue: 'unavailable' };
    self.postMessage(result);
  });
});
