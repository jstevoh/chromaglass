# tv-ear: real iPhone and Android phones against a real TV on real Wi-Fi
Need: owner
Item: 12-tv-2
Run: open More → Listen for a TV on a real iPhone and a real Android phone on the same Wi-Fi as a TV running ChromaGlass
Waits: tv-ear (no plan item id yet; filed under 12-tv-2) real-device TV ear measurements and Apple's first-run local network prompt check
Added: 2026-12-27

The simulator and Node socket proofs run on loopback (`127.0.0.1`) with the
pretend TV, which cannot measure real Wi-Fi packet loss, real acoustic latency,
or iOS's first-run Local Network prompt on physical hardware.

On a real iPhone and a real Android phone on the same home Wi-Fi as a TV running
ChromaGlass:

1. Confirm how many seconds it takes to find the TV after opening **Listen for a TV**.
2. Record Apple's local network permission prompt wording and behavior on first use (allow and refuse paths).
3. Tap **Listen** while playing music from the TV and measure how many measures per second arrive (of 30) and how many milliseconds late a drum looks on the TV.
4. Test `New look each song`, `Song info`, `Lamp` drag coalescing, and locking/unlocking on the TV, plus a second phone taking over (`Another phone is listening for this TV now.` and **Take it back**).
