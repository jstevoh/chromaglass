/*
 * The crash report's road out of the native app, tried on the packed app (PLAN 54n-13, Gate A
 * row 38).
 *
 * What was missing. The Electron check has a "workers" line (scripts/desktop.mjs): the address
 * of the crash report Worker is read out of the bundles the app's own page loaded, and the
 * Worker is asked, as that page's origin, whether it will take a report. It exists because the
 * Electron app once shipped with the address dropped from its build, so the corner dot's sheet
 * offered only Save and Copy and no report could leave the app. `npm run gatelist` found
 * (2026-12-19) that nothing asked the same of the native app: desktop.yml hands the native
 * job's site build the address, and no line read it back from what the packed app serves, or
 * asked the Worker from the native page's origin. The native page is not Electron's: it is
 * served by the packed Node from `http://localhost:<port>` (ShowWindow.swift's `home`), on a
 * port the server picks at each launch, so "the Worker allows localhost" is a claim about a
 * regular expression in server/report-worker.js that only a real preflight settles.
 *
 * Why the bundles are read off the bundle's disk and not through the page. The packed server
 * serves Contents/Resources/dist as it is (macpack's open line proves it serves dist/index.html
 * byte for byte), and the check opens the app with the network off, so reading the page's
 * resources through a driven window would add a window to drive and prove nothing more. Every
 * .js under dist is read, workers included, because the address can sit in whichever chunk
 * Vite put crashLog.ts in.
 *
 * Why the origin carries the served port. The Worker names its origins one by one rather than
 * answering `*` (a public report endpoint any page could fill is a spam sink), so the origin
 * asked is exactly the one WebKit sends: `http://localhost:` and the port this open found.
 * Asking `127.0.0.1`, or no port, would ask a different question.
 *
 * When there is no address. A run without VITE_CRASH_REPORT_URL (a fork's, a cloud session's,
 * or any run while the repository secret is unset because the Worker was never deployed) has
 * nothing to look for, and says so on a skip line, as the Electron line does, rather than
 * naming that a pass. desktop.yml passes the secret to the step that runs --check.
 *
 * `npm run macworkers` holds this function to made sites and the real Worker module behind a
 * local server: a pass, the address missing, the Worker refusing the origin, no bundles, and
 * no address.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const WORKERS_LINE = "workers: the crash report's address is in the site the app serves, and its Worker answers the app's origin";

/** Every .js file under `dir`, as text. A missing folder is no bundles, which fails the line. */
function bundlesIn(dir) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return bundlesIn(p);
    return /\.m?js$/.test(e.name) ? [readFileSync(p, 'utf8')] : [];
  });
}

/**
 * The line. `dist` is the packed site, `port` the port the opened app served on, `url` the
 * crash report address this run was given (empty: skip). `check(name, ok, detail)` and
 * `skip(name, why)` are macpack's.
 */
export async function askWorkers({ dist, port, url, check, skip }) {
  if (!url) {
    skip(WORKERS_LINE, 'this run has no VITE_CRASH_REPORT_URL (desktop.yml passes it from the repository secret, which is empty while the Worker is not deployed)');
    return;
  }
  const bundles = bundlesIn(dist);
  // The quoted literal Vite writes for `import.meta.env.VITE_CRASH_REPORT_URL`, not the bare
  // text: a comment or a source map that names the address while the constant is undefined
  // would otherwise pass (the check's own review found it, 54n-13).
  const carried = bundles.some((t) => t.includes(JSON.stringify(url)));
  const origin = `http://localhost:${port}`;
  const ask = (init) => fetch(url, {
    ...init,
    // A browser fails a preflight that redirects; node's fetch would follow it and pass.
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  }).catch((err) => ({ failed: err?.message ?? String(err) }));
  // What the page's report really sends is a JSON POST, so the preflight asks for that, and
  // all three of its answers are read: the origin, the method and the header.
  const pre = await ask({
    method: 'OPTIONS',
    headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  });
  const allowed = pre.failed ? null : pre.headers.get('access-control-allow-origin');
  const listed = (name, want) => (pre.failed ? '' : pre.headers.get(name) ?? '')
    .split(',').some((v) => v.trim().toLowerCase() === want);
  const preOk = !pre.failed && pre.status >= 200 && pre.status < 300
    && (allowed === origin || allowed === '*')
    && listed('access-control-allow-methods', 'post') && listed('access-control-allow-headers', 'content-type');
  // The real Worker answers every OPTIONS before it looks at the path, so a preflight alone
  // would pass a wrong route. An empty object POSTed to the address is refused by /report's own
  // shape check ("wrong kind", 400) before anything is stored; any other answer is not /report.
  const post = await ask({ method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: '{}' });
  const postText = post.failed ? '' : await post.text().catch(() => '');
  const postOk = !post.failed && post.status === 400 && /"wrong kind"/.test(postText)
    && post.headers.get('access-control-allow-origin') === allowed;
  const said = (r, extra) => (r.failed ? `got no answer (${r.failed})` : `${r.status}${extra}`);
  check(WORKERS_LINE, bundles.length > 0 && carried && preOk && postOk,
    `${bundles.length} bundles read, the address ${carried ? 'in one' : 'in none'}; preflight from ${origin} `
    + said(pre, `, allows ${allowed ?? 'nothing'}, methods ${pre.headers?.get('access-control-allow-methods') ?? 'none'}, headers ${pre.headers?.get('access-control-allow-headers') ?? 'none'}`)
    + `; an empty report ${said(post, ` ${postText.slice(0, 60)}`)}`);
}
