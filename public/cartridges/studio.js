// ChromaGlass Cartridge Studio — zero-install browser sandbox for v2 Visual Cartridges.
// Pure ES module, zero build step, zero runtime dependencies.
import {
  validateCartridge,
  listControls,
  clampControlValue,
  defaultValueForControl,
  uniformNameFor,
  inferRenderer,
  MOD_SOURCES,
  slugifyCartridgeId,
} from './schema.mjs';

import { STARTERS, BUILTIN_2D, VERT_SRC, FORMAT_BRIEF } from './starters.mjs';
import { createCartridgeSandbox } from './sandbox.mjs';
import { isIsfSource, parseIsfToCartridge } from './isf.mjs';

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return [0.96, 0.62, 0.04];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// DOM refs
const $ = (id) => document.getElementById(id);
const stageFrame = $('stage-frame');
const glCanvas = $('stage-gl');
const c2dCanvas = $('stage-2d');
const starterSelect = $('starter-select');
const lookBar = $('look-bar');
const rackEl = $('control-rack');
const codeEditor = $('code-editor');
const manifestEditor = $('manifest-editor');
const statusPill = $('status-pill');
const diagBox = $('diag-box');
const fpsBadge = $('fps-badge');
const audioModeBtn = $('audio-mode-btn');
const audioFileInput = $('audio-file-input');
const audioDeck = $('audio-deck');
const audioPlayBtn = $('audio-play-btn');
const audioTrackName = $('audio-track-name');
const audioSeek = $('audio-seek');
const audioTimeEl = $('audio-time');
const audioLoopBtn = $('audio-loop-btn');
const audioClearBtn = $('audio-clear-btn');
const holdBtn = $('hold-btn');
const logoCardBtn = $('logo-card-btn');
const logoCardOverlay = $('logo-card-overlay');
const lampHostInput = $('lamp-host');
const pushLampBtn = $('push-lamp-btn');
const downloadBtn = $('download-btn');
const importInput = $('import-file');
const formatBriefPre = $('format-brief-text');
const hwPulseLabel = $('hw-pulse-label');
const hwDriftLabel = $('hw-drift-label');
const hwVisLabel = $('hw-vis-label');
const hwPulseKnob = $('hw-pulse-knob');
const hwDriftKnob = $('hw-drift-knob');

if (formatBriefPre) formatBriefPre.textContent = FORMAT_BRIEF;

// Lightweight simulated ChromaGlass liquid-light plate + solver fields (uPlateTex, uFluidVel, uFluidField)
const PLATE_FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outPlate;
layout(location = 1) out vec4 outFluidVel;
layout(location = 2) out vec4 outFluidField;
uniform vec2 uRes;
uniform float uTime, uBass, uMid, uHit;
uniform vec3 uCol0, uCol1, uCol2;

vec2 warpField(vec2 p, float t) {
  vec2 q = p;
  for (int i = 0; i < 4; i++) {
    float fi = float(i + 1);
    q += 0.24 / fi * vec2(
      sin(q.y * fi * 3.1 + t * 1.15 + uBass * 1.2),
      cos(q.x * fi * 2.9 - t * 0.95 + uMid * 1.1)
    );
  }
  return q;
}

float heightAt(vec2 p, float t) {
  vec2 q = warpField(p, t);
  float a = sin(q.x * 4.2 + t) * cos(q.y * 3.7 - t * 0.7);
  float b = cos(length(q) * 5.2 - t * 1.4 - uHit * 0.9);
  return 0.5 + 0.28 * a + 0.22 * b;
}

