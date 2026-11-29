/*
 * The Node-API binding over native/metal/CGMetalWall (PLAN 52-13a): what
 * desktop/metalWall.js calls. Nothing is decided here. It turns JavaScript
 * values into the library's calls and back, keeps the walls by a number, and
 * reads the IOSurfaceRef out of the Buffer Electron's offscreen `paint` hands
 * over. The Metal is all in the library, which knows nothing of Node, so a
 * native Mac shell links the same code.
 *
 * Node-API in plain C (`node_api.h`): it is ABI-stable across Node and
 * Electron, so nothing is fetched to build it.
 */
#import "CGMetalWall.h"

#include <node_api.h>

static NSMutableDictionary *walls() {
  static NSMutableDictionary *all = nil;
  if (!all) all = [NSMutableDictionary dictionary];
  return all;
}
static int nextWall = 1;

static napi_value undefined(napi_env env) { napi_value v; napi_get_undefined(env, &v); return v; }
static napi_value boolean(napi_env env, bool b) { napi_value v; napi_get_boolean(env, b, &v); return v; }
static napi_value number(napi_env env, double n) { napi_value v; napi_create_double(env, n, &v); return v; }
static napi_value string(napi_env env, NSString *s) { napi_value v; napi_create_string_utf8(env, s.UTF8String, NAPI_AUTO_LENGTH, &v); return v; }

static bool numberOf(napi_env env, napi_value object, const char *name, double *out) {
  bool has = false;
  napi_value v;
  napi_valuetype type;
  if (napi_has_named_property(env, object, name, &has) != napi_ok || !has) return false;
  if (napi_get_named_property(env, object, name, &v) != napi_ok || napi_typeof(env, v, &type) != napi_ok || type != napi_number) return false;
  return napi_get_value_double(env, v, out) == napi_ok;
}
static CGWallMode modeOf(napi_env env, napi_value v) {
  char text[16] = {0};
  size_t length = 0;
  napi_valuetype type;
  if (napi_typeof(env, v, &type) != napi_ok || type != napi_string) return CGWallModeMetalFX;
  napi_get_value_string_utf8(env, v, text, sizeof(text), &length);
  return strcmp(text, "bilinear") == 0 ? CGWallModeBilinear : CGWallModeMetalFX;
}
static napi_value objectOf(napi_env env, NSDictionary *dictionary) {
  napi_value object;
  napi_create_object(env, &object);
  for (NSString *key in dictionary) {
    id value = dictionary[key];
    napi_value v = undefined(env);
    if ([value isKindOfClass:NSString.class]) v = string(env, value);
    else if ([value isKindOfClass:NSNumber.class]) v = number(env, [value doubleValue]);
    else if ([value isKindOfClass:NSData.class]) {
      void *copy = NULL;
      napi_create_buffer_copy(env, [value length], [value bytes], &copy, &v);
    }
    napi_set_named_property(env, object, key.UTF8String, v);
  }
  return object;
}

API_AVAILABLE(macos(14.0))
static CGMetalWall *wallOf(napi_env env, napi_value v) {
  double id = 0;
  if (napi_get_value_double(env, v, &id) != napi_ok) return nil;
  return walls()[@((int)id)];
}

/* supported() → { metal, metalfx, displayLink, device } */
static napi_value Supported(napi_env env, napi_callback_info info) {
  (void)info;
  NSDictionary *s = CGMetalWallSupported();
  napi_value object;
  napi_create_object(env, &object);
  for (NSString *key in @[@"metal", @"metalfx", @"displayLink"]) napi_set_named_property(env, object, key.UTF8String, boolean(env, [s[key] boolValue]));
  napi_set_named_property(env, object, "device", string(env, s[@"device"]));
  return object;
}

/* open({ displayId, mode, windowed: { x, y, width, height } }) → the wall's id, or 0 */
static napi_value Open(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (@available(macOS 14.0, *)) {
    @autoreleasepool {
      double displayId = 0;
      CGWallMode mode = CGWallModeMetalFX;
      NSRect rect = NSZeroRect;
      BOOL windowed = NO;
      NSScreen *screen = NSScreen.mainScreen;
      if (argc >= 1) {
        numberOf(env, argv[0], "displayId", &displayId);
        napi_value m;
        if (napi_get_named_property(env, argv[0], "mode", &m) == napi_ok) mode = modeOf(env, m);
        for (NSScreen *candidate in NSScreen.screens) {
          if ([candidate.deviceDescription[@"NSScreenNumber"] unsignedIntValue] == (unsigned)displayId) screen = candidate;
        }
        napi_value w;
        napi_valuetype type;
        if (napi_get_named_property(env, argv[0], "windowed", &w) == napi_ok && napi_typeof(env, w, &type) == napi_ok && type == napi_object) {
          double x = 0, y = 0, width = 0, height = 0;
          if (numberOf(env, w, "width", &width) && numberOf(env, w, "height", &height) && width >= 1 && height >= 1) {
            numberOf(env, w, "x", &x);
            numberOf(env, w, "y", &y);
            // The caller counts from the screen's top left, as Electron does; Cocoa counts from its bottom left.
            NSRect s = screen.frame;
            rect = NSMakeRect(s.origin.x + x, s.origin.y + s.size.height - y - height, width, height);
            windowed = YES;
          }
        }
      }
      if (!screen) return number(env, 0);
      CGMetalWall *wall = [CGMetalWall wallOnScreen:screen windowedRect:rect windowed:windowed mode:mode];
      if (!wall) return number(env, 0);
      int id = nextWall++;
      walls()[@(id)] = wall;
      return number(env, id);
    }
  }
  return number(env, 0);
}

