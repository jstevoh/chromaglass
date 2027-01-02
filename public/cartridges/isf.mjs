// Interactive Shader Format (ISF .fs) → ChromaGlass v2.2 Visual Cartridge importer.
// Pure ES module, zero runtime dependencies, works in Node 22 and browsers.
import { slugifyCartridgeId } from './schema.mjs';

const ISF_HEADER_RE = /^\s*\/\*(\{[\s\S]*?\})\*\//;

export function isIsfSource(text) {
  return ISF_HEADER_RE.test(String(text || ''));
}

function rgbArrayToHex(arr) {
  if (!Array.isArray(arr) || arr.length < 3) return '#f59e0b';
  const ch = (v) => Math.max(0, Math.min(255, Math.round((Number(v) || 0) * 255))).toString(16).padStart(2, '0');
  return `#${ch(arr[0])}${ch(arr[1])}${ch(arr[2])}`;
}

function sanitizeKey(raw, used) {
  let k = String(raw || 'param').replace(/[^a-zA-Z0-9_]/g, '');
  if (!/^[a-z]/.test(k)) k = `p${k}`;
  k = k.slice(0, 28);
  let out = k, n = 2;
  while (used.has(out)) out = `${k.slice(0, 24)}_${n++}`;
  used.add(out);
  return out;
}

/**
 * Convert an ISF (.fs) fragment shader with JSON header into a valid ChromaGlass v2.2 Cartridge.
 */
export function parseIsfToCartridge(rawText, filename = 'imported-isf.fs') {
  const text = String(rawText || '');
  const m = ISF_HEADER_RE.exec(text);
  if (!m) throw new Error('Not a valid ISF shader: missing /*{ ... }*/ JSON header block.');
  let meta;
  try {
    meta = JSON.parse(m[1]);
  } catch (err) {
    throw new Error(`ISF header JSON parse error: ${err.message}`);
  }

  const baseName = String(filename || 'isf-shader').replace(/\.(fs|glsl|frag)$/i, '');
  const name = String(meta.NAME || meta.TITLE || baseName).trim().slice(0, 48) || 'ISF Shader';
  const id = slugifyCartridgeId(name) || 'isf-shader';
  const inputs = Array.isArray(meta.INPUTS) ? meta.INPUTS : [];
  const used = new Set();
  const controls = [];
  const uniformLines = [];
  const defineLines = [];
  let needsPlate = false;

  for (const inp of inputs) {
    if (!inp || typeof inp !== 'object' || !inp.NAME) continue;
    const isfName = String(inp.NAME).trim();
    const type = String(inp.TYPE || '').toLowerCase();
    if (type === 'image') {
      needsPlate = true;
      continue;
    }
    const key = sanitizeKey(isfName, used);
    const label = String(inp.LABEL || isfName).trim().slice(0, 36);
    const uName = `u_${key}`;

    if (type === 'float') {
      const min = Number.isFinite(Number(inp.MIN)) ? Number(inp.MIN) : 0;
      const max = Number.isFinite(Number(inp.MAX)) ? Number(inp.MAX) : 1;
      const val = Number.isFinite(Number(inp.DEFAULT)) ? Number(inp.DEFAULT) : (min + max) * 0.5;
      controls.push({ key, type: 'slider', label, min, max, step: Number(((max - min) / 100).toPrecision(2)) || 0.01, value: val });
      uniformLines.push(`uniform float ${uName};`);
      defineLines.push(`#define ${isfName} ${uName}`);
    } else if (type === 'bool') {
      controls.push({ key, type: 'toggle', label, value: Boolean(inp.DEFAULT) });
      uniformLines.push(`uniform float ${uName};`);
      defineLines.push(`#define ${isfName} (${uName} > 0.5)`);
    } else if (type === 'long') {
      const labels = Array.isArray(inp.LABELS) && inp.LABELS.length
        ? inp.LABELS.map((x) => String(x))
        : (Array.isArray(inp.VALUES) ? inp.VALUES.map((x) => String(x)) : ['0', '1']);
      const defIdx = Array.isArray(inp.VALUES) ? Math.max(0, inp.VALUES.indexOf(inp.DEFAULT)) : 0;
      controls.push({ key, type: 'choice', label, options: labels.slice(0, 8), value: labels[defIdx] || labels[0] });
      uniformLines.push(`uniform int ${uName};`);
      defineLines.push(`#define ${isfName} ${uName}`);
    } else if (type === 'color') {
      controls.push({ key, type: 'color', label, value: rgbArrayToHex(inp.DEFAULT) });
      uniformLines.push(`uniform vec3 ${uName};`);
      defineLines.push(`#define ${isfName} vec4(${uName}, 1.0)`);
    } else if (type === 'point2d') {
      const d = Array.isArray(inp.DEFAULT) ? inp.DEFAULT : [0, 0];
      controls.push({ key, type: 'xy', label, value: { x: Number(d[0]) || 0, y: Number(d[1]) || 0 } });
      uniformLines.push(`uniform vec2 ${uName};`);
      defineLines.push(`#define ${isfName} ${uName}`);
    } else if (type === 'event') {
      controls.push({ key, type: 'button', label });
      uniformLines.push(`uniform float ${uName};`);
      defineLines.push(`#define ${isfName} (${uName} > 0.05)`);
    }
  }

  let body = text.slice(m[0].length).trim();
  // Translate common ISF 1.x / GLSL 1.20 constructs cleanly to WebGL2 GLSL ES 3.00
  body = body
    .replace(/\bgl_FragColor\b/g, 'fragColor')
    .replace(/\btexture2D\s*\(/g, 'texture(')
    .replace(/\bIMG_NORM_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*,/g, 'texture(uPlateTex,')
    .replace(/\bIMG_THIS_NORM_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'texture(uPlateTex, vUv)')
    .replace(/\bIMG_THIS_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'texture(uPlateTex, vUv)')
    .replace(/\bIMG_PIXEL\s*\(\s*([a-zA-Z_]\w*)\s*,\s*([^)]+)\)/g, 'texture(uPlateTex, ($2) / max(uRes, vec2(1.0)))')
    .replace(/\bIMG_SIZE\s*\(\s*([a-zA-Z_]\w*)\s*\)/g, 'uRes');

  if (/\buPlateTex\b/.test(body)) needsPlate = true;

  const usesPrev = /\buPrevFrame\b|\biChannel0\b/.test(body);
  const usesNoise = /\buNoiseTex\b|\biChannel2\b/.test(body);
  const samplers = ['uAudioTex'];
  if (usesPrev) samplers.push('uPrevFrame');
  if (usesNoise) samplers.push('uNoiseTex');
  if (needsPlate) samplers.push('uPlateTex');

  const glsl = [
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
    ...uniformLines,
    ...defineLines,
    '',
    body,
  ].join('\n');

  const firstFloat = controls.find((c) => c.type === 'slider');
  const secondFloat = controls.filter((c) => c.type === 'slider')[1];
  const hw = {
    'visuals.left': { action: 'look.prev' },
    'visuals.right': { action: 'look.next' },
    'visuals.down': { action: 'hold.toggle' },
  };
  if (firstFloat) hw['pulse.turn'] = { control: firstFloat.key };
  if (secondFloat) hw['drift.turn'] = { control: secondFloat.key };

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
    hardware: { 'cg-l1': hw },
    made: { id: `isf.${id}`, by: String(meta.CREDIT || 'ISF Import').trim().slice(0, 48), version: '1.0' },
    code: glsl,
  };
}
