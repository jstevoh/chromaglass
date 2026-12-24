# 19ak-76: a deploy shard outwaits a long batch in the film lock

Ships: 19ak-76

The first shard with the films' turn (19ak-75), `open` of run 51532881502, found a batch of readings
already holding the film lock on the MacBook Pro. The turn was given, its 15 minutes went to that
batch, the shard waited its 30 more and failed without running one check; the batch ran 78 minutes.

A film-lock holder is never cut short and nothing in line says how long it will be, so the shard now
waits up to 90 minutes for it (30 before), the limit maclock itself puts on a lock by default. The
step's bound on the owner's Mac goes from 49 to 109 minutes and the job's from 75 to 135; the checks
keep their 25. Publishing is not held: `Build and deploy` runs beside the shards.

Measured by `node scripts/filmturn.mjs --selftest`, which now reads the waits and the bounds from the
files themselves: 107 minutes of waiting at the most fit the step's 109, and the checks after it the
job's 135.

## Found
- **19ak-76** (S, shipped here): a batch over 30 minutes in the film lock costs a deploy its shard.

## Notes
- A batch of readings that takes the lock once per piece, not once for all of them, lets films and
  shards in between its pieces.
