# types.ts back under the size limit

Ships: none

`npm run sizes` was red on `main`: `src/types.ts` was 102,769 bytes against 102,400. #2063 and #2064
each fitted alone and not together, so every pull request merged with `main` went red as well.

`SceneMapping`, the shape of one patch cord, moved whole to `src/typesCord.ts`. `types.ts` still
exports it, so no import changes and the limit stands.

`npm run deskmemo` reads the cord's fields out of that source, so it now reads them from the new file:
38/38, and the same number of fields.

## Found
- **47g-10** (S, open): `npm run layerpull` (47g-7, #2057) fails 4 of its 7 lines on `main` under
  software WebGPU. The soap drop does not open the layer: its centre is at 0.999 of the depth against
  a bar of 0.8. Dye is not kept: off by 4.5e-5 for alcohol and 2.2e-5 for soap against 1e-5. The run
  on a real GPU that 47g-7 was owed at merge is still owed.
