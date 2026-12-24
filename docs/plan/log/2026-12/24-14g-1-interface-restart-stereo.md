# 14g-1: the audio interface after a restart, and both its inputs

Ships: 14g-1

The owner is about to try a USB audio interface with the native Mac app for shows with a live
band. Reading how the app takes one in found two faults that would have spoiled the evening
before anything was plugged in.

**A restart left the show deaf.** The picker remembered which input was chosen, but the source
itself went back to Off at every launch (14y), and only System audio was excepted for the Mac app
(14y-2). An app that quit mid-show came back with the interface selected and nothing listening.
The Microphone is now the second exception, in the Mac app only (14y's rule now has two exceptions there), and only if it was the source when
the app closed. Any other pick lets it go: Off, Band, or a track played. A browser still never opens the
microphone in a new tab.

**An interface that is not there says so.** Opened with the cable out, the app fell to Off with a
line in the console. It now shows the same Input lost warning as a cable pulled mid-show (desk and
phone), with the input's name, and waits for it. This is so in a browser too, when the input
picked there is missing. In the Mac app it also looks every three seconds, since WebKit does not
promise `devicechange` to a page that has not opened an input yet, and names no input until then.
The picker stays on the desk while an input is missing, with the missing one named in it, so
another can be chosen. An interface that is back but will not open yet is tried again quietly, with
the warning left up.

**Another USB socket.** An interface with no serial number is a new device to macOS on each port.
It came back under a new id and was never recognised. The same name on an id that was not in the
list before the loss is now taken for it, and the new id is kept. A second interface of the same
model that was plugged in all along is left alone.

**Input 2 was at the driver's mercy.** The app asked for one channel, so a driver that hands over
input 1 left everything on input 2 unheard. It now asks for two (`ideal`, so a mono microphone
opens as before). Nothing else changed: the ear already takes the mean of the channels it is given.

**The name.** With the interface plugged in, the owner looked for it and asked whether "Microphone"
should be called inputs. The source is now "Audio input" ("Input (name)" once one is picked) on
the desk, the phone, the Record panel and the guide; the setting's id is unchanged, so saved
shows and the phone remote still work.

**First reading, by hand on the Mac.** An interface fed by a player on both inputs was listed and
opened: 2 in, 2 out, 48 kHz, 24-bit. The feed read about -38 dBFS peak, 25 to 30 dB under a good
level, and the same on both inputs. The restart, the pulled cable and one input alone are still to do.

Checks, old code then new: `npm run inputpick` 8/11 then 11/11 (input 2 alone 0.000 RMS then
0.178, the same as input 1); `npm run opensource` 28/30 then 30/30; `npm run knocked` 27/37 then
37/37. `npm run panel`'s line on the one input picker now asks for the wider condition it is drawn
under (the Microphone, or an input missing), as exactly as before. `npm run soundwords`
(27/27) and `knocked` read the new name, letter for letter as they read the old one. The interface in them is a stand-in: a real one is `docs/plan/needs/14g-1-interface-mac.md`.

A show file leaves the kept input out (`npm run showkit` 26/27 then 27/27): its id means nothing on
another Mac, which would open every launch on "Input lost".

## Found

- **14g-1** (S, Claude, open) the Mac app comes back listening to its audio interface after a restart,
  says so and waits when it is missing, and hears both its inputs. Shipped by this entry.
- **14g-1a** (S, Claude, open) the mean halves a feed that is on one input only (0.357 RMS was
  0.178 after this change) and cancels two sides of opposite polarity. The auto gain covers the
  first. If the hardware reading shows a quiet feed struggling, follow the louder side instead.
- **14g-1b** (S, Claude, open) the interface moved to another USB socket while the app is closed:
  its id is new and WebKit hides names before the first capture, so it cannot be recognised and
  has to be picked from the list. Open the default input once to unlock the names, then match.
  Only for an interface with no serial number: the owner's has one and keeps its id on any socket.
- **14g-1c** (S, Claude, open) the Sound panel says nothing of the input's sample rate, channel
  count or clipping. After the hardware reading, show them on the desk and the phone.

## Notes

- **54i-15** (each interface channel an ear of its own) still needs its native half; this only
  stops input 2 being lost.
