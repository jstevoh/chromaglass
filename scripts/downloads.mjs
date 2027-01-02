#!/usr/bin/env node
// Brings the public downloads repository up to what is live here (PLAN.md 19ak-96b).
//
// What was missing. Installed Mac apps, the site's download button and a person
// with a link all read `jstevoh/chromaglass-releases`, which holds finished files
// and no source. desktop.yml publishes in this repository, and until now a job in
// that one came to fetch the files every hour, signed out. The day this repository
// is private a signed-out reader gets a 404 here, so that job stops, and no Mac
// would hear of a new version again. So the direction turns round: the release run
// pushes from here, reading with its own token and writing with one that can write
// to the downloads repository and to nothing else (DOWNLOADS_TOKEN, desktop/README.md).
//
// Why not the other way, a key to this repository kept in that one: a leak there
// would hand out the source. A leak of this one lets someone replace a download,
// which is bad, but an installed app takes no .zip that is not signed with a key
// neither repository holds.
//
// It copies a state and not a version: whatever `native-feed` names here, and
// whichever earlier app GitHub calls latest here. So it may be run again after a
// failure, and pointing the feed back at an older version (`promote`) follows the
// same road. A file already there with the same bytes is left alone.
//
// What it holds itself to:
//   - a file is there only if GitHub's SHA-256 of it there is the one it has here;
//   - a release stays a draft until every file of it is there;
//   - the feed moves last, and only once a reader with no token can fetch the .zip
//     it names. An installed copy that reads a feed naming a missing file is told
//     the update failed;
//   - a file that is replaced goes up under another name first and takes the old
//     one's name once it is whole. `gh release upload --clobber` deletes first, so
//     an upload that broke off would leave every installed copy with no feed at all;
//   - no key is printed, nor sent to any address but GitHub's own two.
//
// `npm run downloads -- --selftest` drives all of it against a stand-in GitHub on
// loopback (scripts/downloads-selftest.mjs), with each rule above taken out of a
// copy in turn.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const SOURCE = 'jstevoh/chromaglass';
export const TARGET = 'jstevoh/chromaglass-releases';
const FEED = 'native-feed';
const DMG = 'ChromaGlass-Native-mac-arm64.dmg';
const NOTICES = 'THIRD-PARTY-NOTICES.txt';
const ELECTRON_NOTICES = ['LICENSE.electron.txt', 'LICENSES.chromium.html'];
/** What a file wears while it is going up in place of another. */
const ARRIVING = '.arriving';
/** Days before the key runs out from which each run says so. */
const WARN_DAYS = 45;

