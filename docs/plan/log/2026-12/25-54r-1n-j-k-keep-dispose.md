# 54r-1n-j, 54r-1n-k: the ring's keep makes no bind group, and outlives its solver

Ships: 54r-1n-j, 54r-1n-k

The liquid ring keeps the plate every three seconds, thousands of times in a three hour
show. 54r-1n-i gave a keep one set of textures and buffers for the solver's life; two
loose ends were left.

**A bind group a keep (54r-1n-j).** The fold of the live beads into the carried mix, in
`mixCarried`, still made its group each time. It is no GPU memory, but WebKit may hold its
proxy as it held the textures'. A keep now asks its `KeepPool` for the group, held by the
texture view it reads. A grid move still makes its own: it happens once.

**A moment lost when the solver goes (54r-1n-k).** A solver let go while a keep was being
read (a grid move does this) destroyed the buffers that were mapping, so the read rejected
and the ring had a gap. The pool now owns its scratch and counts the reads in flight.
Letting it go with one running waits for that read, then destroys everything. Every way
out of a read counts it out, a throw half way included, and a read that failed leaves its
scratch to be replaced rather than used again.

`npm run keepliquid`, two new lines, software WebGPU, a 384 cell plate on a thin gap (beads
only fold there, and a 256 one takes no smaller copy at all):

| | before | after |
|---|---|---|
| bind groups in three keeps, plate still | 8, 1, 1 | 6, 0, 0 |
| eight more, a step between and each field turned to its other side | 4, then 1 each | 4, then 0 each |
| kept through held groups, against new scratch, on each side | 5 of 5, 5 of 5 | 5 of 5, 5 of 5 |
| solver let go with 5 maps pending: moment kept | no, 0 of 5 fields | yes, 5 of 5 byte for byte |
| buffers and textures left after it | 0 of 22 | 0 of 22 |

The controls: a move's carry still makes its group, and the device lost in the same place
still gives no moment. A held group reads a held source, so a build whose pool ignored the
source was tried too: it makes no groups and hands over the wrong side's liquid, and the
line fails on it (2 of 5 fields equal). A step on this plate swaps each field an even number of
times, so stepping alone never met the other side; the check turns the fields itself.

No control or setting changes, so there is nothing to add on the phone.

## Found

- **54r-1n-t** A throw inside a ring keep leaves the ring stopped. `liquidRing.ts` clears its busy mark
  in `then` with no `catch`, so a keep that throws (no memory for the copy) would leave
  that plate's ring keeping nothing for the rest of the show, and an unhandled rejection.
  Not seen happening; read in the code. Clear the mark in `finally`, with a check that a
  keep which throws is followed by one that lands.

## Notes

- **54r-1n-j** was written to wait for the Lava Lamp arm. It is closed without one: the group is
  gone whatever that arm says. No memory reading was taken on a Mac, so this claims the
  counts above and not a slower growth.
