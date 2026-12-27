// The proof of scripts/downloads.mjs (`npm run downloads -- --selftest`).
//
// The real road is a release that installed Macs take, so it cannot be tried out
// on GitHub: a mistake there is one people get. This is a stand-in for the two
// repositories on loopback, with the parts of GitHub that decide whether a copy is
// right: this repository answers 404 to anyone without its key (as a private one
// does), a draft is invisible by its tag and to a signed-out reader, a file is
// handed over by a redirect to another address that must not be sent the key, two
// files of one name are refused, and a file's SHA-256 turns up a moment after the
// upload. The fake keys are looked for in everything said and at every address.
//
// Then each rule downloads.mjs holds itself to is taken out of a copy of it, and
// the scenario that rule is for must go red. A rule whose copy still passes is a
// rule nothing measures, and fails the run.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SOURCE, TARGET } from './downloads.mjs';

const SCRIPT = fileURLToPath(new URL('downloads.mjs', import.meta.url));
const READ = 'read-key-that-must-not-show';
const WRITE = 'write-key-that-must-not-show';
const sum = (b) => `sha256:${createHash('sha256').update(b).digest('hex')}`;
const body = (req) => new Promise((done) => { const all = []; req.on('data', (c) => all.push(c)); req.on('end', () => done(Buffer.concat(all))); });
const listen = (handler) => new Promise((done) => { const s = createServer(handler); s.listen(0, '127.0.0.1', () => done(s)); });

const feedFor = (version) => `<rss><item><sparkle:version>${version}</sparkle:version><enclosure url="https://WEB/${SOURCE}/releases/download/native-v${version}/ChromaGlass-Native-${version}.zip" length="9" sparkle:edSignature="c2ln"/></item></rss>`;

