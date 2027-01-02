# 23.13: the privacy page covers the Google TV app

Ships: none

Google Play flagged the Google TV app's data form on 2026-12-27 ("Email address not declared", version 8). Read at the commit version 8 was built from (`eac958ce`), the app has no account, no sign-in and no mention of an email address, asks only for the network, and opens only the Mac on the home network and two films on the website. So the form was right. What was missing was here: `public/privacy.html`, which Google reads beside the form, says that accounts keep an email address, says it applies to every app, and had no word on the Google TV app at all.

- The page has a **Google TV and Android TV** item: the picture stays on the home network, there is no account and no email address, what the TV keeps, and what YouTube's player does when *Watch a sample film* is opened.
- The **Android phone** item said the app was the website in Chrome. It has carried the show inside it since 12-ctl-3, and says so now.
- `docs/store-listings.md` still gave "no data collected" as the TV app's answer for every version. That stopped being true at version 17, when the sample film moved into YouTube's player (12-tv-2h): the two types to declare are written there.
- `npm run privacy` never saw the app, because it reads `src/` and `server/` and the app is Java and one page in `androidtv/`. It now holds the app's own item to every host the app opens, and to asking Android for the network alone.

`npm run privacy`: the page before, 17/19; after, 19/19. With the item's `www.youtube.com` taken out, 18/19; with the microphone permission added to the app's manifest, 18/19.

## Found
- **23.13-ios** (S): `npm run privacy` does not read the iPhone, iPad, Apple TV or Android phone apps' own code (`ios/`, `android/`), so a host or a permission added there is not held to the page.

## Notes
- **12-tv-2b**: any public release of the TV app from version 17 on needs its data form changed first (Device or other IDs, App interactions). Not changed: version 8 waits as it is.
