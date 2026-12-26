# 34. What Photism showed: the page and the app (asked 2026-10-22)

*Asked 2026-10-22: the owner shared a phone screenshot of photism.app (an audio-reactive
visualizer sold at $29 once, as a DAW plugin, a standalone app and a browser version)
and asked what ChromaGlass should change on its page and in the app. The owner said to
put the findings into the plan. Everything below about Photism is from its own page
(fetched 2026-10-22); nothing was run or measured, and its claims are its own.*

**What Photism sells.** One promise in the headline ("Your music, made visible."), one
price button ("Get Photism · $29 once", "no subscription" under it), and a buy-on-the-phone
flow that emails the download link for the computer. A thumbnail grid of about twenty-five
scenes with a watch-with-sound clip; a VST3 and AU plugin that sits on the master bus,
plus a standalone app and a free browser version ("No download · No account"); automation
lanes that play a drawn look across a song; one-button MP4 with the track's audio in
it; Syphon (Mac) and Spout (Windows, beta) for Resolume, OBS, VDMX, MadMapper and
TouchDesigner; new scenes free for life. Proof is a count ("1,000+ users in 82 countries"),
testimonials, a note from its one maker, and a refunds link.

**Where ChromaGlass already stands.** The solver, the Perform and Design desks, MIDI
learn and clock, the phone remote, several projectors and Art-Net are things its page
does not list. Record and Render a Song (§6) already write MP4 with the sound. The DAW
bridge (13.7, with its automatable slots), Syphon (13.2) and NDI and Spout (13.3) are
planned and not built. Pouring a picture into the plate exists (`injectImage`), but a
dropped picture or 3D model driven by the music as its own look does not.

**What not to copy.** A user count before ours is real; a "download link emailed" flow,
because our free site asks for a login and needs its own reason to (saves your looks);
a grid of generic stock thumbnails: ours are the plate itself.

