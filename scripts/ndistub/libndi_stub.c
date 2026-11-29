/*
 * A stand-in libndi for `npm run ndiout` (PLAN.md 13.3), built by that check
 * with the machine's C compiler, never shipped. NDI® is a registered trademark
 * of Vizrt NDI AB (https://ndi.video/).
 *
 * It exports the calls desktop/libndi.js binds, with the structs laid out as
 * NDI's published API lays them out, and remembers what it was handed, so the
 * check can ask (stub_*) whether the frame arrived as sent: its size, layout,
 * rate, and a checksum of every byte the pointer reaches. A binding that put
 * a field in the wrong place, or passed a pointer to the wrong memory, reads
 * back wrong here, which a check that only counted its own sends would not see.
 */
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

typedef struct { const char *p_ndi_name; const char *p_groups; bool clock_video, clock_audio; } send_create_t;
typedef struct {
  int xres, yres; uint32_t FourCC; int frame_rate_N, frame_rate_D; float picture_aspect_ratio;
  int frame_format_type; int64_t timecode; uint8_t *p_data; int line_stride_in_bytes;
  const char *p_metadata; int64_t timestamp;
} video_frame_t;
typedef struct { const char *p_ndi_name; const char *p_url_address; } source_t;

static char name[256];
static source_t source = { name, "127.0.0.1:5961" };
static int created, destroyed, sent, sleep_ms, connections_n;
static video_frame_t last;
static uint64_t last_sum;
static uint32_t last_first;

bool NDIlib_initialize(void) { return true; }
const char *NDIlib_version(void) { return "stand-in libndi for the checks"; }
void *NDIlib_send_create(const send_create_t *p) {
  if (!p || !p->p_ndi_name || p->clock_video) return NULL; /* the app never asks NDI to clock the plate */
  strncpy(name, "STUB (", sizeof name - 1);
  strncat(name, p->p_ndi_name, sizeof name - strlen(name) - 2);
  strcat(name, ")");
  created += 1;
  return &source;
}
void NDIlib_send_destroy(void *inst) { if (inst == &source) destroyed += 1; }
static void take(const video_frame_t *f) {
  if (sleep_ms) { struct timespec t = { 0, sleep_ms * 1000000L }; nanosleep(&t, NULL); }
  last = *f;
  uint64_t sum = 0;
  for (int y = 0; y < f->yres; y++) {
    const uint8_t *row = f->p_data + (size_t)y * f->line_stride_in_bytes;
    for (int x = 0; x < f->xres * 4; x++) sum = sum * 31 + row[x];
  }
  last_sum = sum;
  memcpy(&last_first, f->p_data, 4);
  sent += 1;
}
void NDIlib_send_send_video_v2(void *inst, const video_frame_t *f) { if (inst == &source && f) take(f); }
void NDIlib_send_send_video_async_v2(void *inst, const video_frame_t *f) { if (inst == &source && f) take(f); }
int NDIlib_send_get_no_connections(void *inst, uint32_t timeout_ms) { (void)timeout_ms; return inst == &source ? connections_n : 0; }
const source_t *NDIlib_send_get_source_name(void *inst) { return inst == &source ? &source : NULL; }

/* The check's side. */
void stub_set(int sleep, int conns) { sleep_ms = sleep; connections_n = conns; }
int stub_count(int which) { return which == 0 ? created : which == 1 ? destroyed : sent; }
const video_frame_t *stub_last(void) { return &last; }
uint64_t stub_sum(void) { return last_sum; }
uint32_t stub_first(void) { return last_first; }
