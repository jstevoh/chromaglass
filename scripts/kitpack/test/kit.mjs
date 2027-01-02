/**
 * Standalone test suite for chromaglass-mcp and the builder kit.
 * Uses only Node built-ins, loopback sockets, and zero external packages.
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WORK = mkdtempSync(join(tmpdir(), 'chromaglass-mcp-test-'));
process.on('exit', () => rmSync(WORK, { recursive: true, force: true }));

let passed = 0;
let failed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));

function walk(dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === '.git' || entry.name === 'node_modules') return [];
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full, base) : [relative(base, full).replaceAll('\\', '/')];
  }).sort();
}

function freePort() {
  return new Promise((done, reject) => {
    const srv = createNetServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => done(addr.port));
    });
  });
}

function runNode(args, cwd = ROOT, timeoutMs = 15_000) {
  return new Promise((done) => {
    const kid = spawn(process.execPath, args, {
      cwd,
      env: { PATH: process.env.PATH, HOME: WORK, TMPDIR: tmpdir() },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    kid.stdout.on('data', (chunk) => { out += chunk; });
    kid.stderr.on('data', (chunk) => { out += chunk; });
    const timer = setTimeout(() => { try { kid.kill('SIGKILL'); } catch { /* gone */ } }, timeoutMs);
    kid.on('error', (err) => { clearTimeout(timer); done({ code: 127, out: err.message }); });
    kid.on('exit', (code) => { clearTimeout(timer); done({ code, out }); });
  });
}

function encodeTextFrame(text) {
  const payload = Buffer.from(text, 'utf8');
  if (payload.length < 126) {
    return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  }
  if (payload.length < 65536) {
    const hdr = Buffer.alloc(4);
    hdr[0] = 0x81;
    hdr[1] = 126;
    hdr.writeUInt16BE(payload.length, 2);
    return Buffer.concat([hdr, payload]);
  }
  const hdr = Buffer.alloc(10);
  hdr[0] = 0x81;
  hdr[1] = 127;
  hdr.writeBigUInt64BE(BigInt(payload.length), 2);
  return Buffer.concat([hdr, payload]);
}

function startStandInShow(port) {
  const heard = [];
  const sockets = new Set();
  const server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ key: 'test-key', path: '/remote-ws' }));
  });
  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key'];
    const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(
      'HTTP/1.1 101 Switching Protocols\r\n'
      + 'Upgrade: websocket\r\n'
      + 'Connection: Upgrade\r\n'
      + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    let pending = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= 2) {
        const opcode = pending[0] & 0x0f;
        const masked = (pending[1] & 0x80) !== 0;
        let len = pending[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (pending.length < 4) return;
          len = pending.readUInt16BE(2);
          offset = 4;
        } else if (len === 127) {
          if (pending.length < 10) return;
          len = Number(pending.readBigUInt64BE(2));
          offset = 10;
        }
        const maskLen = masked ? 4 : 0;
        if (pending.length < offset + maskLen + len) return;
        const mask = masked ? pending.subarray(offset, offset + 4) : null;
        const payload = Buffer.from(pending.subarray(offset + maskLen, offset + maskLen + len));
        pending = pending.subarray(offset + maskLen + len);
        if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
        if (opcode === 8) { socket.end(); return; }
        if (opcode === 9) { socket.write(Buffer.concat([Buffer.from([0x8a, payload.length]), payload])); continue; }
        if (opcode !== 1) continue;
        const msg = JSON.parse(payload.toString('utf8'));
        heard.push(msg);
        if (msg.type === 'hello') {
          socket.write(encodeTextFrame(JSON.stringify({ type: 'assistant-mode', mode: 'full' })));
          socket.write(encodeTextFrame(JSON.stringify({
            type: 'state',
            state: { activePresetId: 'silk', isActive: true, fadeSeconds: 4, presets: [], settings: {} },
          })));
        } else {
          socket.write(encodeTextFrame(JSON.stringify({ type: 'assistant-reply', id: msg.id, ok: true })));
          socket.write(encodeTextFrame(JSON.stringify({ type: 'assistant-answer', answer: msg.id, ok: true, data: {} })));
        }
      }
    });
  });
  return new Promise((done, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => {
      done({
        heard,
        close: () => {
          for (const s of sockets) s.destroy();
          server.close();
        },
      });
    });
  });
}

