# 19k-13: five long checks move out of Measure's `logic` part

Ships: none

`Measure · logic` was at its 35-minute limit: on 2026-12-26 one pull request
ran all 202 of its checks green in 34 min 18 s (34 min 54 s for the job) and was
then cancelled by the limit, and two others took 34.6 and 34.7 minutes. A fast
runner did the same list in under 20.

The five longest checks moved, by their `shard` in `scripts/checks.json` and
nothing else. No check, bar, expected answer or limit changed. Seconds are from
the slow run's log and a fast one's:

| check | slow | fast | now in |
| --- | --- | --- | --- |
| The slosh | 281 | 140 | `sound` |
| The desk | 222 | 92 | `sound` |
| The drops | 126 | 68 | `sound2` |
| The spun dish | 109 | 51 | `sound2` |
| The Apple TV app's sign-in against the Worker | 107 | 45 | `sound2` |

| part | before, slowest of the day | after, expected on the same runner |
| --- | --- | --- |
| `logic` | 34.7 min | about 20.6 |
| `sound` | 11.3 | about 19.7 |
| `sound2` | 13.6 | about 19.3 |

All three sit about 14 minutes under the limit and under the 21-minute warning
line, with no extra runner. A new part would have given more room and cost one
more hosted job on every pull request.

## Notes
- **19k-13**: the room warning fired on the slow runs ("warning past 21") and
  the part still reached the limit, because a warning on a green run's page
  goes unread and most new checks are written into `logic`.

## Found
- **19k-22** (E, S, open): a Measure part's room is only a warning. Lab entries
  carry `minutes` and fail `npm run checks` when a part overfills; give the other
  Measure parts the same, or pack them as `scripts/labparts.mjs` packs the lab,
  so the next full part is red on the pull request that fills it.
