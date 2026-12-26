# 37. Marketing and social media: who hears about it, where, and how we know (asked 2026-10-29)

*Asked 2026-10-29: the owner asked for a marketing and social media plan linked from the
plan. It is written from what exists on that day: the prices (§23: the site free, Home $35
and Pro $199 for the Mac app, pay once), the landing page's words (34a-5, shipped), the
hero and share-clip items still open (34a-2, 34f), the free site's 15-second Record with
its corner mark (23.5), the owner's new YouTube channel, and the music-paired look videos
being recorded for the site. Nothing here is measured yet; the numbers to watch are in 37l.*

*Added 2026-10-29, later the same day: the owner agreed to a weekly routine in which the
app films itself and the owner approves once a week (37p to 37w), asked whether the
YouTube side could be automated through its API (37s), and asked for a centrepiece: a
whole album performed every week on YouTube, shown "live" and kept to rewatch, each song
its own look with a common thread through the album (37x).*

**The one line.** "A liquid light show you play to your music" (the landing page's
headline). The angle under it is §36's: what the oil-and-glass operators could not do. No
hot lamp, no spills, no cleaning the plate between songs; it hears the kick, follows MIDI
clock, takes a phone as a remote, and runs on a laptop and one projector. Every post shows
the plate moving with its sound on: a still of a liquid light show sells nothing.

**Who it is for, and what each wants to see.**

| Audience | Tier | What sells it to them | Where they are |
|---|---|---|---|
| VJs and visual artists | Pro | MIDI learn, OSC, Art-Net, several projectors, a show that does not stop | r/vjing, r/TouchDesigner, the Resolume forum, VJ Union, Instagram's VJ scene |
| Musicians, bands and DJs without a VJ | Home, Pro | It plays itself to the music; MIDI clock and sound learn; a phone remote from the stage | r/synthesizers, r/modular, r/WeAreTheMusicMakers, Elektronauts, lines (llllllll.co), ModWiggler, synth YouTube |
| Liquid light show fans | Home | The real look: oil, ink, ferrofluid, the lamp through the dye | #liquidlightshow and #oilwheel on Instagram and TikTok, psychedelic and 60s-revival groups |
| Listeners at home | Home | The Mac plays anything and the TV glows to it, no cables (23.8) | short video ("oddly satisfying", ferrofluid), ambient and vinyl groups |
| Graphics and WebGPU people | (word of mouth) | A real fluid solver in the browser, the source public | Hacker News, r/GraphicsProgramming, r/webgpu |

**What not to claim.** Syphon, NDI and Spout (13.2, 13.3), the DAW bridge (13.7), Windows
(13-win) and the iPhone app (§12) are planned, not built: no post says otherwise until
each ships. No clip uses a song we have no licence for (Content ID takes the video down
or its earnings), except the album show's claimed albums under 37x-1's rule; every
track's licence, or its rights holder, is named in the description. The marketing's
numbers (views, sign-ins, sales) are the owner's and stay in the project's files, never in
this public repository.

## Before any link is posted

These come from the launch runway (2026-10-28) and the go-live order: a visitor sent from
a post sees them in the first minute.

