# The packed kit lets the add-on tester list its own two packages

Ships: none

The packer (61d-1) merged while the add-on tester (61c-4, #2746) was still open. The packer takes
every file of `kit/`, and the tester runs an add-on in the app's own sandbox, two WebAssembly
packages that `kit/package.json` lists. So #2746 turned `npm run kitpackcheck` red with one line,
"it needs no package but, on Node 20, ws", through no fault of its own: the page and the check were
both written before there was a tester.

The tester cannot do without them. A sandbox written for it alone would be a second set of rules, and
the point of trying an add-on is that it gets the app's. Listing them in the root's package.json
would have `npx chromaglass-mcp` fetch a sandbox the server never starts. So they stay in
`kit/package.json`, where Node looks first, and `npm install` in `kit/` brings them.

The line is now narrower in one way and wider in one. Wider: a package may be listed by the nearest
package.json. Narrower: only the tester may ask for one, each at one exact version, and nothing else
may be built on the tester, so the checker, the pretend show and the server still start with nothing
installed. The rule (`unlisted`, `scripts/kitpackrules.mjs`) is asked about seven made trees with one
fault each before it is asked about ours.

Measured: on main, all lines on their own pass before and after (11, then 12 with the made trees). On
main with #2746 in it, 1 of 11 failed before and 12 of 12 pass after; with a floating version and the
checker importing the sandbox put in by hand, the line fails and names both.

## Found

- **61d-1b** In the packed tree with nothing installed, `node kit/try.mjs` ends in Node's own stack
  trace for the missing package. It should say one sentence: run `npm install` in `kit/` first. Add
  the same to where the public README and `kit/MAKERS.md` come to name the tester.
