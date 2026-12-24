# Archive: 44. A person's AI assistant plays the show (asked 2026-11-07)

The closed items of [`docs/plan/44-assistants.md`](../44-assistants.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Items

- **44b.** The assistant role on the show server, behind the owner's switch: **shipped** (`npm run assistant`; story in `docs/plan-shipped.md` §44).
- **44c.** The local MCP server (`mcp/chromaglass-mcp.js`), with its show guide, the owner's notes and a picture of the plate: **shipped** (`npm run assistant`).
- **44d.** The guard (Suggest / Play / Full, glides, Undo, the hand wins, the pace): **shipped** (`npm run assistant`).
- **44g.** The check, with a mutant per rule: **shipped** (`npm run assistant`).
- **44c-4.** A bigger picture, `look_at_plate {size: large}`, one 1280 still: **shipped** (`npm run assistant`; story in `docs/plan-shipped.md` §44). Owed: a real 1280 still from the Mac's GPU (judging, with the test sweep).
- **44f.** A pour as a song action, programmed with `add_song_action`, and the song show's clock read every frame: **shipped** (`npm run songs`, `npm run assistant`).
- ~~**44f-4. The display does not answer a song action.**~~ **Shipped** 2026-11-11 with
  44k-3 and 44k-5: the display's `assistant-answer`, through the relay to the assistant
  alone (`npm run assistant`, `song-answer`, `set-answer`, `answer-relay`).
- **44i.** The owner's YouTube channel from the assistant: a second local MCP server, `mcp/youtube-mcp.js` (upload that resumes, update, thumbnails, playlists; private unless told otherwise): **shipped** (`npm run youtube`; story in `docs/plan-shipped.md` §44). Owed: the owner's one-time Google setup and a first real upload (44i-1).
- **44j.** The live stream and the sound from the assistant: the saved destinations read and picked by name (`go_live`), each destination's health on air, and the sound source read and set (`set_sound_source`, Full; on air too since 44j-2): **shipped** (`npm run assistant`; story in `docs/plan-shipped.md` §44).
- ~~**44j-2. A sound source changed on air follows into the stream.**~~ **Shipped**: the
  encoder half in 37x-4f-2 (`npm run live`, "source opened on air"), the guard's refusal
  lifted 2026-11-10 with 35c-7 (`npm run assistant` line `sound-air`), so the assistant
  runs a stream with no click from the owner. Story in `docs/plan-shipped.md` §44.
- ~~**44k-2. The music player.**~~ **Shipped** 2026-11-11: `show_state`'s `player`,
  `play_track` (a shelf track by its title, a file in ~/Music by its path) and `music`
  (play, pause, seek, loop, close), Full, through `app/musicNow.ts` and
  `server/assistantMusic.js` (`npm run assistant`, `music-full`, `music-folder`,
  `music-real`, `music-type`, `music-laptop`, `music-length`, `music-answer`). Story in
  `docs/plan-shipped.md` §44.
- ~~**44k-3. The set list from the assistant.**~~ **Shipped** 2026-11-11: `show_state`'s
  `set`, `set_list` (arm, cancel, go_now, fade, revert) and `back_plate` (Full), through
  `app/setNow.ts` (`npm run assistant`, `set-past`, `set-fade`, `set-suggest`). Story in
  `docs/plan-shipped.md` §44.
- ~~**44k-4. The Mixer's row takes in `show_action`.**~~ **Shipped** 2026-11-11: the
  seven `mix-fade-*` in the tool's list, and a line that the list covers every Full
  action the guard allows (`npm run assistant`). Story in `docs/plan-shipped.md` §44.
- ~~**44k-5. Song shows, read and edited.**~~ **Shipped** 2026-11-11: `show_state`'s
  `songs`, `song_show` (read, Suggest), `remove_song_action` (Play: the assistant's own),
  `song_show_run` (start, stop; follow in Full) and `nudge`, through
  `app/songShowNow.ts` (`npm run assistant`, `song-mine`, `song-unknown`, `song-stop`,
  `song-nudge`, `song-follow`).
- ~~**44k-6. The bench and the last two gestures.**~~ **Shipped** 2026-11-11:
  `show_state`'s `bench`, `bottle`, `finger` (a stroke of five steps) and `flick` (one
  finger a third of the way round), Play (`npm run assistant`, `bottle-bench`).
- ~~**44k-7. The tempo and Link.**~~ **Shipped** 2026-11-11: `tempo` (bpm 60 to 200,
  heard, tap) in Play, `link` (on, transport) in Full, `show_state`'s `tempo`, through
  `app/tempoNow.ts` (`npm run assistant`, `tempo-range`, `phone-tempo`).
- ~~**44k-8. Which sequence.**~~ **Shipped** 2026-11-11: `sequencer` `select` (by name)
  and `stage` (from 1), `show_state` lists the sequences (`npm run assistant`,
  `seq-unknown`, `seq-stage`).
- ~~**44k-10. Calibrate, the song detector and Listen.**~~ **Shipped** 2026-11-11:
  `calibrate` (Recalibrate room), `song_detection` (on, off), `listen` (start, cancel,
  name) and `show_state`'s `ear`, Full, through `app/earNow.ts` and
  `server/assistantEar.js` (`npm run assistant`, `ear-full`, `ear-auto`, `ear-bool`,
  `ear-name`, `ear-answer`, `phone-ear`). Story in `docs/plan-shipped.md` §44.
- ~~**44k-11. Recording's options.**~~ **Shipped** 2026-11-11: `record_options` (makes
  video, take or both; quality; fps; format; sound), `take` (replay, stop, delete, by its
  number in the list) and `show_state`'s `record`, Full, through `app/recordNow.ts` and
  `server/assistantRecord.js` (`npm run assistant`, `record-full`, `record-format`,
  `record-values`, `record-id`, `record-answer`, `record-past`, `phone-record`). Story in
  `docs/plan-shipped.md` §44.
