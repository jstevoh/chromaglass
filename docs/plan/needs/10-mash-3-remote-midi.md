# 10-mash-3: Mash-up and Re-roll colours from the phone remote and a controller
Need: check
Item: 10-mash-3
Run: `npm run mashup -- --owed=remote,midi`
Waits: Antigravity, by brief, after the show (2027-01-19): build the two rolls on the remote and as MIDI actions until both owed lines pass, then take `remote,midi` out of `--owed` in `scripts/checks.json`
Added: 2027-01-02

The check is written and its two lines are red without `--owed`:

1. `remote`: `lib/remoteProtocol.ts` names the actions `'mash'` and `'recolour'`, and
   `app/useRemote.ts` sends them to `luckyPlate('mash')` and `luckyPlate('colours')`, so the
   remote gets the desk's mixing rules and its Undo.
2. `midi`: `lib/midi.ts` names the same two actions with the labels `Mash-up` and
   `Re-roll colours`, and `App.tsx`'s `runAction` answers them: `case 'mash': luckyPlate('mash')`
   and `case 'recolour': luckyPlate('colours')`. `App.tsx` is at its ceiling too, so make room first.

The trap: `src/components/RemoteControl.tsx`, `src/components/phone/PhoneStage.tsx` and
`src/lib/midi.ts` are at their size ceilings (`npm run sizes`), so the buttons and the table rows
go in modules beside them, or a split comes first as its own pure-move PR. The desk's and the
phone's buttons are `components/desk/PartRolls.tsx` and `components/phone/PhoneRolls.tsx`.
