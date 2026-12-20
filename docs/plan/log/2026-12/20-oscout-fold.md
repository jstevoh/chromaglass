# 19ak-68: main's OSC out red (oscout), the Sound pill folded under Status at 1280

Ships: 19ak-68

browser2's "OSC out reaches a VJ app" had been red on every deploy since 1819 (7c3aa19, 12-18
15:36Z; last green 1816, e3e76b3). Its node parts all passed; the app part timed out after 60 s
waiting for the desk's Sound dot (`dot-sound`). The merges between the two deploys are #1730
(check lines for garbage swaps, nothing the desk draws) and #1729 (55-15, the status dots became
24 px pills with words). At the check's 1280 by 800 those pills no longer fit beside the header's
tools, so the header folds them into its one Status button (`dot-fold`), as #1729's own layout
line "1280 folded" expects, and the Sound pill is not in the page until Status is opened.
Screenshot of the header at 1280: "+ Panel, Status, Search, Blackout", no `dot-sound`.

Not an OSC bug and not a GPU one: the check's hand path to Sound changed. `oscout` now opens
Status first when the header shows it, then presses the same Sound pill, at both the first load
and after the reload; at a width that does not fold it goes straight to the pill. No bar or input
changed. `npm run oscout` in the cloud: 24/25 (the app part FAIL) before, 30/30 after (the app
part's lines now run). The Mac's fifth "OSC out carries the plate's beat" runs the same script
past the same press, so it should clear on this deploy's Mac shard.

## Found
- **19ak-68** (S, shipped here): oscout timed out on the Sound dot since #1729 folded the header at 1280; the check now opens Status first, as a hand does.

- **19ak-68b**: DeskHeader's fold comment still says a 1280-wide desk keeps every dot in sight; since 55-15's pills it folds there. Comment only, left out of this PR so its checks reach only `oscout`.

## Notes
- **55-15**: since the pills, 1280×800 folds the header; other checks that press `dot-sound` run at 1418 or 1440 (inputpick, kickbubbles, opensource) and `layout` already opens the fold, so none of them is red for this.
