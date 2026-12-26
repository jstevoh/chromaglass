# Signing in from the Mac app is one browser tab, not a chain of windows

Ships: 23.17f-4

The owner, 2026-12-25: the login "opens up multiple login pages one after another through the process.
We need something a lot less janky. It feels cheap and insecure."

**What opened, counted.** Google refuses to sign anyone in inside an app's own window, so the Mac app hands
the press to the browser (23.17f). The browser then showed ChromaGlass's *own* form a second time, asked
for a second press of the same button, and that press opened Google in a popup window over the tab:
three sign-in pages for one sign-in, on an address reading `localhost`. The website and the phone were
measured too, on the live site: one press, one Google window. Nothing there needed taking away.

**What it does now.** The press in the app opens one tab, and the whole sign-in happens in it: a line
saying "Taking you to Google…", Google's own page, then "Done", and the app comes to the front signed in. A second
ChromaGlass form is never drawn, and nothing pops up. The way there and back:

1. The tab opens on the app's own local address, makes a key pair that never leaves it, and goes to a
   small page on the site (`?signInFor=mac`), which goes straight on to Google or Apple by redirect.
   A redirect needs a page on the domain the sign-in service answers for, and `localhost` is not one:
   that is why there was a popup before.
2. Back from Google, the site's page seals the answer to the tab's key (ECDH P-256, HKDF, AES-GCM), puts
   it in the address's fragment, which no server is ever sent, and returns to the local tab.
3. The tab opens it and hands it to the app through the same one-time local hand-off as before.

The site's page sends an answer only to `http://localhost` or `http://127.0.0.1`: a link that names any
other address, or carries no key, is refused before Google is opened. Someone who presses Back or Cancel at Google
gets one plain page with one button to try again. If the site's page cannot be reached the old form is still
there as the fallback.

| `npm run signin`, 25 and 25b | before | now |
|---|---|---|
| browser windows for one sign-in | 2 | 1 |
| times ChromaGlass asks again in the browser | 1 | 0 |
| Google's page is in the same tab | no | yes |
| the answer in the address can be read | yes | no (sealed) |
| the app is signed in and comes forward | yes | yes |

The finished tab used to have to close itself (23.17f-3). A browser refuses that once the tab has been to
another site's page, so the owner was asked and chose (2026-12-25) that it may stay open on "Done": lines 25
and 25b now ask that the tab says so, with the app in front, instead of that it is gone. 31 of 31 pass.

New line 26: the site's page refuses four look-alike return addresses and a missing key, and takes this
Mac's own. Line 1a caught this work putting the sign-in service's code into the build that has no
accounts; that build carries none again.

The phone needs no version of its own: its sign-in and a TV's (`TvLink.tsx`) draw the site's form.

## Found

- **23.17f-4. The Mac app's sign-in in one browser tab** (shipped here, the story above): no second ChromaGlass
  form, no popup. *Measure:* `npm run signin` 25, 25b and 26.
- **23.17f-5. The one-tab sign-in goes through `/latest/` until Stable has the page.** `hostedSignInPage`
  names the Latest channel, because Stable has no `?signInFor` page before the next promotion. Once
  chromaglass.art itself answers it, point new builds at the root. *Measure:* `npm run signin` 25, and the live
  page at the root reaches Google.
- **23.17f-6. Google's page says "chromaglass.firebaseapp.com".** The address is the sign-in service's.
  Adding `https://chromaglass.art/__/auth/handler` to the Google client's redirect addresses (the owner's
  Google Cloud console), the same to Apple's service, and building with that domain makes Google say
  chromaglass.art. Tried live on 2026-12-25: Google refuses it until it is registered.
- **23.17f-7. The Mac's own sign-in sheet.** `ASWebAuthenticationSession` shows the same pages in a sheet over
  the app and shuts itself when done. The site's page would answer to an app address instead of the local
  one. Needs Swift and a Mac.

## Notes

- **23.17f-1** (Apple's hand-off on the live project) stays open: Apple's answer now comes from a redirect
  rather than a popup, so the reading it asks for is of this path.
