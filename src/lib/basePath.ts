/**
 * Where this build is served from, and how to write its own addresses
 * (PLAN.md 13-train-5).
 *
 * The owner chose on 2026-12-18 to offer the newest build beside a stable one
 * the way model makers do, both on the one address people already know:
 * chromaglass.art is Stable, the build the release train reviewed, and
 * chromaglass.art/latest is Latest, every merge to main within minutes. So the
 * same source is now built twice, once with Vite's `base` at `/` and once at
 * `/latest/`, and everything the app writes as an address of its own (a
 * `pushState` to /show, the intro's SVGs, a landing film) has to carry that
 * base, or a visitor on Latest is quietly walked back onto Stable's files.
 *
 * Why not relative URLs everywhere: the app's addresses are deep (`/show`,
 * `/profile`, `/tv`), so `intro-hub.svg` from `/latest/show` would resolve
 * fine but `show` from `/latest/show` would not, and a history entry must be
 * absolute to survive a reload. One helper that prefixes the base, and one
 * that strips it before a route is compared, keeps every call site the same
 * shape it had and is greppable: a new absolute path written without `at()`
 * is what `npm run latestpath` catches when it boots the app under /latest/.
 *
 * Addresses that stay at the site's root on purpose, and so are *not* wrapped:
 * `/films/` and `/loops/` (firebase.json redirects to the GitHub releases),
 * `/remote-ws`, `/remote-info.json`, `/license-*` and `/__/` (the show server's,
 * which the Mac app serves beside the app at its root, and Firebase's own), and
 * the legal and press pages, which are one copy for both channels.
 *
 * Every build but the Latest web build has base `/` (Stable, the Mac app, the
 * phone apps, the harnesses), where both helpers return their input unchanged.
 */

/** This build's base, always with a leading and trailing slash: `/` or `/latest/`. */
export const BASE: string = (() => {
  const b = (import.meta.env?.BASE_URL as string | undefined) || '/';
  // Vite gives `./` for a relative base; this app never builds one, but treat
  // it as the root rather than writing `./show` into history.
  if (!b.startsWith('/')) return '/';
  return b.endsWith('/') ? b : `${b}/`;
})();

/** An app address under this build's base: `at('/show')` is `/latest/show` on Latest. */
export function at(path: string): string {
  return BASE + path.replace(/^\/+/, '');
}

/**
 * The app's own route for a pathname, with the base taken off: `/latest/show`
 * is `/show`, and `/latest` or `/latest/` is `/`. A pathname outside the base
 * (which the hosting never serves this build for) comes back unchanged.
 */
export function appPath(pathname: string = typeof location === 'undefined' ? '/' : location.pathname): string {
  if (BASE === '/') return pathname;
  const bare = BASE.slice(0, -1);
  if (pathname === bare || pathname === BASE) return '/';
  if (pathname.startsWith(BASE)) return `/${pathname.slice(BASE.length)}`;
  return pathname;
}
