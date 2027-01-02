# 63-rev-oscdoor: the OSC addresses are described only where the OSC door listens, and the TV page hears only its own show

Ships: 63-rev-oscdoor, 63-rev-tvmsg

The last two safety items from the review of the week of 2026-12-27. Both were confirmed on
main before anything was changed, and both are in one pull request because they are the same
kind of fault: something the show answers or obeys without asking who is there.

**OSC query.** `server/remote-server.js` gave the description of the OSC addresses (OSCQuery,
PLAN 54x-5) to every caller, with a header that lets any web page read the answer. Run on main:
a bare `GET /?HOST_INFO` came back 200 with that header, the machine's name and its address on
the network; the same request as the tunnel forwards it, with another site's `Host` and
`Origin`, came back the same, while `/remote-info.json` beside it withholds that name from the
same caller; and it answered with OSC In off and on a free copy, where the OSC socket hears
nobody. The programs the description is for (VDMX, vvvv, TouchDesigner, Chataigne, a desk's
own software) are not web pages: they ask from the show's machine or its network and need no
such header. So the answer now follows the OSC door itself (`oscQueryAnswers` in
`server/oscquery.js`): a Pro show with OSC In on; a caller on this machine, or at a private
address when the door is open to the network; never what the tunnel or a proxy carried in, a
request addressed to a name that is not this machine's own, or a web page at another origin.
Everyone else gets a 403 that names nothing, and no answer carries the cross-origin header.
`npm run oscdoor` (new, logic shard, four real servers, about three seconds): 5 of 15 lines
pass on main, 15 of 15 now. Its last line sends a real OSC message to each of the four servers
and holds that the description was answered exactly where the message was heard.

**The TV page.** `/tv` takes its placard and its night level from `postMessage`
(`src/components/TvDisplay.tsx`), from any window at all. No sender of either message exists
in this repository or the TV app's, so nothing of ours relied on that. The page now acts on a
message only from its own origin (`tvMessageIsOurs` in `src/lib/tvNowPlaying.ts`), which is how
the app, the page itself and a TV shell's line of script all arrive. `npm run tv`, new
"messages" lines against the built page: a page at another origin holding the TV set the night
level to 1.5 (kept in storage) and put its own words on the placard on main, 39 of 41; now
neither moves while both messages are shown to arrive, the same page's own message then lands,
and the show's own window still sets both, 41 of 41.

What still works, as measured: a desk on this machine or the network finds the show by
`localhost`, the Bonjour name or the machine's own name (`oscdoor`, 200 each); the description
itself is unchanged (`npm run lights`, `npm run reviewfaults`); casting, three TVs, the phone
and the remote (`npm run tv`, its other 34 lines).

One skeptic pass read both checks and ran eleven wrong fixes against them. Each turned a line
red, and it found seven holes that are closed here: the TV lines posted after a fixed wait and
could pass before the page was up (the page is now waited for, and a counter in the frame
shows both messages arrived and from where); a machine named like a word in the refusal read
as named by it; the network lines compared the answer with a list of ranges and not the socket
(a real OSC message is now sent from the network address too, and the answer must match what
was heard); the shut server was never sent a message and the free copy's socket was never
shown open; the short-name line did not need the server's own names; and the TV rule had no
other-port or other-scheme row. One limit stays and is said in the check: a machine's network
address is private or it is not, so one machine holds one direction of "answered exactly when
heard" from the network, and the rule's rows hold both.

## Found
- **63-rev-oscdoor** (S, shipped here): OSC query is answered only where the OSC door listens, with no cross-origin header. `npm run oscdoor`.
- **63-rev-tvmsg** (XS, shipped here): the TV page acts on a `postMessage` from its own origin only. `npm run tv`, the "messages" lines.
- **63-rev-oscport** (XS, open): **OSC query names port 0 after OSC In is turned on from the menu.** The host's description reports `oscSocket ? OSC_PORT : 0`, and a server started with OSC off (`OSC_PORT=0`, as the Mac app starts it) opens the socket later on `OSC_ON_PORT`, so a desk is told port 0 while the show listens on 9000. Read in `server/remote-server.js`, not run. Check: start with OSC off, turn OSC In on through the outputs call, and hold `OSC_PORT` in the answer equal to the port a message is heard on (`scripts/oscdoor.mjs` has both halves).
- **63-rev-oscadvert** (XS, open): **the Bonjour advert for OSC query stays up while nobody is answered.** `_oscjson._tcp` is advertised from the moment the server listens, whatever OSC In is doing, so a desk lists a show that then refuses it. Advertise it while the door is open and withdraw it when it closes (`setOsc` is the one place both happen). Read, not run; the check is a line in `npm run tvpair`'s style against the advert list.

## Notes
- **63-rev-oscroot**, **63-rev-oscrange**: both change `oscQueryRespond` or the block that calls it. The rule is asked after `oscQueryRespond` says the request is an OSC query one and before anything is sent; an address answered at its own path (oscroot) goes through the same rule, and the cross-origin header stays out. `npm run oscdoor` holds both.
- **63-rev-b**: its live VALUE item passes live values into the same block; the rule is unchanged by it.
- **63-rev-c**: the TV page's message listener is done here and is taken out of `docs/plan/needs/63-rev-c-app-left.md`.
- **12-tv-night-nowplaying-check**: the placard and the night level by `postMessage` now have lines in `npm run tv` (from the page's own origin, and refused from another). The `N` key and the phone ear's `setNight` and `sendCalibration` lines are still owed.
