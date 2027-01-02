// Built-in v2 Starter Cartridges, their 2D renderers, and the format brief a maker copies.
export const STARTERS = [
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'phosphor-dish',
    name: 'Phosphor Dish',
    description: 'Domain-warped liquid phosphor glass dish with interference rings and bass bloom.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#d4af6a',
    palette: ['#f59e0b', '#ec4899', '#38bdf8'],
    panels: [
      {
        id: 'optics',
        title: 'Optics & Glass',
        controls: [
          { key: 'bloom', type: 'slider', label: 'Phosphor Bloom', min: 0.2, max: 2.0, step: 0.05, value: 1.15 },
          { key: 'swirl', type: 'knob', label: 'Vortex Swirl', min: 0.2, max: 3.0, step: 0.05, value: 1.35 },
          { key: 'rings', type: 'slider', label: 'Dish Rings', min: 2.0, max: 14.0, step: 0.5, value: 7.0 },
          { key: 'mode', type: 'choice', label: 'Lens Cut', options: ['dish', 'kaleido', 'caustic'], value: 'dish' },
        ],
      },
      {
        id: 'motion',
        title: 'Tilt & Color',
        controls: [
          { key: 'tilt', type: 'tilt', label: 'Glass Tilt', spring: true, value: { x: 0, y: 0 } },
          { key: 'tint', type: 'color', label: 'Core Ember', value: '#f5b85c' },
          { key: 'vignette', type: 'toggle', label: 'OLED Vignette', value: true },
          { key: 'flare', type: 'button', label: 'Pulse Flare' },
        ],
      },
    ],
    looks: [
      { id: 'amber-vinyl', name: 'Amber Vinyl', values: { bloom: 1.15, swirl: 1.35, rings: 7.0, mode: 'dish', tint: '#f5b85c' } },
      { id: 'midnight-prism', name: 'Midnight Prism', values: { bloom: 1.45, swirl: 2.1, rings: 10.5, mode: 'kaleido', tint: '#60a5fa' } },
      { id: 'crimson-caustic', name: 'Crimson Caustic', values: { bloom: 1.3, swirl: 0.9, rings: 5.5, mode: 'caustic', tint: '#fb7185' } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'bloom', step: 0.08 },
        'drift.turn': { control: 'swirl', step: 0.1 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
        'visuals.down': { control: 'flare' },
      },
    },
    made: { id: 'chromaglass.phosphor-dish', by: 'ChromaGlass Lab', version: '1.0' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime;
uniform float uBass, uMid, uTreble, uLevel, uHit;
uniform float uGain, uSpeed, uLamp, uNight;
uniform vec3  uCol0, uCol1, uCol2;

uniform float u_bloom;
uniform float u_swirl;
uniform float u_rings;
uniform int   u_mode;
uniform vec2  u_tilt;
uniform vec3  u_tint;
uniform float u_vignette;
uniform float u_flare;

vec2 rot(vec2 p, float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c) * p;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / max(1.0, uRes.y), 1.0);
  p -= u_tilt * 0.28;
  float r = length(p);
  float a = atan(p.y, p.x);

  if (u_mode == 1) {
    float seg = 3.1415926 / 3.0;
    a = abs(mod(a, seg) - seg * 0.5);
    p = vec2(cos(a), sin(a)) * r;
  }

  float t = uTime * 0.55;
  vec2 q = rot(p, r * u_swirl * 1.4 - t * 0.5);
  float w1 = sin(q.x * u_rings + t + sin(q.y * 4.0 - t * 0.7) * (1.2 + uBass * 1.4));
  float w2 = cos(q.y * u_rings * 0.85 - t * 0.8 + sin(length(q) * 6.0 - t));
  float field = 0.5 + 0.5 * sin((w1 + w2) * 1.6 + r * 5.0 - uHit * 2.0);
  if (u_mode == 2) field = pow(abs(sin(w1 * 2.4 - w2 * 2.1)), 2.2);

  vec3 col = mix(uCol0, uCol1, smoothstep(0.15, 0.85, field));
  col = mix(col, uCol2, smoothstep(0.55, 1.0, w1 * 0.5 + 0.5) * (0.35 + uTreble * 0.45));
  col = mix(col, u_tint, exp(-r * 3.2) * (0.55 + uBass * 0.45 + u_flare * 0.8));

  float dishMask = smoothstep(0.92, 0.12, r);
  float rim = exp(-abs(r - (0.34 + uBass * 0.08)) * 24.0) * (0.5 + uHit * 0.9 + u_flare);
  col = col * (0.35 + field * u_bloom * (0.65 + uLevel * 0.55)) + u_tint * rim;
  if (u_vignette > 0.5) col *= mix(0.06, 1.0, dishMask);

  // Obsidian breathing floor for OLED contrast
  col = max(col - vec3(0.03), 0.0);
  fragColor = vec4(1.0 - exp(-col * 1.35), 1.0);
}`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'phosphor-trails-fft',
    name: 'Phosphor Trails · Feedback + FFT',
    description: 'Ping-pong uPrevFrame phosphor persistence with live uAudioTex oscilloscope + FFT spectrum ring.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#38bdf8',
    palette: ['#38bdf8', '#f59e0b', '#ec4899'],
    capabilities: { gpuTier: 'base', feedback: true, audioTex: true, features: ['feedback', 'audioTex'] },
    panels: [
      {
        id: 'feedback',
        title: 'Feedback & Scope',
        controls: [
          { key: 'decay', type: 'slider', label: 'Trail Decay', min: 0.72, max: 0.97, step: 0.01, value: 0.91 },
          { key: 'zoom', type: 'knob', label: 'Feedback Drift', min: -0.02, max: 0.025, step: 0.001, value: 0.008 },
          { key: 'scopeGain', type: 'slider', label: 'Scope Gain', min: 0.2, max: 2.0, step: 0.05, value: 1.05 },
          { key: 'fftRing', type: 'toggle', label: 'FFT Spectrum Ring', value: true },
          { key: 'pulse', type: 'button', label: 'Inject Ring' },
        ],
      },
    ],
    looks: [
      { id: 'cyan-scope', name: 'Cyan Oscilloscope', values: { decay: 0.91, zoom: 0.008, scopeGain: 1.05, fftRing: true } },
      { id: 'amber-warp', name: 'Amber Warp', values: { decay: 0.95, zoom: 0.016, scopeGain: 1.35, fftRing: true } },
      { id: 'clean-trace', name: 'Clean Trace', values: { decay: 0.78, zoom: -0.005, scopeGain: 0.9, fftRing: false } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'decay', step: 0.02 },
        'drift.turn': { control: 'zoom', step: 0.003 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
        'visuals.down': { control: 'pulse' },
      },
    },
    made: { id: 'chromaglass.phosphor-trails-fft', by: 'ChromaGlass Lab', version: '2.1' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime, uBpm, uBeatPhase, uBarPhase, uOnset, uEnergy;
uniform float uBass, uMid, uTreble, uLevel, uHit;
uniform vec3  uCol0, uCol1, uCol2;
uniform sampler2D uPrevFrame; // Ping-pong feedback buffer (also aliased as iChannel0)
uniform sampler2D uAudioTex;  // 256x2 audio texture: y=0.25 FFT spectrum, y=0.75 waveform

uniform float u_decay;
uniform float u_zoom;
uniform float u_scopeGain;
uniform float u_fftRing;
uniform float u_pulse;

void main() {
  vec2 centered = vUv - 0.5;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = centered * vec2(aspect, 1.0);

  // Subtle swirl + zoom into previous frame for analog CRT phosphor trails
  float ang = u_zoom * 1.8 * (0.4 + uBass * 0.9);
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec2 prevUv = 0.5 + (rot * centered) * (1.0 - u_zoom * (0.6 + uHit * 0.8));
  vec3 prev = texture(uPrevFrame, clamp(prevUv, 0.002, 0.998)).rgb * u_decay;

  // Row 1 (y=0.75): live time-domain oscilloscope waveform
  float wave = texture(uAudioTex, vec2(vUv.x, 0.75)).r * 2.0 - 1.0;
  float scopeY = wave * 0.24 * u_scopeGain;
  float scopeDist = abs(centered.y - scopeY);
  float scopeBeam = exp(-scopeDist * 88.0) + 0.35 * exp(-scopeDist * 18.0);
  vec3 col = prev + mix(uCol0, uCol1, uBeatPhase) * scopeBeam * (0.7 + uLevel * 0.9);

  // Row 0 (y=0.25): polar FFT spectrum ring synced to bar phase
  if (u_fftRing > 0.5) {
    float r = length(p);
    float a = atan(p.y, p.x);
    float bin = fract(a / 6.2831853 + 0.5 + uBarPhase * 0.25);
    float spec = texture(uAudioTex, vec2(bin * 0.75, 0.25)).r;
    float targetR = 0.21 + spec * 0.22 * u_scopeGain + uOnset * 0.05 + u_pulse * 0.08;
    float ring = exp(-abs(r - targetR) * 52.0);
    col += mix(uCol1, uCol2, spec) * ring * (0.65 + uEnergy * 0.85);
  }

  fragColor = vec4(1.0 - exp(-max(col, 0.0) * 1.25), 1.0);
}`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'prism-crt-postfx',
    name: 'Prism CRT Glass · Post-FX Lens',
    description: 'Post-FX optical lens over ChromaGlass live liquid light (uPlateTex) with chromatic glass, scanlines, and uNoiseTex film grain.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#f59e0b',
    palette: ['#f59e0b', '#38bdf8', '#ec4899'],
    capabilities: { gpuTier: 'base', feedback: false, audioTex: true, noiseTex: true, postFx: true, features: ['postFx', 'noiseTex', 'audioTex'] },
    panels: [
      {
        id: 'lens',
        title: 'Optical Glass & Film',
        controls: [
          { key: 'chroma', type: 'slider', label: 'Prism Split', min: 0.0, max: 0.04, step: 0.001, value: 0.011, mod: { source: 'bass', amount: 0.45 } },
          { key: 'barrel', type: 'knob', label: 'Glass Curve', min: -0.25, max: 0.45, step: 0.01, value: 0.16 },
          { key: 'grain', type: 'slider', label: 'Film Grain', min: 0.0, max: 0.35, step: 0.01, value: 0.12 },
          { key: 'scan', type: 'slider', label: 'CRT Phosphor', min: 0.0, max: 1.0, step: 0.02, value: 0.38 },
          { key: 'kaleido', type: 'toggle', label: '6-Facet Prism', value: false },
          { key: 'flash', type: 'button', label: 'Halation Burst' },
        ],
      },
    ],
    looks: [
      { id: 'analog-crt', name: 'Analog CRT', values: { chroma: 0.011, barrel: 0.16, grain: 0.12, scan: 0.38, kaleido: false } },
      { id: 'prism-kaleido', name: '6-Facet Prism', values: { chroma: 0.022, barrel: 0.08, grain: 0.08, scan: 0.12, kaleido: true } },
      { id: 'clean-35mm', name: 'Clean 35mm', values: { chroma: 0.004, barrel: 0.05, grain: 0.16, scan: 0.0, kaleido: false } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'chroma', step: 0.002 },
        'drift.turn': { control: 'barrel', step: 0.03 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
        'visuals.down': { control: 'flash' },
      },
    },
    made: { id: 'chromaglass.prism-crt-postfx', by: 'ChromaGlass Lab', version: '2.2' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime, uBeatPhase, uBarPhase, uOnset, uEnergy;
uniform float uBass, uMid, uTreble, uLevel, uHit;
uniform sampler2D uPlateTex; // Live ChromaGlass fluid plate (aliased as iChannel3)
uniform sampler2D uNoiseTex; // Synchronous 256x256 tileable noise (aliased as iChannel2)

uniform float u_chroma;
uniform float u_barrel;
uniform float u_grain;
uniform float u_scan;
uniform float u_kaleido;
uniform float u_flash;

void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 uv = 0.5 + c * (1.0 + u_barrel * r2);

  if (u_kaleido > 0.5) {
    vec2 k = uv - 0.5;
    float a = atan(k.y, k.x);
    float seg = 3.1415926 / 3.0;
    a = abs(mod(a, seg) - seg * 0.5);
    uv = 0.5 + vec2(cos(a), sin(a)) * length(k);
  }

  // Chromatic glass dispersion sampling live fluid plate
  vec2 dir = normalize(c + vec2(1e-5)) * (u_chroma + u_flash * 0.02);
  float r = texture(uPlateTex, clamp(uv + dir, 0.002, 0.998)).r;
  float g = texture(uPlateTex, clamp(uv, 0.002, 0.998)).g;
  float b = texture(uPlateTex, clamp(uv - dir, 0.002, 0.998)).b;
  vec3 col = vec3(r, g, b);

  // Subtle optical halation glow on bright liquid highlights
  vec3 blur = (
    texture(uPlateTex, clamp(uv + vec2(0.012, 0.0), 0.002, 0.998)).rgb +
    texture(uPlateTex, clamp(uv - vec2(0.012, 0.0), 0.002, 0.998)).rgb +
    texture(uPlateTex, clamp(uv + vec2(0.0, 0.012), 0.002, 0.998)).rgb +
    texture(uPlateTex, clamp(uv - vec2(0.0, 0.012), 0.002, 0.998)).rgb
  ) * 0.25;
  col += max(blur - 0.42, 0.0) * (0.55 + u_flash * 0.9 + uOnset * 0.35);

  // CRT phosphor triad scanlines
  float scan = 1.0 - u_scan * 0.26 * (0.5 + 0.5 * sin(vUv.y * uRes.y * 1.1));
  col *= scan;

  // Synchronous tileable uNoiseTex 35mm film grain
  vec2 noiseUv = vUv * (uRes / 256.0) + fract(vec2(uTime * 1.7, uTime * 2.3));
  float n = texture(uNoiseTex, noiseUv).g - 0.5;
  col += n * u_grain * (0.55 + col);

  // Warm optical vignette
  col *= smoothstep(0.95, 0.28, length(c));
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'solar-prism',
    name: 'Solar Prism',
    description: 'Chromatic glass refraction beams with focal lens pad and beat dispersion.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#8b5cf6',
    palette: ['#8b5cf6', '#f472b6', '#38bdf8'],
    panels: [
      {
        id: 'prism',
        title: 'Prism Optics',
        controls: [
          { key: 'dispersion', type: 'slider', label: 'Dispersion', min: 0.0, max: 1.5, step: 0.02, value: 0.65 },
          { key: 'facets', type: 'knob', label: 'Facets', min: 3, max: 12, step: 1, value: 6 },
          { key: 'focus', type: 'xy', label: 'Lens Focus', value: { x: 0, y: 0 } },
          { key: 'shimmer', type: 'button', label: 'Prism Flash' },
        ],
      },
    ],
    looks: [
      { id: 'violet-glass', name: 'Violet Glass', values: { dispersion: 0.65, facets: 6 } },
      { id: 'diamond-split', name: 'Diamond Split', values: { dispersion: 1.25, facets: 10 } },
      { id: 'warm-quartz', name: 'Warm Quartz', values: { dispersion: 0.4, facets: 4 } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'dispersion', step: 0.06 },
        'drift.turn': { control: 'facets', step: 1 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
        'visuals.down': { control: 'shimmer' },
      },
    },
    made: { id: 'chromaglass.solar-prism', by: 'ChromaGlass Lab', version: '1.0' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime;
uniform float uBass, uMid, uTreble, uLevel, uHit;
uniform vec3  uCol0, uCol1, uCol2;

uniform float u_dispersion;
uniform float u_facets;
uniform vec2  u_focus;
uniform float u_shimmer;

float beam(vec2 p, float shift) {
  float a = atan(p.y, p.x) + shift;
  float r = length(p);
  float rays = cos(a * max(3.0, floor(u_facets)) + uTime * 0.7 - r * 4.5);
  float core = exp(-r * (2.6 - uBass * 0.9));
  return smoothstep(0.1, 1.0, rays * 0.5 + 0.5) * core + exp(-abs(r - 0.28 - uMid * 0.12) * 18.0) * 0.45;
}

void main() {
  vec2 p = (vUv - 0.5) * vec2(uRes.x / max(1.0, uRes.y), 1.0) - u_focus * 0.35;
  float d = u_dispersion * (0.09 + uBass * 0.08 + uHit * 0.06);
  float rC = beam(p + vec2(d, 0.0), 0.0);
  float gC = beam(p, d * 1.4);
  float bC = beam(p - vec2(d, 0.0), -d * 1.4);

  vec3 col = uCol0 * rC + uCol1 * gC + uCol2 * bC;
  col *= 0.8 + uLevel * 0.65 + u_shimmer * 0.9;
  float halo = exp(-length(p) * 5.0) * (0.35 + uHit * 0.6);
  col += mix(uCol1, vec3(1.0), 0.5) * halo;
  fragColor = vec4(1.0 - exp(-col * 1.4), 1.0);
}`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'turrell-aperture',
    name: 'Turrell Aperture (2D)',
    description: 'Minimalist architectural skyspace window on obsidian glass with breathing color fields.',
    author: 'ChromaGlass Lab',
    renderer: '2d',
    accent: '#818cf8',
    palette: ['#6366f1', '#ec4899', '#fb923c'],
    panels: [
      {
        id: 'architecture',
        title: 'Aperture & Light',
        controls: [
          { key: 'aperture', type: 'slider', label: 'Aperture Width', min: 0.25, max: 0.82, step: 0.02, value: 0.54 },
          { key: 'shape', type: 'choice', label: 'Window Form', options: ['rectangle', 'oculus', 'monolith'], value: 'rectangle' },
          { key: 'breath', type: 'knob', label: 'Color Breath', min: 0.2, max: 2.0, step: 0.05, value: 1.0 },
          { key: 'tilt', type: 'tilt', label: 'Sky Shift', spring: false, value: { x: 0, y: 0 } },
          { key: 'eclipse', type: 'button', label: 'Warm Flash' },
        ],
      },
    ],
    looks: [
      { id: 'dusk-window', name: 'Dusk Window', values: { shape: 'rectangle', aperture: 0.54, breath: 1.0 } },
      { id: 'zenith-oculus', name: 'Zenith Oculus', values: { shape: 'oculus', aperture: 0.48, breath: 1.25 } },
      { id: 'chapel-slit', name: 'Chapel Monolith', values: { shape: 'monolith', aperture: 0.36, breath: 0.85 } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'breath', step: 0.08 },
        'drift.turn': { control: 'aperture', step: 0.03 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
        'visuals.down': { control: 'eclipse' },
      },
    },
    made: { id: 'chromaglass.turrell-aperture', by: 'ChromaGlass Lab', version: '1.0' },
    code: `// 2D Canvas Cartridge — Architectural Skyspace Aperture
const aperture = params.aperture ?? 0.54;
const shape = params.shape || 'rectangle';
const breath = params.breath ?? 1.0;
const tiltX = params.tilt?.x || 0;
const tiltY = params.tilt?.y || 0;
const flash = triggers.eclipse || 0;

const hueBase = (t * 14 + tiltX * 50) % 360;
const hueInner = (hueBase + 125 + audio.level * 35 * breath) % 360;
const hueEdge = (hueBase + 25 + audio.bass * 30 * breath) % 360;
const lum = 44 + audio.level * 20 * breath + flash * 24;

ctx.fillStyle = '#040406';
ctx.fillRect(0, 0, w, h);

const cx = w * 0.5, cy = h * 0.5;
const spill = ctx.createRadialGradient(cx + tiltX * 70, cy + tiltY * 50, 12, cx, cy, Math.max(w, h) * 0.62);
spill.addColorStop(0, \`hsla(\${hueEdge}, 88%, \${Math.min(72, lum)}%, 0.45)\`);
spill.addColorStop(0.5, \`hsla(\${hueBase}, 82%, 34%, 0.2)\`);
spill.addColorStop(1, 'rgba(4,4,6,0)');
ctx.fillStyle = spill;
ctx.fillRect(0, 0, w, h);

const aw = shape === 'monolith' ? w * aperture * 0.48 : w * aperture;
const ah = shape === 'oculus' ? Math.min(w, h) * aperture * 1.15 : (shape === 'monolith' ? h * 0.74 : h * aperture * 1.02);

function trace() {
  ctx.beginPath();
  if (shape === 'oculus') ctx.arc(cx, cy, ah * 0.5, 0, Math.PI * 2);
  else ctx.roundRect(cx - aw * 0.5, cy - ah * 0.5, aw, ah, 8);
}

ctx.save();
trace();
ctx.clip();
const sky = ctx.createLinearGradient(cx - aw * 0.45 + tiltX * 120, cy - ah * 0.55 + tiltY * 100, cx + aw * 0.45, cy + ah * 0.55);
sky.addColorStop(0, \`hsl(\${hueInner}, 84%, \${Math.min(80, lum + 12)}%)\`);
sky.addColorStop(0.55, \`hsl(\${hueBase}, 88%, \${Math.min(74, lum)}%)\`);
sky.addColorStop(1, \`hsl(\${hueEdge}, 92%, \${Math.min(68, lum - 6)}%)\`);
ctx.fillStyle = sky;
ctx.fillRect(0, 0, w, h);
ctx.restore();

trace();
ctx.strokeStyle = \`hsla(\${hueInner}, 95%, 88%, 0.48)\`;
ctx.lineWidth = 2;
ctx.stroke();`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'swiss-kinetic',
    name: 'Swiss Kinetic Poster (2D)',
    description: 'Modernist Swiss typographic grid driven by live BPM, bass impact & Now Playing metadata.',
    author: 'ChromaGlass Lab',
    renderer: '2d',
    accent: '#ef4444',
    palette: ['#ef4444', '#f8fafc', '#2563eb'],
    panels: [
      {
        id: 'grid',
        title: 'Swiss Grid & Type',
        controls: [
          { key: 'tension', type: 'knob', label: 'Grid Tension', min: 0.2, max: 2.0, step: 0.05, value: 1.1 },
          { key: 'theme', type: 'choice', label: 'Paper Stock', options: ['obsidian', 'vermilion', 'bauhaus'], value: 'obsidian' },
          { key: 'columns', type: 'slider', label: 'Columns', min: 4, max: 12, step: 2, value: 8 },
          { key: 'stamp', type: 'button', label: 'Stamp Shift' },
        ],
      },
    ],
    looks: [
      { id: 'zurich-dark', name: 'Zurich Dark', values: { theme: 'obsidian', columns: 8, tension: 1.1 } },
      { id: 'swiss-red', name: 'International Red', values: { theme: 'vermilion', columns: 6, tension: 1.35 } },
      { id: 'bauhaus-print', name: 'Bauhaus Print', values: { theme: 'bauhaus', columns: 8, tension: 0.9 } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'tension', step: 0.08 },
        'drift.turn': { control: 'columns', step: 2 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
        'visuals.down': { control: 'stamp' },
      },
    },
    made: { id: 'chromaglass.swiss-kinetic', by: 'ChromaGlass Lab', version: '1.0' },
    code: `// 2D Canvas Cartridge — Swiss Kinetic Typography Poster
const tension = params.tension ?? 1.1;
const theme = params.theme || 'obsidian';
const cols = Math.max(4, Math.round(params.columns ?? 8));
const stamp = triggers.stamp || 0;

const bg = theme === 'bauhaus' ? '#ede8dc' : (theme === 'vermilion' ? '#170707' : '#07080c');
const ink = theme === 'bauhaus' ? '#121214' : '#f8fafc';
const rule = theme === 'bauhaus' ? 'rgba(18,18,20,0.16)' : 'rgba(255,255,255,0.11)';
const accent = theme === 'vermilion' ? '#ef4444' : state.activePalette[0];

ctx.fillStyle = bg;
ctx.fillRect(0, 0, w, h);

const pad = Math.round(w * 0.045);
const gw = w - pad * 2, gh = h - pad * 2;
const colW = gw / cols;

for (let i = 0; i < cols; i++) {
  const x = pad + i * colW;
  const band = i < cols / 3 ? audio.bass : (i < cols * 2 / 3 ? audio.mid : audio.treble);
  const bh = Math.max(10, gh * (0.1 + (band * 0.58 + Math.abs(Math.sin(t * 1.4 + i)) * 0.14) * tension));
  ctx.fillStyle = i === 0 || (audio.hit > 0.35 && i % 2 === 0) ? accent : (theme === 'bauhaus' ? 'rgba(18,18,20,0.08)' : 'rgba(255,255,255,0.07)');
  ctx.fillRect(x + 4, pad + gh - bh, colW - 8, bh);
}

ctx.strokeStyle = rule;
ctx.lineWidth = 1;
for (let i = 0; i <= cols; i++) {
  ctx.beginPath(); ctx.moveTo(pad + i * colW, pad); ctx.lineTo(pad + i * colW, pad + gh); ctx.stroke();
}

const r = Math.min(w, h) * (0.14 + audio.bass * 0.09 * tension + stamp * 0.06);
ctx.fillStyle = accent;
ctx.beginPath(); ctx.arc(pad + gw * 0.77, pad + gh * 0.34, r, 0, Math.PI * 2); ctx.fill();

ctx.fillStyle = ink;
ctx.font = '700 ' + Math.round(w * 0.062) + 'px Geist, system-ui, sans-serif';
ctx.fillText('PINK FLOYD', pad + 10 + (audio.hit * 18 + stamp * 28) * tension, pad + gh * 0.44);
ctx.fillStyle = accent;
ctx.font = '700 ' + Math.round(w * 0.038) + 'px Geist, system-ui, sans-serif';
ctx.fillText('TIME · DARK SIDE OF THE MOON', pad + 12, pad + gh * 0.55);`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'rheoscopic-mica',
    name: 'Rheoscopic Mica · Fluid Velocity',
    description: 'Anisotropic pearlescent mica platelets aligned with live Hele-Shaw shear & curl from uFluidVel + uFluidField.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#cbd5e1',
    palette: ['#e2e8f0', '#38bdf8', '#f59e0b'],
    capabilities: { gpuTier: 'base', postFx: true, fluid: true, noiseTex: true, features: ['postFx', 'fluid', 'noiseTex'] },
    panels: [
      {
        id: 'mica',
        title: 'Rheoscopic Mica',
        controls: [
          { key: 'sheen', type: 'slider', label: 'Mica Sheen', min: 0.2, max: 2.0, step: 0.05, value: 1.15, mod: { source: 'bass', amount: 0.25 } },
          { key: 'grain', type: 'knob', label: 'Flake Scale', min: 3.0, max: 18.0, step: 0.5, value: 9.0 },
          { key: 'tint', type: 'slider', label: 'Plate Tint', min: 0.0, max: 1.0, step: 0.05, value: 0.6 },
        ],
      },
    ],
    looks: [
      { id: 'silver-silk', name: 'Silver Silk', values: { sheen: 1.15, grain: 9.0, tint: 0.55 } },
      { id: 'liquid-bronze', name: 'Liquid Bronze', values: { sheen: 1.45, grain: 12.5, tint: 0.85 } },
      { id: 'deep-indigo', name: 'Deep Indigo', values: { sheen: 0.9, grain: 6.5, tint: 0.35 } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'sheen', step: 0.08 },
        'drift.turn': { control: 'grain', step: 0.5 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
      },
    },
    made: { id: 'chromaglass.rheoscopic-mica', by: 'ChromaGlass Lab', version: '2.3' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime, uBass, uMid, uTreble, uHit;
uniform vec3  uCol0, uCol1, uCol2;
uniform sampler2D uPlateTex;   // Live ChromaGlass fluid plate
uniform sampler2D uFluidVel;   // Layer-0 Hele-Shaw velocity (xy), speed (z), heat (w)
uniform sampler2D uFluidField; // Layer-0 normals (xy), meniscus (z), height (w)
uniform sampler2D uNoiseTex;   // Tileable procedural noise

uniform float u_sheen;
uniform float u_grain;
uniform float u_tint;

void main() {
  vec4 plate = texture(uPlateTex, vUv);
  vec4 vSample = texture(uFluidVel, vUv);
  vec4 fSample = texture(uFluidField, vUv);
  vec2 vel = vSample.xy * 2.0 - 1.0;
  float spd = vSample.z;
  vec2 nrm = fSample.xy * 2.0 - 1.0;

  // Anisotropic mica platelet alignment orthogonal to local shear flow
  vec2 dir = normalize(vel + vec2(0.001, 0.001));
  vec2 flowUv = vUv * u_grain - vel * 0.22 + vec2(uTime * 0.025, -uTime * 0.018);
  vec2 stretchUv = vec2(dot(flowUv, dir) * 0.35, dot(flowUv, vec2(-dir.y, dir.x)) * 2.6);
  float flake = texture(uNoiseTex, stretchUv).r;
  float micro = texture(uNoiseTex, stretchUv * 2.7 + 0.31).g;

  // Grazing raking-light reflection off aligned platelet normals
  vec2 lightDir = normalize(vec2(cos(uTime * 0.35), sin(uTime * 0.27)));
  float orient = abs(dot(normalize(dir + nrm * 0.45), lightDir));
  float silk = pow(orient, 2.2) * (0.45 + 0.55 * spd) * (0.55 + 0.45 * flake);
  float glint = pow(clamp(orient * micro, 0.0, 1.0), 5.0) * (1.2 + uHit * 1.4);

  vec3 base = mix(vec3(0.02, 0.025, 0.038), plate.rgb, u_tint);
  vec3 pearl = mix(uCol0, uCol1, fSample.w) * silk * u_sheen + uCol2 * glint * 0.7;
  vec3 col = base * (0.55 + 0.45 * fSample.w) + pearl;
  fragColor = vec4(1.0 - exp(-col * 1.3), 1.0);
}`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'schlieren-opal',
    name: 'Schlieren & Opal · Fluid Field',
    description: 'Knife-edge Schlieren refractive plumes + Bragg cholesteric iridescence driven by uFluidField normals & optical height.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#2dd4bf',
    palette: ['#2dd4bf', '#a855f7', '#fbbf24'],
    capabilities: { gpuTier: 'base', postFx: true, fluid: true, features: ['postFx', 'fluid'] },
    panels: [
      {
        id: 'optics',
        title: 'Schlieren & Bragg Optics',
        controls: [
          { key: 'knife', type: 'slider', label: 'Knife-Edge Angle', min: 0.0, max: 6.28, step: 0.05, value: 0.9 },
          { key: 'bragg', type: 'slider', label: 'Cholesteric Pitch', min: 0.3, max: 3.0, step: 0.05, value: 1.5, mod: { source: 'mid', amount: 0.3 } },
          { key: 'blend', type: 'slider', label: 'Plate Blend', min: 0.0, max: 1.0, step: 0.05, value: 0.45 },
        ],
      },
    ],
    looks: [
      { id: 'opal-plume', name: 'Opal Plume', values: { knife: 0.9, bragg: 1.5, blend: 0.45 } },
      { id: 'silver-schlieren', name: 'Silver Schlieren', values: { knife: 2.3, bragg: 0.45, blend: 0.2 } },
      { id: 'prism-beetle', name: 'Prism Beetle', values: { knife: 4.1, bragg: 2.6, blend: 0.6 } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'bragg', step: 0.1 },
        'drift.turn': { control: 'knife', step: 0.2 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
      },
    },
    made: { id: 'chromaglass.schlieren-opal', by: 'ChromaGlass Lab', version: '2.3' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform float uTime, uBass, uHit;
uniform vec3  uCol0, uCol1, uCol2;
uniform sampler2D uPlateTex;
uniform sampler2D uFluidVel;
uniform sampler2D uFluidField;

uniform float u_knife;
uniform float u_bragg;
uniform float u_blend;

vec3 braggSpectrum(float phase) {
  return 0.5 + 0.5 * cos(6.28318 * (phase + vec3(0.0, 0.33, 0.67)));
}

void main() {
  vec4 plate = texture(uPlateTex, vUv);
  vec4 vSample = texture(uFluidVel, vUv);
  vec4 fSample = texture(uFluidField, vUv);
  vec2 nrm = fSample.xy * 2.0 - 1.0;
  float meniscus = fSample.z;
  float height = fSample.w;

  // Optical knife-edge Schlieren phase-gradient cutoff
  vec2 kDir = vec2(cos(u_knife + uTime * 0.15), sin(u_knife + uTime * 0.15));
  float deflection = dot(nrm, kDir) * (2.6 + uBass * 1.4);
  float schlieren = smoothstep(-0.85, 0.85, deflection);
  float causticEdge = pow(clamp(meniscus, 0.0, 1.0), 1.6);

  // Cholesteric helical pitch Bragg reflection shifted by local thickness & shear
  float pitch = height * u_bragg + vSample.z * 0.65 + uTime * 0.08;
  vec3 opal = braggSpectrum(pitch) * (0.28 + 0.72 * causticEdge) * (0.75 + uHit * 0.55);
  vec3 schlierenCol = mix(uCol1 * 0.18, uCol0 * 0.95 + uCol2 * 0.45, schlieren) * (0.35 + 0.85 * causticEdge);
  vec3 col = mix(schlierenCol + opal * 0.75, plate.rgb + opal * 0.65, u_blend);
  fragColor = vec4(1.0 - exp(-col * 1.35), 1.0);
}`,
  },
  {
    schema: 'chromaglass-cartridge',
    version: 2,
    id: 'pilot-wave-walkers',
    name: 'Pilot-Wave Walkers (Frontier)',
    description: 'Hydrodynamic quantum analogs coupled to the live fluid velocity field: bouncing droplets ride their own decaying Faraday standing-wave interference caustics.',
    author: 'ChromaGlass Lab',
    renderer: 'shader',
    accent: '#38bdf8',
    palette: ['#38bdf8', '#fbbf24', '#080e1f'],
    capabilities: {
      feedback: true,
      audioTex: true,
      fluid: true,
    },
    panels: [
      {
        id: 'faraday',
        title: 'Faraday Wavefield',
        controls: [
          { key: 'memory', type: 'slider', label: 'Wave Memory (Γ/Γ_F)', min: 0.4, max: 2.0, step: 0.05, value: 1.15 },
          { key: 'freq', type: 'knob', label: 'Wave Number k', min: 20.0, max: 70.0, step: 1.0, value: 44.0 },
          { key: 'blend', type: 'slider', label: 'Plate Blend', min: 0.0, max: 1.0, step: 0.05, value: 0.22 },
        ],
      },
    ],
    looks: [
      { id: 'quantum-corral', name: 'Quantum Corral', values: { memory: 1.25, freq: 46.0, blend: 0.22 } },
      { id: 'double-slit', name: 'Double Slit', values: { memory: 1.75, freq: 60.0, blend: 0.14 } },
    ],
    hardware: {
      'cg-l1': {
        'pulse.turn': { control: 'memory', step: 0.1 },
        'drift.turn': { control: 'freq', step: 2.0 },
        'visuals.left': { action: 'look.prev' },
        'visuals.right': { action: 'look.next' },
      },
    },
    made: { id: 'chromaglass.pilot-wave-walkers', by: 'ChromaGlass Lab', version: '2.4' },
    code: `// @shader
#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2  uRes;
uniform float uTime, uBass, uHit, uBeatPhase;
uniform vec3  uCol0, uCol1, uCol2;
uniform sampler2D uPlateTex;
uniform sampler2D uFluidVel;
uniform sampler2D uFluidField;
uniform sampler2D uPrevFrame;

uniform float u_memory;
uniform float u_freq;
uniform float u_blend;

void main() {
  float aspect = uRes.x / max(uRes.y, 1.0);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  vec2 vel = texture(uFluidVel, vUv).xy * 2.0 - 1.0;
  vec4 plate = texture(uPlateTex, vUv);
  float waveSum = 0.0;
  float dropSpec = 0.0;
  for (int i = 0; i < 10; i++) {
    float fi = float(i);
    float ang = fi * 2.39996 + uTime * (0.28 + 0.05 * sin(fi * 1.7));
    float rad = (0.12 + 0.25 * fract(fi * 0.371 + 0.13)) * (0.85 + 0.15 * sin(uTime * 0.7 + fi));
    vec2 w = vec2(cos(ang) * rad * aspect * 0.7, sin(ang) * rad * 0.85) + vel * 0.08;
    float r = length(p - w) + 1e-4;
    float env = exp(-r * (4.5 / max(0.3, u_memory))) / (1.0 + r * 6.0);
    waveSum += cos(r * u_freq - uTime * 6.0 - fi - uBeatPhase * 3.14159) * env;
    dropSpec += smoothstep(0.022, 0.004, r) * (1.2 + 0.6 * uHit);
  }
  float caust = pow(clamp(abs(waveSum) * 1.5, 0.0, 1.4), 1.6);
  vec3 prev = texture(uPrevFrame, clamp(vUv - vel * 0.008, 0.001, 0.999)).rgb;
  vec3 col = uCol2 * 0.45 + mix(uCol0, uCol1, clamp(0.5 + 0.5 * waveSum, 0.0, 1.0)) * caust
    + vec3(1.0, 0.97, 0.9) * dropSpec;
  vec3 outCol = max(col * 0.75 + prev * 0.52, plate.rgb * u_blend);
  fragColor = vec4(1.0 - exp(-outCol * 1.25), 1.0);
}`,
  },
];

// The starters' own 2D renderers, called in the page. Any other 2D code runs in sandbox.mjs's worker.
export const BUILTIN_2D = {
  'turrell-aperture': (ctx, w, h, t, audio, _state, params, triggers) => {
    const aperture = params.aperture ?? 0.54;
    const shape = params.shape || 'rectangle';
    const breath = params.breath ?? 1.0;
    const tiltX = params.tilt?.x || 0;
    const tiltY = params.tilt?.y || 0;
    const flash = triggers.eclipse || 0;
    const hueBase = (t * 14 + tiltX * 50) % 360;
    const hueInner = (hueBase + 125 + audio.level * 35 * breath) % 360;
    const hueEdge = (hueBase + 25 + audio.bass * 30 * breath) % 360;
    const lum = 44 + audio.level * 20 * breath + flash * 24;
    ctx.fillStyle = '#040406';
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const spill = ctx.createRadialGradient(cx + tiltX * 70, cy + tiltY * 50, 12, cx, cy, Math.max(w, h) * 0.62);
    spill.addColorStop(0, `hsla(${hueEdge}, 88%, ${Math.min(72, lum)}%, 0.45)`);
    spill.addColorStop(0.5, `hsla(${hueBase}, 82%, 34%, 0.2)`);
    spill.addColorStop(1, 'rgba(4,4,6,0)');
    ctx.fillStyle = spill;
    ctx.fillRect(0, 0, w, h);
    const aw = shape === 'monolith' ? w * aperture * 0.48 : w * aperture;
    const ah = shape === 'oculus' ? Math.min(w, h) * aperture * 1.15 : (shape === 'monolith' ? h * 0.74 : h * aperture * 1.02);
    const trace = () => {
      ctx.beginPath();
      if (shape === 'oculus') ctx.arc(cx, cy, ah * 0.5, 0, Math.PI * 2);
      else ctx.roundRect(cx - aw * 0.5, cy - ah * 0.5, aw, ah, 8);
    };
    ctx.save();
    trace();
    ctx.clip();
    const sky = ctx.createLinearGradient(cx - aw * 0.45 + tiltX * 120, cy - ah * 0.55 + tiltY * 100, cx + aw * 0.45, cy + ah * 0.55);
    sky.addColorStop(0, `hsl(${hueInner}, 84%, ${Math.min(80, lum + 12)}%)`);
    sky.addColorStop(0.55, `hsl(${hueBase}, 88%, ${Math.min(74, lum)}%)`);
    sky.addColorStop(1, `hsl(${hueEdge}, 92%, ${Math.min(68, lum - 6)}%)`);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
    trace();
    ctx.strokeStyle = `hsla(${hueInner}, 95%, 88%, 0.48)`;
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  'swiss-kinetic': (ctx, w, h, t, audio, state, params, triggers) => {
    const tension = params.tension ?? 1.1;
    const theme = params.theme || 'obsidian';
    const cols = Math.max(4, Math.round(params.columns ?? 8));
    const stamp = triggers.stamp || 0;
    const bg = theme === 'bauhaus' ? '#ede8dc' : (theme === 'vermilion' ? '#170707' : '#07080c');
    const ink = theme === 'bauhaus' ? '#121214' : '#f8fafc';
    const rule = theme === 'bauhaus' ? 'rgba(18,18,20,0.16)' : 'rgba(255,255,255,0.11)';
    const accent = theme === 'vermilion' ? '#ef4444' : state.activePalette[0];
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const pad = Math.round(w * 0.045);
    const gw = w - pad * 2, gh = h - pad * 2;
    const colW = gw / cols;
    for (let i = 0; i < cols; i++) {
      const x = pad + i * colW;
      const band = i < cols / 3 ? audio.bass : (i < cols * 2 / 3 ? audio.mid : audio.treble);
      const bh = Math.max(10, gh * (0.1 + (band * 0.58 + Math.abs(Math.sin(t * 1.4 + i)) * 0.14) * tension));
      ctx.fillStyle = i === 0 || (audio.hit > 0.35 && i % 2 === 0) ? accent : (theme === 'bauhaus' ? 'rgba(18,18,20,0.08)' : 'rgba(255,255,255,0.07)');
      ctx.fillRect(x + 4, pad + gh - bh, colW - 8, bh);
    }
    ctx.strokeStyle = rule;
    ctx.lineWidth = 1;
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath(); ctx.moveTo(pad + i * colW, pad); ctx.lineTo(pad + i * colW, pad + gh); ctx.stroke();
    }
    const r = Math.min(w, h) * (0.14 + audio.bass * 0.09 * tension + stamp * 0.06);
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(pad + gw * 0.77, pad + gh * 0.34, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.font = `700 ${Math.round(w * 0.062)}px Geist, system-ui, sans-serif`;
    ctx.fillText('PINK FLOYD', pad + 10 + (audio.hit * 18 + stamp * 28) * tension, pad + gh * 0.44);
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(w * 0.038)}px Geist, system-ui, sans-serif`;
    ctx.fillText('TIME · DARK SIDE OF THE MOON', pad + 12, pad + gh * 0.55);
  },
};

export const VERT_SRC = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// The whole format on one page, for the Studio's Format Brief tab: what a maker keeps beside an
// editor or hands to whoever is writing the cartridge with them.
export const FORMAT_BRIEF = `A ChromaGlass v2.3 Visual Cartridge (.cgcart.json) runs at 60 fps on OLED TVs, Web, Mac, and Lamp CG-L1.
The format:
1. A cartridge is a single JSON object matching schema "chromaglass-cartridge", version 2.
2. Choose "renderer": "shader" (WebGL2 GLSL ES 3.00 starting with "// @shader\\n#version 300 es" OR Shadertoy void mainImage(out vec4 fragColor, in vec2 fragCoord)), "wgsl" (native WebGPU fragment shader using ChromaGlass's @group(0) fluid bindings), OR "2d" (Canvas2D JS body receiving ctx, w, h, t, audio, state, params, triggers; it runs in a worker, so there is no document or window: a second canvas to draw on is new OffscreenCanvas(w, h)). (ISF .fs shaders can also be dropped directly into Cartridge Studio.)
3. Built-in GLSL uniforms: uRes (vec2), uTime, uFrame, uBpm, uBeatPhase, uBarPhase, uOnset, uEnergy, uBass, uMid, uTreble, uLevel, uHit, uGain, uSpeed, uLamp, uNight (float), uCol0/uCol1/uCol2 (vec3).
4. Built-in sampler2D textures: uPrevFrame (ping-pong previous frame; iChannel0), uAudioTex (256x2 RGBA: y=0.25 live FFT, y=0.75 waveform; iChannel1), uNoiseTex (256x256 tileable RGBA noise; iChannel2), uPlateTex (live underlying ChromaGlass fluid plate; iChannel3), uFluidVel (Layer-0 Hele-Shaw velocity xy, speed z, heat w), uFluidField (surface normals xy, meniscus z, optical height w), and uFluidDye (packed liquid pigment RGBA).
5. Declare "capabilities": { "gpuTier": "base" | "desktop" | "pro", "feedback": bool, "audioTex": bool, "noiseTex": bool, "postFx": bool, "fluid": bool }.
6. Declare 1-3 panels in "panels[]" with 4-10 native controls (knob, slider, tilt, xy, toggle, button, choice, color, palette). Any knob/slider can include optional audio modulation: "mod": { "source": "bass"|"mid"|"treble"|"beat"|"energy"|"onset", "amount": -1.0..1.0 }. Each control binds to GLSL uniform u_<key>.
7. Include 3 curated "looks[]" presets and "hardware": { "cg-l1": { "pulse.turn", "drift.turn", "visuals.left", "visuals.right", "visuals.down" } }.
8. Embrace deep obsidian negative space (35-60% dark canvas), smooth beat envelopes (no harsh >2.5Hz strobe), and <=40 raymarch steps.
The visual idea: [describe the instrument here]`;

