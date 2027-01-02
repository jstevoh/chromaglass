#!/usr/bin/env node
/**
 * ChromaGlass Cartridge Local Hot-Reload CLI (`kit/cartridge-dev.mjs`, MIT).
 *
 * Watches a local `.cgcart.json`, ISF `.fs`, or raw WebGL2/Shadertoy `.glsl`/`.frag`
 * file, validates it against the ChromaGlass v2.2 Cartridge schema, optionally writes
 * the normalized `.cgcart.json`, serves a local SSE live-reload feed, and pushes every
 * valid save directly to a Lamp CG-L1 over local LAN (`POST /api/cartridges`).
 *
 * Zero external dependencies — requires Node 22+.
 *
 * Usage:
 *   node kit/cartridge-dev.mjs <file> [--lamp host:port] [--no-push] [--out file.cgcart.json] [--serve 4180] [--once]
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_CARTRIDGES = path.resolve(HERE, '../public/cartridges');

const ISF_HEADER_RE = /^\s*\/\*(\{[\s\S]*?\})\*\//;

function fallbackSlug(input) {
  return String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'cartridge';
}

function fallbackIsfToCartridge(rawText, filename = 'shader.fs') {
  const m = ISF_HEADER_RE.exec(rawText);
  if (!m) throw new Error('Missing ISF /*{ ... }*/ JSON header block.');
  const meta = JSON.parse(m[1]);
  const baseName = path.basename(filename).replace(/\.(fs|glsl|frag)$/i, '');
  const name = String(meta.NAME || meta.TITLE || baseName).trim().slice(0, 48) || 'ISF Shader';
  const id = fallbackSlug(name);
  const inputs = Array.isArray(meta.INPUTS) ? meta.INPUTS : [];
  const used = new Set();
  const controls = [];
  const uniforms = [];
  const defines = [];
  let needsPlate = false;

  const toHex = (arr) => {
    if (!Array.isArray(arr) || arr.length < 3) return '#f59e0b';
    const c = (v) => Math.max(0, Math.min(255, Math.round((Number(v) || 0) * 255))).toString(16).padStart(2, '0');
    return `#${c(arr[0])}${c(arr[1])}${c(arr[2])}`;
  };

  for (const inp of inputs) {
    if (!inp || typeof inp !== 'object' || !inp.NAME) continue;
    const rawName = String(inp.NAME).trim();
    const type = String(inp.TYPE || '').toLowerCase();
    if (type === 'image') { needsPlate = true; continue; }
    let key = rawName.replace(/[^a-zA-Z0-9_]/g, '');
    if (!/^[a-z]/.test(key)) key = `p${key}`;
    key = key.slice(0, 28);
    let unique = key;
    for (let n = 2; used.has(unique); n++) unique = `${key.slice(0, 24)}_${n}`;
    used.add(unique);
    const label = String(inp.LABEL || rawName).trim().slice(0, 36);
    const uName = `u_${unique}`;

    if (type === 'float') {
      const min = Number.isFinite(Number(inp.MIN)) ? Number(inp.MIN) : 0;
      const max = Number.isFinite(Number(inp.MAX)) ? Number(inp.MAX) : 1;
      const value = Number.isFinite(Number(inp.DEFAULT)) ? Number(inp.DEFAULT) : (min + max) * 0.5;
      controls.push({ key: unique, type: 'slider', label, min, max, step: Number(((max - min) / 100).toPrecision(2)) || 0.01, value });
      uniforms.push(`uniform float ${uName};`);
      defines.push(`#define ${rawName} ${uName}`);
    } else if (type === 'bool') {
      controls.push({ key: unique, type: 'toggle', label, value: Boolean(inp.DEFAULT) });
      uniforms.push(`uniform float ${uName};`);
      defines.push(`#define ${rawName} (${uName} > 0.5)`);
    } else if (type === 'long') {
      const opts = Array.isArray(inp.LABELS) && inp.LABELS.length
        ? inp.LABELS.map(String)
        : (Array.isArray(inp.VALUES) ? inp.VALUES.map(String) : ['0', '1']);
      const defIdx = Array.isArray(inp.VALUES) ? Math.max(0, inp.VALUES.indexOf(inp.DEFAULT)) : 0;
      controls.push({ key: unique, type: 'choice', label, options: opts.slice(0, 8), value: opts[defIdx] || opts[0] });
      uniforms.push(`uniform int ${uName};`);
      defines.push(`#define ${rawName} ${uName}`);
    } else if (type === 'color') {
      controls.push({ key: unique, type: 'color', label, value: toHex(inp.DEFAULT) });
      uniforms.push(`uniform vec3 ${uName};`);
      defines.push(`#define ${rawName} vec4(${uName}, 1.0)`);
    } else if (type === 'point2d') {
      const d = Array.isArray(inp.DEFAULT) ? inp.DEFAULT : [0, 0];
      controls.push({ key: unique, type: 'xy', label, value: { x: Number(d[0]) || 0, y: Number(d[1]) || 0 } });
      uniforms.push(`uniform vec2 ${uName};`);
      defines.push(`#define ${rawName} ${uName}`);
    } else if (type === 'event') {
      controls.push({ key: unique, type: 'button', label });
      uniforms.push(`uniform float ${uName};`);
      defines.push(`#define ${rawName} (${uName} > 0.05)`);
    }
  }

  const body = rawText.slice(m[0].length).trim()
    .replace(/\bgl_FragColor\b/g, 'fragColor')
    .replace(/\btexture2D\s*\(/g, 'texture(')
    .replace(/\bIMG_NORM_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*,/g, 'texture(uPlateTex,')
    .replace(/\bIMG_THIS_NORM_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'texture(uPlateTex, vUv)')
    .replace(/\bIMG_THIS_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'texture(uPlateTex, vUv)')
    .replace(/\bIMG_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*,\s*([^)]+)\)/g, 'texture(uPlateTex, ($2) / max(uRes, vec2(1.0)))')
    .replace(/\bIMG_SIZE\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'uRes');

  if (/\buPlateTex\b/.test(body)) needsPlate = true;
  const samplers = ['uAudioTex'];
  if (/\buPrevFrame\b|\biChannel0\b/.test(body)) samplers.push('uPrevFrame');
  if (/\buNoiseTex\b|\biChannel2\b/.test(body)) samplers.push('uNoiseTex');
  if (needsPlate) samplers.push('uPlateTex');

  const code = [
    '// @shader',
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv;',
    'out vec4 fragColor;',
    'uniform vec2 uRes;',
    'uniform float uTime, uFrame, uBpm, uBeatPhase, uBarPhase, uOnset, uEnergy;',
    'uniform float uBass, uMid, uTreble, uLevel, uHit;',
    'uniform vec3 uCol0, uCol1, uCol2;',
    `uniform sampler2D ${samplers.join(', ')};`,
    '#define RENDERSIZE uRes',
    '#define TIME uTime',
    '#define TIMEDELTA 0.0166667',
    '#define FRAMEINDEX int(uFrame)',
    '#define PASSINDEX 0',
    '#define isf_FragNormCoord vUv',
    '#define vv_FragNormCoord vUv',
    ...uniforms,
    ...defines,
    '',
    body,
  ].join('\n');

  return {
    schema: 'chromaglass-cartridge',
    version: 2,
    id,
    name,
    description: String(meta.DESCRIPTION || `Imported ISF shader (${name}).`).trim().slice(0, 260),
    author: String(meta.CREDIT || 'ISF Import').trim().slice(0, 48),
    renderer: 'shader',
    accent: '#d4af6a',
    palette: ['#f59e0b', '#ec4899', '#38bdf8'],
    capabilities: {
      gpuTier: 'base',
      feedback: /\buPrevFrame\b/.test(body),
      audioTex: /\buAudioTex\b/.test(body),
      noiseTex: /\buNoiseTex\b/.test(body),
      postFx: needsPlate,
    },
    panels: controls.length ? [{ id: 'isf', title: 'ISF Parameters', controls: controls.slice(0, 16) }] : [],
    looks: [{ id: 'default', name: 'Default', values: Object.fromEntries(controls.slice(0, 16).map((c) => [c.key, c.value])) }],
    made: { id: `isf.${id}`, by: String(meta.CREDIT || 'ISF Import').trim().slice(0, 48), version: '1.0' },
    code,
  };
}

