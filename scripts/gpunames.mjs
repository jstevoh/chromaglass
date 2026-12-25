/*
  Node has no WebGPU, and the solver's modules read its flag names as they
  load. Imported first by a node check that only lays a plate on the CPU.
*/
for (const name of ['GPUTextureUsage', 'GPUBufferUsage', 'GPUShaderStage', 'GPUMapMode', 'GPUColorWrite']) {
  globalThis[name] ??= new Proxy({}, { get: () => 1 });
}
