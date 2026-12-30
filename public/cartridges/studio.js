// ChromaGlass Cartridge Studio — zero-install browser sandbox for v2 Visual Cartridges.
// Pure ES module, zero build step, zero runtime dependencies.
import {
  validateCartridge,
  listControls,
  clampControlValue,
  defaultValueForControl,
  uniformNameFor,
  inferRenderer,
} from './schema.mjs';

import { STARTERS, BUILTIN_2D, VERT_SRC, AI_VIBE_PROMPT } from './starters.mjs';

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return [0.96, 0.62, 0.04];
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// DOM refs
const $ = (id) => document.getElementById(id);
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
const holdBtn = $('hold-btn');
const lampHostInput = $('lamp-host');
const pushLampBtn = $('push-lamp-btn');
const downloadBtn = $('download-btn');
const importInput = $('import-file');
const aiPromptPre = $('ai-prompt-text');
const hwPulseLabel = $('hw-pulse-label');
const hwDriftLabel = $('hw-drift-label');
const hwVisLabel = $('hw-vis-label');
const hwPulseKnob = $('hw-pulse-knob');
const hwDriftKnob = $('hw-drift-knob');

if (aiPromptPre) aiPromptPre.textContent = AI_VIBE_PROMPT;

// Studio State
const studio = {
  cartridge: null,
  rawCartridge: null,
  controls: [],
  values: {},
  triggers: {},
  activeLookIndex: 0,
  hold: false,
  time: 0,
  audioMode: 'groove', // 'groove' | 'mic'
  micStream: null,
  analyser: null,
  fftData: null,
  audio: { bass: 0, mid: 0, treble: 0, level: 0, hit: 0 },
  gl: null,
  program: null,
  vao: null,
  uniforms: new Map(),
  fn2d: null,
  compileError: '',
  pulseAngle: 0,
  driftAngle: 0,
  lastFrame: performance.now(),
  fpsFrames: 0,
  fpsTick: performance.now(),
};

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
  studio.gl = gl;
  studio.vao = vao;
  return gl;
}

function compileShader(code) {
  const gl = studio.gl || initWebGL();
  if (!gl) return { ok: false, error: 'WebGL2 unavailable in this browser context.' };
  const cleaned = String(code || '').replace(/^\s*\/\/\s*@shader\b[^\n]*\n?/, '');
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, VERT_SRC);
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, cleaned);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(fs) || 'Fragment shader compilation failed.';
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return { ok: false, error: log.trim() };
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
  return { ok: true, error: '' };
}

function getUniform(name) {
  if (!studio.gl || !studio.program) return null;
  if (!studio.uniforms.has(name)) {
    studio.uniforms.set(name, studio.gl.getUniformLocation(studio.program, name));
  }
  return studio.uniforms.get(name);
}

