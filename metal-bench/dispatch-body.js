// The WebGPU dispatch chain, as the body of an async function returning a JSON string.
// Run by webgpu-dispatch.mjs in Chromium and by WKBench.swift in the system's web view (WebKit).

  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter.features.has('timestamp-query')) return JSON.stringify({ error: 'no timestamp-query' });
  const device = await adapter.requestDevice({ requiredFeatures: ['timestamp-query'] });
  const info = adapter.info || {};
  const module = device.createShaderModule({ code: `
    @group(0) @binding(0) var<storage, read> a: array<f32>;
    @group(0) @binding(1) var<storage, read_write> b: array<f32>;
    @group(0) @binding(2) var<uniform> n: u32;
    @compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
      if (g.x >= n || g.y >= n) { return; }
      let x0 = select(g.x - 1u, 0u, g.x == 0u); let x1 = min(g.x + 1u, n - 1u);
      let y0 = select(g.y - 1u, 0u, g.y == 0u); let y1 = min(g.y + 1u, n - 1u);
      b[g.y * n + g.x] = 0.25 * (a[g.y * n + x0] + a[g.y * n + x1] + a[y0 * n + g.x] + a[y1 * n + g.x]);
    }` });
  const pipe = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
  const qs = device.createQuerySet({ type: 'timestamp', count: 2 });
  const res = device.createBuffer({ size: 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
  const rd = device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const median = (v) => v.slice().sort((x, y) => x - y)[v.length >> 1];
  const chain = async (n, count) => {
    const A = device.createBuffer({ size: n * n * 4, usage: GPUBufferUsage.STORAGE });
    const B = device.createBuffer({ size: n * n * 4, usage: GPUBufferUsage.STORAGE });
    const U = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(U, 0, new Uint32Array([n, 0, 0, 0]));
    const bg = (x, y) => device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [
      { binding: 0, resource: { buffer: x } }, { binding: 1, resource: { buffer: y } }, { binding: 2, resource: { buffer: U } }] });
    const g0 = bg(A, B), g1 = bg(B, A);
    const times = [];
    for (let r = 0; r < 9; r++) {
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass({ timestampWrites: { querySet: qs, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 } });
      pass.setPipeline(pipe);
      const wg = Math.ceil(n / 8);
      for (let i = 0; i < count; i++) { pass.setBindGroup(0, i % 2 ? g1 : g0); pass.dispatchWorkgroups(wg, wg); }
      pass.end();
      enc.resolveQuerySet(qs, 0, 2, res, 0);
      enc.copyBufferToBuffer(res, 0, rd, 0, 16);
      device.queue.submit([enc.finish()]);
      await rd.mapAsync(GPUMapMode.READ);
      const t = new BigUint64Array(rd.getMappedRange().slice(0));
      rd.unmap();
      times.push(Number(t[1] - t[0]) / 1e6);
    }
    A.destroy(); B.destroy(); U.destroy();
    return median(times.slice(2));
  };
  const rows = [];
  for (const n of [256, 512, 768, 1024]) {
    const t100 = await chain(n, 100), t400 = await chain(n, 400);
    const b = (t400 - t100) / 300 * 1000, a = t100 - 100 * b / 1000;
    rows.push({ grid: n, ms100: t100, ms400: t400, usPerDispatch: b, fixedMs: a, ms370: a + 370 * b / 1000 });
  }
  return JSON.stringify({ ua: navigator.userAgent, adapter: { vendor: info.vendor, architecture: info.architecture, device: info.device, description: info.description }, dispatch: rows });
