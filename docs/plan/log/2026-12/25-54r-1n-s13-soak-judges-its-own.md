# 54r-1n-s13, -p: the soak's probe holds and look marks judge only its own run

Ships: 54r-1n-s13, 54r-1n-p, 54r-1n-g2

Two ways the native soak judged the wrong thing. The owner approved changing what both accept.

**Whose page a probe is on (s13).** The probe watcher took any WebKit process that began after the soak
as the soak's, so a `heap` or `vmmap` on another app's page was counted as a hold of ours and held time
came off the frame, gap and stall reads. It now asks launchd which WebKit processes are the app's, as
the memory marks do (s10). A probe on a page launchd could not be asked about is a blind look, not a
clean one. Exit 125 from `launchctl print` (no domain to list) counts as an answer, so one such process
cannot leave every page unsettled for the whole run.

**The look marks (p, g2).** A look was read only from the minute rows after its Go. At
`--look-minutes 1` the only row inside a look's time already showed the next look, so a run that
changed every look read "0 of N seen"; at 0 it failed "0 of 0". The page now reads the glass at the
end of each look's time. That reading stands in only where no row fell inside the time: a row that
read another look still fails. No Go is made in the set's last 15 s, and a run that asked for no looks
passes, saying so.

Fed samples only (node, no Mac): at one-minute looks the rows alone see 0 of 5 and the end reading
sees 5 of 5; a Go that does nothing still fails (1 of 5), and that check goes red when the reading is
taken from the look asked for instead of the glass.

The page-plate memory mark's line now also names a WebKit process replaced mid-run. Its pass or fail
is unchanged.

## Found

- **54r-1n-s14** A probe aimed by name (`heap com.apple.WebKit.WebContent`) while another app's page is
  also running is still counted as the soak's: ownership is settled for process ids only. Which
  process the tool reads in that case is not known here; a Mac can say.
- **54r-1n-s15** The look marks pass a look one row read correctly even if later rows in its time read
  another: a look that did not stay is not a failure. It was so before this change.

## Notes

- **54r-1n-s11** Still owed: the own-process mark line read in a long run on a Mac
  (`docs/plan/needs/54r-1n-s11-mbp.md`).
- **54r-1n-s12** Not closed. The line now says when a process was replaced; whether that should fail the
  25% mark waits on the long run.
- **54r-1n-a** Not touched. A soak of the packed app needs a check door in a signed build, which is the
  native app's code and outside the soak scripts.