- **34a-2. A filmed hero, and a clip that plays to music.** *Shipped (2026-11-21, the owner's ask that day:
  the hero a full-width loop filmed from the app, and a clip of the plate playing to music, muted until
  tapped, the music Scott Buckley's CC BY tracks the rescore films to); story in `docs/plan-shipped.md`
  §34a-2.* `npm run landingclips` cuts both from the films, `npm run landinghero` holds them.
  - **34a-2a. Later: more than one music clip.** A row of them (a ferrofluid, a dye pour, a close
    macro), each its own look to its own track, once the rescore has filmed more than one look whole.
- **34a-3. Sharper looks in the grid.** *Shipped (2026-11-21): twelve cards at 960 × 600 from the app
  on the top rung, the chemical clock, polarised light and a palette from a picture among them; story
  in `docs/plan-shipped.md` §34a-3.* `npm run landinglooks` photographs them on a Mac.
  - **34a-3a. The Splodascope's blue water.** Its description promises yellow, green, red and pink
    drops "in blue water"; photographed after twenty seconds on the top rung (2026-11-21) the water
    is the lamp's white and the drops red and green. Either the blue drains or the lamp ground eats
    it: look at what its water dye does over the first minute and fix the look or its words.
  - **34a-3b. A look laid under a palette lock lays its own dyes.** Found photographing the
    picture card (2026-11-21): with a picture's palette locked, a reload or a Go lays the look's
    first plate (`seedPreset` in LiquidVisualizer's preset laying) in the look's own colours, and
    only later pours take the lock, so a slow look like aurora stays its own green and violet for
    a minute or more after "From picture" is chosen. Seed the laying from the locked harmony (as
    the Seed and drain refills already do), measured by a plate read under a lock.
- ~~**34a-4**~~ **Shipped (#561).** **Buy buttons on the landing page.** *(S; built, held for the go-live order.)* The Home
  and Pro cards carry a Buy button to the live Lemon Squeezy checkout (new tab) and the Free card
  Play free; "Buying opens soon" is gone. The links live in `lib/checkoutLinks.ts` (the landing
  chunk imports them without `tierGates.ts`'s sign-in flag and licence reader; `tierGates`
  re-exports them for the account sheet). Live ids, 2026-10-29: Home 1479217, Upgrade 1479218,
  Pro 1479219. `npm run signin` check 11b holds both buttons (44 px, new tab, a lemonsqueezy.com
  checkout address). Merges only after the Worker is deployed with the live ids and the live
  webhook exists (the order in `docs/handoff` for the store go-live). Open: the buyer is asked to
  use their sign-in email, because the Worker keys on the order email; a signed-out visitor's
  button cannot prefill it.
- **34a-4b. The licence Worker refuses test-mode orders; the live store's product ids are settings.**
  *(S; shipped in the go-live PR, Worker deploy owed.)* The webhook never read the order's
  `test_mode`, so while the store is in test mode anyone paying with Lemon Squeezy's published
  test card got a genuine signed key (found reviewing #428, 2026-10-22; open to everyone since
  the account sheet's Buy buttons, #394). A test order now answers 200 and files nothing unless
  the buyer's email is on the `TEST_MODE_EMAILS` Worker secret (the owner proves the path with
  it). `LS_PRO_PRODUCT_IDS` and `LS_UPGRADE_PRODUCT_IDS` (Worker vars, comma separated) name the
  live store's products, which get ids of their own; the test-mode ids stay built in. Go-live
  order: deploy the Worker, set the secret and vars, sweep KV for keys minted from test orders
  (`keys:*` whose `orderId` is a test order), then change the three `CHECKOUT_*_URL`s in
  `src/lib/tierGates.ts` to the live products' links and register the live webhook. `npm run
  license-worker` checks 9 to 9d.
- **34a-5. The owner's words and the share card.** *The words shipped (2026-10-28, the owner's OK
  on a line-by-line draft; story in `docs/plan-shipped.md` §34a-5).* Open: `og-card.png` is still
  the old card; a new one would be the hero's frame with the name and the new headline. The maker
  note goes unsigned unless the owner says otherwise.
- **34a-6. The looks as films, each to its own kind of music, and on the channel.** *The row
  shipped (2026-11-08): six 1920s records, each played whole by a look, under the gallery; story
  in `docs/plan-shipped.md` §34a-6.*
  - **34a-6c. Open: the channel's content claims.** Five of the six carry a claim from the
    channel's matching of a label's remaster: Rachmaninoff and Tears are blocked in some
    countries (Tears in Russia), Bessie, Caruso and the Wolverines only lose earnings. Every one
    is a Great 78 transfer of the original disc, published in the US before 1926, so each is
    disputed as public domain with the credit lines and `public/landing/films/SOURCES.md`;
    all five disputes were filed on 2026-11-08 and are under review (YouTube answers within
    about 30 days). Until one is won, a visitor in a blocked country who opens
    that card gets YouTube's own notice in the player, not the film.
    - 2026-12-22, #1937: No source, public, or check files changed. Tracked in `docs/plan/needs/34a-6c-content-claims.md`.
    - 2026-12-22, #1937: Verified on `origin/main` that none of the six 1920s video IDs (`j7afUdmWi2c`, `9N4GEV-z2KE`, `6SIl6gNhcpE`, `WbqOB_OeEoM`, `nIzxLuUu8tk`, `ij4wuO7HQH8`; recorded in `docs/plan-shipped.md:8254-8256`) are referenced under `src/`, `public/`, or `scripts/`. `34a-6d` replaced the webpage's six films with Scott Buckley's CC BY 4.0 library on 2026-11-22 (`public/landing/films/SOURCES.md`), leaving the 1920s films on the channel only.
    - 2026-12-22, #1937: `public/landing/films/SOURCES.md` now records the CC BY 4.0 music; the 1920s record is in `docs/plan-shipped.md` §34a-6.
    - 2026-12-22, #2006: No source, public, or check files changed. Tracked in `docs/plan/needs/34a-6c-content-claims.md`.
    - 2026-12-22, #2006: Verified on `origin/main` that none of the six 1920s video IDs (`j7afUdmWi2c`, `9N4GEV-z2KE`, `6SIl6gNhcpE`, `WbqOB_OeEoM`, `nIzxLuUu8tk`, `ij4wuO7HQH8`; recorded in `docs/plan-shipped.md:8254-8256`) are referenced under `src/`, `public/`, or `scripts/`. `34a-6d` replaced the webpage's six films with Scott Buckley's CC BY 4.0 library on 2026-11-22 (`public/landing/films/SOURCES.md`), leaving the 1920s films on the channel only.
    - 2026-12-22, #2006: `public/landing/films/SOURCES.md` now records the CC BY 4.0 music; the 1920s record is in `docs/plan-shipped.md` §34a-6.
    - 2026-12-22, #2097: No source, public, or check files changed. Tracked in `docs/plan/needs/34a-6c-content-claims.md`.
    - 2026-12-22, #2097: Verified on `origin/main` that none of the six 1920s video IDs (`j7afUdmWi2c`, `9N4GEV-z2KE`, `6SIl6gNhcpE`, `WbqOB_OeEoM`, `nIzxLuUu8tk`, `ij4wuO7HQH8`; recorded in `docs/plan-shipped.md:8254-8256`) are referenced under `src/`, `public/`, or `scripts/`. `34a-6d` replaced the webpage's six films with Scott Buckley's CC BY 4.0 library on 2026-11-22 (`public/landing/films/SOURCES.md`), leaving the 1920s films on the channel only.
    - 2026-12-22, #2097: `public/landing/films/SOURCES.md` now records the CC BY 4.0 music; the 1920s record is in `docs/plan-shipped.md` §34a-6.
    - 2026-12-22, #2332: No source, public, or check files changed. Tracked in `docs/plan/needs/34a-6c-content-claims.md`.
    - 2026-12-22, #2332: Verified on `origin/main` that none of the six 1920s video IDs (`j7afUdmWi2c`, `9N4GEV-z2KE`, `6SIl6gNhcpE`, `WbqOB_OeEoM`, `nIzxLuUu8tk`, `ij4wuO7HQH8`; recorded in `docs/plan-shipped.md:8254-8256`) are referenced under `src/`, `public/`, or `scripts/`. `34a-6d` replaced the webpage's six films with Scott Buckley's CC BY 4.0 library on 2026-11-22 (`public/landing/films/SOURCES.md`), leaving the 1920s films on the channel only.
    - 2026-12-22, #2332: `public/landing/films/SOURCES.md` now records the CC BY 4.0 music; the 1920s record is in `docs/plan-shipped.md` §34a-6.
    - 2026-12-22, #2035: No source, public, or check files changed. Tracked in `docs/plan/needs/34a-6c-content-claims.md`.
    - 2026-12-22, #2035: Verified on `origin/main` that none of the six 1920s video IDs (`j7afUdmWi2c`, `9N4GEV-z2KE`, `6SIl6gNhcpE`, `WbqOB_OeEoM`, `nIzxLuUu8tk`, `ij4wuO7HQH8`; recorded in `docs/plan-shipped.md:8254-8256`) are referenced under `src/`, `public/`, or `scripts/`. `34a-6d` replaced the webpage's six films with Scott Buckley's CC BY 4.0 library on 2026-11-22 (`public/landing/films/SOURCES.md`), leaving the 1920s films on the channel only.
    - 2026-12-22, #2035: `public/landing/films/SOURCES.md` now records the CC BY 4.0 music; the 1920s record is in `docs/plan-shipped.md` §34a-6.
  - **34a-6f. The last three channel films, and the four re-filmed after the flower.**
    *(Shipped in part, 2026-11-23.)* Effervescence, The Distant Sun, Undertow and Machina
    were filmed again from a build with 31s-8..10's flower fix (#949) and replace the copies
    #943 put up; Permafrost is up (`EaETAQuSdS0`). A long film read back as one base64 string
    passed V8's string limit, so `chromaglassRender({ raw: true })` now leaves the bytes on
    `window.chromaglassRenderBytes` and `sitefilms.mjs` reads them in 8 MB slices; and the
    flower gate checked the main checkout instead of the tree it ran in (fixed the same way by
    #944; the shared bundle cache behind it is 31s-13).
  - ~~**34a-6g. Open: Hymn to the Dawn.**~~ *Closed by 34a-9 (2026-12-09): the piece is the Lava Lamp's now, up as `bh_L7M7l6E4`.* Its new film drains to an empty plate by about 160 s
    (mean brightness 51 falling to 28, against 90 to 144 for the 2026-11-21 film), so it is not
    uploaded and its card keeps the old loop. It waits on 34a-6i.
  - **34a-6h. Open: the Cylinders long film.** Chris Zabriskie's *Cylinders* (CC BY 4.0, a look
    a piece, `npm run sitefilms -- --album cylinders`): render all nine pieces from main now
    that a long film reads back (Cylinder 7 failed on the string limit), check every piece's
    frames (the flower and 34a-6i's drain), join, upload, and set `CHANNEL_ALBUMS`' id.
  - **34a-6i. Open: Solar Flare drains to an empty plate in a song film.** Filmed at about
    `a3a42823` (2026-11-21) the look held; at `62568d42` it empties by 160 s. Bisect that range
    with `npm run sitefilms -- --only hymn-to-the-dawn`, compare brightness every 20 s.
  - **34a-6j. Open: the film check passes an empty plate.** `sitefilms.mjs`' "the plate never
    goes dark" test compares brightness to black, so a drained plate on a lit backdrop passes.
    It wants a dye-coverage gate measured against the look's own backdrop.
  - **34a-6e. Open: a TV build with the new films.** The Android TV app names its sample films
    in `Sample.java`; a TV on build 24 or older keeps playing the 1920s films (they stay in the
    `tv-films-1` release) until the next build reaches Play. *2026-12-10 (19ak-46):* the next build carries the
    December films: Sample.java's CLIPS and FILMS name the site's six (Lava Lamp's Hymn, the
    Chemical Clock's Permafrost), and the release holds their masters under the same names.
- **34a-9. The site's films and pictures refreshed with the December work.** *(The owner,
  2026-12-09: "update the videos with all the new great work that's been happening here (and
  images)"; the site turns into a coming-soon teaser in its own thread, which owns the words.)*
  Everything the landing shows is shot again from main on the MacBook Pro, the Mac a visitor's
  fast laptop is closest to: the six channel films (`SITEFILMS_SIM=768 npm run sitefilms`, the
  grid pinned at the 768² the MBP holds live, 47p-7c-2r), the hero and the music clip cut from
  them (`npm run landingclips`), and the looks grid (`npm run landinglooks`) with three looks
  built since it was shot: Lava Lamp, Foam Light and Chemical Garden. Hymn to the Dawn moves from
  Solar Flare (still draining, 34a-6i) to the Lava Lamp, which closes 34a-6g's wait; Permafrost
  moves from Aurora Borealis (still in the grid) to the Chemical Clock. The hero opens on the
  Chemical Clock and the Lava Lamp. Each film is read with reelreader before it goes up; the
  new films go up on the channel and their ids replace the old ones, the old films stay up.
  *Films up 2026-12-09:* Permafrost `ZXqWkNmuffY`, Hymn to the Dawn `bh_L7M7l6E4` (closes 34a-6g), Undertow
  `gr-N6TcgQyE`, The Distant Sun `hHQ26AtT6MA`, Machina `4qTQC3A7Njo`; Effervescence keeps its old film (34a-9g).
  Vortex Rings stay off the site (held, 56-1). Checks: `npm run landinghero`, `npm run landingfilms`.
  *Shot 2026-12-09 on the MBP (#1383):* the six films at 768² (engine label checked before and
  after each), the cards' loops cut where each film is busiest (Permafrost from 40 s, Hymn to the
  Dawn from 85 s), the hero from Permafrost 40 s, Hymn 360 s, Effervescence 90 s and Undertow 40 s,
  the music clip still Undertow from 60 s until the owner picks a beat clip (34a-9c; *picked
  2026-12-09 8:43 PM PST: Werq by Kevin MacLeod played by Splodascope, 127 s to 147 s of the
  channel's film `yAlIvN8Pm1A`, cut by `LANDINGCLIPS_FILMS=<NAS>/site-2026-12/youtube-uploads`*), and the 15
  looks cards with the grid pinned at 768² as the films are (`LANDINGLOOKS_SIM=768`). The whole
  Effervescence film floods white after 2:25 (34a-9g; a second seed did the same), so the channel
  keeps its old film; the card and hero cut from the good first half. The other five go up on
  the channel from the NAS (`site-2026-12/`), and their ids replace the old ones in `siteFilms.ts`.
  - **34a-9a. Open: a Logo Reveal teaser.** The ChromaGlass logo poured and let go by the rods
    (37x-12) as a short film for the teaser page and the channel; never a client's logo.
  - **34a-9b. Open: the native app and touch on the page.** A still of the Perform desk in the
    native Mac app and a hand on the MBP's touch screen, once the native app is the download
    (Gate A) so the page shows what a buyer gets.
  - **34a-9c. Open: "Ways the music moves the liquid".** *(The owner, 2026-12-09 4:36 PM PST:
    "show a number of ways that music can alter the liquids and plate ... as similar to the
    various ways the liquid light shows work as possible".)* Ten short films, one per
    projectionist's move (clock glasses squeezed on the kick, drops on the beat, the bass shaking
    the dish, rocking, spinning, the colour wheel and lamp, heat and boil, the magnet, stirring,
    all together), each tuned over three rounds against reelreader's beat lock. Rounds 1-2 on the
    MBP: the bass shake (Night Sea) 0.46 and the stir on the kick (Acid Trip) 0.28 read on the
    beat; the snare lamp flash lands 21 of 27 motion peaks but the plate is too dark; squeeze,
    drops, rock, spin, boil and magnet do not read yet. What worked: the always-on hands off, a
    short hard pulse on the kick or snare; raising Sound Drive made it worse. Round 3
    (2026-12-09): five moves read on the beat (beat lock whole/best 20 s): the shake 0.33/0.49,
    the snare lamp and colour on Cyberpunk Neon 0.40/0.50 (bright, unlike Velvet Underground),
    the kick stir 0.17/0.23, the squeeze (beat strength 11.7 to 21.8) and the drops on
    Splodascope (no flood or drain any more). Rock, spin, boil and magnet stay weak: the rock
    lands on the half-bar, the spin saturates into a steady whirl once pushed, more heat sweeps
    the Lava Lamp's wax off the plate, the magnet's spikes only pump a little. Reel and exact
    cords: the owner's phone page and `MOVES-DONE.md` beside the films on the NAS.
    - 2026-12-22, #1950: No source, public, or check files changed. `34a-9` (`#1384`) already shipped the `SALES_OPEN = false` coming-soon switch across `src/components/Landing.tsx`, `src/components/BuyLink.tsx`, and `public/pro.html`; `#1383` and `#1400` already refreshed the landing films and music clip. Tracked in `docs/plan/needs/34a-9c-teaser-page.md`.
    - 2026-12-22, #1950: Duplicate ID in `docs/plan/34-photism.md`: line 142 is a different open item (`"Ways the music moves the liquid"`), while line 296 is `"The teaser's own page"`. Consider renumbering one of them during the next plan fold.
    - 2026-12-22, #2006: No source, public, or check files changed. `34a-9` (`#1384`) already shipped the `SALES_OPEN = false` coming-soon switch across `src/components/Landing.tsx`, `src/components/BuyLink.tsx`, and `public/pro.html`; `#1383` and `#1400` already refreshed the landing films and music clip. Tracked in `docs/plan/needs/34a-9c-teaser-page.md`.
    - 2026-12-22, #2006: Duplicate ID in `docs/plan/34-photism.md`: line 142 is a different open item (`"Ways the music moves the liquid"`), while line 296 is `"The teaser's own page"`. Consider renumbering one of them during the next plan fold.
    - 2026-12-22, #2097: No source, public, or check files changed. `34a-9` (`#1384`) already shipped the `SALES_OPEN = false` coming-soon switch across `src/components/Landing.tsx`, `src/components/BuyLink.tsx`, and `public/pro.html`; `#1383` and `#1400` already refreshed the landing films and music clip. Tracked in `docs/plan/needs/34a-9c-teaser-page.md`.
    - 2026-12-22, #2097: Duplicate ID in `docs/plan/34-photism.md`: line 142 is a different open item (`"Ways the music moves the liquid"`), while line 296 is `"The teaser's own page"`. Consider renumbering one of them during the next plan fold.
    - 2026-12-22, #2332: No source, public, or check files changed. `34a-9` (`#1384`) already shipped the `SALES_OPEN = false` coming-soon switch across `src/components/Landing.tsx`, `src/components/BuyLink.tsx`, and `public/pro.html`; `#1383` and `#1400` already refreshed the landing films and music clip. Tracked in `docs/plan/needs/34a-9c-teaser-page.md`.
    - 2026-12-22, #2332: Duplicate ID in `docs/plan/34-photism.md`: line 142 is a different open item (`"Ways the music moves the liquid"`), while line 296 is `"The teaser's own page"`. Consider renumbering one of them during the next plan fold.
    - 2026-12-22, #2035: No source, public, or check files changed. `34a-9` (`#1384`) already shipped the `SALES_OPEN = false` coming-soon switch across `src/components/Landing.tsx`, `src/components/BuyLink.tsx`, and `public/pro.html`; `#1383` and `#1400` already refreshed the landing films and music clip. Tracked in `docs/plan/needs/34a-9c-teaser-page.md`.
    - 2026-12-22, #2035: Duplicate ID in `docs/plan/34-photism.md`: line 142 is a different open item (`"Ways the music moves the liquid"`), while line 296 is `"The teaser's own page"`. Consider renumbering one of them during the next plan fold.
  - **34a-9d. Open: the looks barely answer the beat (app).** Six whole-song films of default looks
    (2026-12-09) read motion against the beat at r −0.07 to 0.12: the continuous music hands
    (38v-1's pours) blur the kick. Classic, Lava Lamp, Foam Cells, Foam Light and three moiré
    looks ship Sound Drive 0 and answer nothing. Proposal: a hard kick press and kick shake as
    default cords, the continuous pours turned down; measured with the same beat lock on the
    six films before and after. Needs 34a-9c's winning cords first.
  - **34a-9e-3. Open: film Acid Trip's Cut and Run at 768² after 34a-9e** on the owner's Mac
    (floodprobe, as A0) and read the comb with bin/period.py; and time the soap stage at 768²
    (the dye now takes up to four passes a soap substep, 32 at 768² and 60 Hz).
  - **34a-9e-4. Open: floating colour.** Milk-and-soap's holes and heaped rings are colour that
    floats at the surface; a thin floating layer the soap sweeps and heaps, over the dissolved
    colour that it cannot. After launch.
  - **34a-9e-5. Open: the mix's acidity heaps as the dye did.** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-34a-9e-5-acidheaps.md`). marangoniFlux's mix pass moves
    the acidity (.b), dissolved too, with the surface speed whatever its column holds.
    - 2026-12-25, #2332: `acidheaps` is added to `package.json` and not yet registered in `scripts/checks.json`. Mode 3 runs whenever soap or alcohol drives `surfaceFlow`; if profiling at 768² shows cost on plates with no acid/base poured, an `acidLive` guard set by `addMix`/`takeOver`/snapshot restore and cleared by `clear`/`clearOil` would skip it.
    - 2026-12-25, #2163: `acidheaps` is added to `package.json` and not yet registered in `scripts/checks.json`. Mode 3 runs whenever soap or alcohol drives `surfaceFlow`; if profiling at 768² shows cost on plates with no acid/base poured, an `acidLive` guard set by `addMix`/`takeOver`/snapshot restore and cleared by `clear`/`clearOil` would skip it.
  - **34a-9e-2. Open: land the carry closure on the lift grid** (branch claude/floods-34a9g-b,
    11d755c, no PR). The lift cell's mean curl and the part finer than a lift cell laid in
    open: `npm run combcarry` closed against open 30.9% → 15.8% of the carry at 512². A real
    gain in how a thin band's shear is carried, but not the comb (A0f still combed with it,
    and its PLAN text saying it was is wrong). Land it as its own PR after a rebase on main,
    with combcarry in checks.json. What is left of its 15.8% (the lift grid's round trip,
    (kh/2)·cot(kh/2) of a wave) is its own item after it.
  - **34a-9f. Open: Lava Lamp's wax edges carry a sawtooth.** In the 768² Hymn to the Dawn film
    (2026-12-09) the dark inner rim of every blob and tendril shows teeth about 10 px apart at
    1080p (clear at 2:23). Not the seed: an artefact of the interface on the solver grid. Find
    which pass draws the rim and fix it at the interface, not with a blur.
    - 2026-12-25, #2332: #2195 is closed unmerged; its branch `antigravity/feed-34a-9f-lavasaw` keeps the   cubic B-spline capillary kernel, `CAP_REACH` 64 and the draft `scripts/lavasaw.mjs`. Its own   body says not to merge it as it stands, and Lava Lamp is on hold (the owner, 2026-12-24).
    - 2026-12-25, #2232: #2195 is closed unmerged; its branch `antigravity/feed-34a-9f-lavasaw` keeps the   cubic B-spline capillary kernel, `CAP_REACH` 64 and the draft `scripts/lavasaw.mjs`. Its own   body says not to merge it as it stands, and Lava Lamp is on hold (the owner, 2026-12-24).
  - **34a-9g. Splodascope floods white after ~2:25 in a song film.** Effervescence at 768²
    (2026-12-09): a crowd of coloured drops to 2:20, then the plate washes out (mean brightness
    55-90 rising to 162-182), the drops are gone and thin dye streaks with comb stripes remain
    (also seen on Acid Trip, 34a-9e). 34a-6j's dark check cannot see a white flood either.
    *Done (2026-12-10):* the thin gap carries heat as h·T and h and divides them back; in the
    nearly empty strip at the open rim the two carried amounts drift apart (each channel has its
    own limiter, a floor at 0 and half-float storage), so the divide made temperatures no cell
    had held, up to 960 K at 384² by 112 s of Werq. The music's presses carried that heat inward
    and the boil drove the water and the dye out of the dish by ~2:28. The unpack now keeps the
    carried temperature between the coldest and warmest cell the carry could have drawn from (a
    mix is an average: it makes no new temperature). `scripts/floodprobe.mjs` (Mac) reads it:
    Werq × Splodascope 384², 200 s: hottest cell 960 K → 5.8 K, no white flood, dye mean held
    0.47-0.50. `npm run heat` line 13 (evenly warm plate, pressed, bubbled and blown through):
    warmest 2.18 K → 2.000 K. Not a clamp to a number: a cell can still heat past any bound by
    its own lamp.
  - **34a-9g-2. Open: the bound clips heat carried faster than two cells a step.** The 5×5
    window covers the carry's reach today (each substep moves at most 0.45 cell); a faster carry
    needs a wider window or the bound read from the carry's own donor cells.
  - **34a-9g-3. Open: Splodascope's temperature still creeps** to ~3 K by 200 s of Werq under the
    lamp and the heat cord after 34a-9g. Probably real heating; check that the decay balances it
    over a whole song.
  - **34a-9i. Open: Cyberpunk Neon floods flat magenta after ~50 s in a song film** — **Shipped** 2026-12-24, #2097 (`docs/plan/log/2026-12/24-ag-notes.md`). (Cyborg Ninja,
    2026-12-09): the separate neons mix into one violet-magenta and the dark gaps fill (30% of
    the frame flat at 20 s, 60% at 32 s, ~95% from 65 s). Suspect: two additive layers ('lighter')
    with dye fed faster than the regulator takes it out. Probe with `scripts/floodprobe.mjs`,
    song against silent.
    - 2026-12-24, #2097: already shipped by #1420 (`8d0dc0b36`, merged 2026-12-10; follow-up `34a-9i-2` shipped by #1448, `5cefa651f`, merged 2026-12-11). On `origin/main`, `src/presets.ts:259-266` sets `turbulenceScale: 0`, `centerGravity: 0`, and `buoyancy: 0` on `cyberpunk`, `src/presetsBeat.ts:213-216` drops `MIDS_STIR`, and `scripts/neonmix.mjs` (`npm run neonmix`, `scripts/checks.json:7167-7181`) holds it at 80% hue spread with the old recipe as control. #1420 added `*Done (2026-12-10):*` at `docs/plan/34-photism.md:225` but left the stale `Open:` duplicate at `docs/plan/34-photism.md:215`, which is why the feed picked it up; no code or `scripts/floodhue.mjs` harness was added, and remaining colour-spread work stays under `34a-9i-5` and `34a-9i-6`. Listed on `Ships:` so the next plan fold closes and archives both `34a-9i` entries.
    - 2026-12-24, #2332: already shipped by #1420 (`8d0dc0b36`, merged 2026-12-10; follow-up `34a-9i-2` shipped by #1448, `5cefa651f`, merged 2026-12-11). On `origin/main`, `src/presets.ts:259-266` sets `turbulenceScale: 0`, `centerGravity: 0`, and `buoyancy: 0` on `cyberpunk`, `src/presetsBeat.ts:213-216` drops `MIDS_STIR`, and `scripts/neonmix.mjs` (`npm run neonmix`, `scripts/checks.json:7167-7181`) holds it at 80% hue spread with the old recipe as control. #1420 added `*Done (2026-12-10):*` at `docs/plan/34-photism.md:225` but left the stale `Open:` duplicate at `docs/plan/34-photism.md:215`, which is why the feed picked it up; no code or `scripts/floodhue.mjs` harness was added, and remaining colour-spread work stays under `34a-9i-5` and `34a-9i-6`. Listed on `Ships:` so the next plan fold closes and archives both `34a-9i` entries.
    - 2026-12-24, #2071: already shipped by #1420 (`8d0dc0b36`, merged 2026-12-10; follow-up `34a-9i-2` shipped by #1448, `5cefa651f`, merged 2026-12-11). On `origin/main`, `src/presets.ts:259-266` sets `turbulenceScale: 0`, `centerGravity: 0`, and `buoyancy: 0` on `cyberpunk`, `src/presetsBeat.ts:213-216` drops `MIDS_STIR`, and `scripts/neonmix.mjs` (`npm run neonmix`, `scripts/checks.json:7167-7181`) holds it at 80% hue spread with the old recipe as control. #1420 added `*Done (2026-12-10):*` at `docs/plan/34-photism.md:225` but left the stale `Open:` duplicate at `docs/plan/34-photism.md:215`, which is why the feed picked it up; no code or `scripts/floodhue.mjs` harness was added, and remaining colour-spread work stays under `34a-9i-5` and `34a-9i-6`. Listed on `Ships:` so the next plan fold closes and archives both `34a-9i` entries.
  - **34a-9h. Open: reelreader reads "skipped" frames in deterministic Song films** (Werq ×
    Splodascope 24, Effervescence 5, a music-move take 21). A Song film renders every frame at a
    fixed step, so either reelreader mistakes a sudden change (a drop landing) for a skip or
    the render really repeats or drops a frame. Re-rendering gives the identical film, so it
    is not chance. Find which, and fix the reader or the render.
  - **34a-9i. Cyberpunk Neon went flat violet-magenta within a minute of a song film** (Cyborg
    Ninja, 2026-12-09: the frame's colour spread under 20 at 36 s). *Done (2026-12-10):* its five
    neons are dyes in one water, and three things turned that water over all the time, silence or
    not: the stirring stick (the look never named Turbulence, so it ran the default 0.5), Centre
    Gravity 0.5 pooling the dye in the middle against Buoyancy 0.8's heat lift up the tipped
    plate (a conveyor feeding the rim's colour to the stick), and with a band playing the music's
    stir (the mids on Turbulence). Miscible dyes stirred and overturned without a pause are one
    colour in a minute, in a real dish as here. Measured with `scripts/floodprobe.mjs` on the owner's Mac
    (384², seed 1, the dye's hue spread across the dish): silent 26° → 7° in a minute as shipped;
    off one at a time, Vibration, the diffusion, Rain Drip and Updraft, the Hue Journey, Glass
    Smear and Plate Pressure and the motor changed nothing; the stick off 17°, the stick and the
    pull 19°, all three 25.6°. With the song 26° → 4.7° at 60 s, and with the three off and the
    music's stir pulled 26.8° at 60 s, 14.9° at 180 s. Not the song, the heat (hottest cell under
    15 K) or the dye budget (the seed covers 92% of the dish from the start). The look now has no
    standing stick, pull or heat lift, and does without the music's stir (presetsBeat.ts): its
    stir is its own on the kick. `npm run neonmix` (Mac, open shard); `npm run musicstir` knows a
    look that trades the music's stir for a hit's.
  - **34a-9i-5. Open: Mushy Mushy and Ferro Paint still lose their colour spread.** The owner's
    Mushy Mushy (24° of spread) kept 44% and still 61-64% with the stick, pull, heat lift, motor,
    Evolve, Rain Drip, tilt and Vibration all off: something else mixes it (its Vorticity
    Confinement 1.9, Slosh, Plate Rock, the comet pull and the chemistry are untried). Ferro Paint
    kept 56%, 69% with the three motors off.
  - **34a-9i-6. Open: with a song the fixed looks still narrow over minutes** (the kick's stir and
    the music's pours, as Cyberpunk Neon at 180 s). Read each with floodprobe and a song. And
    still, Acid Trip's dye covers less of the dish over a minute (78% → 48%, against 92% stirred):
    without the stick nothing spreads its pools back over what evaporates.
    - 2026-12-25, #2332: Post-fix Mac GPU verification (`npm run narrowing` with song and `--silent`, plus `neonmix`, `forces`, `driftrate`, and `smear`) did not finish before the session stopped waiting on the `owner-mac` deploy queue. If Acid Trip stays under 85% silent over 180 s once `CoverSlide` stops flushing the left side, check its `evaporationRate` decay too.
    - 2026-12-25, #2332: on main without its after-run. The bounded cover slide and the gated kick stir change what Acid Trip and Cyberpunk Neon do, and the reading that says whether the narrowing is cured needs a GPU: `docs/plan/needs/34a-9i-6-narrowing-mac.md`.
    - 2026-12-25, #2163: Post-fix Mac GPU verification (`npm run narrowing` with song and `--silent`, plus `neonmix`, `forces`, `driftrate`, and `smear`) did not finish before the session stopped waiting on the `owner-mac` deploy queue. If Acid Trip stays under 85% silent over 180 s once `CoverSlide` stops flushing the left side, check its `evaporationRate` decay too.
    - 2026-12-25, #2163: on main without its after-run. The bounded cover slide and the gated kick stir change what Acid Trip and Cyberpunk Neon do, and the reading that says whether the narrowing is cured needs a GPU: `docs/plan/needs/34a-9i-6-narrowing-mac.md`.
  - **34a-9i-3. Open: Centre Gravity is a fixed pull, not a dish's slope.** `currentDrive`
    pushes dye over the plate's mean toward the middle at one speed everywhere (CUR_GRAV, tuned
    by eye); a concave dish's in-plane gravity grows with the radius and moves colour at Darcy's
    h²Δρ g sinθ / 12μ, as the rock's weight already does (hsBody, ROCK_FALL). Lay it there, in
    real units with the dial ramping past them (also 38-realism-audit, 18a-4).
  - **34a-9i-4. Open: `src/presets.ts` sits at 99.9 KB** under the 100 KB bar after 34a-9i's
    lines: the next look change there needs a split (a look per file, or the long comments moved
    beside their passes) first.
  - Four whole-song films of the beat candidates went up on the channel 2026-12-09 (the owner's
    pick): Werq × Splodascope, Cut and Run × Acid Trip, Neon × Neon Coral Reef, Redline ×
    Chemical Clock.

- **34a-9e-6** (S, open): `npm run soapheap` fails to build on `main` (unrelated to this PR): `scripts/fixtures/soapheap-old/soap.ts.txt` does not export `soapStrength`, which `src/gpu/fluid.ts:61` and `src/gpu/fluid/layer.ts:36` import. Left untouched per the no-edit rule on existing checks.

- **34a-9e-7** (S, open): `marangoniFlux`'s mode 1 still advects `mix.r` (oil) and `mix.a` (Cahn–Hilliard chemical potential `μ`) at raw surface speed; left untouched here to stay within `34a-9e-5`.
- ~~**34a-7**~~ **Shipped (#572).** **A page for pros (`/pro`).** *(S. The owner, 2026-10-29: a part of the site for VJs,
  synth people, producers and artists, who need the technical capabilities before they pay.)*
  `public/pro.html`, a static page like the Terms (no engine, no Firebase, read whole by a search
  engine), at `/pro` through a `firebase.json` rewrite and linked from the landing's price section
  as `/pro.html`. Sections: sync and control, Ableton and DAWs, sound in, projectors, lights,
  recording, the spec table, a Free / Home / Pro table and a FAQ. Every claim was checked against
  the code and `docs/guide.md` on 2026-10-29; what the plan has and the app does not (Syphon and NDI
  13.2–13.3, the DAW bridge 13.7, Ableton Link and OSC out 13.5, several outputs 36b, patch inputs
  24.1, notes as voices 24.3, YouTube Live 37x-4, Windows 13-win) is marked *on the way*. The same
  check found the landing's Pro card, the Settings tiles (`APP_FEATURE_TILES`) and the upgrade card
  (`RunLocallyCard`) selling "several projectors with edge blending" and "MIDI out", which do not
  ship: the app drives one projector output, mapped into up to sixteen surfaces on every tier, and
  MIDI out is a controller's LEDs. Those lines now name OSC, Art-Net, the 1024² grid and cloud
  sync. Rule: when an item on the page ships or a gate moves, the page changes in the same PR.
  Found along the way:
  - **34a-7h. The Mac app's OSC menu does not know the tier.** The gate is in the show server, so
    a Home licence opens the port from *Show → OSC input (Pro)* and only Show Server Details says
    packets are ignored; the menu could instead show the item disabled with an upgrade line, read
    live from the licence rather than once at start (`show.license` is read once in
    `desktop/main.js`). Not a message box on the pick: on a Mac it is a sheet on the show window,
    and a window with a sheet up did not close, so desktop.yml's packed check hung at quit. Art-Net has no menu at all yet (34a-7c), which is where its Pro
    note would sit.
  - **34a-7c. Art-Net has no panel in the Mac app.** It is set only by `ARTNET_*` environment
    variables when the show server starts, which a Finder launch never sets, though
    `desktop/README.md` says it works "with no terminal". A Show menu item or a Settings → Wall
    card for host, universe, fixtures, order and the in-map, kept in the app's settings.
  - **34a-7e. The Ableton route, tried end to end on the owner's Mac.** The page tells a Live user
    to send clock and CC over the IAC bus and let the app hear system audio; nobody has run that
    whole route (§13 step 7's note). Build a small Live set that does it, film a minute, and put
    the set beside the page as a download.
  - ~~**34a-7i**~~ **Shipped (pending review, 2026-12-12).** **Let the server take another program's addresses and ranges.** `parseOscInMap(spec)` and optional `inMap` in `oscToMessage` (`server/osc.js`), wired to `process.env.OSC_IN` in `server/remote-server.js` (mirroring `ARTNET_IN`). Maps `<from>:<to>` and `<from>:<to>:<outLo>:<outHi>[:<inLo>:<inHi>]` (or `/chromaglass/setting/<key>:<outLo>:<outHi>[:<inLo>:<inHi>]`) so Resolume's own addresses or 0..1 sliders scale onto non-unit settings like `globalSpeed` (0..0.3) and `macroZoom` (1..16) without a bridge. *Check owed:* `npm run rig` sending a mapped address and scaled setting (Claude writes checks).
    - **34a-7i-2** *(open)*: `OSC_IN` has no panel or menu in the Mac app yet (env-var only, like `ARTNET_IN` under `34a-7c`). Add beside `34a-7c` if an in-app address/range map is wanted.
- **34a-9. The site as a coming-soon teaser (the owner, 2026-12-09).** "Let's not make Chromaglass
  for sale yet - lets say coming soon. The prices can stay, but don't let people actually order.
  Let's make it more of a teaser website." *Shipped (2026-12-09):* one switch, `SALES_OPEN` in
  `src/lib/checkoutLinks.ts`, set false; every Buy (the landing's cards and Moiré Pack, the account
  sheet's tiles and pack, the Mac app's licence door, the Pro upsells, the grid nudge, the phone's
  TV link) goes through `components/BuyLink.tsx`, which while closed draws the same box with its
  price and "coming soon" and no address. The landing says "Coming soon" on its first screen, offers
  no Mac download while there is no key to buy (a keyholder keeps it in Profile & Store), and drops
  the refund line; `/pro` has no checkout address and says each price "coming soon". Free play in
  the browser stays. `npm run presskit` holds `/pro` to the switch both ways, `npm run tiers` and
  `npm run signin` hold the app's Buys to it. Reopening: set the switch true and put `/pro`'s
  anchors back (the PR that closed it shows them).
  - **34a-9c. The teaser's own page.** If the owner wants the site to be more teaser than
    product page (a launch date, a sign-up for "tell me when it opens", the films first), that is a
    copy and layout change on top of this switch; the films and pictures are being refreshed in
    their own thread.
- **34b. A looks browser with live previews.** *(M.)* A grid of the presets playing
  (paused until hovered or tapped, as Photism's browser does), picked from before the
  desk is opened. Previews run the real shader at a small size and one at a time, so
  the frame budget (Wave 4) is not touched. Phone: the Looks sheet gets the same grid.
  Line 1211 above already asks for a still saved in each preset file; that is the
  cheap first step, and the live preview follows.
  *Briefed for the build lane* (2026-11-07): stills first (34b-1, a picture per look from the
  gallery's own renders, the grid on the desk's preset menu and the phone's Looks sheet), then one
  live preview at a time (34b-2). Its check is Claude's and lands before the build: the grid draws
  every shipped look's still, only the hovered card runs, and the plate's step rate with the grid
  open is its rate with it shut (the frame budget untouched).
  *Check written* (2026-11-08): `npm run looksgrid -- --owed=stills,preview` (browser shard,
  headless, about 20 s) and `npm run looksgrid -- --budget --owed=budget` (tools shard, Metal);
  the header of `scripts/looksgrid.mjs` is the contract. Found on the way: the Perform desk has no
  look menu (`PresetMenu` is only the narrow window's, under 1024 wide), so the contract asks for a
  grid opened from the desk itself (`looks-grid-open`) beside the narrow menu and the phone sheet.
  A throwaway build passed both cloud lines and failed them with one file for every look, a hidden
  still and a preview left mounted. The Mac line asks the preview to report its own solver
  (`chromaglassDebug().preview`, `{ id, stepCount }`), so a picture that only moves cannot pass it. Not in the check: no preview while a show is live on the wall (needs a cast
  or mirror open; the reviewer reads it), and `BUDGET_SHARE` (0.95) is unmeasured on the Mac until
  a preview exists.
  *34b-1 shipped* (2026-11-08): a 240×150 WebP still per shipped look under `public/looks/<id>.webp`
  (2.9–16.8 KB, rendered from the plate shader), shared through `src/lib/lookStills.ts` across the
  Perform desk's new Looks grid (`LooksGrid`, opened from `looks-grid-open` in the desk breadcrumb),
  the narrow window's `PresetMenu` (`preset-menu-<id>`) and the phone's Looks sheet (`phone-look-<id>`),
  with `<img loading="lazy">` inside `SlideMount` on the narrow menu and phone cards; `npm run looksgrid -- --owed=preview` green (39 looks on 3 surfaces, 240 px, 2936–16754 bytes, closest pair 26.9 apart). Left: 34b-2 (live preview on hover/hold).
  *34b-1b* (2026-12-05, thread "Fix main's red phone and browser checks"): Chemical Garden
  and Foam Light shipped with no still, so their cards drew nothing on the desk, the narrow
  window and the phone; both rendered (`npm run lookstills -- --only chemical-garden,foam-light`,
  on software WebGPU in a cloud session). **34b-1c, open:** the same line stays red on four
  stills the lab draws flat (luminance spread under 20: Velvet Underground 11.9, Moiré Star,
  Ripple and Groove 10 to 14) and three pairs too alike (the moiré three, and Chemical Garden
  against Moiré Groove at 17.0). Re-rendering the moiré three on software WebGPU gave the same
  spreads, so the lab's 240×150 moiré is itself near-flat: render those stills where the sheets
  resolve (a larger frame scaled down, or a crop on the fringes), not by moving the bar.
  ~~34b-1c~~ **shipped** (2026-12-06, the owner's choice on a card: "read stills at full size, in
  colour"): re-rendering, a closer camera and a later moment all failed (19ak-39a), because the stills
  were never flat, the read was. The `stills` line now reads each still at its own size (240×150,
  every pixel) and calls it flat only when its luminance spread AND its CIELAB colour spread (RMS ΔE
  from its mean colour) are both under 20; the bar stays 20. Moiré Star 10.4 → 29.3 luminance at full
  size, Ripple 10.8 → 24.3, Groove 17.5 → 31.2; Velvet Underground 12.4 luminance but 34.9 colour.
  The same-picture read moved to full size too: the closest shipped pair 21.9 (Chemical Garden and
  Moiré Groove / Ripple), where at 32 px the moiré three read 16.9 to 19.8. A grey card, a soft
  one-colour vignette (7.5 / 5.2) and a duplicated still all still fail. Open idea, 34b-1d: count a
  still with transparent pixels as a miss (all 49 files are opaque today; the read ignores alpha).
  *34b-6 shipped* (2026-11-27, the owner: "the presets take up a ton of room with the colored icons
  next to them ... maybe a round chip that shows a sample from each look"): the Cues panel's set and
  Your preset palettes, the phone's Looks sheet and its Play strip draw each look as a round chip of
  its still (`components/ui/LookChip.tsx`), the name on hover or a long press. Shipped looks use
  their 34b-1 stills; a saved look is photographed off the plate once, six seconds after it goes up,
  when the browser is idle (`app/useLookThumbCapture.ts`, `lib/lookThumbs.ts`, a 96 px WebP kept in
  the browser), never live, so the frame loop pays one readback per look per machine. The set's
  44 rows of 48 px became chips 40 px across, many to a row. The live preview (34b-2) stays open.
  *34b-7 shipped* (2026-11-27, the owner: "add those to the pre saved ones we can share"): the
  owner's saved Classical Vibe, Mushy Mushy and Soapy Mess ship as house looks (`src/presetsOwner.ts`,
  laid last in `presetsLay.ts` since they carry their cords), read from the Mac app's show server as
  each played. Changed from the saved look: Soapy Mess's trapped air off (33q-4) and its two music
  hands wired to nothing taken out; Mushy Mushy's Turbulence 0.99 to 0.8 so its music stir has
  room to move (`npm run soundpatch` found both), its name capitalised. All three keep the house rules as they are laid (`houseRules`): no sound on the frame's rotation (`framesway`), Glass Smear and Granulation at rest (`glassstill`), the stir cord at its Turbulence's depth (`musicstir`). Their dyes are picks (44k-19 says why); the owner's judging of them skipped 2026-11-29, 54h-2.

- **34d. Chladni figures from the spectrum.** *(M; real physics.)* A thin plate driven
  at the song's strongest partials shows nodal lines where grains settle; it is the
  phenomenon behind the sand scene Photism lists. §18 tried the glass ringing in a Chladni
  mode and set it aside, so this is a separate look where the plate is the vibrating
  plate, not a ripple on the liquid. Needs a look and a check that the figure matches the
  analytic mode for a held tone (the script to be named in the PR).
- **34e-2** (S, open): let a lane's setting picker also bind via live MIDI touch
  (`midi.learning` from `useControllers`) so a performer can tap a hardware
  fader to bind a new automation lane, instead of only choosing from the
  `LEARNABLE_SETTINGS` list.

- **34e-3** (S, open): a lane's points are normalised x over the song's
  `durationSec`, and `shiftSongMap` (a lead in) lengthens the song while the
  lanes ride along unchanged, so a lane drawn before the lead is set plays
  early by lead / duration of the song. Shift the lanes' x with the map, or
  store them in seconds.

- **34e-4** (S, fixed here, found by the owed check): a show kit's lanes were
  written to IndexedDB raw (`importShowKit` -> `putSongMap`) and
  `parseAutomationLanes` was never called, so a lane whose `points` was not an
  array sampled to NaN and wrote it into Dimmer. `musicDb.getSongMap` now hands
  every map through `withParsedLanes`.

- **34e-5** (S, fixed here, found by the owed check): a slow drag (moves a
  pixel apart, under the 0.002 merge gap) collapsed into its last point: each
  merge moved the survivor forward into the next move's eraser. A 0 to 1 ramp
  drawn over 0.2..0.4 kept 3 points and played 0.875 at 0.3 where 0.5 was
  drawn; now 73 points, 0.507 at 0.3. Merges keep the cluster's first x and a
  redraw adds both ends of its stroke.
- **34f. One-button share export.** *Shipped (2026-10-28): the Record button's portrait
  frame; the story is in `docs/plan-shipped.md` §34f, the owner's look is
  `docs/judging.md` §133.* Not a second button (14ae): a **Frame** choice in the Record panel
  (and More › Record on the phone), *As the plate is* or *Portrait 9:16*, that makes the one
  Record button write a 9:16 MP4 with sound. Open from it:
  - **34f-2.** *(M; the shortcut to replace.)* With a projector attached the wall must keep its
    shape, so the clip is the centred 9:16 slice of the wall's picture (31.6% of a 16:9 frame's
    width), the very crop the plan said not to make. The real thing is a second small plate for
    the clip, solved beside the wall's, fed the same hands and sound: a second solver the
    performer pays for the whole time the clip runs. Measure the frame cost of a second 720p
    plate on the Mac before choosing; until then the Record panel says it is a slice.
- **34g. Legible reactions, named on the page.** *(S, copy.)* Kicks that stir the dye,
  a hit that seeds a bubble: these already exist in the sound patches (§28i-3). Name each
  look's reaction on its card in 34a and 34b ("kicks stir the ink") so a viewer sees that
  the picture is listening.
- **34h. A dropped picture or 3D model as a look.** *(L; check first.)* Photism's
  Limitless warps the user's own picture or a dragged-in 3D model with the music.
  `injectImage` pours a picture as dye, which is not the same. Find whether a picture
  source exists as a Mixer row (§11) before adding one; the logo-on-the-wall item in
  §23 would use it too. A 3D model is a later step, not part of the first piece.
- **34i. The DAW bridge, Syphon and NDI stay on the order they hold.** 13.7, 13.2 and 13.3
  are what a producer and a VJ pay for, and Photism has both. No change in scope, but
  13.7 is the one a music-maker audience (Home's buyers) asks for first: when the signed
  Mac app (13.1-sign) is out, take 13.7 before 13.3.

- **34j. The second look: the clips, watched (2026-11-15).** The owner sent a Photism Instagram ad;
  this time its nineteen scene clips (photism.app/clips/, 4 to 16 s, silent) were watched with
  `npm run watch`. Notes and a poster mosaic: the project's shared `references/photism-2026-11-15/`.
  It is shader art, not fluid: fractals, raymarched tunnels, lasers, particles on a swirl, a chrome
  bust, and one reaction-diffusion maze (Morphogen). Its hero (Anemone) pumps the whole frame's
  brightness on the beat (luminance 0.06 to 0.28 at 2.0 s and 6.0 s), the whole-frame reaction our
  rule forbids. Morphogen is the one picture to aim at: a crisp lit labyrinth, edges 0.71% of the
  width, stripes about 1.2% apart, about 213 forms a frame; kept as the reference
  `photism-morphogen` for Ferro Labyrinth's fingers (38d, the fingers thread's PR #838), where the
  maze must come from the magnetic instability, not a reaction-diffusion formula. New on its page
  since 10-22: cover art builds a scene's palette (ours is being built from any image or video,
  17 and 43), and 1,000+ users became 3,000+. The owner's calls: Home to $29 with the Live Show
  and the DAW bridge (23.21); the page's refund line and phone-to-computer email are not taken.

**Order.** 34a first (it needs no engine work and the site is the demo), then ~~34f~~ (shipped) and 34g
(small), then 34b and 34c; 34d, 34e and 34h are for when the planned VJ and DAW steps
have shipped. Not started.
