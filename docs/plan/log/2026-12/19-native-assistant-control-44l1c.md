# 44l-1c: Assistant Control in the native Mac app's Show menu

Ships: 44l-1c

The native app's Show menu now carries **Assistant Control (Home & Pro)** with its four modes
(Off, Suggest, Play, Full) under the same ids and titles as the Electron app's, so Gate A row 19
(PLAN 54n-A) is met in code. The menu stays a pure function of the helper's state
(`ShowMenu.items`): the helper's `state` line now carries `assistant` (the show server's
`assistantSwitchState().mode`), and the submenu and its radios are grey and unticked below
Home, as Electron's are. A pick asks the helper `{do: 'assistant', mode}`, which calls the
show server's own `setAssistantSwitch`, so the licence rule (no mode but Off below Home) and the
file the server writes (`<data>/assistant`, 0600) stay the server's; a refusal is shown as a
note with the server's reason, and the tick follows the server's answer, never the click.

Checked in the logic shard (`npm run macshell -- --core`, Linux, on every PR): the menu's
ids, titles and enabled/checked state for a Free, a Home and a Pro state; the helper with a
forged Pro key sets `play`, answers ok, writes the file and reports it in its next state; the
packed helper (Free) refuses `play` with the licence reason, keeps `off` and writes no file.
The Mac part (`npm run macshell`, host pick) picks Suggest in the real menu, waits for its tick,
and picks Off again.

## Found
- **54n-A**: Gate A rows still owed after this: 3 minimised wall, 6 packed app, 7 quit frees
  the port, 9 installed copies move over, 11 refused sound says so, 14 second song from files,
  21 full screen with the notch, 22 phone remote and TV via the show server (54n-10), 23 NDI
  Out, 24 RTMPS stream, 25 encoders, 26 record stereo, 29 show.json and license.json carry over
  (54n-2), 31 MIDI ports kept, 32 crash log; and 54n-8, 54n-11.

## Notes
- **44l-1c**: done in code; the Mac's host pick is owed in `docs/plan/needs/44l-1c-mac.md`.
- **44l-1c**: `npm run macshell`'s helper runs now clear `CHROMAGLASS_ASSISTANT` and
  `CHROMAGLASS_ASSISTANT_FILE` from the parent's environment, so a shell that has the
  assistant pinned cannot make the refusal check pass or fail by accident.
