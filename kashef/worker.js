// Runs the model off the main thread so the page stays responsive.
const MODEL_URL = "https://huggingface.co/21amd21/smaug-ai-image-detector-web/resolve/main/model.onnx";
const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
let ort = null, session = null, eps = '';

async function modelBuffer() {
  const cache = 'caches' in self ? await caches.open('muayad-detector-v1') : null;
  let res = cache ? await cache.match(MODEL_URL) : null;
  if (res) { postMessage({ t: 'prog', p: 1, cached: true }); return new Uint8Array(await res.arrayBuffer()); }
  res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error('تعذّر تحميل النموذج (' + res.status + ')');
  const total = +res.headers.get('content-length') || 181e6;
  const reader = res.body.getReader(); const chunks = []; let got = 0, last = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    chunks.push(value); got += value.length;
    const now = Date.now(); if (now - last > 200) { last = now; postMessage({ t: 'prog', p: Math.min(.99, got / total) }); }
  }
  const buf = new Uint8Array(got); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  if (cache) { try { await cache.put(MODEL_URL, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) {} }
  postMessage({ t: 'prog', p: 1 }); return buf;
}

async function load() {
  if (session) return;
  postMessage({ t: 'stage', s: 'engine' });
  ort = await import(ORT_BASE + 'ort.webgpu.min.mjs');
  ort.env.wasm.wasmPaths = ORT_BASE;
  postMessage({ t: 'stage', s: 'download' });
  const buf = await modelBuffer();
  postMessage({ t: 'stage', s: 'start' });
  const list = (self.navigator && navigator.gpu) ? ['webgpu', 'wasm'] : ['wasm'];
  session = await ort.InferenceSession.create(buf, { executionProviders: list, graphOptimizationLevel: 'disabled' });
  eps = list[0];
}

onmessage = async (e) => {
  const m = e.data;
  try {
    if (m.t === 'load') { await load(); postMessage({ t: 'ready', eps }); }
    if (m.t === 'run') {
      await load();
      postMessage({ t: 'stage', s: 'analyze' });
      const t0 = performance.now();
      const out = await session.run({ pixels: new ort.Tensor('float32', m.data, [m.n, 3, m.C, m.C]) });
      const lg = Array.from(out.logits.data); const mean = lg.reduce((a, b) => a + b, 0) / lg.length;
      postMessage({ t: 'done', p: 1 / (1 + Math.exp(-mean)), eps, ms: Math.round(performance.now() - t0) });
    }
  } catch (err) { postMessage({ t: 'err', msg: String(err && err.message || err) }); }
};
