# Register the two owed checks: `pourstreaks` (lab45) and `lensfile` (logic)

Ships: 31f-5b

Two needs files asked for a `scripts/checks.json` line that a merged item had left unregistered, so
its check ran only when someone remembered to. Both were run on main (81fa0c1) before being
registered, and no bar, line or input moved.

- **31f-5b**, `npm run lensfile` ("Own Lens Types"): a node harness in the `logic` shard, so a pull
  request runs it too. Main 46/46 in 0.2 s: the `*.lenses.json` round trip, ranges held with a
  warning, Classic's defaults for a field left out, Pro-only save and load, `lensOwn` kept at its
  real length.
- **38w-3**, `npm run pourstreaks -- --owed=streaks` ("A pour of a lower-tension liquid lays a
  film"): `PW_WEBGPU=1`, a lab part of its own, `lab45`. Main 4 held, 0 failed, line 2 (the radial
  fingers) owed: angular contrast 0.003 for milk against a bar of 0.1, and 0.003 for the control.
  Lines 0, 1 (reach x6.26), 3 (tau 3.00 s) and 4 (only milk lays a film) hold the pour film that
  merged in #1749. The PR that builds 38w-3b takes `streaks` out of `--owed`, and the check then
  holds it to the fingers on every deploy.

Both needs files are deleted, and `docs/checks-map.md` has a row for each.

## Notes

- **38w-3**: the needs file asked for "about 2 minutes" for `pourstreaks`; a cloud session's
  SwiftShader reads 4.9 minutes (wall, one run), so its minutes are the slow tier's,
  4.9 x 1.65 = 8.1. No lab part has 8 minutes of room under PART_ROOM's 18 (the emptiest is lab41
  at 10.2), hence `lab45`. Revise `minutes` from main's first runs: under 5 on GitHub's runner and
  it can join a part with room, and `lab45` can go. Registered here; `--owed=streaks` leaves with
  38w-3b.
- **38w-3b**: it is now held on main's deploys by `pourstreaks` line 2 (angular contrast 0.003
  against a bar of 0.1, and 0.07 over the control); the PR that builds it takes `streaks` out of
  `--owed` in `scripts/checks.json`.
- **31f-5b**: closed by this entry's registration of `lensfile`.
