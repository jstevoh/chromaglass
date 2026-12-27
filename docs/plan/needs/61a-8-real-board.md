# 61a-8: the two example sketches on a real ESP32
Need: owner
Item: 61d-2
Run: node kit/pretend.mjs --host 0.0.0.0
Waits: one ESP32 board on the bench before the kit is published (61d-2)
Added: 2026-12-27

Both sketches compile for an ESP32 with no warnings, and both have been run on a computer with the
real `WebSockets` library against the stand-in: they connect, pair, keep their key, try again after
a drop and pair afresh when the key is refused. What no computer can say is whether the pins, the
WiFi, the flash memory and the lights do as they are told.

With an ESP32, a strip of WS2812B lights and one 10 kOhm knob:

1. Put the WiFi's name and password and the computer's address in the `.ino` files. Never commit them.
2. Flash `kit/examples/esp32-strip`, press Allow, and see the strip take the plate's colour.
3. Pull its power and put it back: it must come back without asking again.
4. Stop the stand-in: the strip must go dark within a few seconds, and light again by itself once
   the stand-in is back.
5. Flash `kit/examples/esp32-knobs`, press Allow, turn the knob on GPIO 32 from end to end, then
   leave it alone. The dial must reach both ends (-45 and 45), and a resting knob must send nothing.

The tools, as last used: `arduino-cli` 1.6.1, `esp32:esp32@4.0.0` (its index is
`https://espressif.github.io/arduino-esp32/package_esp32_index.json`), `WebSockets@2.7.2`,
`Adafruit NeoPixel@1.16.0`; then `arduino-cli compile --fqbn esp32:esp32:esp32 <the sketch's folder>`.
