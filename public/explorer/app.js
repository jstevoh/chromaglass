/**
 * Interactive UI controller for the ChromaGlass Phase-Diagram Explorer
 * (public/explorer.html, PLAN 34a-19).
 */

import {
  SWEEPS,
  sweepById,
  clamp,
  lerp,
  round,
  buildChromaGlassUrl,
  buildSiExport,
  buildLookExport,
} from './sweeps.js';
import { renderPhaseField } from './render.js';

const $ = (sel) => document.querySelector(sel);

const state = {
  sweepId: SWEEPS[0].id,
  gridN: 6,
  seed: 42,
  u: SWEEPS[0].defaultPoint.u,
  v: SWEEPS[0].defaultPoint.v,
  playing: true,
  time: 0,
  rafId: 0,
  lastTs: 0,
};

const els = {
  tabs: $('#sweep-tabs'),
  sweepDesc: $('#sweep-desc'),
  gridWrap: $('#phase-grid'),
  gridNSelect: $('#grid-size'),
  seedInput: $('#seed-input'),
  seedRand: $('#seed-rand'),
  xLabel: $('#axis-x-label'),
  yLabel: $('#axis-y-label'),
  xTicks: $('#axis-x-ticks'),
  yTicks: $('#axis-y-ticks'),
  previewCanvas: $('#preview-canvas'),
  playBtn: $('#toggle-play'),
  regimeBadge: $('#regime-badge'),
  regimeTitle: $('#regime-title'),
  coordReadout: $('#coord-readout'),
  sliderU: $('#slider-u'),
  sliderV: $('#slider-v'),
  sliderULabel: $('#slider-u-label'),
  sliderVLabel: $('#slider-v-label'),
  dimTable: $('#dim-table'),
  siTable: $('#si-table'),
  settingsCode: $('#settings-code'),
  openBtn: $('#btn-open-cg'),
  copyUrlBtn: $('#btn-copy-url'),
  exportSiBtn: $('#btn-export-si'),
  exportLookBtn: $('#btn-export-look'),
  toast: $('#status-toast'),
};

let toastTimer = 0;
function showToast(msg) {
  if (!els.toast) return;
  els.toast.textContent = msg;
  els.toast.dataset.visible = 'true';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.dataset.visible = 'false';
  }, 2400);
}

