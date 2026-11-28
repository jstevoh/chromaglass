/**
 * Vimeo, beside YouTube (PLAN 44i-2g).
 *
 * What was asked. The owner wants the same films on Vimeo as on YouTube
 * (2026-11-28: YouTube, Vimeo and TikTok drafts before sendreel is
 * released), into the owner's own personal Vimeo account with a ChromaGlass
 * showcase in it. So these are seven more tools on the same server, under
 * the same rules: an upload goes up private unless the owner said otherwise,
 * it resumes after anything that stops it, and the assistant never sees a key.
 *
 * Where every endpoint was read. Vimeo's developer pages draw themselves with
 * script, so a web fetch returns an empty page (tried 2026-11-28). The same
 * reference is published as Vimeo's own OpenAPI file
 * (github.com/vimeo/openapi, api.yaml, version 3.4), and its official Node
 * SDK (@vimeo/vimeo 3.0.3) shows how it uploads; both were read 2026-11-28 and
 * the stand-in in `scripts/youtubeVimeo.mjs` answers as they say:
 *  - every request asks for `application/vnd.vimeo.*+json;version=3.4` (the
 *    SDK's header; without a version Vimeo answers in its newest shape);
 *  - an upload is `POST /me/videos` with `upload.approach: "tus"` and the
 *    size, answered with an `upload_link`; the bytes go there by the tus 1.0.0
 *    protocol (PATCH with `Tus-Resumable`, `Upload-Offset` and
 *    `application/offset+octet-stream`, answered 204 with the new offset; HEAD
 *    says how much has landed). The SDK sends no Authorization header to that
 *    link, and neither does this: the link is its own permission, and the
 *    account's token only ever goes to the API host;
 *  - `privacy.view` is one of anybody, contacts, disable, nobody, password,
 *    unlisted, users; "Vimeo Basic members can't set this value to disable or
 *    unlisted". An upload that names none takes the account's default, which
 *    on a free account is anybody: public. So, as on YouTube, this always
 *    names one, `nobody` (only the owner) unless the assistant passes another;
 *  - `upload.status` and `transcode.status` are complete, error or
 *    in_progress (the older `status` field is deprecated in their favour);
 *  - showcases are still `albums` in the API: `GET/POST /me/albums` (create
 *    needs the `create` scope, privacy anybody, embed_only or password, where
 *    embed_only is, in the file's own words, "Only owner can see album, can be
 *    embedded off-site", the default here) and
 *    `PUT /me/albums/{album}/videos/{video}` (204, the `edit` scope);
 *  - `GET /oauth/verify` names the token's scopes, `DELETE /tokens` revokes it;
 *  - 403 with error_code 4101 or 4102 is an account out of space or quota.
 *
 * The sign-in is a personal access token, not OAuth. Vimeo makes one on the
 * app's page (developer.vimeo.com/apps) for the account that owns the app,
 * with the scopes ticked there, and it does not expire. That suits a server
 * on one person's computer better than a browser round trip, but it means the
 * key arrives by hand, so `vimeo-login` reads it from standard input and
 * nowhere else: the owner presses Vimeo's copy button and runs
 * `pbpaste | node mcp/youtube-mcp.js vimeo-login`, the server checks it
 * against `GET /me`, keeps it in `vimeo.json` readable by the owner alone, and
 * never prints it. A free account must first be granted upload access for the
 * app (a request Vimeo reviews by hand, up to five business days); until then
 * the token page does not offer the `upload` scope, and `vimeo_upload` says so
 * before it sends anything.
 *
 * Its folder sits beside YouTube's (`~/.config/sendreel/vimeo`, or
 * `~/.chromaglass/vimeo` beside the owner's old folder, or `SENDREEL_VIMEO_DIR`),
 * as `settings.js` planned for each site.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { open } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import { env } from './settings.js';

export const VIMEO_PRIVACY = ['nobody', 'unlisted', 'anybody'];
export const SHOWCASE_PRIVACY = ['embed_only', 'anybody'];
/* What a token for this server should carry: public and private to read the account's videos, upload,
   edit (a video's words, privacy, and putting it in a showcase) and create (a new showcase). */
