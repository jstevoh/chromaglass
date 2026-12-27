// MIT License — see ../../MAKERS.md.
//
// Board-independent link logic for the ESP32 LED strip example.
// Speaks ChromaGlass link protocol v1 using fixed buffers, no exceptions,
// and no heap allocation. A message longer than its buffer is dropped whole,
// never cut in half. Safe to compile on a computer with:
//   c++ -std=c++17 -Wall -Wextra -Werror -O1

#ifndef CHROMAGLASS_ESP32_STRIP_LINK_H
#define CHROMAGLASS_ESP32_STRIP_LINK_H

#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace cg_strip {

static const size_t kRxBufSize = 4096;
static const size_t kTxBufSize = 256;
static const size_t kKeyBufSize = 48;
static const size_t kCodeBufSize = 16;
static const size_t kWordsBufSize = 160;
static const int kMaxJsonDepth = 16;
// How long a light trusts the last colour it was told. The show reports twenty
// times a second while it runs and says nothing when it stops, so a light that
// kept its last colour would stay lit in a dark room after the show was closed
// or the WiFi dropped. Three seconds rides out a hiccup.
static const uint32_t kDarkAfterMs = 3000;

// Fixed-size line assembler for stream transports (such as stdin in host.cpp).
// Lines longer than Cap - 1 bytes are discarded completely until '\n'.
template <size_t Cap>
class LineReader {
public:
  LineReader() : len_(0), dropping_(false) { buf_[0] = '\0'; }

  bool push(char c, const char** outLine, size_t* outLen) {
    if (c == '\r') return false;
    if (c == '\n') {
      if (dropping_) {
        dropping_ = false;
        len_ = 0;
        return false;
      }
      buf_[len_] = '\0';
      if (outLine) *outLine = buf_;
      if (outLen) *outLen = len_;
      len_ = 0;
      return true;
    }
    if (dropping_) return false;
    if (len_ + 1 >= Cap) {
      dropping_ = true;
      len_ = 0;
      return false;
    }
    buf_[len_++] = c;
    return false;
  }

private:
  char buf_[Cap];
  size_t len_;
  bool dropping_;
};

