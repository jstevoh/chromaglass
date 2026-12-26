# 54r-0c-2c: where the Air's missing offers go in the ambient TV line
Need: mac
Mac: air
Item: 54r-0c-2c
Run: npm run macshell
Waits: the ambient TV line of `macshell`, red on the Air (22 drawn, 30 of 120 turned away); nothing in the show waits on it
Added: 2026-12-25

Read the ambient TV line on `main` at or after this item's PR. It now prints how many offers were
held because the GPU still had two frames to finish. Expected on the Air: about 22 to 28 drawn,
as many turned away, and 64 to 75 held, adding up to about 120.

- If it adds up, the cap works and the Air is drawing too slowly for the bar to be reached: 45
  turned away needs a plate drawn at about 45 a second or better. Then the question is the
  owner's: judge turned away and held together (at least 45 of 120), or read this line only on a
  Mac that draws 60. No bar changes without that answer.
- If held is small and offers are still missing, the diagnosis is wrong: something else drops them
  between `askFrame` and the draw gate (`src/engine/frame/run.ts`).
