#!/usr/bin/env node
/**
 * ChromaGlass Cartridge MCP Server (`kit/cartridge-mcp.mjs`, MIT).
 *
 * Zero-dependency stdio Model Context Protocol (MCP) server for Claude Code,
 * Cursor, and Antigravity. Lets AI coding agents query the authoritative
 * ChromaGlass v2.2 Cartridge uniform/texture spec, validate `.cgcart.json`
 * manifests, convert ISF `.fs` shaders, and push live Cartridges to a Lamp
 * CG-L1 over local LAN without copying prompt text by hand.
 *
 * Supports both Content-Length framed JSON-RPC 2.0 and newline-delimited JSON.
 *
 * Usage:
 *   node kit/cartridge-mcp.mjs              # stdio MCP server
 *   node kit/cartridge-mcp.mjs --self-test  # verify all tools in-process
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSchemaHelpers, pushCartridgeToLamp } from './cartridge-dev.mjs';

const SERVER_INFO = { name: 'chromaglass-cartridge', version: '2.3.0' };
const PROTOCOL_VERSION = '2024-11-05';

const CARTRIDGE_SPEC = {
  schema: 'chromaglass-cartridge',
  version: 2,
  studioVersion: '2.3',
  renderers: ['shader', 'wgsl', '2d', 'milk'],
  glslUniforms: {
    viewport: ['uRes (vec2)', 'iResolution (vec3)'],
    timing: ['uTime (float)', 'iTime (float)', 'uFrame (float)', 'iFrame (int)', 'uBpm (float)', 'uBeatPhase (float 0..1)', 'uBarPhase (float 0..1)'],
    audio: ['uBass (float)', 'uMid (float)', 'uTreble (float)', 'uLevel (float)', 'uHit (float)', 'uOnset (float)', 'uEnergy (float)'],
    stage: ['uGain (float)', 'uSpeed (float)', 'uLamp (float)', 'uNight (float)', 'uCol0 (vec3)', 'uCol1 (vec3)', 'uCol2 (vec3)'],
  },
  textures: [
    { unit: 0, name: 'uPrevFrame', wgslBinding: 7, alias: 'iChannel0', format: 'RGBA8 / RGBA16F', purpose: 'Ping-pong previous frame for phosphor trails & reaction-diffusion' },
    { unit: 1, name: 'uAudioTex', wgslBinding: 8, alias: 'iChannel1', format: '256x2 RGBA8', purpose: 'y=0.25 live FFT magnitude spectrum, y=0.75 time-domain waveform' },
    { unit: 2, name: 'uNoiseTex', wgslBinding: 9, alias: 'iChannel2', format: '256x256 RGBA8 REPEAT', purpose: 'Tileable procedural RGBA noise (R/G fine hash, B/A smooth octaves)' },
    { unit: 3, name: 'uPlateTex', wgslBinding: 3, alias: 'iChannel3', format: 'RGBA8 / RGBA16F', purpose: 'Live underlying ChromaGlass fluid plate for Post-FX / Optical Lens shaders' },
    { unit: 4, name: 'uFluidVel', wgslBinding: 4, alias: 'fluidVel', format: 'RGBA8 / RGBA16F', purpose: 'Layer-0 Hele-Shaw fluid velocity (xy), speed (z), thermal buoyancy (w)' },
    { unit: 5, name: 'uFluidField', wgslBinding: 6, alias: 'fluidField', format: 'RGBA8 / RGBA16F', purpose: 'Layer-0 derived surface normals (xy), meniscus ridge (z), optical height (w)' },
    { unit: 3, name: 'uFluidDye', wgslBinding: 5, alias: 'fluidDye', format: 'RGBA8', purpose: 'Layer-0 packed liquid pigment RGBA (live solver in WebGPU; plate preview in Studio)' },
  ],
  controlTypes: ['knob', 'slider', 'tilt', 'xy', 'toggle', 'button', 'choice', 'color', 'palette'],
  audioModSources: ['none', 'bass', 'mid', 'treble', 'beat', 'energy', 'onset'],
  capabilities: ['gpuTier (base|desktop|pro)', 'feedback (bool)', 'audioTex (bool)', 'noiseTex (bool)', 'postFx (bool)', 'fluid (bool)'],
  hardwareSlotsCgL1: ['pulse.turn', 'drift.turn', 'visuals.left', 'visuals.right', 'visuals.down'],
  limits: { maxPanels: 6, maxControls: 64, maxLooks: 16, maxModules: 8, maxCodeBytes: 262144 },
  shadertoyCompat: 'Paste void mainImage(out vec4 fragColor, in vec2 fragCoord) directly; Studio & runtime auto-wrap with GLSL ES 3.00 header.',
  isfCompat: 'Use import_isf or drop any ISF .fs shader onto Cartridge Studio or kit/cartridge-dev.mjs.',
  webgpuBridge: 'In ChromaGlass WebGPU (34a-10), WGSL Cartridges bind @group(0) bindings 0..9 with zero-copy access to plateTex, fluidVel, fluidDye, and fluidField.',
  offlineGuarantee: 'Cartridges are plain local .cgcart.json files pushed over LAN (POST http://<lamp>/api/cartridges) with zero cloud dependency.',
};

const TOOLS = [
  {
    name: 'list_cartridge_spec',
    description: 'Return the authoritative ChromaGlass v2.3 Cartridge schema, GLSL/WGSL uniforms, built-in textures (uPrevFrame/uAudioTex/uNoiseTex/uPlateTex/uFluidVel/uFluidField/uFluidDye), control widgets, audio modulation sources, and CG-L1 hardware slots.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'validate_cartridge',
    description: 'Validate and normalize a ChromaGlass v2.3 Cartridge JSON object or string, returning errors, warnings, inferred capabilities, and bound GLSL uniform names (u_<key>).',
    inputSchema: {
      type: 'object',
      properties: {
        cartridge: { description: 'Cartridge JSON object or JSON string' },
      },
      required: ['cartridge'],
    },
  },
  {
    name: 'import_isf',
    description: 'Convert an Interactive Shader Format (ISF .fs) fragment shader with /*{ ... }*/ JSON header into a validated ChromaGlass v2.2 Cartridge JSON object.',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string', description: 'Full ISF .fs shader source including /*{ ... }*/ header' },
        filename: { type: 'string', description: 'Optional filename for default cartridge name/id' },
      },
      required: ['source'],
    },
  },
  {
    name: 'push_to_lamp',
    description: 'Validate a ChromaGlass Cartridge and push it live to a Lamp CG-L1 over local LAN (POST http://<host>/api/cartridges).',
    inputSchema: {
      type: 'object',
      properties: {
        cartridge: { description: 'Cartridge JSON object or JSON string' },
        lampHost: { type: 'string', description: 'Lamp LAN host:port (default chromaglass-lamp.local:3840)' },
      },
      required: ['cartridge'],
    },
  },
];

