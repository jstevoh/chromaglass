# 61a-9: fresh AIs built both gadgets from the paste page alone

Ships: 61a-9

The cold build that 61a-9 owed. Four fresh assistants were each given `kit/paste.md` and told to read nothing else and run nothing: a light strip and a box of knobs, once for an ESP32 and once as a Node program. What they wrote was then run here, unchanged but for the laptop's address. The board sketches were compiled for this machine with the real Arduino WebSocket library (2.7.3) and small stand-ins for the board's own parts, so this is not a compile for a real ESP32 (61a-8) and no board was used. That the assistants kept to the page is what they were told and what their few tool calls fit; no transcript was there to prove it.

**What worked, first try.** All four paired, kept their key and joined with it on the next start. The strips drew 226 and 591 pictures in 215 and 168 colours. Each box of knobs sent 23 changes with none refused and reached the ends of its dials. A box let in only to listen sent nothing. Against a scripted show, all four did as the page's table says for `refused`, `licence`, `full`, `locked`, `busy`, `off`, `key`, `expired`, for a dropped link, for `hand` and for a change of `mode`.

**What did not, and what the page left them to guess.**

- **A board that never joins.** The most used Arduino WebSocket library sends `Origin: file://` by itself. The show and the stand-in both answer `403` before any message, so a board sees only a link that will not open. The page said nothing. Both assistants knew it from elsewhere; the same sketch without that one line never got in. The page now says so and gives the line, and the stand-in prints why it turned the board away. (61a-8's review met the same trap on its own, and a second: that library waits out its reconnect interval before the first try too. Both are on the page.)
- **A light that left and came back every 15 seconds.** When ChromaGlass's page is closed the link stays open and says nothing. The stand-in is never quiet and the page did not say the show can be, so one strip took quiet for a dead link: asked at 0, 15, 30 and 45 s, for as long as it ran. The page now says that quiet is not gone, and how to tell a dead link.
- **Knobs four times slower than allowed.** The pace is four messages a second and one may name 32 dials. The page said "setting changes", so all four assistants sent a message for each dial.
- **Refusals with nothing to do.** The table of refused messages named seventeen and an action for none, and `off` was given two different waits.
- **Smaller:** what the four digits are for, a hello with a key, whether `master` is already in `colour`, the 2.2 an LED needs, how long a report can be, that a flash must stay under three a second, beats in a blackout, where a knob stands when it joins, and a sentence that read "where it where it is".

**Again, with the page as it is now.** Two more fresh assistants. The strip stayed joined through the quiet show (asked once in 50 s, and drew 227 pictures). The knobs put all four dials in one message: 20 messages carried up to 80 dial moves where 23 carried 23, none refused. Every refusal was handled as the table says. What they still noted is small, and what could be answered in a line was.

**Checks.** `npm run kit -- --only=page` 8 lines before, 11 now: every refusal says what to do (10 of 27 before, 27 of 27), every example is JSON (14 of 14), and the answer shown to a `dial` carries its dials (0 of 1 before). `Origin: file://` is refused by the show and by the stand-in, which says why; five messages of two dials each are four taken and one refused on both; the longest report is about 1,040 letters where the page says under 2,000. A copy of the show that lets `file://` in, and one that counts dials and not messages, are each caught by their own line.

`kit/pretend.mjs` gains one option, `say`, called with the words when a link is turned away for its `Origin`; it does nothing unless given, and the command prints them. No control or screen changed, so there is no phone work.

## Notes
- **61a-8** Neither ESP32 sketch in its pull request calls `setExtraHeaders`, so neither would have joined from a real board. Its own thread has fixed both.
- **61d-1** The stand-in printing its reason is new behaviour of `kit/pretend.mjs`; nothing it packs has moved.
