# 54r-1n-t: a keep that fails no longer stops the plate being kept

Ships: 54r-1n-t

Every three seconds the liquid ring keeps a small copy of each layer, so that a lost GPU
comes back as the same liquid. One keep runs at a time per layer, held to that by a busy
mark, and `keepLiquid` cleared the mark only when the read came back. A read that threw
(no memory for its copy, on a machine short of it) never cleared it: that layer was not
kept again until the next GPU loss or a reload. A loss after it would have laid liquid as
old as the last good keep, minutes or hours stale, and nothing said so but one uncaught
rejection in the crash log.

The mark is now cleared however the read ends. A keep that throws costs its own moment and
the next one is asked for at the next three seconds, on fresh scratch (54r-1n-k already
leaves a failed read's scratch to be replaced). The throw is caught and counted:
`chromaglassDebug().ring()` says how many keeps have failed and what the last one said.

`npm run keepliquid`, one new line, software WebGPU: four keeps asked of the show's own
`keepLiquid`, the second one's third copy to plain memory made to throw a `RangeError`.

| | before | after |
|---|---|---|
| the four keeps | landed, lost, never asked, never asked | landed, lost, landed, landed |
| moments held | 1 | 3 |
| newest moment against a keep taken alone | 5 of 5 fields equal | 5 of 5 fields equal |
| rejections nobody caught | 1 | 0 |
| what the report says | nothing | 1 failed, with the error |

No control or setting changes, so there is nothing to add on the phone.

## Notes

- **54r-1n-t** was read in the code and has still not been seen in a show. The check makes
  the throw itself; no Mac was run out of memory for it.
