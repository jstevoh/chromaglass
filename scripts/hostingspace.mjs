#!/usr/bin/env node
// Free Firebase Hosting's storage by deleting old copies of the site.
//
//   node scripts/hostingspace.mjs                    # says what it would delete, deletes nothing
//   node scripts/hostingspace.mjs --delete --keep 10 # deletes them, for good
//   node scripts/hostingspace.mjs --selftest         # known answers, no network
//
// What happened (2026-12-25): from 10:10 AM Pacific every deploy ended in "You
// have exceeded the Hosting storage quota for your Firebase project, so you
// cannot deploy to your site". Firebase keeps the files of every release it
// has ever published until somebody sets a limit in its console or deletes
// them, and each merge to main is a release, on the busiest days dozens.
//
// Nothing here needs the old copies. A rollback is a promote of an older commit
// (deploy.yml), which builds that commit again from git, not a return to a
// stored release. What must never go is the copy being served, and it carries
// both channels, Stable at the root and Latest under /latest/, so:
//
//   - Every channel's current version is kept, whatever its age. The live
//     channel is asked for by name, and when it names no version the script
//     stops: "nothing is live" is far more likely a bad read than the truth.
//   - Channels are read again before every handful of deletes, in case a release
//     went out some other way than the workflow, whose concurrency group already
//     keeps deploys out while this runs.
//   - Only FINALIZED versions are touched. CREATED is a deploy still uploading,
//     and the other states have been deleted already or are about to be.
//   - The newest KEEP_FLOOR stay even when asked for fewer.
//
// Deleting cannot be undone, so it is never this script's default. Until
// 2026-12-25 a person started every delete. The store would have filled again
// within a day or two (62 copies filled it, and each merge adds one), so the
// owner chose a clean-up in each deploy (PLAN.md 13-train-10): deploy.yml's
// `Delete old copies of the site` runs `--keep 20 --delete` before it
// publishes, under the same rules. The hand run stays for a look or a deeper cut.
//
// The repository is public and so are its logs. This prints counts, dates and
// shares of the total; no sizes, and of an error only its code, because
// Google's error text can carry the project's number and the key's address.
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const API = 'https://firebasehosting.googleapis.com/v1beta1';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.hosting';
const KEEP_DEFAULT = 10;
const KEEP_FLOOR = 3;
const REREAD_EVERY = 10;

/** Which versions go: the finalized ones that no channel serves and that are not among the newest `keep`. */
export function plan(versions, serving, keep) {
  const finalized = versions
    .filter((v) => v.status === 'FINALIZED')
    .sort((a, b) => Date.parse(b.createTime) - Date.parse(a.createTime));
  // A version whose date cannot be read sorts nowhere in particular: refuse
  // rather than guess that it is old.
  const undated = finalized.filter((v) => !Number.isFinite(Date.parse(v.createTime)));
  if (undated.length) throw new Error(`${undated.length} versions carry no readable date; deleting nothing`);
  const newest = new Set(finalized.slice(0, Math.max(KEEP_FLOOR, keep)).map((v) => v.name));
  const kept = finalized.filter((v) => newest.has(v.name) || serving.has(v.name));
  const gone = finalized.filter((v) => !newest.has(v.name) && !serving.has(v.name));
  return { kept, gone };
}

const bytes = (list) => list.reduce((sum, v) => sum + Number(v.versionBytes ?? 0), 0);

function client(call, site) {
  const pages = async (what, key, query = '') => {
    const all = [];
    for (let token = ''; ;) {
      const page = await call('GET', `sites/${site}/${what}?pageSize=100${query}${token && `&pageToken=${encodeURIComponent(token)}`}`);
      all.push(...(page[key] ?? []));
      token = page.nextPageToken ?? '';
      if (!token) return all;
    }
  };
  return {
    versions: () => pages('versions', 'versions', `&filter=${encodeURIComponent('status="FINALIZED"')}`),
    async serving() {
      const live = (await call('GET', `sites/${site}/channels/live`)).release?.version?.name;
      if (!live) throw new Error('the live channel names no version; deleting nothing');
      const others = (await pages('channels', 'channels')).map((c) => c.release?.version?.name).filter(Boolean);
      return new Set([live, ...others]);
    },
    remove: (name) => call('DELETE', name),
  };
}

