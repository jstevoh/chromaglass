# 44. A person's AI assistant plays the show (asked 2026-11-07)

Asked 2026-11-07: should the app have a skill or an interface so that the assistants
people already use (Claude, ChatGPT, Gemini) can make looks and drive the show? "Make a
slow purple look for this song", "pour blue on the next drop", "build me a set for these
six tracks".

**The owner's answer (2026-11-07): build it for the owner's own use now; do not sell,
market or promote it.** So it is a private tool: dormant on every show but the owner's
(a switch only the owner sets), not shipped inside the Mac app, and named nowhere a
visitor or customer reads (the landing page, the guide, the press page, the store
listings, the app's menus); `npm run assistant` fails if a public page names it. The
owner then asked for it with no limit on what it may control ("Full" mode, the live
stream included), for the assistant to see the plate, to learn the owner's taste, and
for control over the internet (44h, the next piece). The public pieces of the first
design (44a's page and `llms.txt`, 44e's menu and guide section, the tier) are parked
until the owner says otherwise.

**The owner's second answer (2026-11-28): publish the link itself, keep the show for
buyers.** "Can we package the ChromaGlass Claude control as a separate unit, that can be
open source, and to plug it into ChromaGlass you need Home or Pro access", shared the way
reelreader is (its own public repository, npm, a Claude extension and plugin, a card on
omnibrains.org, never chromaglass.art). Named `chromaglass-mcp` (the owner's pick on a
card). So the MCP server in `mcp/` becomes an open package (44l-2, 44l-3), and the show
server decides who may join: a Home or Pro key (44l-1). The rest of the first answer
stands: nothing on the site, the guide or the press page names it, and the internet relay
(44h) stays the owner's. The plan: `/mnt/project-files/handoff/claude-control-open-plan-2026-11-28.md`
in the project's files.

## What the app already has to build on

- **The show server's remote role.** The phone remote is a `controller` on the show
  server's WebSocket (`server/remote-server.js`, the wire in `src/lib/remoteProtocol.ts`).
  It already gets the whole show as a `state` snapshot (the settings, the look on the
  plate and the one armed, every preset in the library, the sequencer, the track name,
  blackout, recording, the live stream) and already sends `patch`, `preset`, `cue`,
  `action` and the hand gestures (`drop`, `blow`, `press`, `finger`, `tilt`, `dye`,
  `liquid`). That is two-way, which OSC is not: OSC in (`docs/osc.md`, 13.5-osc) takes
  orders and answers nothing, so an assistant on OSC could not see what it changed.
- **Arm, then Go.** `cue` arms a look without sending it, separate from `preset` on
  purpose ("a phone in a pocket should not be able to do that to a room by accident").
  That is the safety model an assistant needs, already in the protocol.
- **Song shows.** `src/lib/songShows.ts` models a song's show as a look plus actions,
  each a *when* (the first note, a time, entering a section such as `drop`, every Nth
  kick, seconds before the end) and a *what* (another look over a fade, drain, burst,
  zoom, new dyes, any setting glided). Its scheduler (`dueActions`) fires them on the
  song's own clock, and `parseFile` reads them, with the saved looks they use, from a file.
- **Looks and set lists as files.** `src/lib/setList.ts` writes and reads a set list with
  its saved looks; `docs/liquid-format.md` documents the liquids file.
- **The look's own keys.** `src/lib/lookFade.ts` already splits the settings into the
  look and the rig: `RIG_KEYS` and `SETUP_KEYS` (the projector, the room, the outputs)
  are never moved by a look change. An assistant gets the look and never the rig.
- **The show key, local only.** `/remote-info.json` hands the show key only to a request
  from the laptop itself (`isLaptop`), so a program on the same Mac can join with no
  typing and nothing on the network can.

## The finding that shapes it: where each assistant can reach

The Model Context Protocol (MCP) is the one interface all three vendors take, but they
take it in two different ways, and the difference decides the whole design.

- **A local server** (a program the assistant starts on the same computer, talking over
  stdio) works in Claude Desktop (one-click as a desktop extension), Claude Code, the
  Gemini CLI, the Codex CLI, Cursor and most coding tools.
- **Only a remote server** (an `https://` endpoint on the public internet, signed in with
  OAuth) works in the ChatGPT apps (developer mode and apps), the Gemini web and phone
  apps (custom apps from a server URL, since about June 2026), and claude.ai on the web
  and the phone. A server on the person's Mac is not reachable from these at all.

Checked 2026-11-07 against third-party guides; the vendors' own help pages had not
been read and should be before 44h is built. So "one MCP server covers all three" is
true only of a remote one, and a remote one means a cloud relay into a live show on
the person's Mac: the largest and riskiest piece here, and not the place to start.

There is a third reach that needs no server at all: **every assistant can write a
file.** A look, a set list or a song show is JSON the app already reads. An assistant
in any chat app that knows the format can write "a slow purple look for this song" as a
file the person drops on the app. No live control, but it works today in all three,
on the free site too, and it is most of what "make a look for this song" means.

## The four ways, side by side

| Way | Reaches | Live control | Size |
|---|---|---|---|
| A page for assistants: the look, set-list and song-show formats with examples (44a) | Any assistant in any app, today | None: the person loads the file | S (a day, with its check) |
| A skill (a `SKILL.md`) | Claude's apps only; in Claude Code it could send OSC from a shell | One way, blind, Claude Code only | S, and mostly 44a repackaged |
| A local MCP server, in the Mac app (44b–44f) | Claude Desktop (one click), Claude Code, the Gemini CLI, the Codex CLI, Cursor | Two-way, guarded, on the same Mac | M (about a week with the guard and the check) |
| A remote MCP connector (44h) | Also ChatGPT, the Gemini app, claude.ai web and phone | Two-way, over the internet into the Mac | L (two to three weeks, a running cost, a security review) |

A skill on its own is not worth building: it reaches one vendor, and what it would hold
is 44a's page. 44a can be offered as a skill too, for free, by pointing one at the page.

## Physics and timing

An assistant answers in one to ten seconds, so it can never play on the beat. It
programs and the app performs: "pour blue on the next drop" is a song action (*when*
the next `drop` section, or the next eight kicks where there is no song map; *what* a
dye change and a pour) that the app's own scheduler fires on the song's clock. The
assistant moves the plate only through what a person at the desk could move (settings,
looks, the hand's gestures, song actions), so sound still reaches the plate only
through cords and preset patches, and the plate shader is untouched.

## Items

- **44-0. The owner's call.** Answered 2026-11-07: the owner's own tool, not sold or
  promoted; no tier. Revisit only if the owner decides to offer it.
- **44a. A page for assistants.** *Parked (public).* `public/assistants.md` and
  `public/llms.txt` with the look, set-list and song-show formats, generated from the
  code, and its check `npm run assistantdoc`. Not built while the tool stays private;
  the know-how it would hold went into the MCP server's own guide instead (44c).
- **44d-2. The switch on the desk and the phone.** *(S, AG lane, only if the owner wants
  it visible.)* Today the switch is a file (see the shipped story) and Off is deleting
  it. A desk status line with one press to Off, `assistant-off` as a learnable action,
  and Undo on the phone, all hidden unless the switch file exists. Pass: `panel`, `desk`
  and `phone`, and the line absent on a show without the file.
- **44d-3. The guard counts the sequencer and auto-pilot as the hand.** The guard tells
  the performer's moves from its own by the display's snapshots, so a setting the
  sequencer or auto-pilot moves is read as the performer's and refused to the assistant
  for ten seconds. Conservative (never fights), but with auto-pilot on the assistant
  can move almost nothing. Fix: the display marks which of its changes were a person's
  (`laterWrites` in `lib/lookFade.ts` already tracks desk writes). Pass: an
  `npm run assistant` line with the stand-in's sequencer moving a key the assistant
  may still set.
- **44d-4. A desk move inside a glide's own path is missed.** A phone's or OSC's patch
  cancels the key's glide at once (`onPerformer`), and a desk move to a value off the
  glide's way stops it at the next snapshot (`echoOf`, `npm run assistant` holds it);
  but a desk move that lands between where the glide began and where it is going reads
  as the glide's own echo, and the glide rides over it. Fix with 44d-3's marking.
  Pass: a desk move inside the path stops the glide within 100 ms.
- **44c-2. Save a made look to the library.** `arm_new_look` arms a look for Go; saving
  it is the desk's own Save after Go. A `save-look` message needs the user-preset store,
  which lives in `App.tsx` (over 100 KB, so it cannot grow): split that piece out first
  (19ai), then add the message and the tool. Pass: a made look appears in the library
  after a reload.
- **44c-3. The settings' travel and help for the assistant.** `get_settings` gives
  values, not ranges or meaning, so the assistant learns a setting's travel by
  `sanitizePatch` clamping it. Generate a table from `PIN_RANGE` (`lib/deskPins.ts`),
  `LEARNABLE_SETTINGS` (`lib/midi.ts`) and `lib/controlHelp.ts` at build time into a
  JSON the MCP server reads (it cannot read TypeScript). Pass: the table's keys match
  the code's, checked in `npm run assistant`.
- **44f-2. Pour in the Songs panel's menu.** *(S, AG lane, if the owner wants it for
  people.)* A pour arrives today only from the assistant or a file, and its row shows
  as its own sentence (as `set` does). A menu entry with a colour swatch and an amount,
  on the desk's Songs panel and the phone's Play sheet. Pass: `panel`, `desk`, `phone`.
- **44f-3. Other readers of the late position.** The song show's clock now reads the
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
- **44i-1. The owner's Google setup and a first real upload.** *(Owner, about ten
  minutes; then Claude on the Mac.)* A Google Cloud project with the YouTube Data API
  v3 on, its consent screen published (In production, so the sign-in does not lapse
  every 7 days as Testing's does), a "Desktop app" client's JSON saved as
  `~/.chromaglass/youtube/client_secret.json`; then `node mcp/youtube-mcp.js login` and
  the server added to the assistant. Steps in the owner's private setup file. Pass: one
  private upload of a music film, resumed across a pulled connection, and its title
  changed from the assistant.
- **44i-2. Publish it for others?** *(The owner's call, asked 2026-11-08.)* The server
  imports nothing from the repo (`npm run youtube` holds that), so it can move to a
  repository of its own and the public MCP registry unchanged. Each user would still
  make their own Google Cloud project; a one-click sign-in for strangers means Google's
  verification of our app for the `youtube` scope (a privacy policy, a review of
  weeks) and us running the sign-in. Decide after the owner has used it for a few
  uploads. Not in the store, and not named on the site while undecided.
  **Decided 2026-11-28 (the owner): publish it as `sendreel`, MIT**, the reelreader
  pattern (its own repository, npm, a Claude Desktop extension, a page on the owner's
  other site, never chromaglass.art), for YouTube, Vimeo and TikTok drafts. Name
  checked 2026-11-28: no US register mark, free on npm, no repository or product by it.
  Not in YouTube's API, so left to Studio: copyright and public-domain disputes, end
  screens, cards, community posts. Instagram and a multi-network scheduler, later.
  - **44i-2a. Runs on any computer, and says what setup is left.** **Built 2026-11-28**
    (`npm run youtube`): the hourly drain in each system's own scheduler (LaunchAgent,
    systemd user timer, Task Scheduler) and notifier (osascript, notify-send,
    PowerShell), `settings.json` (time zone for release times, default category),
    `SENDREEL_*` variables beside the old ones, the folder `~/.config/sendreel/youtube`
    unless the owner's old one exists, and `setup`, which walks the Google steps and
    prints the fix for the first not done. Modules in `mcp/youtube/`.
  - **44i-2a-1.** The drain's job keeps the old `art.chromaglass.youtube-drain` label so
    the owner's Mac keeps one agent; the release renames it and removes the old one.
  - **44i-2a-2.** The Windows drain's output has nowhere to go (Task Scheduler takes no
    redirect without a shell); `upload_status` is the record there.
  - **44i-2b. Captions, chapters, credits, other languages.** **Built 2026-11-28**
    (`npm run youtube`, `scripts/youtubeText.mjs`): `captions` at upload and
    `add_captions` / `list_captions` later (`.srt`/`.vtt` looked at before a job is made,
    `captions.insert` multipart, 400 units); `chapters` written into the description and
    refused unless YouTube would make them (from 0:00, three or more, ten seconds each, the
    last ten seconds before the end on an update), a new list replacing the old; `credits`
    in `settings.json` at the foot of every new description, `{music}` filled per upload
    and read back from an old description on a replacement, never twice; `localizations`
    (needs `language`, an update keeps the languages it does not name). All also from the
    upload card. Modules `mcp/youtube/describe.js`, `mcp/youtube/captions.js`.
  - **44i-2b-1.** The owner's own `settings.json` on the Mac gets its credits line
    (`{music} by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au`, the
    artist's wording) once the Mac's checkout has this change: an older server refuses the
    unknown key and stops at start.
  - **44i-2b-2.** Chapters at upload cannot be held to the film's length (no probe of the
    file; the server has no packages). An update checks it; reading an MP4's `mvhd`
    duration in Node would close it. **Closed 2026-11-28 by 44i-2c** (`youtube/probe.js`
    reads it; `npm run youtube`, line `uploadChapters`).
  - **44i-2b-4.** The check's mutants ran all at once, so lines waiting on a fixed timeout
    failed on unchanged copies and "caught" mutants by load (found by the check's review
    2026-11-28); now eight at a time beside an unchanged copy that must fail nothing. The
    fixed timeouts themselves (`loopback`, `setup`, `settingsKeys`) still wait a set time
    rather than on an exit.
  - **44i-2b-3.** A film with several pieces credits one `{music}`; an album film needs a
    credits line of its own, or a list form of `music`.
  - **44i-2c. Shorts, and a whole folder queued at once.** **Built 2026-11-28**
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
  - **44i-2c-1.** reelreader's `best.mp4` is the clip's own shape (landscape for the owner's
    films), so the Shorts check refuses it; reelreader's side is to cut a 9:16 copy of its
    best moment (with a `best.youtube.json` card carrying `short: true`), which is also what
    37c needs. Its own thread, in reelreader's files, after 47p-5.
  - **44i-2c-3.** AVI and other kinds are not read, so a Short in one is refused ("export it
    as MP4"), and its chapters are not held to its length.
  - **44i-2d. Analytics.** **Built 2026-11-28** (`npm run youtube`,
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
  - **44i-2d-1.** Analytics per look: the manifest's keys name films, not looks. A look's name in
    the card (or the manifest) would let the channel report sum watch time by look, which is
    the owner's own question; wants the owner's word on where the look name lives.
  - **44i-2d-2.** Retention by audience (`audienceType` ORGANIC vs ads) and by day (`day`
    dimension) are supported by the API and not asked for yet.
  - **44i-2e. Comments.** **Built 2026-11-28** (`npm run youtube`,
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
  - **44i-2e-1.** Moderation: approve or reject a held comment (`comments.setModerationStatus`,
    same scope) is not built; Studio does it. Pinning and hearting a comment are not in the API.
  - **44i-2e-2.** `mcp/youtube-mcp.js` is 93.9 KB of the 100 KB ceiling: 44i-2g (Vimeo) starts
    with a pure move (the upload jobs or the tool list into `youtube/`). **Done by 44i-2g-0.**
  - **44i-2g-0. Done 2026-11-28.** The guide and the tool list moved into
    `mcp/youtube/tools.js` unchanged, with `PRIVACY` and `FOLDER_SHARED` (their first reader;
    the server imports them back): `youtube-mcp.js` 93,882 -> 76,150 bytes, `tools.js` 18,934.
    The tool list, not the upload jobs, because it is the one part that describes rather than
    does, so nothing had to be bound at start, and Vimeo's tools join a list that has room.
  - **44i-2g. Built 2026-11-28** (`npm run youtube`, its (q) lines in `scripts/youtubeVimeo.mjs`).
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
  - **44i-2g-1.** The first real upload. Waits on Vimeo granting the `sendreel` app upload
    access (requested 2026-11-28 11:23 AM PT, up to five business days, so about 2026-12-05).
    Then, on the Mac: make the token on the app's page with public, private, upload, edit and
    create ticked, press Vimeo's copy button, `pbpaste | node mcp/youtube-mcp.js vimeo-login`,
    `pbcopy < /dev/null`; make the ChromaGlass showcase (`vimeo_create_showcase`) and upload one
    short film only-me, then read it back with `vimeo_status`. Anything the real API answers
    differently from the stand-in goes into `scripts/youtubeVimeo.mjs` first.
  - **44i-2g-2.** Replacing a film on Vimeo keeps its link and plays: `POST /videos/{id}/versions`
    with `upload.approach: tus` (the SDK's `replace`). Not built; YouTube's `replace_video` has
    no Vimeo twin yet.
  - **44i-2g-3.** Sidecar cards and queued uploads for Vimeo (`<file>.vimeo.json`, a Vimeo job
    in the hourly drain): not built. Vimeo has no daily upload count to wait out, so only if the
    owner wants Vimeo uploads timed.
  - **44i-2h.** TikTok drafts: the Content Posting API's upload mode, which lands a clip
    in the TikTok inbox to finish on the phone (public posting waits on TikTok's audit
    of an app; each user makes their own developer app once).
  - **44i-2f.** The release: `jstevoh/sendreel`, npm, the Desktop extension, the page.
    The owner's direction (2026-11-28 11:19 AM PT): release it the way reelreader was released,
    to GitHub, to Claude (a plugin and MCP server), Codex, Antigravity and the other ecosystems
    where it is useful, and then move sendreel into a project of its own, as reelreader moved:
    its repository becomes the source of truth and ChromaGlass consumes the published package.
    **Shipped 2026-11-28**: `jstevoh/sendreel`, `sendreel` 0.1.0 on npm by hand (5:33 PM PST),
    0.1.1 by its own release workflow with provenance (6:18 PM PST), the Desktop extension on
    its GitHub release, the card on omnibrains.org.
  - **44i-2i-1.** The package names its drain job `org.omnibrains.sendreel-drain`; the Mac's
    agent, if installed, is still `art.chromaglass.youtube-drain` and runs `mcp/youtube-mcp.js
    drain`, which keeps working. Running `install-agent` again would add a second agent, and the
    package's `uninstall-agent` does not know the old label. For sendreel's plan: install and
    uninstall also remove a job under the old label (44i-2a-1's "the release renames it and
    removes the old one", not yet done). Until then, take the old one off by hand first.
  - **44i-2i-2.** The Mac's checkout needs `npm install` after it pulls this change, or
    `mcp/youtube-mcp.js` has no package to import (it says so and exits 1, and the hourly drain
    writes that to `drain.log`). Pass: on the Mac, `npm run youtube` all ok and
    `node mcp/youtube-mcp.js whoami` names the channel.
- **44i-3. The channel from claude.ai on the web and the phone.** A local server is
  reachable only from the Mac's own assistant apps. Once 44h's Worker exists, the
  same tools can ride it (the Mac's server doing the upload, since the films are on
  the Mac). Only if the owner wants uploads started from the phone.
- **44j-3. The assistant's sound source on the Mac.** *(Owner's eyes, a minute.)*
  `system` asks macOS for screen-and-sound capture the first time; from the
  assistant there is no click to answer a prompt with. Try it once on the Mac before
  a set, and if a prompt appears, answer it by hand once.
- **44k. Everything at the desk, from the assistant.** *(L. The owner asked
  2026-11-09: "a complete ability to control everything in ChromaGlass from
  Claude".)* **The audit is done (2026-11-11), below; the gaps are 44k-1 to 44k-16,
  each its own PR or a few together, in this order.** What the assistant already
  reaches: every key of `VisualizerSettings`, through `set` (a patch the display runs
  through `sanitizePatch`, which takes any key of `DEFAULT_SETTINGS`; the room's keys,
  `server/assistant-room-keys.json`, in Full), so the Title switch, the corner
  caption, the ink title, the logo melt, the Mixer's row sliders, the macro camera,
  the layers and the rest are already in reach; the library's looks (`list_looks`,
  `arm_look`, `arm_new_look`, `go`, `play_look_now`); the sequencer's transport;
  pours, blows, presses, tilt and the bottle's colour; song actions on the song
  playing; poured words and the corner caption; the desk's actions in `show_action`
  (blackout, clear, drain, seed, Lucky, freeze, evolve, Record, a take, the clean
  screen, preset next and back, Back); the live stream and the sound source. What it
  does not reach is everything that lives in `App()`'s hooks and not in the settings:
  the list below, found by sweeping the desks, the settings, the phone and
  `src/app/` against `mcp/chromaglass-mcp.js` and `server/assistant.js`.

  The way each one is built, the bulk in Antigravity's lane: Claude writes the
  `npm run assistant` lines first (the tool, the guard's mode, the stand-in display
  receiving the message, a mutant that fails), then the door. A door is a message
  in `useRemote` (`src/app/useRemote.ts`) handed to the hook that owns the state,
  through a sink like `app/songCue.ts` where `App.tsx` would have to grow (it is
  208 KB and cannot), and a line in the display's state snapshot so `show_state`
  can read it back. Every door keeps the rails: the hand wins, Undo where a thing
  can be undone, the pace, Full for the room and for anything that changes the
  owner's saved work. Out of the audit on purpose: the account, the store, sign-in
  and keys (only the accounts code touches them), and feedback and the crash report.
  The desk's own layout was out of the first pass (the screen the person works at,
  not the show) and is in on the owner's word (2026-11-11, "add in the desk
  layout"): 44k-17.

  | Rank | What, at the desk | The tool today | Mode it belongs in | Item |
  |---|---|---|---|---|
  | 1 | The Mac's assistant has the current tools | the Mac runs an old copy: 21 tools, no `go_live`, `set_sound_source`, `song_title` | — | 44k-1 |
  | 2 | The music player: open a file, a library track, play, pause, seek, loop, close; what is playing and where | **shipped** 2026-11-11: `play_track`, `music`, `show_state`'s `player` | Full | 44k-2 |
  | 3 | The set list: read it, arm item N, Go now, the Go's fade time, cancel the cue, Revert, the back plate | `arm_look` by library id and `go` only; no fade, no list | Suggest (arm), Play (Go, fade) | 44k-3 |
  | 4 | The Mixer's row takes (fade a row in or out) | the guard allows `mix-fade-*` in Full; `show_action`'s list leaves them out | Full | 44k-4 |
  | 5 | Song shows: read any song's show, take an action out, start and stop a show, Follow songs, nudge to a section | `add_song_action` on the song playing only | Play (read, nudge), Full (edit) | 44k-5 |
  | 6 | The bench: list the bottles, pick one; the Finger and the flick | the guard passes `liquid`, `finger`, `spin`; no tool sends them, `show_state` lists no bottles | Play | 44k-6 |
  | 7 | The tempo: tap, a typed bpm, back to heard; Ableton Link and its transport | none | Play (tempo), Full (Link) | 44k-7 |
  | 8 | Sequences: choose which one, go to a stage, bind one to a song | `sequencer` runs the chosen one only | Play (choose, stage), Full (edit) | 44k-8 |
  | 9 | Saving a made look: save as new, save over, delete | none (44c-2) | Play (new), Full (over, delete) | 44k-9 = 44c-2 |
  | 10 | Calibrate the sound to the room; the song detector on or off; Listen | **shipped** 2026-11-11: `calibrate`, `song_detection`, `listen`, `show_state`'s `ear` | Full | 44k-10 |
  | 11 | Recording's options: what Record makes, quality, fps, format, sound in it; replay or delete a take | **shipped** 2026-11-11: `record_options`, `take`, `show_state`'s `record` | Full | 44k-11 |
  | 12 | The microphone's input device | **shipped** 2026-11-11: `set_sound_source`'s `device`, `show_state`'s `sound.inputs` and `sound.input` | Full | 44k-12 |
  | 13 | Film and room: a film's source (file, camera, window, cartoon), pour an image or a film, the room camera, the mark (logo card) | **shipped** 2026-11-11: `film`, `pour_file`, `room_camera`, `mark`, `show_state`'s `media` | Full | 44k-13 |
  | 14 | The outputs: OSC out on and off and its target, OSC in's mode (the Mac menu), MIDI on and off and its ports, Syphon once it ships (its own thread) | **shipped** 2026-11-11: `outputs` (osc_out, osc_in, midi, syphon, status), `show_state`'s `outputs` | Full | 44k-14 |
  | 15 | The projector: the cast window, projector mode, the test card, the wall's geometry and mapping | none | Full | 44k-15 |
  | 16 | The rest of the desk: palette lock, Ambient TV mode, the tool in hand and its amount, the layer in hand, set lists' and sequences' own editing and files | **shipped** 2026-11-12: `hand`, `desk_view`, `show_state`'s `desk`; the editing (44k-16a) `set_list_edit`, `sequence_edit` | Play (palette, tool), Full (the rest) | 44k-16 |
  | 18 | The Mac app's updates: Install Updates Automatically, check, install | **shipped** 2026-11-11: `app_updates` (status any mode; auto, check, install Full; install refused mid-show) | Full | 44k-18 |
  | 17 | The desk's layout: which tab is up, the tabs' own edits (rename, move, add, delete, reset), a panel docked, floated, folded or popped out, the pins, rides and recipe, the MIDI activity overlay | **shipped** 2026-11-12 but a panel's own window (44k-17a): `desk_tab`, `desk_tabs`, `desk_panel`, `desk_pins`, `desk_view`, `show_state`'s `desk` | Play (the tab up), Full (edits) | 44k-17 |

- **44k-1. The Mac's assistant runs the current server.** *(S, Claude on the Mac,
  then the owner's Cmd-Q.)* Found in the audit: the tools the owner's Mac offers
  Claude are 21, the set before `song_title` (37x-10j), `go_live` and
  `set_sound_source` (44j), so the Mac's Claude config still points at an old copy
  of `mcp/chromaglass-mcp.js`, and the stream and the sound cannot be run from there
  yet. Repoint it at the checkout the Mac app is built from (or ship the server
  inside the app, so a release carries it), and cut the Mac release that carries
  #785 (the sound on air). Pass: the Mac lists 24 tools, and `show_state` answers
  with the app open. The repointing half done 2026-11-11 (the Mac lists 24 since,
  seen the same evening); the release with #785 still owed.
- **44k-2a. A file the player cannot decode says so.** *(S, found building 44k-2.)* The
  display answers a file's `play_track` as done once the player starts loading it; a
  file the element cannot decode (a damaged MP3, a codec Chromium lacks) then fails in
  silence, the player keeping the name with no length. Answer after `canplay` or
  `error`, so the assistant hears that it would not open, and clear the player.
- **44k-2c. The player's real door, in a browser.** *(S, found in review of 44k-2.)*
  `npm run assistant` drives `askMusic` with a door built by hand and the stand-in
  display, so a door in `useSoundSource` that never starts the file, a pause that does
  nothing, or a `usePlayerReport` that stops publishing would pass. Add a line to a
  harness that loads the app: a shelf track through the real door, then the state's
  `player` loaded and playing, then a pause and `playing: false`.
- **44k-2b. More music folders.** *(S, found building 44k-2.)* A path plays from ~/Music
  only (`CHROMAGLASS_MUSIC_DIR` changes it, which the Mac app does not set). If the
  owner keeps songs elsewhere (the films folder, Downloads), let the Sound panel name
  the folders the assistant may open, read by the show server, never widened by the
  assistant itself.
- **44k-3a. A Go now the display refuses still counts as a look change.** *(S, found
  building 44k-3.)* The guard starts Go's gap and puts the Go on Undo's list when it
  passes the call; the display may then refuse it (a look gone from the library), and
  the next Go waits four seconds for nothing, and an Undo sends a Back for a Go that
  never happened. Hold the gap and the Undo entry until the display's answer, now that
  there is one (44f-4).
- **44k-5a. One song shows field in the state.** *(S, found building 44k-5.)* The
  phone controller's owed check (`npm run controller`, PLAN 12-ctl) already fixes
  `RemoteState.songs` as `{ shows: [{ id, title }], runningId, follow }` for the phone
  apps' Songs screen, so the assistant's brief went in as `songShows` (with the song's
  label, the action count and the playing song's show). When 12-ctl's display half
  ships, give both one field and the assistant's guard and tools read it.
- **44k-7a. Undo of a tempo and a sequence's choice.** *(S, found building 44k-7.)*
  The assistant's Undo walks back settings, a Go and the blackout; a typed bpm, Link
  and a sequence chosen are not on its list, so the tools say Undo leaves them. Put
  them on it (the bpm and source before, the sequence before) if the owner wants it.
- **44k-9.** Saving a made look: 44c-2 above, now at rank 9.
- **44k-19. Read a saved look whole.** *(S, found 2026-11-27 shipping the owner's looks, 34b-7.)*
  `list_looks` gives a saved look's id and name and `get_settings` the plate's settings once it is
  played, but nothing gives the look's own dyes, injection and liquids (`contract`, `injectStyles`,
  `liquids` in the stored record): the Mac app's storage is closed to a session, and a set list's
  file carries only looks in the set. So the three looks shipped with dyes picked from their papers,
  not the ones saved. Add `read_look` (any mode): the stored record of one look, data only.
  *Measure:* `npm run assistant` reads back a look saved with a contract and liquids, field for field.
- **44k-10a. The ear's real doors, in a browser.** *(S, found building 44k-10.)* As
  44k-2c: `npm run assistant` drives `askEar` with doors built by hand, so a door in
  `useBench` or `useListen` that never fires, or a `publishRoom` in `useCastFeed` that
  stops being called, would pass. Add a line to a harness that loads the app with a
  sound playing: `calibrate`, then the state's `ear.room` calibrating and then done;
  `song_detection` off, then `ear.detector` false.
- **44k-10b. The phone's Sound sheet has no Recalibrate, Song Detection or Listen.**
  *(S, found building 44k-10.)* The desk's Sound panel and Songs panel have all three;
  the phone layout's Sound sheet (`PhoneStage.tsx`) has none, so a show run on a phone
  cannot recalibrate the room or name a song by hand. The assistant's tools reach a
  phone-layout display all the same (the doors are App()'s hooks, not the panels).
  Give the sheet the three presses, through the same callbacks.
- **44k-11a. The phone's Record sheet has no quality, fps, format, sound or Takes.**
  *(S, found building 44k-11.)* The phone layout's More sheet has Record and Record
  makes; the desk's Record panel also has the Plate video's quality, frame rate,
  container and sound, and the kept Takes with Replay and the bin. A show run on a phone
  can record only at whatever the desk last chose, and cannot replay a Take. The
  assistant reaches a phone-layout display all the same (the door is useRecording's, not
  the panel's). Give the sheet the same controls, through the same callbacks.
- **44k-11b. Recording's real door, in a browser.** *(S, found building 44k-11.)* As
  44k-10a: `npm run assistant` holds the guard against a stand-in display and the page's
  `askRecord` against stand-in doors, but no line mounts `useRecording` and watches a real
  `record_options` light the Record panel's Master, or a real `take replay` re-fire a
  Take's strokes. A browser line (the app in Chromium, no GPU needed for the panel) would.
- **44k-11c. Options changed mid-recording say so.** *(S, found building 44k-11.)* The
  recorder reads its options when it starts, so `record_options` during a running Plate
  video applies to the next one; the tool says "from the next press of Record" every
  time. Better: `show_state`'s `record` carries the options the running video was started
  with, so the assistant can tell the owner what the file being written is.
- **44k-12a. Are the inputs named at launch, on the Mac?** *(S, found building 44k-12;
  needs the Mac.)* A browser names its inputs only once the page has microphone
  permission (until then `enumerateDevices` gives empty labels, and the list reads
  "Input 1", "Input 2"); `useSoundState` asks again once the microphone opens. The Mac
  app holds the permission, but whether its labels are there before the first open
  is unmeasured. Read `show_state`'s `sound.inputs` on the Mac with the source none
  after a fresh launch; if they are numbers, open the microphone once at launch for
  the names (and close it), or say so in the tool.
- **44k-13a. The phone layout has no film file, camera, window, room camera or mark.**
  *(S, found building 44k-13.)* The phone's More sheet has the cartoon shelf (pour or
  film a cartoon), so a cartoon the assistant puts on shows lit there; but a film from a
  file, a camera or a window, the room camera and the mark are the desk's Film, Motion
  camera and Mixer controls alone. A show run on a phone shows none of them, though the
  assistant reaches a phone-layout display all the same (the doors are the hooks', not
  the panels'). Give the sheet a line saying what is filmed and whether the room camera
  and the mark are on, from `useMediaNow`, and the switches beside it.
- **44k-13b. The media doors, in a browser.** *(S, found building 44k-13.)* As 44k-11b:
  `npm run assistant` holds the guard against a stand-in display and the page's
  `askMedia` against stand-in doors, but no line mounts `useFilm`, `usePour`,
  `useSceneSource` and `useCastFeed` and watches a real `film file` put the served
  video on the film, a real `mark` raise the Mixer's mark row, a real `pour_file` lay a
  picture as dye. A browser line (the app in Chromium; the film and the pour read back
  through the check hooks) would, and would measure that `loadFilmUrl` answers "done"
  for a file that will not decode (it does today: its `play()` failure is caught).
- **44k-13c. The owner's own media folders.** *(S, found building 44k-13.)* The
  assistant opens films and pictures from `~/Movies` and `~/Pictures`, or the folders
  `CHROMAGLASS_MEDIA_DIR` names, and the Mac app sets no such variable, so a film kept
  anywhere else (the owner's filmed takes are in a folder of their own in the home
  folder) must be moved first. A Settings row in the Mac app, "Folders Claude may open",
  kept in `show.json` and read by the show server, would let the owner widen it without
  a terminal.
- **44k-14a. Syphon from the assistant, on a real Syphon build.** *(S, found building
  44k-14.)* Syphon out (13.2, PR 723) is not on main, so `outputs syphon` reaches it only
  through the Show menu item `syphon-out` its check holds it to, and says "not in this
  build" until then; nothing has switched a real Syphon server from the assistant. Once
  13.2 ships: run `npm run desktop`'s OSC block on the Mac (its Syphon half then takes
  the item's branch) and add a line that `outputs syphon on` leaves
  `__chromaglassSyphon.serving` true.
- **44k-14b. MIDI's permission on a fresh Mac app.** *(S, found building 44k-14.)*
  `outputs midi on` waits five seconds for Web MIDI to answer and says the browser may be
  asking. Whether the Mac app grants MIDI without a prompt (`grantPermissions`) is
  unmeasured from the assistant: switch it on from Claude on the Mac with MIDI off, and
  read `outputs.midi.open`.
- **44k-15a. The cast from the assistant on the Mac, with a real projector.** *(S, found
  building 44k-15.)* The check holds the call to the page's door and the page's door to
  the cast sender's; nothing has opened the show's window from Claude on the Mac app with
  a second screen plugged in. Plug one in, ask Claude to put the show on the projector,
  and read `show_state`'s `projector.cast.casting` and the wall: the window should land on
  that screen, filling it, as a click on the chip puts it. In a browser it is refused (a
  window that no click opened is a blocked popup), and the answer says so.
- **44k-15b. Whether the show's window fills its screen.** *(S, found building 44k-15.)*
  The cast sender knows (`windowFullscreen`, the "fill the screen" chip), but it reaches
  `useControllers` only through App(), which may not grow, so `show_state` does not say
  whether a browser's title bar is on the wall. The Mac app fills the projector's screen
  itself, so this matters only in a browser. Pass it with the next byte App() frees.
- **44k-16b. A set item's own fade and captured rides, from the assistant.** *(S, found
  building 44k-16a.)* A set item can carry its own Go fade (`SetItem.fade`) and the rides
  as they stood (the item menu's capture), and `set_list_edit` sets neither: the fade has
  no control on the desk either (a file sets it), and a capture takes the strip as the
  performer's hands left it, which the assistant cannot see. Add `fade` (the desk's fade
  choices) and `capture` (the rides now) to `set_list_edit` when a show wants them.
- **44k-16c. The show kit from the assistant.** *(S, found building 44k-16a.)* The set
  menu's Export show and Import show (`lib/showKit.ts`) carry the MIDI map, the liquids
  and the wall with the set, and an import reloads the page, which would close the
  assistant's own link mid-call. Reach it through `set_list_edit` once the import can
  apply without a reload.
- **44k-17a. A panel in its own window, from the assistant.** *(S, found building
  44k-17.)* "Open in its own window" is the Desk component's own state (`popOut` in
  `components/desk/Desk.tsx`), opened by a click, and a window no click opened is a
  blocked popup in a browser, so `desk_panel` has no `pop_out`. In the Mac app a window
  is not blocked: lift the popped-out list into `useDesk` and give it a door there.
- **44k-17b. The desk's doors, in a browser.** *(S, found building 44k-17.)* As 44k-13b:
  `npm run assistant` holds the guard against a stand-in display and `askDesk` against a
  stand-in door built on the real `deskTabs.ts` (an edit survives `loadTabs`), but no
  line mounts `useDesk` and watches a real `desk_tabs rename` change the chip and
  survive a page reload, the plan's own pass for 44k-17. A `npm run desk` line through
  the check hooks would.
- **44h.** Control over the internet: a Cloudflare Worker claude.ai on the web and the phone signs in to as a remote connector, only the owner's Firebase account admitted, and a tunnel the Mac dials out on, answered by the local MCP server's own code with the Mac's guard deciding: **built 2026-11-12** (`npm run relay`; story in `docs/plan-shipped.md` §44). Live once the owner's setup (44h-1) is done.
- **44h-1. Deploy it, and one real sign-in.** *(The owner, about ten minutes, most of it
  done by a session on the Mac.)* `npm run deploy:tunnel`; the Worker's secrets
  (`OWNER_UID`, `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, and `TUNNEL_KEY_SHA256` from
  `node mcp/chromaglass-mcp.js tunnel key`); the Worker's host added to Firebase
  Authentication's authorized domains (the one step only the owner's console can do, so
  the sign-in page can open Google's popup); the relay's address in
  `~/.chromaglass/tunnel/relay` and the tunnel run as a LaunchAgent; the connector added
  in claude.ai (Settings, Connectors, Add custom connector, the Worker's `/mcp`). Steps in
  the owner's private setup file. What only this proves: the real Firebase popup on the
  page, claude.ai's own client through DCR and refresh, and Cloudflare's hibernation with
  the Mac's socket open. Pass: `show_state` read from claude.ai on the phone, and the
  switch set off on the Mac answered "not connected" there within seconds.
- **44h-2. The tunnel started by the Mac app.** *(S.)* Today the tunnel is its own process
  (a LaunchAgent the setup installs), because `mcp/` is not shipped inside the app. The
  app could start it beside the show server when the switch file and a relay address
  exist, so a Mac set up once needs nothing at login. Only if the owner wants it: it puts
  the MCP server inside the app. Pass: a `desktop` line, the tunnel up with the app and
  down without it.
- **44h-3. ChatGPT and the Gemini app.** *(XS each, the owner's call.)* Each is one more
  callback in `REDIRECTS` (`mcp/tunnel-worker.js`), read from that vendor's own pages
  first, and its line in `npm run relay`. Not added: the owner asked for Claude. Claude
  Code's loopback callback was taken out in review (any program on the approving computer
  could listen on it); Claude Code on the Mac has the local server.
- **44h-5. A reconnect measured.** *(XS.)* When the Mac reconnects, the old socket's close
  fails only the calls sent on it (`webSocketClose`), but no `relay` line holds that: one
  with two stand-in sockets, a call on the newer surviving the older's close.
- **44h-4. Progress and a call cancelled.** *(S.)* The Worker answers each request with
  one JSON body; a call the owner stops in claude.ai keeps running on the Mac until it
  finishes (at most `MAC_WAIT_MS`). An SSE answer would carry MCP progress and
  `notifications/cancelled` both ways. Pass: a `relay` line where a cancelled
  `look_at_plate` is not answered.
- **44l. The assistant link as an open package, joined with Home or Pro.** *(M, asked
  2026-11-28, above.)*
- **44l-1a. The switch on the phone and the desk for buyers.** *(S, found building 44l-1;
  the owner's call.)* 44d-2's line, now for every Home or Pro show and not only the
  owner's. It would name the assistant on a page chromaglass.art serves, which the owner's
  rule (2026-11-28, no AI on the site) and `npm run assistant`'s "nothing public names
  it" both forbid today, so the Mac's Show menu is the only switch until the owner says
  how it may be named there.
- **44l-1c. Assistant Control in the native Mac app's Show menu.** *(S, found building
  44l-1.)* The native app (13-native, `mac/Sources/ChromaGlassShellCore/ShowMenu.swift`) keeps
  the Electron app's Show menu item for item (`npm run macshell -- --core`); Assistant Control
  is owed there by name. It needs the bridge to call the show server's `setAssistantSwitch`
  and read `assistantSwitchState`, greyed below Home as the Electron item is.
- **44l-2. The package built from `mcp/`.** *(M, next.)* A pack script beside
  `scripts/reelreaderpack.mjs` builds the public repository from `mcp/chromaglass-mcp.js`
  and `mcp/editTools.js` (the room keys and `EDIT_TEXT_MAX` copied in, their only imports
  from `server/`), MIT, with a protocol number in the hello, notes under the user's own
  config folder, its own test against a stand-in show, a Claude Desktop extension
  (`.mcpb`), a Claude Code plugin and `release.yml`. The source stays here, so a new tool
  is still one PR.
- **44l-3. The release.** *(S, after 44l-2.)* The public repository, npm 0.1.0, the
  omnibrains.org card, a Mac app release carrying 44l-1.
- **44l-4. Control over the internet for buyers.** *(Later; costs a cloud.)* 44h admits
  the owner's account alone; a buyer's would need the relay to be many tenants.

## Order

44k's gaps next, 44k-1 to 44k-8 first (the audit done 2026-11-11, the table under 44k); 44h built 2026-11-12, 44h-1 (the owner's setup) next for it; each in its own PR (44i shipped 2026-11-08 beside it, the owner's YouTube connector; 44i-1 waits on the owner's Google setup); then 44c-3; 44d-2 to 44d-4, 44c-2 and 44f-2 to 44f-4 as they
are wanted.