- The store live with Buy buttons on the landing page (#526, #560, the live webhook, #561).
- The share card: `og-card.png` is still the old card (34a-5). Every link posted to Reddit,
  HN, iMessage or Slack shows it, so it is replaced first: the hero's frame, the name and the
  headline, 1200 × 630.
- ~~The filmed hero with its music (34a-2)~~: shipped 2026-11-21, a silent full-width loop and a
  clip that plays to Scott Buckley's "Effervescence", both cut from the rescore's films.
- Smooth frames (14aa, #441, #474) and the first load after a deploy (14v): a screen
  recording catches a stutter before anything else.

## Items

- **37a. One name on every channel.** *(S; owner, then Claude.)* The owner holds the
  accounts: YouTube (made), Instagram, TikTok, Threads, Bluesky, Reddit (a person's account, not a brand's;
  Reddit's communities trust people), a Product Hunt maker profile, Hacker News. One handle
  everywhere (`chromaglass`, or `chromaglass.art` where taken), the bio "A liquid light show
  you play to your music. Free in your browser." and a link carrying the channel's tag
  (37l). Claude writes the bios, the YouTube channel's About and banner from a plate frame
  and `brand/`'s logo. The platforms rate-limit or ban new accounts that post by a script
  driving their pages, and the accounts' passwords never leave the owner; what posts on a
  schedule goes through each platform's own API with the owner's one-time sign-in (37r,
  37s). Reddit and the forums are always posted by the owner, by hand.
- **37b. The look videos are the YouTube library.** *(M; Claude on the owner's Mac by
  Remote Control.)* The site's 60-second, music-paired look videos (the "Record music-paired
  look videos for the site" thread) go up as they are: one look, one genre, one licence-free
  track each. Title "ChromaGlass · *Look* · *genre* liquid light show", a description that
  says what the liquid is doing ("the kick lifts the ink, the bass pulls the ferrofluid
  into spikes"), the track, its artist and licence, and the site's link. Three playlists:
  For VJs, For musicians, For listening. Claude writes each title, description, tags and
  thumbnail; the owner uploads, or OKs a batch Claude uploads from the signed-in Mac.
- **37c. Every look video also cut for Shorts, Reels and TikTok.** *(S; Claude.)* A 9:16
  take of the same look, 15 to 30 seconds, filmed in the same Mac sitting as its 60-second
  one: the plate rendered at that aspect (34f's rule), not a crop of the landscape frame.
  The first second already moving, the sound on, a caption line naming the reaction
  (34g's words), no talking needed. Until 34f's one button ships, Claude films these by
  hand; after, any player can, and the free site's corner mark (23.5) rides along.
- **37d. The room shot.** *(S; owner.)* The plate on a real wall in a real room, filmed on
  a phone: a band or a living room, the owner's hands on a MIDI controller or the phone
  remote, the projector's beam in frame. A cloud session cannot make this and nothing
  persuades a VJ more. One a month is enough; each becomes a Short and a pinned post.
- **37e. The maker's face or voice.** *(owner's choice.)* A two-minute "why I built this"
  with the owner on camera or as a voice over the plate. Optional; the repository stays
  nameless either way, and what the channels show of the owner is the owner's call. Claude
  writes a script from the landing page's maker note if wanted.
- **37f. The launch, in order, from the day the store goes live (D0).**
  - *D−7 to D−1*: 37a's accounts made; six look videos and their Shorts uploaded unlisted
    or scheduled; the share card, the hero and the press page (37k) live.
  - *D0*: the store live. The launch video (a 60–90 s cut across four looks, music
    licensed for it) public on YouTube and as a Short, Reel and TikTok; the landing page
    links it.
  - *D+1*: Show HN (37g). *D+2 to D+10*: one community post a day at most, one community
    each (37h), the owner answering every comment that day.
  - *D+14 or later, a Tuesday to Thursday*: Product Hunt (37i), once the first week's bugs
    are fixed and there are first buyers' words to quote.
  - *D+21 on*: the cadence (37j), and 37l's first four-week read.
  - 2026-12-24, #2097: its video was to be cut from the launch show's recording. The owner said on   2026-12-24 that the launch show of 01-19 is in person too, not streamed. Whether it is filmed   for this video still waits on his word.
  - 2026-12-24, #2332: its video was to be cut from the launch show's recording. The owner said on   2026-12-24 that the launch show of 01-19 is in person too, not streamed. Whether it is filmed   for this video still waits on his word.
  - 2026-12-24, #2089: its video was to be cut from the launch show's recording. The owner said on   2026-12-24 that the launch show of 01-19 is in person too, not streamed. Whether it is filmed   for this video still waits on his word.
- **37g. Show HN.** *(S; Claude drafts, owner posts.)* "Show HN: ChromaGlass, a WebGPU
  fluid simulator you play as a liquid light show". The first comment, by the owner, says
  how the plate works (a Hele-Shaw cell, the lamp through the dye, the real ferrofluid
  field: §18, §9), that the source is public, and what is free. Never ask anyone to vote
  (HN penalises it).
- **37h. Communities, one useful post each.** *(S each; Claude drafts, owner posts.)* For
  each community in the table above, Claude first reads its rules on self-promotion (many
  allow it only on set days or from members who take part), then drafts a post that
  stands on its own: a clip with how it was made (r/vjing: a set with the patch shown;
  r/modular: a clock and gates driving the plate, §24; r/GraphicsProgramming: the solver).
  The owner posts from the owner's own account and answers. A community that removes it is not
  posted to again.
- **37i. Product Hunt.** *(S; Claude drafts, owner posts.)* The tagline, the 260-character
  description, a gallery of five frames and the launch video, the maker's first comment
  and the launch offer if there is one (37m). Launched at 12:01 AM Pacific; the owner
  answers comments through the day. No vote-asking here either.
- **37j. The weekly cadence, after launch.** *(Claude makes, owner posts.)* A week is:
  one 60-second look video on YouTube; three 9:16 cuts across Shorts, Reels and TikTok; one
  community or forum post every other week, never the same one twice in a month. Once a
  month, a "New in ChromaGlass" video from the PRs merged that month (the physics items
  in §18, §20, §32 and §36 each make one: a devlog of two or three minutes, written from
  what actually merged, never from what is planned), and the month's room shot (37d).
  Claude keeps the next two weeks drafted in `/mnt/project-files/marketing/` (titles,
  descriptions, clips, captions). Once 37p to 37s run, the owner's part is the Monday
  approval (37q) and answering; once 37x runs, the album is the week's YouTube video and
  its peaks are the week's three cuts.
- **37l. Knowing what worked.** *(S–M; Claude, with the owner's sign-in for the
  dashboards.)* The site has no analytics today (no counter in `src/` or `index.html`,
  checked 2026-10-29), so nothing says which post sent a buyer. The funnel is views →
  visits → sign-ins → app downloads → purchases, and each step has its own counter:
  - *Views*: YouTube Studio, Instagram and TikTok insights (the owner's dashboards).
  - *Visits by channel*: every posted link carries `?utm_source=<channel>`, read by a
    cookieless counter (Cloudflare Web Analytics is free, sets no cookie and fits the
    Workers already in use), which also needs a line in the privacy page and the page's
    content policy. Built as its own small PR, with a check that the beacon loads only on
    the hosted site.
  - *Sign-ins*: Firebase Authentication's user count, week by week.
  - *Downloads*: the Mac release's download count.
  - *Purchases*: Lemon Squeezy's orders, by discount code where 37m gives one per channel.
  Each Monday, Claude writes the week's numbers into a private file in the project's files
  (never this repository). After four weeks, the owner keeps the two channels with the most
  purchases per hour of the owner's time and drops the rest.
  - 2026-12-24, #2097: group B, the sales and marketing pages, out of the set until the shows are   played: 37l, 55-33, 55-34, 34a-7c, 34a-7e, 34a-7h and 34a-7i-2.
  - 2026-12-24, #2332: group B, the sales and marketing pages, out of the set until the shows are   played: 37l, 55-33, 55-34, 34a-7c, 34a-7e, 34a-7h and 34a-7i-2.
  - 2026-12-24, #2089: group B, the sales and marketing pages, out of the set until the shows are   played: 37l, 55-33, 55-34, 34a-7c, 34a-7e, 34a-7h and 34a-7i-2.
- **37m. A launch offer.** *(owner's call.)* Either none (the price is already pay-once,
  and the landing page says free for good, not a trial) or a code for the first two weeks,
  one code per channel so 37l can count it (for example `HN`, `REDDIT`, `PH`). The store
  makes the codes; Claude puts them in the drafts.
- **37n. Players and creators who get it first.** *(S; Claude lists and drafts, owner
  sends.)* About fifteen people whose audience is one of the table's: VJs who post sets,
  synth YouTubers, liquid-light-show artists. Each gets one personal note from the owner
  and a Pro key (a 100% code, or a key minted by the licence Worker), no ask beyond "tell
  me what breaks". What they post is what 37f's community posts quote.
- **37o. A first visit that plays before it asks.** *(owner's call; from the launch
  runway, 2026-10-28.)* Every marketing click lands on the landing page, and the plate is
  behind a sign-in. Letting a first visit pour for a minute before the sign-in (the looks
  saved only after it) would keep the visitors a post sends. A product change, written here
  because it decides how much the marketing returns; if the owner picks it, it moves to §23
  as its own item, with `npm run signin` held to it and its phone version.

### The week that runs itself (added 2026-10-29)

- **37p. The app films itself, once a week.** *(M; Claude, a routine on the owner's Mac.)*
  37b and 37c's videos are made by a weekly routine instead of a sitting by hand: Claude,
  on the owner's Mac by Remote Control, loads a look and a licence-cleared track (37x-1's
  rules), and makes the 60-second landscape film and three 9:16 cuts with Render this song
  (§6: stepped on the show clock, seeded, no dropped frames), not a screen recording. The
  captions, hashtags, description and a thumbnail (a frame from the film's busiest second,
  chosen by `npm run watch`'s motion numbers) are written beside it in
  `/mnt/project-files/marketing/<week>/`. A render is the same film twice from the same
  seed (#153), so a change asked on Monday re-renders exactly what was asked and nothing
  else. *Measure:* the week's folder holds each file the approval page (37q) lists.
- **37q. One approval page each Monday.** *(S; Claude, an Artifact with a shared
  database.)* The week's videos, captions and post times on one private page that works on
  the phone: Approve, or a line of changes per item. Nothing posts before an approval;
  changes come back as a re-render and a second page. This is the owner's only regular job.
- **37r. A scheduler posts the short cuts.** *(S; owner connects once, Claude loads each
  week.)* Instagram, TikTok, YouTube Shorts, Threads and Bluesky connected once to one
  scheduler (Buffer, Later or Metricool: the owner picks, by which of the five each
  supports on its plan that week), which posts through each platform's own API at the
  approved times. Claude loads the approved week into it from the signed-in Mac. Text-first
  posts (Threads, Bluesky, X) can be drafted directly in Typefully, which has a connector
  Claude can use. The scheduler holds the platforms' sign-ins; no password is ever given
  to Claude or written into the project's files.
- **37s. YouTube by its own API.** *(M; Claude, a script on the owner's Mac; the owner
  makes the Google Cloud project and signs in once.)* The owner asked 2026-10-29 whether
  YouTube could be hooked up so all of this runs itself. The YouTube Data API does most of
  it: upload a video (`videos.insert`) private with a `publishAt` time, set its thumbnail,
  title, description and chapters (timestamps in the description), add it to a playlist,
  schedule a live broadcast and bind a stream to it (`liveBroadcasts`, `liveStreams`), and
  read the comments for 37t. What it cannot do, checked against its reference: mark an
  upload as a **Premiere** (that is a choice in YouTube Studio only, so a Premiere is one
  click in Studio, which Claude can make on the signed-in Mac in the browser); and a new
  API project's uploads are **locked private** until YouTube's API audit passes, a form the
  owner files once and which takes days to weeks. Quota: the default 10,000 units a day,
  an upload costing 1,600, is six uploads a day, far above a week's two or three. The
  script and its tests can live in this repository; the OAuth refresh token lives only in
  the Mac's keychain. It uploads everything private days ahead, so Content ID's checks
  (which run on private uploads too) surface any claim before the video is public.
- **37t. Song requests.** *(S; Claude.)* Each week Claude reads the comments (37s) for
  songs and albums people name, keeps those that pass 37x-1's licence rules in the album
  queue (37x-7), and the video made from one credits whoever asked in its description and
  answers their comment (drafted for the owner, or posted by the owner).
- **37u. Made with ChromaGlass.** *(build: 34f.)* The share button that makes a clip with a
  small corner mark is 34f (and the free site's mark, 23.5). It is the marketing's cheapest
  channel: every buyer's post carries the name. Nothing new here beyond building 34f, with
  its phone version.
- **37v. The real liquid beside the simulation.** *(S; the owner films, Claude cuts.)*
  Split-screen clips: a real dish of oil, water and ink on an overhead projector (or
  ferrofluid under a magnet) on one side, the plate doing the same on the other. They are
  honest only if the real side is the owner's own footage or footage whose licence allows
  it, and only for phenomena the solver really models (§18, §9, §32), named in the caption.
  One a month at most; each is a Short and a community post (37h: r/oddlysatisfying,
  r/GraphicsProgramming).
- **37w. What the owner keeps.** *(owner.)* Creating the accounts and connecting them to the
  scheduler and the API (once); the Monday approval (37q); answering comments in their own
  voice if they want (Claude drafts on request); the room shot (37d); a face or voice if
  ever (37e); and the hand-posted Reddit and forum posts.

### The album show: a whole album every week (added 2026-10-29)

The owner, 2026-10-29: "I would like to record an entire album every week that is hosted
on youtube. Each album has a related set of looks that evolve across the album. Each song
gets its own look, but there should be a common thread that weaves through the
performance. We could even show these 'live' on youtube and then make them available to
rewatch." This becomes the channel's centrepiece: one 30-to-60-minute show a week, each
song a chapter, streamed live at a fixed hour from the owner's Mac (the owner's choice,
37x-4) and kept as a video. The build items are 37x-3 and 37x-4, each its own thread; the
rest is routine and the owner's calls.

- **37x-1. Music the show can use.** *(rules; Claude checks each album.)* An album a week,
  whole, on a channel that sells an app, needs a licence that covers syncing the recording
  to video, commercially, on YouTube and the short-video sites. In order of preference:
  - *An artist or label who says yes in writing* (37x-2): the best, since they share it.
  - *Creative Commons* **CC BY** or **CC BY-SA** albums (Free Music Archive, Jamendo's
    free catalogue, netlabels on the Internet Archive, Bandcamp albums marked CC). Not
    **NC** (the channel promotes a paid app, so it is treated as commercial) and not **ND**
    (CC 4.0 counts music synced to moving images as an adaptation). The licence, the
    artist and a link go in the description; the licence page is saved with the week.
  - *A royalty-free library* (Epidemic Sound, Artlist, Musicbed) on a plan that covers a
    business's channel: albums exist there, though they are library albums.
  - *A bought or streamed copy is not a licence.* The owner asked 2026-10-29 whether
    Qobuz or YouTube Music could be the source: a purchase (Qobuz, iTunes, a Bandcamp
    download without CC) is a licence to listen, not to sync or publish, and YouTube
    Music's terms forbid downloading or reusing its tracks. Once an artist has agreed
    (37x-2), a file bought from Qobuz or Bandcamp is the right audio to render from.
  - *Where the audio comes from, technically.* The owner's choice (37x-4): the album plays
    in Qobuz or YouTube Music on the Mac and the app hears it through system audio, live.
    Neither service gives files (no official way to take the audio out, and the tools that
    do break their terms and break often), so nothing is rendered offline from them. Their
    terms license playback for personal listening, so broadcasting it breaks those terms
    too; the likely cost is the streaming account, while Content ID, not the service,
    decides what happens to the video. A Qobuz or Bandcamp purchase downloads as plain
    FLAC, which the offline render (§6) can read when an album needs a file: a Premiere
    (37x-6) or the clips (37x-9).
  - *Popular albums are not viable on this channel.* The owner asked 2026-10-29 whether a
    licensed album could go up anyway, letting the rights holder take YouTube's earnings.
    Content ID often does exactly that (the label "monetizes" the claim and the video stays
    up), but the choice is the rights holder's, per territory, and can change after the
    video has views: many labels block whole-album uploads outright, a live stream is cut
    off when a claim matches, and a manual takedown is a copyright strike; three strikes
    delete the channel and every look video on it. A single famous song in a short clip is
    the same gamble at a smaller scale.
  - *The owner's answer, 2026-10-29:* "I'm ok with it hitting contentID - I want to
    support the artists." So popular albums can be played, with the rights holder taking
    the earnings, under one rule: each album is uploaded private days ahead (37s), and goes
    public only when every claim on it comes back as *monetize*; a block in any territory,
    or a claim that mutes the audio, means the album is skipped and the next one in the
    queue plays. Where they go is the owner's pick, made the same day: on a **second
    channel**, so a later manual takedown can
    strike only that channel, while the main channel keeps cleared music and artist
    collaborations. Live, there is no private upload to check first: Content ID listens
    during the stream and can cut it off partway (37x-6), so a popular album is a gamble
    each week on the second channel, and an album that was cut off is not tried again.
  - Even a CC track can be claimed, when its artist's distributor registers it in Content
    ID; the licence is the dispute, and an artist who agreed (37x-2) can whitelist the
    channel with their distributor before the show.
- **37x-2. Artists who say yes.** *(S; Claude finds and drafts, the owner sends.)* The
  draw for an artist is a free visual album to share: their record, each song with its own
  look, a film they may post anywhere, with credit and links both ways. If they want
  YouTube's earnings, they keep their Content ID claim on our upload (which the owner is
  happy with) as long as they agree in writing not to block it. Claude lists about twenty
  a month (Bandcamp artists with CC albums, small labels and netlabels in ambient,
  psychedelic, krautrock, jazz and electronic, the genres §10's filmed shows played to),
  drafts each note and a one-page permission (non-exclusive, worldwide, the film and its
  clips on YouTube and the short-video sites, the channel promotional), and the owner sends
  from support@. A yes goes into the queue (37x-7).
- **37x-3. The album's family of looks.** *(build, M–L; its own thread.)* An **album
  sheet** (`*.chromaglass-album.json`, a set list (`setList.ts`) whose items are song shows
  (`songShows.ts`)) holds the tracks in order, each track's licence, and a **thread**: what
  stays and what grows across the album. Each song still gets its own look, applied whole
  (looks never inherit, `lookFade.ts`), but the sheet derives them from one place:
  - *One palette lineage.* An album palette of four or five dyes (five is the plate's most,
    25h); each song swaps a dye or two, never all five, so track 7 is recognisably the
    same record as track 1. (It said "a step around the wheel or" too: on the 24-colour
    palette every dye moved one hue along reads 0.125 to 0.207 in OKLab, more than half
    as far as two different shipped looks, so the check's bar holds a song to a swap's
    scale; 2026-11-08.) The changes land on song
    boundaries, faded, as Evolve already does at a section (`slowEvolve.ts`).
  - *One liquid, one motif.* The album picks its liquid (oil over ink, ferrofluid, soap
    film) and a motif that returns (the title poured at each song's start, a ferrofluid
    pool under the magnet, a ring of lace): one **action set** (`songShows.ts`) laid on
    every song, so the motif comes back on each song's first note.
  - *Something that builds.* One quantity rises over the whole album and peaks near its
    end: a dye absent at track 1 and dominant by the last, the lamp warming, the
    ferrofluid's pool growing a little each song. It is set on the album's clock, not the
    song's, and moves at Evolve's pace (30–90 s glides), never as whole-frame motion.
  - *The plate is not cleared between songs.* The real thread is the liquid itself: what
    song 3 leaves on the glass is where song 4 starts, as an operator's plate would carry
    from one number to the next. A song's look arrives by fading its settings and laying
    new dye over the old (`lookFade.ts`), not by a drain, except where the sheet says a
    track opens on black.
  - *One seed lineage.* The album has a seed and each track's seed is drawn from it and the
    track number (`rng.ts`), so each song starts from the same laid pattern in the
    rehearsal and on the night, and a clip replayed later (37x-9) starts where the show's
    song did. A live show is the same decisions, not the same pixels.
  - The sheet starts from a draft Claude writes from the track list, the songs' lengths
    and a listen to the album (the Mac app's sound readings over each track, saved from the
    rehearsal, 37x-5), and the Design desk opens it for editing. Phone version: the phone's
    Play screen shows the album's tracks as its set list and plays it on the laptop's plate
    (the remote), since a phone does not render.
  *Measure:* a lab check on a three-track sheet that the palette's distance between
  neighbouring songs stays under a bar while track 1 and track 3 differ, that the building
  quantity rises monotonically across the album, and that the plate's dye at a song's
  first frame is the previous song's last.
  *Check written first (2026-11-08), red on main:* `npm run album` (`scripts/album.mjs`,
  node, the Measure lane's logic part, `--owed=sheet,lineage,builds,seeds`) holds the
  contract, `src/lib/albumSheet.ts` (`readAlbumFile`, `trackPalette`, `trackStart`,
  `buildAt`, `trackSeed`, `albumSetList`); its palette bars are read from the shipped
  looks' palettes (neighbours within half their median OKLab distance, 0.079 today; track
  1 and 3 at least 0.03 apart; track 7 nearer track 1 than the median). `npm run
  albumplate -- --owed=carry` (the fifth Mac shard) is the plate's line through a new
  `window.chromaglassAlbum` hook, with two controls that hold on main (Go keeps the plate,
  Clear does not); it reads the picture's pattern and the settings, the mean dye only printed. A node line rather than the lab for all but `carry`, since the sheet is
  data; `carry` is the app's, since only the app's song change can clear the plate.
  Not measured: the motif, the Design desk's editor, and whether the plate draws the
  track's palette (the owner judges the record).
- **37x-4. Go live to YouTube from the Mac app.** *(build, M; its own thread.)* The owner
  chose 2026-10-29 to play the album from a streaming app and capture it live: "I would
  rather play off of youtube music/qobuz and capture the audio live as the video plays in
  real time. then chromaglass can just record/send to youtube live video&audio together."
  The album plays in Qobuz or YouTube Music; the Mac app hears it through its system-audio
  input (the one-context capture, #550); the album sheet's set list brings each song's look
  up as the song is identified (`setList.ts`'s "which song brings it up"), with the track
  order and lengths as the fallback when identification misses; and the app sends the
  plate's frames and the same audio to YouTube Live itself. A browser page cannot speak
  RTMP, so this is the Mac app's: the canvas and the audio encoded as for Record (WebCodecs,
  `render.ts`'s encoders), and the Mac app's main process speaking RTMPS itself to the
  broadcast's stream key, which 37s creates and binds through the API. (Researched
  2026-10-29, `docs/live-show.md`: a bundled `ffmpeg` was weighed and set aside, 80 MB and
  a pipe of raw frames for what is four hundred lines of FLV and RTMP; a relay such as
  Restream is one more destination, not the design.) Alongside the stream, Record keeps a
  full-quality Plate video of the same show on disk, for the clips (37x-9). Until it is
  built, OBS does the same job: the Wall output (§31) captured as a window, the system
  audio as its input. Phone version: the phone's Play screen shows the album's set list,
  which song is up and whether the stream is live, and can stop it.
  *Measure:* a lab check that a 60-second stream to a local RTMP server arrives with every
  second of audio, frames at the stream's rate within a bound, and audio and plate in sync
  to a frame; on the Mac, `stutter`'s two-step frames while streaming against the same
  look not streaming.
  The owner widened it the same day: every popular platform, several at once, from a Live
  Show panel in the Mac app, Pro only. Built in parts, each its own PR:
  - **37x-4c. Several destinations, and a vertical one.** *(shipped 2026-10-30.)*
    `desktop/liveSession.js` (one encode written to N sockets, each dropping and
    reconnecting on its own), a portrait encode of the plate's middle, the health readout,
    `npm run livedrop` against a throttled listener; story in `docs/plan-shipped.md`
    §37x-4c. Found building it, for the parts after:
    - *A slow upload stalls the stream before it drops.* The bound is two seconds of
      stream not yet at the server; past it video is dropped until it is back under one.
      With a link at a quarter of the bitrate (`livedrop`'s throttle) the backlog already
      written takes nine seconds to drain, so the server's copy runs up to 7.5 s behind
      before it recovers: what OBS does too, and a viewer sees a stall. What OBS adds,
      and this should: lower the encode's bitrate when a destination stays behind (its
      "dynamic bitrate"), per output, since every destination on an output shares its
      encode (the slow one's bitrate for all of them, or a third encode for it).
    - *The portrait encode is a crop, upscaled.* 720x1280 from a 1920x1080 plate is a 607
      by 1080 slice scaled by 1.19; at 1080x1920 it would be 1.78 and soft. A plate drawn
      for the portrait frame (the plate's own render at 9:16, a second view of the same
      dish) would be sharp; weigh it when 37x-4d's panel offers 1080x1920.
    - *Whether the platforms acknowledge.* The seconds-behind readout is exact when the
      server sends RTMP Acknowledgements (the client asks every 256 KB, not OBS's 2.5 MB);
      on one that does not it sees only the Mac's own buffer, and the kernel's (4.7 MB on
      loopback, measured) hides a slow link for seconds: the review throttled `livedrop`'s
      non-acknowledging listener like the slow one, and the readout peaked at 1.29 s while
      about 7 s of stream were queued, never dropping. `measuredAt` in the readout says
      which; judging §92 step 6 reads it on YouTube. If a platform does not acknowledge,
      the fix is a second measure for it: the socket's bytes not yet sent against the
      upload rate the client has seen, or the kernel's own queue (`TCP_NOTSENT_LOWAT` on
      macOS, which node does not expose; a small native module would).
    - **37x-4c-3. The client gives up its own 256 KB window.** *(open, S.)* On Set Peer
      Bandwidth the client echoes the server's figure as the window it asks
      acknowledgements on (`desktop/live.js`, as the RTMP spec has it), which undoes
      `WINDOW_ACK`'s 256 KB against any real server (YouTube's is 59,768,832). Answering
      with 256 KB instead was tried on 2026-11-08: `livedrop`'s throttled listener then
      never recovered (dropping to the end, 0 of the last 90 frames). The existing lines
      had only ever met 256-byte acknowledgements (the listener's own window echoed back).
      Find why the drop never ends at a 256 KB window before asking for one, and add a
      line that runs the slow case at it.
  - ~~**37x-4f**~~ **Shipped (#774).** Open: 37x-4f-1 and 37x-4f-3 below. **The stream always carries an audio track.** *(built 2026-11-09; landing on
    YouTube to be seen in the rehearsal.)* The Mac app 1.3.1250 streamed to YouTube for
    minutes at 10 to 11 Mbps with no error and Studio showed "No data", while ffmpeg's test
    pattern with a tone showed at once on the same key. With the sound source at None the
    encoder had no track and sent video alone; our listener and ffmpeg's both take that,
    YouTube's ingest does not start a broadcast from it. Now a stream with no source
    carries AAC silence on the stream's clock (`src/lib/liveSilence.ts`), and a source
    switched off on air hands over to silence from its last sample. `npm run live`'s four
    new lines: both cases carry a track from first frame to last with no hole, and it
    decodes (silence; the tone, then silence). Wire and media otherwise compared with
    ffmpeg's on a local server, message by message: the same but for transaction ids,
    chunk streams and ffmpeg's `_checkbw`.
    - *37x-4f-1. Seen on YouTube.* The cloud cannot reach YouTube's ingest (its proxy drops
      RTMPS), and the Mac's guard would not let a session read the key, so the proof is
      the private rehearsal on the next Mac build: Studio shows the picture.
    - *37x-4f-2. A source opened on air is heard at once.* *(built 2026-11-09.)* The
      encoder took its track at Go, so a song started after Go streamed as silence until
      the next start. Now useAudioAnalyzer hands every change of source to the stream on
      air (`setLiveAudio` → `LiveEncoder.setAudio`): the old track's reader is let go,
      silence carries the track until the new source's first chunk, which is placed where
      it was made on the stream's clock; the source is fitted to the encoder's rate and
      channels (a 44.1 kHz source into the 48 kHz silent track is resampled, or it plays
      a semitone and a half sharp), and silence stays under it as a floor 150 ms behind
      now if it stalls (`src/lib/liveAudioSwitch.ts`). Not an AudioContext bus, as first
      planned: a context the stream makes can start suspended and make no samples, the
      hole 37x-4f closed. `npm run live`'s four new lines: silence then the tone at
      220.0 Hz; a step in the tone lands where the page made it within 30 ms (measured
      +2 ms); the track runs to the last frame; one switch, resampled. Red without the
      fix (0/641 loud), without the resampling (239.5 Hz), and with a 100 ms hole at the
      switch (the step 93 ms early: the encoder stamps by sample count, so a hole is the
      rest of the sound arriving early, not a gap).
      - *37x-4f-3. A cubic, not a polyphase filter.* The resampler is Catmull-Rom: fine
        for a 160 kbit stream, but a proper band-limited resampler (or one shared with
        Record's) would keep the top octave whole. Only met when the source's rate is not
        the encoder's (most Macs run 48 kHz throughout).
  - **37x-4e. YouTube through the API.** *(build, S; with 37s.)* The broadcast made,
    bound and transitioned from the panel with 37s's token, so the owner never pastes a
    YouTube key; Content ID's cut reported in the health readout.
- **37x-5. A rehearsal for Monday.** *(S; Claude, with 37x-4.)* There are no files to
  render a preview from, so the Monday page (37q) shows the album sheet in a sentence, the
  palette's walk across the tracks as a strip, and a two-to-four-minute rehearsal: the
  first thirty seconds of a few songs played through the same path, recorded as Plate
  video, not streamed. A change asked for one song is re-rehearsed for that song only.
- **37x-6. Showing it live.** *(the owner's choice, made 2026-10-29: live, from the app.)*
  The weekly show is a scheduled YouTube live stream at a fixed evening hour (Pacific
  time), with chat, kept by YouTube as a video to rewatch. What it costs, said when it was
  chosen: the Mac is tied up for the album's length; a stutter or a dropped frame goes out
  as it happened (14aa's smooth frames matter here more than anywhere); the archive is the
  stream's recording at live bitrate, softer than an upload; and Content ID listens during
  the stream, so a matched popular album can be cut off partway. The alternatives stay
  written down for when they fit: a **Premiere** (a finished film uploaded ahead and played
  at a set hour; it needs a file, so it suits the albums bought as FLAC and the artists'
  own), and a **true live set** the owner plays by hand on the desk or the phone (an
  artist's release night, 37x-2).
- **37x-7. The weekly routine.** *(Claude, on the owner's Mac; set up once as a weekly
  routine.)* A queue in `/mnt/project-files/album-show/queue/` holds at least three albums
  ahead, each a folder with the track list, where it streams from, its licence or rights
  holder, and the artist's permission if any. Each week:
  - *Thursday*: Claude takes the next album, writes its album sheet (37x-3) and records the
    rehearsal (37x-5).
  - *Monday*: the approval page (37q): the sheet, the rehearsal, the title, description
    and thumbnail, and last week's three cuts.
  - *Tuesday*: the broadcast scheduled through the API (37s) on the right channel (37x-1),
    its stream key bound, the title, description and a pinned comment with the track list
    and credits ready.
  - *Show night*: Claude, on the Mac by Remote Control, pauses the deploy runner (19ah),
    opens the album in the streaming app, starts the stream from the app (37x-4), starts
    playback, and watches the stream's health until the last track; the owner can be in
    the chat or not. After it ends, chapters are added to the archive's description from
    the times each song came up, and the artist is sent the link.
  - *Sunday*: the three cuts made from the night's Plate video (37x-9) and loaded into the
    scheduler (37r); the comments read for requests (37t); the week's numbers (37l).
- **37x-8. What the owner's week costs.** *(estimate.)* Once: the Google Cloud project
  and its sign-in, the API audit form, the scheduler's connections, the stream permission
  on both channels (YouTube asks a new channel to wait 24 hours before its first live
  stream), and the routine approved. Weekly: the Monday page (10–20 minutes), the artist
  notes to send (a few minutes), and leaving the Mac awake and free on show night. Optional:
  the chat during the show, replies, and playing a set live by hand now and then.
- **37x-9. The album feeds the rest.** *(Claude.)* The night's Plate video (37x-4) shows
  where the album's three biggest moments were; each is played again tall (9:16, 34f's
  rule, not a crop) from its song's look and seed for 15 to 30 seconds, recorded, and
  becomes one of the week's cuts (37c); each
  song's chapter is a link in the cuts' captions; the albums are one playlist ("Albums")
  beside 37b's three. The 60-second look videos (37b) continue less often, as the site's
  library.
- **37x-10. The song's title painted as ink, then swept away.** *(shipped 2026-11-08;
  shelved 2026-11-12 by 37x-10m.)*
  The identified song's title and artist poured into the dye as ink at the solver's own
  grid (`pourInk`), then a wash (a drift and eddies added to the step's velocity) breaks
  the letters up; Settings → Logo & Titles and the phone's Title switch; every title pour
  (song-show title cards, 37x-10c's `pour-text` words) goes through it, which was
  37x-10d. `npm run inktitle`; story in `docs/plan-shipped.md` §37x-10. Found building it:
  - **37x-10g. Titles readable on a busy look: thick ink on a clear pad, washed off by a
    rinse.** *(shipped 2026-11-09; superseded 2026-11-10 by 37x-10j; shelved 2026-11-12
    by 37x-10m.)* The owner judged
    the thick-ink titles still not readable enough and asked for a corner caption instead.
    The pad and rinse stay for the logo melt (37x-11, `npm run inktitle -- --thin`); story in
    `docs/plan-shipped.md` §37x-10g. Its follow-ups 37x-10h (a shear-thinning gum) and
    37x-10i (one pour call for the rinse) are dropped with it.
  - **37x-10j. Song titles as a corner caption, like a 1980s music channel.** *(shipped
    2026-11-10.)* The default for song titles: artist, the song in quotes, album and label,
    white in the bottom-left corner for seven seconds, on the screen and burned into the
    live stream; since 37x-10m the only kind of title. `npm run caption`; story in
    `docs/plan-shipped.md` §37x-10j. Found building it:
    - **37x-10k. The caption on the projector, the cast and recordings.** *(S.)* The card
      is drawn on the window's own layer and on the stream's encode; the projector window
      (CastDisplay's mirror), a cast, Syphon and the Record button take the plate's canvas
      and do not carry it. Draw it where those copy the frame (`lib/frameTaps.ts`).
    - **37x-10l. The conductor sends `song_title`.** *(S.)* The rehearsal's conductor
      script poured `pour_text` at 4 s into each track; it should call `song_title` with the
      album sheet's artist, title, album and label, and 37x-10b's cue from the album queue
      should do the same in the app.
  - **37x-10f. The dead GPU picture pour.** *(S.)* `WebGPUFluid.pourImage` (gpu/fluid/
    inputs.ts) has no caller (the app's `injectImage` lays a picture through the CPU's
    arrays), and its fold binds three textures to `deltaDye`, which reads four since
    the soap's breakdown: it would fail validation if called. Fold it through
    `foldDye` and pour pictures at the solver's grid, or delete it.
  - **37x-10m. The poured-ink titles shelved.** *(shipped 2026-11-12.)* The owner: "this
    poured option never really worked. We should shelve this". Every title is the corner
    caption; the ink's controls are off the desk, the phone and MIDI, and `titleCaption` is gone; the phone's box,
    `pour_text` and a song show's sign-off go up as the caption. The ink stays, dormant,
    for the logo melt. `npm run caption`, `remotemix`, `assistant`; story in
    `docs/plan-shipped.md` §37x-10m. Found doing it:
    - **37x-10n. Take the dormant ink settings out.** *(S.)* `inkTitleColor`,
      `inkTitleSize`, `inkTitleY` and `inkTitleSweep` are still in `VisualizerSettings`,
      the look fade's rig keys, drift and the desk pins, and listed in `npm run panel`'s
      deliberately-without-a-control set; only the ink's run reads them, for a title
      nothing sends (`titleCaption` itself went with 37x-10m). Remove them (with
      `npm run inktitle`'s setting line) once the owner is sure the ink is not coming
      back, or bring the ink back through `app/songTitle.ts`'s sink with its controls.
  - *Owed:* nothing: the Mac film of the ink (judging §114, §117) was cancelled with
    37x-10m.
      - 2026-12-22, #1937: Checked against `origin/main` (`ef82e313d`) and PR #827 (`37x-10m`, which left `37x-10n` open "when the owner is sure the ink is not coming back"); no open PR touches it.   - `inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` remain in `src/types.ts`, `src/lib/lookFade.ts`, `src/lib/drift.ts`, `src/lib/deskPins.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/inkTitleRun.ts`, `server/assistant-room-keys.json`, `scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`) and `scripts/inktitle.mjs` (`KEYS` / `setting`). `inkTitle` itself remains the Song titles toggle (`src/components/phone/PhoneInkTitle.tsx`, `src/components/settings/StageSections.tsx`).   - Tracked in `docs/plan/needs/37x-10n-dormant-ink-settings.md`.
      - 2026-12-22, #2006: Checked against `origin/main` (`ef82e313d`) and PR #827 (`37x-10m`, which left `37x-10n` open "when the owner is sure the ink is not coming back"); no open PR touches it.   - `inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` remain in `src/types.ts`, `src/lib/lookFade.ts`, `src/lib/drift.ts`, `src/lib/deskPins.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/inkTitleRun.ts`, `server/assistant-room-keys.json`, `scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`) and `scripts/inktitle.mjs` (`KEYS` / `setting`). `inkTitle` itself remains the Song titles toggle (`src/components/phone/PhoneInkTitle.tsx`, `src/components/settings/StageSections.tsx`).   - Tracked in `docs/plan/needs/37x-10n-dormant-ink-settings.md`.
      - 2026-12-22, #2097: Checked against `origin/main` (`ef82e313d`) and PR #827 (`37x-10m`, which left `37x-10n` open "when the owner is sure the ink is not coming back"); no open PR touches it.   - `inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` remain in `src/types.ts`, `src/lib/lookFade.ts`, `src/lib/drift.ts`, `src/lib/deskPins.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/inkTitleRun.ts`, `server/assistant-room-keys.json`, `scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`) and `scripts/inktitle.mjs` (`KEYS` / `setting`). `inkTitle` itself remains the Song titles toggle (`src/components/phone/PhoneInkTitle.tsx`, `src/components/settings/StageSections.tsx`).   - Tracked in `docs/plan/needs/37x-10n-dormant-ink-settings.md`.
      - 2026-12-22, #2332: Checked against `origin/main` (`ef82e313d`) and PR #827 (`37x-10m`, which left `37x-10n` open "when the owner is sure the ink is not coming back"); no open PR touches it.   - `inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` remain in `src/types.ts`, `src/lib/lookFade.ts`, `src/lib/drift.ts`, `src/lib/deskPins.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/inkTitleRun.ts`, `server/assistant-room-keys.json`, `scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`) and `scripts/inktitle.mjs` (`KEYS` / `setting`). `inkTitle` itself remains the Song titles toggle (`src/components/phone/PhoneInkTitle.tsx`, `src/components/settings/StageSections.tsx`).   - Tracked in `docs/plan/needs/37x-10n-dormant-ink-settings.md`.
      - 2026-12-22, #2035: Checked against `origin/main` (`ef82e313d`) and PR #827 (`37x-10m`, which left `37x-10n` open "when the owner is sure the ink is not coming back"); no open PR touches it.   - `inkTitleColor`, `inkTitleSize`, `inkTitleY` and `inkTitleSweep` remain in `src/types.ts`, `src/lib/lookFade.ts`, `src/lib/drift.ts`, `src/lib/deskPins.ts`, `src/lib/sanitizeSettings.ts`, `src/lib/inkTitleRun.ts`, `server/assistant-room-keys.json`, `scripts/panel.mjs` (`KNOWN`), `scripts/sanitize.mjs` (`FREE_FORM`) and `scripts/inktitle.mjs` (`KEYS` / `setting`). `inkTitle` itself remains the Song titles toggle (`src/components/phone/PhoneInkTitle.tsx`, `src/components/settings/StageSections.tsx`).   - Tracked in `docs/plan/needs/37x-10n-dormant-ink-settings.md`.
  - **37x-10b. The title from the album's queue.** *(S, after 37x-10.)* As above: the
    show's own track list and its clock, so the caption goes up on the song's first beat.
  - **37x-10c. Words poured from the phone, the show server and the assistant.**
    *(shipped 2026-11-08; shown as the corner caption since 37x-10m.)* A `pour-text` message (`src/lib/pourText.ts`) that pours any
    words onto the plate through today's title pour, from the phone remote's "Pour words"
    box, the relay, and the owner's assistant (`pour_text`), so a set played from files,
    which the ear names nothing in, still gets its titles; `npm run assistant` and
    `npm run remotemix`; story in `docs/plan-shipped.md` §37x-10c. Found building it:
- **37x-11. The logo melts at the start of a film or a stream.** *(shipped 2026-11-10.)*
  With Logo & Titles → *Melt the logo at the start* (or the phone's Logo melt) on, the Live
  Show going live or a Record take starting pours the intro's ChromaGlass wordmark across
  three fifths of the plate as the title's thick ink (37x-10g), and the rinse and wash melt
  it into the show's first colour. `npm run logomelt`; story in `docs/plan-shipped.md`
  §37x-11. Found building it:
  - **37x-11b. A band's own mark melts instead.** *(S.)* Home and Pro can load their own
    logo (`loadMark`); the melt pours the ChromaGlass wordmark whatever is loaded. Pour the
    loaded mark when there is one, from its alpha, as `logoMeltMask` already takes any
    picture.
  - **37x-11c. The first song waits for the melt.** *(S.)* The logo is melted by about
    4.5 s on a lively look; a live album set that starts its first track at Go plays over
    it. The album conductor (37x-3) could start the first track when the logo has gone.
  - **37x-11d. Two inks for the two words.** *(S.)* The wordmark is "Chroma" in teal and
    "Glass" in white; a dye is an absorbance, so white is no dye, and the logo pours in
    one teal. "Glass" could pour as a pale tint of the look's own dye beside it.
  - *Owed:* nothing. The owner's look at the Mac's film (docs/judging.md §119): not judged, taken as shipped 2026-11-29 (54h-2).
- **37x-12. The Logo Reveal: a client's logo poured into the liquid, held, then carried off on
  the beat.** *(shipped by this PR; asked 2026-12-08 for the owner's live performance about
  2027-01-19, whose client asked for their logo in the show.)* Settings → Stage → Logo &
  Titles → **Reveal logo** and **Logo hold** (1 to 32 beats, 8 by default), the phone's
  Title card, a MIDI pad (*Reveal Logo*, and a fader on Logo Hold) and a song show's
  *Reveal the logo* step. The loaded logo (the Mixer's mark) is split into a pale ink for
  its neutrals (a black letter is an absorbance that vanishes on dark glass) and an ink
  for each hue, poured at the solver's grid on the title's thick pad (37x-10g), held the
  beats on the beat clock, and let go on the next kick by three rods drawn through it in
  loops (the Finger's Brinkman solid, lib/handSolid.ts): a push of any strength moved the
  pad at its share of what it moves water (Hele-Shaw), so eddies pushed into the liquid,
  the concept film's way, left it reading 0.85 to 0.93; the rods leave 0.40 three seconds
  after the kick, the control held on 0.93, and keep 99% of the dye. `npm run logoreveal`
  (lab6). The client's art never enters the repository. Found building it:
  - **37x-12a. The pad as the shear-thinning gum it stands for.** *(M.)* A gum-thickened
    ink (xanthan, guar) is thick at rest and thins where it is sheared (a power law,
    n about 0.3): the pad is a Newtonian liquid twenty times the plate's. Made shear-thinning
    in hsPrep (the species field's spare channel as the power), the look's flow would
    still go round a logo at rest and the rods' shear would thin it where they pass. Needs
    a solver change and the Mac's checks.
  - **37x-12b. The rods' reach on a wide logo.** *(S.)* The loops reach 1.3 of the logo's
    height above and below its middle; a logo much taller than 2:1 wide is laid at the
    same width and its loops reach further. Hold the loops inside the wall's view
    (about 0.15 to 0.85 of the plate) and measure the read for a square logo.
  - **37x-12c. The Mac's film of the reveal with the client's logo, for the owner.** *(S.)*
    On the show Mac, with the logo loaded from the project's own files (never committed),
    a Record take of Reveal logo on two looks, for the owner's judgment on a phone page.
    - 2026-12-24, #2332: (the Mac's film of the reveal with the [client's] logo) can now be taken in the native   app once the reading above is in.
    - 2026-12-24, #2114: (the Mac's film of the reveal with the [client's] logo) can now be taken in the native   app once the reading above is in.

- **37x-12e-b** (S, bug): Fire Rings' press has the same gap as Reveal logo had: `askRingsFire`
  is page module state taken in `src/engine/frame/stepRings.ts`, so it never reaches a worker or
  the Mac's helper. The carrier in `lib/logoReveal.ts` is the pattern.

- **37x-12e-c** (S, gap): the logo as a watermark, a poured still and the poured words' logo
  still do not reach the helper: a mark held as pixels has nothing to draw. The watermark could
  be uploaded from the same pixels with `writeTexture`. Poured words probably cannot be drawn
  there at all (no canvas for the type); not read.

- **37x-12e-d** (S, gap): the app's own set list export writes no `show` block, so a file that
  came in with Logo keep on goes out without it. Either the export writes what the room has, or
  the guide's note stands.

- **37x-12e-e** (S, gap): the assistant's Undo of an imported set list puts the set back and
  leaves the room's Logo keep where the import set it.

- **37x-12e-f** (S, check): the Set panel's hand-over of the show block to the room is proven by
  a source-text line in `scripts/setlist.mjs`, not by a press in a browser.

- **37x-12e-g** (S, check): a cloud session that starts fresh has no Vulkan driver, and the helper sessions fail with
  "no-adapter" until `apt-get update && apt-get install mesa-vulkan-drivers` is run. The
  session-start hook could do it, or the check could say so in one line instead of six NaN lines.

- **37x-12e-h** (S, gap): the **Fluid physics.** and **Show.** paragraphs of `src/lib/README.md`
  are single lines many KB long, and five merges to main conflicted with them in one night (this PR
  brought main in five times for it). The file came close to the 102,400 limit on the way; main has
  since cut it to about 86 KB, so room is not urgent. Break the long paragraphs into one line per
  module, so two PRs can add to them without a conflict.
`npm run assistant` is red on main before this change: "the relay's room keys are the page's
RIG_KEYS and SETUP_KEYS (91 against 92)". Not this PR's; the main reds lane has it.

- **37x-12f** (S, idea): the dropped first ask, the logo left to drift apart very slowly on its
  own (no rods), for a closing image; the owner chose the keep instead for the show.

## Who does what

| Claude makes | The owner does |
|---|---|
| Look videos and 9:16 cuts on the Mac, by Remote Control | Owns every account and its password |
| The weekly album: its sheet, rehearsal, broadcast and the show on the night (37x) | Approves the week on Monday's page (37q) |
| Titles, descriptions, tags, thumbnails, captions, music credits | Connects the scheduler and the YouTube API once (37r, 37s) |
| Finds cleared albums and drafts the artists' notes (37x-1, 37x-2) | Sends the artists' notes; leaves the Mac free on show night (37x-8) |
| Show HN, Product Hunt, community and creator drafts, each to the place's rules | Answers comments and messages, the same day in launch week |
| The share card, the press page, the launch video's cut | The room shot (37d); a face or voice if wanted (37e) |
| The UTM links, the counter's PR, the Monday numbers file | Picks the launch offer (37m) and 37o; signs in to the dashboards |