export async function run({ call, site, keep = KEEP_DEFAULT, remove = false, say = console.log }) {
  if (!Number.isInteger(keep) || keep < 1) throw new Error('--keep takes a whole number of copies');
  const api = client(call, site);
  let serving = await api.serving();
  const versions = await api.versions();
  const { kept, gone } = plan(versions, serving, keep);
  // A version can be named by its site alone or with its project in front;
  // if the served one is not in the list under its own name, the names do not
  // match and "is it served?" would answer no for every one of them.
  const listed = new Set(versions.map((v) => v.name));
  for (const name of serving) if (!listed.has(name)) throw new Error('a served version is not in the list of versions; deleting nothing');

  const total = bytes(versions);
  const share = total ? Math.round((100 * bytes(gone)) / total) : 0;
  const span = (list) => (list.length ? `${list.at(-1).createTime.slice(0, 10)} to ${list[0].createTime.slice(0, 10)}` : 'none');
  say(`stored copies: ${versions.length}`);
  say(`kept: ${kept.length} (${span(kept)}), ${serving.size} of them being served`);
  say(`${remove ? 'deleting' : 'would delete'}: ${gone.length} (${span(gone)}), ${share}% of the listed bytes`);
  if (!remove) {
    say('nothing was deleted; run again with --delete to delete them for good');
    return { kept, gone, deleted: 0 };
  }

  let deleted = 0;
  // Oldest first, so a run that stops half way leaves the newest copies.
  for (const v of [...gone].reverse()) {
    if (deleted % REREAD_EVERY === 0) serving = await api.serving();
    if (serving.has(v.name)) throw new Error(`a copy due for deletion is now being served; stopped after ${deleted}`);
    try {
      await api.remove(v.name);
    } catch (error) {
      throw new Error(`${error.message}; stopped after deleting ${deleted} of ${gone.length}`);
    }
    deleted += 1;
  }
  say(`deleted: ${deleted}`);
  return { kept, gone, deleted };
}

async function signedCall(account) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const head = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({ iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3600 })}`;
  const assertion = `${head}.${crypto.sign('RSA-SHA256', Buffer.from(head), account.private_key).toString('base64url')}`;
  const answer = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  });
  if (!answer.ok) throw new Error(`signing in answered HTTP ${answer.status}`);
  const { access_token: token } = await answer.json();
  return async (method, path) => {
    const res = await fetch(`${API}/${path}`, { method, headers: { authorization: `Bearer ${token}` } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} answered HTTP ${res.status} ${body.error?.status ?? ''}`.trim());
    return body;
  };
}

/** A small Hosting: enough of the API to delete from, two versions a page so paging is walked. */
function fakeHosting({ count = 25, live = 24, preview = 2, onDelete = () => {} } = {}) {
  const name = (i) => `sites/s/versions/v${i}`;
  const store = Array.from({ length: count }, (_, i) => ({
    name: name(i), status: 'FINALIZED', versionBytes: '100', createTime: new Date(Date.UTC(2026, 10, 1 + i)).toISOString(),
  }));
  const state = { store, live: live === null ? null : name(live), preview: preview === null ? null : name(preview), deletes: [], name };
  const channel = (version) => ({ release: version ? { version: { name: version } } : undefined });
  state.call = async (method, path) => {
    const [where, query = ''] = path.split('?');
    if (method === 'DELETE') {
      onDelete(state, where);
      state.deletes.push(where);
      state.store = state.store.filter((v) => v.name !== where);
      return {};
    }
    if (where.endsWith('/channels/live')) return channel(state.live);
    const list = where.endsWith('/channels') ? [channel(state.live), channel(state.preview)] : state.store;
    const from = Number(new URLSearchParams(query).get('pageToken') ?? 0);
    return { [where.split('/').pop()]: list.slice(from, from + 2), nextPageToken: from + 2 < list.length ? String(from + 2) : undefined };
  };
  return state;
}

