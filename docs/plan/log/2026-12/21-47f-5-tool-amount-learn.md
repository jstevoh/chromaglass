# 47f-5: MIDI learn for every tool's Amount

Ships: 47f-5

`toolAmount` MIDI targets (`src/lib/padTarget.ts`) were gated by `isPadTool`, so `magnet`
and `spin` could not be saved, loaded or labelled as `toolAmount` bindings, and neither the
desk's Amount slider, its Tool Options popover, the phone's Amount sheet, the MIDI panel,
nor the controller surface offered a learn path for tool Amounts outside the APC40 mkII's
eight factory knobs.

- Widened `ToolAmountTarget.tool` to `AmountTool` (`AMOUNT_TOOLS`: `PAD_TOOLS`,
  `PAD_EXTRA_TOOLS`, `'magnet'`, `'spin'`), keeping `isPadTool` and `PAD_TOOLS` unchanged so
  pad/hand targets and the APC40's eight device knobs keep their own list. Added
  `AMOUNT_TOOL_LABELS`, `ACTIVE_AMOUNT_TOOLS` (leaving out `rings` while `VORTEX_ON_HOLD` is
  true) and `isAmountTool`; updated `cleanPadTarget` and `padTargetLabel` to use them.
- Widened `MidiHost.toolAmount` / `setToolAmount` (`src/hooks/useMidi.ts`) and `usePadHits`
  to `AmountTool`, and ignored non-CC events while learning `toolAmount` (since `toolAmount`
  only applies CC messages).
- Added a shared `ToolAmountLearn` button and `toolMidiOf` helper (`src/components/ToolAmount.tsx`),
  plus `stirbar` and `rings` display names in `TOOL_NAMES`.
- Wired `toolMidi` through `useDeskHandlers` (with `toolProps` so `src/App.tsx` shrinks instead
  of growing past its ceiling), `DeskProps`, `deskEqual.ts` (`toolsEqual`), `DeskPanels.tsx`
  (`ToolsBody` inline chip next to the Amount slider and inside `ToolOptions`), and
  `PhoneStage.tsx` (below the phone's Amount slider, reusing `midiProps`).
- Added a `Tools` tab in `MidiPanel.tsx` covering every active tool's Amount (with `enc`/`abs`
  mode support and music-learn explicitly disabled for `toolAmount`), and a `Tool Amounts`
  section in `ControllerSurface.tsx`.

## Notes

- **47f-5**: `PAD_TOOLS` and the APC40 mkII factory map's eight device knobs (CC 16–23) stay
  unchanged as the eight grid tools; `stirbar`, `magnet` and `spin` are learned onto any CC
  through the desk Amount row, Tool Options, the phone Amount sheet, the MIDI panel's Tools
  tab or the controller picture. No existing check covers learning `toolAmount` for non-pad
  tools end to end yet (noted as check owed in the PR body).
