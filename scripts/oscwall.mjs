#!/usr/bin/env node
/**
 * `npm run oscwall` — OSC `/chromaglass/wall/{blow,drop,press}` land through
 * the display's wall-to-plate mapping, while the old plate-point addresses
 * keep landing on the raw plate (PLAN 8-draw-a-3).
 *
 * TouchOSC and other OSC pads show the wall, not the whole plate: the wall
 * shows the middle of a plate half again as wide as its long side (1/1.5),
 * turned with the dish. Sending a pad's (u, v) to `/chromaglass/drop` put
 * the top edge of a 16:9 wall at plate y = 1.0, off the wall, so only the
 * middle landed under the finger. `/chromaglass/wall/blow`, `/wall/drop` and
 * `/wall/press` carry `wall: true`, which `useRemote.ts` passes through
 * `wallPoint` (`src/lib/pointerPlate.ts`'s `pointerOnPlate`).
 *
 * Drives the real `server/remote-server.js` with a Pro licence, a spec-written
 * OSC 1.0 UDP encoder (independent of `server/osc.js`), and the real
 * `parseRemoteGesture` and `pointerOnPlate` from `src/`. No GPU required.
 */

import { spawn } from 'node:child_process';
import { createSocket } from 'node:dgram';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';
import { signLicenseKey } from '../server/license-key.js';
import { NTP_UNIX_OFFSET_S, oscToMessage, parseOscInMap } from '../server/osc.js';
import { pointerOnPlate } from '../src/lib/pointerPlate.ts';
import { parseRemoteGesture } from '../src/lib/remoteProtocol.ts';
import { port } from './ports.mjs';

const root = process.env.INIT_CWD ?? process.cwd();
const PORT = port(5347, 'OSCWALL_PORT');

const checks = [];
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const near = (a, b, tol = 1e-4) => typeof a === 'number' && Math.abs(a - b) <= tol;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const fmtPt = (p) => `(${p.x.toFixed(4)}, ${p.y.toFixed(4)})`;

// ── Independent OSC 1.0 encoder (matches rig.mjs, not server/osc.js) ──
const pad4 = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const oscString = (s) => pad4(Buffer.concat([Buffer.from(s, 'utf8'), Buffer.alloc(1)]));
function osc(address, ...args) {
  let tags = ',';
  const parts = [];
  for (const a of args) {
    if (a === true) tags += 'T';
    else if (a === false) tags += 'F';
    else if (typeof a === 'string') { tags += 's'; parts.push(oscString(a)); }
    else { tags += 'f'; const b = Buffer.alloc(4); b.writeFloatBE(a); parts.push(b); }
  }
  return Buffer.concat([oscString(address), oscString(tags), ...parts]);
}
function bundleAt(unixMs, ...messages) {
  const tag = Buffer.alloc(8);
  const secs = Math.floor(unixMs / 1000) + NTP_UNIX_OFFSET_S;
  const frac = Math.round(((unixMs % 1000) / 1000) * 2 ** 32) >>> 0;
  tag.writeUInt32BE(secs >>> 0, 0);
  tag.writeUInt32BE(frac, 4);
  const head = Buffer.concat([oscString('#bundle'), tag]);
  return Buffer.concat([head, ...messages.flatMap((m) => { const n = Buffer.alloc(4); n.writeInt32BE(m.length); return [n, m]; })]);
}

// ── Wall mapping: mirrors src/engine/pointer.ts wallPoint + src/app/useRemote.ts onWall ──
const WALL_W = 1920, WALL_H = 1080, GRID = 192, TURN = 1.0;
const wallToPlate = (u, v, layer = 0, turned = true, reach = false) => {
  const p = pointerOnPlate(u * WALL_W, (1 - v) * WALL_H, WALL_W, WALL_H, layer, turned ? TURN : 0,
    0.5, 0.5, 1, 0, { zoom: 1, dx: 0, dy: 0 }, GRID, reach);
  return { x: p.x / GRID, y: p.y / GRID };
};
const wallToPlateUnturned = (u, v, layer = 0, reach = false) => {
  const p = pointerOnPlate(u * WALL_W, (1 - v) * WALL_H, WALL_W, WALL_H, layer, 0,
    0.5, 0.5, 1, 0, { zoom: 1, dx: 0, dy: 0 }, GRID, reach);
  return { x: p.x / GRID, y: p.y / GRID };
};
const applyOnWall = (g, mapFn = wallToPlate) => {
  const vec = g.type === 'blow' ? 'lean' : 'stroke';
  const reach = g.type === 'drop';
  if (g.wall !== true) return { x: g.x, y: g.y, dx: g.dx, dy: g.dy };
  const p = mapFn(g.x, g.y, g.layer, true, reach);
  if (g.dx === undefined || g.dy === undefined) return { x: p.x, y: p.y, dx: g.dx, dy: g.dy };
  if (vec === 'lean') {
    const r = mapFn(g.x + 0.01, g.y, g.layer, true, false);
    const a = Math.atan2(r.y - p.y, r.x - p.x);
    return { x: p.x, y: p.y, dx: g.dx * Math.cos(a) - g.dy * Math.sin(a), dy: g.dx * Math.sin(a) + g.dy * Math.cos(a) };
  }
  const q = mapFn(g.x - g.dx, g.y - g.dy, g.layer, true, false);
  return { x: p.x, y: p.y, dx: p.x - q.x, dy: p.y - q.y };
};