function compile2D(cart) {
  const starterMatch = STARTERS.find((s) => s.id === cart.id && s.code === cart.code);
  if (starterMatch && BUILTIN_2D[cart.id]) {
    studio.fn2d = BUILTIN_2D[cart.id];
    return { ok: true, error: '' };
  }
  try {
    // User-edited 2D Canvas script compiles locally in the sandbox
    studio.fn2d = new Function('ctx', 'w', 'h', 't', 'audio', 'state', 'params', 'triggers', cart.code);
    return { ok: true, error: '' };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

function setStatus(ok, message, warnings = []) {
  statusPill.textContent = ok ? 'Valid v2 · Live 60 fps' : 'Compile / Schema Error';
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
        row.append(top, input);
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
  studio.triggers = {};
  for (const c of studio.controls) {
    studio.values[c.key] = defaultValueForControl(c);
    if (c.type === 'button') studio.triggers[c.key] = 0;
  }
  studio.activeLookIndex = 0;
  if (syncEditors) {
    codeEditor.value = cart.code;
    const manifestOnly = { ...cart };
    delete manifestOnly.code;
    delete manifestOnly.presets;
    delete manifestOnly.updatedAt;
    delete manifestOnly.format;
    manifestEditor.value = JSON.stringify(manifestOnly, null, 2);
  }

  const renderer = inferRenderer(cart.code, cart.renderer);
  const isShader = renderer === 'shader';
  glCanvas.hidden = !isShader;
  c2dCanvas.hidden = isShader;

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

// Audio source toggle (Groove synthetic beat vs Live Mic)
audioModeBtn.addEventListener('click', async () => {
  if (studio.audioMode === 'mic') {
    studio.micStream?.getTracks().forEach((tr) => tr.stop());
    studio.micStream = null;
    studio.analyser = null;
    studio.audioMode = 'groove';
    audioModeBtn.textContent = 'Audio: Groove 118 BPM';
    audioModeBtn.setAttribute('aria-pressed', 'false');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const ac = new AudioContext();
    const src = ac.createMediaStreamSource(stream);
    const an = ac.createAnalyser();
    an.fftSize = 256;
    src.connect(an);
    studio.micStream = stream;
    studio.analyser = an;
    studio.fftData = new Uint8Array(an.frequencyBinCount);
    studio.audioMode = 'mic';
    audioModeBtn.textContent = 'Audio: Live Mic';
    audioModeBtn.setAttribute('aria-pressed', 'true');
  } catch {
    setStatus(true, '', ['Microphone permission declined — staying on 118 BPM synthetic groove.']);
  }
});

holdBtn.addEventListener('click', () => {
  studio.hold = !studio.hold;
  holdBtn.setAttribute('aria-pressed', String(studio.hold));
  holdBtn.textContent = studio.hold ? 'Paused (Hold)' : 'Hold';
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

// Download / Import .cgcart.json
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
    const json = JSON.parse(await file.text());
    loadCartridge(json, true);
  } catch (err) {
    setStatus(false, `Could not read cartridge file: ${err.message}`);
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

// 60 fps render loop
function sampleAudio(nowSec) {
  if (studio.audioMode === 'mic' && studio.analyser && studio.fftData) {
    studio.analyser.getByteFrequencyData(studio.fftData);
    const avg = (a, b) => {
      let s = 0;
      for (let i = a; i < b; i++) s += studio.fftData[i];
      return s / Math.max(1, (b - a) * 255);
    };
    const bass = avg(0, 10), mid = avg(10, 42), treble = avg(42, 110);
    studio.audio.hit = Math.max(0, Math.min(1, (bass - studio.audio.bass) * 4.5 + studio.audio.hit * 0.84));
    studio.audio.bass = studio.audio.bass * 0.7 + bass * 0.3;
    studio.audio.mid = studio.audio.mid * 0.75 + mid * 0.25;
    studio.audio.treble = studio.audio.treble * 0.75 + treble * 0.25;
    studio.audio.level = (studio.audio.bass * 0.45 + studio.audio.mid * 0.35 + studio.audio.treble * 0.2);
    return;
  }
  // Musical 118 BPM synthetic groove
  const beat = (nowSec * 118) / 60;
  const frac = beat - Math.floor(beat);
  const kick = Math.exp(-frac * 6.5);
  const snare = Math.exp(-(((beat + 0.5) % 1) * 8.0)) * (Math.floor(beat) % 2 === 1 ? 0.9 : 0.3);
  const hat = 0.25 + 0.35 * Math.pow(Math.sin(beat * Math.PI * 2) * 0.5 + 0.5, 2);
  studio.audio.bass = 0.18 + kick * 0.78;
  studio.audio.mid = 0.22 + snare * 0.6 + 0.14 * Math.sin(nowSec * 1.1);
  studio.audio.treble = hat;
  studio.audio.hit = kick;
  studio.audio.level = 0.25 + kick * 0.48 + snare * 0.22;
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
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - studio.lastFrame) / 1000));
  studio.lastFrame = now;
  if (!studio.hold) studio.time += dt;

  // Decay momentary triggers
  for (const k of Object.keys(studio.triggers)) {
    if (studio.triggers[k] > 0.001) studio.triggers[k] *= Math.pow(0.08, dt);
    else studio.triggers[k] = 0;
  }

  sampleAudio(now / 1000);
  resizeCanvases();

  const cart = studio.cartridge;
  if (cart && !studio.compileError) {
    const pal = cart.palette || ['#f59e0b', '#ec4899', '#38bdf8'];
    if (cart.renderer === 'shader' && studio.gl && studio.program) {
      const gl = studio.gl;
      gl.viewport(0, 0, glCanvas.width, glCanvas.height);
      gl.useProgram(studio.program);
      gl.bindVertexArray(studio.vao);

      gl.uniform2f(getUniform('uRes'), glCanvas.width, glCanvas.height);
      gl.uniform1f(getUniform('uTime'), studio.time);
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
        if (ctrl.type === 'knob' || ctrl.type === 'slider') gl.uniform1f(loc, Number(v) || 0);
        else if (ctrl.type === 'toggle') gl.uniform1f(loc, v ? 1.0 : 0.0);
        else if (ctrl.type === 'button') gl.uniform1f(loc, studio.triggers[ctrl.key] || 0);
        else if (ctrl.type === 'choice') gl.uniform1i(loc, Math.max(0, ctrl.options.indexOf(v)));
        else if (ctrl.type === 'color') gl.uniform3fv(loc, hexToRgb(v));
        else if (ctrl.type === 'tilt' || ctrl.type === 'xy') gl.uniform2f(loc, v?.x || 0, v?.y || 0);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else if (cart.renderer === '2d' && studio.fn2d) {
      const ctx = c2dCanvas.getContext('2d');
      try {
        studio.fn2d(
          ctx, c2dCanvas.width, c2dCanvas.height, studio.time, studio.audio,
          { gain: 1, speed: 1, lamp: 1, night: 0, hold: studio.hold, activePalette: pal },
          studio.values, studio.triggers,
        );
      } catch (err) {
        studio.compileError = `Runtime 2D error: ${err.message}`;
        setStatus(false, studio.compileError);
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
