// MIT License — see ../../MAKERS.md.
//
// ESP32 LED strip for ChromaGlass (protocol v1).
// Pairs once, saves its key in Preferences (NVS), and tints a WS2812B/NeoPixel
// strip to the plate's colour times master. All link logic lives in link.h.
//
// Compiled for an ESP32 (versions in ../README.md). Not yet tried on a real board.
// Replace the WiFi and show address placeholders below before flashing.

#include <Adafruit_NeoPixel.h>
#include <Preferences.h>
#include <WebSocketsClient.h>
#include <WiFi.h>

#include "link.h"

static const char* WIFI_NAME = "YOUR_WIFI_NAME";
static const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
static const char* SHOW_HOST = "YOUR_COMPUTERS_ADDRESS";  // Its address on your WiFi, e.g. "192.168.1.10"
static const uint16_t SHOW_PORT = 3000;

static const uint8_t LED_PIN = 5;
static const uint16_t LED_COUNT = 60;

Adafruit_NeoPixel strip(LED_COUNT, LED_PIN, NEO_GRB + NEO_KHZ800);
Preferences prefs;
WebSocketsClient webSocket;

static void wsSend(void*, const char* json) {
  webSocket.sendTXT(json);
}

static void nvsSaveKey(void*, const char* key) {
  prefs.begin("chromaglass", false);
  if (key && key[0] != '\0') prefs.putString("key", key);
  else prefs.remove("key");
  prefs.end();
}

// The show's colours are screen values, and a screen darkens the middle ones: half on
// a screen gives about a fifth of the light. A strip gives light in step with the
// number it is sent, so sent as they are the colours come out pale and too bright.
// The power 2.2 is that same curve, done here for the strip.
static uint8_t ledLevel(uint8_t screen) {
  return static_cast<uint8_t>(lroundf(255.0f * powf(screen / 255.0f, 2.2f)));
}

static void stripSetColour(void*, uint8_t r, uint8_t g, uint8_t b) {
  strip.fill(strip.Color(ledLevel(r), ledLevel(g), ledLevel(b)));
  strip.show();
}

static void serialCode(void*, const char* code) {
  Serial.printf("Pairing code: %s — press Allow on the show.\n", code);
}

static void serialDenied(void*, const char* reason, const char* words) {
  Serial.printf("Denied (%s): %s\n", reason, words);
}

static void serialWelcome(void*, const char* mode) {
  Serial.printf("Connected (%s).\n", mode);
}

static cg_strip::Callbacks makeCallbacks() {
  cg_strip::Callbacks cb{};
  cb.send = wsSend;
  cb.saveKey = nvsSaveKey;
  cb.onLight = stripSetColour;
  cb.onCode = serialCode;
  cb.onDenied = serialDenied;
  cb.onWelcome = serialWelcome;
  return cb;
}

cg_strip::StripLink cgLink(makeCallbacks());
static bool socketOpen = false;
static bool socketConnecting = false;
static char savedKey[cg_strip::kKeyBufSize] = {0};

// One attempt to connect, made now. When to try is cgLink's business (5 s, 10 s,
// then every 30 s, and never after a person said no), so the library's own
// retrying is kept switched off. Its interval holds back the FIRST attempt too:
// left at "never", the board would never connect at all. So it is opened for
// this one call and shut again. If nobody answers, the library reports a
// disconnect on its next loop(), which starts cgLink's wait.
static const unsigned long NEVER_BY_ITSELF = 0xFFFFFFFFUL;

static void startSocket() {
  socketConnecting = true;
  webSocket.setReconnectInterval(0);
  webSocket.loop();
  webSocket.setReconnectInterval(NEVER_BY_ITSELF);
}

static void onWsEvent(WStype_t type, uint8_t* payload, size_t length) {
  const uint32_t nowMs = millis();
  switch (type) {
    case WStype_CONNECTED:
      socketOpen = true;
      socketConnecting = false;
      cgLink.onOpen(cgLink.key()[0] != '\0' ? cgLink.key() : nullptr, nowMs);
      break;
    case WStype_DISCONNECTED:
      if (socketOpen || socketConnecting) {
        socketOpen = false;
        socketConnecting = false;
        cgLink.onClosed(nowMs);
        if (cgLink.retryAllowed()) {
          Serial.printf("Disconnected (%s) — retrying in %lu ms.\n",
                        payload && length > 0 ? reinterpret_cast<const char*>(payload) : "nobody answered",
                        static_cast<unsigned long>(cgLink.retryDelayRemainingMs(nowMs)));
        } else {
          Serial.println("Stopped. Press the board's reset button to try again.");
        }
      }
      break;
    case WStype_TEXT:
      // Messages larger than kRxBufSize are dropped whole inside link.h.
      if (payload && length > 0 && length < cg_strip::kRxBufSize) {
        cgLink.onMessage(reinterpret_cast<const char*>(payload), length, nowMs);
      }
      break;
    default:
      break;
  }
}

void setup() {
  Serial.begin(115200);
  strip.begin();
  strip.setBrightness(255);
  strip.clear();
  strip.show();

  prefs.begin("chromaglass", true);
  String stored = prefs.getString("key", "");
  prefs.end();
  if (stored.length() > 0 && stored.length() < sizeof(savedKey)) {
    std::memcpy(savedKey, stored.c_str(), stored.length() + 1);
    cgLink.setStoredKey(savedKey);
  }

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASSWORD);
  Serial.printf("Connecting to %s", WIFI_NAME);
  while (WiFi.status() != WL_CONNECTED) {
    delay(250);
    Serial.print('.');
  }
  Serial.printf("\nWiFi ready: %s\n", WiFi.localIP().toString().c_str());

  webSocket.begin(SHOW_HOST, SHOW_PORT, "/remote-ws");
  // Left alone, the library says it is a web page opened from a file ("Origin:
  // file://"), and the show turns away pages it does not know. A board says nothing.
  webSocket.setExtraHeaders("");
  webSocket.onEvent(onWsEvent);
  webSocket.enableHeartbeat(30000, 3000, 2);
  startSocket();
}

void loop() {
  webSocket.loop();
  const uint32_t nowMs = millis();
  cgLink.onTick(nowMs);

  if (!socketOpen && !socketConnecting && WiFi.status() == WL_CONNECTED &&
      cgLink.shouldReconnect(nowMs)) {
    startSocket();
  }
}
