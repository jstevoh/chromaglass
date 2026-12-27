# 53-19b: a lab check for the plate's glow before the plate is built
Need: check
Item: 53-19b
Run: none until 53-19a (`src/lib/inkSpectra.ts`, `npm run blacklight` with nothing owed) is on main
Waits: 18l-1a's band count, then a Claude Code design of how the plate holds a named fluorescent ink; then this check; then Antigravity's build (the UV Lamp dial, the emission in the plate's shader, the phone's control)
Added: 2026-12-25

`npm run blacklight` holds the model in node and says nothing of the plate. Before the plate is
built it needs a lab check written red: with the UV Lamp at 0 every look is unchanged to the
bit; with it up, a pool of fluorescein under a blue lamp reads green on the plate within the
model's numbers and a pool under a red lamp reads none; and the phone's control moves the same
dial. How many bands the plate carries is 18l-1a's choice, after a Mac `framecost` reading, and
is settled first.

Tried 2026-12-26 and not written, because it could only be written by guessing the build. The plate
holds no fluorophore: its dyes are palette colours with fitted absorption (`src/lib/dye.ts`), so a
lab cannot lay "a pool of fluorescein" until something says how a cell names its ink, and 18l-1a
(three bands or six) is what decides that. The half that can be written today, "every look is
unchanged with the lamp at 0", passes on `main` and proves nothing, and a check that the dial
exists would pass a dial that does nothing.
