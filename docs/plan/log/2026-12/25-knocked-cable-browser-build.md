# The knocked cable check was given new microphones on every relaunch

Ships: none

`npm run knocked` (part browser2) was red in every sweep since the relaunch lines were added (92974b39,
14g-1): the same 7 of 37 lines at 4a30472a, af15eae3, 3c597d44 and 91d36e29. **The app was not at fault;
the check was run in a browser where its relaunch cannot happen.** No `src/` file changed.

The relaunch lines close the page and open another in the same browser context, and expect the kept
interface to be there under the id the app saved. Full Chromium gives an origin the same input ids on
every load. The headless shell, which Playwright launches on GitHub, makes new ones on every load, so the
saved interface was gone for good and the app rightly said so. A cloud session never showed it, because
`scripts/chromium.mjs` finds the full build there by its path.

The check now asks for the full build (`channel: 'chromium'`, as `webgpu-smoke` does; the same install
step fetches both). No line, bar or input device changed. One line is new: a relaunch is given the inputs
under the ids they had before it.

| `npm run knocked` | lines green |
|---|---|
| GitHub's launch path, before | 30 of 37 |
| GitHub's launch path, only the new line added | 30 of 38, the new line red at 0 of 2 ids |
| GitHub's launch path, after | 38 of 38, 2 of 2 ids |
| a cloud session, after | 38 of 38 |
| control: `PW_CHROMIUM` set to the headless shell | 30 of 38, the new line red at 0 of 2 ids |

GitHub's launch path was copied in a cloud session by hiding the full build's path. The Mac app's own ids
after a real quit were not read: that is reading 2 of `docs/plan/needs/14g-1-interface-mac.md`.

## Found
- **14g-1d** *The Source opens on Off is red for the same reason* (S, open). `npm run opensource` (part
  browser4) has one red line at 91d36e29, "the Microphone comes back in a relaunched app, on the input it
  was on", 29 of 30. With the same launch line it reads 30 of 30 on GitHub's launch path. One line in
  `scripts/opensource.mjs`.
- **14g-1e** *A line of the knocked cable check passes on nothing* (S, open). "and it asks for no other input
  in the meantime" is true when the app asks for nothing at all. It reads 3 asks today; it should also
  want at least one, as the line on the twin already does.