function askServer(port) {
  const kid = spawn(process.execPath, [join(ROOT, 'mcp', 'chromaglass-mcp.js')], {
    cwd: ROOT,
    env: {
      PATH: process.env.PATH,
      HOME: WORK,
      TMPDIR: tmpdir(),
      CHROMAGLASS_PORT: String(port),
    },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const waits = new Map();
  let id = 0;
  let err = '';
  let closed = false;
  kid.stderr.on('data', (chunk) => { err += chunk; });
  kid.stdin.on('error', () => {});
  const finish = () => {
    closed = true;
    for (const w of waits.values()) w({ error: err || 'server exited' });
    waits.clear();
  };
  kid.on('error', (e) => { err += e.message; finish(); });
  kid.on('exit', finish);
  createInterface({ input: kid.stdout }).on('line', (line) => {
    let msg;
    try { msg = JSON.parse(line); } catch { return; }
    const waiter = waits.get(msg.id);
    if (waiter) {
      waits.delete(msg.id);
      waiter(msg.result ?? msg.error);
    }
  });
  return {
    ask: (method, params) => new Promise((done) => {
      if (closed) { done({ error: err || 'server closed' }); return; }
      const n = ++id;
      waits.set(n, done);
      setTimeout(() => {
        if (waits.delete(n)) done({ error: `timeout waiting for ${method}: ${err}` });
      }, 6_000).unref();
      kid.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`);
    }),
    end: () => {
      kid.stdin.end();
      setTimeout(() => { try { kid.kill('SIGKILL'); } catch { /* gone */ } }, 300).unref();
    },
  };
}

// 1. Pretend show starts and serves pretend remote info.
{
  const p = await freePort();
  const show = spawn(process.execPath, ['kit/pretend.mjs', '--port', String(p)], {
    cwd: ROOT,
    env: { PATH: process.env.PATH, HOME: WORK, TMPDIR: tmpdir() },
    stdio: 'ignore',
  });
  let info = null;
  try {
    for (let i = 0; i < 40 && !info; i++) {
      await new Promise((r) => setTimeout(r, 100));
      info = await fetch(`http://127.0.0.1:${p}/remote-info.json`).then((r) => r.json(), () => null);
    }
  } finally {
    try { show.kill('SIGKILL'); } catch { /* gone */ }
    await new Promise((r) => {
      if (show.exitCode !== null || show.signalCode) r();
      else show.on('exit', r);
    });
  }
  check('kit/pretend.mjs starts and reports pretend: true', info?.pretend === true, JSON.stringify(info));
}

// 2. Checker accepts a valid file and rejects a broken one.
{
  const good = join(WORK, 'good.json');
  const bad = join(WORK, 'bad.json');
  const sample = [...read('kit/formats.md').matchAll(/```json\n([\s\S]*?)```/g)][0][1];
  writeFileSync(good, sample);
  writeFileSync(bad, sample.replace(/"format"/, '"fromat"'));
  const [yes, no] = await Promise.all([
    runNode(['kit/check.mjs', good]),
    runNode(['kit/check.mjs', bad]),
  ]);
  check('kit/check.mjs accepts a valid file and rejects a broken one', yes.code === 0 && no.code !== 0 && no.code !== 127, `exit ${yes.code} and ${no.code}`);
}

// 3. Assistant MCP server answers initialize, lists tools, and says hello v: 1.
const pkg = readJson('package.json');
{
  const p = await freePort();
  const show = await startStandInShow(p);
  const client = askServer(p);
  try {
    const init = await client.ask('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    });
    const list = await client.ask('tools/list', {});
    const state = await client.ask('tools/call', { name: 'show_state', arguments: {} });
    const hello = show.heard.find((m) => m.type === 'hello');
    check(
      'mcp server initializes with package version and lists tools',
      init?.serverInfo?.name === 'chromaglass' && init?.serverInfo?.version === pkg.version && (list?.tools?.length ?? 0) > 30,
      `version ${init?.serverInfo?.version}, tools ${list?.tools?.length ?? 0}`,
    );
    check(
      'mcp server sends hello with v: 1 and reads show_state',
      hello?.role === 'assistant' && hello?.v === 1 && !state?.isError && !state?.error && Array.isArray(state?.content),
      JSON.stringify(hello),
    );
  } finally {
    client.end();
    show.close();
  }
}

// 4. Closed files stay out of mcp/.
const files = walk(ROOT);
{
  const excluded = [
    `mcp/tun${'nel'}.js`,
    `mcp/tun${'nel'}-worker.js`,
    `mcp/you${'tube'}-mcp.js`,
    'mcp/README.md',
    'mcp/package.json',
  ];
  const present = excluded.filter((f) => existsSync(join(ROOT, f)));
  check('no excluded server file is present in mcp/', present.length === 0, present.join(', ') || `${excluded.length} absent`);
}

// 5. No private paths, addresses, model names, keys, or relay names anywhere.
// Patterns are assembled from parts so this file does not trip its own rules.
{
  const RULES = [
    [new RegExp(`/(?:Use${'r'}s|ho${'m'}e)/[a-z]|/ro${'o'}t/|/mn${'t'}/[a-z]|\\b[a-z]:\\\\{1,2}Use${'r'}s\\\\{1,2}[a-z]`, 'i'), 'home folder'],
    [new RegExp(`(?<!://[^\\s@]*|[\\w.%+-])(?!git@)[A-Za-z0-9._%+-]+@(?!example\\.(?:com|org)|anthropic\\.com)[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[a-z]{2,}`), 'email address'],
    [new RegExp(`\\b(?:(?:cla${'u'}de-)?(?:op${'u'}s|son${'n'}et|hai${'k'}u|fab${'l'}e)(?![a-z])|gp${'t'}-?\\d|gem${'i'}ni)`, 'i'), 'model name'],
    [new RegExp(`AI${'z'}a[\\w-]{10}|np${'m'}_[A-Za-z0-9]{20}|gh[${'pousr'}]_\\w{20}|git${'hub'}_pat_|sk-a${'n'}t-|sk_l${'i'}ve_|AK${'I'}A[A-Z0-9]{16}|-----BE${'G'}IN`), 'secret key'],
    [new RegExp(`ow${'ner'}-mac|\\.wor${'k'}ers\\.dev|OW${'NER'}_UID`), 'private host'],
    [new RegExp(`tun${'nel'}-worker|tun${'nel'}\\.js|tun${'nel'}Main|tun${'nel'} mode|'tun${'nel'}'|\`tun${'nel'}|CHROMAGLASS_(?:REL${'A'}Y|TUN${'N'}EL)`), 'relay name'],
  ];
  const hits = [];
  for (const rel of files) {
    const content = read(rel);
    if (content.includes('\0')) continue;
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      for (const [re, label] of RULES) {
        const m = lines[i].match(re);
        if (m) hits.push(`${rel}:${i + 1} (${label}: ${m[0].slice(0, 32)})`);
      }
    }
  }
  check('no private words, addresses, model names or keys', hits.length === 0, hits.slice(0, 4).join('; ') || `${files.length} files`);
}

// 6. No relative import, require, or URL escapes the repository root.
{
  const escapes = [];
  const jsFiles = files.filter((f) => /\.(?:m?js|cjs)$/.test(f));
  const specs = [
    /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"](\.{1,2}\/[^'"]+)['"]/g,
    /\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g,
    /\brequire\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g,
    /new\s+URL\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*,\s*import\.meta\.url/g,
  ];
  for (const rel of jsFiles) {
    const text = read(rel);
    const dir = resolve(ROOT, dirname(rel));
    for (const re of specs) {
      for (const m of text.matchAll(re)) {
        const target = resolve(dir, m[1]);
        if (target !== ROOT && !target.startsWith(ROOT + sep)) {
          escapes.push(`${rel} -> ${m[1]}`);
        }
      }
    }
  }
  check('no relative import or URL escapes the package root', escapes.length === 0, escapes.join('; ') || `${jsFiles.length} scripts`);
}

// 7. One version across package, plugins, .mcp.json, mcpb manifest and changelog.
{
  const plugin = readJson('.claude-plugin/plugin.json');
  const market = readJson('.claude-plugin/marketplace.json');
  const mcpCfg = readJson('.mcp.json');
  const mcpb = readJson('mcpb/manifest.json');
  const mcpArgs = Object.values(mcpCfg.mcpServers ?? {}).flatMap((s) => [s.command, ...(s.args ?? [])]).join(' ');
  const mcpVer = mcpArgs.match(/@(\d[\w.-]*)/)?.[1];
  const logVer = read('CHANGELOG.md').match(/^## \[?v?(\d[\w.-]*)/m)?.[1];
  const versions = {
    plugin: plugin.version,
    marketplaceMeta: market.metadata?.version,
    marketplacePlugin: market.plugins?.[0]?.version,
    mcpJson: mcpVer,
    mcpb: mcpb.version,
    changelog: logVer,
  };
  const bad = Object.entries(versions).filter(([, v]) => v !== pkg.version);
  check(
    'one version across package, plugins, .mcp.json, mcpb and CHANGELOG',
    bad.length === 0 && pkg.license === 'MIT' && plugin.license === 'MIT' && mcpb.license === 'MIT',
    bad.length ? bad.map(([k, v]) => `${k}=${v}`).join(', ') : pkg.version,
  );
}

console.log(failed ? `\n${failed} of ${passed + failed} failed` : `\nall ${passed} passed`);
process.exit(failed ? 1 : 0);
