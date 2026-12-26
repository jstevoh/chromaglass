# 50h-23: turn on the lab parts on a Mac, and read which agree
Need: mac
Mac: mbp
Item: 50h-23
Run: `gh variable set HOME_PARTS --body '{"owner-mac-b":["lab*"]}'`, then the nightly sweep
Waits: about 865 of the lab's 900 minutes on GitHub's machines a full sweep, most of what a private repository would be billed for
Added: 2026-12-26

A cloud session cannot read or set a repository variable, so the switch is set from a Mac's session.

1. `gh variable get HOME_PARTS` first. The line above replaces the whole value: keep what it has.
   `owner-mac-b` is the machine to prove on. A third Mac's runner starts nothing while the repository
   is public, so do not name it yet.
2. Let two sweeps run with the switch on. Each costs Linux the whole lab as today and the Mac about half
   an hour of drawing, plus about a minute a part to install (an estimate from eight checks, not read).
   Do both while the repository is public: Linux's side is free until then.
3. `npm run labhomes -- --agree` prints what agrees, what differs and where. `--write` records the
   agreed ones in `scripts/labagreed.json`; send that as a pull request.
4. Each check it prints as `differs` stays on Linux, and wants a look of its own: read it on the Mac by
   itself first. Seen red on a Mac's Metal on 2026-12-26: `leandisplay` shares 1 and 2 (one byte of
   102,400 off, where the line asks for the same bytes), `passtimesapp` (cause not known) and `webgpu`'s
   camera line, once. `physics` was red there and on Linux.
5. Read the minutes of the first sweep after that pull request: what is left on Linux should be the eight
   checks marked in `checks.json` (33 minutes) and the ones that differ.