void main() {
  vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
  vec2 p = (vUv - 0.5) * aspect;
  float t = uTime * 0.45;
  vec2 q = warpField(p, t);

  float blobA = smoothstep(-0.35, 0.85, sin(q.x * 4.2 + t) * cos(q.y * 3.7 - t * 0.7));
  float blobB = smoothstep(-0.2, 0.9, cos(length(q) * 5.2 - t * 1.4 - uHit * 0.9));
  float rim = exp(-abs(length(p) - 0.34 - uBass * 0.08) * 10.0) * (0.4 + uHit * 0.5);
  vec3 col = mix(vec3(0.02, 0.02, 0.03), uCol0, blobA * 0.9);
  col = mix(col, uCol1, blobB * 0.78);
  col += uCol2 * rim;
  col *= smoothstep(1.05, 0.12, length(p));
  outPlate = vec4(1.0 - exp(-col * 1.45), 1.0);

  // Finite-difference streamfunction curl -> incompressible velocity + optical height/normal
  float e = 0.008;
  float hC = heightAt(p, t);
  float hX = heightAt(p + vec2(e, 0.0), t);
  float hY = heightAt(p + vec2(0.0, e), t);
  vec2 grad = vec2(hX - hC, hY - hC) / e;
  vec2 vel = vec2(grad.y, -grad.x) * (0.32 + uBass * 0.35);
  float spd = clamp(length(vel) * 0.85, 0.0, 1.0);
  float heat = clamp(0.5 * blobA + 0.5 * blobB + uHit * 0.25, 0.0, 1.0);
  outFluidVel = vec4(clamp(vel * 0.5 + 0.5, 0.0, 1.0), spd, heat);

  vec2 nrm = clamp(grad * 0.16 + 0.5, 0.0, 1.0);
  float meniscus = clamp(length(grad) * 0.22, 0.0, 1.0);
  outFluidField = vec4(nrm, meniscus, clamp(hC, 0.0, 1.0));
}`;

// Studio State
const AUDIO_BINS = 256;
const studio = {
  cartridge: null,
  rawCartridge: null,
  controls: [],
  values: {},
  mods: {},
  triggers: {},
  activeLookIndex: 0,
  hold: false,
  logoCard: false,
  time: 0,
  frameCount: 0,
  audioMode: 'groove', // 'groove' | 'mic' | 'file'
  audioCtx: null,
  micStream: null,
  audioEl: null,
  audioUrl: '',
  audioSrcNode: null,
  analyser: null,
  fftData: new Uint8Array(AUDIO_BINS),
  waveData: new Uint8Array(AUDIO_BINS),
  audioTexPixels: new Uint8Array(AUDIO_BINS * 2 * 4),
  audio: { bass: 0, mid: 0, treble: 0, level: 0, hit: 0, bpm: 118, beatPhase: 0, barPhase: 0, onset: 0, energy: 0 },
  beatClock: 0,
  gl: null,
  program: null,
  plateProgram: null,
  vao: null,
  audioTex: null,
  noiseTex: null,
  fbos: [null, null],
  fboTex: [null, null],
  fboIdx: 0,
  fboW: 0,
  fboH: 0,
  plateFbo: null,
  plateTex: null,
  fluidVelTex: null,
  fluidFieldTex: null,
  plateW: 0,
  plateH: 0,
  usesFeedback: false,
  usesPlate: false,
  uniforms: new Map(),
  fn2d: null,
  compileError: '',
  pulseAngle: 0,
  driftAngle: 0,
  lastFrame: performance.now(),
  fpsFrames: 0,
  fpsTick: performance.now(),
};

function createFeedbackPair(gl, w, h) {
  for (let i = 0; i < 2; i++) {
    if (studio.fbos[i]) gl.deleteFramebuffer(studio.fbos[i]);
    if (studio.fboTex[i]) gl.deleteTexture(studio.fboTex[i]);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    studio.fboTex[i] = tex;
    studio.fbos[i] = fbo;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  studio.fboW = w;
  studio.fboH = h;
  studio.fboIdx = 0;
}

function makeLinearRgbaTex(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return tex;
}

function createPlateFbo(gl, w, h) {
  if (studio.plateFbo) gl.deleteFramebuffer(studio.plateFbo);
  if (studio.plateTex) gl.deleteTexture(studio.plateTex);
  if (studio.fluidVelTex) gl.deleteTexture(studio.fluidVelTex);
  if (studio.fluidFieldTex) gl.deleteTexture(studio.fluidFieldTex);
  const plateTex = makeLinearRgbaTex(gl, w, h);
  const fluidVelTex = makeLinearRgbaTex(gl, w, h);
  const fluidFieldTex = makeLinearRgbaTex(gl, w, h);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, plateTex, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, fluidVelTex, 0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT2, gl.TEXTURE_2D, fluidFieldTex, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  studio.plateTex = plateTex;
  studio.fluidVelTex = fluidVelTex;
  studio.fluidFieldTex = fluidFieldTex;
  studio.plateFbo = fbo;
  studio.plateW = w;
  studio.plateH = h;
}

function createNoiseTexture(gl) {
  const N = 256;
  const raw = new Uint8Array(N * N);
  let seed = 0x9e3779b9;
  for (let i = 0; i < N * N; i++) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    raw[i] = (seed >>> 24) & 255;
  }
  const px = new Uint8Array(N * N * 4);
  const at = (x, y) => raw[((y & 255) << 8) | (x & 255)];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const idx = (y * N + x) * 4;
      const r = at(x, y);
      const g = at(x + 37, y + 17);
      const smooth = (
        at(x - 1, y - 1) + at(x, y - 1) * 2 + at(x + 1, y - 1)
        + at(x - 1, y) * 2 + r * 4 + at(x + 1, y) * 2
        + at(x - 1, y + 1) + at(x, y + 1) * 2 + at(x + 1, y + 1)
      ) >> 4;
      const coarse = (at(x >> 1, y >> 1) + at((x >> 1) + 1, y >> 1) + at(x >> 1, (y >> 1) + 1) + at((x >> 1) + 1, (y >> 1) + 1)) >> 2;
      px[idx] = r;
      px[idx + 1] = g;
      px[idx + 2] = smooth;
      px[idx + 3] = coarse;
    }
  }
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return tex;
}

function compileInternalProgram(gl, fragSrc) {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, VERT_SRC);
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

function clearFeedbackBuffers() {
  const gl = studio.gl;
  if (!gl || !studio.fbos[0]) return;
  for (let i = 0; i < 2; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, studio.fbos[i]);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function initWebGL() {
  const gl = glCanvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const audioTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, audioTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, AUDIO_BINS, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, studio.audioTexPixels);

  studio.gl = gl;
  studio.vao = vao;
  studio.audioTex = audioTex;
  studio.noiseTex = createNoiseTexture(gl);
  studio.plateProgram = compileInternalProgram(gl, PLATE_FRAG_SRC);
  return gl;
}

function prepareFragmentSource(rawCode) {
  const withoutTag = String(rawCode || '').replace(/^\s*\/\/\s*@shader\b[^\n]*\n?/, '');
  const strippedLines = String(rawCode || '').split('\n').length - withoutTag.split('\n').length;
  // Auto-wrap Shadertoy-style mainImage(out vec4, in vec2) snippets
  if (/\bvoid\s+mainImage\s*\(/.test(withoutTag) && !/^\s*#version\s+300\s+es\b/m.test(withoutTag)) {
    const header = [
      '#version 300 es',
      'precision highp float;',
      'in vec2 vUv;',
      'out vec4 _cgFragColor;',
      'uniform vec3 iResolution;',
      'uniform float iTime;',
      'uniform int iFrame;',
      'uniform vec2 uRes;',
      'uniform float uTime, uFrame, uBpm, uBeatPhase, uBarPhase, uOnset, uEnergy;',
      'uniform float uBass, uMid, uTreble, uLevel, uHit, uGain, uSpeed, uLamp, uNight;',
      'uniform vec3 uCol0, uCol1, uCol2;',
      'uniform sampler2D uPrevFrame, uAudioTex, uNoiseTex, uPlateTex, uFluidVel, uFluidField, uFluidDye, iChannel0, iChannel1, iChannel2, iChannel3;',
    ];
    const src = `${header.join('\n')}\n${withoutTag}\nvoid main(){ mainImage(_cgFragColor, vUv * uRes); }\n`;
    return { src, lineOffset: header.length - strippedLines };
  }
  return { src: withoutTag, lineOffset: -strippedLines };
}

function formatShaderLog(log, lineOffset) {
  return String(log || 'Fragment shader compilation failed.')
    .trim()
    .replace(/ERROR:\s*(\d+):(\d+):/g, (_, col, ln) => {
      const userLine = Math.max(1, Number(ln) - lineOffset);
      return `Line ${userLine} (col ${col}):`;
    });
}

function compileShader(code) {
  const gl = studio.gl || initWebGL();
  if (!gl) return { ok: false, error: 'WebGL2 unavailable in this browser context.' };
  const { src, lineOffset } = prepareFragmentSource(code);
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, VERT_SRC);
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, src);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    const log = formatShaderLog(gl.getShaderInfoLog(fs), lineOffset);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return { ok: false, error: log };
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Shader link failed.';
    gl.deleteProgram(prog);
    return { ok: false, error: log.trim() };
  }
  if (studio.program) gl.deleteProgram(studio.program);
  studio.program = prog;
  studio.uniforms.clear();
  studio.usesFeedback = Boolean(
    gl.getUniformLocation(prog, 'uPrevFrame') || gl.getUniformLocation(prog, 'iChannel0')
  );
  studio.usesPlate = Boolean(
    gl.getUniformLocation(prog, 'uPlateTex')
    || gl.getUniformLocation(prog, 'iChannel3')
    || gl.getUniformLocation(prog, 'uFluidVel')
    || gl.getUniformLocation(prog, 'uFluidField')
    || gl.getUniformLocation(prog, 'uFluidDye')
  );
  studio.frameCount = 0;
  clearFeedbackBuffers();
  return { ok: true, error: '' };
}

function getUniform(name) {
  if (!studio.gl || !studio.program) return null;
  if (!studio.uniforms.has(name)) {
    studio.uniforms.set(name, studio.gl.getUniformLocation(studio.program, name));
  }
  return studio.uniforms.get(name);
}

// A starter exactly as shipped is this page's own code and is called in the page. Any other 2D
// code (an imported file, or a starter after one keystroke in the editor) is a stranger's and
// runs in the frame sandbox.mjs makes, which has no reach into the page, the app's storage or
// the network. So nothing here ever turns text into code in the page, and a mistake in the code
// arrives a moment later, from the frame, through `onSandboxError`.
const sandbox2d = createCartridgeSandbox();

function onSandboxError(words) {
  studio.compileError = words;
  setStatus(false, words);
}

function compile2D(cart) {
  const starterMatch = STARTERS.find((s) => s.id === cart.id && s.code === cart.code);
  if (starterMatch && BUILTIN_2D[cart.id]) {
    sandbox2d.drop();
    studio.fn2d = BUILTIN_2D[cart.id];
    return { ok: true, error: '' };
  }
  studio.fn2d = null;
  sandbox2d.load(cart.code, onSandboxError);
  return { ok: true, error: '' };
}

function setStatus(ok, message, warnings = []) {
  const caps = studio.cartridge?.capabilities;
  const tags = ['v2.3'];
  if (caps?.fluid) tags.push('Fluid Fields');
  if (caps?.postFx) tags.push('Post-FX');
  if (caps?.feedback) tags.push('Feedback');
  statusPill.textContent = ok ? `Valid ${tags.join(' · ')} · Live 60 fps` : 'Compile / Schema Error';
  statusPill.dataset.state = ok ? 'ok' : 'err';
  if (!ok) {
    diagBox.hidden = false;
    diagBox.dataset.state = 'err';
    diagBox.textContent = message;
  } else if (warnings.length) {
    diagBox.hidden = false;
    diagBox.dataset.state = 'warn';
    diagBox.textContent = `Warnings: ${warnings.join(' · ')}`;
  } else {
    diagBox.hidden = true;
    diagBox.textContent = '';
  }
}

function applyLook(index) {
  const looks = studio.cartridge?.looks || [];
  if (!looks.length) return;
  studio.activeLookIndex = ((index % looks.length) + looks.length) % looks.length;
  const look = looks[studio.activeLookIndex];
  for (const ctrl of studio.controls) {
    if (look.values && Object.prototype.hasOwnProperty.call(look.values, ctrl.key)) {
      studio.values[ctrl.key] = clampControlValue(ctrl, look.values[ctrl.key]);
    }
  }
  renderLooks();
  renderRack();
}

function renderLooks() {
  const looks = studio.cartridge?.looks || [];
  lookBar.innerHTML = '';
  looks.forEach((look, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'look-chip';
    btn.textContent = look.name;
    btn.setAttribute('aria-pressed', String(idx === studio.activeLookIndex));
    btn.addEventListener('click', () => applyLook(idx));
    lookBar.append(btn);
  });
}

function updateHardwareLabels() {
  const hw = studio.cartridge?.hardware?.['cg-l1'] || {};
  const labelFor = (slot, fallback) => {
    const b = hw[slot];
    if (!b) return fallback;
    if (b.control) {
      const c = studio.controls.find((x) => x.key === b.control);
      return c ? c.label : b.control;
    }
    return b.action || fallback;
  };
  hwPulseLabel.textContent = labelFor('pulse.turn', 'Audio Gain');
  hwDriftLabel.textContent = labelFor('drift.turn', 'Flow Drift');
  const down = labelFor('visuals.down', 'Hold');
  hwVisLabel.textContent = `◀ ▶ Looks · ▼ ${down}`;
}

function stepHardwareSlot(slot, dir = 1) {
  const hw = studio.cartridge?.hardware?.['cg-l1'] || {};
  const b = hw[slot];
  if (b?.action === 'look.prev' || b?.action === 'preset.prev') return applyLook(studio.activeLookIndex - 1);
  if (b?.action === 'look.next' || b?.action === 'preset.next') return applyLook(studio.activeLookIndex + 1);
  if (b?.action === 'hold.toggle') {
    studio.hold = !studio.hold;
    holdBtn.setAttribute('aria-pressed', String(studio.hold));
    return;
  }
  if (b?.control) {
    const ctrl = studio.controls.find((c) => c.key === b.control);
    if (!ctrl) return;
    if (ctrl.type === 'button') {
      studio.triggers[ctrl.key] = 1.0;
      return;
    }
    if (ctrl.type === 'knob' || ctrl.type === 'slider') {
      const step = Number(b.step) || ctrl.step || (ctrl.max - ctrl.min) * 0.05;
      studio.values[ctrl.key] = clampControlValue(ctrl, (studio.values[ctrl.key] ?? ctrl.value) + step * dir);
      renderRack();
    }
  } else if (slot === 'visuals.left') {
    applyLook(studio.activeLookIndex - 1);
  } else if (slot === 'visuals.right') {
    applyLook(studio.activeLookIndex + 1);
  } else if (slot === 'visuals.down') {
    studio.hold = !studio.hold;
    holdBtn.setAttribute('aria-pressed', String(studio.hold));
  }
}

function syncRangeCss(input) {
  input.style.setProperty('--attr-min', input.min || '0');
  input.style.setProperty('--attr-max', input.max || '1');
  input.style.setProperty('--control-value', input.value);
}

function syncManifestEditor() {
  if (!studio.cartridge) return;
  const manifestOnly = { ...studio.cartridge };
  delete manifestOnly.code;
  delete manifestOnly.presets;
  delete manifestOnly.updatedAt;
  delete manifestOnly.format;
  manifestEditor.value = JSON.stringify(manifestOnly, null, 2);
}

function getModSignal(source) {
  if (!source || source === 'none') return 0;
  if (source === 'beat') return studio.audio.hit || 0;
  return Number(studio.audio[source]) || 0;
}

function effectiveNumericValue(ctrl) {
  const base = Number(studio.values[ctrl.key]) || 0;
  const mod = studio.mods[ctrl.key];
  if (!mod || !mod.source || mod.source === 'none' || !mod.amount) return base;
  const sig = getModSignal(mod.source);
  const span = (ctrl.max ?? 1) - (ctrl.min ?? 0);
  return clampControlValue(ctrl, base + sig * mod.amount * span);
}

function renderRack() {
  rackEl.innerHTML = '';
  const panels = studio.cartridge?.panels || [];
  if (!panels.length) {
    rackEl.innerHTML = '<p class="rack-empty">No custom controls declared in manifest.panels[]. Built-in audio uniforms still drive this cartridge.</p>';
    return;
  }
  for (const panel of panels) {
    const sec = document.createElement('section');
    sec.className = 'rack-panel';
    const h = document.createElement('h3');
    h.textContent = panel.title;
    sec.append(h);

    for (const ctrl of panel.controls) {
      const row = document.createElement('div');
      row.className = 'ctrl-row';
      const val = studio.values[ctrl.key];

      if (ctrl.type === 'knob' || ctrl.type === 'slider') {
        const id = `ctrl-${ctrl.key}`;
        const top = document.createElement('div');
        top.className = 'ctrl-head';
        const lbl = document.createElement('label');
        lbl.htmlFor = id;
        lbl.textContent = ctrl.label;
        const readout = document.createElement('output');
        readout.className = 'ctrl-val';
        readout.textContent = `${Number(val).toFixed(ctrl.step >= 1 ? 0 : 2)}${ctrl.unit ? ' ' + ctrl.unit : ''}`;
        top.append(lbl, readout);

        const input = document.createElement('input');
        input.type = 'range';
        input.id = id;
        input.min = String(ctrl.min);
        input.max = String(ctrl.max);
        input.step = String(ctrl.step || 0.01);
        input.value = String(val);
        input.setAttribute('aria-valuetext', readout.textContent);
        syncRangeCss(input);
        input.addEventListener('input', () => {
          const next = clampControlValue(ctrl, Number(input.value));
          studio.values[ctrl.key] = next;
          readout.textContent = `${Number(next).toFixed(ctrl.step >= 1 ? 0 : 2)}${ctrl.unit ? ' ' + ctrl.unit : ''}`;
          input.setAttribute('aria-valuetext', readout.textContent);
          syncRangeCss(input);
        });

        // Per-control audio-band modulation (v2.2)
        const curMod = studio.mods[ctrl.key] || { source: 'none', amount: 0 };
        const modRow = document.createElement('div');
        modRow.className = 'mod-row';
        const modSel = document.createElement('select');
        modSel.className = 'mod-select';
        modSel.setAttribute('aria-label', `${ctrl.label} audio modulation source`);
        for (const src of MOD_SOURCES) {
          const o = document.createElement('option');
          o.value = src;
          o.textContent = src === 'none' ? 'Mod: Off' : `Mod: ${src[0].toUpperCase()}${src.slice(1)}`;
          modSel.append(o);
        }
        modSel.value = curMod.source || 'none';
        modSel.dataset.active = String(modSel.value !== 'none');

        const modAmt = document.createElement('input');
        modAmt.type = 'range';
        modAmt.className = 'mod-depth';
        modAmt.min = '-1';
        modAmt.max = '1';
        modAmt.step = '0.05';
        modAmt.value = String(curMod.source !== 'none' ? (curMod.amount || 0.35) : 0.35);
        modAmt.setAttribute('aria-label', `${ctrl.label} modulation depth`);
        modAmt.hidden = modSel.value === 'none';
        syncRangeCss(modAmt);

        const modPct = document.createElement('span');
        modPct.className = 'mod-amt';
        const fmtPct = (v) => `${v >= 0 ? '+' : ''}${Math.round(v * 100)}%`;
        modPct.textContent = modSel.value === 'none' ? '' : fmtPct(Number(modAmt.value));
        modPct.hidden = modSel.value === 'none';

        const commitMod = () => {
          const src = modSel.value;
          const amt = Math.round(Number(modAmt.value) * 100) / 100;
          const active = src !== 'none' && Math.abs(amt) > 0.001;
          modSel.dataset.active = String(src !== 'none');
          modAmt.hidden = src === 'none';
          modPct.hidden = src === 'none';
          modPct.textContent = src === 'none' ? '' : fmtPct(amt);
          syncRangeCss(modAmt);
          if (active) {
            studio.mods[ctrl.key] = { source: src, amount: amt };
            ctrl.mod = { source: src, amount: amt };
          } else {
            delete studio.mods[ctrl.key];
            delete ctrl.mod;
          }
          syncManifestEditor();
        };
        modSel.addEventListener('change', commitMod);
        modAmt.addEventListener('input', commitMod);

        modRow.append(modSel, modAmt, modPct);
        row.append(top, input, modRow);
      } else if (ctrl.type === 'choice') {
        const lbl = document.createElement('div');
        lbl.className = 'ctrl-head';
        lbl.textContent = ctrl.label;
        const seg = document.createElement('div');
        seg.className = 'seg-group';
        for (const opt of ctrl.options) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'seg-btn';
          b.textContent = opt;
          b.setAttribute('aria-pressed', String(val === opt));
          b.addEventListener('click', () => {
            studio.values[ctrl.key] = opt;
            renderRack();
          });
          seg.append(b);
        }
        row.append(lbl, seg);
      } else if (ctrl.type === 'toggle') {
        const lbl = document.createElement('label');
        lbl.className = 'toggle-row';
        const span = document.createElement('span');
        span.textContent = ctrl.label;
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = Boolean(val);
        cb.addEventListener('change', () => { studio.values[ctrl.key] = cb.checked; });
        lbl.append(span, cb);
        row.append(lbl);
      } else if (ctrl.type === 'button') {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'trig-btn';
        b.textContent = ctrl.label;
        b.addEventListener('click', () => { studio.triggers[ctrl.key] = 1.0; });
        row.append(b);
      } else if (ctrl.type === 'color') {
        const lbl = document.createElement('label');
        lbl.className = 'toggle-row';
        const span = document.createElement('span');
        span.textContent = ctrl.label;
        const cp = document.createElement('input');
        cp.type = 'color';
        cp.value = String(val || '#f5b85c');
        cp.addEventListener('input', () => { studio.values[ctrl.key] = cp.value; });
        lbl.append(span, cp);
        row.append(lbl);
      } else if (ctrl.type === 'tilt' || ctrl.type === 'xy') {
        const head = document.createElement('div');
        head.className = 'ctrl-head';
        const name = document.createElement('span');
        name.textContent = ctrl.label;
        const coord = document.createElement('span');
        coord.className = 'ctrl-val';
        coord.textContent = `${(val?.x || 0).toFixed(2)}, ${(val?.y || 0).toFixed(2)}`;
        head.append(name, coord);

        const pad = document.createElement('div');
        pad.className = 'xy-pad';
        pad.tabIndex = 0;
        pad.setAttribute('role', 'slider');
        pad.setAttribute('aria-label', `${ctrl.label} 2D pad`);
        const dot = document.createElement('span');
        dot.className = 'xy-dot';
        const place = (v) => {
          dot.style.left = `${(v.x * 0.5 + 0.5) * 100}%`;
          dot.style.top = `${(-v.y * 0.5 + 0.5) * 100}%`;
          coord.textContent = `${v.x.toFixed(2)}, ${v.y.toFixed(2)}`;
        };
        place(val || { x: 0, y: 0 });
        pad.append(dot);

        const updateFromEvent = (e) => {
          const rect = pad.getBoundingClientRect();
          const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
          const ny = Math.max(-1, Math.min(1, -(((e.clientY - rect.top) / rect.height) * 2 - 1)));
          studio.values[ctrl.key] = clampControlValue(ctrl, { x: nx, y: ny });
          place(studio.values[ctrl.key]);
        };
        pad.addEventListener('pointerdown', (e) => {
          pad.setPointerCapture(e.pointerId);
          updateFromEvent(e);
        });
        pad.addEventListener('pointermove', (e) => {
          if (e.buttons) updateFromEvent(e);
        });
        pad.addEventListener('pointerup', () => {
          if (ctrl.type === 'tilt' && ctrl.spring !== false) {
            studio.values[ctrl.key] = { x: 0, y: 0 };
            place(studio.values[ctrl.key]);
          }
        });
        row.append(head, pad);
      }
      sec.append(row);
    }
    rackEl.append(sec);
  }
}

function loadCartridge(raw, syncEditors = true) {
  const res = validateCartridge(raw);
  if (!res.ok) {
    setStatus(false, res.errors.join('\n'));
    return false;
  }
  const cart = res.cartridge;
  studio.rawCartridge = raw;
  studio.cartridge = cart;
  studio.controls = listControls(cart);
  studio.values = {};
  studio.mods = {};
  studio.triggers = {};
  for (const c of studio.controls) {
    studio.values[c.key] = defaultValueForControl(c);
    if (c.mod && c.mod.source && c.mod.source !== 'none') {
      studio.mods[c.key] = { source: c.mod.source, amount: Number(c.mod.amount) || 0 };
    }
    if (c.type === 'button') studio.triggers[c.key] = 0;
  }
  studio.activeLookIndex = 0;
  if (syncEditors) {
    codeEditor.value = cart.code;
    syncManifestEditor();
  }

  const renderer = inferRenderer(cart.code, cart.renderer);
  const isShader = renderer === 'shader';
  glCanvas.hidden = !isShader;
  c2dCanvas.hidden = isShader;

  if (isShader) sandbox2d.drop();
  const compiled = isShader ? compileShader(cart.code) : compile2D(cart);
  if (!compiled.ok) {
    studio.compileError = compiled.error;
    setStatus(false, compiled.error);
  } else {
    studio.compileError = '';
    setStatus(true, '', res.warnings);
  }
  renderLooks();
  renderRack();
  updateHardwareLabels();
  return compiled.ok;
}

function recompileFromEditors() {
  try {
    const parsed = JSON.parse(manifestEditor.value);
    parsed.code = codeEditor.value;
    parsed.renderer = inferRenderer(parsed.code, parsed.renderer);
    loadCartridge(parsed, false);
  } catch (err) {
    setStatus(false, `Manifest JSON parse error: ${err.message}`);
  }
}

// Debounced live edit
let editTimer = 0;
const scheduleRecompile = () => {
  clearTimeout(editTimer);
  editTimer = setTimeout(recompileFromEditors, 220);
};
codeEditor.addEventListener('input', scheduleRecompile);
manifestEditor.addEventListener('input', scheduleRecompile);

// Starter picker
STARTERS.forEach((s, i) => {
  const opt = document.createElement('option');
  opt.value = String(i);
  opt.textContent = `${s.name} · ${s.renderer === 'shader' ? 'WebGL2 GLSL' : '2D Canvas'}`;
  starterSelect.append(opt);
});
starterSelect.addEventListener('change', () => {
  const idx = Number(starterSelect.value) || 0;
  loadCartridge(structuredClone(STARTERS[idx]), true);
});

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function ensureAudioContext() {
  if (!studio.audioCtx) studio.audioCtx = new AudioContext();
  if (studio.audioCtx.state === 'suspended') studio.audioCtx.resume().catch(() => {});
  return studio.audioCtx;
}

function stopMic() {
  studio.micStream?.getTracks().forEach((tr) => tr.stop());
  studio.micStream = null;
}

function switchToGroove() {
  stopMic();
  if (studio.audioEl) studio.audioEl.pause();
  studio.analyser = null;
  studio.audioMode = 'groove';
  audioModeBtn.textContent = 'Audio: Groove 118 BPM';
  audioModeBtn.setAttribute('aria-pressed', 'false');
  if (audioDeck) audioDeck.hidden = true;
}

async function loadAudioFile(file) {
  if (!file) return;
  stopMic();
  const ac = ensureAudioContext();
  if (!studio.audioEl) {
    const el = new Audio();
    el.crossOrigin = 'anonymous';
    el.loop = true;
    const src = ac.createMediaElementSource(el);
    const an = ac.createAnalyser();
    an.fftSize = AUDIO_BINS * 2;
    an.smoothingTimeConstant = 0.72;
    src.connect(an);
    an.connect(ac.destination);
    studio.audioEl = el;
    studio.audioSrcNode = src;
    studio.analyser = an;
    el.addEventListener('play', () => {
      audioPlayBtn.textContent = 'Pause';
      audioPlayBtn.setAttribute('aria-pressed', 'true');
    });
    el.addEventListener('pause', () => {
      audioPlayBtn.textContent = 'Play';
      audioPlayBtn.setAttribute('aria-pressed', 'false');
    });
    el.addEventListener('loadedmetadata', () => {
      audioSeek.max = String(el.duration || 100);
      audioTimeEl.textContent = `${fmtTime(el.currentTime)} / ${fmtTime(el.duration)}`;
    });
  } else if (!studio.analyser) {
    const an = ac.createAnalyser();
    an.fftSize = AUDIO_BINS * 2;
    an.smoothingTimeConstant = 0.72;
    studio.audioSrcNode.disconnect();
    studio.audioSrcNode.connect(an);
    an.connect(ac.destination);
    studio.analyser = an;
  }
  if (studio.audioUrl) URL.revokeObjectURL(studio.audioUrl);
  studio.audioUrl = URL.createObjectURL(file);
  studio.audioEl.src = studio.audioUrl;
  studio.audioMode = 'file';
  audioTrackName.textContent = file.name;
  audioDeck.hidden = false;
  audioModeBtn.textContent = 'Audio: Track File';
  audioModeBtn.setAttribute('aria-pressed', 'true');
  try {
    await studio.audioEl.play();
  } catch {
    setStatus(true, '', ['Audio file loaded — click Play in the track bar to start playback.']);
  }
}

// Audio source toggle (Groove synthetic beat vs Live Mic)
audioModeBtn.addEventListener('click', async () => {
  if (studio.audioMode === 'mic') {
    switchToGroove();
    return;
  }
  if (studio.audioEl) studio.audioEl.pause();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ac = ensureAudioContext();
    const src = ac.createMediaStreamSource(stream);
    const an = ac.createAnalyser();
    an.fftSize = AUDIO_BINS * 2;
    an.smoothingTimeConstant = 0.72;
    src.connect(an);
    studio.micStream = stream;
    studio.analyser = an;
    studio.audioMode = 'mic';
    if (audioDeck) audioDeck.hidden = true;
    audioModeBtn.textContent = 'Audio: Live Mic';
    audioModeBtn.setAttribute('aria-pressed', 'true');
  } catch {
    setStatus(true, '', ['Microphone permission declined — staying on 118 BPM synthetic groove.']);
  }
});

audioFileInput?.addEventListener('change', () => {
  const file = audioFileInput.files?.[0];
  if (file) loadAudioFile(file);
  audioFileInput.value = '';
});

audioPlayBtn?.addEventListener('click', () => {
  if (!studio.audioEl) return;
  ensureAudioContext();
  if (studio.audioEl.paused) studio.audioEl.play().catch(() => {});
  else studio.audioEl.pause();
});

audioSeek?.addEventListener('input', () => {
  if (!studio.audioEl) return;
  studio.audioEl.currentTime = Number(audioSeek.value) || 0;
  syncRangeCss(audioSeek);
});

audioLoopBtn?.addEventListener('click', () => {
  if (!studio.audioEl) return;
  studio.audioEl.loop = !studio.audioEl.loop;
  audioLoopBtn.setAttribute('aria-pressed', String(studio.audioEl.loop));
});

audioClearBtn?.addEventListener('click', () => switchToGroove());

function importCartridgeText(text, filename = 'imported.cgcart.json') {
  const trimmed = String(text || '').trim();
  if (!trimmed) throw new Error('Imported file is empty.');
  if (isIsfSource(trimmed)) {
    const cart = parseIsfToCartridge(trimmed, filename);
    loadCartridge(cart, true);
    return;
  }
  if (/\.(fs|glsl|frag)$/i.test(filename) || /\bvoid\s+mainImage\s*\(|^\s*#version\s+300\s+es\b/m.test(trimmed)) {
    const baseName = String(filename).replace(/\.(fs|glsl|frag)$/i, '') || 'Imported Shader';
    const id = slugifyCartridgeId(baseName) || 'imported-shader';
    loadCartridge({
      schema: 'chromaglass-cartridge',
      version: 2,
      id,
      name: baseName.slice(0, 48),
      description: `Imported GLSL shader (${filename}).`,
      author: 'Imported Shader',
      renderer: 'shader',
      panels: [],
      looks: [],
      code: trimmed,
    }, true);
    return;
  }
  loadCartridge(JSON.parse(trimmed), true);
}

// Drag-and-drop MP3/WAV audio, ISF .fs shader, OR .cgcart.json directly onto the stage
if (stageFrame) {
  stageFrame.addEventListener('dragover', (e) => {
    e.preventDefault();
    stageFrame.classList.add('drag-over');
  });
  stageFrame.addEventListener('dragleave', () => stageFrame.classList.remove('drag-over'));
  stageFrame.addEventListener('drop', async (e) => {
    e.preventDefault();
    stageFrame.classList.remove('drag-over');
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    if (file.type.startsWith('audio/') || /\.(mp3|wav|flac|ogg|m4a|aac)$/i.test(file.name)) {
      await loadAudioFile(file);
    } else if (/\.(json|cgcart|fs|glsl|frag)$/i.test(file.name)) {
      try {
        importCartridgeText(await file.text(), file.name);
      } catch (err) {
        setStatus(false, `Could not read cartridge/shader file: ${err.message}`);
      }
    }
  });
}

holdBtn.addEventListener('click', () => {
  studio.hold = !studio.hold;
  holdBtn.setAttribute('aria-pressed', String(studio.hold));
  holdBtn.textContent = studio.hold ? 'Paused (Hold)' : 'Hold';
});

logoCardBtn?.addEventListener('click', () => {
  studio.logoCard = !studio.logoCard;
  logoCardBtn.setAttribute('aria-pressed', String(studio.logoCard));
  logoCardBtn.textContent = studio.logoCard ? 'Resume Visuals' : 'Logo Card';
  if (logoCardOverlay) logoCardOverlay.hidden = !studio.logoCard;
});

// Interactive CG-L1 satin-brass hardware simulator
function wireBrassDial(el, slot, angleKey) {
  el.addEventListener('click', () => {
    studio[angleKey] += 28;
    el.style.setProperty('--dial-rot', `${studio[angleKey]}deg`);
    stepHardwareSlot(slot, 1);
  });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    studio[angleKey] += dir * 22;
    el.style.setProperty('--dial-rot', `${studio[angleKey]}deg`);
    stepHardwareSlot(slot, dir);
  }, { passive: false });
}
wireBrassDial(hwPulseKnob, 'pulse.turn', 'pulseAngle');
wireBrassDial(hwDriftKnob, 'drift.turn', 'driftAngle');
$('hw-vis-prev').addEventListener('click', () => stepHardwareSlot('visuals.left'));
$('hw-vis-down').addEventListener('click', () => stepHardwareSlot('visuals.down'));
$('hw-vis-next').addEventListener('click', () => stepHardwareSlot('visuals.right'));

// Download / Import .cgcart.json or ISF .fs
downloadBtn.addEventListener('click', () => {
  if (!studio.cartridge) return;
  const blob = new Blob([JSON.stringify(studio.cartridge, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${studio.cartridge.id}.cgcart.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

importInput.addEventListener('change', async () => {
  const file = importInput.files?.[0];
  if (!file) return;
  try {
    importCartridgeText(await file.text(), file.name);
  } catch (err) {
    setStatus(false, `Could not read cartridge/shader file: ${err.message}`);
  }
  importInput.value = '';
});

// Push to Lamp CG-L1 over LAN
pushLampBtn.addEventListener('click', async () => {
  if (!studio.cartridge) return;
  const host = (lampHostInput.value || 'chromaglass-lamp.local:3840').trim().replace(/^https?:\/\//, '');
  pushLampBtn.textContent = 'Pushing…';
  try {
    const r = await fetch(`http://${host}/api/cartridges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studio.cartridge),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    pushLampBtn.textContent = 'Pushed to Lamp';
    setTimeout(() => { pushLampBtn.textContent = 'Push to Lamp'; }, 2200);
  } catch {
    pushLampBtn.textContent = 'Lamp Offline';
    setStatus(true, '', [`Could not reach http://${host}/api/cartridges from this browser (LAN Lamp required). Download .cgcart.json to sideload anytime.`]);
    setTimeout(() => { pushLampBtn.textContent = 'Push to Lamp'; }, 2400);
  }
});

