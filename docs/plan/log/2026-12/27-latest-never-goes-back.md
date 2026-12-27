# 13-train-11: an older merge cannot publish over a newer one on Latest

Ships: 13-train-11

At 2:58 AM Pacific on 2026-12-27 two merges reached main 16 seconds apart (#2567, then #2523). The newer one's gate answered 5 seconds sooner, so its deploy went first (2:58:52 to 3:00:14), the older one's waited and went second (3:00:19 to 3:01:22), and chromaglass.art/latest ended on the older commit with every run green. A hand run put main back at 3:05.

The deploys' shared group stops two publishes overlapping. It takes them in the order they reach it, which is not the order they merged, and each run published its own commit. Two more ways to the same place, found reading it: a promote that waited behind a merge put Latest back to main as it was when the promote was asked for, and an older run reaching the group cancels a newer one waiting there.

Now both publishing jobs check out `main` once they hold the group and publish its newest commit to Latest. Main only moves forward and one job holds the group at a time, so no publish can be older than the one before it. Stable is untouched: the same input, the same moment, the same commit.

Going back on purpose: a hand run of `deploy.yml` with `latest=<older sha of main>`. It stays until the next publish.

`deploygate.sh`'s "nothing to publish" took a run's own commit for the one it put up. It now also asks that no other deploy started in between and that main just before the push has the same site files, or a merge published by another's run and then reverted would have stayed on Latest.

`npm run latestorder` (new, 22 lines, 4 seconds) runs the workflow's own steps in that night's order against a stand-in site:

| | before | after |
|---|---|---|
| newer merge first, older second: Latest ends on | the older | the newer |
| a promote asked for before the newest merge: Latest ends on | the older | the newer |

## Found

- **13-train-11** (S): an older merge's deploy can publish over a newer one's on Latest.
- **13-train-12** (S, open): a promote waiting in the deploys' group is still cancelled when another merge's deploy queues, so whoever starts one has to check it went green (`docs/ci.md`). GitHub now lets a group keep more than one waiting run (`queue: max`), which would end that; it would also publish every merge of a burst in turn, so the promote wants it and the deploys do not.
