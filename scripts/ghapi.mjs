// How the scripts that read GitHub's API (`flakes.mjs`, `macqueue.mjs`) call
// curl, without the owner's token ever reaching a log.
//
// What was reported: `npm run flakes` on the owner's machine hit a transient
// 502 from the Actions API, and the error it died with printed the owner's
// GitHub token. Both scripts passed the token to curl as an argument,
// `-H "Authorization: Bearer <token>"`, and when a child process fails Node
// builds its error message from the whole command line ("Command failed:
// curl -fsSL --retry 3 -H Authorization: Bearer ghp_…") and keeps the
// argument list on the error as `cmd` and `spawnargs`. A top-level await that
// rejects prints all of it. The same argument list is also readable by any
// process on the machine for as long as curl runs (`ps`).
//
// So the header goes to curl on its standard input, as a one-line config
// (`-K -`), and never on the command line: there is nothing in the arguments
// to print. And every error that leaves here is a new one, built from curl's
// exit code and its stderr with anything that looks like a token taken out,
// in case a future flag (`-v` prints the request's headers) or a server
// echoing the request puts one back. Redaction alone would have been the
// obvious fix, but it only catches the shapes it knows; an argument that is
// never written cannot be printed in any shape.
//
// And whether a request failed is read from the status the server answered with,
// not from curl's exit code. `-f` is meant to make an answer of 400 or over end
// with exit 22, and on Linux it does. On the owner's Mac on 2026-12-26 the
// curl macOS carries ended a 404 with exit 0, so `npm run ghapi` had three red
// lines ("did not reject") and an expired log would have been read as its text.
// So curl is asked for the status itself (`-w`, on its standard error, beside
// what it says there), and 400 or over is a failure whatever the exit code.
//
// `node scripts/ghapi.mjs --selftest` (`npm run ghapi`) checks it against a
// server of its own that answers 502, and checks that the old way leaks on
// the same server, so the check can see a leak at all.