function textResult(data, isError = false) {
  return {
    content: [{ type: 'text', text: typeof data === 'string' ? data : JSON.stringify(data, null, 2) }],
    ...(isError ? { isError: true } : {}),
  };
}

export async function handleToolCall(name, args = {}, helpers) {
  if (name === 'list_cartridge_spec') {
    return textResult(CARTRIDGE_SPEC);
  }
  if (name === 'validate_cartridge') {
    let raw = args.cartridge;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (err) { return textResult({ ok: false, errors: [`Invalid JSON: ${err.message}`] }, true); }
    }
    const res = helpers.validateCartridge(raw);
    const controls = (res.cartridge?.panels || []).flatMap((p) => p.controls || []);
    return textResult({
      ok: res.ok,
      errors: res.errors,
      warnings: res.warnings,
      summary: res.cartridge ? {
        id: res.cartridge.id,
        name: res.cartridge.name,
        renderer: res.cartridge.renderer,
        capabilities: res.cartridge.capabilities,
        uniforms: controls.map((c) => `u_${c.key}`),
        controlCount: controls.length,
        lookCount: (res.cartridge.looks || []).length,
      } : null,
    }, !res.ok);
  }
  if (name === 'import_isf') {
    try {
      const converted = helpers.parseIsfToCartridge(String(args.source || ''), String(args.filename || 'imported.fs'));
      const res = helpers.validateCartridge(converted);
      return textResult({ ok: res.ok, errors: res.errors, warnings: res.warnings, cartridge: res.cartridge }, !res.ok);
    } catch (err) {
      return textResult({ ok: false, errors: [err.message] }, true);
    }
  }
  if (name === 'push_to_lamp') {
    let raw = args.cartridge;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch (err) { return textResult({ ok: false, error: `Invalid JSON: ${err.message}` }, true); }
    }
    const res = helpers.validateCartridge(raw);
    if (!res.ok) return textResult({ ok: false, errors: res.errors }, true);
    try {
      const url = await pushCartridgeToLamp(res.cartridge, args.lampHost);
      return textResult({ ok: true, id: res.cartridge.id, pushedTo: url });
    } catch (err) {
      return textResult({ ok: false, error: err.message }, true);
    }
  }
  return textResult({ ok: false, error: `Unknown tool: ${name}` }, true);
}

