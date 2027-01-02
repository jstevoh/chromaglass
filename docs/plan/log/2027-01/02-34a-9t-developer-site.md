# 34a-9t: the developer pages, in the site's design

Ships: 34a-9t, 34a-9s-2

The owner (2027-01-02): the developer site that came with the cartridge work is ugly and does
not follow the site's design; bring it onto the ChromaGlass site properly.

**Before**, measured on `public/cartridges.html` as it stood on main. One screen was the tool,
the reference and a price list at once. It had a brass accent beside the site's violet and a
1280 px column where the site's is 1120. At 390 px, 32 of the 35 things a finger presses were
under the site's 44 px floor (the smallest 26 px), and the stage was 268 px off the top of the
screen once the page was scrolled 900 px to reach its controls, so a dial was turned without
seeing what it did. Its tiers section named prices, a store, payouts and a pass, with a Home
price that is not the one on `pro.html`, on a site where nothing is for sale yet
(`SALES_OPEN` is off), and it said a cartridge runs on the web, the Mac, the TV and a Lamp,
which the app does not do yet.

**After**, two static pages in `public/pro.html`'s design (its tokens, its 1120 px column, its
buttons, cards, tables and footer):

- `public/developers.html` (new, also at `/developers`): what a cartridge is, the file with a
  small example printed whole, the four ways to write one, what the code can read, the nine
  kinds of control, the limits, where a cartridge runs today (the Studio) and what is not
  built yet (the app opening one), and the rules for makers from `kit/MAKERS.md`.
- `public/cartridges.html` (rewritten): the Studio alone. Toolbar, stage, looks, then the
  controls, code, manifest and format tabs. On a phone the stage comes first and stays at the
  top of the screen while the tabs scroll under it. The hardware dials are a closed drawer
  marked "on the way". Prices, the store, payouts and the pass are gone from both pages.
  "Push to Lamp" is no longer offered (34a-9s-2): nothing answers its address, and a browser
  refuses the request from the https site. Its two elements stay in the page, hidden,
  because `studio.js` looks them up by id; `studio.js` itself is not changed.

The landing page's line for builders now goes to the developer page, through the base path.
Every address on both pages is relative, so Latest's copies link to each other and not to
Stable's.

Measured after, by `npm run devsite` (new, 42 lines; `-- --node` for the 16 that need no
browser): 16 of 16 of `pro.html`'s tokens equal on both pages, in the source and as the
browser ends up with them; no price, store, payout, pass or tier on either; 47 addresses, all
relative and all arriving; each page laid out at the screen's width with nothing past the
right edge at 1280, 390 and 360 px, drawers shut or open; at 390 px 0 of 21 pressed things
under 44 px either way on the developer page and 0 of 45 on the Studio, drawers open and the
track player out; the stage's top at 0 px and 201 px tall after a 900 px scroll (−556 px with
the rule taken out); the printed example opens through the Studio's Open door and draws violet
rings (16% of the stage lit, mean colour 38 25 68, where the same cartridge painting black
reads 0% lit and painting flat violet 100%); each page's link to the other arrives at the
root, under `/latest/` and from `/developers`. Each measure has a control that must be red.
`npm run studiopage` is still 42 of 42 on the new page.

The check's first writing was reviewed once by planting faults in the pages: it stayed green
on twelve (no viewport line, a colour changed in a second `:root`, a sentence wrapped over a
line end, a dead link in single quotes, the site's own host in an address, the rewrite under
the catch-all row, a stage filled flat with violet, the Lamp switch's buttons 34 px wide on a
phone). Each is now a line or a control, and the switch's buttons are 44 px wide.

## Found
- **34a-9t** (S, done): as above. Check `npm run devsite`.
- **34a-9t-2** (S, open, the owner's to say): what the pages say about money. They now say
  nothing of tiers or prices, and say there is no shop. If the developer page should show the
  tiers, it should show `pro.html`'s, with the same "not for sale yet" wording. Asked.
- **34a-9t-3** (S, open): Stable still serves the old page, prices and all, until the next
  promote; Latest has the new pages as soon as this merges.
- **34a-9t-4** (S, open): the Format tab's text (`FORMAT_BRIEF` in
  `public/cartridges/starters.mjs`) still opens by saying a cartridge runs on TVs, the web,
  the Mac and the Lamp, and names the Lamp's model. The pages around it no longer do. Reword
  it with the loader's owner (the cartridge launch work), since that text is also what a
  maker copies.
- **34a-9t-5** (S, open): the Studio draws no control for the `palette` kind (the format
  accepts it; `studio.js` has no branch for it). The developer page says so. Draw swatches,
  or drop the kind from the list.
- **34a-9t-6** (S, open): the format forgives a `renderer` word that does not exist (it reads
  the kind off the code's first lines), so a typing slip there is never reported. Read in
  `schema.mjs` and seen in the check's first control.
- **34a-9t-7** (S, open): after a file is opened, the Studio's "Start from" list still names
  the starter that was there before. It should show the opened file's name.
- **34a-9t-8** (S, open): the pages name "a ChromaGlass Lamp" as on the way, with no model,
  price or date. If the Lamp should not be named in public yet, the drawer comes out. Asked.
- **34a-9t-9** (S, open): no picture of a cartridge running is on the developer page; its
  one picture is a look from the landing page. A short loop of the example would say more.
- **34a-9t-10** (S, open): Safari and Firefox were not run. The check is Chromium only.

## Notes
- **34a-9s-2**: closed here by taking the button off the page; the handler is still to build
  with the Lamp.
- **61e-4**: a lock for paid files is still undecided; the developer page says there is no
  lock today.
- **61e-5**: a shop with a share is still undecided; the developer page says there is no shop.
- **34a-9t**: no single "developer plan" document is in the repository. This work followed the cartridge
  log entries (34a-9, 34a-9a, 34a-9b), `docs/plan/61-builders.md` and `kit/MAKERS.md`.
