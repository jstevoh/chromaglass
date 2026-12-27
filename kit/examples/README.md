# Gadget examples for ChromaGlass

Starter gadgets written against link protocol version 1 (see `../paste.md` for the full reference
carried inside the kit, built from `docs/link.md`). All examples are MIT-licensed (see `../MAKERS.md`).

> **Hardware status:** Both ESP32 sketches compile for an ESP32 with no warnings (board core
> `esp32:esp32` 4.0.0, `WebSockets` 2.7.2, `Adafruit NeoPixel` 1.16.0). The sketches and the real
> `WebSockets` library were also run on a computer against `kit/pretend.mjs`. **Nobody has run
> them on a real board yet:** the pins, the WiFi and the lights are untried.

## What is here

1. **`web-light/index.html`** — One self-contained HTML file with no external fonts, scripts, or
   images. It connects to the show serving it, pairs once and stores its key in `localStorage`,
   tints `#light` to the plate's colour times `master`, pulses an outer ring on the beat (three times a second at most, for safety) while
   storing the beat number in `data-beat`, and backs off (5 s, 10 s, 30 s) when disconnected.
   Fits a phone screen. When the show goes quiet for two seconds, the lamp goes out.

2. **`esp32-strip/`** — A WS2812B / NeoPixel LED strip listener.
   - `link.h` holds all protocol logic (fixed buffers, no exceptions, no heap allocation, no
     `Arduino.h`; oversized messages are dropped whole rather than cut).
   - `esp32-strip.ino` wires `link.h` to WiFi, `Preferences` (NVS key storage), `WebSocketsClient`,
     and `Adafruit_NeoPixel`.
   - When the show goes quiet for two seconds (closed, or the WiFi dropped) the strip goes out.
   - `ledLevel` turns the show's screen colours into what an LED needs (the power 2.2).
   - `host.cpp` includes the same `link.h` so the message code runs on a computer over stdin/stdout.
   - Parts: ESP32 dev board, WS2812B/NeoPixel strip, suitable 5 V power supply (common ground with
     the ESP32), and a ~330–470 ohm series resistor on the data pin (GPIO 5 by default).
   - Libraries: built-in `WiFi` and `Preferences` (`esp32:esp32`), `Links2004/WebSockets`, and
     `Adafruit NeoPixel`.

3. **`esp32-knobs/`** — A box of up to four potentiometers that plays dials (knob 0 turns
   `spinRpm` across `-45..45`, knob 1 `oilTension`, knob 2 `advection`, knob 3 `exposure`).
   - `link.h` keeps deadband filtering, endpoint snapping, and sliding-window pacing (`dialsPerSecond`
     from `welcome`), so resting knobs send nothing and swept knobs avoid `pace` refusals.
     A turn that is refused for its pace all the same is sent again.
   - `esp32-knobs.ino` reads four ADC1 pins (GPIO 32, 33, 34, 35 — ADC2 cannot be used with WiFi
     active) and saves its key in `Preferences`.
   - `host.cpp` runs the same `link.h` on a computer over stdin/stdout.
   - Parts: ESP32 dev board and up to four 10 kOhm linear potentiometers wired between 3.3 V, GND,
     and GPIO 32–35.
   - Libraries: built-in `WiFi` and `Preferences` (`esp32:esp32`) and `Links2004/WebSockets`.

4. **WLED (no code needed here)** — WLED's own documentation states that it accepts Art-Net input
   (170 RGB lights per universe), which ChromaGlass already sends via its existing Art-Net output.
   This fourth option was **not tried here**.

## Try them with the pretend ChromaGlass

Start the stand-in show (no licence or app needed):

```sh
node kit/pretend.mjs
```

- **Web light:** open `http://127.0.0.1:3000/examples/web-light/`.
- **Web light with the real ChromaGlass:** ChromaGlass does not serve this page itself. With it
  running on the same computer, start the stand-in on another port to serve the page, and name the
  real show in the address: `node kit/pretend.mjs --port 3100`, then
  `http://127.0.0.1:3100/examples/web-light/?show=127.0.0.1:3000`. This works in a browser on that
  computer only: the show turns away pages that come from anywhere else.
- **Real ESP32 on the same WiFi:** start the stand-in with `node kit/pretend.mjs --host 0.0.0.0`,
  replace `YOUR_WIFI_NAME`, `YOUR_WIFI_PASSWORD`, and `SHOW_HOST` (your computer's LAN IP) in the
  `.ino` file, then flash the board. The Serial Monitor (115200) shows the pairing code and, if it
  cannot connect, why.
- **Writing your own sketch with the `WebSockets` library?** Two of its habits stop a gadget from
  ever connecting. By itself it says it is a web page (`Origin: file://`), which the show refuses
  with a 403: call `webSocket.setExtraHeaders("")`. And a long `setReconnectInterval` holds back the
  first connection as well as the next ones: see `startSocket()` in either sketch.
- **Host stand-ins (no board needed):**

```sh
c++ -std=c++17 -Wall -Wextra -Werror -O1 -o /tmp/strip-host kit/examples/esp32-strip/host.cpp
c++ -std=c++17 -Wall -Wextra -Werror -O1 -o /tmp/knobs-host kit/examples/esp32-knobs/host.cpp
```

Both speak line-delimited messages (`open -`, `open device-…`, `{…}`, `tick`, and `knob 0 0.5` for
the knobs). Run the full contract check from the repo root with:

```sh
npm run kit -- --only=examples
```