export async function loadSchemaHelpers() {
  const schemaPath = path.join(PUBLIC_CARTRIDGES, 'schema.mjs');
  const isfPath = path.join(PUBLIC_CARTRIDGES, 'isf.mjs');
  let validateCartridge;
  let slugifyCartridgeId = fallbackSlug;

  if (fs.existsSync(schemaPath)) {
    const mod = await import(pathToFileURL(schemaPath).href);
    validateCartridge = mod.validateCartridge;
    slugifyCartridgeId = mod.slugifyCartridgeId || fallbackSlug;
  } else {
    validateCartridge = (input) => {
      const errors = [];
      if (!input || typeof input !== 'object') errors.push('Cartridge must be a JSON object.');
      if (!input?.name) errors.push('Cartridge "name" is required.');
      if (!input?.code) errors.push('Cartridge "code" cannot be empty.');
      return { ok: errors.length === 0, errors, warnings: [], cartridge: errors.length === 0 ? input : null };
    };
  }

  let isIsfSource = (text) => ISF_HEADER_RE.test(String(text || ''));
  let parseIsfToCartridge = fallbackIsfToCartridge;
  if (fs.existsSync(isfPath)) {
    const mod = await import(pathToFileURL(isfPath).href);
    isIsfSource = mod.isIsfSource;
    parseIsfToCartridge = mod.parseIsfToCartridge;
  }

  return { validateCartridge, slugifyCartridgeId, isIsfSource, parseIsfToCartridge };
}

