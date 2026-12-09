#!/usr/bin/env node
// results-sim256.json + results-sim512.json -> a markdown table on stdout (PLAN 13-native-speed).
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = process.env.OUT_DIR || dirname(fileURLToPath(import.meta.url));
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '–');
const cpuOf = (r, kinds) => kinds.reduce((s, k) => s + ((r.cpu && r.cpu[k]) || 0), 0);

// Per run: the metric, and whether higher is better (for "native slower by more than a tenth").
const METRICS = [
  ['frames/s', (r) => r.fps, true],
  ['frame interval p50 (ms)', (r) => r.frameMs.p50, false],
  ['frame interval p95 (ms)', (r) => r.frameMs.p95, false],
  ['GPU ms per step (webgpu.solver "solver step")', (r) => r.gpuStepMs.mean, false],
  ['steps/s', (r) => r.stepsPerSec, true],
  ['late step frames (per 60 s)', (r) => r.steps.late, false],
  ['CPU % page process (WebContent / renderer)', (r) => cpuOf(r, ['WebContent', 'renderer']), false],
  ['CPU % GPU process', (r) => cpuOf(r, ['GPU']), false],
];

const lines = [];
for (const sim of (process.env.SIMS || '256,512').split(',')) {
  const file = join(here, `results-sim${sim}.json`);
  if (!existsSync(file)) { lines.push(`sim=${sim}: no results file`); continue; }
  const rs = JSON.parse(readFileSync(file, 'utf8')).filter((r) => !r.error);
  const N = rs.filter((r) => r.engine === 'N'), C = rs.filter((r) => r.engine === 'C');
  lines.push(`### ?debug&look=classic&sim=${sim} (N ${N.length} runs, C ${C.length} runs; mean of reps, each rep in brackets)`, '');
  lines.push('| metric | native (WKWebView) | Chromium | native / Chromium | native worse by >10%? |', '|---|---|---|---|---|');
  for (const [name, get, higher] of METRICS) {
    const n = N.map(get), c = C.map(get);
    const mn = mean(n), mc = mean(c), ratio = mn / mc;
    const worse = higher ? ratio < 0.9 : ratio > 1.1;
    const both = mn === 0 && mc === 0;
    lines.push(`| ${name} | ${f(mn, 2)} [${n.map((x) => f(x, 2)).join(', ')}] | ${f(mc, 2)} [${c.map((x) => f(x, 2)).join(', ')}] | ${both ? '–' : f(ratio, 2)} | ${both ? 'no' : worse ? '**yes**' : 'no'} |`);
  }
  const any = rs[0];
  if (any) {
    lines.push('', `Grids: ${rs.map((r) => `${r.engine}${r.rep} ${JSON.stringify(r.status && r.status.grid)}`).join(', ')}. Windows: ${rs.map((r) => `${r.engine}${r.rep} ${r.window.join('x')} canvas ${r.canvas && r.canvas.join('x')}`).join(', ')}.`);
    lines.push(`Timestamps: ${rs.map((r) => `${r.engine}${r.rep} ${r.webgpu.timestamps}`).join(', ')}. Visibility/focus: ${rs.map((r) => `${r.engine}${r.rep} ${r.visibility}/${r.focus}`).join(', ')}.`);
    lines.push(`Full CPU split: ${rs.map((r) => `${r.engine}${r.rep} ${JSON.stringify(r.cpu)}`).join('; ')}.`, '');
  }
  const bad = JSON.parse(readFileSync(file, 'utf8')).filter((r) => r.error);
  if (bad.length) lines.push(`Failed runs: ${bad.map((r) => `${r.engine}${r.rep}: ${r.error}`).join('; ')}`, '');
}
console.log(lines.join('\n'));
