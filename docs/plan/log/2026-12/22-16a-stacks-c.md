# 16a-stacks-c: Stack page and pairing note in the looks browser

Ships: 16a-stacks-c

Two bright looks stacked under Two Projectors blow out pink-white (Macro Bead over Cyberpunk Neon when filmed on the Mac, 2026-12-19). Stacked looks were previously mixed inside `Moiré pack` on the desk's Looks grid and inside `Light show` on the phone's Looks sheet, with no note explaining the pairing rule.

This PR adds:
- `STACK_PAIRING_NOTE` in `src/lib/stackedLook.ts`, shared by the desk and the phone: "Stack a dark-ground look over a lighter one. Two bright looks under Two Projectors add together and blow out pink-white (Macro Bead over Cyberpunk Neon)."
- A `Stacked` group in `src/lib/lookStills.ts` (`LookGroup`, `LOOK_GROUP_ORDER`, `lookGroupOf`) and `src/app/useLookLists.ts`, placing `stack-ferro-garden` and `stack-lava-star` in their own group at the end of the shipped groups while preserving their `pack: 'moire'` lock.
- An `All` / `Stack` view toggle (`looks-view-all`, `looks-view-stack`, default `All`) in `src/components/desk/LooksGrid.tsx` so the Stack page (`looks-stack-page`) shows the pairing note and stacked looks with their `Front: … · Back: …` labels, and the `Stacked` group in `All` view also displays the note. View resets to `All` on close/Escape so every shipped look remains immediately rendered for `looksgrid`.
- The same `STACK_PAIRING_NOTE` under the `Stacked` heading in `src/components/phone/PhoneStage.tsx` (`phone-stack-note`), keeping the first look chip above the fold (`55-3`) and keeping `PhoneStage.tsx` under the 100 KB size ceiling.
- Updated `src/components/GuidePanel.tsx`'s list of built-in look groups to include `Stacked`.

## Notes
- **16a-stacks-c**: Check owed: a check asserting the desk's `All`/`Stack` toggle, `looks-stack-page`, `looks-stack-note`, `phone-stack-note`, and that stacked looks sit in their own `Stacked` group on both surfaces.
