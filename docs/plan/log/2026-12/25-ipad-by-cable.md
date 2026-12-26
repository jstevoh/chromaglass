# The remote over a USB-C cable, and back by itself when a link dies

Ships: 54n-4b, 54n-4b-2

The owner asked to hardwire the iPad that will run the 12-30 rehearsal. Three things stood in the way, all in
our code rather than in the cable.

**The address.** The panel drew the laptop's first address and nothing else, so a Mac on Wi-Fi and a cable
offered one of the two by luck. It now lists them all, with the Mac's `.local` name among them, and the code
follows the pick. The name is the one to use on a cable: the link's number changes each time it comes up. A
number the laptop gave itself (169.254) sorts last, so a phone on Wi-Fi is never handed the cable's. The panel
asks again every 3 seconds, so a cable put in after the panel opened turns up, and a pick outlives that.

**The door.** A `.local` name can answer with an IPv6 address first, and the show server listened on IPv4 alone.
It has a second listener for IPv6 now, open to this machine, this link and this network and closed to the
internet. `CHROMAGLASS_IPV6=0` turns it off.

**The drop.** A cable pulled out closes nothing: the socket stays open and silent for minutes. The remote now
calls a link dead when three pings go unheard for over 5 s, gives a connection 6 s to open, and retries at most
2 s apart. On a wire that goes dead without closing it stops saying "Linked" in 7.5 s and is back 3.9 s after
the wire is. The old build, same run: still "Linked" after 20 s, no new connection tried, and a tap lost.

**The announcement.** The show's Bonjour advert left out every 169.254 address, so on a bare cable it said nothing
at all, and an app that finds the Mac by itself would not. Each network now hears the address that works on it: the
cable hears its own and no other, and the Wi-Fi hears what it always did, so a TV is never sent to the cable. A
cable plugged in mid-show is announced within 5 s (it was 30), and one pulled and pushed back in is joined again.

A review of the change found eight holes, closed here. The ones that would have shown at a show: a cable whose
number had not settled gave a name and no code; the dead socket stayed beside the new one for up to a minute, so
the laptop counted two phones (each page load now says one random word in its `hello`, and the relay puts out
that page's old socket); and two devices on one IPv6 network shared one count of wrong keys, so a stranger could
lock the iPad out.

Checks: `npm run controller` "The link that dies" (16 lines), `npm run phonelink` (5 lines, with a planted name),
`npm run tvpair` (4 lines, the advert on a planted Wi-Fi and cable).

## Found

- **54n-4d** A page at a plain `http` address may not hold the screen awake, so the iPad needs Auto-Lock at Never until it
  runs the app.

## Notes

- **54n-4b** Built. The IPv6 door and the name are held by planted values, because a cloud machine has no Mac
  name and no iPad; the reading on a real Mac and iPad is `docs/plan/needs/54n-4b-ipad-by-cable.md`.