import { spawn, spawnSync, execFile } from 'node:child_process';
import { inspect, promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const tokens = () => [process.env.GH_TOKEN, process.env.GITHUB_TOKEN].filter((t) => t && t.length >= 8);

/**
 * The text with every token taken out: the ones in the environment, by
 * value, and anything shaped like a GitHub token or an Authorization header,
 * whatever its value, so a token from somewhere else is caught too.
 */
export function redact(text) {
  let s = String(text ?? '');
  for (const t of tokens()) s = s.split(t).join('[token]');
  return s
    .replace(/\b(gh[opsur]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,})/g, '[token]')
    .replace(/(authorization\s*[:=]\s*"?)(bearer|token|basic)?\s*[^\s"']+/gi, '$1[redacted]')
    .replace(/\bbearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [redacted]');
}

// The line curl adds to its standard error with the last answer's status.
const STATUS = 'ghapi-status: ';

/**
 * What a finished curl means: null when it brought the page back, else the code
 * and the words the error is built from. The status line is taken out of what
 * curl said, and an answer of 400 or over that curl let through is put in
 * curl's own words, which is what flakes.mjs reads an expired log by.
 */
function verdict(code, stderr) {
  const said = String(stderr);
  const status = Number(said.match(new RegExp(`^${STATUS}(\\d+)$`, 'm'))?.[1] ?? 0);
  const words = said.replace(new RegExp(`\\n?^${STATUS}.*$\\n?`, 'm'), '');
  if (code !== 0) return { code, stderr: words };
  if (status >= 400) return { code: 22, stderr: `${words}curl: (22) The requested URL returned error: ${status}` };
  return null;
}

/** curl's arguments and its standard input for one GET: the token only in the input. */
export function curlCall(url) {
  const token = process.env.GH_TOKEN;
  const args = ['-fsSL', '--retry', '3', '-w', `%{stderr}\n${STATUS}%{http_code}\n`, '-H', 'Accept: application/vnd.github+json'];
  // `-K -` reads options from stdin. Without a token there is no stdin to
  // read, and curl is asked nothing it would wait on.
  if (token) args.push('-K', '-');
  args.push(url);
  return { args, input: token ? `header = "Authorization: Bearer ${token.replace(/["\\]/g, '')}"\n` : '' };
}

// `clean` is `redact` except in the selftest's control, which passes the text
// through untouched to show that the redaction is what keeps a token in the
// URL out of the message, and not something else on the way.
const failure = (url, code, stderr, clean = redact) => {
  const e = new Error(clean(`curl ${url} failed (exit ${code}): ${String(stderr).trim()}`));
  e.code = code;
  e.stderr = clean(String(stderr));
  return e;
};

/** GET `url` through curl; resolves with the body, rejects with a redacted error. */
export function ghCurl(url, { maxBuffer = 1 << 28, clean = redact, curl = 'curl' } = {}) {
  const { args, input } = curlCall(url);
  return new Promise((resolve, reject) => {
    const child = spawn(curl, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [];
    let size = 0, err = '';
    child.stdout.on('data', (b) => {
      size += b.length;
      if (size > maxBuffer) child.kill();
      else out.push(b);
    });
    child.stderr.on('data', (b) => { err += b; });
    child.on('error', (e) => reject(failure(url, e.code ?? 'spawn', e.message, clean)));
    child.on('close', (code) => {
      const bad = verdict(code, err);
      if (size > maxBuffer) reject(failure(url, 'maxBuffer', `more than ${maxBuffer} bytes`, clean));
      else if (bad) reject(failure(url, bad.code, bad.stderr, clean));
      else resolve(Buffer.concat(out).toString());
    });
    child.stdin.end(input);
  });
}

/** The same, synchronously, for a script with no awaits (`macqueue.mjs`). */
export function ghCurlSync(url, { maxBuffer = 1 << 28, clean = redact, curl = 'curl' } = {}) {
  const { args, input } = curlCall(url);
  // spawnSync and not execFileSync, which gives back the output alone: the
  // status is on the standard error of a call that "worked".
  const r = spawnSync(curl, args, { input, maxBuffer, stdio: ['pipe', 'pipe', 'pipe'] });
  // Its error carries the arguments (`spawnargs`); only its code and words leave.
  if (r.error) throw failure(url, r.error.code ?? 'spawn', r.error.message, clean);
  const bad = verdict(r.status ?? r.signal, r.stderr);
  if (bad) throw failure(url, bad.code, bad.stderr, clean);
  return r.stdout.toString();
}

async function selftest() {
  const FAKE = 'ghp_' + 'Z9'.repeat(18);
  process.env.GH_TOKEN = FAKE;
  // The server is on this machine; a cloud session's proxy must not be asked.
  process.env.NO_PROXY = process.env.no_proxy = '127.0.0.1,localhost';
  // The server runs in a process of its own: `ghCurlSync` blocks this one's
  // event loop until curl returns, so a server here could never answer it.
  // It echoes the request's headers in the 502's body, as a misbehaving proxy
  // might, and says at /seen what Authorization header it was last sent.
  const server = spawn(process.execPath, ['--input-type=module', '-e', `
    import { createServer } from 'node:http';
    let seen = '';
    const s = createServer((req, res) => {
      if (req.url === '/seen') return res.end(seen);
      seen = req.headers.authorization ?? '';
      if (req.url === '/ok') res.end(JSON.stringify({ ok: true }));
      else if (req.url.startsWith('/gone')) { res.statusCode = 404; res.end('not found'); }
      else { res.statusCode = 502; res.end('bad gateway; you sent ' + seen); }
    });
    s.listen(0, '127.0.0.1', () => console.log(s.address().port));
  `], { stdio: ['ignore', 'pipe', 'inherit'] });
  const port = await new Promise((r, no) => {
    server.stdout.once('data', (b) => r(Number(String(b).trim())));
    server.once('exit', (code) => no(new Error(`the test server stopped before it listened (exit ${code})`)));
  });
  const base = `http://127.0.0.1:${port}`;
  const seen = async () => (await promisify(execFile)('curl', ['-fsS', `${base}/seen`])).stdout;
  const dir = mkdtempSync(path.join(tmpdir(), 'ghapi-'));
  let failed = 0;
  const check = (name, ok, detail) => {
    console.log(`${ok ? ' ok  ' : ' FAIL'} ${name} — ${String(detail).replace(/\s+/g, ' ')}`);
    if (!ok) failed++;
  };
  // Everything Node would print for an uncaught error, and a little more.
  const printed = (e) => [inspect(e, { depth: 5, showHidden: true }), String(e), e?.stack, JSON.stringify(e)].join('\n');
  const leaks = (s) => s.includes(FAKE) || s.includes(FAKE.slice(4, 24));
  // A new Error with only a string stderr, not the child process's own error,
  // which carries the command line as `cmd` and `spawnargs`.
  const fresh = (e) => e?.constructor === Error && typeof e.stderr === 'string' && !('spawnargs' in e) && !('cmd' in e);
  const raw = (s) => String(s);
  const caught = async (f) => { try { await f(); return null; } catch (x) { return x; } };
  try {
    const body = await ghCurl(`${base}/ok`);
    const sent = await seen();
    check('the token still reaches the API', JSON.parse(body).ok === true && sent === `Bearer ${FAKE}`,
      `body ${body.trim()}, the server saw ${sent === `Bearer ${FAKE}` ? 'the bearer header' : JSON.stringify(redact(sent))}`);
    check('the token is not on curl\'s command line', !curlCall(`${base}/x`).args.some(leaks),
      `arguments ${curlCall(`${base}/x`).args.join(' ')}`);

    let e = await caught(() => ghCurl(`${base}/bad`));
    check('a 502 rejects with a new error that carries no token', e != null && fresh(e) && !leaks(printed(e)) && /error: 502/.test(e.stderr),
      e ? `printed ${printed(e).length} chars: ${String(e.message).slice(0, 120)}` : 'did not reject');

    e = await caught(() => ghCurlSync(`${base}/bad`));
    check('the same, synchronously', e != null && fresh(e) && !leaks(printed(e)) && /error: 502/.test(e.stderr),
      e ? String(e.message).slice(0, 120) : 'did not throw');

    // What flakes.mjs reads to tell an expired log from a real failure: curl's
    // own "error: 404" line has to survive the redaction.
    e = await caught(() => ghCurl(`${base}/gone`));
    check('a 404 still reads as one to flakes.mjs', e != null && /error: (404|410)\b/.test(e.stderr),
      e ? `stderr ${e.stderr.trim()}` : 'did not reject');

    check('and the line this adds to curl\'s words is not in the error', e != null && !e.stderr.includes(STATUS.trim()),
      e ? JSON.stringify(e.stderr) : 'did not reject');

    // The owner's Mac's curl, on any machine: the real one, but an answer of
    // 400 or over ends with exit 0 and no word about it. The control is that it
    // really does, or the two lines after it would prove nothing.
    const quiet = path.join(dir, 'curl');
    writeFileSync(quiet, `#!/usr/bin/env bash\nerr=$(mktemp)\ncurl "$@" 2> "$err"; code=$?\ngrep -v '^curl: (22)' "$err" >&2; rm -f "$err"\n[ "$code" = 22 ] && exit 0\nexit "$code"\n`);
    chmodSync(quiet, 0o755);
    const mute = spawnSync(quiet, ['-fsS', `${base}/gone`]);
    check('control: a curl that ends a 404 with exit 0, as the one on macOS did', mute.status === 0 && !/404/.test(String(mute.stderr)),
      `exit ${mute.status}, stderr ${JSON.stringify(String(mute.stderr))}`);
    const qa = await caught(() => ghCurl(`${base}/gone`, { curl: quiet }));
    const qs = await caught(() => ghCurlSync(`${base}/gone`, { curl: quiet }));
    check('its 404 is still an error that reads as one, both ways', [qa, qs].every((x) => x != null && fresh(x) && /error: 404\b/.test(x.stderr) && !leaks(printed(x))),
      `async ${qa ? qa.stderr.trim() : 'did not reject'}, sync ${qs ? qs.stderr.trim() : 'did not throw'}`);
    const good = [await ghCurl(`${base}/ok`, { curl: quiet }), ghCurlSync(`${base}/ok`, { curl: quiet })];
    check('and its good answer still comes back whole', good.every((b) => JSON.parse(b).ok === true), good.join(' '));

    // A token in the URL, which goes into the message: only the redaction in
    // `failure` takes it out, and the same calls with it bypassed must leak,
    // or the check could not see a leak on this path.
    const inUrl = `${base}/gone?t=${FAKE}`;
    const a = await caught(() => ghCurl(inUrl));
    const s = await caught(() => ghCurlSync(inUrl));
    check('a token in the URL is redacted from the error, both ways', a != null && s != null && !leaks(printed(a)) && !leaks(printed(s)),
      a ? String(a.message).slice(0, 120) : 'did not reject');
    const ca = await caught(() => ghCurl(inUrl, { clean: raw }));
    const cs = await caught(() => ghCurlSync(inUrl, { clean: raw }));
    check('control: with the redaction bypassed the same errors leak it', ca != null && cs != null && leaks(printed(ca)) && leaks(printed(cs)),
      ca ? `async ${leaks(printed(ca)) ? 'leaks' : 'clean'}, sync ${cs && leaks(printed(cs)) ? 'leaks' : 'clean'}` : 'did not reject');

    // The control: the way both scripts called curl before, on the same
    // server. If this does not leak, the checks above could not see one.
    e = null;
    try {
      await promisify(execFile)('curl', ['-fsSL', '-H', `Authorization: Bearer ${FAKE}`, `${base}/bad`]);
    } catch (x) { e = x; }
    check('control: the old way leaks the token into its error, and the check sees it', e != null && leaks(printed(e)),
      e ? `old error message begins "${redact(String(e.message).slice(0, 70))}"` : 'did not reject');

    const cases = [
      [`Command failed: curl -H Authorization: Bearer ${FAKE} url`, FAKE],
      ['authorization: token gho_' + 'a'.repeat(36), 'gho_'],
      ['header = "Authorization: Bearer github_pat_' + 'B'.repeat(40) + '"', 'github_pat_'],
      ['Bearer abc.def-ghi_jkl', 'abc.def'],
    ];
    const missed = cases.filter(([s, secret]) => redact(s).includes(secret));
    check('redact takes out tokens of every shape it is shown', missed.length === 0,
      `${cases.length - missed.length} of ${cases.length}${missed.length ? `; missed ${missed.map(([s]) => s.slice(0, 30)).join(', ')}` : ''}`);
    const plain = 'GET /repos/x/actions/runs?per_page=100 returned error: 502';
    check('redact leaves an ordinary line alone', redact(plain) === plain, redact(plain));
  } finally {
    server.kill();
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(failed ? `\n${failed} FAIL` : '\nall ok');
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && process.argv.includes('--selftest')) await selftest();
