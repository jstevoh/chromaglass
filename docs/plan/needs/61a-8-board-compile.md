# 61a-8: compile both ESP32 sketches for an ESP32
Need: check
Item: 61a-8
Run: arduino-cli compile --fqbn esp32:esp32:esp32 kit/examples/esp32-strip
Run: arduino-cli compile --fqbn esp32:esp32:esp32 kit/examples/esp32-knobs
Waits: confirming both sketches compile with the ESP32 Arduino core and testing on a real board before the public kit release (61d-2)
Added: 2026-12-27

Neither `kit/examples/esp32-strip/esp32-strip.ino` nor `kit/examples/esp32-knobs/esp32-knobs.ino`
has been compiled with the ESP32 toolchain or run on hardware yet. Only their board-independent
`link.h` headers and `host.cpp` stand-ins were compiled with `c++ -std=c++17 -Wall -Wextra -Werror`
and tested against `kit/pretend.mjs`.

## Versions to pin

- Board core: `esp32:esp32@4.0.0` (from `https://espressif.github.io/arduino-esp32/package_esp32_index.json`; ESP-IDF v6.1.1 base — if a library has not yet updated for 4.0.0, try the latest 3.x release and record which version compiled)
- WebSocket client: `WebSockets@2.7.3` (`Links2004/arduinoWebSockets`)
- LED strip driver: `Adafruit NeoPixel@1.16.0` (`adafruit/Adafruit_NeoPixel`, strip sketch only)

## Exact commands

```sh
arduino-cli config init
arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index
arduino-cli core install esp32:esp32@4.0.0
arduino-cli lib install "WebSockets@2.7.3"
arduino-cli lib install "Adafruit NeoPixel@1.16.0"
arduino-cli compile --fqbn esp32:esp32:esp32 kit/examples/esp32-strip
arduino-cli compile --fqbn esp32:esp32:esp32 kit/examples/esp32-knobs
```

After both compile cleanly, flash each onto a real ESP32 against `node kit/pretend.mjs --host 0.0.0.0`
(replacing the placeholder WiFi and `SHOW_HOST` values locally, never committing them) to verify
pairing, NVS key persistence across power cycles, re-pairing after forget, strip output, ADC1 knob
reading, and backoff on disconnect.