- ~~**44k-18. The Mac app's updates.**~~ **Shipped** 2026-11-11 with 13-update-auto:
  `app_updates` status, auto, check, install, answered by the show server from the Mac
  app's updater (`server/assistantUpdates.js`, `setAppUpdates`), never sent to the
  display (`npm run updates`, `npm run assistant`: `updates-full`, `phone-updates`).
  Story in `docs/plan-shipped.md` §44.
- ~~**44k-12. The microphone's input.**~~ **Shipped** 2026-11-11: `show_state`'s
  `sound.inputs` (the Sound panel's input names) and `sound.input` (the one chosen, null
  for the default), and `set_sound_source microphone` with `device` (a name in any case,
  or `default`), through `app/soundNow.ts` and `server/assistantSound.js` (`npm run
  assistant`, `sound-device`, `sound-device-name`, `sound-device-mic`,
  `sound-device-answer`). Story in `docs/plan-shipped.md` §44.
- ~~**44k-13. Film, pours and the room.**~~ **Shipped** 2026-11-11: `film` (a video
  file by path, a cartoon, a camera by name, a window, clear), `pour_file` (a picture or
  a film by path, a cartoon, stop), `room_camera` (on, off, a camera by name) and `mark`
  (a picture by path, or clear), Full, read back in `show_state`'s `media`, through
  `app/mediaNow.ts` and `server/assistantMedia.js`; files from `~/Movies` and
  `~/Pictures` only, served by the show server as the music player's are (`npm run
  assistant`, `media-full`, `-path`, `-kind`, `-folder`, `-cartoon`, `-camera`,
  `-answer`, `phone-media`). Story in `docs/plan-shipped.md` §44.
- ~~**44k-14. OSC, MIDI and Syphon.**~~ **Shipped** 2026-11-11: `outputs` (osc_out on or
  off and its target, osc_in off, local or network, midi on or off and its ports by name,
  syphon on or off, status in any mode), Full, read back in `show_state`'s `outputs`;
  OSC out and MIDI through the page's own doors (`app/outputsNow.ts`), OSC in and Syphon
  answered by the relay through the Mac app's Show menu (`server/assistantOutputs.js`,
  `setAppOutputs`). MIDI learning stays the person's (`npm run assistant`,
  `outputs-full`, `-relay-full`, `-target`, `-target-bad`, `-midi-name`, `-midi-port`,
  `-answer`, `-oscin`, `-oscin-mode`, `-oscin-taken`, `phone-outputs`; the Mac's half in
  `npm run desktop`'s OSC block). Story in `docs/plan-shipped.md` §44.
- ~~**44k-15. The projector.**~~ **Shipped** 2026-11-11: `projector` (cast the show's
  window on or off, the projector mode ask, auto or off, the test card, Identify) and
  `wall` (flips, corners, masks, feather, gain, gamma, the flash guard on only, reset),
  Full, read back in `show_state`'s `projector`; through the chip's and Settings → Wall's
  own calls (`app/projectorNow.ts`), the geometry judged by the guard
  (`server/assistantProjector.js`: corners convex, half the picture on the screen, a
  fiftieth of the screen covered). The mapping's shapes stay the desk's (`npm run
  assistant`, `projector-full`, `-answer`, `-cast`, `-mode`, `-test`, `wall-patch`,
  `-off-screen`, `-fold`, `-tiny`, `-range`, `-flash`, `phone-projector`). Story in
  `docs/plan-shipped.md` §44.
- ~~**44k-16. The rest.**~~ **Shipped** 2026-11-12 but its editing (44k-16a): `hand` (the
  palette lock by name, the tool, its amount, the plate in hand), Play, and `desk_view`'s
  Ambient TV, Full, read back in `show_state`'s `desk` (`app/deskNow.ts`, `app/useHand.ts`;
  `npm run assistant`, `desk-hand`, `desk-hand-range`, `desk-pin`). Story in
  `docs/plan-shipped.md` §44.
- ~~**44k-17. The desk's layout.**~~ **Shipped** 2026-11-12: `desk_tab` (Play), and
  `desk_tabs` (rename, move, add or copy, delete, reset every tab), `desk_panel` (open,
  dock, float, close, fold, fold all, the deck folded, a tab's plate mode), `desk_pins`
  and `desk_view`'s MIDI activity overlay (Full), read back in `show_state`'s `desk`;
  through the tab strip's, the panel menu's and the pins' own calls (`app/deskNow.ts`,
  `app/useDesk.ts`), the guard `server/assistantDesk.js`; a delete or a reset is Undo's
  to put back (`npm run assistant`, `desk-play`, `desk-tab`, `desk-answer`, `desk-tabs`,
  `desk-move`, `desk-undo`, `desk-panel`, `desk-pin`, `phone-desk`, and the page line on
  the real `deskTabs.ts`). Story in `docs/plan-shipped.md` §44.
- ~~**44i-5. An upload queue that waits out the daily limit.**~~ **Shipped** 2026-11-22:
  `queue_upload` (saves queued jobs with optional `key` and `replaces` without
  uploading), `upload_video` queuing instead of failing on `uploadLimitExceeded`
  (`max(now + 2h, lastUploadAt + 24h + 10m)`) or `quotaExceeded` (next midnight Pacific
  + 10m), `drain` CLI mode (oldest due first, `busyElsewhere` lock, stops on limit),
  `install-agent` / `uninstall-agent` LaunchAgent plist, and Pacific-time queue status
  in `upload_status` and `GUIDE` (`npm run youtube`, lines `limitQueue`, `drainWait`,
  `drainUpload`, `drainLock`, `queueTool`, `plist`, and mutants).
- ~~**44i-6. A manifest of the channel.**~~ **Shipped** 2026-11-22:
  `~/.chromaglass/youtube/manifest.json` (mode 600), `manifest` tool (`sync: true`
  pages all uploads at 1 unit/page while preserving local fields `key`, `source`,
  `status`, `reason`, `replacedBy`, `replaces`, `notes`, keeping gone videos as
  `removed`), `mark_video` (single or batch `video_ids`), upload completion recording
  `replaces` → `replaced` / `ok`, and `manifest [--sync] [--md <file>]` CLI (`npm run
  youtube`, lines `manifestReplace`, `manifestSync`, `leakFiles`).
- ~~**44i-4. Progress while an upload runs.**~~ **Shipped** 2026-11-22: `upload_video` emits rising MCP `notifications/progress` messages when the client passes `_meta.progressToken` (`npm run youtube`, line `progress` and mutant).
- ~~**44i-7. Replace a video in one call.**~~ **Shipped** 2026-11-22: `replace_video {video_id, file, ...}` reads the old video's snippet, status and playlists (using manifest playlist memory or paged `playlists`/`playlistItems` search at 1 unit/page), queues a private replacement via `queue_upload` carrying old metadata, playlists/positions, `replaces` and old manifest `key` without modifying or deleting the old video, and restores playlist membership (with position when allowed) and marks the old video `replaced` on `drain` (`npm run youtube`, line `replaceVideo` and mutant).
- ~~**44i-8. A film's own upload card.**~~ **Shipped** 2026-11-22: `<file without extension>.youtube.json` strictly beside the video file supplies omitted fields (`title`, `description`, `tags`, `playlist`, `thumbnail`, `key`, `replaces`, `publish_at`, `privacy`) for `upload_video`, `queue_upload` and `replace_video` (call wins), refusing unknown fields by name; documented in `mcp/README.md` (`npm run youtube`, line `sidecar` and mutant).
- ~~**44i-9. A release plan.**~~ **Shipped** 2026-11-22: `release_plan {keys or video_ids, start, every, at, privacy, dry_run}` schedules live private videos (`publishAt`, 50 quota units each stated in the answer) and queued jobs (`publish_at`) one slot apart at the Pacific clock time across DST transitions, refuses already-public live targets, sends nothing on `dry_run`, and restricts execution in tool description and `GUIDE` to when the owner asked (`npm run youtube`, line `releasePlan` and mutant).
- ~~**44i-10. A note when the Mac finishes.**~~ **Shipped** 2026-11-22: `drain` posts a macOS notification (`osascript`, title `"YouTube"`, video title and watch URL or failure reason) after each finished or failed job unless `CHROMAGLASS_YOUTUBE_NO_LAUNCHCTL=1` or `CHROMAGLASS_YOUTUBE_NO_NOTIFY=1`, and `manifest` sync stores `views` and `likes` from the existing `videos.list` `statistics` call (`npm run youtube`, lines `notifyGuard`, `manifestViews`).
- ~~**44k-16a. Set lists' and sequences' own editing, from the assistant.**~~ **Shipped**
  2026-11-12: `set_list_edit`, `sequence_edit` (`npm run assistant`, `edit-*`, `phone-edit`). Story in
  `docs/plan-shipped.md` §44.
- **44i-2c-2.** **Done 2026-11-28** (a pure move: the server 97,833 bytes before, 85,243
  after; `mcp/youtube/manifest.js` 8,510 and `release.js` 7,081; `npm run youtube` unchanged).
  `mcp/youtube-mcp.js` was about 96 KB of the 100 KB ceiling. 44i-2d's analytics
  cannot land in it: first a pure move (the manifest, or the release plan, into
  `youtube/`), then 2d beside it.
- **44l-1. The show admits an assistant only with a Home or Pro key.** **Shipped
  2026-11-28** (`npm run assistantlicence`, `npm run assistant`): `server/assistantLicence.js`
  (the hello refused with `assistant-needs-licence` below Home on an enforced launch; the
  switch read as off below Home, so a key removed closes the assistant down the switch's
  own road; the menu's writer), Show → Assistant Control (Home & Pro) in the Mac app
  writing the same switch file, and the MCP server saying the licence's words. A
  developer's `npm run show` with no key stays Pro, as for OSC.
- **44l-1b. The room keys drifted from the page.** **Shipped 2026-11-28 with 44l-1**: the
  guard's `server/assistant-room-keys.json` lacked the eleven projector Decks keys added
  in 51c (`projDeck`, `projCross`, `projFocusA`/`B`, `projLampA`/`B`, `projShutterA`/`B`,
  `projRack`, `filmRing`, `keepFull`) since #1026, so Play could move them; `npm run
  assistant` was red on main for it. Rewritten with `--write`.
- **44i-2i. ChromaGlass runs the published package.** **Shipped 2026-11-29**
  (`npm run youtube`): `sendreel` is a devDependency pinned exactly (0.1.1);
  `mcp/youtube-mcp.js` is one import of it, kept because the owner's Mac names that path (the
  assistant's server entry, the drain's LaunchAgent, the setup notes); `mcp/youtube/` and the
  long harness (`scripts/youtube.mjs` and its five modules, 228 KB) are gone, the harness
  living on as sendreel's `test/youtube.mjs` in its CI. `npm run youtube` now holds the seam:
  the pin, the server and its tools through the old path, a call and a command through, the
  owner's `~/.chromaglass/youtube/` and its settings read. A change to the uploader is a
  sendreel release and a new pin here, the reelreader pattern (47p-7).
- ~~**44i-2a**~~ **Shipped (#1068).** **Runs on any computer, and says what setup is left.** **Built 2026-11-28**
  (`npm run youtube`): the hourly drain in each system's own scheduler (LaunchAgent,
  systemd user timer, Task Scheduler) and notifier (osascript, notify-send,
  PowerShell), `settings.json` (time zone for release times, default category),
  `SENDREEL_*` variables beside the old ones, the folder `~/.config/sendreel/youtube`
  unless the owner's old one exists, and `setup`, which walks the Google steps and
  prints the fix for the first not done. Modules in `mcp/youtube/`.
- ~~**44i-2b**~~ **Shipped (#1069).** **Captions, chapters, credits, other languages.** **Built 2026-11-28**
  (`npm run youtube`, `scripts/youtubeText.mjs`): `captions` at upload and
  `add_captions` / `list_captions` later (`.srt`/`.vtt` looked at before a job is made,
  `captions.insert` multipart, 400 units); `chapters` written into the description and
  refused unless YouTube would make them (from 0:00, three or more, ten seconds each, the
  last ten seconds before the end on an update), a new list replacing the old; `credits`
  in `settings.json` at the foot of every new description, `{music}` filled per upload
  and read back from an old description on a replacement, never twice; `localizations`
  (needs `language`, an update keeps the languages it does not name). All also from the
  upload card. Modules `mcp/youtube/describe.js`, `mcp/youtube/captions.js`.
- ~~**44i-2c**~~ **Shipped (#1072).** **Shorts, and a whole folder queued at once.** **Built 2026-11-28**
  (`npm run youtube`, `scripts/youtubeShorts.mjs`): `short: true` (call or card) is refused
  unless the file itself reads 3:00 or less and square or vertical as shown (YouTube's rule
  since 2024-10-15, its help page read 2026-11-28; a phone's quarter turn counted), and
  `#Shorts` ends the description's own text once; a short tall film not marked says YouTube
  will make it a Short anyway, and a Short over a minute names YouTube's Content ID block.
  Length and shape are read by hand from an MP4/MOV/M4V's boxes (moov found box by box, so
  a camera's moov-last file is read without its media) or a WebM/MKV's EBML; a browser
  recording, which writes no length, is refused as a Short, not guessed. `queue_folder`
  queues every film directly in a folder, in name order, each card winning over the shared
  fields, all or nothing unless `skip_refused`, with `dry_run` and `title_from_name`; asked
  again it queues only new films. Modules `mcp/youtube/{probe,shorts,folder}.js`.
