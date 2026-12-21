# 19ak-69: main's reds on deploy 1929, the phone's wall test dying at 0 s

Ships: 19ak-69

browser2's "The phone's wall test, song score and Hear it again" was red after 0 s (exit 1) on
every deploy that ran it since 1922 (81fa0c1, 12-20 14:58Z), with no green before it: it came in
with #1833 (46j-6). Its job log says why: `node_modules/esbuild/bin/esbuild:1 ELF SyntaxError:
Invalid or unexpected token`. The command ran `node node_modules/esbuild/bin/esbuild`, and on
Linux esbuild's install replaces that JS shim with its native binary, so node was handed an ELF
file. The check's command now runs `node_modules/.bin/esbuild` (checks.mjs runs in a shell
without `.bin` on PATH, which is why the bare `esbuild` the scripts in package.json use was not
an option); the bundle, its flags and the script are unchanged. Cloud, after `npm run build`:
red at 0 s before (same ELF error), 16 of 16 after in 14 s.

The Mac shards' other reds on 1929 are owned already. #1728 (19ak-66, parked on sound2, its items not yet in the plan) owns open "The Lens Types" 38q-1 (66c), plate "A performance starts and stops by hand" (take, 66a), plate surface/airblow/forces/airlens (66d), fifth grating (66e), fifth filmhold "Drops of oil crowd without merging" (66f), open grainedge (66g), open classicdish (66h), show Lava Lamp's two lines (19ak-65d) and show's two worker lines (19ak-64h, the owner's bar). Plate's three oilride lines and stircount, and open's filmrate ("2.58 times" against 2.4), are 53-16's Metal readings in needs/53-16-metal-checks.md.

## Found
- **19ak-69** (S, Claude, shipped): browser2's remotesongs check died at start since #1833 because its command ran esbuild's native binary through node; it now runs `node_modules/.bin/esbuild`.
- **19ak-69a** (S, Claude, open): four Mac lines first red on deploy 1929 (5a4c720), where #1841 (38w-19c, open plate's squeeze sweeps dropped) is the only merge that changed what they read: The wall ("a keystone keeps the middle of the frame", mean 0.011, owner-mac), The jitter run finds a dropped frame ("the clean take has nothing at 6.02 s", owner-mac), Keep Full refills an emptied dish in the app (owner-mac-b) and The album's plate carries from song to song (owner-mac). One deploy only, and the first three changed Mac from their last green (per-Mac bars); only albumplate is a same-Mac flip. Read the next deploy's Mac shards before bisecting #1841.
- **19ak-69b** (S, Claude, open): Mac reds on 1929 that neither #1728 nor 19ak-67 owns, each dated with `npm run culprit -- --check '<name>' --back 40`: tools "blows no straw where it was pressed" (Air, red on all 17 reads since 1890; #1728's log has tools only as an MBP flip), rimhold "the rim holds the oil" (all 17 since 1890), kickbubbles "Audio Impact 0 drops no bubbles" (all 17 since 1890), decks "The A/B deck dissolve" (MBP, first red 1896, suspects #1813 and #1815), squeeze "The rhythm plate presses on the kick" (Air, first red 1926, suspect #1835, AG's wet.ts). Not briefed: the next plan run decides owners.

## Notes
- **19ak-67** owns on deploy 1929: plate "The press and its lift" and open "The show opens without stopping" (67c, today's MBP bisect), show "A show night" (67b), fifth "The sound's renders, with a plate" (67d).
- **19k-21**: lab6's inktitle `--thin` timeout on 1929 is the known flip at its 16-minute bound (culprit: red on 10 of the 15 deploys before its last green at 1927); the run was still reading frames when stopped. #1829's split owns it; nothing else in lab6 was red.
- **46j-6**: #1833's review change moved this one check off a bare `esbuild`; the other checks it added are unaffected.