export async function handleRpc(msg, helpers) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;
  if (method === 'notifications/initialized') return null;
  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }
  if (method === 'tools/call') {
    const result = await handleToolCall(params?.name, params?.arguments || {}, helpers);
    return { jsonrpc: '2.0', id, result };
  }
  if (id === undefined) return null;
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}

async function runSelfTest() {
  const helpers = await loadSchemaHelpers();
  const init = await handleRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' }, helpers);
  const list = await handleRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' }, helpers);
  const spec = await handleRpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'list_cartridge_spec', arguments: {} } }, helpers);
  const isfSample = `/*{"NAME":"MCP Test Prism","INPUTS":[{"NAME":"inputImage","TYPE":"image"},{"NAME":"amt","TYPE":"float","MIN":0,"MAX":1,"DEFAULT":0.5}]}*/
void main(){ gl_FragColor = IMG_NORM_PIXEL(inputImage, isf_FragNormCoord) * (0.5 + amt); }`;
  const imp = await handleRpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'import_isf', arguments: { source: isfSample, filename: 'test.fs' } } }, helpers);
  const impBody = JSON.parse(imp.result.content[0].text);
  const val = await handleRpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'validate_cartridge', arguments: { cartridge: impBody.cartridge } } }, helpers);
  const valBody = JSON.parse(val.result.content[0].text);

  const specBody = JSON.parse(spec.result.content[0].text);
  const ok = init?.result?.serverInfo?.version === SERVER_INFO.version
    && list?.result?.tools?.length === 4
    && !spec.result.isError
    && Array.isArray(specBody.textures) && specBody.textures.some((t) => t.name === 'uFluidVel')
    && impBody.ok
    && valBody.ok
    && valBody.summary?.uniforms?.includes('u_amt');

  console.log(`${ok ? 'ok' : 'FAIL'} mcp self-test v${SERVER_INFO.version} tools=${list.result.tools.length} isfOk=${impBody.ok} validateOk=${valBody.ok} uniforms=${valBody.summary?.uniforms?.join(',')}`);
  process.exit(ok ? 0 : 1);
}

async function runStdioServer() {
  const helpers = await loadSchemaHelpers();
  let useFraming = false;
  let buffer = Buffer.alloc(0);

  function writeMessage(obj) {
    const json = JSON.stringify(obj);
    if (useFraming) {
      const payload = Buffer.from(json, 'utf8');
      process.stdout.write(`Content-Length: ${payload.length}\r\n\r\n`);
      process.stdout.write(payload);
    } else {
      process.stdout.write(`${json}\n`);
    }
  }

  async function dispatch(text) {
    const trimmed = text.trim();
    if (!trimmed) return;
    try {
      const msg = JSON.parse(trimmed);
      const reply = await handleRpc(msg, helpers);
      if (reply) writeMessage(reply);
    } catch (err) {
      writeMessage({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${err.message}` } });
    }
  }

  process.stdin.on('data', async (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    while (buffer.length > 0) {
      const str = buffer.toString('utf8');
      if (str.startsWith('Content-Length:')) {
        useFraming = true;
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;
        const header = buffer.slice(0, headerEnd).toString('utf8');
        const m = /Content-Length:\s*(\d+)/i.exec(header);
        if (!m) { buffer = buffer.slice(headerEnd + 4); continue; }
        const len = Number(m[1]);
        const bodyStart = headerEnd + 4;
        if (buffer.length < bodyStart + len) return;
        const body = buffer.slice(bodyStart, bodyStart + len).toString('utf8');
        buffer = buffer.slice(bodyStart + len);
        await dispatch(body);
      } else {
        const nl = buffer.indexOf('\n');
        if (nl === -1) return;
        const line = buffer.slice(0, nl).toString('utf8');
        buffer = buffer.slice(nl + 1);
        await dispatch(line);
      }
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--self-test')) {
    void runSelfTest();
  } else {
    void runStdioServer();
  }
}
