# 19ak-67c: bisect main's Mac-only reds of 12-19 on the Mac they fail on
Need: mac
Mac: mbp
Run: npm run culprit -- --check 'The press and its lift' --back 40, then npm run heldpress at each suspect merge under maclock
Item: 19ak-67c
Waits: a Mac bisect of "The press and its lift" and heldpress on owner-mac-b (suspects #1754, #1755, #1753, #1747, #1752), and of "The show opens without stopping" there (red since deploy 1836)
Added: 2026-12-19

The bars of these lines are per Mac, and the cloud cannot run them at the Mac's step rate, so
`npm run culprit` only narrows them to the merges between the last green and first red deploy:

- "The press and its lift" and heldpress: red on owner-mac-b from deploy 1843 (03:24Z 12-19).
  Run `npm run heldpress` at each suspect's merge under maclock on that Mac.
- "The show opens without stopping": red on owner-mac-b on every deploy read since 1836 (02:06Z).
- 19ak-67b "A show night": red from deploy 1854 on the owner's Mac; culprit names #1767.
- 19ak-67d "The sound's renders, with a plate": flips; suspects #1748, #1783, #1785.
