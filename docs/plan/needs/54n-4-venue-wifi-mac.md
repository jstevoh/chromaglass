# 54n-4: the venue Wi-Fi rules, read on a real network with real phones
Need: mac
Mac: any
Item: 54n-4
Run: npm run controller
Waits: seven readings by hand on the owner's Mac with a real phone (below); the cloud run holds the two lines it can ("Local Network Access: the page a QR opens reaches the laptop and nothing else" and the "link meter" lines)
Added: 2026-12-25

`docs/venue-wifi.md` is the rule for show night on a network nobody has seen. What a cloud
session could hold it holds: `npm run controller` opens the address a QR code carries in a
phone-sized Chromium, and fails if anything it asks for is anywhere but the laptop; and it
drives the remote's link meter with made pings and on a wire it slows. A cloud machine has no
radio, no second device and no macOS, so everything below is reasoned from vendor pages and
the code, and marked **owed** in that page. Each reading is a few minutes. Write what was
read into a plan log entry, and correct the page where it was wrong.

**1. The travel router, no internet.** Router powered, nothing in its internet port. The Mac
on its network only; the native app open with a show. A phone on the same network scans the
Phone · iPad panel's code with its camera. Wanted: the remote, "Linked", a round trip in ms
beside it. Write down the phone, its browser, and the first number.

**2. The native app with no internet at all.** With the Mac on the router's network only (so
it has no internet), quit and open the native app. Wanted: the show starts and the panel
draws its code as fast as it does at home. Write down anything that waited, and for how long.

**3. Chrome asks nothing.** On an Android phone with a current Chrome (142 or later; 147 or
later for the socket), scan the code on the router's network. Wanted: no "wants to look for
and connect to devices on your local network" question, at load or when the remote links.
Write down the Chrome version. If a question does appear, write down its words and what the
address bar shows: the page in `docs/venue-wifi.md` under "Chrome's Local Network Access
question" is then wrong, and that is a bug to open against 54n-4, not a note.

**4. The Android app.** The app's More, Laptop remote, Scan, on the same network. Wanted:
linked, no question from the system. The Android web view's handling of Local Network Access
could not be confirmed from any vendor page (2026-12-25). Write down the Android version and
what was asked, if anything.

**5. The Mac's own network.** System Settings, General, Sharing, Internet Sharing: share
from a USB-C Ethernet adapter to Wi-Fi, once with a live cable in the adapter and once with
nothing in it. Wanted, each time: does the Mac's Wi-Fi network come up, can a phone join it,
and does the code link. Write down the macOS version and which of the two worked. If neither
does, strike the first fallback from the page.

**6. A phone's hotspot.** One iPhone's Personal Hotspot on; the Mac and a second phone join
it. Wanted: the second phone links by the code, and the hotspot phone itself links by the
code. Write down both, and the meter's number on each.

**7. The meter in a room.** On the travel router, a phone linked, read the meter for a
minute at each of: beside the router, ten metres away in sight, and through one wall. Then
lock the phone for two minutes, wake it, and watch the meter for ten seconds. Wanted: the
three readings (round trip and late share), and after the wake a clean reading and no late
answers left over from the nap. `LINK_LATE_MS` (200 ms, `src/lib/linkMeter.ts`) is a first
choice: if a good room reads late answers at it, or a room that felt bad read none, say so
with the numbers, and the bar is the owner's to move.

Also wanted, if it comes up by itself: a Mac on two networks at once drawing the address of
the one the phones are not on (the panel takes the first address the server lists,
`src/components/desk/DeskPanels.tsx`, `info.hosts[0]`). The plan log entry for 54n-4 names it
as found and not fixed.
