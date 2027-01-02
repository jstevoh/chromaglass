# mcp

The owner's Model Context Protocol servers: two over stdio, each run by a local
assistant on the owner's Mac, and the relay Worker that carries the show's to claude.ai. `chromaglass-mcp.js` is the assistant link (PLAN 44c): it
joins the show server as its `assistant` role. `youtube-mcp.js` is the owner's YouTube
channel (PLAN 44i). Not shipped inside the Mac app, and not named on any page a visitor
or customer reads. Since 2026-11-28 `chromaglass-mcp.js` is to be published as the open
package `chromaglass-mcp` (PLAN 44l), and the show admits it only with a Home or Pro key
(`server/assistantLicence.js`): a refused hello's `assistant-needs-licence`, and an
`assistant-mode` off with that `reason` when a key is removed, are said to the user in
`NEEDS_LICENCE`'s words. The switch is the Mac app's Show → Assistant Control.

## Start here

- `chromaglass-mcp.js`: the whole server (reads its version from `mcp/package.json`). No dependencies: newline-delimited JSON-RPC
  (initialize, tools/list, tools/call, ping), Node's own WebSocket (the repo's `ws` on
  Node 20). Finds the show on `127.0.0.1` (`CHROMAGLASS_PORT`, default 3000), takes the
  key from `/remote-info.json`, says hello as `assistant`. Its tools, and the mode each
  needs, are the `TOOLS` table (`look_at_plate {size: large}` is one 1280 still, PLAN 44c-4; `add_song_action` programs the playing song's show, 44f; `pour_text` puts a song's name up as the corner caption, as `song_title` does (it poured ink until 37x-10m), PLAN 37x-10c; `go_live` starts the stream, to named destinations if given, and `set_sound_source` picks what the show hears, both Full, PLAN 44j; `show_state` reads the saved destinations, each one's health on air, and the sound; `bottle`, `finger` and `flick` are the bench and the hand's last two gestures, `tempo` (Play) and `link` (Full) the beat clock, `sequencer select` and `stage` the Sequence, and `show_action` has the Mixer's row takes, PLAN 44k-4 to 44k-8; `set_list` (arm, cancel, go_now, fade, revert) and `back_plate` the set list, `song_show`, `remove_song_action`, `song_show_run` and `nudge` the song shows, PLAN 44k-3 and 44k-5; `play_track` (a shelf track by title, a file in ~/Music by path) and `music` (play, pause, seek, loop, close) the music player, Full, PLAN 44k-2; `calibrate`, `song_detection` and `listen` (start, cancel, name) the ear's presses, Full, PLAN 44k-10; `record_options` (makes, quality, fps, format, sound) and `take` (replay, stop, delete) recording, Full, PLAN 44k-11; `outputs` (osc_out, osc_in, midi, syphon in Full, status in any mode) the outputs, PLAN 44k-14, `show_state`'s `outputs` merging the display's OSC out and MIDI with the relay's OSC in and Syphon; `projector` (cast, mode, test, identify) and `wall` (the geometry and grade, reset) the projector, Full, PLAN 44k-15, read back in `show_state`'s `projector`; `desk_tab` and `hand` (the palette lock — `"From picture"` once loaded, `palette_path` for a picture or video from `~/Pictures` or `~/Movies` in Full mode, PLAN 43d-3 — the tool, its amount, the plate in hand) in Play, `desk_tabs`, `desk_panel`, `desk_pins` and `desk_view` (the MIDI activity overlay, Ambient TV) in Full, the desk, PLAN 44k-16 and 44k-17, read back in `show_state`'s `desk`, a tab deleted or the tabs reset from there put back by `undo`; `show_state` reads recording, the ear (the detector, the room's calibration, Listen), the player (where it is carried forward from the display's `at` and `atTime`, `playerNow`),  the bench, the tempo, every sequence, the set list and the shows in brief). A call the display can fail (a song action, the set list, the song shows) waits for the display's own answer after the guard's yes (`askDone`), and says "allowed but not confirmed" when a display one build older gives none; its guide for the assistant is `GUIDE`. The owner's
  notes are a file outside the repo (`CHROMAGLASS_ASSISTANT_NOTES`, default
  `~/.chromaglass/assistant-notes.md`).

- `assistant-settings.json`: each pinnable setting's travel (`min`, `max`, optional `step` and `curve`), `section`, `label`, `learnable` flag and help line, generated at build time (`vite.config.ts` `assistantSettings()`) from `PIN_RANGE`, `LEARNABLE_SETTINGS` / `curveOf` and `helpFor` (`src/lib/controlHelp.ts`) so `get_settings` returns them under `info` (PLAN 44c-3).
- `editTools.js`: `set_list_edit` and `sequence_edit` (Full; a sequence read and a file
  written out from Suggest), the set list and the sequences built, PLAN 44k-16a (`fade`
  and `capture` on a set item, PLAN 44k-16b):
  `EDIT_TOOLS` (spread into `TOOLS`), `EDIT_TOOL_NAMES`, `editCall` (numbers from 1 to
  the display's from 0, a stage's fields in the page's words, read back in
  `show_state`'s `set` and `sequencer`). A file by `path` is read or written here, on
  the owner's Mac: a .json file in the home folder only, never over one already there
  without `overwrite`.
- `tunnel-worker.js`: the owner's assistant over the internet (PLAN 44h): the remote MCP address claude.ai signs in to (OAuth 2.1 with DCR and PKCE S256, only Claude's hosted callbacks, only `OWNER_UID`'s Firebase sign-in made on its page, twenty registrations or pages an address per ten minutes) and the Durable Object `ShowTunnel` the Mac's `mcp/tunnel.js` dials out to; a pipe, every request answered on the Mac. Exports `REDIRECTS`, `redirectAllowed`, `sha256Hex`, `OFFLINE` and its lifetimes. A Worker (`wrangler.tunnel.toml`), kept here with the owner's other private servers, not in `server/`: no visitor's data reaches it (it admits only the owner), so the privacy page, which `npm run privacy` holds to `server/` and `src/`, does not name it, as it does not name the YouTube server's Google; imports `../server/firebase-token.js`.
- `tunnel.js`: the same server for claude.ai on the web and the phone (PLAN 44h):
  `node chromaglass-mcp.js tunnel` holds one outbound WebSocket to the owner's relay
  Worker (`mcp/tunnel-worker.js`) and answers each request it brings with the stdio
  server's own `onRequest(m, write)`, so the tools and the guard are the local ones. Open
  only while the show admits the assistant (the app running, the switch on); `tunnel key`
  makes the Mac's key (`~/.chromaglass/tunnel/key`, 600; `CHROMAGLASS_TUNNEL_DIR`) and
  prints its SHA-256 for the Worker, `tunnel status` and `tunnel revoke` ask the Worker
  with it. The relay's address: `~/.chromaglass/tunnel/relay` or `CHROMAGLASS_RELAY`,
  https only (http on 127.0.0.1 for the check). Uses the repo's `ws`, for the header.

- `youtube-mcp.js`: the owner's YouTube channel, with no show running: one line that runs
  the published `sendreel` package (MIT, `jstevoh/sendreel`, pinned exactly in package.json,
  PLAN 44i-2i). Until 2026-11-29 the whole server and its `youtube/` modules lived here; they
  were released as sendreel and that repository is now the source of truth, so every change
  to the uploader (its tools, the sign-in, the queue and hourly drain, captions, chapters,
  credits, Shorts, folders, analytics, comments, Vimeo) lands there, is tested there, and
  reaches this repository as a new pin. Its README is the reference for the tools, commands
  and upload cards. The file stays because the owner's Mac names this path: the assistant's
  server entry, the drain's LaunchAgent (`art.chromaglass.youtube-drain`, which runs it with
  `drain`), and the setup notes (`node mcp/youtube-mcp.js login`, `whoami`, `vimeo-login`).
  The command is `process.argv[2]` either way, and the folder of keys, queue and settings is
  found as before (`~/.chromaglass/youtube/` while it exists, else `~/.config/sendreel/youtube/`,
  or `SENDREEL_DIR` / `CHROMAGLASS_YOUTUBE_DIR`). The package names its own drain job
  `org.omnibrains.sendreel-drain`: do not run `install-agent` again while the old agent is
  loaded, or the Mac has two (44i-2i-1).

## Contracts

- `youtube-mcp.js` imports only the `sendreel` package. To change the uploader, change
  sendreel, release it, and raise the exact pin here; never copy its files back.

- Decides nothing: every rule is the show server's guard (`server/assistant.js`), and a
  refusal is passed on in the guard's words.
- Imports `ROOM_KEYS` from `server/assistant.js` and `EDIT_TEXT_MAX` from
  `server/assistantEdit.js` (and the relay Worker `verifyFirebaseToken` from
  `server/firebase-token.js`); `server/` never imports this folder. The one thing it judges
  itself is where a file it reads or writes for `set_list_edit` or `sequence_edit` may be
  (the home folder, .json), since only this program touches the owner's disk.
- Over stdio, writes nothing to stdout but protocol; logs to stderr. (`tunnel key`, `status` and `revoke` print their answer.)
- Dormant unless the owner's switch is on: `CHROMAGLASS_ASSISTANT`, or one word (off,
  suggest, play, full) in the file the show server reads (`CHROMAGLASS_ASSISTANT_FILE`;
  the Mac app's is `assistant` in its userData folder).

## Checks

`npm run youtube` (scripts/youtube.mjs): the seam to sendreel. The pin is exact and at least
0.1.1, `youtube-mcp.js` answers as the server at that version with every tool the assistant
uses, a call and a command go through, and the owner's old folder and its settings are read.
The uploader's own harness (a stand-in Google, every rule with a mutant) runs in sendreel's CI.

`npm run assistant` (scripts/assistant.mjs): this server over stdio against the real show
server, every rule with a mutant that must fail.

`npm run relay` (scripts/relay.mjs): this server in tunnel mode, through the relay Worker
run in Node and signed in to as claude.ai does, against the real show server, every rule
with a mutant that must fail.
