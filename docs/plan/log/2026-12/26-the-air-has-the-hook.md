# The runners' newest hook is on both Macs, and two checks runs share one without a red
Ships: 50h-26

**The Air.** Its installed hook is the same file as main's, `scripts/macrunner-setup.sh --dry` has nothing to
change, and its one runner is online with its own labels and port block. The hook's self-test there is 57 of
57 and the setup script's 18 of 18. So the Air will take this repository's pull requests once it is private.

**The MacBook Pro.** A pull request's checks run twice at once, on the fix of 50h-30:

| | before 50h-30 | after |
|---|---|---|
| green in each copy | 177 of 179 | 179 of 179 |
| minutes | 6:03 and 5:58 | 5:19 and 5:19 |

The later run was at the light runners' low priority and the earlier at normal, so the shorter time is not the
fix's doing. `touchtime`, `nativesoakprobe`, `ndiout` and `tiers`, two at once for three rounds, were green 6
of 6 each; `touchtime` was red in 3 of 6 before.
