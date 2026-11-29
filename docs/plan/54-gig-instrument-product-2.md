# 54. The show cannot stop: the gig, the instrument, the Mac app and selling (continued)

Part 2 of 2 of §54; it begins at 54n. The section starts in `54-gig-instrument-product.md`,
which has the first show (54r-0), the gig (54r) and the instrument's timing (54i).

## 54n. The Mac app, phones and TVs

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **Gate A written as a parity list plus the soak.** What a Pro buyer has in the Electron build must be in the Mac app before it takes the download: NDI (13.3-7), OSC, Art-Net, Link, record and stream (13-native-5), system audio, updates (13-native-4), and 14s. | NDI shipped only in Electron; a buyer must not lose a feature by updating. Native work also grows as it goes: four PRs wrote twelve new items. | S to write, by 2026-12-06; L to pass, by about 2027-01-03 (54r-0b: the launch show plays in the Mac app, so this is a line of "Now") | 54r-1 |
| 1b | **13-native-6, the plate on the app's own Metal surface, named as the Mac app's next step after Gate A** (the owner, 2026-11-29), with 13-native-7 (each display's clock, EDR and P3 out) and 13-native-8 (Syphon and NDI from the surface) behind it, to Gate B. So that it is not blocked the day Gate A passes, 50c's remaining moves go first in "Next in", then 50d = 52-12. On the way: 13-native-1c (the GPU queue when the show is GPU-bound), 13-native-1e and 13.8d (the wall's clock). | Today the page reads each frame back and the app copies it to the Metal wall: 38.9 of 60 frames a second presented with headroom (13-native-1e), 11 to 14 a second and about 270 ms late when the show is GPU-bound at 512² (13-native-1b's measurements, the Air), and about 55 ms of fixed lead from the display link (13.8d). On the app's own surface the projector, NDI and Syphon take the same frame with no copy. | P; engine, so twice the calendar | Gate A; 50c, 50d = 52-12 |
| 2 | **54n-1. A version gate on the hand-over.** The hand-over takes Electron's bundle id, so every install updates into it, and the Mac app needs macOS 26 (its Info.plist already says so; the Swift package still says 14). Left: gate the update feed on the system's version, and keep a way back. | A bad update would land on every installed Mac at once. | S | none |
| 3 | **54n-2. Everything backed up to one file**: every preset, map, set and room setting. | Named in §13 with no id. It is the gig backup and the Electron-to-native migration at once. | S to M | none |
| 4 | **13-native-4, Sparkle,** built to the vendor's rules: no XPC services (they are for sandboxed apps), the key off the command line, signed deltas, an update deferred while a show is live. | Vendor docs. | M | none |
| 5 | **54n-3. Every video encoder in the Mac app given a bitrate and frame rate**, with a line in `npm run macshell`. | A realtime WebKit encoder set up without them outputs nothing and reports nothing (WebKit 264894): the TV feed and the stream would go black silently. | S | none |
| 6 | **39e and 13-exit restated for the Mac app** (a Swift host and a Node helper, not Electron's main process). | They still read "the main process's log". 12-mas, the Mac App Store, stays not for now. | S | none |
| 7 | **54n-4. Venue Wi-Fi written down**: a travel router or the Mac's own network, QR first; one Local Network Access line in `npm run controller`. Then **54n-5**, a round-trip and loss meter on the remote, and only after it an unreliable data channel for continuous controls. | Guest networks isolate clients; Chrome now prompts when a public page reaches a private address (vendor). | S; 54n-5 S then M | none |
| 8 | **54n-6. Game Mode eligibility declared** for the Mac app. | Vendor; it may not reach WebKit's GPU process. | S | none |
| 9 | **12-ship: the free iPhone and iPad app to TestFlight**, when the owner says go. The phone is the controller and unlocks nothing (the Mac holds the key), which keeps it clear of in-app purchase rules. | The owner: a free iPhone and iPad app, yes. | as written | owner's go |
| 10 | **54n-7. The site says plainly that Windows is the web for now.** | The Mac is leaving Electron while 13-win-app planned to ship it; nothing says so. | S | none |

**Parked, kept in the plan.** Windows and Linux builds (13-win-smoke, 13-win-app,
13-win-sign; the owner, 2026-11-28: sales first). An iPad as the paid instrument would
meet the in-app purchase rules the controller app avoids, so that is decided before it is
built (13.4-ipad, 13.7-ipad).

## 54p. Selling it

| # | Step | Why (evidence) | Size | Needs |
|---|---|---|---|---|
| 1 | **54p-1. Lemon Squeezy to Stripe's Managed Payments** (decided 2026-11-29: Managed Payments, which stays merchant of record as the store is today, and launch, 37f, goes straight onto it). The provider's migration tools are dated 2026-12-02; the build starts the day they arrive. **Prepared 2026-11-29:** the events and signatures mapped and the build cut into 8 PRs, 54p-1a to 54p-1h below. Then: a `Stripe-Signature` verifier; the completed-checkout and refund events mapped; both stores run for a month; keys sold before stay valid offline; a security review. | Lemon Squeezy stops processing on 2027-03-31 and no plan item named Stripe (verified). Checkout links and the licence Worker are built around Lemon Squeezy's signatures and events (code). | L. The estimate red team's count is 6 to 10 PRs and 3 to 4 weeks with Stripe's own onboarding (23.17, licences, took 9 PRs over 24 days); the scale says 4 to 9 weeks; then a month with both stores open. **Mid-December is the latest start that ends before 2027-03-31.** | the owner's sign-in to Stripe when the tools arrive; a security review |
| 2 | **54p-2. A bar for calling a build gig-ready:** crash-free show sessions at 99.5%, reported per build. Adopted 2026-11-29 (the plan's call at the owner's word; the bar is a label and can move). | Without 54r-2 there is no number at all; it is the one reliability figure a buyer would feel. The app is already sold, so the bar labels a build; it does not stop sales. | S | owner's call; 54r-2 |
| 3 | **54p-3. NDI's attribution checklist**: the trademark line in About, the SDK's licence file beside the binaries, the EULA's terms. | Vendor terms; NDI Out is live for Pro. | S | none |
| 4 | **54p-4. Why WebGPU failed, counted privately**, and the six TV loops played behind the "needs WebGPU" notice. | The only reach figure is an undated survey; a visitor who cannot run the plate sees a refusal. | S each | owner's word on the count |
| 5 | **Features named by what they do.** "The show hears the bar", "reads your DJ cues", "a look from a picture". The public site never says AI. | The owner's standing rule for chromaglass.art. | none | none |
| 6 | **54p-6. The Lemon Squeezy webhook carries no timestamp**, so a captured signed `order_created` could be sent again later. The `refunded:<order>` marker and the revoked-key check limit what a replay can file; Stripe's 5-minute window (54p-1b) closes it for new orders. Fix for the old door: remember each delivered order id and refuse a second filing that differs. | `verifyWebhookHmac` in `server/license-worker.js` checks only the HMAC of the body (code, 2026-11-29). The `ts=` it reads for Paddle's format has no age check either. | S | a security review (payments) |

### 54p-1's build (prepared 2026-11-29)

The Worker is deployed by hand from the Mac, never by a merge, so 54p-1b to 54p-1d can merge before the show without changing what is live. Every one is `review-owed`. New Stripe code goes in modules beside the Worker (`server/stripe-*.js`), since `license-worker.js` is 40 KB. Keys sold before need nothing: a key is an Ed25519 token our Worker signs and the app checks offline, and no part of it names the store. The signing key is not rotated during the move, and Lemon Squeezy's `/webhook` stays open until it stops on 2027-03-31, for refunds of its orders and for Mac builds that still carry its links.

| Lemon Squeezy today | Stripe Managed Payments |
|---|---|
| `X-Signature`: hex HMAC-SHA256 of the body, `WEBHOOK_SECRET` | `/stripe/webhook`, `Stripe-Signature: t=,v1=`: HMAC-SHA256 of `t.body` with `STRIPE_WEBHOOK_SECRET`; 5-minute window; any `v1` (two while a secret rolls); event ids remembered 30 days (retries run 3 days, unordered) |
| `order_created`, `status: paid`; `pending`/`failed` held | `checkout.session.completed` with `payment_status: paid`; `unpaid` held until `checkout.session.async_payment_succeeded`; `async_payment_failed` files nothing |
| `first_order_item.product_id` against `LS_*_PRODUCT_IDS` | the session's `payment_link` against built-in ids and `STRIPE_*_LINKS` (no API key); unknown link held |
| `user_email`; key id `key_<order>` | `customer_details.email`; key id `key_<payment_intent>`, with `stripe-order:<pi>` so a refund finds the email |
| `checkout[email]` prefill | `prefilled_email`; `locked_prefilled_email` for Upgrade and the pack, which must match the Home key's email |
| `meta.test_mode` filed only for `TEST_MODE_EMAILS` | `livemode: false`, the same rule and list |
| `order_refunded`, `refunded` vs `partial_refund` | `charge.refunded`, `refunded: true` vs false; found by `payment_intent` |
| no chargebacks | `charge.dispute.closed`, `status: lost`, as a full refund |

| # | Step | Check | Merges |
|---|---|---|---|
| 54p-1a | `chromaglass.art/buy/<tier>` addresses for every Buy button, `pro.html` and the phone's TV link, forwarding to today's checkouts with the email kept, so a store change needs no Mac app release | `tiers`, `signin`, `presskit` match the new addresses as strictly as today's | after the show |
| 54p-1b | The Stripe door: signature, window, rolled secrets, dedupe, test-mode rule, 64 KB cap; every event answered 200, nothing filed | new `npm run stripe-webhook` (good, bad, stale, rolled, replayed, oversize) | by 12-12 |
| 54p-1c | Paid checkout files Home, Pro, Upgrade, Pack, the filing code shared by both stores; held orders | `license-worker` cases repeated with sandbox events, plus a Lemon Squeezy Home upgraded on Stripe | by 12-12 |
| 54p-1d | Refunds (full, partial, before the paid event, upgrade puts the Home back, pack) and lost disputes | `license-worker` Stripe refund cases, across both stores | by 12-12 |
| 54p-1e | The security review's fixes; a sandbox Worker with its own KV first, then the live Worker deployed with the door idle | each product bought with the sandbox card and refunded, in the PR | 12-15 |
| 54p-1f | Terms and privacy name Stripe and Link; the sheet's Orders link goes to Link, Lemon Squeezy's kept to 03-31; phone sheet the same | `tiers`, `signin`, `npm run phone` | 12-19 |
| 54p-1g | The switch: buy addresses to Stripe's live links, live link ids built in, one real purchase and refund | `tiers`, `signin`, `presskit`; the live round in the PR | 2027-01-12, before the launch show |
| 54p-1h | The old door retired after Lemon Squeezy stops; the owner's direct revoke stays | `license-worker` | April 2027 |

Decided 2026-11-29 (the plan's calls at the owner's word; all reversible): Stripe prices Home $29, Upgrade $170, Pro $199, the same as the live Lemon Squeezy checkout since 11-29; buy links through `chromaglass.art/buy/<tier>` (54p-1a); the switch on 2027-01-12. To confirm on the sandbox when the tools arrive: that a Payment Link's completed event carries `payment_link` and `payment_intent` under Managed Payments (if not, 54p-1c reads the session's line items with a restricted read-only key), and whether the tool copies the Upgrade and the Moiré Pack as their own products. The owner's part: the Stripe sign-in and the tool, the tax code Downloadable Software (`txcd_10202000`), the business verification, a typed OK and the typed secret for each Worker deploy, and Lemon Squeezy's order history exported before 03-31.

## 54h. The plan itself

- **54h-1. A ranked "Now" in place of "This week"**: done with this section (`PLAN.md`). The
  sprint of 2026-11-21 ended on 11-28 and nothing replaced it, which is how Wave 1 slipped.
- **54h-2. The judging backlog, skipped** (the owner, 2026-11-29: "Skip the judging for
  everything that's sitting around. Just get everything merged and live"). `docs/judging.md`
  runs to §165 and 63 plan items read "not yet judged". All are taken as they shipped; a PR
  that was held for the owner's eyes merges in its own thread; and from here judging never
  holds a merge. A red check is not a judging hold: its cause is still fixed, and a change
  to a check's bar is still the owner's own answer. Left *(S, one PR)*: mark the 63 in
  their sections as "not judged, taken as shipped 2026-11-29" so `planarchive.mjs` can move
  the ones that are otherwise closed.
- **54h-3. Stale items closed with their reasons**, in the sections they live in: Wave
  1.1's "Left: … 14o-count" (archived as parked) and 14h's song-ID timeout (Song ID is
  retired); 39b "switch Feedback on" (the live build already carries the address);
  23.13-mail (the mail records now resolve, measured); Wave 7.5's list of items already
  archived; row 44's "not sold or promoted"; the running order's "as of 2026-09-27".
- **54h-4. The section files over their own size rule split** with `planmove.mjs`: §12
  (49.9 KB), §13 (45.6 KB), §44 (50.3 KB), measured 2026-11-29.
- **54h-5. The running order moved out of `PLAN.md`** at a moment when few PRs are open. It
  is 52 KB of the index's 140 and repeats the Sections table, so every session pays to read
  it twice; every open PR that edits a row would conflict on the day it moves.
- **54h-6.** Every speed number names its engine (Chromium or the Mac app's WebKit) and its
  run length. Every estimate gives PRs and calendar, Mac-hours and the owner flag (§53).
- **54h-7. Three corrections owed in text**, found by the tier red team: a stale list in
  §52's opening (it says no tier turns shading on or off and the GPU is not asked for
  `shader-f16` or an HDR canvas, both since shipped), the comment at `carry.ts:316`, and
  "open" used in two senses.
- **54h-8. Who plays the gig, and when: answered** (the owner, 2026-11-29). The new Mac is
  the default show rig from its arrival, with the Air as the fallback, and the first show
  is the online one of about 2026-12-13 (54r-0), which is stage R's deadline.

## Ideas for later, ranked by impact for the cost

Each is new, has no date and enters "Now" only by the owner's pick. The long builds that
need the owner's rig sit at the end.

| Id | Idea | For whom | Size |
|---|---|---|---|
| 54x-1 | **Rewind breath:** "Back 5 s" crossfades the plate to a snapshot kept at a low rate. Any accident dissolves in a phrase. | every performer | M |
| 54x-3 | **A live tempo stage with a prior and a "how sure" value** (real-time PLP on spectral flux). | fewer half-tempo errors live | M |
| 54x-4 | **A felt beat, and arm and fire confirmed without looking** (the phone, Pencil Pro). | eyes stay on the wall | S |
| 54x-5 | **Protocol completions:** OSCQuery, Art-Net's ArtSync and sACN, MPE in. | VDMX, vvvv, lights, Seaboard and Push players | M |
| 54x-6 | **Apple Pencil as the pipette** on an iPad: pressure to depth, tilt to spread, roll to swirl, squeeze to drop. | iPad owners | M to L, owner |
| 54x-7 | **A coupled press and a "craft surface" of four physical rides:** one gesture moves force, area and dwell together, the solver doing the coupling. | skill that lives in timing | M |
| 54x-8 | **A look from a photo:** the palette from a poster, the grade matched. | delight | S to M |
| 54x-9 | **Learn by example:** a few posed controller and plate states, a small local fit between them, so one fader sweeps a chosen path through many settings. | performers | M |
| 54x-10 | **The owner's-hand autopilot:** a small model trained only on the owner's logged sets fills idle phrases, yields in a frame and shows a mark. The reference projects' code licences are unchecked. | rests mid-set; unattended hours | L, after 6-recordset |
| 54x-11 | **Stems for files, offline** (keeping only per-stem readings): kicks found under a bass drone. | sound on files | L |
| 54x-2 | **Fit the wall from the phone:** patterns on the projector, a burst of phone photos, corner pins and overlaps computed in a minute. The method's patent status is checked first. | load-in | L, owner |
| 54x-12 | **Audio notes as voices:** a guitar or piano on the microphone turned into notes (Basic Pitch, Apache-2.0, small enough for the browser) for the shipped notes-as-voices path (24.3). First its live latency and accuracy on one instrument. | players without MIDI | S to M |
| 54x-13 | **Masks from the room camera** (a dancer, the wall, a drum kit), in the Mac app only: the system's own person segmentation first. | areas that follow a person | M, later |

## Tests that are the owner's to design

Psychophysics questions no code reading answers; each settles a decision that is otherwise
a guess. None holds up a build.

- **Latency and agency, per gesture path.** At what added delay is each gesture (land-on, a
  pad on the beat, a slow pour, a flick; direct touch against phone-to-wall) detected, and
  when does the sense of control drop? Does the liquid's own inertia mask it?
- **Jitter against constant lag.** Is a constant 40 ms better than 25 ± 10 ms for strokes
  on the beat? Decides whether 54i-2 may add delay to remove jitter.
- **Sound and picture in a room.** The point of subjective simultaneity for a plate accent
  against a kick, at the desk and 20 m back; how wide for slow swells. Decides 54i-5's
  default lead and whether hats become texture (54i-7).
- **The assist mark and authorship.** When the plate quantises a press or an autopilot
  fills a phrase, does a visible mark keep the performer's sense of authorship calibrated?
- **Guidance that fades** on the practice plate, against full guidance, at 24 hours (36c).
- **The visible hand.** Does a hand's shadow (36d) raise ratings of the same plate?
- **The Stage-mode desk.** At what desk luminance and colour does the wall's dark detail
  stay visible; is live against next read at a glance by protan and deutan viewers?
- **Workload and recovery.** Two VJs, a dark stage, twenty minutes; slips coded from video;
  time to recover from a pulled HDMI, a pulled audio interface and a reload.
- **The first five minutes**, five first-time users thinking aloud.

## Not doing, and why

A WebGL port of a lighter solver (two engines to keep in step, and the thin gap would not
survive it); live source separation (it leaks, and it competes with the solver); a hot-spare
second laptop (the owner, 2026-11-27: no multi-computer linking); camera hand tracking as
a percussive input (50 to 100 ms and fragile under stage light); WebTransport for the
remote; a continuous frame-time controller in place of rungs; a language model loaded by
default (hundreds of megabytes and a fight with the solver for the GPU), or the browser's
built-in one as a dependency (desktop only, 22 GB of free disk); paid model-hosting compute
(a cloud cost); TV stores beyond
Google Play and Apple TV before there are buyers (12-tv-web-0, 12-tv-web, 12-tv-lg,
12-tv-samsung and the Roku, Fire and XR listings stay written, parked: adopted 2026-11-29,
the plan's call at the owner's word); more 120 Hz work before the M5 Max (projectors and the Air are 60 Hz).

## Sources

Also, for 54r-0 and "Now": a pre-mortem of the first show and a read of the plan from a
buyer's seat, both of 2026-11-29 (the project's shared files).

The non-visuals red team and research report with its notes (engine, instrument and
product, sound and show control, performer interaction, platforms), and its check of the
estimates against 1,033 merged PRs, 2026-11-29: in the project's files, not this repository.
