# Venue Wi-Fi: the phone remote in a room we have never played (PLAN 54n-4, 54n-5)

The owner, 2026-12-24: the shows run on whatever the venue has, and what that is will not be
known until the laptop is plugged in on the day. That was said of projectors; it is as true
of the network. The phones are the controller, so a phone that cannot reach the laptop is a
show with no hands. This page is the rule for show night and the reason behind each line.
What has only been reasoned and not yet read on a real network is marked **owed**, and the
readings are listed in `docs/plan/needs/54n-4-venue-wifi-mac.md`.

## The rule, short

1. **Never count on the venue's Wi-Fi.** Bring the network: a travel router with its own name
   and password, plugged into power near the laptop, with nothing plugged into its internet
   port.
2. **The laptop is on that network and no other.** Venue Wi-Fi off, no cable to the house
   network, no tether.
3. **Phones join it and scan the code.** The show's Phone · iPad panel draws a QR code of the
   remote's address with the show key in it. Scan it with the phone's camera. Never type an
   address while a code is on the screen.
4. **Read the meter at soundcheck.** Beside "Linked" the remote prints its round trip to the
   laptop and how many answers came late. Walk to where each player will stand and read it
   there.

## Why not the venue's own network

- **Guest networks keep their clients apart.** It is called client isolation or AP isolation,
  and it is the default on most public and hospitality networks: every device reaches the
  internet and none reaches another. The phone joins, the laptop joins, both show full bars,
  and the remote's page never loads. Nothing on our side can get around it.
- **Sign-in pages.** A network that wants a room number or a tick in a box before it carries
  anything will sit on that page on the phone, and may put the phone on a different segment
  from a laptop that signed in at another time.
- **Several access points.** A large room's access points are often separate segments. Two
  devices on the same network name are not always on the same network.
- **It is not ours.** A password changed at six, a router restarted by the bar, the audience's
  phones filling the air.

A venue network can work, and if the house engineer says its clients can see each other, the
QR code is the test: it takes ten seconds. But it is the fallback, not the plan.

## The travel router

Any pocket router does, and it needs no internet: it is used only as a switch with Wi-Fi.

- Give it its own name and password at home, and join the laptop and every show phone to it
  once there, so on the night they join by themselves.
- Leave its internet (WAN) port empty. A router that finds the venue's network on that port
  may start steering phones through it.
- Use the 5 GHz band if the phones are in the same room: it is far less crowded than 2.4 GHz
  in a room full of people. Use 2.4 GHz only if a phone has to work from behind a wall.
- Put it high and near the stage, in sight of where the phones are, not under the table.
- In its settings, reserve the laptop's address, so the code drawn at soundcheck is still
  right after an interval.

**Phones on a network with no internet.** An Android phone asks whether to stay connected to
a network that has no internet: say yes, and "don't ask again". An iPhone stays but may
show "No Internet Connection" under the name, which is fine. Turn off any VPN on the phone:
a VPN carries the laptop's address away to somewhere it does not exist. The phone app
(iPhone) asks once whether it may find devices on the local network: say yes; if it was
refused, it is in Settings, Privacy & Security, Local Network.

**Owed:** the native app started with no internet at all (does anything at start wait on the
network), read on the owner's Mac.

## QR first

The code is the address, the port and the key in one, drawn by the laptop from the addresses
it has at that moment. Scanning it is the whole of joining, and what happens next says what
is wrong:

| What the phone shows | What it means | What to do |
|---|---|---|
| The remote, "Linked", a round trip in ms | Done. | Play. |
| The page never loads, or "cannot connect" | The phone cannot reach the laptop: a different network, or a network that keeps clients apart. | Check the phone's Wi-Fi name against the laptop's. Same name and still nothing: it is isolation, use the travel router. |
| The page loads, "Offline", "Wrong show key" | It reached a laptop, with an old key (a code photographed earlier, a bookmark). | Scan the code on the screen now. |
| The page loads, "Offline", "Waiting for the laptop" | It reached the show server, and the show itself is not on it. | Look at the laptop: the show is closed, or its page was opened at another address than the one the panel names. |
| "Linked", with the meter amber | Reached, and the air is poor. | See the meter, below. |

