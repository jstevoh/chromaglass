# 54r-1n-s10: the native soak's memory marks read only the app it launched

Ships: 54r-1n-s10

The 12-24 show soak failed one mark, memory, with +191% from minute 60. The app had held: its
WebContent footprint fitted -8.5 MB an hour, WebKit Malloc +24, the GPU process +9. The soak summed
every WebKit process that had appeared since the app started, and a debug build left running on the
same Mac came up halfway through with a GPU process of about 3.65 GB.

The owner approved changing what the mark reads (the bar is unchanged). A WebKit process is now the
app's when its parent is under the app, or when launchd lists it in the domain of one of the app's
processes (`launchctl print pid/N`, the `services` block). The request also allowed the "responsible
pid"; it was measured on macOS 27.2.1 and does not tell two apps apart: two apps started under one
launcher, one orphaned, and all six of their WebKit helpers reported the launcher's pid. The launchd
listings held each app's own three helpers and none of the other's.

Apple says that listing is not for programs to read, so it could change and leave the soak adding up
an app without its page. A new mark holds it: every minute judged found the app's WebContent and GPU
processes.

Checked in the cloud: `npm run nativesoakpage`, with 11 new lines in `scripts/nativesoakowntest.mjs`:
a stray app's three WebKit processes beside the soak's own are left out; over an hour in which the
stray grows, the 50 MB an hour mark passes on the app's own WebContent (+0.0) and fails on the sum of
every WebKit process (+1822.3); an unreadable listing fails the run.

## Found

- **54r-1n-s10** The native soak's memory marks summed every WebKit process that appeared after the app
  started, so another app on the same Mac could fail a soak. Found by the 12-24 show soak; fixed here.
- **54r-1n-s11** The Metal wall soak (54r-1n-s2) and the show soak have not yet run with this filter
  on a Mac for longer than a short trial: read the new mark's line in the first long run.
- **54r-1n-s12** The 25% memory mark of the page-plate soak adds up whatever processes it finds each
  minute, so a WebKit process replaced halfway takes its growth with it (a made run: a GPU process
  leaking 900 MB/h, replaced at minute 100, reads +5%). The Metal arm's mark fails on a replaced
  process. Making this one as strict waits on seeing whether WebKit retires processes in a long run.
- **54r-1n-s13** The probe watcher (54r-1n-e) still takes any WebKit process that began after the soak
  as the soak's, so a heap or vmmap aimed at another app's page would have this soak's seconds excused.
  The memory marks no longer go by that list; the watcher could ask launchd the same way they do.

## Notes

- **54r-1n-s10** Main went red on 12-25 at the lab parts' 18-minute room (lab48 18.4 min, two merges each adding a
  check to it). This change moves `caustics` to lab6 (13 to 15.2 min; lab48 to 16.2), the same
  move PRs 2181 and 2194 carry. No check or bar changes.
