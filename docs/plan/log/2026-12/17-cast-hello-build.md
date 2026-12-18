# 14k: a projector window from another build says so

Ships: 14k

The projector window outlives the page that opened it, so a desk that reloads onto a new deploy (or a
Mac app that updates) can be driving a wall window from the build before, and nothing at the desk said
so. The receiver's hello now carries its build, `castBuildTag()` in `src/lib/castBuild.ts`: the release's
name plus the `src/gpu/**` digest (`SOLVER_BUILD`), because the name alone is the same on every pull
request's app and every website deploy. Both of the receiver's hellos (the Presentation connection and
the BroadcastChannel) send it; both of the sender's handlers in `useCastSender` read it through one
`onHello`, which compares with `castBuildNote` and still answers with the full snapshot as before. A
window from another build, or from before the field existed (no build is "an older build"), raises
`receiverBuild`, and `ProjectorBuildChip` (amber, dismissible, stacked under the fill chip) says
"The wall window is <build>: close it and send to the wall again". The chip is `fixed`, capped at the
viewport and truncating, so the phone layout carries it too; the phone is a remote, not a cast sender,
so there is no second code path. A fresh window or a changed note asks again after a dismissal.

`App.tsx` is over its size budget, so the two chips are mounted by one new `ProjectorChips` and the
file shrank by a few bytes. `npm run castbuild` (node, known answers plus a wiring guard on both
hellos and both handlers; a mutant that puts the bare hello back on the receiver fails three lines).

## Found
- **14k** The relay's mirror (a network display) says `hello` to the relay, which counts it and never
  tells the controller which build it is, so a LAN display from another build is still unnamed. It
  needs `build` on `RemoteMessage`'s hello, the relay passing it on, and the same note on the desk.
- **14k** The show tag (item 0.8) this item was ordered after does not exist in the code (no `showTag`); the
  build tag stands alone and the tag can join it when 0.8 lands.

## Notes
- **14k** The chip's look on a real second window left open across a deploy is not photographed here; the
  answers it shows are the node check's. Nothing waits on another lane.