- ~~**44i-2d**~~ **Shipped (#1075).** **Analytics.** **Built 2026-11-28** (`npm run youtube`,
  `scripts/youtubeAnalytics.mjs`): the `analytics` tool reads the YouTube Analytics API after
  `login --add analytics`, which asks for `yt-analytics.readonly` on top of the saved sign-in's
  scopes (a later plain `login` asks for it again, so it is never dropped; unticked on Google's
  page, the login fails and says so). For one video (`video_id` or manifest `key`, a replaced
  video's key refused): views, watch minutes, average view, share watched, likes, comments,
  shares, subscribers; retention at the start and each tenth as clock times with the steepest
  drop (`detail` for all 100 points; "no curve yet" in words for a thin video); traffic sources
  in Studio's words with shares; the YouTube search terms that found it. With none: the
  channel's totals, its videos by watch time (25, at most 200, named by manifest key) and its
  sources. Dates are YouTube's Pacific days, 28 ending today by default; an end after today or
  a start after the end refused. Refused before any request when the key lacks the scope; the
  API turned off names the console page. `setup` says whether it is on. Module
  `mcp/youtube/analytics.js`.
- ~~**44i-2e**~~ **Shipped (#1085).** **Comments.** **Built 2026-11-28** (`npm run youtube`,
  `scripts/youtubeComments.mjs`): `comments` and `reply_comment` after `login --add comments`,
  which asks for `youtube.force-ssl` on top of the saved sign-in's scopes (the second entry in
  `OPT_IN`; a later `login` keeps it; `setup` says whether it is on). `comments` lists one
  video's threads (`video_id` or manifest `key`) or the whole channel's, newest first or by
  relevance, as plain text with a link to each comment, and says whether the channel has
  answered each: its own thread, or a reply of its own, read in full when the five replies the
  list carries do not say. `unanswered` keeps the threads waiting on the channel (up to five
  pages of 100, saying when there are more); `held` lists the ones held for review.
  `reply_comment` reads the thread first and refuses a thread on another channel's video, one
  closed to replies, one not there, no words or more than 10,000 characters, and the channel's
  own words said already (also when its reply is past the five shown) unless `again`. Module
  `mcp/youtube/comments.js`, its two tools beside it (the server is 93.9 KB of 100).