async function selftest() {
  let bad = 0;
  const ok = (what, pass, got = '') => { if (!pass) bad += 1; console.log(`${pass ? '  ok ' : 'FAIL '} ${what}${got === '' ? '' : `: ${got}`}`); };
  const quiet = () => {};
  const refuses = async (hosting, options = {}) => {
    try { await run({ call: hosting.call, site: 's', keep: 10, remove: true, say: quiet, ...options }); return ''; } catch (e) { return e.message; }
  };
  const left = (h) => h.store.map((v) => Number(v.name.split('/v').at(-1)));

  let h = fakeHosting();
  let r = await run({ call: h.call, site: 's', keep: 10, say: quiet });
  ok('without --delete nothing is deleted, and the list is still made', h.deletes.length === 0 && r.gone.length === 14, `${h.deletes.length} deleted, ${r.gone.length} listed of 25`);

  await run({ call: h.call, site: 's', keep: 10, remove: true, say: quiet });
  ok('the newest 10 and the old copy a preview serves are what is left', left(h).join() === '2,15,16,17,18,19,20,21,22,23,24', left(h).join(' '));
  ok('the oldest go first', h.deletes[0] === h.name(0) && h.deletes.at(-1) === h.name(14));

  h = fakeHosting({ live: 0, preview: null });
  await run({ call: h.call, site: 's', keep: 10, remove: true, say: quiet });
  ok('the live copy stays when it is the oldest of all (a site rolled back by hand)', left(h).includes(0) && left(h).length === 11, left(h).join(' '));

  h = fakeHosting();
  await run({ call: h.call, site: 's', keep: 1, remove: true, say: quiet });
  ok('asked to keep 1, it keeps the newest 3', left(h).join() === '2,22,23,24', left(h).join(' '));

  h = fakeHosting();
  Object.assign(h.store[1], { status: 'CREATED' });
  await run({ call: h.call, site: 's', keep: 10, remove: true, say: quiet });
  ok('a copy still uploading is left alone', left(h).includes(1));

  h = fakeHosting({ live: null });
  let why = await refuses(h);
  ok('no live version named: refuses, deletes nothing', /names no version/.test(why) && h.deletes.length === 0, why);

  h = fakeHosting();
  h.live = 'projects/p/sites/s/versions/v24';
  why = await refuses(h);
  ok('the served name is not in the list: refuses, deletes nothing', /not in the list/.test(why) && h.deletes.length === 0, why);

  h = fakeHosting();
  h.store[5].createTime = undefined;
  why = await refuses(h);
  ok('a copy with no date: refuses, deletes nothing', /no readable date/.test(why) && h.deletes.length === 0, why);

  h = fakeHosting({ onDelete: (s) => { if (s.deletes.length === 9) s.live = s.name(11); } });
  why = await refuses(h);
  ok('a copy that goes live half way is seen and kept', /now being served/.test(why) && left(h).includes(11), why);

  h = fakeHosting({ onDelete: (s) => { if (s.deletes.length === 4) throw new Error('DELETE answered HTTP 429'); } });
  why = await refuses(h);
  ok('a refused delete stops the run and says how far it got', /429; stopped after deleting 4 of 14/.test(why), why);

  why = await refuses(fakeHosting(), { keep: Number('ten') });
  ok('--keep that is not a number is refused', /whole number/.test(why), why);

  if (bad) { console.log(`${bad} FAILED`); process.exit(1); }
  console.log('all ok');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) await selftest();
  else {
    try {
      const account = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || 'null');
      if (!account) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
      const at = args.indexOf('--keep');
      await run({
        call: await signedCall(account),
        site: process.env.HOSTING_SITE || account.project_id,
        keep: at < 0 ? KEEP_DEFAULT : Number(args[at + 1]),
        remove: args.includes('--delete'),
      });
    } catch (error) {
      // A JSON.parse error quotes the text it choked on, which here is the key.
      console.log(`::error title=Hosting space::${error instanceof SyntaxError ? 'FIREBASE_SERVICE_ACCOUNT is not JSON' : error.message}`);
      process.exit(1);
    }
  }
}