// Accessible Editor Tabs (Modern Web Guidance: focusgroup + hidden="until-found" + beforematch)
const tabButtons = [...document.querySelectorAll('[data-studio-tab]')];
const tabPanels = [...document.querySelectorAll('[data-studio-panel]')];

function selectTab(targetId) {
  for (const btn of tabButtons) {
    const active = btn.dataset.studioTab === targetId;
    btn.setAttribute('aria-selected', String(active));
    btn.toggleAttribute('focusgroupstart', active);
  }
  for (const panel of tabPanels) {
    const active = panel.dataset.studioPanel === targetId;
    if (active) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', 'until-found');
  }
}
tabButtons.forEach((btn, idx) => {
  btn.addEventListener('click', () => selectTab(btn.dataset.studioTab));
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next = tabButtons[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabButtons.length) % tabButtons.length];
      next.focus();
      selectTab(next.dataset.studioTab);
    }
  });
});
tabPanels.forEach((panel) => {
  panel.addEventListener('beforematch', () => selectTab(panel.dataset.studioPanel));
});

// Copy button (Modern Web Guidance: Invoker Commands + fallback + live region status)
const copyTimers = new WeakMap();
let lastCopyMessage = '';
function reportCopy(button, ok) {
  const tip = button.nextElementSibling;
  clearTimeout(copyTimers.get(button));
  button.removeAttribute('data-copied');
  button.removeAttribute('data-failed');
  let msg = ok ? 'Copied' : 'Copy failed';
  if (msg === lastCopyMessage) msg += '\u00A0';
  lastCopyMessage = msg;
  if (tip) tip.textContent = '';
  void button.offsetWidth;
  button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
  requestAnimationFrame(() => { if (tip) tip.textContent = msg; });
  copyTimers.set(button, setTimeout(() => {
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');
    if (tip) tip.textContent = '';
  }, 2000));
}
async function copyFrom(button, target) {
  const text = target.matches('input, textarea') ? target.value : target.textContent.trim();
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    reportCopy(button, true);
  } catch {
    reportCopy(button, false);
  }
}
document.addEventListener('command', (e) => {
  if (e.command === '--copy' && e.source && e.target) copyFrom(e.source, e.target);
}, true);
if (!('CommandEvent' in window)) {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented) return;
    const btn = e.target.closest('button[command="--copy"]');
    if (!btn) return;
    const target = document.getElementById(btn.getAttribute('commandfor'));
    if (target) copyFrom(btn, target);
  });
}

