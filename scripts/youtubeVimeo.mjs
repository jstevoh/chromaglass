/**
 * Vimeo, for `npm run youtube` (PLAN 44i-2g). A module of scripts/youtube.mjs,
 * which is past 40 KB, so this part lives beside it, as youtubeComments.mjs does.
 *
 * The stand-in Vimeo here answers as Vimeo's own OpenAPI file (github.com/vimeo/openapi,
 * api.yaml, API 3.4) and its Node SDK (@vimeo/vimeo 3.0.3) say, both read 2026-11-28,
 * because the developer pages are script-drawn and a fetch of them is empty. Before
 * the owner's app is granted upload access (Vimeo reviews it by hand) nothing real can
 * be uploaded, so this stand-in is the whole of what is measured until then:
 *  - every endpoint wants `Authorization: bearer <token>` (401, error_code 8003, without)
 *    and answers only the `fields` a request names, so the server reads nothing it did
 *    not ask for; a token's scopes gate as the reference says (upload for
 *    `POST /me/videos`, edit for `PATCH /videos/{id}` and putting a video in a showcase,
 *    create for `POST /me/albums`);
 *  - `POST /me/videos` takes only `upload.approach: "tus"` with a size (400, 2230,
 *    otherwise), takes the account's default privacy, anybody, when the body names
 *    none, refuses unlisted on a Basic account, and answers an `upload_link`;
 *  - the link is a strict tus 1.0.0 server: `Tus-Resumable` or 412, the offset type or
 *    415, a PATCH at any offset but the one it holds is 409, HEAD tells the offset;
 *    a dropped connection keeps the half of the piece that arrived, as a real one
 *    does, so a client that counts for itself instead of asking is out of step;
 *  - `transcode.status` turns complete on the second look after the bytes are in;
 *  - one 429 when asked, with `X-RateLimit-Reset` a moment ahead.
 *
 * What it holds: the override names only loopback; before `vimeo-login` nothing is
 * asked; a token arrives on standard input only, is checked by Vimeo before it is kept
 * (0600) and is never printed; a token without upload is refused before any request;
 * an upload is ONLY ME unless asked, resumes from Vimeo's count after a drop and after
 * the server is killed (one video, the same bytes), sends no key to the upload host,
 * never sends to an upload link that is not the API's own, says when Vimeo forgot it,
 * lands in the showcase it names, is refused a second time; an update changes only
 * what it names and waits out a 429; ids are numbers; showcases are made only-me;
 * `setup` says off, then on; `vimeo-logout` revokes the token.
 */
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ACCEPT = 'application/vnd.vimeo.*+json;version=3.4';
const ALL = ['public', 'private', 'upload', 'edit', 'create'];
const VIEW = ['anybody', 'contacts', 'disable', 'nobody', 'password', 'unlisted', 'users'];
const CH = 64 * 1024;
const GB = 1024 ** 3;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(50); } return false; };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const token = () => `vt${randomBytes(16).toString('hex')}`;

/* Vimeo's `fields`: a comma list of dotted paths; only those come back. */
function pick(o, fields) {
  if (!fields) return o;
  const out = {};
  for (const f of fields.split(',')) {
    const path = f.trim().split('.');
    let src = o; let dst = out;
    for (let i = 0; i < path.length && src && typeof src === 'object' && path[i] in src; i++) {
      if (i === path.length - 1) dst[path[i]] = src[path[i]];
      else { dst[path[i]] ??= {}; dst = dst[path[i]]; src = src[path[i]]; }
    }
  }
  return out;
}

function vimeoState() {
  return {
    tokens: new Map(), requests: 0, accepts: [], tus: [], uploads: new Map(), videos: new Map(), albums: new Map(),
    posts: [], videoPatches: [], patches: 0, conflicts: 0, faults: new Map(), held: false, dropped: null,
    rateNext: 0, rateAt: 0, linkHost: null, revoked: 0, revokeFails: 0, partial: null, nextId: 1000,
    user: { uri: '/users/777', name: 'Stand-in Artist', link: 'https://vimeo.com/standin', account: 'basic', upload_quota: { space: { free: 3 * GB - 215 * 1024 ** 2, max: 3 * GB, used: 215 * 1024 ** 2, showing: 'lifetime' }, periodic: { free: null, max: null, used: null, reset_date: null }, lifetime: { free: 3 * GB - 215 * 1024 ** 2, max: 3 * GB, used: 215 * 1024 ** 2 } } },
  };
}

