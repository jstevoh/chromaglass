# 13-native-9e: the plate helper's crash, two readings the MacBook Pro still owes
Need: mac
Mac: mbp
Item: 13-native-9e
Run: under maclock, (1) `CG_DAWN_NODE=<an unrepaired dawn.node> node scripts/dawnmaps.mjs --only-built`, which has only been run on the repaired build there; (2) once a native release carries the repair, `CG_DAWN_NODE=<the dawn.node inside that app> npm run helperlives -- --control <an unrepaired dawn.node> --runs 24` (about 65 minutes).
Waits: (1) exits 1 with the destroy or unmap runs dying, as it does in the cloud; (2) no launch of the release's build ends by itself, and the control's deaths are enough that the script stops saying the count proves little.
Added: 2026-12-26

On 12-25 the unrepaired build died in 1 of 8 launches and the repaired in 0 of 8, which chance alone
would give a third of the time. The repair's proof is `dawnmaps`, which the repaired build passes on
that Mac in all four arms; (1) shows that the test bites there too, and (2) is the count a show can lean on.
An unrepaired build is any `dawn.node` made by `mac/dawn/build.sh` before this item, or the one inside
native release 1.3.3739.
