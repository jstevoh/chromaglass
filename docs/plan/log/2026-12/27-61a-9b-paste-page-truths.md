# 61a-9b: the paste page's defaults are checked, and its example stops when told no

Ships: 61a-9b

Found while reviewing 61a-9 (`kit/paste.md`, the one page a maker gives to an AI).

- **A stale default passed.** The `page` check read a dial's name and range and nothing else. With Oil Beads written by hand as `0.99` and `degrees` (the app says `0.07`, a level) all 6 lines were still ok. It now holds every default to the app and every unit and step to `kit/dials.json`: the same edit reads `324 of 325; not so for beads`. This had really happened a day earlier to `kit/dials.json`, when a default moved and no build was run.
- **The strip example kept asking.** It told the AI to "wait and retry cleanly on `denied`", while the contract says stop on `refused`, `licence` and `full`. A gadget built from it would have gone on asking a performer who had said no. It now points at the contract's own table.
- **A link that led nowhere.** The contract linked to `osc.md`, which is beside it in `docs/` and is not in the kit. It says the address the numbers are sent under instead. A new line follows every link in the page: to the web, to a heading on the page, or to a file the kit carries. The page as it was merged fails it (`3 of 4; nowhere: osc.md`).

`npm run kit -- --only=page`: 6 lines before, 8 now. The cold build (`docs/plan/needs/61a-9-cold-build.md`) is still owed. No control or screen changed, so there is no phone work.

## Found
- **61a-9b** Review of 61a-9: the page's check did not read defaults or units, its strip example retried on every refusal, and one link led nowhere. Shipped here.
- **61a-9c** *(S, Antigravity.)* Moiré Gap is called "Moiré Gap (mm)" on the desk and its unit in `kit/dials.json` is `level`, which the contract says means no unit. The contract's list of units has no millimetres. Add it to the list in `docs/link.md`, to `DIAL_UNITS` in `scripts/assistantSettingsTable.mjs` and to `UNIT_OF` in `scripts/kit.mjs`. Pass: `npm run kit -- --only=dials,page`, with the gap in `UNIT_OF` failing first.
