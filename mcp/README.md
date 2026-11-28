# mcp

The owner's Model Context Protocol servers: two over stdio, each run by a local
assistant on the owner's Mac, and the relay Worker that carries the show's to claude.ai. `chromaglass-mcp.js` is the assistant link (PLAN 44c): it
joins the show server as its `assistant` role. `youtube-mcp.js` is the owner's YouTube
channel (PLAN 44i). A private tool: not shipped inside the
Mac app, and not named on any page a visitor or customer reads.

## Start here

- `chromaglass-mcp.js`: the whole server. No dependencies: newline-delimited JSON-RPC
  (initialize, tools/list, tools/call, ping), Node's own WebSocket (the repo's `ws` on
  Node 20). Finds the show on `127.0.0.1` (`CHROMAGLASS_PORT`, default 3000), takes the
  key from `/remote-info.json`, says hello as `assistant`. Its tools, and the mode each
  needs, are the `TOOLS` table (`look_at_plate {size: large}` is one 1280 still, PLAN 44c-4; `add_song_action` programs the playing song's show, 44f; `pour_text` puts a song's name up as the corner caption, as `song_title` does (it poured ink until 37x-10m), PLAN 37x-10c; `go_live` starts the stream, to named destinations if given, and `set_sound_source` picks what the show hears, both Full, PLAN 44j; `show_state` reads the saved destinations, each one's health on air, and the sound; `bottle`, `finger` and `flick` are the bench and the hand's last two gestures, `tempo` (Play) and `link` (Full) the beat clock, `sequencer select` and `stage` the Sequence, and `show_action` has the Mixer's row takes, PLAN 44k-4 to 44k-8; `set_list` (arm, cancel, go_now, fade, revert) and `back_plate` the set list, `song_show`, `remove_song_action`, `song_show_run` and `nudge` the song shows, PLAN 44k-3 and 44k-5; `play_track` (a shelf track by title, a file in ~/Music by path) and `music` (play, pause, seek, loop, close) the music player, Full, PLAN 44k-2; `calibrate`, `song_detection` and `listen` (start, cancel, name) the ear's presses, Full, PLAN 44k-10; `record_options` (makes, quality, fps, format, sound) and `take` (replay, stop, delete) recording, Full, PLAN 44k-11; `outputs` (osc_out, osc_in, midi, syphon in Full, status in any mode) the outputs, PLAN 44k-14, `show_state`'s `outputs` merging the display's OSC out and MIDI with the relay's OSC in and Syphon; `projector` (cast, mode, test, identify) and `wall` (the geometry and grade, reset) the projector, Full, PLAN 44k-15, read back in `show_state`'s `projector`; `desk_tab` and `hand` (the palette lock, the tool, its amount, the plate in hand) in Play, `desk_tabs`, `desk_panel`, `desk_pins` and `desk_view` (the MIDI activity overlay, Ambient TV) in Full, the desk, PLAN 44k-16 and 44k-17, read back in `show_state`'s `desk`, a tab deleted or the tabs reset from there put back by `undo`; `show_state` reads recording, the ear (the detector, the room's calibration, Listen), the player (where it is carried forward from the display's `at` and `atTime`, `playerNow`),  the bench, the tempo, every sequence, the set list and the shows in brief). A call the display can fail (a song action, the set list, the song shows) waits for the display's own answer after the guard's yes (`askDone`), and says "allowed but not confirmed" when a display one build older gives none; its guide for the assistant is `GUIDE`. The owner's
  notes are a file outside the repo (`CHROMAGLASS_ASSISTANT_NOTES`, default
  `~/.chromaglass/assistant-notes.md`).

- `editTools.js`: `set_list_edit` and `sequence_edit` (Full; a sequence read and a file
  written out from Suggest), the set list and the sequences built, PLAN 44k-16a:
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

- `youtube-mcp.js`: the channel, with no show running. The YouTube Data API v3 signed in
  as a desktop app (`login` once: loopback, PKCE, the refresh key at 600 in
  its folder: `~/.config/sendreel/youtube/` or `%APPDATA%\sendreel\youtube\`, the owner's existing
  `~/.chromaglass/youtube/` while it exists, or `SENDREEL_DIR` / `CHROMAGLASS_YOUTUBE_DIR`;
  beside the Google client file the user saves there). `settings.json` in that folder:
  `timeZone` (release times; the computer's own by default), `categoryId` (new
  uploads; 22 by default, 10 in the owner's old folder) and `credits` (44i-2b: a line, or a
  list of lines, put at the foot of every new upload's description and each other
  language's; `{music}` in it is filled from the upload's `music`, and an upload under such a
  line with no music is refused); an unknown key stops the server at start. Tools: `channel`, `list_videos`, `upload_video` (resumable
  8 MiB chunks; 44i-2b's words: `chapters` (lines like `0:00 Intro` or `{ at, title }`,
  refused unless YouTube would make chapters of them: from 0:00, three or more, ten
  seconds each), `music` and `credits` (the settings line, a line of its own, or `false`),
  `captions` (`.srt`/`.vtt` files sent once the video is up, each looked at before the job is
  made), `localizations` (`{"es": {title, description}}`, needs `language`), `short` (44i-2c:
  refused unless the file itself reads 3:00 or less and square or vertical, `#Shorts` added
  to the description once; a short tall film not marked says YouTube will make it a Short
  anyway; an upload's chapters are now held to the film's length too); resumes a dropped connection, an expired key, and a closed app from
  `uploads.json`; emits MCP `notifications/progress` when `progressToken` is sent;
  queues the job with `notBefore` on `uploadLimitExceeded` or `quotaExceeded` instead of
  failing), `queue_upload` (saves a job in state `queued` with optional `key` and
  `replaces` without uploading yet), `queue_folder` (44i-2c: every film directly in a folder,
  in name order, each card winning over the shared fields; one refused film queues nothing
  unless `skip_refused`; `dry_run`; `title_from_name`; films already queued or up left
  alone; at most 100), `replace_video` (reads an old video's snippet,
  status and playlists via manifest playlist memory or paged `playlists`/`playlistItems`
  search, then queues a private replacement upload via `queue_upload` carrying the old
  metadata, playlists/positions, `replaces` and manifest `key`; never deletes or edits
  the old video), `upload_status` (lists queued jobs with `not_before` in the settings time zone),
  `update_video` (only the fields named change; new `chapters` replace the old list, checked
  against the video's length; `localizations` keeps languages it does not name, `null`
  takes one off), `add_captions` (an `.srt` or `.vtt` to a video already up, 400 units),
  `list_captions`, `release_plan` (schedules live private
  videos via `publishAt` — 50 quota units each — and queued jobs at a clock time in the settings time zone,
  with `dry_run` and DST-safe slot spacing; only run when the owner asked for that
  release), `set_thumbnail`, `list_playlists`, `create_playlist`, `add_to_playlist`,
  `analytics` (44i-2d, after `login --add analytics`, which asks for the read-only
  `yt-analytics.readonly` scope on top of the saved sign-in's, a later `login` keeping it: for
  one video, by `video_id` or manifest `key`, its totals, retention at each tenth of the film as
  clock times with the steepest drop, traffic sources and search terms; with none, the channel's
  totals, its videos by watch time named by manifest key, and its traffic sources; dates in
  Pacific time, YouTube's, the last 28 days unless `days` or `start`/`end`; the Analytics API's own
  quota, 1 Data API unit for a named video), `comments` (44i-2e, after `login --add comments`,
  which asks for `youtube.force-ssl` the same way: the threads on one video or the whole channel,
  newest first or by relevance, as plain text with a link to each, whether the channel has
  answered each (a busy thread's replies read in full when the five shown do not say),
  `unanswered` for the ones waiting on the channel across up to five pages of 100, `held` for the
  ones held for review; 1 unit a page), `reply_comment` (a public reply under the channel's name,
  after reading the thread: refused on another channel's video, on a thread closed to replies,
  and when the channel already said the same words unless `again`; 50 units), `manifest` (reads `~/.chromaglass/youtube/manifest.json` and optionally syncs all
  upload pages including `views` and `likes` from `videos.list` `statistics`, keeping
  local fields), `mark_video` (sets local manifest fields on one video or a list of
  `video_ids`), and Vimeo (44i-2g, `youtube/vimeo.js`, after `vimeo-login`): `vimeo_account`, `vimeo_upload`
  (tus, resumable, ONLY ME unless asked, `showcase_id`), `vimeo_status`, `vimeo_update`, `vimeo_showcases`,
  `vimeo_create_showcase` (only-me unless asked) and `vimeo_add_to_showcase`. No delete. Command-line modes: `login` (`--add analytics` for the analytics scope, `--add comments` for the comments scope), `whoami`, `logout`, `vimeo-login`
  (a Vimeo personal access token read from standard input alone, `pbpaste | node mcp/youtube-mcp.js vimeo-login`,
  checked with Vimeo before it is kept in the `vimeo` folder beside the YouTube one, 0600, never printed),
  `vimeo-logout` (revokes it), `drain`
  (uploads queued jobs whose `notBefore` has passed, one at a time, using
  `busyElsewhere` so two drains never push the same job, and shows a notification
  (osascript, notify-send or a PowerShell balloon) after each finished or failed job unless
  `NO_SCHEDULER`, `NO_LAUNCHCTL` or `NO_NOTIFY` is `1`),
  `install-agent` / `uninstall-agent` (the hourly `drain` in the system's own scheduler:
  a LaunchAgent, a systemd user timer, or a Task Scheduler task; with `NO_SCHEDULER=1`
  the files are written and the commands printed, not run), `setup` (walks the Google
  setup in order and prints the fix for the first step not done; exit 1 until all are), `manifest [--sync] [--md <file>]` (prints or writes the manifest as Markdown).

  ### Upload sidecar card (`<file without extension>.youtube.json`)

  `upload_video`, `queue_upload` and `replace_video` check for a JSON sidecar strictly
  beside the video file (`<file without extension>.youtube.json`, never elsewhere). Any
  field omitted by the tool call is read from the card; the call wins. Unknown fields are
  refused, naming them. Allowed fields:

  ```json
  {
    "title": "Slow Dawn",
    "description": "Recorded 2026-11-20. Music by Scott Buckley (CC BY 4.0).",
    "tags": ["liquid light", "ambient"],
    "playlist": "PL1234567890",
    "thumbnail": "slow-dawn.jpg",
    "key": "slow-dawn",
    "replaces": "oldVideoId123",
    "publish_at": "2026-12-01T18:00:00Z",
    "privacy": "private",
    "language": "en",
    "music": "Unraveling",
    "chapters": ["0:00 The dish fills", "1:30 Oil", "3:10 Beads"],
    "captions": ["slow-dawn.en.srt", { "file": "slow-dawn.es.vtt", "language": "es" }],
    "localizations": { "es": { "title": "Amanecer lento" } }
  }
  ```

  A caption file or thumbnail named in the card is found beside the card.

## Contracts

- `youtube/`: the YouTube server's own modules (44i-2a). `zone.js` (clock times in a
  named zone; the quota reset stays Pacific, YouTube's), `platform.js` (`schedulePlan`,
  `notifyCommand`: per-system scheduler and notifier, pure), `settings.js` (`configDir`,
  `env`, `readSettings`, whose result now carries `credits`), `setup.js` (`runSetup`,
  `formatSetup`), and 44i-2b's `describe.js` (`parseChapters`, `stripChapters`,
  `composeDescription`, `creditsLine`, `composeLocalizations`, `checkTitle`, `validLanguage`,
  `isoSeconds`, `parseTime`, `formatTime`, `chapterBlock`: the description's parts and
  YouTube's limits, pure) and `captions.js` (`CAPTION`, `CAPTION_UNITS`, `readCaptionFile`,
  `captionRequest`: which caption files count and the multipart body), and 44i-2c's
  `probe.js` (`probeVideo`: length and shown size from an MP4/MOV/M4V's boxes or a
  WebM/MKV's EBML, `null` when not known; `clock`), `shorts.js` (`SHORT_MAX_SEC`,
  `SHORTS_TAG`, `wouldBeShort`, `checkShort`, `tagShort`, `shortsNote`) and `folder.js`
  (`FOLDER_MAX`, `filmsIn`, `titleFromName`), and, moved out of the server unchanged by
  44i-2c-2 (it was 96 KB of the 100 KB ceiling), `manifest.js` (`bindManifest`,
  `MANIFEST_STATUS`, `readManifestStrict`, `readManifest`, `writeManifest`,
  `recordPlaylistInManifest`, `jobPlaylists`, `recordUploadedManifest`, `syncManifest`,
  `formatManifestTable`, `markVideo`) and `release.js` (`bindRelease`, `parseReleasePlanArgs`,
  `releasePlan`), and 44i-2d's `analytics.js` (`OPT_IN`, `ANALYTICS_SCOPE`, `TOP_MAX`,
  `TERMS_MAX`, `scopesFor`, `granted`, `ANALYTICS_OFF`, `analyticsFix`, `parseRange`, `rowsOf`,
  `SOURCE_NAMES`, `retentionSummary`, `videoReport`, `channelReport`: the reports asked for and
  read, given the server's `ask` and `lookup`), and 44i-2e's `comments.js` (`COMMENTS_SCOPE`,
  `COMMENTS_MAX`, `PAGES_MAX`, `TEXT_MAX`, `REPLY_UNITS`, `COMMENTS_OFF`, `commentsFix`,
  `listComments`, `replyComment`, `COMMENT_TOOLS`: given the server's `ask` and `send`), and,
  moved out unchanged by 44i-2g-0 (the server was 93.9 KB of 100), `tools.js` (`GUIDE`, the
  server's instructions; `TOOLS`, its tool list, `COMMENT_TOOLS` among them; `PRIVACY` and
  `FOLDER_SHARED`, which the server imports back for its own checks), and 44i-2g's `vimeo.js` (`VIMEO_PRIVACY`,
  `SHOWCASE_PRIVACY`, `VIMEO_SCOPES`, `vimeoDir`, `vimeoBase`, `videoId`, `showcaseId`, `makeVimeo`, `VIMEO_TOOLS`:
  the whole of Vimeo, given the server's file guard and file kinds, with its own token, jobs and folder;
  `VIMEO_TOOLS` joins `TOOLS` in `tools.js`). `manifest.js` and `release.js` are not pure: the server hands each its file, clock, queue and
  Google calls once at start (`bindManifest`, `bindRelease`), so their lines stay the
  server's own. They import only Node's modules and each other.
- `youtube-mcp.js` imports nothing from the repo but `youtube/` (the two move to a
  repository of their own, 44i-2), uploads private unless told otherwise (Google's own default is public
  since 2026-11-02), and never puts a key, the client secret or an upload session's
  address in a reply or the log. Every variable is read as `SENDREEL_<KEY>` first, then
  `CHROMAGLASS_YOUTUBE_<KEY>`. `GOOGLE` points it at a stand-in
  for the check, and only on `http://127.0.0.1`.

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

`npm run youtube` (scripts/youtube.mjs): the YouTube server over stdio against a stand-in
Google on loopback, every rule with a mutant that must fail (the words around a video,
44i-2b, in `scripts/youtubeText.mjs` beside it).

`npm run assistant` (scripts/assistant.mjs): this server over stdio against the real show
server, every rule with a mutant that must fail.

`npm run relay` (scripts/relay.mjs): this server in tunnel mode, through the relay Worker
run in Node and signed in to as claude.ai does, against the real show server, every rule
with a mutant that must fail.
