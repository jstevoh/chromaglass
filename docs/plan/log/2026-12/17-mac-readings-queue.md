# 46u, 46e-7e-8b, 13-native-1g, 50e-5, 53-5b-4, 47p-7c-2l: the Mac readings queued as needs

Ships: none

Six readings that only a real Mac can take are now `docs/plan/needs/` files with `Run:` lines, so
`npm run needs -- batch --mac air` and `--mac mbp` take them in one held session each and a
Mac has a full queue overnight. Nothing was run here (this is a cloud session): each file says
what the reading answers, what it waits on and which log line holds the number.

| Need file | Mac | Item |
|---|---|---|
| `46u-leandisplay-onebyte-any.md` | any | 46u |
| `46e-7e-8b-toprung-mbp.md` | mbp | 46e-7e-8b |
| `53-5b-4-framecost-mbp.md` | mbp | 53-5b-4 |
| `13-native-1g-macshell-3b-air.md` | air | 13-native-1g |
| `50e-5-openingtime-air.md` | air | 50e-5 |
| `47p-7c-2l-jitter-air.md` | air | 47p-7c-2l |

## Found
- **53-5b-4** The brief named `53-5b` (rungs-120 / stutter); those two are node harnesses a cloud session
  already runs in CI, so the Mac reading the plan actually owes is 53-5b-4's `framecost` at
  120 Hz, and that is what is queued. Its Air reading was taken on 2026-12-11.
- **47p-7c-2l** `47p-7c-2` itself is the table across the launch looks; its Air reading is `47p-7c-2l`, so the
  file is named for that item (the alternation twice, as 47p-7c-2l asks).
- **50e-5** `openingtime --cold` empties the Mac's shader cache, so it runs last in its file.

## Notes
- **46u, 46e-7e-8b, 13-native-1g, 50e-5, 53-5b-4, 47p-7c-2l** Their Mac reading is queued in
  `docs/plan/needs/`; the item stays open until a Mac's log is read into a log entry.