function uploadAudioTexture(gl) {
  if (!gl || !studio.audioTex) return;
  const px = studio.audioTexPixels;
  const fft = studio.fftData;
  const wave = studio.waveData;
  for (let i = 0; i < AUDIO_BINS; i++) {
    const f = fft[i] || 0;
    const o0 = i * 4;
    px[o0] = f; px[o0 + 1] = f; px[o0 + 2] = f; px[o0 + 3] = 255;
    const w = wave[i] ?? 128;
    const o1 = (AUDIO_BINS + i) * 4;
    px[o1] = w; px[o1 + 1] = w; px[o1 + 2] = w; px[o1 + 3] = 255;
  }
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, studio.audioTex);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AUDIO_BINS, 2, gl.RGBA, gl.UNSIGNED_BYTE, px);
}

// 60 fps render loop
function sampleAudio(nowSec, dt) {
  const bpm = 118;
  studio.audio.bpm = bpm;
  if ((studio.audioMode === 'mic' || studio.audioMode === 'file') && studio.analyser) {
    studio.analyser.getByteFrequencyData(studio.fftData);
    studio.analyser.getByteTimeDomainData(studio.waveData);
    const avg = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += studio.fftData[i];
      return s / Math.max(1, (b - a) * 255);
    };
    const bass = avg(0, 14), mid = avg(14, 72), treble = avg(72, 200);
    const delta = Math.max(0, bass - studio.audio.bass);
    const onset = Math.min(1, delta * 5.2 + studio.audio.onset * Math.pow(0.03, dt));
    studio.audio.onset = onset;
    studio.audio.hit = Math.max(0, Math.min(1, delta * 4.5 + studio.audio.hit * 0.84));
    studio.audio.bass = studio.audio.bass * 0.7 + bass * 0.3;
    studio.audio.mid = studio.audio.mid * 0.75 + mid * 0.25;
    studio.audio.treble = studio.audio.treble * 0.75 + treble * 0.25;
    studio.audio.level = (studio.audio.bass * 0.45 + studio.audio.mid * 0.35 + studio.audio.treble * 0.2);
    studio.audio.energy = studio.audio.energy * 0.92 + studio.audio.level * 0.08;
    studio.beatClock += (dt * bpm) / 60;
    studio.audio.beatPhase = studio.beatClock % 1;
    studio.audio.barPhase = (studio.beatClock / 4) % 1;
    if (studio.audioMode === 'file' && studio.audioEl && Number.isFinite(studio.audioEl.duration)) {
      if (document.activeElement !== audioSeek) {
        audioSeek.value = String(studio.audioEl.currentTime || 0);
        syncRangeCss(audioSeek);
      }
      audioTimeEl.textContent = `${fmtTime(studio.audioEl.currentTime)} / ${fmtTime(studio.audioEl.duration)}`;
    }
    return;
  }
  // Musical 118 BPM synthetic groove + live synthetic FFT & waveform
  const beat = (nowSec * bpm) / 60;
  const frac = beat - Math.floor(beat);
  const kick = Math.exp(-frac * 6.5);
  const snare = Math.exp(-(((beat + 0.5) % 1) * 8.0)) * (Math.floor(beat) % 2 === 1 ? 0.9 : 0.3);
  const hat = 0.25 + 0.35 * Math.pow(Math.sin(beat * Math.PI * 2) * 0.5 + 0.5, 2);
  studio.audio.bass = 0.18 + kick * 0.78;
  studio.audio.mid = 0.22 + snare * 0.6 + 0.14 * Math.sin(nowSec * 1.1);
  studio.audio.treble = hat;
  studio.audio.hit = kick;
  studio.audio.onset = Math.pow(kick, 1.5);
  studio.audio.level = 0.25 + kick * 0.48 + snare * 0.22;
  studio.audio.energy = studio.audio.energy * 0.94 + studio.audio.level * 0.06;
  studio.audio.beatPhase = frac;
  studio.audio.barPhase = (beat / 4) % 1;

  for (let i = 0; i < AUDIO_BINS; i++) {
    const u = i / AUDIO_BINS;
    const subPeak = Math.exp(-Math.pow((u - 0.04) / 0.055, 2)) * studio.audio.bass;
    const midPeak = Math.exp(-Math.pow((u - 0.24) / 0.14, 2)) * studio.audio.mid;
    const hiPeak = Math.exp(-Math.pow((u - 0.62) / 0.22, 2)) * studio.audio.treble;
    const harmonic = 0.12 * (0.5 + 0.5 * Math.sin(u * 28.0 - nowSec * 5.0));
    studio.fftData[i] = Math.max(0, Math.min(255, Math.round((subPeak + midPeak + hiPeak + harmonic) * 235)));
    const ph = u * Math.PI * 2;
    const w = Math.sin(ph * 2 + nowSec * 9.0) * (0.28 + kick * 0.48)
      + Math.sin(ph * 7 - nowSec * 15.0) * (0.14 + snare * 0.26)
      + Math.sin(ph * 19 + nowSec * 24.0) * (0.06 + hat * 0.14);
    studio.waveData[i] = Math.max(0, Math.min(255, Math.round((0.5 + w * 0.45) * 255)));
  }
}

