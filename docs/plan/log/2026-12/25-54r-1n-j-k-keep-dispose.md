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
Letting it go with one running waits for that read, then destroys everything.

`npm run keepliquid`, two new lines, software WebGPU, a 384 cell plate on a thin gap (beads
only fold there, and a 256 one takes no smaller copy at all):

| | before | after |
|---|---|---|
| bind groups in three keeps, plate still | 7, 1, 1 | 6, 0, 0 |
| bind groups a keep, a step between, eight keeps | 1 each | 0 each |
| solver let go with 5 maps pending: moment kept | no, 0 of 5 fields | yes, 5 of 5 byte for byte |
| buffers and textures left after it | 0 of 11 | 0 of 11 |

The controls: a move's carry still makes its group, and the device lost in the same place
still gives no moment.

No control or setting changes, so there is nothing to add on the phone.

## Notes

- 54r-1n-j was written to wait for the Lava Lamp arm. It is closed without one: the group is
  gone whatever that arm says. No memory reading was taken on a Mac, so this claims the
  counts above and not a slower growth.