/* present(id, ioSurface, visibleWidth, visibleHeight) → the frame's number, or 0 */
static napi_value Present(napi_env env, napi_callback_info info) {
  size_t argc = 4;
  napi_value argv[4];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 2) return number(env, 0);
  if (@available(macOS 14.0, *)) {
    CGMetalWall *wall = wallOf(env, argv[0]);
    void *data = NULL;
    size_t length = 0;
    bool isBuffer = false;
    if (!wall || napi_is_buffer(env, argv[1], &isBuffer) != napi_ok || !isBuffer) return number(env, 0);
    if (napi_get_buffer_info(env, argv[1], &data, &length) != napi_ok || !data || length < sizeof(uintptr_t)) return number(env, 0);
    // Electron's handle is the IOSurfaceRef itself, as the bytes of a pointer in this process.
    uintptr_t raw = 0;
    memcpy(&raw, data, sizeof(raw));
    IOSurfaceRef surface = (IOSurfaceRef)raw;
    if (!surface || CFGetTypeID(surface) != IOSurfaceGetTypeID()) return number(env, 0);
    if (IOSurfaceGetPixelFormat(surface) != 'BGRA') return number(env, 0);
    double vw = 0, vh = 0;
    if (argc >= 4) { napi_get_value_double(env, argv[2], &vw); napi_get_value_double(env, argv[3], &vh); }
    return number(env, [wall pushSurface:surface visibleWidth:(int)vw visibleHeight:(int)vh]);
  }
  return number(env, 0);
}

/* busy(id) → the numbers of the frames still pending or on the GPU */
static napi_value Busy(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  napi_value list;
  napi_create_array(env, &list);
  if (argc < 1) return list;
  if (@available(macOS 14.0, *)) {
    CGMetalWall *wall = wallOf(env, argv[0]);
    if (!wall) return list;
    NSArray<NSNumber *> *seqs = [wall busy];
    for (uint32_t i = 0; i < seqs.count; i++) napi_set_element(env, list, i, number(env, seqs[i].doubleValue));
  }
  return list;
}

/* mode(id, 'metalfx' | 'bilinear') */
static napi_value Mode(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 2) return boolean(env, false);
  if (@available(macOS 14.0, *)) {
    CGMetalWall *wall = wallOf(env, argv[0]);
    if (!wall) return boolean(env, false);
    wall.mode = modeOf(env, argv[1]);
    return boolean(env, true);
  }
  return boolean(env, false);
}

/* state(id, reset?) → the counts and the times since the last reset */
static napi_value State(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 1) return undefined(env);
  if (@available(macOS 14.0, *)) {
    CGMetalWall *wall = wallOf(env, argv[0]);
    if (!wall) return undefined(env);
    bool reset = false;
    if (argc >= 2) napi_get_value_bool(env, argv[1], &reset);
    return objectOf(env, [wall stateAndReset:reset]);
  }
  return undefined(env);
}

/* snapshot(id) → null until the next frame has been drawn, then { data (BGRA), width, height } */
static napi_value Snapshot(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  napi_value null;
  napi_get_null(env, &null);
  if (argc < 1) return null;
  if (@available(macOS 14.0, *)) {
    CGMetalWall *wall = wallOf(env, argv[0]);
    NSDictionary *still = wall ? [wall snapshot] : nil;
    return still ? objectOf(env, still) : null;
  }
  return null;
}

/* close(id) */
static napi_value Close(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 1) return boolean(env, false);
  if (@available(macOS 14.0, *)) {
    double id = 0;
    if (napi_get_value_double(env, argv[0], &id) != napi_ok) return boolean(env, false);
    CGMetalWall *wall = walls()[@((int)id)];
    if (!wall) return boolean(env, false);
    [wall close];
    [walls() removeObjectForKey:@((int)id)];
    return boolean(env, true);
  }
  return boolean(env, false);
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor props[] = {
    {"supported", NULL, Supported, NULL, NULL, NULL, napi_default, NULL},
    {"open", NULL, Open, NULL, NULL, NULL, napi_default, NULL},
    {"present", NULL, Present, NULL, NULL, NULL, napi_default, NULL},
    {"busy", NULL, Busy, NULL, NULL, NULL, napi_default, NULL},
    {"mode", NULL, Mode, NULL, NULL, NULL, napi_default, NULL},
    {"state", NULL, State, NULL, NULL, NULL, napi_default, NULL},
    {"snapshot", NULL, Snapshot, NULL, NULL, NULL, napi_default, NULL},
    {"close", NULL, Close, NULL, NULL, NULL, napi_default, NULL},
  };
  napi_define_properties(env, exports, sizeof(props) / sizeof(props[0]), props);
  return exports;
}

NAPI_MODULE(metalwall, Init)