/** The two repositories. `faults` is what goes wrong on this run. */
async function github(faults = {}) {
  let id = 100;
  const log = [];
  const repos = { [SOURCE]: [], [TARGET]: [] };
  let api; let blobs;
  const web = () => `http://127.0.0.1:${api.address().port}`;
  const release = (repo, tag, files, more = {}) => {
    const r = { id: ++id, tag_name: tag, name: `Title of ${tag}`, draft: false, prerelease: false, assets: [], ...more };
    for (const [name, text] of Object.entries(files)) r.assets.push({ id: ++id, name, bytes: Buffer.from(text.replaceAll('https://WEB', web())) });
    repos[repo].push(r);
    return r;
  };
  const asset = (a) => ({ id: a.id, name: a.name, digest: a.wait > 0 ? (a.wait--, null) : sum(a.bytes) });
  const shown = (repo, r) => ({ ...r, assets: r.assets.map(asset), upload_url: `${web()}/uploads/${repo}/${r.id}{?name,label}` });

  blobs = await listen((req, res) => {
    if (req.headers.authorization) log.push(`LEAK ${req.url}`);
    const [, repo, n] = /^\/(\w+)\/(\d+)$/.exec(req.url) ?? [];
    const a = repos[repo === 'source' ? SOURCE : TARGET].flatMap((r) => r.assets).find((x) => x.id === +n);
    let bytes = a.bytes;
    if (faults.shortRead === a.name) bytes = bytes.subarray(0, -1);
    res.writeHead(req.headers.range ? 206 : 200).end(bytes);
  });
  api = await listen(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const key = (req.headers.authorization ?? '').replace('Bearer ', '');
    const data = await body(req);
    log.push(`${req.method} ${url.pathname}`);
    const send = (code, j) => res.writeHead(code, { 'content-type': 'application/json', ...(faults.runsOut && key === WRITE ? { 'github-authentication-token-expiration': faults.runsOut } : {}) }).end(j === undefined ? '' : JSON.stringify(j));
    const none = () => send(404, { message: 'Not Found' });
    const to = (repo, a) => res.writeHead(302, { location: `http://127.0.0.1:${blobs.address().port}/${repo === SOURCE ? 'source' : 'target'}/${a.id}` }).end();

    // A person or an app, signed out: published files of the public repository.
    const pub = /^\/([^/]+\/[^/]+)\/releases\/download\/([^/]+)\/(.+)$/.exec(url.pathname);
    if (pub) {
      const a = pub[1] === TARGET && repos[TARGET].find((r) => r.tag_name === pub[2] && !r.draft)?.assets.find((x) => x.name === pub[3]);
      return a && faults.unreachable !== a.name ? to(TARGET, a) : none();
    }
    const up = /^\/uploads\/([^/]+\/[^/]+)\/(\d+)$/.exec(url.pathname);
    const at = up ?? /^\/repos\/([^/]+\/[^/]+)\/(.+)$/.exec(url.pathname);
    if (!at) return none();
    const repo = at[1];
    const list = repos[repo];
    if (repo === SOURCE ? key !== READ : key !== WRITE) return repo === SOURCE ? none() : send(401, { message: 'Bad credentials' });
    if (repo === SOURCE && req.method !== 'GET') return send(403, { message: 'Resource not accessible' });
    if (up) {
      const r = list.find((x) => x.id === +up[2]);
      const name = url.searchParams.get('name');
      if (faults.breaksOff === name.replace('.arriving', '')) return req.socket.destroy();
      if (r.assets.some((a) => a.name === name)) return send(422, { message: 'already_exists' });
      const a = { id: ++id, name, wait: 1, bytes: faults.garbles === name.replace('.arriving', '') ? Buffer.concat([data, Buffer.from('x')]) : data };
      r.assets.push(a);
      return send(201, asset(a));
    }
    const path = at[2];
    let m;
    if (path === 'releases' && req.method === 'GET') {
      if (faults.flaky && !faults.flaked) { faults.flaked = true; return send(502, { message: 'try again' }); }
      const per = +url.searchParams.get('per_page'); const page = +(url.searchParams.get('page') ?? 1);
      return send(200, [...list].reverse().slice((page - 1) * per, page * per).map((r) => shown(repo, r)));
    }
    if (path === 'releases' && req.method === 'POST') {
      const j = JSON.parse(data);
      return send(201, shown(repo, release(repo, j.tag_name, {}, { name: j.name, notes: j.body, draft: j.draft })));
    }
    if (path === 'releases/latest') { const r = list.find((x) => x.latest); return r ? send(200, shown(repo, r)) : none(); }
    if ((m = /^releases\/tags\/(.+)$/.exec(path))) { const r = list.find((x) => x.tag_name === m[1] && !x.draft); return r ? send(200, shown(repo, r)) : none(); }
    if ((m = /^releases\/assets\/(\d+)$/.exec(path))) {
      const r = list.find((x) => x.assets.some((a) => a.id === +m[1]));
      const a = r?.assets.find((x) => x.id === +m[1]);
      if (!a) return none();
      if (req.method === 'GET') return to(repo, a);
      if (req.method === 'DELETE') { r.assets.splice(r.assets.indexOf(a), 1); log.push(`gone ${r.tag_name}/${a.name}`); return send(204); }
      const { name } = JSON.parse(data);
      if (r.assets.some((x) => x.name === name)) return send(422, { message: 'already_exists' });
      a.name = name;
      log.push(`placed ${r.tag_name}/${name}`);
      return send(200, asset(a));
    }
    if ((m = /^releases\/(\d+)\/assets$/.exec(path))) return send(200, list.find((x) => x.id === +m[1]).assets.map(asset));
    if ((m = /^releases\/(\d+)$/.exec(path)) && req.method === 'PATCH') {
      const r = list.find((x) => x.id === +m[1]);
      const j = JSON.parse(data);
      if (j.make_latest === 'true') list.forEach((x) => { x.latest = x === r; });
      if (r.draft && !j.draft) log.push(`published ${r.tag_name} with ${r.assets.map((a) => a.name).sort().join(' ')}`);
      r.draft = j.draft; r.prerelease = j.prerelease;
      return send(200, shown(repo, r));
    }
    if (path === 'contents/THIRD-PARTY-NOTICES.txt') return res.writeHead(200).end('Notices\n  - Electron 41.0.0 and Chromium\n');
    return none();
  });

  const native = (version) => release(SOURCE, `native-v${version}`, {
    'ChromaGlass-Native-mac-arm64.dmg': `dmg ${version}`, [`ChromaGlass-Native-${version}.zip`]: `zip ${version}`, 'appcast.xml': feedFor(version),
  });
  /** What promote does here: the feed names this version. */
  const live = (version) => {
    repos[SOURCE] = repos[SOURCE].filter((r) => r.tag_name !== 'native-feed');
    release(SOURCE, 'native-feed', { 'ChromaGlass-Native-mac-arm64.dmg': `dmg ${version}`, 'appcast.xml': feedFor(version) }, { prerelease: true });
  };
  native('1.3.10'); native('1.3.20'); live('1.3.10');
  release(SOURCE, 'desktop-v1.3.5', { 'ChromaGlass-mac-arm64.dmg': 'old dmg', 'latest-mac.yml': 'version: 1.3.5' }, { latest: true });
  return {
    log, repos, native, live, release, faults,
    web: web(),
    there: (tag) => repos[TARGET].find((r) => r.tag_name === tag),
    text: (tag, name) => repos[TARGET].find((r) => r.tag_name === tag)?.assets.find((a) => a.name === name)?.bytes.toString() ?? null,
    close: () => { api.close(); blobs.close(); api.closeAllConnections(); blobs.closeAllConnections(); },
  };
}