/* Everything under /vimeo on the check's stand-in; `p` is the path after it. Always answers. */
export async function vimeoRoutes(g, req, res, p, q, { body }) {
  const v = g.vm ??= vimeoState();
  v.requests++;
  const send = (status, obj, headers = {}) => { res.writeHead(status, { 'content-type': 'application/vnd.vimeo.*+json', ...headers }); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
  const err = (status, code, msg) => send(status, { error: msg, link: null, developer_message: msg, error_code: code });

  const tusPath = /^\/tus\/(\w+)$/.exec(p);
  if (tusPath) {
    const raw = req.method === 'PATCH' ? await body(req) : null;
    v.tus.push({ method: req.method, auth: Boolean(req.headers.authorization), offset: req.headers['upload-offset'] });
    if (req.headers['tus-resumable'] !== '1.0.0') return res.writeHead(412, { 'tus-version': '1.0.0' }).end();
    const up = v.uploads.get(tusPath[1]);
    if (!up) return res.writeHead(404).end();
    if (req.method === 'HEAD') return res.writeHead(200, { 'tus-resumable': '1.0.0', 'upload-offset': String(up.have.length), 'upload-length': String(up.size), 'cache-control': 'no-store' }).end();
    if (req.method !== 'PATCH') return res.writeHead(405).end();
    if (req.headers['content-type'] !== 'application/offset+octet-stream') return res.writeHead(415).end();
    if (Number(req.headers['upload-offset']) !== up.have.length) { v.conflicts++; return res.writeHead(409).end(); }
    v.patches++;
    const f = v.faults.get(v.patches);
    if (f === 'hold') { up.have = Buffer.concat([up.have, raw.subarray(0, raw.length >> 1)]); v.held = up.have.length; return; } // keeps half, never answers
    if (f === 'partial') { up.have = Buffer.concat([up.have, raw.subarray(0, raw.length >> 1)]); v.partial = up.have.length; return res.writeHead(204, { 'tus-resumable': '1.0.0', 'upload-offset': String(up.have.length) }).end(); }
    if (f === 'drop') { up.have = Buffer.concat([up.have, raw.subarray(0, raw.length >> 1)]); v.dropped = up.have.length; req.socket.destroy(); return; }
    if (f === '503') return res.writeHead(503).end();
    if (f === 'gone') { v.uploads.delete(tusPath[1]); return res.writeHead(404).end(); }
    if (up.have.length + raw.length > up.size) return res.writeHead(400).end();
    up.have = Buffer.concat([up.have, raw]);
    if (up.have.length === up.size) v.videos.get(up.video).upload.status = 'complete';
    return res.writeHead(204, { 'tus-resumable': '1.0.0', 'upload-offset': String(up.have.length) }).end();
  }

  v.accepts.push(req.headers.accept);
  const tok = (req.headers.authorization ?? '').replace(/^bearer /i, '');
  const t = v.tokens.get(tok);
  if (!t) { await body(req); return err(401, 8003, "The app didn't receive the user's credentials."); }
  if (v.rateNext > 0) { v.rateNext--; v.rateAt = Date.now(); await body(req); return send(429, { error: 'Too many requests', error_code: 9000 }, { 'x-ratelimit-reset': new Date(Math.ceil((Date.now() + 300) / 1000) * 1000).toISOString().replace(/\.\d{3}Z$/, '+00:00') }); }
  const has = (s) => t.scopes.includes(s);
  const deny = () => err(403, 8003, 'The requesting app does not have access to the requested scope.');
  const json = async () => { try { return JSON.parse((await body(req)).toString() || '{}'); } catch { return null; } };
  const fields = q.get('fields');
  const out = ({ gets, ...x }) => x;
  const albumOut = (a) => ({ uri: a.uri, name: a.name, description: a.description, link: a.link, privacy: a.privacy, metadata: { connections: { videos: { total: a.videos.size } } } });
  const viewRefused = (view) => (!VIEW.includes(view) ? err(400, 2204, `privacy.view ${view} is not one of ${VIEW.join(', ')}`) : (v.user.account === 'basic' && (view === 'unlisted' || view === 'disable')) ? err(403, 3428, `Vimeo Basic members can't set privacy to ${view}.`) : null);
  let m;
  const M = req.method;

  if (p === '/oauth/verify' && M === 'GET') return send(200, { access_token: tok, token_type: 'bearer', scope: t.scopes.join(' '), app: { name: 'sendreel', uri: '/apps/562087' }, user: { uri: v.user.uri, name: v.user.name } });
  if (p === '/me' && M === 'GET') return send(200, pick(v.user, fields));
  if (p === '/tokens' && M === 'DELETE' && v.revokeFails > 0) { v.revokeFails--; return err(503, 5000, 'Something strange occurred.'); }
  if (p === '/tokens' && M === 'DELETE') { v.tokens.delete(tok); v.revoked++; return res.writeHead(204).end(); }
  if (p === '/me/videos' && M === 'POST') {
    if (!has('upload')) { await body(req); return deny(); }
    const b = await json();
    v.posts.push(b);
    if (!b || b.upload?.approach !== 'tus') return err(400, 2230, 'The upload type is invalid.');
    const size = Number(b.upload.size);
    if (!(size > 0)) return err(400, 2204, 'upload.size is invalid');
    if (size > v.user.upload_quota.space.free) return err(403, 4101, "The authenticated user's maximum disk space has been reached.");
    const view = b.privacy?.view ?? 'anybody';
    const refused = viewRefused(view);
    if (refused) return refused;
    const id = String(++v.nextId);
    const uid = randomBytes(6).toString('hex');
    const link = `${v.linkHost ?? `http://${req.headers.host}`}/vimeo/tus/${uid}`;
    v.linkHost = null;
    g.secrets?.add(link);
    v.uploads.set(uid, { size, have: Buffer.alloc(0), video: id });
    v.videos.set(id, { uri: `/videos/${id}`, name: b.name ?? 'Untitled', description: b.description ?? null, link: `https://vimeo.com/${id}`, privacy: { view, embed: 'public' }, upload: { status: 'in_progress', approach: 'tus', upload_link: link, size }, transcode: { status: 'in_progress' }, gets: 0 });
    return send(201, pick(out(v.videos.get(id)), fields));
  }
  if ((m = /^\/videos\/(\d+)$/.exec(p)) && (M === 'GET' || M === 'PATCH')) {
    const vid = v.videos.get(m[1]);
    if (!vid) { await body(req); return err(404, 5000, 'The requested video could not be found.'); }
    if (M === 'GET') {
      if (vid.upload.status === 'complete' && ++vid.gets >= 2) vid.transcode.status = 'complete';
      return send(200, pick(out(vid), fields));
    }
    if (!has('edit')) { await body(req); return deny(); }
    const b = await json();
    if (!b) return err(400, 2205, 'The body of the request is not formatted properly.');
    if (b.privacy?.view !== undefined) { const refused = viewRefused(b.privacy.view); if (refused) return refused; }
    v.videoPatches.push({ at: Date.now(), b });
    if ('name' in b) vid.name = b.name;
    if ('description' in b) vid.description = b.description;
    if (b.privacy?.view) vid.privacy.view = b.privacy.view;
    return send(200, pick(out(vid), fields));
  }
  if (p === '/me/albums' && M === 'GET') {
    const per = Number(q.get('per_page') ?? 25);
    if (per > 100) return err(400, 2204, 'per_page is at most 100');
    const all = [...v.albums.values()];
    return send(200, { total: all.length, page: 1, per_page: per, paging: { next: all.length > per ? '/me/albums?page=2' : null }, data: all.slice(0, per).map((a) => pick(albumOut(a), fields)) });
  }
  if (p === '/me/albums' && M === 'POST') {
    if (!has('create')) { await body(req); return deny(); }
    const b = await json();
    if (!b?.name) return err(400, 2204, 'name is required');
    const privacy = b.privacy ?? 'anybody';
    if (!['anybody', 'embed_only', 'password'].includes(privacy)) return err(400, 2204, 'privacy is invalid');
    const id = String(++v.nextId);
    const a = { uri: `/users/777/albums/${id}`, name: b.name, description: b.description ?? null, link: `https://vimeo.com/showcase/${id}`, privacy: { view: privacy }, videos: new Set() };
    v.albums.set(id, a);
    return send(201, pick(albumOut(a), fields));
  }
  if ((m = /^\/me\/albums\/(\d+)\/videos\/(\d+)$/.exec(p)) && M === 'PUT') {
    if (!has('edit')) return deny();
    const a = v.albums.get(m[1]);
    if (!a) return err(404, 5000, 'No such album exists.');
    if (!v.videos.has(m[2])) return err(404, 5000, 'No such video exists.');
    a.videos.add(m[2]);
    return res.writeHead(204).end();
  }
  await body(req);
  return err(404, 5000, `The stand-in has no ${M} ${p}`);
}

export async function vimeoScenario({ server, start, env, dir, g, line, logs, gport }) {
  const v = g.vm ??= vimeoState();
  const vconf = join(dir, 'conf-vimeo');
  const ydir = join(vconf, 'youtube');
  const vdir = join(vconf, 'vimeo');
  mkdirSync(ydir, { recursive: true, mode: 0o700 });
  const venv = { ...env, CHROMAGLASS_YOUTUBE_DIR: ydir, CHROMAGLASS_YOUTUBE_VIMEO: `http://127.0.0.1:${gport}/vimeo`, CHROMAGLASS_YOUTUBE_VIMEO_CHUNK: String(CH), CHROMAGLASS_YOUTUBE_VIMEO_RATE_MS: '5000' };
  const good = token(); const narrow = token(); const stale = token();
  v.tokens.set(good, { scopes: ALL }); v.tokens.set(narrow, { scopes: ['public', 'private'] });
  for (const x of [good, narrow, stale]) g.secrets.add(x);
  const mine = [];
  const film = (name, n) => { const f = join(dir, name); writeFileSync(f, randomBytes(n)); return f; };
  const session = async () => {
    const s = start(server, venv); logs.push(s.out); mine.push(s.out);
    await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'check', version: '1' } });
    return s;
  };
  const end = async (s) => { s.child.stdin.end(); await Promise.race([s.exited, sleep(3000)]); };
  const cli = async (args, input) => {
    const c = start(server, venv, args); logs.push(c.out); mine.push(c.out);
    if (input !== undefined) c.child.stdin.end(input);
    const code = await Promise.race([c.exited, sleep(8000).then(() => 'hung')]);
    if (code === 'hung') await c.kill();
    return { code, text: c.out.all };
  };
  const setupLine = async () => /^.*Vimeo: .*$/m.exec((await cli(['setup'])).text)?.[0] ?? '';
  const keyFile = join(vdir, 'vimeo.json');
  const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
  const uploadOf = (id) => [...v.uploads.values()].find((u) => u.video === id);
  const albumOf = (name) => [...v.albums.values()].find((a) => a.name === name);
  const jobDone = async (s, file) => {
    let j = null;
    await until(async () => { const r = await s.tool('vimeo_status'); j = Array.isArray(r.v) ? r.v.find((x) => x.file?.endsWith(file)) : null; return j && j.state !== 'uploading'; }, 15_000);
    return j;
  };

  // The override names another host: the server stops before anything.
  const away = start(server, { ...venv, CHROMAGLASS_YOUTUBE_VIMEO: 'http://example.com' }); logs.push(away.out);
  const awayCode = await Promise.race([away.exited, sleep(3000).then(() => 'running')]);
  if (awayCode === 'running') await away.kill();
  line('vimeoLoopback', 'Vimeo: an override that is not 127.0.0.1 stops the server at start', awayCode !== 'running' && awayCode !== 0 && /VIMEO override may only name a stand-in/.test(away.out.stderr), `exit ${awayCode}`);

  // Before vimeo-login: words, and nothing asked.
  const a = film('vimeo-a.mp4', 10 * CH - 777);
  const r0 = v.requests;
  let s = await session();
  const off = await s.tool('vimeo_upload', { file: a });
  line('vimeoOff', 'Vimeo: before vimeo-login an upload is refused with that command, nothing asked', off.error && /pbpaste \| .* vimeo-login/.test(off.text) && v.requests === r0, off.text.slice(0, 120));
  await end(s);
  const offLine = await setupLine();
  line('setupVimeo', 'Vimeo: setup says off and how to turn it on', /Vimeo: optional, off: .*vimeo-login/.test(offLine), offLine);

  // vimeo-login: nothing, a non-token and a token Vimeo refuses are not kept; the good one is, 0600.
  const empty = await cli(['vimeo-login'], '');
  const r1 = v.requests;
  const junk = await cli(['vimeo-login'], 'hello world, not a token\n');
  line('vimeoShape', 'Vimeo: vimeo-login refuses an empty paste and one that is not a token, sending nothing', empty.code === 1 && junk.code === 1 && v.requests === r1 && !existsSync(keyFile), `${empty.code} ${junk.code} ${v.requests - r1}`);
  const bad = await cli(['vimeo-login'], `${stale}\n`);
  line('vimeoLogin', 'Vimeo: a token Vimeo refuses is not kept, and the words say how to make one', bad.code === 1 && /no longer accepts/.test(bad.text) && !existsSync(keyFile), bad.text.slice(-160));
  const thin = await cli(['vimeo-login'], `${narrow}\n`);
  s = await session();
  const p0 = v.requests;
  const noScope = await s.tool('vimeo_upload', { file: a });
  const p1x = v.requests;
  const acct0 = await s.tool('vimeo_account');
  line('vimeoScope', 'Vimeo: a token without upload is refused before any upload is begun, and the account says what is missing', thin.code === 0 && noScope.error && /no "upload" scope/.test(noScope.text) && p1x === p0 && ['upload', 'edit', 'create'].every((x) => acct0.v?.missing?.includes(x)), `${noScope.text.slice(0, 100)} | ${JSON.stringify(acct0.v?.missing)}`);
  await end(s);
  const lg = await cli(['vimeo-login'], `${good}\n`);
  const mode = existsSync(keyFile) ? statSync(keyFile).mode & 0o777 : null;
  line('vimeoLogin', 'Vimeo: vimeo-login keeps a good token, says whose it is, from standard input', lg.code === 0 && /Signed in to Vimeo as Stand-in Artist/.test(lg.text) && readJson(keyFile)?.access_token === good, lg.text.slice(-200));
  line('vimeoPrivate', 'Vimeo: vimeo.json is readable by the owner alone (0600)', mode === 0o600, mode?.toString(8));
  const onLine = await setupLine();
  line('setupVimeo', 'Vimeo: setup then says on, and whose', /Vimeo: on as Stand-in Artist/.test(onLine), onLine);

  s = await session();
  // A showcase: made only-me when nothing says otherwise.
  const sc = await s.tool('vimeo_create_showcase', { name: 'ChromaGlass' });
  const listed = await s.tool('vimeo_showcases');
  line('vimeoShowcasePrivacy', 'Vimeo: a new showcase is only-me (embed_only) unless asked, and is listed by its number', !sc.error && albumOf('ChromaGlass')?.privacy.view === 'embed_only' && listed.v?.showcases?.some((x) => x.showcase_id === sc.v?.showcase_id && x.name === 'ChromaGlass'), `${sc.text.slice(0, 100)} | ${listed.text.slice(0, 100)}`);

  // The first upload: a drop that keeps half a piece, then a 503; into the showcase.
  v.faults = new Map([[v.patches + 3, 'drop'], [v.patches + 5, '503'], [v.patches + 7, 'partial']]);
  const ap = v.posts.length; const at0 = v.tus.length; const ac0 = v.accepts.length;
  const up = await s.tool('vimeo_upload', { file: a, title: 'Night Sea', description: 'first words', showcase_id: `https://vimeo.com/showcase/${sc.v?.showcase_id}` });
  const ja = up.error ? null : await jobDone(s, 'vimeo-a.mp4');
  const vidA = ja?.video_id;
  const posted = v.posts[ap];
  line('vimeoPrivacy', 'Vimeo: an upload that names no privacy goes up only-me (nobody), named in the request', posted?.privacy?.view === 'nobody' && v.videos.get(vidA)?.privacy.view === 'nobody', JSON.stringify(posted?.privacy));
  line('vimeoBytes', 'Vimeo: the film arrives whole, byte for byte, and Vimeo marks the upload complete', ja?.state === 'done' && uploadOf(vidA) && sha(uploadOf(vidA).have) === sha(readFileSync(a)) && v.videos.get(vidA).upload.status === 'complete', `${up.text.slice(0, 120)} | ${JSON.stringify(ja)}`);
  const after = v.tus.slice(at0);
  line('vimeoResume', 'Vimeo: after a drop it asks Vimeo where it stopped (HEAD) and carries on from half a piece, and from the half a 204 took, never out of step', v.dropped !== null && v.partial !== null && after.some((x) => x.method === 'PATCH' && Number(x.offset) === v.dropped) && after.some((x) => x.method === 'PATCH' && Number(x.offset) === v.partial) && after.filter((x) => x.method === 'HEAD').length >= 2 && v.conflicts === 0, `dropped ${v.dropped}, partial ${v.partial}, conflicts ${v.conflicts}`);
  line('vimeoAccept', 'Vimeo: every API request asks for version 3.4', v.accepts.length > ac0 && v.accepts.slice(ac0).every((x) => x === ACCEPT), [...new Set(v.accepts.slice(ac0))].join(' | '));
  line('vimeoShowcase', 'Vimeo: the film lands in the showcase the upload named', albumOf('ChromaGlass')?.videos.has(vidA) && ja?.in_showcase === true, JSON.stringify(ja));

  // Status, by link: the bytes in, then playing once Vimeo has transcoded it.
  const st1 = await s.tool('vimeo_status', { video_id: `https://vimeo.com/${vidA}` });
  const st2 = await s.tool('vimeo_status', { video_id: vidA });
  line('vimeoStatus', 'Vimeo: vimeo_status reads the upload and the transcode, playing only once it is transcoded', st1.v?.upload === 'complete' && st1.v?.plays === false && st2.v?.plays === true && st2.v?.privacy === 'nobody', `${st1.text.slice(0, 100)} | ${st2.text.slice(0, 100)}`);
  const r2 = v.requests;
  const odd = await s.tool('vimeo_status', { video_id: '../me' });
  line('vimeoIds', 'Vimeo: a video named by anything but its number or link is refused, nothing asked', odd.error && v.requests === r2, odd.text.slice(0, 100));

  // Twice: refused, nothing begun.
  const p1 = v.posts.length;
  const twice = await s.tool('vimeo_upload', { file: a, title: 'Night Sea' });
  line('vimeoTwice', 'Vimeo: the same film and title again is refused with its link, nothing begun', twice.error && /already on Vimeo/.test(twice.text) && twice.text.includes(`vimeo.com/${vidA}`) && v.posts.length === p1, twice.text.slice(0, 120));

  // An update: only what it names, through one 429.
  v.rateNext = 1;
  const vp = v.videoPatches.length;
  const upd = await s.tool('vimeo_update', { video_id: vidA, title: 'Night Sea (v2)', privacy: 'anybody' });
  const vid = v.videos.get(vidA);
  line('vimeoUpdate', 'Vimeo: an update changes the title and privacy it names and leaves the description', !upd.error && vid?.name === 'Night Sea (v2)' && vid?.privacy.view === 'anybody' && vid?.description === 'first words', `${upd.text.slice(0, 100)} | ${JSON.stringify(vid?.description)}`);
  line('vimeoRate', 'Vimeo: a 429 is waited out until Vimeo\'s reset and the request sent again', !upd.error && v.videoPatches.length === vp + 1 && v.videoPatches[vp].at - v.rateAt >= 250 && v.videoPatches[vp].at - v.rateAt < 2500, `${upd.text.slice(0, 80)} after ${v.videoPatches[vp]?.at - v.rateAt} ms`);
  const r3 = v.requests;
  const none = await s.tool('vimeo_update', { video_id: vidA });
  const pub = await s.tool('vimeo_update', { video_id: vidA, privacy: 'public' });
  const unl = await s.tool('vimeo_update', { video_id: vidA, privacy: 'unlisted' });
  line('vimeoUpdateWords', 'Vimeo: an update naming nothing, or a privacy Vimeo has no word for, is refused unsent; unlisted on Basic is said in Vimeo\'s words', none.error && pub.error && v.requests === r3 + 1 && unl.error && /Basic/.test(unl.text), `${none.text.slice(0, 50)} | ${pub.text.slice(0, 50)} | ${unl.text.slice(0, 80)}`);
  const acct = await s.tool('vimeo_account');
  line('vimeoAccount', 'Vimeo: the account says its name, plan, space left in GB and no missing scope', acct.v?.name === 'Stand-in Artist' && acct.v?.account === 'basic' && acct.v?.space_gb?.max === 3 && acct.v?.space_gb?.free > 2.7 && acct.v?.missing?.length === 0, acct.text.slice(0, 160));

  // An upload link that is not the API's own is never sent to: a second listener counts what reaches it.
  let strays = 0;
  const other = createServer((req, res) => { strays++; req.resume(); req.on('end', () => res.writeHead(204, { 'upload-offset': '0' }).end()); });
  await new Promise((r) => other.listen(0, '127.0.0.1', r));
  v.linkHost = `http://127.0.0.1:${other.address().port}`;
  const d = film('vimeo-d.mp4', 3 * CH);
  const awayLink = await s.tool('vimeo_upload', { file: d, title: 'Elsewhere' }, 30_000);
  other.closeAllConnections?.(); other.close();
  // And the rule as it stands against the real API, read from the server's own module.
  const { uploadLinkOk } = await import(pathToFileURL(join(dirname(server), 'youtube', 'vimeo.js')).href);
  const real = 'https://api.vimeo.com';
  const realOk = uploadLinkOk('https://us-files.tus.vimeo.com/files/vimeo-video/123?token=x', real) && uploadLinkOk('https://vimeo.com/upload/1', real)
    && !uploadLinkOk('https://evil.example/files/1', real) && !uploadLinkOk('https://vimeo.com.evil.example/x', real) && !uploadLinkOk('http://us-files.tus.vimeo.com/x', real) && !uploadLinkOk('https://user:pw@files.tus.vimeo.com/x', real);
  line('vimeoLinkHost', 'Vimeo: an upload link that is not the API\'s own is refused and nothing reaches it; against Vimeo only https under vimeo.com is taken', awayLink.error && /not Vimeo's/.test(awayLink.text) && strays === 0 && realOk, `${awayLink.text.slice(0, 100)} | ${strays} reached | real ${realOk}`);

  // Vimeo forgets an upload: said in words; asked again, a fresh one goes up.
  const c = film('vimeo-c.mp4', 4 * CH);
  v.faults = new Map([[v.patches + 2, 'gone']]);
  const gone = await s.tool('vimeo_upload', { file: c, title: 'Forgotten' });
  const pc = v.posts.length;
  const again = gone.error ? await s.tool('vimeo_upload', { file: c, title: 'Forgotten' }) : null;
  line('vimeoExpired', 'Vimeo: an upload Vimeo has forgotten says so, and asking again starts a fresh one', gone.error && /forgotten/.test(gone.text) && again && !again.error && v.posts.length === pc + 1 && again.v?.state === 'done', `${gone.text.slice(0, 100)} | ${again?.text.slice(0, 100)}`);
  await end(s);

  // The server killed mid-upload: asked again in a new one, it carries on from Vimeo's count.
  const b = film('vimeo-b.mp4', 8 * CH + 99);
  v.faults = new Map([[v.patches + 3, 'hold']]);
  const s1 = await session();
  const pb = v.posts.length;
  await s1.tool('vimeo_upload', { file: b, title: 'Lava Pop' });
  await until(() => v.held, 5000);
  await s1.kill();
  const heldAt = v.held; const c0 = v.conflicts;
  const s2 = await session();
  const stopped = await s2.tool('vimeo_status');
  const tb = v.tus.length;
  const resumed = await s2.tool('vimeo_upload', { file: b, title: 'Lava Pop' });
  const jb = await jobDone(s2, 'vimeo-b.mp4');
  const firstPatch = v.tus.slice(tb).find((x) => x.method === 'PATCH');
  const cb = v.conflicts;
  line('vimeoRestart', 'Vimeo: killed mid-upload, the next server shows it stopped and finishes the same video from where Vimeo has it', v.held && Array.isArray(stopped.v) && stopped.v.some((x) => /^stopped/.test(x.state)) && !resumed.error && jb?.state === 'done' && v.posts.length === pb + 1 && Number(firstPatch?.offset) === heldAt && cb === c0 && sha(uploadOf(jb.video_id)?.have ?? Buffer.alloc(0)) === sha(readFileSync(b)), `${resumed.text.slice(0, 100)} | posts ${v.posts.length - pb} | first ${firstPatch?.offset} of held ${heldAt}, conflicts +${cb - c0}`);
  const added = await s2.tool('vimeo_add_to_showcase', { video_id: `https://vimeo.com/${jb?.video_id}`, showcase_id: `/users/777/albums/${sc.v?.showcase_id}` });
  line('vimeoAdd', 'Vimeo: a video already up goes into a showcase named by its link', !added.error && albumOf('ChromaGlass')?.videos.has(jb?.video_id), added.text.slice(0, 100));
  await end(s2);

  // Nothing secret where it should not be.
  const jobsRaw = (() => { try { return readFileSync(join(vdir, 'uploads.json'), 'utf8'); } catch { return ''; } })();
  const said = mine.map((o) => o.all).join('\n');
  line('vimeoKeyHost', 'Vimeo: no request to an upload link, in any upload of the run, carries the token', v.tus.length > 20 && v.tus.every((x) => !x.auth), `${v.tus.filter((x) => x.auth).length} of ${v.tus.length}`);
  line('vimeoLeak', 'Vimeo: no token in uploads.json, a reply or the log, and no upload link in a reply', jobsRaw.length > 0 && ![good, narrow, stale].some((x) => jobsRaw.includes(x) || said.includes(x))&& !/\/vimeo\/tus\//.test(said), 'found');

  // vimeo-logout when Vimeo does not answer: forgotten here, and not said to be revoked.
  v.revokeFails = 1;
  const unsure = await cli(['vimeo-logout']);
  line('vimeoLogoutWords', 'Vimeo: a logout Vimeo did not confirm forgets the token and does not say it was revoked', unsure.code === 0 && !existsSync(keyFile) && v.tokens.has(good) && /did not confirm/.test(unsure.text) && !/is revoked/.test(unsure.text), unsure.text.slice(-160));
  await cli(['vimeo-login'], `${good}\n`);
  // vimeo-logout: revoked at Vimeo and forgotten here.
  const out = await cli(['vimeo-logout']);
  s = await session();
  const after2 = await s.tool('vimeo_account');
  await end(s);
  line('vimeoLogout', 'Vimeo: vimeo-logout revokes the token at Vimeo and forgets it', out.code === 0 && v.revoked === 1 && !v.tokens.has(good) && !existsSync(keyFile) && after2.error && /not signed in/.test(after2.text), `${out.code} ${v.revoked} ${after2.text.slice(0, 60)}`);
}

export const VIMEO_MUTANTS = [
  { rule: 'vimeoLoopback', in: 'youtube/vimeo.js', find: "if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1') throw", replace: 'if (false) throw' },
  { rule: 'setupVimeo', in: 'youtube/setup.js', find: "if (deps.vimeo) lines.push(", replace: 'if (false) lines.push(' },
  { rule: 'vimeoShape', in: 'youtube/vimeo.js', find: "if (!/^[A-Za-z0-9_-]{16,256}$/.test(t)) throw", replace: 'if (false) throw' },
  { rule: 'vimeoPrivate', in: 'youtube/vimeo.js', find: "writeFileSync(tmp, text, { mode: 0o600 });\n    chmodSync(tmp, 0o600);", replace: "writeFileSync(tmp, text, { mode: 0o644 });\n    chmodSync(tmp, 0o644);" },
  { rule: 'vimeoScope', in: 'youtube/vimeo.js', find: "if (Array.isArray(k.scopes) && !k.scopes.includes(scope)) {", replace: 'if (false) {' },
  { rule: 'vimeoShowcasePrivacy', in: 'youtube/vimeo.js', find: "const privacy = a.privacy ?? 'embed_only';", replace: "const privacy = a.privacy ?? 'anybody';" },
  { rule: 'vimeoPrivacy', in: 'youtube/vimeo.js', find: 'privacy: { view: privacy }, upload:', replace: "...(a.privacy ? { privacy: { view: privacy } } : {}), upload:" },
  { rule: 'vimeoResume', in: 'youtube/vimeo.js', find: '          at = null;\n        };', replace: '        };' },
  { rule: 'vimeoKeyHost', in: 'youtube/vimeo.js', find: "method: 'PATCH', headers: { 'tus-resumable': TUS,", replace: "method: 'PATCH', headers: { authorization: `bearer ${loadKey().access_token}`, 'tus-resumable': TUS," },
  { rule: 'vimeoAccept', in: 'youtube/vimeo.js', find: 'accept: ACCEPT,', replace: "accept: 'application/json'," },
  { rule: 'vimeoShowcase', in: 'youtube/vimeo.js', find: 'if (showcase) job.showcase = showcase;', replace: '' },
  { rule: 'vimeoStatus', in: 'youtube/vimeo.js', find: "fields: 'uri,name,link,privacy.view,upload.status,transcode.status'", replace: "fields: 'uri,name,link,privacy.view,upload.status'" },
  { rule: 'vimeoIds', in: 'youtube/vimeo.js', find: 'if (!m) throw new Error(`A Vimeo video is', replace: "if (!m) return String(raw ?? ''); if (!m) throw new Error(`A Vimeo video is" },
  { rule: 'vimeoTwice', in: 'youtube/vimeo.js', find: 'if (done && !a.again) throw', replace: 'if (false) throw' },
  { rule: 'vimeoUpdate', in: 'youtube/vimeo.js', find: 'if (a.description !== undefined) body.description = String(a.description);', replace: "body.description = String(a.description ?? '');" },
  { rule: 'vimeoRate', in: 'youtube/vimeo.js', find: 'if (r.status === 429 && attempt < 2) {', replace: 'if (false) {' },
  { rule: 'vimeoLinkHost', in: 'youtube/vimeo.js', find: 'if (!linkOk(v.upload.upload_link)) throw', replace: 'if (false) throw' },
  { rule: 'vimeoRestart', in: 'youtube/vimeo.js', find: "let job = a.again ? null : jobs.find((j) => same(j) && j.state !== 'done' && j.state !== 'expired');", replace: 'let job = null;' },
  { rule: 'vimeoLogoutWords', in: 'youtube/vimeo.js', find: '} catch (e) { revoked = false; log(', replace: '} catch (e) { log(' },
  { rule: 'vimeoLeak', in: 'youtube/vimeo.js', find: 'return `Signed in to Vimeo as ${me.name}', replace: 'return `${t} Signed in to Vimeo as ${me.name}' },
  { rule: 'vimeoResume', in: 'youtube/vimeo.js', find: 'at = next; fails = 0;', replace: 'at += n; fails = 0;', as: 'vimeoPartial' },
  { rule: 'vimeoRestart', in: 'youtube/vimeo.js', find: 'let at = null; let fails = 0;', replace: 'let at = job.sent ?? 0; let fails = 0;', as: 'vimeoRestartCount' },
  { rule: 'vimeoLinkHost', in: 'youtube/vimeo.js', find: "(u.hostname === 'vimeo.com' || u.hostname.endsWith('.vimeo.com'))", replace: 'true', as: 'vimeoLinkReal' },
  { rule: 'vimeoRate', in: 'youtube/vimeo.js', find: "await sleep(Math.min(Math.max(Number.isFinite(reset) ? reset - Date.now() : RATE_MS, 100), RATE_MS));", replace: 'await sleep(RATE_MS);', as: 'vimeoRateReset' },
  { rule: 'vimeoLogout', in: 'youtube/vimeo.js', find: "try { await ask('DELETE', '/tokens'); }", replace: 'try { /* not revoked */ }' },
];