export function parseSourceText(rawText, filename, helpers) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) throw new Error(`File "${filename}" is empty.`);
  if (helpers.isIsfSource(trimmed)) {
    return helpers.parseIsfToCartridge(trimmed, path.basename(filename));
  }
  if (/\.(fs|glsl|frag)$/i.test(filename) || /\bvoid\s+mainImage\s*\(|^\s*#version\s+300\s+es\b/m.test(trimmed)) {
    const baseName = path.basename(filename).replace(/\.(fs|glsl|frag)$/i, '') || 'Local Shader';
    return {
      schema: 'chromaglass-cartridge',
      version: 2,
      id: helpers.slugifyCartridgeId(baseName),
      name: baseName.slice(0, 48),
      description: `Local shader (${path.basename(filename)}).`,
      author: 'Local Dev',
      renderer: 'shader',
      panels: [],
      looks: [],
      code: trimmed,
    };
  }
  return JSON.parse(trimmed);
}

export async function pushCartridgeToLamp(cartridge, lampHost) {
  const host = String(lampHost || 'chromaglass-lamp.local:3840').trim().replace(/^https?:\/\//, '');
  const url = `http://${host}/api/cartridges`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cartridge),
  });
  if (!res.ok) throw new Error(`Lamp HTTP ${res.status} from ${url}`);
  return url;
}

function parseArgs(argv) {
  const args = { file: '', lamp: 'chromaglass-lamp.local:3840', push: true, once: false, out: '', servePort: 0 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--once') args.once = true;
    else if (a === '--no-push') args.push = false;
    else if (a === '--lamp' && argv[i + 1]) args.lamp = argv[++i];
    else if (a === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (a === '--serve' && argv[i + 1]) args.servePort = Number(argv[++i]) || 4180;
    else if (!a.startsWith('-') && !args.file) args.file = a;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file) {
    console.error('Usage: node kit/cartridge-dev.mjs <file.cgcart.json|shader.fs|shader.glsl> [--lamp host:port] [--no-push] [--out file.cgcart.json] [--serve 4180] [--once]');
    process.exit(2);
  }
  const target = path.resolve(args.file);
  if (!fs.existsSync(target)) {
    console.error(`File not found: ${target}`);
    process.exit(1);
  }

  const helpers = await loadSchemaHelpers();
  let latestCart = null;
  const sseClients = new Set();

  let server = null;
  if (args.servePort > 0 && !args.once) {
    server = http.createServer((req, res) => {
      if (req.url === '/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Access-Control-Allow-Origin': '*',
        });
        res.write(`data: ${JSON.stringify({ type: 'ready', id: latestCart?.id || null })}\n\n`);
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }
      if (req.url === '/cartridge.json' && latestCart) {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
        res.end(JSON.stringify(latestCart, null, 2));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ChromaGlass Cartridge Dev Server: GET /cartridge.json | GET /events (SSE)\n');
    });
    await new Promise((r) => server.listen(args.servePort, '127.0.0.1', r));
    console.log(`dev  serving local preview feed on http://127.0.0.1:${args.servePort}/cartridge.json`);
  }

  async function processOnce() {
    let raw;
    try {
      raw = parseSourceText(fs.readFileSync(target, 'utf8'), target, helpers);
    } catch (err) {
      console.error(`FAIL parse ${path.basename(target)}: ${err.message}`);
      return false;
    }
    const res = helpers.validateCartridge(raw);
    if (!res.ok) {
      console.error(`FAIL validate ${path.basename(target)}:\n  - ${res.errors.join('\n  - ')}`);
      return false;
    }
    latestCart = res.cartridge;
    const ctrlCount = (latestCart.panels || []).reduce((n, p) => n + (p.controls?.length || 0), 0);
    const caps = latestCart.capabilities || {};
    console.log(
      `ok   ${latestCart.id} (${latestCart.renderer}) — ${ctrlCount} controls, ${(latestCart.looks || []).length} looks`
      + `${caps.postFx ? ', postFx' : ''}${caps.feedback ? ', feedback' : ''}${caps.noiseTex ? ', noiseTex' : ''}`
    );
    if (res.warnings?.length) {
      console.log(`warn ${res.warnings.join(' · ')}`);
    }
    if (args.out) {
      const outPath = path.resolve(args.out);
      fs.writeFileSync(outPath, `${JSON.stringify(latestCart, null, 2)}\n`, 'utf8');
      console.log(`out  wrote ${outPath}`);
    }
    for (const client of sseClients) {
      client.write(`data: ${JSON.stringify({ type: 'update', id: latestCart.id, updatedAt: Date.now() })}\n\n`);
    }
    if (args.push) {
      try {
        const url = await pushCartridgeToLamp(latestCart, args.lamp);
        console.log(`push live on ${url}`);
      } catch (err) {
        console.log(`lamp offline (${err.message}) — local build valid; rerun when Lamp is on LAN or pass --no-push`);
      }
    }
    return true;
  }

  const ok = await processOnce();
  if (args.once) {
    process.exit(ok ? 0 : 1);
  }

  console.log(`watch ${target} (Ctrl+C to stop)`);
  let timer = null;
  fs.watch(target, () => {
    clearTimeout(timer);
    timer = setTimeout(() => { void processOnce(); }, 120);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main();
}