/** Every scenario against one copy of the script. Resolves to its lines, [ok, what]. */
async function scenarios(bring) {
  const out = [];
  const line = (ok, what) => out.push([!!ok, what]);
  const said = [];
  const go = async (g, keys = {}) => {
    try {
      await bring({ readToken: READ, writeToken: WRITE, api: g.web, web: g.web, pause: 1, say: (l) => said.push(l), warn: (l) => said.push(`WARN ${l}`), notices: async (v) => [Buffer.from(`licence ${v}`), Buffer.from('chromium')], now: Date.parse('2027-01-01'), ...keys });
      return '';
    } catch (e) { said.push(e.message); return e.message; }
  };
  const names = (g, version) => g.text('native-feed', 'appcast.xml')?.includes(`${g.web}/${TARGET}/releases/download/native-v${version}/ChromaGlass-Native-${version}.zip`)
    && g.text('native-feed', 'ChromaGlass-Native-mac-arm64.dmg') === `dmg ${version}`;
  const whole = (g) => g.repos[TARGET].every((r) => !r.draft && r.assets.every((a) => !a.name.endsWith('.arriving')));

  { // From nothing, then again, then a new version, then back to the old one.
    const g = await github();
    const first = await go(g);
    line(!first && names(g, '1.3.10') && whole(g), `an empty downloads repository is brought up to what is live here${first && ` (${first})`}`);
    line(!g.text('native-feed', 'appcast.xml')?.includes(`${SOURCE}/`) && !g.text('native-v1.3.10', 'appcast.xml')?.includes(`${SOURCE}/`), 'no feed there names this repository');
    line(g.log.some((l) => l === 'published native-v1.3.10 with ChromaGlass-Native-1.3.10.zip ChromaGlass-Native-mac-arm64.dmg THIRD-PARTY-NOTICES.txt appcast.xml'), 'a release is published only with all its files on it');
    line(g.there('desktop-v1.3.5')?.latest && !g.there('native-v1.3.10')?.latest && g.there('native-feed')?.prerelease, 'the earlier app is GitHub\'s latest there, and neither the native app nor its feed is');
    line(g.text('desktop-v1.3.5', 'LICENSE.electron.txt') === 'licence 41.0.0', 'the earlier app has Electron\'s own notices beside it');
    line(!g.there('native-v1.3.20'), 'a version that is not live is not copied');
    const mark = g.log.length;
    const again = await go(g);
    line(!again && !g.log.slice(mark).some((l) => /^(POST|DELETE|gone|placed)/.test(l)), `a second run sends no file${again && ` (${again})`}`);
    g.live('1.3.20');
    const mark2 = g.log.length;
    const next = await go(g);
    const tail = g.log.slice(mark2);
    const lastFile = tail.filter((l) => l.startsWith('placed')).at(-1);
    line(!next && names(g, '1.3.20') && whole(g) && lastFile === 'placed native-feed/appcast.xml' && tail.findIndex((l) => l.startsWith('published native-v1.3.20')) < tail.indexOf(lastFile), `a new version is published before the feed names it, and the feed moves last${next && ` (${next})`}`);
    g.live('1.3.10');
    const back = await go(g);
    line(!back && names(g, '1.3.10'), `the feed pointed back at an older version here is pointed back there${back && ` (${back})`}`);
    line(!g.log.some((l) => l.startsWith('LEAK')), 'no key is sent on to the address a file is handed over from');
    g.close();
  }
  { // Each thing that can break, on the way from 1.3.10 to 1.3.20: the feed there must stay whole and on 1.3.10.
    const zip = 'ChromaGlass-Native-1.3.20.zip';
    for (const [what, fault, want] of [
      ['a file that does not come down whole', { shortRead: zip }, /did not come down whole/],
      ['a file that arrives changed', { garbles: zip }, /arrived as/],
      ['an upload that breaks off', { breaksOff: zip }, /POST/],
      ['a .zip a signed-out reader cannot fetch', { unreachable: zip }, /signed-out reader/],
      ['a feed whose upload breaks off', { breaksOff: 'appcast.xml' }, /POST/],
    ]) {
      const g = await github();
      await go(g);
      g.live('1.3.20');
      Object.assign(g.faults, fault);
      const why = await go(g);
      line(want.test(why) && names(g, '1.3.10'), `${what} is red, and the feed there still names 1.3.10 (${why || 'nothing said'})`);
      for (const k of Object.keys(fault)) g.faults[k] = null;
      const mended = await go(g);
      line(!mended && names(g, '1.3.20') && whole(g), `and the next run puts it right: ${what}${mended && ` (${mended})`}`);
      g.close();
    }
  }
  { // Keys.
    const g = await github({ runsOut: '2027-01-21 00:00:00 UTC' });
    const bad = await go(g, { writeToken: 'wrong' });
    line(/401 \(Bad credentials\)/.test(bad) && !g.repos[TARGET].length, `a wrong key is said at once, with nothing sent (${bad})`);
    await go(g);
    line(said.some((l) => /^WARN .*runs out in 20 days/.test(l)), 'a key about to run out is said on every run');
    g.close();
    const many = await github({ flaky: true });
    for (let i = 0; i < 130; i++) many.release(TARGET, `tv-${i}`, {});
    many.repos[TARGET].unshift({ id: 1, tag_name: 'native-feed', name: 'feed', draft: false, prerelease: true, assets: [] });
    const deep = await go(many);
    line(!deep && many.repos[TARGET].filter((r) => r.tag_name === 'native-feed').length === 1, `a release past the first hundred is found and not made twice, and one 502 does not end the run${deep && ` (${deep})`}`);
    many.close();
    line(!said.some((l) => l.includes(READ) || l.includes(WRITE)), 'no key is ever printed');
  }
  return out;
}

