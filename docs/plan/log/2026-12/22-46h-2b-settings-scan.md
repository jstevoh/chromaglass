# 46h-2b: the settings scan follows the value, not the spelling

Ships: 46h-2b

`npm run deskmemo` finds, for each Settings section on the desk, which settings it reads, and
fails if one another panel claims is missing from that section's comparator list (a section
that skips a render for someone else's knob draws an old state). Until now it read the
sections by regex: `settings.x` in the section's own markup, and the gate's switch in
`settingGate.ts` with its two locals mapped by hand and three helpers named one by one. The
check-skeptic read of 2026-12-09 listed what that could not see: reads in child components and
helpers in other files, a destructured or aliased `settings`, `settings['x']` and
`settings[key]`, a gate key passed as a variable, and a gate key the parser did not know (no
reads, said nothing).

- **The scanner.** `scripts/settingscan.mjs` (with its text helpers in
  `scripts/settingsource.mjs`) follows every place a name bound to the settings object
  appears: a field read (dotted, optional, bracketed with a literal or a key pinned to
  literals by a `.map` over a literal array, a union type, a `for … of`, a template over such
  a key, a literal table's row), a new name for it (alias, cast, `useRef(s).current`,
  destructuring), a test of the object itself, a hand-off to a function or component it can
  find (same file or a relative import, with the literals the call passes bound to their
  parameters), a spread into an argument's object literal, `settingDisabledReason(k, s)`, or a
  hook's dependency list. Anything else goes in `unresolved` and fails the check.
- **The gate.** `settingGate.ts`'s `twoLayers` and `camera` are now lazy functions, so the
  scanner follows them like any other helper; no hand map. A runtime cross-check runs every
  gate key under a logging settings object over 640 states and two options (20,894 runs) and
  fails on any field the gate touched that the scan did not list.
- **Known answers.** 42 made-up sections, one per shape, plus a made-up gate (7 cases, a helper
  in another file, two labels on one line) and controls: the helper's file hidden (1 reported),
  an early return before the switch and a reading `default:` (2 reported), one key trimmed from
  the parsed gate (the runtime check names it), and one read taken off each of Macro's, Look's
  and the Mixer's lists (all three named).
- **The redraw line** now goes through the memo's own comparators (`sectionBodyEqual`,
  `mixerBodyEqual`) instead of `sameSettingsBut`, so it can fail on its own.

deskmemo 30/30 → 38/38; claimed reads 292 → 326 across the same 30 sections and 11 files, 0
unlisted, 326/326 redraw. Phone: a check only, no control changed; the phone's sheets share
these section bodies.

## Notes

- **46h-2b**: two holes in the new scanner itself, found while building it: `...settings`
  spread into a call (`musicCordsFor({ ...settings, audioMappings }, …)` in `musicCords.ts`)
  was skipped without a word, and an arrow with an expression body ended its scope at the
  wrong bracket. Both now have known-answer lines.
- **46h-2b**: the Mixer's Settings section was measured against the wrong comparator. The desk
  draws it through `MixerBody` behind `mixerBodyEqual` (`MIXER_SETTING_KEYS`), never
  `sectionBodyEqual`, and its reads inside `MixerPanel` were invisible to the regex. It now
  reads 64 settings, all in `MIXER_SETTING_KEYS`.
- **46h-2b**: the item suggested rendering each section with react-dom/server under a few
  settings states. Static following was chosen instead: a render logs only the branches the
  chosen states reach (a greyed child's reads hide while its parent is off), it needs the
  sections to render outside the desk's providers, and it cannot say which shape it missed.
  The scan reads every branch, says out loud what it cannot read, and each shape has a
  known-answer line. The runtime check is kept for the gate, where running every case is cheap.
- **46h-2b**: the one check-skeptic pass found four shapes the first cut of the scanner read as
  nothing without a word, none a miss on today's tree: a section head inside `React.memo`
  (Patches took a silent fallback that saw only a bare `settings`), a nested destructure
  `{ settings: { x } }`, a helper defined twice in one file (the first was followed), and a gate
  line `case 'a': return …;` whose return was dropped, with statements before the switch
  skipped. Each is now read or reported, with its own known-answer line; and the Mixer's list
  now has a control of its own.
