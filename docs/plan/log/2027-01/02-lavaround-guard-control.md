# lavaround reads again: the oil dye's hook no longer hangs on the guard's numbers

Ships: none

`npm run lavaround` printed nothing and exited 1 on the Air's Metal, 2027-01-02, on main (4b9a22544) and on PR 2305 alike: `oilDyeCarry: the oil's kernel no longer reads as expected at: let g = vec2f(-8.0, 8.0);`. Its third line puts the old -0.25..1.25 limits back in `oil.ts` to see oil destroyed. Since #2300 (2026-12-25) `oilDyeCarry.ts` builds its own copy of that kernel by finding the same line, numbers and all, so the control threw as the page loaded, before its lamp was laid, and the check prints only when every lab has run.

The hook now asks for the line's start, `let g = vec2f(`, which is still held to one place in the kernel. Measured by building the module alone (esbuild, no GPU):

- As shipped, the shader text is the same before and after, byte for byte (sha256 6fa2110d01f95996).
- With the control's limits back: before, it throws; after, it builds and the dye's copy has the old limits too.

## Found
- **19ak-109**, open. The controls that rewrite the source have died this way three times in `lavaround` alone (19ak-63 d, #1977, #2300), and only a Mac run says so. A node check that builds every control's bundle without a GPU would say it on the PR that breaks one.