const MUTANTS = [
  ['the sum of a file that came down is not checked', /if \(sum\(bytes\) !== asset\.digest\) throw[^\n]*\n/, '\n', /does not come down whole/],
  ['the sum of a file that arrived is not checked', /if \(got !== want\) throw[^\n]*\n/, '\n', /arrives changed/],
  ['the old file is deleted before the new one is whole', 'const stale = all', 'if (old) { await drop(old); }\n    const stale = all', /feed whose upload breaks off/],
  ['a file left over from a broken run is not cleared', 'if (stale) await drop(stale);', '', /puts it right: a file that arrives changed/],
  ['the release is made public at once', "name, body, draft: true, make_latest: 'false'", "name, body, draft: false, make_latest: 'false'", /published only with all its files/],
  ['nobody signed out tries the .zip', '  await open(zip);\n', '', /signed-out reader cannot fetch/],
  ['the feed moves before its .dmg', "  await put(to, DMG, await fetchHere(FEED, named(feedHere, DMG)));\n  await put(to, NOTICES, thirdParty);\n  await put(to, 'appcast.xml', feedThere);", "  await put(to, 'appcast.xml', feedThere);\n  await put(to, NOTICES, thirdParty);\n  await put(to, DMG, await fetchHere(FEED, named(feedHere, DMG)));", /feed moves last/],
  ['the feed is copied as it is', ".replaceAll(`${wasHere}/`, `${downloads}/`);\n    if (!text.includes(`url=\"${downloads}/`)) throw new Error('the feed does not name the downloads repository after the rewrite');", ';', /no feed there names this repository|brought up to/],
  ['the native app is made GitHub\'s latest', "{ prerelease: false, make_latest: 'false' });", "{ prerelease: false, make_latest: 'true' });", /GitHub's latest there/],
  ['only the first hundred releases are looked through', 'if (hit || some.length < 100) return', 'return', /past the first hundred/],
  ['an answer that failed once ends the run', "if (method === 'GET' && r.status >= 500 && tries < 4)", 'if (false)', /one 502/],
  ['the key\'s last day is not read', 'if (days < WARN_DAYS)', 'if (false)', /about to run out/],
  ['a file already there is sent again', "if (old?.digest === want) {", 'if (false) {', /second run sends no file/],
];

export async function selftest() {
  let failed = 0;
  const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
  const { bring } = await import('./downloads.mjs');
  for (const [ok, what] of await scenarios(bring)) check(ok, what);

  // The command itself, with no key: a warning while the repository is public, red once it is private.
  const cli = (env) => { const r = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8', env: { PATH: process.env.PATH, READ_TOKEN: READ, ...env } }); return { code: r.status, said: r.stdout + r.stderr }; };
  const pub = cli({ PRIVATE: 'false' }); const priv = cli({ PRIVATE: 'true' });
  check(pub.code === 0 && /::warning::DOWNLOADS_TOKEN is not set/.test(pub.said), `with no key while public it warns and passes (exit ${pub.code})`);
  check(priv.code === 1 && /::error::DOWNLOADS_TOKEN is not set.*will not hear/.test(priv.said), `with no key once private it is red (exit ${priv.code})`);

  // When the release workflow runs it: after anything went live, never after a held release.
  // The condition is GitHub's language and, for these operators, JavaScript's too, so with the
  // two hyphened names spelled as an index it is worked out here as it stands in the file.
  const yml = readFileSync(new URL('../.github/workflows/desktop.yml', import.meta.url), 'utf8');
  const job = yml.slice(yml.indexOf('\n  downloads:\n'));
  const cond = /\n {4}if: \$\{\{ (.+) \}\}\n/.exec(job)?.[1] ?? 'false';
  const runs = (c, { release = 'skipped', native = 'skipped', promote = 'skipped', hold = false, event = 'workflow_dispatch', ref = 'refs/heads/main', stopped = false }) =>
    !!new Function('cancelled', 'github', 'inputs', 'needs', `return ${c.replaceAll('needs.native-release.', "needs['native-release'].")}`)(
      () => stopped, { event_name: event, ref }, { hold_feed: hold }, { release: { result: release }, 'native-release': { result: native }, promote: { result: promote } });
  const CASES = [
    ['a promote', { promote: 'success' }, true],
    ['a promote with the hold box left ticked', { promote: 'success', hold: true }, true],
    ['a native release', { native: 'success' }, true],
    ['an earlier-app release', { release: 'success' }, true],
    ['a held release', { native: 'success', release: 'success', hold: true }, false],
    ['a promote that failed', { promote: 'failure' }, false],
    ['a pull request', { event: 'pull_request', ref: 'refs/pull/1/merge' }, false],
    ['a build with nothing released', {}, false],
    ['a release from a branch', { native: 'success', ref: 'refs/heads/x' }, false],
    ['a cancelled run', { promote: 'success', stopped: true }, false],
  ];
  const wrong = (c) => CASES.filter(([, w, want]) => runs(c, w) !== want).map(([n]) => n);
  check(cond !== 'false' && !wrong(cond).length, `desktop.yml sends what went live and nothing held (${CASES.length} kinds of run)${wrong(cond).map((n) => `; wrong on ${n}`).join('')}`);
  check(wrong(cond.replace('!inputs.hold_feed && ', '')).includes('a held release'), 'refused: a held release is sent');
  check(/\n {4}needs: \[release, native-release, promote\]\n/.test(job) && /run: node scripts\/downloads\.mjs\n/.test(job), 'and it waits for all three jobs that can make something live');

  const text = readFileSync(SCRIPT, 'utf8');
  const dir = mkdtempSync(join(tmpdir(), 'downloads-'));
  try {
    for (const [i, [what, from, to, want]] of MUTANTS.entries()) {
      const made = text.replace(from, () => to);
      const file = join(dir, `mutant-${i}.mjs`);
      writeFileSync(file, made);
      const lines = await scenarios((await import(pathToFileURL(file).href)).bring);
      const red = lines.filter(([ok]) => !ok).map(([, l]) => l);
      const hit = red.find((l) => want.test(l));
      check(made !== text && hit, `refused: ${what}${made === text ? ' (the mutant changed nothing)' : hit ? ` (${hit})` : ` (red instead: ${red.join(' | ') || 'nothing'})`}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(failed ? `\n${failed} failed` : '\nall ok');
  return failed ? 1 : 0;
}
