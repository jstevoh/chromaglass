# 50d-3 settled: both hosts carry the engine's message set, and `enginewire` reads them for drift

Ships: 50d-3

**What was left of 50d-3.** The shape shipped on 12-12 (#1486, the owner's OK as drafted that day)
and is in use: the web's worker (`?engine=worker`, 50d-5e) and the Mac helper's engine lane
(13-native-6b-1) both serve it. What still said otherwise was prose: `messages.ts`'s header
("No callers yet"; the hosts "follow") and `src/engine/README.md` ("a draft with no callers yet";
"the web worker, 50d-5, next"). Both now say the set is settled and name who carries it.

**What `npm run enginewire` now reads (54 checks, was 46 at `080c2fc`).** With the
typecheck's own parser over the sources (no regular expressions over TypeScript):
- the worker's lane names `EngineIn` (its `open` extended) and `EngineOut` themselves, not a copy;
- no message of the worker's own lane (`cover`, `tilt`, `film`, `pour`, `draw`, `earPort`, `rect`,
  `frame`, `calls`, `visibility`, `license`, `retry`; `store`, `failure`, `lost`, `aim`, `drawn`,
  `reads`) is named like an engine message, either way;
- the worker's switch has a case for all 28 types it can be sent (TypeScript does not require a
  switch to be exhaustive, so a missing case dropped a message without a word);
- the Mac helper's `take` names `EngineIn` and counts what it does not serve yet.
It prints what each host serves: the worker acts on 12 of 16 host-to-engine types and holds
`hello`, `render`, `clock` (`open` is its door's); the Mac lane serves `hello`, `settings`,
`desk`, `clock` and counts the other 10. Three controls (a lane re-declaring `settings`, a lane
copying `shot` instead of naming `EngineOut`, a switch missing cases) fail as they should; by
hand, deleting the worker's `earPort` case and adding a worker `ask` each turned a check red.

No message, type or export changed shape; `ENGINE_WIRE_VERSION` stays 1. The words the set does
not have yet (the cover's press, 50d-5e-1b; the film's kind and the pour's frames, 50d-5e-2b)
stay in the worker's own lane: adding them is the owner's.

## Notes
- **50d-3** (docs/plan/50-agent-workflow.md): its entry still says "`src/engine/messages.ts`, no
  callers"; fold to "carried by both hosts (50d-5e worker, 13-native-6b-1 Mac lane); enginewire
  reads both for drift (12-17)".
