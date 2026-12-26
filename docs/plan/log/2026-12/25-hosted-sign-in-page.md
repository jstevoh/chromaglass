# The page the Mac app's sign-in passes through, hidden behind the webpage

Ships: 23.17f-4

The one-tab sign-in went live on Latest at 3:05 PM PT on 2026-12-25 with every check green,
and the live page then did not work: `/latest/?signInFor=mac` drew the webpage and never went
on to Google (six cases tried, six stayed). No released app opens that page yet, so nobody met it.

`main.tsx` kept two lists of the pages that are not the show: `show`, and the words
`isLandingAddress` lets past the webpage at `/`. `signInFor` was only in the first, and so was
`tvlink`: `/?tvlink`, where a TV sends its owner to type its code, drew the webpage on both
channels. `landingFirst` now asks `show` before anything else, so there is one list.

Nothing was red because `npm run signin` was easier on the page than the web is, twice:

- It served the root's build under `/latest/`. In that build the page's own path is `/latest/`,
  not `/`, and the webpage's rule is about `/`. The hosted page is now a build with
  `--base /latest/`, as the deploy makes it, answered only under that path.
- It told the browser "you belong to the app" on every page, the hosted one with them, and a
  page that asks for a paid key skips the webpage. It is said on the app's own server only.

| `npm run signin` | before the fix | after |
| --- | --- | --- |
| 25, 25b: the Mac app's sign-in, one tab | FAIL, Google's page not in the tab | ok, "Done", app forward once |
| 26: this Mac's ask is sent to Google | FAIL, stayed | ok, sent; the five bad asks stay |
| 27 (new): `/?tvlink` in both channels | FAIL, webpage 4 of 4 | ok, the TV's page 4 of 4 |
| All | 28 of 32 | 32 of 32 |

## Notes

- **12-tv-signin** the page a TV sends its owner to was hidden behind the webpage on both
  channels, and `npm run tvlink` stayed green because it mounts that page by itself and never
  comes through `main.tsx`; line 27 of `npm run signin` holds that half now. It opens again on
  Latest with this; Stable gets it at its next promote.
- **23.17f-4** the native Mac app needs a release at or after this to use the one-tab sign-in,
  and one real sign-in from it is still owed (`docs/plan/needs/23.17f-4-native-sign-in.md`).
