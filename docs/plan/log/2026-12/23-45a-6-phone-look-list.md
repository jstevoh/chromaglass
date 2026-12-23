# 45a-6: the phone's look list groups the moiré pack

Ships: 45a-6

`phoneLooks` had already moved out of `App.tsx` into `src/app/useLookLists.ts` (PLAN 34b-6),
but it still carried its own copy of `groupOf` and `order` without `'Moiré pack'`, so the
pack's seven looks sat under `Light show` on the phone instead of their own group like the
desk's `LooksGrid`. `useLookLists` now reuses `lookGroupOf` and `LOOK_GROUP_ORDER` from
`src/lib/lookStills.ts`, with `'Yours'` kept last.

Measured with `node scratch/verify-useLookLists.mjs` (rendering `useLookLists` via
`react-dom/server` and comparing against `groupedShippedLooks()`):
- Before: phone `Light show (44), Photograph (1), Closeup (3), Stacked (2), Yours (1)` vs desk `Light show (37), Photograph (1), Closeup (3), Moiré pack (7), Stacked (2)` (`FAIL mismatch`).
- After: phone `Light show (37), Photograph (1), Closeup (3), Moiré pack (7), Stacked (2), Yours (1)` matching desk (`ok`).

## Notes
- **45a-6**: `src/App.tsx` did not need to change because `phoneLooks` already lives in `src/app/useLookLists.ts`.