inline bool isHexLower(char c) {
  return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

inline bool isValidDeviceKey(const char* s) {
  if (!s) return false;
  if (std::strncmp(s, "device-", 7) != 0) return false;
  for (size_t i = 0; i < 32; ++i) {
    if (!isHexLower(s[7 + i])) return false;
  }
  return s[39] == '\0';
}

inline void copyStr(char* dst, size_t cap, const char* src) {
  if (!dst || cap == 0) return;
  if (!src) {
    dst[0] = '\0';
    return;
  }
  size_t n = std::strlen(src);
  if (n >= cap) n = cap - 1;
  std::memcpy(dst, src, n);
  dst[n] = '\0';
}

inline double clamp01(double v) {
  if (!std::isfinite(v)) return 0.0;
  if (v < 0.0) return 0.0;
  if (v > 1.0) return 1.0;
  return v;
}

inline uint8_t toChannel(double colour, double master) {
  const double v = 255.0 * clamp01(colour) * clamp01(master);
  const long n = std::lround(v);
  if (n < 0) return 0;
  if (n > 255) return 255;
  return static_cast<uint8_t>(n);
}

// Minimal bounded JSON reader (no heap, no exceptions, handles escapes/nesting).
struct Cursor {
  const char* p;
  const char* end;

  void skipWs() {
    while (p < end && (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n')) ++p;
  }

  bool consume(char c) {
    skipWs();
    if (p < end && *p == c) {
      ++p;
      return true;
    }
    return false;
  }

  bool skipString() {
    skipWs();
    if (p >= end || *p != '"') return false;
    ++p;
    while (p < end) {
      unsigned char c = static_cast<unsigned char>(*p++);
      if (c == '"') return true;
      if (c < 0x20) return false;
      if (c == '\\') {
        if (p >= end) return false;
        char esc = *p++;
        if (esc == 'u') {
          for (int i = 0; i < 4; ++i) {
            if (p >= end) return false;
            ++p;
          }
        }
      }
    }
    return false;
  }

  // Parses a JSON string into out[cap]. Returns false if invalid or too long.
  bool parseString(char* out, size_t cap) {
    skipWs();
    if (p >= end || *p != '"' || cap == 0) return false;
    ++p;
    size_t n = 0;
    while (p < end) {
      unsigned char c = static_cast<unsigned char>(*p++);
      if (c == '"') {
        out[n] = '\0';
        return true;
      }
      if (c < 0x20) return false;
      char ch = static_cast<char>(c);
      if (c == '\\') {
        if (p >= end) return false;
        char esc = *p++;
        if (esc == '"' || esc == '\\' || esc == '/') ch = esc;
        else if (esc == 'b') ch = '\b';
        else if (esc == 'f') ch = '\f';
        else if (esc == 'n') ch = '\n';
        else if (esc == 'r') ch = '\r';
        else if (esc == 't') ch = '\t';
        else if (esc == 'u') {
          if (end - p < 4) return false;
          unsigned int code = 0;
          for (int i = 0; i < 4; ++i) {
            char h = *p++;
            code <<= 4;
            if (h >= '0' && h <= '9') code |= static_cast<unsigned int>(h - '0');
            else if (h >= 'a' && h <= 'f') code |= static_cast<unsigned int>(10 + h - 'a');
            else if (h >= 'A' && h <= 'F') code |= static_cast<unsigned int>(10 + h - 'A');
            else return false;
          }
          ch = (code >= 0x20 && code < 0x7f) ? static_cast<char>(code) : '?';
        } else {
          return false;
        }
      }
      if (n + 1 >= cap) return false;
      out[n++] = ch;
    }
    return false;
  }

  // Copies a string value into out[cap], truncating only display text if needed
  // while still advancing past the full JSON string. Returns false on syntax error.
  bool parseDisplayString(char* out, size_t cap) {
    skipWs();
    if (p >= end || *p != '"' || cap == 0) return false;
    ++p;
    size_t n = 0;
    while (p < end) {
      unsigned char c = static_cast<unsigned char>(*p++);
      if (c == '"') {
        out[n] = '\0';
        return true;
      }
      if (c < 0x20) return false;
      char ch = static_cast<char>(c);
      if (c == '\\') {
        if (p >= end) return false;
        char esc = *p++;
        if (esc == '"' || esc == '\\' || esc == '/') ch = esc;
        else if (esc == 'b') ch = ' ';
        else if (esc == 'f') ch = ' ';
        else if (esc == 'n') ch = ' ';
        else if (esc == 'r') ch = ' ';
        else if (esc == 't') ch = ' ';
        else if (esc == 'u') {
          if (end - p < 4) return false;
          unsigned int code = 0;
          for (int i = 0; i < 4; ++i) {
            char h = *p++;
            code <<= 4;
            if (h >= '0' && h <= '9') code |= static_cast<unsigned int>(h - '0');
            else if (h >= 'a' && h <= 'f') code |= static_cast<unsigned int>(10 + h - 'a');
            else if (h >= 'A' && h <= 'F') code |= static_cast<unsigned int>(10 + h - 'A');
            else return false;
          }
          ch = (code >= 0x20 && code < 0x7f) ? static_cast<char>(code) : ' ';
        } else {
          return false;
        }
      }
      if (n + 1 < cap) out[n++] = ch;
    }
    return false;
  }

  bool parseNumber(double* out) {
    skipWs();
    const char* start = p;
    if (p < end && *p == '-') ++p;
    const char* digits = p;
    while (p < end && *p >= '0' && *p <= '9') ++p;
    if (p == digits) return false;
    if (p < end && *p == '.') {
      ++p;
      const char* frac = p;
      while (p < end && *p >= '0' && *p <= '9') ++p;
      if (p == frac) return false;
    }
    if (p < end && (*p == 'e' || *p == 'E')) {
      ++p;
      if (p < end && (*p == '+' || *p == '-')) ++p;
      const char* exp = p;
      while (p < end && *p >= '0' && *p <= '9') ++p;
      if (p == exp) return false;
    }
    const size_t n = static_cast<size_t>(p - start);
    if (n == 0 || n >= 48) return false;
    char tmp[48];
    std::memcpy(tmp, start, n);
    tmp[n] = '\0';
    char* stop = nullptr;
    const double val = std::strtod(tmp, &stop);
    if (stop != tmp + n || !std::isfinite(val)) return false;
    if (out) *out = val;
    return true;
  }

  bool skipValue(int depth = 0) {
    if (depth > kMaxJsonDepth) return false;
    skipWs();
    if (p >= end) return false;
    if (*p == '"') return skipString();
    if (*p == '{') {
      ++p;
      skipWs();
      if (p < end && *p == '}') { ++p; return true; }
      for (;;) {
        if (!skipString() || !consume(':') || !skipValue(depth + 1)) return false;
        skipWs();
        if (p < end && *p == ',') { ++p; continue; }
        if (p < end && *p == '}') { ++p; return true; }
        return false;
      }
    }
    if (*p == '[') {
      ++p;
      skipWs();
      if (p < end && *p == ']') { ++p; return true; }
      for (;;) {
        if (!skipValue(depth + 1)) return false;
        skipWs();
        if (p < end && *p == ',') { ++p; continue; }
        if (p < end && *p == ']') { ++p; return true; }
        return false;
      }
    }
    if (*p == '-' || (*p >= '0' && *p <= '9')) return parseNumber(nullptr);
    if (end - p >= 4 && std::memcmp(p, "true", 4) == 0) { p += 4; return true; }
    if (end - p >= 5 && std::memcmp(p, "false", 5) == 0) { p += 5; return true; }
    if (end - p >= 4 && std::memcmp(p, "null", 4) == 0) { p += 4; return true; }
    return false;
  }
};

struct Callbacks {
  void* user;
  void (*send)(void* user, const char* json);
  void (*saveKey)(void* user, const char* key);
  void (*onLight)(void* user, uint8_t r, uint8_t g, uint8_t b);
  void (*onCode)(void* user, const char* code);
  void (*onDenied)(void* user, const char* reason, const char* words);
  void (*onWelcome)(void* user, const char* mode);
};

class StripLink {
public:
  explicit StripLink(const Callbacks& cb, const char* name = "ESP32 LED strip")
      : cb_(cb),
        connected_(false),
        retryAllowed_(false),
        deniedOnSocket_(false),
        backoffStep_(0),
        keyDeniedCount_(0),
        lit_(false),
        nextRetryAtMs_(0),
        lastFeedAtMs_(0) {
    key_[0] = '\0';
    name_[0] = '\0';
    copyStr(name_, sizeof(name_), name);
  }

  void setStoredKey(const char* key) {
    if (isValidDeviceKey(key)) copyStr(key_, sizeof(key_), key);
    else key_[0] = '\0';
  }

  const char* key() const { return key_; }
  bool connected() const { return connected_; }
  bool retryAllowed() const { return retryAllowed_; }

  bool shouldReconnect(uint32_t nowMs) const {
    return retryAllowed_ && static_cast<int32_t>(nowMs - nextRetryAtMs_) >= 0;
  }

  uint32_t retryDelayRemainingMs(uint32_t nowMs) const {
    if (!retryAllowed_) return 0;
    const int32_t diff = static_cast<int32_t>(nextRetryAtMs_ - nowMs);
    return diff > 0 ? static_cast<uint32_t>(diff) : 0;
  }

  // Call after the WebSocket opens. Pass nullptr/"" when no key is kept.
  void onOpen(const char* keyOrNull, uint32_t nowMs) {
    (void)nowMs;
    if (keyOrNull && keyOrNull[0] != '\0') copyStr(key_, sizeof(key_), keyOrNull);
    else key_[0] = '\0';
    connected_ = false;
    deniedOnSocket_ = false;
    retryAllowed_ = false;

    char tx[kTxBufSize];
    int n = 0;
    if (key_[0] != '\0') {
      n = std::snprintf(
          tx, sizeof(tx),
          "{\"type\":\"hello\",\"role\":\"device\",\"v\":1,\"name\":\"%s\",\"wants\":\"listen\",\"key\":\"%s\"}",
          name_, key_);
    } else {
      n = std::snprintf(
          tx, sizeof(tx),
          "{\"type\":\"hello\",\"role\":\"device\",\"v\":1,\"name\":\"%s\",\"wants\":\"listen\",\"pair\":true}",
          name_);
    }
    if (n > 0 && static_cast<size_t>(n) < sizeof(tx) && cb_.send) {
      cb_.send(cb_.user, tx);
    }
  }

  // Call when the WebSocket closes or fails to connect.
  void onClosed(uint32_t nowMs) {
    connected_ = false;
    if (deniedOnSocket_) {
      deniedOnSocket_ = false;
      return;
    }
    retryAllowed_ = true;
    nextRetryAtMs_ = nowMs + nextBackoffMs();
  }

  // Call often, connected or not: this is what turns the light off when the
  // show has gone quiet.
  void onTick(uint32_t nowMs) {
    if (!lit_ || static_cast<int32_t>(nowMs - lastFeedAtMs_) < static_cast<int32_t>(kDarkAfterMs)) return;
    lit_ = false;
    if (cb_.onLight) cb_.onLight(cb_.user, 0, 0, 0);
  }

  void onMessage(const char* msg, size_t len, uint32_t nowMs) {
    // Drop messages longer than our fixed buffer instead of parsing a cut copy.
    if (!msg || len == 0 || len >= kRxBufSize) return;

    Cursor c{msg, msg + len};
    if (!c.consume('{')) return;

    char type[32] = {0};
    char code[kCodeBufSize] = {0};
    char newKey[kKeyBufSize] = {0};
    char mode[24] = {0};
    char reason[32] = {0};
    char words[kWordsBufSize] = {0};
    double retryMsVal = 0.0;
    bool hasRetryMs = false;
    bool hasColour = false;
    bool hasRed = false, hasGreen = false, hasBlue = false, hasMaster = false;
    double red = 0.0, green = 0.0, blue = 0.0, master = 0.0;

    c.skipWs();
    if (c.p < c.end && *c.p == '}') return;

    char field[32];
    for (;;) {
      // A name longer than this buffer is one this gadget does not know. It is cut
      // short, never refused: refusing it would lose the whole message, and the
      // link says to ignore a field you do not know, not the message it came in.
      if (!c.parseDisplayString(field, sizeof(field))) return;
      if (!c.consume(':')) return;

      if (std::strcmp(field, "type") == 0) {
        if (!c.parseString(type, sizeof(type))) return;
      } else if (std::strcmp(field, "code") == 0) {
        if (!c.parseString(code, sizeof(code))) return;
      } else if (std::strcmp(field, "key") == 0) {
        if (!c.parseString(newKey, sizeof(newKey))) return;
      } else if (std::strcmp(field, "mode") == 0) {
        if (!c.parseDisplayString(mode, sizeof(mode))) return;
      } else if (std::strcmp(field, "reason") == 0) {
        if (!c.parseDisplayString(reason, sizeof(reason))) return;
      } else if (std::strcmp(field, "words") == 0) {
        if (!c.parseDisplayString(words, sizeof(words))) return;
      } else if (std::strcmp(field, "retryMs") == 0) {
        if (!c.parseNumber(&retryMsVal)) return;
        hasRetryMs = true;
      } else if (std::strcmp(field, "master") == 0) {
        if (!c.parseNumber(&master)) return;
        hasMaster = true;
      } else if (std::strcmp(field, "colour") == 0) {
        if (!parseColour(c, &red, &green, &blue, &hasRed, &hasGreen, &hasBlue)) return;
        hasColour = true;
      } else {
        if (!c.skipValue(1)) return;
      }

      c.skipWs();
      if (c.p < c.end && *c.p == ',') { ++c.p; continue; }
      if (c.p < c.end && *c.p == '}') { ++c.p; break; }
      return;
    }
    c.skipWs();
    if (c.p != c.end) return;

    if (std::strcmp(type, "device-code") == 0) {
      if (code[0] != '\0' && cb_.onCode) cb_.onCode(cb_.user, code);
    } else if (std::strcmp(type, "device-key") == 0) {
      if (isValidDeviceKey(newKey)) {
        copyStr(key_, sizeof(key_), newKey);
        if (cb_.saveKey) cb_.saveKey(cb_.user, key_);
      }
    } else if (std::strcmp(type, "welcome") == 0) {
      connected_ = true;
      retryAllowed_ = false;
      backoffStep_ = 0;
      keyDeniedCount_ = 0;
      if (cb_.onWelcome) cb_.onWelcome(cb_.user, mode[0] ? mode : "listen");
    } else if (std::strcmp(type, "mode") == 0) {
      if (cb_.onWelcome && mode[0] != '\0') cb_.onWelcome(cb_.user, mode);
    } else if (std::strcmp(type, "feed") == 0) {
      if (hasColour && hasRed && hasGreen && hasBlue && hasMaster && cb_.onLight) {
        lit_ = true;
        lastFeedAtMs_ = nowMs;
        cb_.onLight(cb_.user, toChannel(red, master), toChannel(green, master), toChannel(blue, master));
      }
    } else if (std::strcmp(type, "denied") == 0) {
      handleDenied(reason, words, hasRetryMs ? retryMsVal : 0.0, nowMs);
    }
    // Unknown message types are ignored per protocol v1.
  }

private:
  static bool parseColour(Cursor& c, double* red, double* green, double* blue,
                          bool* hasRed, bool* hasGreen, bool* hasBlue) {
    if (!c.consume('{')) return false;
    c.skipWs();
    if (c.p < c.end && *c.p == '}') { ++c.p; return true; }
    char sub[24];
    for (;;) {
      if (!c.parseDisplayString(sub, sizeof(sub))) return false;
      if (!c.consume(':')) return false;
      if (std::strcmp(sub, "red") == 0) {
        if (!c.parseNumber(red)) return false;
        *hasRed = true;
      } else if (std::strcmp(sub, "green") == 0) {
        if (!c.parseNumber(green)) return false;
        *hasGreen = true;
      } else if (std::strcmp(sub, "blue") == 0) {
        if (!c.parseNumber(blue)) return false;
        *hasBlue = true;
      } else {
        if (!c.skipValue(2)) return false;
      }
      c.skipWs();
      if (c.p < c.end && *c.p == ',') { ++c.p; continue; }
      if (c.p < c.end && *c.p == '}') { ++c.p; return true; }
      return false;
    }
  }

  uint32_t nextBackoffMs() {
    static const uint32_t kSchedule[3] = {5000u, 10000u, 30000u};
    const uint32_t ms = kSchedule[backoffStep_ < 3 ? backoffStep_ : 2];
    if (backoffStep_ < 2) ++backoffStep_;
    return ms;
  }

  void handleDenied(const char* reason, const char* words, double retryMsVal, uint32_t nowMs) {
    connected_ = false;
    deniedOnSocket_ = true;
    if (cb_.onDenied) cb_.onDenied(cb_.user, reason, words);

    if (std::strcmp(reason, "key") == 0) {
      // Forgotten or invalid key: clear it and pair again.
      key_[0] = '\0';
      if (cb_.saveKey) cb_.saveKey(cb_.user, "");
      ++keyDeniedCount_;
      retryAllowed_ = true;
      nextRetryAtMs_ = nowMs + (keyDeniedCount_ == 1 ? 250u : nextBackoffMs());
      return;
    }

    if (std::strcmp(reason, "off") == 0 ||
        std::strcmp(reason, "locked") == 0 ||
        std::strcmp(reason, "busy") == 0) {
      uint32_t wait = nextBackoffMs();
      if (retryMsVal > 0.0 && retryMsVal < 3600000.0) {
        const uint32_t asked = static_cast<uint32_t>(retryMsVal);
        if (asked > wait) wait = asked;
      }
      retryAllowed_ = true;
      nextRetryAtMs_ = nowMs + wait;
      return;
    }

    // version, licence, refused, expired, full, hello: wait for a person.
    retryAllowed_ = false;
  }

  Callbacks cb_;
  char key_[kKeyBufSize];
  char name_[48];
  bool connected_;
  bool retryAllowed_;
  bool deniedOnSocket_;
  uint8_t backoffStep_;
  uint8_t keyDeniedCount_;
  bool lit_;
  uint32_t nextRetryAtMs_;
  uint32_t lastFeedAtMs_;
};

}  // namespace cg_strip

#endif  // CHROMAGLASS_ESP32_STRIP_LINK_H