// Verify the display handler still passes `g.wall` into `onWall(...)` for all three OSC hands.
const useRemoteSrc = readFileSync(join(root, 'src/app/useRemote.ts'), 'utf8');
const caseBody = (label) => {
  // lastIndexOf skips the inner pad-hold switch's `case 'press':` above it, and
  // matching the case-indent break skips the early `!g` guard inside the block.
  const at = useRemoteSrc.lastIndexOf(`case '${label}':`);
  const end = at < 0 ? -1 : useRemoteSrc.indexOf('\n          break;', at);
  return at < 0 || end < 0 ? '' : useRemoteSrc.slice(at, end);
};
check('useRemote.ts routes blow, drop and press through onWall(g.wall, ...)',
  ['blow', 'drop', 'press'].every((k) => caseBody(k).includes('onWall(g.wall,')));

// Verify direct parse/map helpers keep the old addresses plate-space and mark /wall/* as wall: true.
{
  const inMap = parseOscInMap('/1/xy1:/chromaglass/wall/drop,/bad/range:/chromaglass/wall/drop:0:1,/bad/target:/chromaglass/wall/tilt');
  const wallMsg = oscToMessage({ address: '/chromaglass/wall/drop', args: [0.6875, 0.5833, 0.8] });
  const plateMsg = oscToMessage({ address: '/chromaglass/drop', args: [0.6875, 0.5833, 0.8] });
  check('oscToMessage marks /chromaglass/wall/drop with wall: true and leaves /chromaglass/drop unmarked',
    wallMsg?.wall === true && plateMsg?.wall === undefined && !('wall' in (plateMsg ?? {})),
    `wall=${String(wallMsg?.wall)}, plate=${String(plateMsg?.wall)}`);
  check('parseOscInMap accepts /chromaglass/wall/drop without a range and rejects ranged or unknown wall targets',
    inMap.has('/1/xy1') && !inMap.has('/bad/range') && !inMap.has('/bad/target'),
    `kept: ${[...inMap.keys()].join(', ') || 'none'}`);
}

// ── Pick a free UDP port for OSC in ──────────────────────────────────
const freeUdpPort = async () => {
  const s = createSocket('udp4');
  await new Promise((r) => s.bind(0, '127.0.0.1', r));
  const p = s.address().port;
  await new Promise((r) => s.close(r));
  return p;
};
const OSC_PORT = await freeUdpPort();

const udp = createSocket('udp4');
await new Promise((r) => udp.bind(0, '127.0.0.1', r));
const sendUdp = (buf) => new Promise((r) => udp.send(buf, OSC_PORT, '127.0.0.1', () => r()));

// ── Spawn the real show server as a Pro buyer runs it ────────────────
const temp = mkdtempSync(join(tmpdir(), 'cg-oscwall-'));
const distDir = join(temp, 'dist');
mkdirSync(distDir);
writeFileSync(join(distDir, 'index.html'), '<!doctype html><title>oscwall</title>');
const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
const proKey = await signLicenseKey({ tier: 'pro', email: 'oscwall@example.com', id: 'lic-oscwall-check' }, await crypto.subtle.exportKey('jwk', pair.privateKey));

