# 61c-7: show Waiting for your hand on the Add-ons panel

Ships: 61c-7

When the show guard refuses an add-on's `dial` request with `reason: 'hand'` (after a reload, a look change, or a hand on the dial), `src/app/addonsNow.ts` previously forwarded the answer only to the sandbox worker, leaving the Add-ons panel silent for up to 10 s so the add-on looked broken.

`src/app/addonsNow.ts` now tracks per-add-on held dial keys from the guard's `reason: 'hand'` refusal, sets an optional `waiting` line (`Waiting for your hand on <dial> (up to 10 s).`), clears each key immediately when a later `dial` reply naming it succeeds (ignoring non-dial `ok: true` replies such as `read` or `drop`), and falls back to a hold timer when no later `dial` arrives. Turning the add-on off or ending it clears `waiting` immediately. `src/app/addonsDoor.ts` and `src/app/addonShelf.ts` carry `waiting` to `src/components/AddonsPanel.tsx` (used by both the desk panel and `src/components/phone/PhoneAddons.tsx`), which renders it in a neutral `data-testid="addon-waiting"` status pill without touching `addon-words` (kept strictly for why an ended add-on stopped).

## Notes
- **61a-10**: the alternative half of 61c-7 noted in #2555 — having the guard stop guessing a hand from reports after a reload or look change once the page sends `hand-moved` — remains open with 61a-10.
- **61c-7** check owed: assert in `scripts/addondesk.mjs` (both desk and phone) that an add-on refused with `reason: 'hand'` shows `addon-waiting` with `"waiting for your hand"` while `addon-words` stays empty, stays visible across `read` replies, clears when the hold ends or the switch turns off, and clears via timer for a one-shot add-on.