export const VIMEO_SCOPES = ['public', 'private', 'upload', 'edit', 'create'];
const ACCEPT = 'application/vnd.vimeo.*+json;version=3.4';
const TUS = '1.0.0';
const TOKEN_PAGE = 'https://developer.vimeo.com/apps';

export const vimeoDir = (youtubeDir) => env('VIMEO_DIR') ?? join(dirname(youtubeDir), 'vimeo');

/* Where Vimeo is. The check's stand-in may replace it, on this machine's loopback alone, for the
   same reason as Google's: the override is sent the owner's token. */
export function vimeoBase() {
  const o = env('VIMEO');
  if (!o) return 'https://api.vimeo.com';
  const u = new URL(o);
  if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1') throw new Error(`The VIMEO override may only name a stand-in on http://127.0.0.1, not ${u.origin}`);
  return o.replace(/\/$/, '');
}

/* A video or showcase named the ways a person or Vimeo names it (12345, /videos/12345,
   https://vimeo.com/12345/abcdef, /users/1/albums/678, https://vimeo.com/showcase/678), always down
   to its number: the number is put into a request's path, so anything else is refused here. */
export function videoId(raw) {
  const m = /^(?:https?:\/\/(?:www\.)?vimeo\.com\/(?:manage\/videos\/)?|\/videos\/)?(\d+)(?:[/?#][\w\-/?#=&]*)?$/.exec(String(raw ?? '').trim());
  if (!m) throw new Error(`A Vimeo video is its number or its link (https://vimeo.com/12345), not ${JSON.stringify(String(raw ?? ''))}.`);
  return m[1];
}
export function showcaseId(raw) {
  const m = /^(?:https?:\/\/(?:www\.)?vimeo\.com\/(?:showcase|album)\/|\/(?:users\/\d+|me)\/albums\/|\/albums\/)?(\d+)\/?$/.exec(String(raw ?? '').trim());
  if (!m) throw new Error(`A showcase is its number or its link (https://vimeo.com/showcase/678), not ${JSON.stringify(String(raw ?? ''))}.`);
  return m[1];
}
/* The upload link is a permission of its own, and the film goes wherever it points, so it must be
   Vimeo's: https on vimeo.com or a host under it (the tus servers are named like
   us-files.tus.vimeo.com), or, under the check, the stand-in's own origin and nothing else. */
export function uploadLinkOk(link, base) {
  try {
    const u = new URL(link);
    if (!base.startsWith('https:')) return u.origin === new URL(base).origin;
    return u.protocol === 'https:' && !u.username && !u.password && (u.hostname === 'vimeo.com' || u.hostname.endsWith('.vimeo.com'));
  } catch { return false; }
}
const lastNumber = (uri) => /(\d+)\/?$/.exec(String(uri ?? ''))?.[1] ?? null;
const gb = (n) => (Number.isFinite(n) ? Math.round((n / 1024 ** 3) * 100) / 100 : null);

/*
  deps: { youtubeDir, run (how to call this server, for the words), uploadable (the server's file guard),
  kinds (the video file kinds), log }. One per server process; `running` is its uploads in flight.
*/
export function makeVimeo({ youtubeDir, run, uploadable, kinds, log }) {
  const DIR = vimeoDir(youtubeDir);
  const KEY = join(DIR, 'vimeo.json');
  const JOBS = join(DIR, 'uploads.json');
  const BASE = vimeoBase();
  /* Vimeo takes a tus piece of any size; the SDK sends the whole file in one. 32 MiB pieces lose at most
     seconds to a dropped connection on a home line. The check sets them small. */
  const CHUNK = Number(env('VIMEO_CHUNK') ?? 32 * 1024 * 1024);
  const WAIT_MS = Number(env('WAIT_MS') ?? 45_000);
  const BACKOFF_MS = Number(env('BACKOFF_MS') ?? 1_000);
  const PUT_MS = Number(env('PUT_MS') ?? 120_000);
  /* Vimeo's own advice on 429 is to wait for X-RateLimit-Reset; never longer than a minute here, so a
     tool call still answers inside a client's patience. */
  const RATE_MS = Number(env('VIMEO_RATE_MS') ?? 60_000);
  const TRIES = 8;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const running = new Map();
  const OFF = `Vimeo is not signed in. Make a personal access token on ${TOKEN_PAGE} (the sendreel app, scopes ${VIMEO_SCOPES.join(' ')}), press its copy button, then run: pbpaste | ${run} vimeo-login`;

  function writePrivate(file, text) {
    mkdirSync(DIR, { recursive: true, mode: 0o700 });
    chmodSync(DIR, 0o700);
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, text, { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, file);
  }
  let key = null;
  function loadKey() {
    if (!key && existsSync(KEY)) {
      try { key = JSON.parse(readFileSync(KEY, 'utf8')); } catch { throw new Error(`${KEY} is not valid JSON: run vimeo-login again.`); }
    }
    return key;
  }
  /* Refused before any request when the saved token's own list lacks the scope: Vimeo's 403 would say
     the same thing later and less clearly, and an upload would have been half begun. */
  function need(scope) {
    const k = loadKey();
    if (!k?.access_token) throw new Error(OFF);
    if (Array.isArray(k.scopes) && !k.scopes.includes(scope)) {
      const why = scope === 'upload' ? ' If the app\'s upload access is still in review, Vimeo does not offer that scope yet: wait for its mail, then make a new token.' : '';
      throw new Error(`The saved Vimeo token has no "${scope}" scope. Make a new one on ${TOKEN_PAGE} with ${VIMEO_SCOPES.join(' ')} ticked and run: pbpaste | ${run} vimeo-login.${why}`);
    }
  }

  function words(status, j) {
    const said = j?.developer_message || j?.error || '';
    if (status === 401) return `Vimeo no longer accepts the saved token (${said}). Make a new one on ${TOKEN_PAGE} and run: pbpaste | ${run} vimeo-login`;
    if (j?.error_code === 4101 || j?.error_code === 4102) return `The Vimeo account is out of upload ${j.error_code === 4101 ? 'space' : 'quota'}: ${said}`;
    if (status === 429) return 'Vimeo says too many requests, still after waiting: try again in a minute.';
    return `Vimeo refused (${status}): ${said}`;
  }
  async function ask(method, path, { body, query, token } = {}) {
    const t = token ?? loadKey()?.access_token;
    if (!t) throw new Error(OFF);
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, String(v));
    for (let attempt = 0; ; attempt++) {
      const r = await fetch(url, { method, headers: { authorization: `bearer ${t}`, accept: ACCEPT, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
      if (r.status === 429 && attempt < 2) {
        const reset = Date.parse(r.headers.get('x-ratelimit-reset') ?? '');
        await sleep(Math.min(Math.max(Number.isFinite(reset) ? reset - Date.now() : RATE_MS, 100), RATE_MS));
        continue;
      }
      const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(words(r.status, j));
      return j;
    }
  }

  // ── Uploads ──────────────────────────────────────────────────────────

  const readJobs = () => { try { return JSON.parse(readFileSync(JOBS, 'utf8')).jobs ?? []; } catch { return []; } };
  const saveJob = (job) => {
    const jobs = readJobs();
    const i = jobs.findIndex((j) => j.id === job.id);
    if (i < 0) jobs.push(job); else jobs[i] = job;
    writePrivate(JOBS, JSON.stringify({ jobs }, null, 2));
  };
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  const busyElsewhere = (j) => j.pid && j.pid !== process.pid && alive(j.pid) && Date.now() - (j.beat ?? 0) < 120_000;
  const linkOk = (link) => uploadLinkOk(link, BASE);

  function view(j) {
    const pct = j.size ? Math.floor((100 * (j.sent ?? 0)) / j.size) : 0;
    const state = j.state === 'uploading' && !running.has(j.id) && !busyElsewhere(j) ? 'stopped (ask vimeo_upload again with the same file and title to resume)' : j.state;
    return {
      job: j.id, state, file: j.file, title: j.title, privacy: j.privacy, sent: `${pct}%`, video_id: j.video, link: j.link,
      ...(j.showcase ? { showcase: j.showcase, in_showcase: Boolean(j.inShowcase) } : {}),
      ...(j.error ? { error: j.error } : {}),
      ...(j.state === 'done' ? { next: 'Vimeo transcodes it for a few minutes: vimeo_status with the video_id says when it plays.' } : {}),
      ...(j.state === 'uploading' ? { next: 'Still going: vimeo_status with this job says how far.' } : {}),
    };
  }

  /* Where the upload stopped, by Vimeo's count: a number, null when the line is down, a throw when
     Vimeo has forgotten the upload (a link lasts about a day). */
  async function landed(job) {
    let r;
    try { r = await fetch(job.uploadLink, { method: 'HEAD', headers: { 'tus-resumable': TUS }, signal: AbortSignal.timeout(PUT_MS) }); } catch { return null; }
    if (r.status === 404 || r.status === 410) throw Object.assign(new Error(`Vimeo has forgotten this upload (its link lasts about a day). Ask vimeo_upload again with again: true to start over; the empty video ${job.link} can be deleted on vimeo.com.`), { expired: true });
    const n = Number(r.headers.get('upload-offset'));
    return r.ok && Number.isFinite(n) ? n : null;
  }

  async function send(job, onProgress) {
    const fh = await open(job.file, 'r');
    try {
      if (job.state !== 'uploaded') {
        let at = null; let fails = 0;
        const failed = async (why) => {
          if (++fails > TRIES) throw new Error(`The upload stopped after ${TRIES} tries (${why}); ask vimeo_upload again with the same file and title to resume.`);
          await sleep(BACKOFF_MS * 2 ** Math.min(fails - 1, 5));
          at = null;
        };
        for (;;) {
          if (at === null) {
            const h = await landed(job);
            if (h === null) { await failed('Vimeo could not be reached'); continue; }
            at = h;
          }
          if (at >= job.size) break;
          const n = Math.min(CHUNK, job.size - at);
          const buf = Buffer.alloc(n);
          await fh.read(buf, 0, n, at);
          let r = null;
          try { r = await fetch(job.uploadLink, { method: 'PATCH', headers: { 'tus-resumable': TUS, 'upload-offset': String(at), 'content-type': 'application/offset+octet-stream' }, body: buf, signal: AbortSignal.timeout(PUT_MS) }); } catch { /* a drop: ask where it stopped */ }
          if (r && r.status === 204) {
            const next = Number(r.headers.get('upload-offset'));
            if (!(next > at)) { await failed('Vimeo took none of the piece'); continue; }
            at = next; fails = 0;
            Object.assign(job, { sent: at, beat: Date.now(), pid: process.pid });
            saveJob(job);
            onProgress?.(at, job.size);
            continue;
          }
          if (r && (r.status === 404 || r.status === 410)) await landed(job); // throws the words when it is gone
          if (r && r.status >= 400 && r.status < 500 && r.status !== 409 && r.status !== 429) throw new Error(`Vimeo's upload server refused a piece (${r.status}).`);
          await failed(r ? `Vimeo answered ${r.status}` : 'the connection dropped');
        }
        Object.assign(job, { sent: job.size, state: 'uploaded' });
        saveJob(job);
      }
      if (job.showcase && !job.inShowcase) {
        await ask('PUT', `/me/albums/${job.showcase}/videos/${job.video}`);
        job.inShowcase = true;
      }
      Object.assign(job, { state: 'done', finished: new Date().toISOString() });
      delete job.error;
    } catch (e) {
      job.state = e.expired ? 'expired' : job.state === 'uploaded' ? 'uploaded' : 'uploading';
      job.error = String(e?.message ?? e);
      log(`vimeo ${job.id}: ${job.error}`);
    } finally {
      await fh.close();
      saveJob(job);
    }
    return job;
  }

  async function upload(a, onProgress) {
    need('upload');
    const { path } = uploadable(a.file, kinds, 'A video');
    const title = String(a.title ?? '').trim() || basename(path, extname(path));
    const privacy = a.privacy ?? 'nobody';
    if (!VIMEO_PRIVACY.includes(privacy)) throw new Error(`privacy is one of ${VIMEO_PRIVACY.join(', ')}.`);
    const showcase = a.showcase_id === undefined ? null : showcaseId(a.showcase_id);
    const st = statSync(path);
    if (!st.size) throw new Error(`${path} is empty.`);
    const same = (j) => j.file === path && j.title === title && j.size === st.size && j.mtimeMs === st.mtimeMs;
    const jobs = readJobs();
    const done = jobs.find((j) => same(j) && j.state === 'done');
    if (done && !a.again) throw new Error(`${path} is already on Vimeo as "${title}": ${done.link}. Pass again: true only for a second copy.`);
    let job = a.again ? null : jobs.find((j) => same(j) && j.state !== 'done' && j.state !== 'expired');
    if (job && busyElsewhere(job)) throw new Error(`${path} is uploading in another session (${view(job).sent}); vimeo_status says how far.`);
    if (!job) {
      const v = await ask('POST', '/me/videos', {
        query: { fields: 'uri,name,link,upload' },
        body: { name: title, ...(a.description ? { description: String(a.description) } : {}), privacy: { view: privacy }, upload: { approach: 'tus', size: String(st.size) } },
      });
      if (v.upload?.approach !== 'tus' || !v.upload?.upload_link) throw new Error('Vimeo did not hand back a tus upload link; nothing was sent.');
      if (!linkOk(v.upload.upload_link)) throw new Error(`Vimeo's answer named an upload link that is not Vimeo's (${new URL(v.upload.upload_link).origin}); nothing was sent.`);
      job = { id: `v${Date.now().toString(36)}`, file: path, title, size: st.size, mtimeMs: st.mtimeMs, privacy, video: lastNumber(v.uri), link: v.link, uploadLink: v.upload.upload_link, sent: 0, state: 'uploading', created: new Date().toISOString() };
      saveJob(job);
    }
    if (showcase) job.showcase = showcase;
    delete job.error;
    job.state = job.state === 'uploaded' ? 'uploaded' : 'uploading';
    const p = running.get(job.id) ?? send(job, onProgress).finally(() => running.delete(job.id));
    running.set(job.id, p);
    const out = await Promise.race([p, sleep(WAIT_MS).then(() => null)]);
    if (out && out.state !== 'done') throw new Error(out.error ?? `The upload is ${out.state}.`);
    return view(out ?? job);
  }

  // ── The rest ─────────────────────────────────────────────────────────

  async function account() {
    need('public');
    const me = await ask('GET', '/me', { query: { fields: 'uri,name,link,account,upload_quota' } });
    const q = me.upload_quota ?? {};
    const scopes = loadKey().scopes ?? [];
    return {
      name: me.name, link: me.link, account: me.account,
      space_gb: q.space ? { free: gb(q.space.free), max: gb(q.space.max), used: gb(q.space.used) } : 'not shown (Vimeo shows it only once the app has upload access)',
      ...(q.periodic?.max ? { this_period_gb: { free: gb(q.periodic.free), max: gb(q.periodic.max), resets: q.periodic.reset_date } } : {}),
      scopes, missing: VIMEO_SCOPES.filter((s) => !scopes.includes(s)),
    };
  }

  async function status(a) {
    if (a.video_id === undefined) {
      const jobs = readJobs().filter((j) => !a.job || j.id === a.job);
      const shown = a.job ? jobs : jobs.filter((j, i) => j.state !== 'done' || i >= jobs.length - 10);
      return shown.length ? shown.map(view) : 'No Vimeo uploads yet.';
    }
    need('public');
    const id = videoId(a.video_id);
    const v = await ask('GET', `/videos/${id}`, { query: { fields: 'uri,name,link,privacy.view,upload.status,transcode.status' } });
    return { video_id: id, title: v.name, link: v.link, privacy: v.privacy?.view, upload: v.upload?.status, transcode: v.transcode?.status, plays: v.transcode?.status === 'complete' };
  }

  async function update(a) {
    need('edit');
    const id = videoId(a.video_id);
    const body = {};
    if (a.title !== undefined) body.name = String(a.title);
    if (a.description !== undefined) body.description = String(a.description);
    if (a.privacy !== undefined) {
      if (!VIMEO_PRIVACY.includes(a.privacy)) throw new Error(`privacy is one of ${VIMEO_PRIVACY.join(', ')}.`);
      body.privacy = { view: a.privacy };
    }
    if (!Object.keys(body).length) throw new Error('Name what to change: title, description or privacy.');
    const v = await ask('PATCH', `/videos/${id}`, { query: { fields: 'uri,name,link,privacy.view' }, body });
    return { video_id: id, title: v.name, link: v.link, privacy: v.privacy?.view };
  }

  async function showcases() {
    need('public');
    const r = await ask('GET', '/me/albums', { query: { per_page: 100, fields: 'uri,name,link,privacy.view,metadata.connections.videos.total' } });
    return {
      showcases: (r.data ?? []).map((s) => ({ showcase_id: lastNumber(s.uri), name: s.name, link: s.link, privacy: s.privacy?.view, videos: s.metadata?.connections?.videos?.total })),
      more: Boolean(r.paging?.next),
    };
  }

  async function createShowcase(a) {
    need('create');
    const name = String(a.name ?? '').trim();
    if (!name) throw new Error('A showcase needs a name.');
    const privacy = a.privacy ?? 'embed_only';
    if (!SHOWCASE_PRIVACY.includes(privacy)) throw new Error(`privacy is one of ${SHOWCASE_PRIVACY.join(', ')}.`);
    const s = await ask('POST', '/me/albums', { query: { fields: 'uri,name,link,privacy.view' }, body: { name, ...(a.description ? { description: String(a.description) } : {}), privacy } });
    return { showcase_id: lastNumber(s.uri), name: s.name, link: s.link, privacy: s.privacy?.view };
  }

  async function addToShowcase(a) {
    need('edit');
    const v = videoId(a.video_id); const s = showcaseId(a.showcase_id);
    await ask('PUT', `/me/albums/${s}/videos/${v}`);
    return `video ${v} is in showcase ${s}`;
  }

  async function call(name, a, onProgress) {
    switch (name) {
      case 'vimeo_account': return account();
      case 'vimeo_upload': return upload(a, onProgress);
      case 'vimeo_status': return status(a);
      case 'vimeo_update': return update(a);
      case 'vimeo_showcases': return showcases();
      case 'vimeo_create_showcase': return createShowcase(a);
      case 'vimeo_add_to_showcase': return addToShowcase(a);
      default: throw new Error(`No such tool: ${name}`);
    }
  }

  /* `vimeo-login`: the token arrives on standard input and is never printed, nor any part of it. */
  async function login(raw) {
    const t = String(raw ?? '').trim();
    if (!t) throw new Error(`No token arrived. Press Vimeo's copy button on the token, then run: pbpaste | ${run} vimeo-login`);
    if (!/^[A-Za-z0-9_-]{16,256}$/.test(t)) throw new Error('What arrived is not a Vimeo token (one line of letters and digits); nothing was saved. Copy the token again with Vimeo\'s copy button.');
    const v = await ask('GET', '/oauth/verify', { token: t });
    const me = await ask('GET', '/me', { token: t, query: { fields: 'uri,name,link,account' } });
    const scopes = String(v.scope ?? '').split(/\s+/).filter(Boolean);
    key = { access_token: t, scopes, user: { uri: me.uri, name: me.name, link: me.link }, account: me.account, saved: new Date().toISOString() };
    writePrivate(KEY, JSON.stringify(key, null, 2));
    const missing = VIMEO_SCOPES.filter((s) => !scopes.includes(s));
    return `Signed in to Vimeo as ${me.name} (${me.link}, ${me.account} account); kept in ${KEY}.${missing.length ? ` This token lacks ${missing.join(', ')}: ${missing.includes('upload') ? 'uploads stay off until a token with upload is saved' : 'those tools stay off'}.` : ''} Clear the clipboard now (on a Mac: pbcopy < /dev/null).`;
  }

  async function logout() {
    if (!loadKey()) return 'Vimeo was not signed in.';
    let revoked = true;
    try { await ask('DELETE', '/tokens'); } catch (e) { revoked = false; log(`vimeo: revoking the token: ${e.message}`); }
    unlinkSync(KEY); key = null;
    return revoked ? 'Signed out of Vimeo; the token is revoked and forgotten.' : `Forgotten here, but Vimeo did not confirm revoking the token: remove it on ${TOKEN_PAGE} (the sendreel app, its generated tokens).`;
  }

  /* One line of `setup`: optional, so off is never a TODO; a saved token Vimeo refuses is. */
  async function setupLine() {
    const k = (() => { try { return loadKey(); } catch { return { broken: true }; } })();
    if (!k?.access_token) return { ok: true, what: 'Vimeo', detail: `optional, off: make a token on ${TOKEN_PAGE} (scopes ${VIMEO_SCOPES.join(' ')}), press its copy button, then "pbpaste | ${run} vimeo-login"` };
    try {
      const v = await ask('GET', '/oauth/verify');
      const scopes = String(v.scope ?? '').split(/\s+/).filter(Boolean);
      const missing = VIMEO_SCOPES.filter((s) => !scopes.includes(s));
      return { ok: true, what: 'Vimeo', detail: `on as ${k.user?.name ?? '?'} (${k.user?.link ?? ''})${missing.length ? `; the token lacks ${missing.join(', ')}` : ''}` };
    } catch (e) { return { ok: false, what: 'Vimeo', fix: e.message }; }
  }

  return { call, login, logout, setupLine, running: () => [...running.values()] };
}

const str = { type: 'string' };
export const VIMEO_TOOLS = [
  {
    name: 'vimeo_account',
    description: 'The Vimeo account the saved token signs in to (after vimeo-login): its name, link, plan, upload space left in GB, and which of the token\'s scopes are missing.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'vimeo_upload',
    description: 'Upload a film to Vimeo, resumably, ONLY ME (privacy nobody) unless privacy says otherwise; showcase_id also puts it in a showcase once it is up. Answers within about 45 seconds; a long film answers "uploading" and carries on (vimeo_status). Asking again with the same file and title resumes; a film already up is refused unless again: true.',
    inputSchema: {
      type: 'object', required: ['file'],
      properties: {
        file: { ...str, description: 'Full path to the video file on this computer.' },
        title: { ...str, description: 'The title on Vimeo; the file name when left out.' },
        description: str,
        privacy: { type: 'string', enum: VIMEO_PRIVACY, description: 'nobody (only me, the default), unlisted (anyone with the link; Vimeo refuses it on Basic plans) or anybody (public). Only another value than nobody when the owner asked for it.' },
        showcase_id: { ...str, description: 'A showcase from vimeo_showcases to add the film to.' },
        again: { type: 'boolean', description: 'Upload a second copy of a film already up.' },
      },
    },
  },
  {
    name: 'vimeo_status',
    description: 'With video_id: whether Vimeo has the whole file and has finished transcoding it (plays: true once it can be watched). Without: this computer\'s Vimeo uploads, the unfinished ones and the last ten (job narrows to one).',
    inputSchema: { type: 'object', properties: { video_id: { ...str, description: 'The number or the vimeo.com link.' }, job: str } },
  },
  {
    name: 'vimeo_update',
    description: 'Change a Vimeo video\'s title, description or privacy; only what is named changes. Privacy other than nobody only when the owner said so.',
    inputSchema: { type: 'object', required: ['video_id'], properties: { video_id: str, title: str, description: str, privacy: { type: 'string', enum: VIMEO_PRIVACY } } },
  },
  {
    name: 'vimeo_showcases',
    description: 'The account\'s showcases (Vimeo\'s collections of videos, "albums" in its API): id, name, link, privacy, how many videos.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'vimeo_create_showcase',
    description: 'Make a showcase. privacy embed_only (only the owner sees its page, the default) or anybody (a public page). Needs the token\'s create scope.',
    inputSchema: { type: 'object', required: ['name'], properties: { name: str, description: str, privacy: { type: 'string', enum: SHOWCASE_PRIVACY } } },
  },
  {
    name: 'vimeo_add_to_showcase',
    description: 'Put a video that is already up into a showcase.',
    inputSchema: { type: 'object', required: ['video_id', 'showcase_id'], properties: { video_id: str, showcase_id: str } },
  },
];