const sum = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/** Electron's own notices, which its packed app does not carry: out of Electron's release. */
async function electronNotices(version) {
  const dir = mkdtempSync(join(tmpdir(), 'electron-notices-'));
  try {
    const r = await fetch(`https://github.com/electron/electron/releases/download/v${version}/electron-v${version}-darwin-arm64.zip`);
    if (!r.ok) throw new Error(`Electron ${version}'s release answered ${r.status}`);
    const zip = join(dir, 'electron.zip');
    writeFileSync(zip, Buffer.from(await r.arrayBuffer()));
    return ['LICENSE', 'LICENSES.chromium.html'].map((name) => {
      const out = spawnSync('unzip', ['-p', zip, name], { maxBuffer: 1 << 28 });
      if (out.status !== 0 || !out.stdout.length) throw new Error(`Electron ${version}'s release has no ${name}`);
      return out.stdout;
    });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/**
 * Do it. Resolves to what is live there now; throws on the first thing that is not
 * as it should be, with the feed still naming the version it named before.
 */
export async function bring({
  readToken, writeToken,
  api = 'https://api.github.com', web = 'https://github.com',
  say = console.log, warn = (l) => console.log(`::warning::${l}`),
  notices = electronNotices, pause = 3000, now = Date.now(),
}) {
  /** One question to GitHub. `token` null is a reader who is signed out. */
  const ask = async (token, url, { method = 'GET', accept = 'application/vnd.github+json', body, type, missing = false } = {}) => {
    const headers = { accept, 'x-github-api-version': '2022-11-28', 'user-agent': 'chromaglass-downloads' };
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers['content-type'] = type ?? 'application/json';
    // Asking twice changes nothing, so a read is tried again; a write is not, and the run is.
    for (let tries = 1; ; tries++) {
      let r;
      try { r = await fetch(url, { method, headers, body: body === undefined || type ? body : JSON.stringify(body) }); } catch (e) {
        if (method === 'GET' && tries < 4) { await sleep(pause); continue; }
        throw new Error(`${method} ${url.split('?')[0]}: ${e.cause?.code ?? e.message}`);
      }
      if (r.ok) return r;
      if (missing && r.status === 404) return null;
      if (method === 'GET' && r.status >= 500 && tries < 4) { await sleep(pause); continue; }
      const why = await r.json().then((j) => j.message, () => '');
      throw new Error(`${method} ${url.split('?')[0]} answered ${r.status}${why ? ` (${why})` : ''}`);
    }
  };
  const here = (path) => `${api}/repos/${SOURCE}/${path}`;
  const there = (path) => `${api}/repos/${TARGET}/${path}`;
  const json = async (r) => (r ? r.json() : null);
  const source = (path, opts) => ask(readToken, here(path), opts).then(json);

  const downloads = `${web}/${TARGET}/releases/download`;
  const wasHere = `${web}/${SOURCE}/releases/download`;

  // ── The key first: a wrong one is a plain sentence, and not a failure half way ──
  const mine = await ask(writeToken, there('releases?per_page=1'));
  const runsOut = Date.parse((mine.headers.get('github-authentication-token-expiration') ?? '').replace(' UTC', 'Z').replace(' ', 'T'));
  const days = Math.floor((runsOut - now) / 864e5);
  if (days < WARN_DAYS) warn(`the key that writes to ${TARGET} runs out in ${days} days; make a new one (desktop/README.md, DOWNLOADS_TOKEN)`);

  /** A release there by its tag, a draft too (GitHub's by-tag address does not answer for one). */
  const find = async (tag) => {
    for (let page = 1; ; page++) {
      const some = await ask(writeToken, there(`releases?per_page=100&page=${page}`)).then(json);
      const hit = some.find((r) => r.tag_name === tag);
      if (hit || some.length < 100) return hit ?? null;
    }
  };
  const make = (tag, name, body) => ask(writeToken, there('releases'), {
    method: 'POST', body: { tag_name: tag, target_commitish: 'main', name, body, draft: true, make_latest: 'false' },
  }).then(json);
  const settle = (release, how) => ask(writeToken, there(`releases/${release.id}`), { method: 'PATCH', body: { draft: false, ...how } });
  const drop = (asset) => ask(writeToken, there(`releases/assets/${asset.id}`), { method: 'DELETE' });

  /** The file is on the release there with these bytes, or this throws. */
  const put = async (release, name, bytes) => {
    const want = sum(bytes);
    const assets = async () => (await ask(writeToken, there(`releases/${release.id}/assets?per_page=100`)).then(json));
    let all = await assets();
    const old = all.find((a) => a.name === name);
    if (old?.digest === want) { say(`- ${release.tag_name}/${name} already there`); return; }
    const stale = all.find((a) => a.name === name + ARRIVING);
    if (stale) await drop(stale);
    const up = await ask(writeToken, `${release.upload_url.replace(/\{.*$/, '')}?name=${encodeURIComponent(name + ARRIVING)}`, {
      method: 'POST', body: bytes, type: name.endsWith('.xml') ? 'application/xml' : 'application/octet-stream',
    }).then(json);
    // GitHub works the sum out after the upload has ended, so the first answer can lack it.
    let got = up.digest;
    for (let i = 0; !got && i < 10; i++) {
      await sleep(pause);
      got = (await assets()).find((a) => a.id === up.id)?.digest;
    }
    if (got !== want) throw new Error(`${release.tag_name}/${name} arrived as ${got ?? 'nothing'}, not ${want}`);
    if (old) await drop(old);
    await ask(writeToken, there(`releases/assets/${up.id}`), { method: 'PATCH', body: { name } });
    say(`- ${release.tag_name}/${name} ${want}`);
  };

  /** A file of a release here, whole. */
  const fetchHere = async (tag, asset) => {
    const bytes = Buffer.from(await (await ask(readToken, here(`releases/assets/${asset.id}`), { accept: 'application/octet-stream' })).arrayBuffer());
    if (sum(bytes) !== asset.digest) throw new Error(`${tag}/${asset.name} did not come down whole: ${sum(bytes)}, not ${asset.digest}`);
    return bytes;
  };
  const named = (release, name) => {
    const a = release.assets.find((x) => x.name === name);
    if (!a) throw new Error(`${release.tag_name} has no ${name} here`);
    return a;
  };
  /**
   * The feed names the .zip there and not the one here. The signature in it is over
   * the .zip's bytes, which do not change, so an installed copy still accepts it.
   */
  const retarget = (bytes) => {
    const text = bytes.toString('utf8').replaceAll(`${wasHere}/`, `${downloads}/`);
    if (!text.includes(`url="${downloads}/`)) throw new Error('the feed does not name the downloads repository after the rewrite');
    return Buffer.from(text);
  };
  /** As anyone would fetch it: a few bytes, no token. HEAD is refused behind the redirect, so a range. */
  const open = async (url) => {
    let code;
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { headers: { range: 'bytes=0-99' } }).catch(() => null);
      await r?.arrayBuffer().catch(() => {});
      code = r?.status ?? 'nothing';
      if (code === 206) return;
      await sleep(pause);
    }
    throw new Error(`${url} answered ${code} to a signed-out reader`);
  };

  const thirdParty = Buffer.from(await (await ask(writeToken, there(`contents/${NOTICES}`), { accept: 'application/vnd.github.raw+json' })).arrayBuffer());

  /** One release here, there: its files, then the notices, then no longer a draft. */
  const copy = async (tag, body, how, more = async () => []) => {
    const from = await source(`releases/tags/${tag}`);
    const to = await find(tag) ?? await make(tag, from.name, body(from.name));
    for (const asset of from.assets) {
      if (to.assets?.some((a) => a.name === asset.name && a.digest === asset.digest)) { say(`- ${tag}/${asset.name} already there`); continue; }
      const bytes = await fetchHere(tag, asset);
      await put(to, asset.name, asset.name === 'appcast.xml' ? retarget(bytes) : bytes);
    }
    await put(to, NOTICES, thirdParty);
    for (const [name, bytes] of await more(to)) await put(to, name, bytes);
    await settle(to, how);
    say(`**${tag}** is published in ${TARGET}`);
  };

  // ── The earlier app, whichever is GitHub's latest here ──
  const latest = await source('releases/latest', { missing: true });
  const desktop = latest?.tag_name.startsWith('desktop-v') ? latest.tag_name : null;
  if (desktop) {
    await copy(desktop,
      (title) => `${title} (Apple silicon), the earlier app. Download **ChromaGlass-mac-arm64.dmg**, open it and drag ChromaGlass into Applications.`,
      { prerelease: false, make_latest: 'true' },
      async (to) => {
        if (ELECTRON_NOTICES.every((n) => to.assets?.some((a) => a.name === n))) return [];
        const version = /^ {2}- Electron ([0-9.]+) and Chromium/m.exec(thirdParty.toString('utf8'))?.[1];
        if (!version) throw new Error(`${NOTICES} there names no Electron version`);
        const files = await notices(version);
        return ELECTRON_NOTICES.map((n, i) => [n, files[i]]);
      });
  }

  // ── The native app: its release, then the feed's .dmg, then the feed ──
  const feedHere = await source(`releases/tags/${FEED}`);
  const feed = await fetchHere(FEED, named(feedHere, 'appcast.xml'));
  const version = /<sparkle:version>(\d+\.\d+\.\d+)<\/sparkle:version>/.exec(feed.toString('utf8'))?.[1];
  if (!version) throw new Error('the feed here names no version');
  const tag = `native-v${version}`;
  await copy(tag,
    (title) => `${title} for the Mac (Apple silicon, macOS 26 or newer). Download **${DMG}**, open it and drag ChromaGlass Native into Applications. It finds its own new versions.`,
    { prerelease: false, make_latest: 'false' });

  const feedThere = retarget(feed);
  const zip = /<enclosure url="([^"]+)"/.exec(feedThere.toString('utf8'))?.[1];
  if (!zip?.startsWith(`${downloads}/${tag}/`)) throw new Error(`the feed for ${version} names ${zip}`);
  await open(zip);
  const to = await find(FEED) ?? await make(FEED, 'ChromaGlass Native: update feed', 'The feed that installed copies of ChromaGlass Native read, and the newest download under a name that never changes.');
  await put(to, DMG, await fetchHere(FEED, named(feedHere, DMG)));
  await put(to, NOTICES, thirdParty);
  await put(to, 'appcast.xml', feedThere);
  await settle(to, { prerelease: true, make_latest: 'false' });
  for (const name of ['appcast.xml', DMG]) await open(`${downloads}/${FEED}/${name}`);
  say(`The feed in ${TARGET} names ${version}, and a signed-out reader can fetch it, the .dmg and the .zip`);
  return { version, desktop };
}

async function main() {
  if (process.argv.includes('--selftest')) return (await import('./downloads-selftest.mjs')).selftest();
  const { READ_TOKEN: readToken, DOWNLOADS_TOKEN: writeToken, PRIVATE } = process.env;
  if (!readToken) throw new Error('READ_TOKEN is not set (the run\'s own token)');
  if (!writeToken) {
    const why = `DOWNLOADS_TOKEN is not set in the mac-signing environment (desktop/README.md), so nothing was sent to ${TARGET}`;
    // While this repository is public the hourly job over there still fetches it.
    if (PRIVATE === 'true') throw new Error(`${why}: installed Macs will not hear of this version`);
    console.log(`::warning::${why}; its own hourly job fetches this version while this repository is public`);
    return 0;
  }
  const say = (l) => { console.log(l); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${l}\n`); };
  await bring({ readToken, writeToken, say });
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().then((code) => { process.exitCode = code; }, (e) => { console.log(`::error::${e.message}`); process.exitCode = 1; });
}