const server = spawn(process.execPath, [join(root, 'server/remote-server.js')], {
  env: {
    ...process.env,
    PORT: String(PORT),
    REMOTE_DIST: distDir,
    SHOW_KEY_FILE: join(temp, 'show-key'),
    CHROMAGLASS_LICENSE_FILE: join(temp, 'license.json'),
    CHROMAGLASS_LICENSE_KEY: proKey,
    LICENSE_PUBLIC_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)),
    CHROMAGLASS_BONJOUR: '0',
    OSC_PORT: String(OSC_PORT),
    OSC_BIND: '127.0.0.1',
    OSC_IN: '/1/xy1:/chromaglass/wall/drop,/1/xy2:/chromaglass/wall/blow,/1/xy3:/chromaglass/wall/press,/bad/range:/chromaglass/wall/drop:0:1,/bad/target:/chromaglass/wall/tilt',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const serverLog = [];
server.stdout.on('data', (d) => serverLog.push(String(d)));
server.stderr.on('data', (d) => serverLog.push(String(d)));

let display = null;
const finish = (code) => {
  try { display?.close(); } catch { /* closed */ }
  try { server.kill('SIGTERM'); } catch { /* gone */ }
  try { udp.close(); } catch { /* closed */ }
  rmSync(temp, { recursive: true, force: true });
  process.exit(code);
};

try {
  const origin = `http://127.0.0.1:${PORT}`;
  let info = null;
  for (let end = Date.now() + 15_000; Date.now() < end && !info;) {
    try { const r = await fetch(`${origin}/remote-info.json`); if (r.ok) info = await r.json(); } catch { /* wait */ }
    if (!info) await sleep(100);
  }
  if (!info?.displayKey) throw new Error(`show server did not answer: ${serverLog.join('').slice(0, 400)}`);

  const inbox = [];
  display = new WebSocket(`ws://127.0.0.1:${PORT}/remote-ws`);
  await new Promise((res, rej) => { display.once('open', res); display.once('error', rej); });
  display.on('message', (raw) => {
    try { inbox.push({ ...JSON.parse(String(raw)), _rx: performance.now() }); } catch { /* ignore */ }
  });
  display.send(JSON.stringify({ type: 'hello', role: 'display', key: info.displayKey }));
  await sleep(200);

  let marks = 0;
  async function heard(packet) {
    inbox.length = 0;
    const mark = `oscwallMark${++marks}`;
    await sendUdp(packet);
    await sendUdp(osc(`/chromaglass/setting/${mark}`, 1));
    for (let end = Date.now() + 2000; Date.now() < end;) {
      const at = inbox.findIndex((m) => m.type === 'patch' && m.settings && mark in m.settings);
      if (at >= 0) return inbox.slice(0, at);
      await sleep(10);
    }
    return null;
  }

  const U = 0.6875, V = 0.5833;
  const expectDrop = wallToPlate(U, V, 0, true, true);
  const expectPress = wallToPlate(U, V, 0, true, false);
  const expectBlow = wallToPlate(U, V, 0, true, false);
  const expectTopDrop = wallToPlate(0.5, 1.0, 0, true, true);
  const rawPt = { x: U, y: V };

  // Check /chromaglass/wall/drop lands on the turned wall-mapped plate point.
  {
    const got = await heard(osc('/chromaglass/wall/drop', U, V, 0.8));
    const g = got?.length === 1 ? parseRemoteGesture(got[0]) : null;
    const landed = g ? applyOnWall(g) : null;
    const offWall = landed ? dist(landed, expectDrop) : Infinity;
    const offRaw = dist(rawPt, expectDrop);
    check('/chromaglass/wall/drop lands at the turned wall-mapped plate point',
      g?.type === 'drop' && g.wall === true && near(g.amount, 0.8) && offWall <= 1e-4 && offRaw > 0.1,
      landed ? `landed ${fmtPt(landed)}, expected ${fmtPt(expectDrop)}, err ${offWall.toFixed(5)}; raw ${fmtPt(rawPt)} would miss by ${offRaw.toFixed(4)}` : `got ${JSON.stringify(got)}`);
  }

  // Check the top edge of a 16:9 wall stays on the dish (not plate y = 1.0).
  {
    const got = await heard(osc('/chromaglass/wall/drop', 0.5, 1.0));
    const g = got?.length === 1 ? parseRemoteGesture(got[0]) : null;
    const landed = g ? applyOnWall(g) : null;
    const offWall = landed ? dist(landed, expectTopDrop) : Infinity;
    check('/chromaglass/wall/drop at the wall top edge (0.5, 1.0) defaults amount to 0.5 and stays on the wall',
      g?.type === 'drop' && g.wall === true && near(g.amount, 0.5) && offWall <= 1e-4 && landed.y < 0.8,
      landed ? `landed ${fmtPt(landed)}, expected ${fmtPt(expectTopDrop)} (raw y=1.0000 misses by ${(1 - expectTopDrop.y).toFixed(4)})` : `got ${JSON.stringify(got)}`);
  }

  // Check /chromaglass/wall/press lands on the turned wall-mapped plate point (no reach).
  {
    const got = await heard(osc('/chromaglass/wall/press', U, V, 0.7));
    const g = got?.length === 1 ? parseRemoteGesture(got[0]) : null;
    const landed = g ? applyOnWall(g) : null;
    const offWall = landed ? dist(landed, expectPress) : Infinity;
    const offRaw = dist(rawPt, expectPress);
    check('/chromaglass/wall/press lands at the turned wall-mapped plate point',
      g?.type === 'press' && g.wall === true && near(g.amount, 0.7) && offWall <= 1e-4 && offRaw > 0.1,
      landed ? `landed ${fmtPt(landed)}, expected ${fmtPt(expectPress)}, err ${offWall.toFixed(5)}; raw misses by ${offRaw.toFixed(4)}` : `got ${JSON.stringify(got)}`);
  }

  // Check /chromaglass/wall/blow maps position and rotates lean direction while preserving length.
  {
    const got = await heard(osc('/chromaglass/wall/blow', U, V, 0.6, 1, 0));
    const g = got?.length === 1 ? parseRemoteGesture(got[0]) : null;
    const landed = g ? applyOnWall(g) : null;
    const offWall = landed ? dist(landed, expectBlow) : Infinity;
    const wantDx = Math.cos(-TURN), wantDy = Math.sin(-TURN);
    const len = landed ? Math.hypot(landed.dx, landed.dy) : NaN;
    check('/chromaglass/wall/blow maps the point and turns the lean direction',
      g?.type === 'blow' && g.wall === true && near(g.amount, 0.6) && offWall <= 1e-4
      && near(landed?.dx, wantDx, 1e-3) && near(landed?.dy, wantDy, 1e-3) && near(len, 1, 1e-3),
      landed ? `landed ${fmtPt(landed)}, dir (${landed.dx?.toFixed(3)}, ${landed.dy?.toFixed(3)}) vs (${wantDx.toFixed(3)}, ${wantDy.toFixed(3)}), len ${len.toFixed(3)}` : `got ${JSON.stringify(got)}`);
  }

  // Check /chromaglass/wall/blow without optional amount/direction defaults cleanly.
  {
    const got = await heard(osc('/chromaglass/wall/blow', U, V));
    const g = got?.length === 1 ? parseRemoteGesture(got[0]) : null;
    check('/chromaglass/wall/blow with x y only defaults amount to 0.5 and omits dx/dy',
      g?.type === 'blow' && g.wall === true && near(g.amount, 0.5) && g.dx === undefined && g.dy === undefined,
      `got ${JSON.stringify(got)}`);
  }

  // Check that only the middle agrees without wall mapping (unturned wall).
  {
    const gotWall = await heard(osc('/chromaglass/wall/drop', 0.5, 0.5, 0.5));
    const gotOld = await heard(osc('/chromaglass/drop', 0.5, 0.5, 0.5));
    const lw = gotWall?.length === 1 ? applyOnWall(parseRemoteGesture(gotWall[0]), wallToPlateUnturned) : null;
    const lo = gotOld?.length === 1 ? applyOnWall(parseRemoteGesture(gotOld[0]), wallToPlateUnturned) : null;
    const d = lw && lo ? dist(lw, lo) : Infinity;
    check('at the middle (0.5, 0.5) of an unturned wall both forms meet at (0.5, 0.5)',
      d <= 1e-6 && lw && near(lw.x, 0.5) && near(lw.y, 0.5),
      lw && lo ? `wall ${fmtPt(lw)}, plain ${fmtPt(lo)}, diff ${d.toFixed(6)}` : `wall=${JSON.stringify(gotWall)} plain=${JSON.stringify(gotOld)}`);
  }

  // Check old plate-point addresses keep working with no `wall` flag.
  for (const [label, addr, args, type] of [
    ['drop', '/chromaglass/drop', [U, V, 0.9], 'drop'],
    ['press', '/chromaglass/press', [U, V, 0.4], 'press'],
    ['blow', '/chromaglass/blow', [U, V, 0.5, -1, 0.25], 'blow'],
  ]) {
    const got = await heard(osc(addr, ...args));
    const raw = got?.length === 1 ? got[0] : null;
    const g = raw ? parseRemoteGesture(raw) : null;
    const landed = g ? applyOnWall(g) : null;
    const offRaw = landed ? dist(landed, rawPt) : Infinity;
    const dirOk = type !== 'blow' || (near(landed?.dx, -1) && near(landed?.dy, 0.25));
    check(`old ${addr} still takes the raw plate point without wall`,
      g?.type === type && g.wall === undefined && !('wall' in (raw ?? {})) && offRaw <= 1e-4 && dirOk,
      landed ? `landed ${fmtPt(landed)}, wall=${String(raw?.wall)}, err vs raw ${offRaw.toFixed(5)}` : `got ${JSON.stringify(got)}`);
  }

  // Check invalid /wall/... sub-addresses are ignored.
  for (const [addr, args] of [
    ['/chromaglass/wall/tilt', [0.2, 0.3]],
    ['/chromaglass/wall/dye', ['#ff0000']],
    ['/chromaglass/wall/drop/extra', [0.5, 0.5]],
  ]) {
    const got = await heard(osc(addr, ...args));
    check(`unknown wall address ${addr} fires nothing`, got && got.length === 0, JSON.stringify(got));
  }

  // Check OSC_IN maps external addresses onto /chromaglass/wall/{drop,blow,press}.
  for (const [addr, args, type, expectPt] of [
    ['/1/xy1', [U, V, 0.75], 'drop', expectDrop],
    ['/1/xy2', [U, V, 0.6, 0, 1], 'blow', expectBlow],
    ['/1/xy3', [U, V, 0.8], 'press', expectPress],
  ]) {
    const got = await heard(osc(addr, ...args));
    const g = got?.length === 1 ? parseRemoteGesture(got[0]) : null;
    const landed = g ? applyOnWall(g) : null;
    const offWall = landed ? dist(landed, expectPt) : Infinity;
    const dirOk = type !== 'blow' || (near(landed?.dx, -Math.sin(-TURN), 1e-3) && near(landed?.dy, Math.cos(-TURN), 1e-3));
    check(`OSC_IN ${addr} maps to wall ${type} through the wall mapping`,
      g?.type === type && g.wall === true && offWall <= 1e-4 && dirOk,
      landed ? `landed ${fmtPt(landed)}, expected ${fmtPt(expectPt)}, err ${offWall.toFixed(5)}` : `got ${JSON.stringify(got)}`);
  }
  for (const bad of ['/bad/range', '/bad/target']) {
    const got = await heard(osc(bad, 0.5, 0.5));
    check(`OSC_IN drops invalid wall map entry ${bad}`, got && got.length === 0, JSON.stringify(got));
  }

  // Check bundle timestamping and lead holding apply to /chromaglass/wall/... hands too.
  {
    // Compare against a loose message sent straight after on the same server
    // clock, so process startup offset between client and server cancels out.
    inbox.length = 0;
    await sendUdp(bundleAt(Date.now() - 30, osc('/chromaglass/wall/drop', U, V, 0.5)));
    await sendUdp(osc('/chromaglass/wall/drop', U, V, 0.6));
    let drops = [];
    for (let end = Date.now() + 2000; Date.now() < end && drops.length < 2;) {
      drops = inbox.filter((m) => m.type === 'drop');
      if (drops.length < 2) await sleep(10);
    }
    const [tagged, loose] = drops;
    const back = tagged && loose ? loose.at - tagged.at : NaN;
    check('a past-tagged bundle with /chromaglass/wall/drop keeps wall: true and stamps at back',
      tagged?.wall === true && loose?.wall === true && Number.isFinite(back) && back >= 20 && back <= 120,
      tagged && loose ? `wall=${String(tagged.wall)}, loose.at-tagged.at=${back.toFixed(1)} ms` : `got ${drops.length} drops`);
  }
  {
    inbox.length = 0;
    const sent = performance.now();
    await sendUdp(bundleAt(Date.now() + 150, osc('/chromaglass/wall/press', U, V, 0.5)));
    let pressMsg = null;
    for (let end = Date.now() + 2000; Date.now() < end && !pressMsg;) {
      pressMsg = inbox.find((m) => m.type === 'press');
      if (!pressMsg) await sleep(10);
    }
    const held = pressMsg ? pressMsg._rx - sent : NaN;
    check('a future-tagged bundle with /chromaglass/wall/press keeps wall: true and waits for its time',
      pressMsg?.wall === true && Number.isFinite(pressMsg?.at) && held >= 135 && held <= 350,
      pressMsg ? `wall=${String(pressMsg.wall)}, held ${held.toFixed(1)} ms` : 'nothing arrived');
  }
} catch (e) {
  check('ran to the end', false, String(e?.stack ?? e).slice(0, 400));
}

const passed = checks.filter((c) => c.ok).length;
console.log(`\n${passed}/${checks.length} checks passed`);
finish(passed === checks.length ? 0 : 1);