- ~~**44i-2g-0**~~ **Done (#1087).** **Done 2026-11-28.** The guide and the tool list moved into
  `mcp/youtube/tools.js` unchanged, with `PRIVACY` and `FOLDER_SHARED` (their first reader;
  the server imports them back): `youtube-mcp.js` 93,882 -> 76,150 bytes, `tools.js` 18,934.
  The tool list, not the upload jobs, because it is the one part that describes rather than
  does, so nothing had to be bound at start, and Vimeo's tools join a list that has room.
- ~~**44i-2g**~~ **Shipped (#1094).** **Built 2026-11-28** (`npm run youtube`, its (q) lines in `scripts/youtubeVimeo.mjs`).
  Seven tools in `mcp/youtube/vimeo.js`: `vimeo_account` (plan, space left in GB, the token's
  missing scopes), `vimeo_upload` (tus 1.0.0 to the link `POST /me/videos` hands back, ONLY ME,
  `privacy.view: nobody`, unless asked: a free account's default is public; resumes from
  Vimeo's own count after a drop and after the server is killed, one video, the same bytes;
  no token to the upload host; an upload link not on the API's scheme or origin refused;
  a forgotten upload said in words; `showcase_id` puts it in a showcase), `vimeo_status`
  (upload and transcode, `plays` once transcoded; or this computer's jobs), `vimeo_update`
  (only the fields named), `vimeo_showcases`, `vimeo_create_showcase` (only-me,
  `embed_only`, unless asked), `vimeo_add_to_showcase`. The token is a personal access token
  read from standard input alone (`pbpaste | node mcp/youtube-mcp.js vimeo-login`, checked by
  `GET /oauth/verify` and `GET /me` before it is kept, 0600, never printed); `vimeo-logout`
  revokes it; `setup` has a Vimeo line. Every endpoint as Vimeo's OpenAPI file
  (github.com/vimeo/openapi, API 3.4) and its Node SDK say, read 2026-11-28: the developer
  pages are script-drawn and a fetch of them is empty. 30 lines, 25 mutants, each caught.
- **44k-10b. The phone's Sound sheet has no Recalibrate, Song Detection or Listen.** — **Shipped** 2026-12-18, #1740 (`docs/plan/log/2026-12/18-44k-10b-11a-phonesheets.md`).
  *(S, found building 44k-10.)* The desk's Sound panel and Songs panel have all three;
  the phone layout's Sound sheet (`PhoneStage.tsx`) has none, so a show run on a phone
  cannot recalibrate the room or name a song by hand. The assistant's tools reach a
  phone-layout display all the same (the doors are App()'s hooks, not the panels).
  Give the sheet the three presses, through the same callbacks.
  - 2026-12-18, #1740: `PhoneSoundEar` calls `askEar({ do: 'calibrate' })`, which requires `ear.room` to be non-null (a sound source active and `autoCalibrate !== false`) and displays the refusal reason inline if pressed while waiting for audio.
- **44k-11a. The phone's Record sheet has no quality, fps, format, sound or Takes.** — **Shipped** 2026-12-18, #1740 (`docs/plan/log/2026-12/18-44k-10b-11a-phonesheets.md`).
  *(S, found building 44k-11.)* The phone layout's More sheet has Record and Record
  makes; the desk's Record panel also has the Plate video's quality, frame rate,
  container and sound, and the kept Takes with Replay and the bin. A show run on a phone
  can record only at whatever the desk last chose, and cannot replay a Take. The
  assistant reaches a phone-layout display all the same (the door is useRecording's, not
  the panel's). Give the sheet the same controls, through the same callbacks.
- **44l-1c. Assistant Control in the native Mac app's Show menu.** — **Shipped** 2026-12-19, #1788 (`docs/plan/log/2026-12/19-native-assistant-control-44l1c.md`). *(S, found building
  44l-1.)* The native app (13-native, `mac/Sources/ChromaGlassShellCore/ShowMenu.swift`) keeps
  the Electron app's Show menu item for item (`npm run macshell -- --core`); Assistant Control
  is owed there by name. It needs the bridge to call the show server's `setAssistantSwitch`
  and read `assistantSwitchState`, greyed below Home as the Electron item is.
  - 2026-12-19, #1788: done in code; the Mac's host pick is owed in `docs/plan/needs/44l-1c-mac.md`.
  - 2026-12-19, #1788: `npm run macshell`'s helper runs now clear `CHROMAGLASS_ASSISTANT` and   `CHROMAGLASS_ASSISTANT_FILE` from the parent's environment, so a shell that has the   assistant pinned cannot make the refusal check pass or fail by accident.
- **44k-16b. A set item's own fade and captured rides, from the assistant.** — **Shipped** 2026-12-20, #1826 (`docs/plan/log/2026-12/20-44k-16b-setlistfade.md`). *(S, found
  building 44k-16a.)* A set item can carry its own Go fade (`SetItem.fade`) and the rides
  as they stood (the item menu's capture), and `set_list_edit` sets neither: the fade has
  no control on the desk either (a file sets it), and a capture takes the strip as the
  performer's hands left it, which the assistant cannot see. Add `fade` (the desk's fade
  choices) and `capture` (the rides now) to `set_list_edit` when a show wants them.
- **44f-2. Pour in the Songs panel's menu.** — **Shipped** 2026-12-22, #1968 (`docs/plan/log/2026-12/22-44f-2-pour-menu.md`). *(S, AG lane, if the owner wants it for
  people.)* A pour arrives today only from the assistant or a file, and its row shows
  as its own sentence (as `set` does). A menu entry with a colour swatch and an amount,
  on the desk's Songs panel and the phone's Play sheet. Pass: `panel`, `desk`, `phone`.
  - 2026-12-22, #1968: `COMMON_ACTIONS` gained `'Pour dye on every drop'` at the end of the array so `BUILT_IN_SETS` indices remain unchanged. `SongsPanel.tsx` added `['pour', 'Pour dye']` to `WHAT_KINDS`, `defaultWhat('pour', ...)` (`#4da3ff`, `amount: 0.6`), and inline `songs-action-${index}-pour-color` (32x32 px `type="color"` swatch) and `songs-action-${index}-pour-amount` (`0.05..1`, step `0.05`) controls while preserving and displaying any `x`, `y`, `wall` fields.
  - 2026-12-22, #1968: `npm run phone` waited 15 minutes with no output (likely queued on the Mac film lock) and was stopped per the feed instructions; it should be run by CI / the next uncontested Mac run.

- **44f-3. Other readers of the late position.** — **Shipped** 2026-12-22, #1949 (`docs/plan/log/2026-12/22-44f-3-other-readers-the.md`). The song show's clock now reads the
  song's position at its own tick (`positionNow`), where it read `state.positionSec`,
  which the music hook sets every 500 ms (an action fired up to 558 ms after its
  section began, `npm run songs`). Other code still reads `state.positionSec`: the
  score's playhead and the hooks that start a sequence at the song's place
  (`useSetActions`, `useLookFades`); not yet audited for which of them fire something
  on a section edge. And read sixty times a second, a position that steps back across
  a section edge (a follower's resync, a nudge) refires an action on `any` section or
  on two neighbouring sections of one kind (`dueActions` keys a section action by the
  section's index); it could at two readings a second too, now more often. Pass: each
  reader that fires on an edge reads `positionNow`, with a line in `score`, and a
  `songs` line where a position jittering across an edge fires its action once.
  - 2026-12-22, #1949: Check lines owed in `scripts/songs.mjs` and `scripts/score.mjs` are recorded in   `docs/plan/needs/44f-3-jitter-and-position-checks.md`.
  - 2026-12-22, #1949: Pre-existing, left outside this PR: `src/app/useSongScore.ts:105-118` does not pass   `sure` into `useSongShows`.
- **44c-3. The settings' travel and help for the assistant.** — **Shipped** 2026-12-22, #1987 (`docs/plan/log/2026-12/22-44c-3-settings-travel-help.md`). `get_settings` gives
  values, not ranges or meaning, so the assistant learns a setting's travel by
  `sanitizePatch` clamping it. Generate a table from `PIN_RANGE` (`lib/deskPins.ts`),
  `LEARNABLE_SETTINGS` (`lib/midi.ts`) and `lib/controlHelp.ts` at build time into a
  JSON the MCP server reads (it cannot read TypeScript). Pass: the table's keys match
  the code's, checked in `npm run assistant`.
  - 2026-12-22, #1987: landed by a Claude carry. The table is made by one function, `assistantSettingsText` in `scripts/assistantSettingsTable.mjs`, which the Vite plugin and the new check `npm run assistantsettings` both call: the committed file must equal the table the app makes now (67,778 bytes, 323 of 323 settings, 228 learnable, all with help), and a moved range or a reworded help line must change it (the control). `npm run build` leaves the file as it is; `npm run assistant` passes with `info` in the answer. The line that reads `info` through the MCP link is owed: `docs/plan/needs/44c-3-get-settings-info-check.md`.
- **44f-2a** — **Shipped** 2026-12-23, #2006 (`docs/plan/log/2026-12/23-44f-2a-pour-quick-pin.md`). (S, open): Add a pour quick-pin control to `SongScore.tsx` (used on the desk's Score panel and the phone's Sound sheet, where the score moved from `Motion`/`Play` in H2-03) if one-tap section-pinning of pours is also wanted alongside the Songs panel menu.
  - 2026-12-23, #2006: `DEFAULT_POUR` reads the `do: 'pour'` entry from `COMMON_ACTIONS` in `src/lib/songShows.ts` (falling back to `{ do: 'pour', color: '#4da3ff', amount: 0.6 }`), so no export between domains changes shape. A pinned pour renders back in the section cue list via `describeWhat` as `Pour #4da3ff` with its remove button, and colour/amount remain editable in `SongsPanel.tsx` (44f-2). The button's `title` notes the starting colour, amount, and where to edit them.
  - 2026-12-23, #2006: `npm run remotesongs` waited 15 minutes behind an active deploy (run `51267618257`, `show` then `fifth` shard) and was stopped per the feed instructions; `npm run phone` and `npm run remotesongs` should be run on an uncontested Mac run / CI.
