// The native app's "workers" line held to known answers (PLAN 54n-13; scripts/macpack-workers.mjs).
//
//   npm run macworkers
//
// `macpack --check` runs the line only on a Mac, on an app it just packed, and only when the run
// was given the crash report's address, which is a repository secret. So the line could be wrong
// for weeks before any run reached it, and a line that is wrong in the passing direction is
// never noticed at all. This runs the same function here, on made sites, against the real
// Worker: server/report-worker.js's own `fetch`, behind a local HTTP server, so the origins it
// allows are the ones it ships with and not a copy of them. Five cases, each with the answer
// it must give:
//   - the address in a chunk under dist/assets, the real Worker: ok. This is the positive
//     control, so the reds below are the line telling cases apart and not a line that is
//     always red (the made site nests the chunk, as Vite does, so a reader that looks only at
//     dist's top level fails here);
//   - the same site with the address gone from the build: FAIL;
//   - the address present, but a Worker that names only the public site, as the real one
//     would if its localhost entry were dropped: FAIL;
//   - an empty site, no bundles: FAIL, so "no bundles read" is never a pass;
//   - no address given: a skip, never an ok.
// Seconds, no browser.

import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import worker from '../server/report-worker.js';
import { askWorkers } from './macpack-workers.mjs';

/** A local server that hands each request to `handle(Request)` and sends back its Response. */
async function serve(handle) {
  const server = createServer(async (req, res) => {
    const body = await new Promise((r) => { const parts = []; req.on('data', (c) => parts.push(c)); req.on('end', () => r(Buffer.concat(parts))); });
    const request = new Request(`http://127.0.0.1${req.url}`, { method: req.method, headers: req.headers, body: body.length ? body : undefined });
    const response = await handle(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, base: `http://127.0.0.1:${server.address().port}` };
}

const real = await serve((request) => worker.fetch(request, {}));
// The Worker as it would be with only the public site on its list.
const narrow = await serve(async (request) => {
  const origin = request.headers.get('Origin');
  const headers = { Vary: 'Origin' };
  if (origin === 'https://chromaglass.art') headers['Access-Control-Allow-Origin'] = origin;
  return new Response(null, { status: 204, headers });
});
// The right origin, but a method and header list that would block the page's JSON POST.
const stingy = await serve((request) => {
  const headers = { 'Access-Control-Allow-Origin': request.headers.get('Origin'), 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Allow-Headers': 'Authorization' };
  return request.method === 'OPTIONS' ? new Response(null, { status: 204, headers }) : worker.fetch(request, {});
});
// A redirect in front of the real Worker: a browser fails such a preflight.
const moved = await serve((request) => new Response(null, { status: 301, headers: { Location: `${real.base}${new URL(request.url).pathname}` } }));
// A port nobody listens on.
const closed = await serve(() => new Response(null, { status: 500 }));
const closedBase = closed.base;
await new Promise((r) => closed.server.close(r));

const root = mkdtempSync(join(tmpdir(), 'macworkers-'));
function site(name, files) {
  const dist = join(root, name);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(dist, path, '..'), { recursive: true });
    writeFileSync(join(dist, path), text);
  }
  mkdirSync(dist, { recursive: true });
  return dist;
}

// Only the number in the Origin header the line sends (http://localhost:<this>): nothing
// listens on it, so it is not a harness port and does not take one from ports.mjs.
const servedPort = 51234;
const cases = [];
async function ask(name, want, args) {
  const said = [];
  await askWorkers({
    port: servedPort,
    ...args,
    check: (line, ok, detail) => said.push({ how: ok ? 'ok' : 'FAIL', detail }),
    skip: (line, why) => said.push({ how: 'skip', detail: why }),
  });
  const got = said.length === 1 ? said[0].how : `${said.length} lines`;
  cases.push(got === want);
  console.log(`${got === want ? ' ok ' : 'FAIL'}  ${name}: wants ${want}, got ${got}${said[0] ? ` — ${said[0].detail}` : ''}`);
}

try {
  const url = `${real.base}/report`;
  const carrying = site('carrying', {
    'index.html': '<!doctype html><script type="module" src="/assets/index.js"></script>',
    'assets/index.js': 'import("./crash.js")',
    'assets/crash.js': `const REPORT_URL = ${JSON.stringify(url)};`,
  });
  await ask('the address in a nested chunk, the real Worker', 'ok', { dist: carrying, url });
  const dropped = site('dropped', {
    'assets/index.js': 'import("./crash.js")',
    'assets/crash.js': 'const REPORT_URL = undefined;',
  });
  await ask('the address gone from the build', 'FAIL', { dist: dropped, url });
  const narrowUrl = `${narrow.base}/report`;
  const carryingNarrow = site('narrow', { 'assets/crash.js': `const REPORT_URL = ${JSON.stringify(narrowUrl)};` });
  await ask('a Worker that does not name localhost', 'FAIL', { dist: carryingNarrow, url: narrowUrl });
  await ask('no bundles at all', 'FAIL', { dist: site('empty', {}), url });
  const wrongRoute = `${real.base}/no-such-route`;
  await ask('the real Worker at a path that is not /report', 'FAIL', { dist: site('route', { 'a.js': `const u = ${JSON.stringify(wrongRoute)};` }), url: wrongRoute });
  const named = site('named', { 'a.js': `// reports go to ${url}\nconst REPORT_URL = undefined;` });
  await ask('the address only in a comment', 'FAIL', { dist: named, url });
  const stingyUrl = `${stingy.base}/report`;
  await ask('a Worker that allows the origin but not POST or content-type', 'FAIL', { dist: site('stingy', { 'a.js': `const u = ${JSON.stringify(stingyUrl)};` }), url: stingyUrl });
  const movedUrl = `${moved.base}/report`;
  await ask('a redirect in front of the real Worker', 'FAIL', { dist: site('moved', { 'a.js': `const u = ${JSON.stringify(movedUrl)};` }), url: movedUrl });
  const closedUrl = `${closedBase}/report`;
  await ask('a Worker that does not answer', 'FAIL', { dist: site('closed', { 'a.js': `const u = ${JSON.stringify(closedUrl)};` }), url: closedUrl });
  await ask('no address given', 'skip', { dist: carrying, url: '' });
} finally {
  real.server.close();
  narrow.server.close();
  stingy.server.close();
  moved.server.close();
  rmSync(root, { recursive: true, force: true });
}

const passed = cases.filter(Boolean).length;
console.log(`\n${passed} of ${cases.length} passed`);
process.exit(passed === cases.length ? 0 : 1);
