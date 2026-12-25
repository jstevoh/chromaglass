# 53-19b: a lab check for the plate's glow before the plate is built
Need: check
Item: 53-19b
Run: none until 53-19a (`src/lib/inkSpectra.ts`, `npm run blacklight` with nothing owed) is on main
Waits: Antigravity's plate build of real dye spectra (the UV Lamp dial, the emission in the plate's shader, the phone's control)
Added: 2026-12-25

`npm run blacklight` holds the model in node and says nothing of the plate. Before the plate is
built it needs a lab check written red: with the UV Lamp at 0 every look is unchanged to the
bit; with it up, a pool of fluorescein under a blue lamp reads green on the plate within the
model's numbers and a pool under a red lamp reads none; and the phone's control moves the same
dial. How many bands the plate carries is 18l-1a's choice, after a Mac `framecost` reading, and
is settled first.