**A laptop on two networks.** The panel used to draw the first address the laptop had, which on
two networks at once (the travel router's Wi-Fi and a cable to the house) could be the one the
phones cannot reach. Since 54n-4b it lists every address under the code, and the code follows
the one picked: a number for each network, **Cable** for a link the laptop numbered by itself, and
**By name**, the Mac's own `.local` name, which is right on whichever network the phone shares.
One network is still the simplest rule for a show.

## An iPad on a USB-C cable

An iPad plugged into the Mac by USB-C makes a small network of two, with no router and no
internet. The remote runs over it as it does over Wi-Fi. **Owed:** it has not been read on a real
Mac and iPad by us (`docs/plan/needs/54n-4b-ipad-by-cable.md` holds the readings), and other
makers report the link dropping for 20 to 30 seconds and taking a new number after each drop
([one measured account](https://github.com/ben-juodvalkis/vamp/issues/8)). So keep the iPad on
the travel router's Wi-Fi as well, and a phone linked as the spare.

1. Use a cable that carries data. Some USB-C cables only charge.
2. Plug the iPad in, unlock it, and press Trust if it asks.
3. In the Phone · iPad panel pick **By name**, then scan the code with the iPad's camera.
4. Set the iPad's Auto-Lock to Never. A page opened at a plain `http` address is not allowed to
   keep the screen awake, so the setting has to.

**Why by name.** The number on the cable is made up afresh each time the link comes up, so a page
opened at the number is lost at the first drop. The name stays, and it answers on the Wi-Fi too:
if the cable comes out, the page tries the same name and gets whichever road is left.

**What a drop looks like.** Nothing tells a page its cable is out; the socket just goes quiet. The
remote pings every 2 seconds, and when three go unheard for over 5 seconds it stops saying
"Linked" and starts trying again, at most 2 seconds apart. Measured through a wire that goes dead
without closing (`npm run controller`, "The link that dies"): 7.5 seconds to say so, and 3.9
seconds to be Linked again once the wire is back. Before, it still said "Linked" after 20.

## Chrome's Local Network Access question

Since Chrome 142 a page loaded from the public internet must ask before it reaches an
address on the local network, and from Chrome 147 that covers WebSockets too
(developer.chrome.com/blog/local-network-access, read 2026-12-25). A remote that asked a
performer for a permission mid-set, or was refused one silently, would be a bad night.

It does not arise, by the way the remote is built: the page a QR code opens is the laptop's
own copy of the app, served by the show server on the laptop, and its socket goes back to
that same address. A local page reaching its own local origin is not a public page reaching
a private one, so Chrome has nothing to ask, and the same fact is why the remote needs no
internet. This is held by a line in `npm run controller`: it opens the address a code carries,
links, opens the controls, and fails if any request or socket went anywhere but the laptop
(it is proven able to fail by a request planted to another origin).

What would break it: a link to the public site's remote with the laptop's address in it.
The website's remote never follows such an address (`npm run applink` holds that), so there is
no such link to hand out. The phone apps do carry the laptop's address, and they are apps,
not public pages. **Owed:** a real Chrome on a real phone on the travel router showing no
question, and the Android app's own web view doing the same.

## If there is no router

In order of preference. Each is **owed** a reading on the owner's Mac before a show leans on
it.

1. **The Mac's own network.** System Settings, General, Sharing, Internet Sharing can make
   the Mac a Wi-Fi access point, but it shares a connection that arrives another way (a cable
   or an adapter): a Mac cannot share its Wi-Fi over the same Wi-Fi. With an Ethernet adapter
   in the bag this turns the laptop into the router. Whether it will start with nothing on the
   cable is the reading owed.
2. **A phone's hotspot.** One phone makes the network, and the laptop and the other phones join
   it. Devices on an iPhone's hotspot can reach each other today, and Apple does not promise
   it. The hotspot phone itself can be the remote. It uses that phone's battery and its
   mobile data if anything on the laptop goes looking for the internet.
3. **The tunnel.** `npm run tunnel` gives the remote a public address that works from any
   network, and it needs the internet at both ends, which is the thing a venue cannot be
   trusted for. It also adds the internet's delay to every touch. Last resort.

## The meter

Beside "Linked", on the remote's Draw, Controls and Songs screens, the phone prints what its
link to the laptop is doing: `8 ms`, or `8 ms · 3% late`. It is measured from the pings the
remote already sends to keep its clock (one every two seconds), so it costs nothing.
Draw's header on an upright phone is too narrow for both, so there, once anything is late,
it prints the share alone (`3% late`); Controls and Songs print both.

- **The first number** is the usual round trip over the last minute: phone to laptop and
  back. Half of it is how late a touch arrives.
- **Late** is the share of the last minute's pings whose answer took more than 200 ms or
  never came. It says "late" and not "lost" on purpose: the link is a WebSocket, which rides
  on TCP, and TCP sends a lost packet again. So loss on the air never shows as a missing
  message; it shows as one that arrives late, with everything behind it held up.
- **Amber** means one to worry about: any late answer in the last minute, or a usual round
  trip over 100 ms (past which the remote stops trusting its own clock for stamping touches).
- It starts over when the phone is woken, so a phone that slept in a pocket does not print
  its nap as the network's fault.

**At soundcheck:** link each phone, stand where it will be played, and watch for a minute
with the room's gear on. A steady number with nothing late is a room to trust. Late answers
that come and go mean the air is crowded or the router is too far: move the router closer
and higher, change band, and look again. **Owed:** what a good room and a bad room actually
read, on the travel router, at ten metres and through a wall. The 200 ms bar is a first
choice and those readings may move it.

The meter is what PLAN 54n-5 asks for first. The second half of that item, a channel for
continuous controls that may drop a late message instead of waiting for it, is not built,
and should be judged against what this meter reads in real rooms.

## In the bag

- The travel router and its power, already set up.
- A USB-C Ethernet adapter and a short cable (for the Mac's own network, and for a venue that
  offers a wired port).
- This page, and the show phones already joined to the router's network once.