function resizeCanvases() {
  const host = glCanvas.parentElement;
  if (!host) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.round(host.clientWidth * dpr));
  const h = Math.max(180, Math.round(host.clientHeight * dpr));
  if (glCanvas.width !== w || glCanvas.height !== h) {
    glCanvas.width = w; glCanvas.height = h;
    c2dCanvas.width = w; c2dCanvas.height = h;
  }
  if (studio.gl && studio.usesFeedback && (studio.fboW !== w || studio.fboH !== h)) {
    createFeedbackPair(studio.gl, w, h);
  }
  if (studio.gl && studio.usesPlate && (studio.plateW !== w || studio.plateH !== h)) {
    createPlateFbo(studio.gl, w, h);
  }
}

function renderSimulatedPlate(gl, pal) {
  if (!studio.plateProgram || !studio.plateFbo) return;
  const p = studio.plateProgram;
  gl.bindFramebuffer(gl.FRAMEBUFFER, studio.plateFbo);
  gl.viewport(0, 0, glCanvas.width, glCanvas.height);
  gl.useProgram(p);
  gl.bindVertexArray(studio.vao);
  gl.uniform2f(gl.getUniformLocation(p, 'uRes'), glCanvas.width, glCanvas.height);
  gl.uniform1f(gl.getUniformLocation(p, 'uTime'), studio.time);
  gl.uniform1f(gl.getUniformLocation(p, 'uBass'), studio.audio.bass);
  gl.uniform1f(gl.getUniformLocation(p, 'uMid'), studio.audio.mid);
  gl.uniform1f(gl.getUniformLocation(p, 'uHit'), studio.audio.hit);
  gl.uniform3fv(gl.getUniformLocation(p, 'uCol0'), hexToRgb(pal[0]));
  gl.uniform3fv(gl.getUniformLocation(p, 'uCol1'), hexToRgb(pal[1]));
  gl.uniform3fv(gl.getUniformLocation(p, 'uCol2'), hexToRgb(pal[2]));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - studio.lastFrame) / 1000));
  studio.lastFrame = now;
  if (!studio.hold) {
    studio.time += dt;
    studio.frameCount += 1;
  }

  // Decay momentary triggers
  for (const k of Object.keys(studio.triggers)) {
    if (studio.triggers[k] > 0.001) studio.triggers[k] *= Math.pow(0.08, dt);
    else studio.triggers[k] = 0;
  }

  sampleAudio(now / 1000, dt);
  resizeCanvases();

  const cart = studio.cartridge;
  if (cart && !studio.compileError) {
    const pal = cart.palette || ['#f59e0b', '#ec4899', '#38bdf8'];
    if (cart.renderer === 'shader' && studio.gl && studio.program) {
      const gl = studio.gl;
      uploadAudioTexture(gl);
      if (studio.usesPlate) renderSimulatedPlate(gl, pal);

      const useFbo = studio.usesFeedback && studio.fbos[0] && studio.fbos[1];
      const readIdx = studio.fboIdx;
      const writeIdx = 1 - readIdx;

      gl.bindFramebuffer(gl.FRAMEBUFFER, useFbo ? studio.fbos[writeIdx] : null);
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.useProgram(studio.program);
      gl.bindVertexArray(studio.vao);

      if (useFbo) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, studio.fboTex[readIdx]);
        gl.uniform1i(getUniform('uPrevFrame'), 0);
        gl.uniform1i(getUniform('iChannel0'), 0);
      }
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, studio.audioTex);
      gl.uniform1i(getUniform('uAudioTex'), 1);
      gl.uniform1i(getUniform('iChannel1'), 1);
      if (studio.noiseTex) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, studio.noiseTex);
        gl.uniform1i(getUniform('uNoiseTex'), 2);
        gl.uniform1i(getUniform('iChannel2'), 2);
      }
      if (studio.usesPlate && studio.plateTex) {
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, studio.plateTex);
        gl.uniform1i(getUniform('uPlateTex'), 3);
        gl.uniform1i(getUniform('uFluidDye'), 3);
        gl.uniform1i(getUniform('iChannel3'), 3);
        if (studio.fluidVelTex) {
          gl.activeTexture(gl.TEXTURE4);
          gl.bindTexture(gl.TEXTURE_2D, studio.fluidVelTex);
          gl.uniform1i(getUniform('uFluidVel'), 4);
        }
        if (studio.fluidFieldTex) {
          gl.activeTexture(gl.TEXTURE5);
          gl.bindTexture(gl.TEXTURE_2D, studio.fluidFieldTex);
          gl.uniform1i(getUniform('uFluidField'), 5);
        }
      }

      gl.uniform2f(getUniform('uRes'), glCanvas.width, glCanvas.height);
      gl.uniform3f(getUniform('iResolution'), glCanvas.width, glCanvas.height, 1.0);
      gl.uniform1f(getUniform('uTime'), studio.time);
      gl.uniform1f(getUniform('iTime'), studio.time);
      gl.uniform1f(getUniform('uFrame'), studio.frameCount);
      gl.uniform1i(getUniform('iFrame'), studio.frameCount);
      gl.uniform1f(getUniform('uBpm'), studio.audio.bpm);
      gl.uniform1f(getUniform('uBeatPhase'), studio.audio.beatPhase);
      gl.uniform1f(getUniform('uBarPhase'), studio.audio.barPhase);
      gl.uniform1f(getUniform('uOnset'), studio.audio.onset);
      gl.uniform1f(getUniform('uEnergy'), studio.audio.energy);
      gl.uniform1f(getUniform('uBass'), studio.audio.bass);
      gl.uniform1f(getUniform('uMid'), studio.audio.mid);
      gl.uniform1f(getUniform('uTreble'), studio.audio.treble);
      gl.uniform1f(getUniform('uLevel'), studio.audio.level);
      gl.uniform1f(getUniform('uHit'), studio.audio.hit);
      gl.uniform1f(getUniform('uGain'), 1.0);
      gl.uniform1f(getUniform('uSpeed'), 1.0);
      gl.uniform1f(getUniform('uLamp'), 1.0);
      gl.uniform1f(getUniform('uNight'), 0.0);
      gl.uniform3fv(getUniform('uCol0'), hexToRgb(pal[0]));
      gl.uniform3fv(getUniform('uCol1'), hexToRgb(pal[1]));
      gl.uniform3fv(getUniform('uCol2'), hexToRgb(pal[2]));

      for (const ctrl of studio.controls) {
        const loc = getUniform(uniformNameFor(ctrl.key));
        if (!loc) continue;
        const v = studio.values[ctrl.key];
        if (ctrl.type === 'knob' || ctrl.type === 'slider') gl.uniform1f(loc, effectiveNumericValue(ctrl));
        else if (ctrl.type === 'toggle') gl.uniform1f(loc, v ? 1.0 : 0.0);
        else if (ctrl.type === 'button') gl.uniform1f(loc, studio.triggers[ctrl.key] || 0);
        else if (ctrl.type === 'choice') gl.uniform1i(loc, Math.max(0, ctrl.options.indexOf(v)));
        else if (ctrl.type === 'color') gl.uniform3fv(loc, hexToRgb(v));
        else if (ctrl.type === 'tilt' || ctrl.type === 'xy') gl.uniform2f(loc, v?.x || 0, v?.y || 0);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (useFbo) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, studio.fbos[writeIdx]);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
        gl.blitFramebuffer(0, 0, glCanvas.width, glCanvas.height, 0, 0, glCanvas.width, glCanvas.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        studio.fboIdx = writeIdx;
      }
    } else if (cart.renderer === '2d' && (studio.fn2d || sandbox2d.active)) {
      const ctx = c2dCanvas.getContext('2d');
      const liveParams = { ...studio.values };
      for (const ctrl of studio.controls) {
        if (ctrl.type === 'knob' || ctrl.type === 'slider') {
          liveParams[ctrl.key] = effectiveNumericValue(ctrl);
        }
      }
      const state = { gain: 1, speed: 1, lamp: 1, night: 0, hold: studio.hold, activePalette: pal, fft: studio.fftData, wave: studio.waveData };
      if (studio.fn2d) {
        try {
          studio.fn2d(ctx, c2dCanvas.width, c2dCanvas.height, studio.time, studio.audio, state, liveParams, studio.triggers);
        } catch (err) {
          studio.compileError = `Runtime 2D error: ${err.message}`;
          setStatus(false, studio.compileError);
        }
      } else {
        sandbox2d.draw(ctx, {
          w: c2dCanvas.width, h: c2dCanvas.height, t: studio.time, audio: studio.audio,
          state, params: liveParams, triggers: studio.triggers,
        });
      }
    }
  }

  studio.fpsFrames++;
  if (now - studio.fpsTick >= 500) {
    const fps = Math.round((studio.fpsFrames * 1000) / (now - studio.fpsTick));
    fpsBadge.textContent = `${fps} fps`;
    studio.fpsFrames = 0;
    studio.fpsTick = now;
  }
  requestAnimationFrame(frame);
}

// Boot Studio
initWebGL();
loadCartridge(structuredClone(STARTERS[0]), true);
requestAnimationFrame(frame);