function downloadJson(filename, obj) {
  const blob = new Blob([`${JSON.stringify(obj, null, 2)}\n`], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function renderTabs() {
  els.tabs.innerHTML = '';
  for (const s of SWEEPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sweep-tab';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', String(s.id === state.sweepId));
    btn.dataset.sweep = s.id;
    btn.innerHTML = `<span class="tab-sym">${s.shortLabel}</span><span class="tab-name">${s.name}</span>`;
    btn.addEventListener('click', () => selectSweep(s.id));
    els.tabs.appendChild(btn);
  }
}

function selectSweep(id) {
  const s = sweepById(id);
  state.sweepId = s.id;
  state.u = s.defaultPoint.u;
  state.v = s.defaultPoint.v;
  renderTabs();
  renderGrid();
  updateInspector();
}

function renderGrid() {
  const sweep = sweepById(state.sweepId);
  const n = state.gridN;
  els.sweepDesc.textContent = sweep.description;
  els.xLabel.textContent = `${sweep.xAxis.label} →`;
  els.yLabel.textContent = `↑ ${sweep.yAxis.label}`;
  els.xTicks.innerHTML = `<span>${sweep.xAxis.min}</span><span>${round((sweep.xAxis.min + sweep.xAxis.max) / 2, 2)}</span><span>${sweep.xAxis.max}</span>`;
  els.yTicks.innerHTML = `<span>${sweep.yAxis.max}</span><span>${round((sweep.yAxis.min + sweep.yAxis.max) / 2, 2)}</span><span>${sweep.yAxis.min}</span>`;

  els.gridWrap.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
  els.gridWrap.innerHTML = '';

  for (let row = 0; row < n; row++) {
    // Top row is highest v (1.0), bottom row is lowest v (0.0)
    const v = n === 1 ? 0.5 : 1 - row / (n - 1);
    for (let col = 0; col < n; col++) {
      const u = n === 1 ? 0.5 : col / (n - 1);
      const ev = sweep.evaluate(u, v);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'phase-cell';
      cell.dataset.row = String(row);
      cell.dataset.col = String(col);
      cell.dataset.u = String(round(u, 4));
      cell.dataset.v = String(round(v, 4));
      cell.dataset.badge = ev.badge;
      const xVal = round(lerp(sweep.xAxis.min, sweep.xAxis.max, u), 2);
      const yVal = round(lerp(sweep.yAxis.min, sweep.yAxis.max, v), 2);
      cell.setAttribute('aria-label', `${ev.regime} at ${sweep.xAxis.symbol}=${xVal}, ${sweep.yAxis.symbol}=${yVal}`);
      cell.title = `${ev.regime} · ${sweep.xAxis.symbol}=${xVal}, ${sweep.yAxis.symbol}=${yVal}`;

      const cv = document.createElement('canvas');
      cv.width = 68;
      cv.height = 52;
      renderPhaseField(cv, sweep.id, u, v, state.seed, 0.8);

      const tag = document.createElement('span');
      tag.className = 'cell-tag';
      tag.textContent = ev.look;

      cell.appendChild(cv);
      cell.appendChild(tag);
      cell.addEventListener('click', () => {
        state.u = u;
        state.v = v;
        updateInspector();
      });
      cell.addEventListener('keydown', (e) => {
        let nr = row;
        let nc = col;
        if (e.key === 'ArrowRight') nc = Math.min(n - 1, col + 1);
        else if (e.key === 'ArrowLeft') nc = Math.max(0, col - 1);
        else if (e.key === 'ArrowUp') nr = Math.max(0, row - 1);
        else if (e.key === 'ArrowDown') nr = Math.min(n - 1, row + 1);
        else return;
        e.preventDefault();
        const target = els.gridWrap.querySelector(`[data-row="${nr}"][data-col="${nc}"]`);
        if (target) {
          target.focus();
          target.click();
        }
      });
      els.gridWrap.appendChild(cell);
    }
  }
  highlightNearestCell();
}

function highlightNearestCell() {
  let best = null;
  let bestD = Infinity;
  for (const el of els.gridWrap.querySelectorAll('.phase-cell')) {
    const du = Number(el.dataset.u) - state.u;
    const dv = Number(el.dataset.v) - state.v;
    const d = du * du + dv * dv;
    el.setAttribute('aria-pressed', 'false');
    if (d < bestD) {
      bestD = d;
      best = el;
    }
  }
  if (best) best.setAttribute('aria-pressed', 'true');
}

function renderKVTable(tbody, obj) {
  tbody.innerHTML = '';
  for (const [k, val] of Object.entries(obj)) {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = k;
    const td = document.createElement('td');
    td.textContent = String(val);
    tr.append(th, td);
    tbody.appendChild(tr);
  }
}

function updateInspector() {
  const sweep = sweepById(state.sweepId);
  const ev = sweep.evaluate(state.u, state.v);
  const xVal = round(lerp(sweep.xAxis.min, sweep.xAxis.max, state.u), 3);
  const yVal = round(lerp(sweep.yAxis.min, sweep.yAxis.max, state.v), 3);

  els.regimeBadge.textContent = ev.look;
  els.regimeBadge.dataset.badge = ev.badge;
  els.regimeTitle.textContent = ev.regime;
  els.coordReadout.textContent = `${sweep.xAxis.symbol} = ${xVal}   ·   ${sweep.yAxis.symbol} = ${yVal}   ·   seed ${state.seed}`;

  els.sliderU.value = String(round(state.u, 3));
  els.sliderV.value = String(round(state.v, 3));
  els.sliderULabel.textContent = `${sweep.xAxis.symbol}: ${xVal}`;
  els.sliderVLabel.textContent = `${sweep.yAxis.symbol}: ${yVal}`;

  renderKVTable(els.dimTable, ev.dimensionless);
  renderKVTable(els.siTable, ev.si);

  const launchUrl = buildChromaGlassUrl(ev);
  els.openBtn.href = launchUrl;
  els.settingsCode.textContent = JSON.stringify({ look: ev.look, settings: ev.settings }, null, 2);

  highlightNearestCell();
  renderPhaseField(els.previewCanvas, sweep.id, state.u, state.v, state.seed, state.time);
}

function tick(ts) {
  if (!state.lastTs) state.lastTs = ts;
  const dt = Math.min(0.08, (ts - state.lastTs) / 1000);
  state.lastTs = ts;
  if (state.playing) {
    state.time += dt;
    renderPhaseField(els.previewCanvas, state.sweepId, state.u, state.v, state.seed, state.time);
  }
  state.rafId = requestAnimationFrame(tick);
}

function init() {
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReduced) state.playing = false;

  // Read optional URL hash/query (?sweep=...&seed=...)
  const params = new URLSearchParams(location.search);
  const reqSweep = params.get('sweep');
  if (reqSweep && SWEEPS.some((s) => s.id === reqSweep)) {
    state.sweepId = reqSweep;
    const s = sweepById(reqSweep);
    state.u = s.defaultPoint.u;
    state.v = s.defaultPoint.v;
  }
  const reqSeed = Number(params.get('seed'));
  if (Number.isFinite(reqSeed) && reqSeed >= 1 && reqSeed <= 9999) {
    state.seed = Math.floor(reqSeed);
  }

  els.seedInput.value = String(state.seed);
  els.gridNSelect.value = String(state.gridN);
  els.playBtn.setAttribute('aria-pressed', String(state.playing));
  els.playBtn.textContent = state.playing ? 'Pause' : 'Animate';

  els.gridNSelect.addEventListener('change', () => {
    state.gridN = clamp(Number(els.gridNSelect.value) || 6, 4, 8);
    renderGrid();
  });

  els.seedInput.addEventListener('change', () => {
    state.seed = clamp(Math.floor(Number(els.seedInput.value) || 1), 1, 9999);
    els.seedInput.value = String(state.seed);
    renderGrid();
    updateInspector();
  });

  els.seedRand.addEventListener('click', () => {
    state.seed = ((state.seed * 48271 + 17) % 997) + 1;
    els.seedInput.value = String(state.seed);
    renderGrid();
    updateInspector();
    showToast(`Seed updated to ${state.seed}`);
  });

  els.sliderU.addEventListener('input', () => {
    state.u = clamp(Number(els.sliderU.value), 0, 1);
    updateInspector();
  });

  els.sliderV.addEventListener('input', () => {
    state.v = clamp(Number(els.sliderV.value), 0, 1);
    updateInspector();
  });

  els.playBtn.addEventListener('click', () => {
    state.playing = !state.playing;
    els.playBtn.setAttribute('aria-pressed', String(state.playing));
    els.playBtn.textContent = state.playing ? 'Pause' : 'Animate';
  });

  els.copyUrlBtn.addEventListener('click', async () => {
    const sweep = sweepById(state.sweepId);
    const ev = sweep.evaluate(state.u, state.v);
    const full = new URL(buildChromaGlassUrl(ev), location.href).href;
    try {
      await navigator.clipboard.writeText(full);
      showToast('Copied ChromaGlass launch URL');
    } catch {
      showToast(full);
    }
  });

  els.exportSiBtn.addEventListener('click', () => {
    const sweep = sweepById(state.sweepId);
    const ev = sweep.evaluate(state.u, state.v);
    const payload = buildSiExport(sweep, state.u, state.v, state.seed, ev);
    downloadJson(`chromaglass-si-${sweep.id}-s${state.seed}.json`, payload);
    showToast('Exported SI & dimensionless JSON');
  });

  els.exportLookBtn.addEventListener('click', () => {
    const sweep = sweepById(state.sweepId);
    const ev = sweep.evaluate(state.u, state.v);
    const payload = buildLookExport(sweep, state.u, state.v, state.seed, ev);
    downloadJson(`chromaglass-look-${ev.look}-s${state.seed}.json`, payload);
    showToast('Exported ChromaGlass Look JSON');
  });

  // Expose read-only test handle for automated headless verification
  window.__explorerState = () => {
    const sweep = sweepById(state.sweepId);
    const ev = sweep.evaluate(state.u, state.v);
    return {
      sweepId: state.sweepId,
      gridN: state.gridN,
      seed: state.seed,
      u: state.u,
      v: state.v,
      evaluation: ev,
      launchUrl: buildChromaGlassUrl(ev),
      siExport: buildSiExport(sweep, state.u, state.v, state.seed, ev),
      lookExport: buildLookExport(sweep, state.u, state.v, state.seed, ev),
    };
  };

  renderTabs();
  renderGrid();
  updateInspector();
  state.rafId = requestAnimationFrame(tick);
}

init();
