// The app's half of the surface ports (PLAN 13-native-6a-1): the service that
// answers the helper's questions, and the two-process check that proves a surface
// crosses that way and no other. include/CGSurfacePorts.h says what the channel is
// and why it is shaped as a question and an answer; this file says how the service
// is kept safe and what the check holds.
//
// Plain C, so the package needs no Objective-C for it and the same header serves
// dawn.node's C++. Blocks and dispatch objects are therefore counted by hand
// (Block_copy, dispatch_release): there is no ARC here.

#if defined(__APPLE__)

#include "CGSurfacePorts.h"

#include <Block.h>
#include <CoreFoundation/CoreFoundation.h>
#include <bsm/libbsm.h>
#include <crt_externs.h>
#include <errno.h>
#include <mach-o/dyld.h>
#include <spawn.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

struct CGSurfacePortsService {
    mach_port_t port;
    dispatch_source_t source;
    CGSurfacePortsAnswer answer;
};

// One question, taken when the source says the port has one.
//
// The buffer is the question, some spare room, and the kernel's trailer. Without
// MACH_RCV_LARGE a message that does not fit is thrown away by the kernel, rights
// and all, so a sender cannot make the app hold something big; one that fits but is
// not our question (wrong id, wrong size, carrying ports or memory) is destroyed
// here, which gives back whatever it carried and tells its sender, through the
// reply right, that nothing is coming.
//
// Who asked comes from the audit trailer the kernel writes behind the message, not
// from anything in the message: the asker cannot choose it. The app compares it to
// the helper it started, so another program that learned the service's name (it is
// in the helper's environment, which the same user's programs can read) is refused.
static void CGSurfacePortsTake(CGSurfacePortsService *service) {
    struct {
        CGSurfacePortsAsk ask;
        uint8_t spare[64];
        mach_msg_max_trailer_t trailer;
    } in;
    memset(&in, 0, sizeof(in));
    kern_return_t kr = mach_msg(&in.ask.header,
                                MACH_RCV_MSG | MACH_RCV_TIMEOUT | MACH_RCV_TRAILER_TYPE(MACH_MSG_TRAILER_FORMAT_0) |
                                    MACH_RCV_TRAILER_ELEMENTS(MACH_RCV_TRAILER_AUDIT),
                                0, (mach_msg_size_t)sizeof(in), service->port, 0, MACH_PORT_NULL);
    if (kr != KERN_SUCCESS) {
        return;  // nothing waiting after all, or a message too large that the kernel dropped
    }
    const mach_msg_header_t *h = &in.ask.header;
    if (h->msgh_id != CG_SURFACE_PORTS_ASK || (h->msgh_bits & MACH_MSGH_BITS_COMPLEX) != 0 ||
        h->msgh_size != sizeof(CGSurfacePortsAsk) || !MACH_PORT_VALID(h->msgh_remote_port)) {
        mach_msg_destroy(&in.ask.header);
        return;
    }
    pid_t asker = -1;
    const mach_msg_audit_trailer_t *trailer =
        (const mach_msg_audit_trailer_t *)(const void *)((const uint8_t *)&in + round_msg(h->msgh_size));
    if (trailer->msgh_trailer_type == MACH_MSG_TRAILER_FORMAT_0 && trailer->msgh_trailer_size >= sizeof(mach_msg_audit_trailer_t)) {
        asker = audit_token_to_pid(trailer->msgh_audit);
    }
    mach_port_t right = service->answer(in.ask.surface, asker);

    // The answer goes to the right the asker sent with the question, by the
    // disposition it arrived with (a send-once right, used up by the answer). A send
    // to such a right never waits on a queue; the timeout is there so that no shape of
    // asker can hold the app's thread. A failed send destroys the message, so the
    // surface's right is not left in this task.
    CGSurfacePortsGive out;
    memset(&out, 0, sizeof(out));
    out.header.msgh_bits = MACH_MSGH_BITS(MACH_MSGH_BITS_REMOTE(h->msgh_bits), 0);
    out.header.msgh_remote_port = h->msgh_remote_port;
    out.header.msgh_local_port = MACH_PORT_NULL;
    if (MACH_PORT_VALID(right)) {
        out.header.msgh_bits |= MACH_MSGH_BITS_COMPLEX;
        out.header.msgh_size = (mach_msg_size_t)sizeof(CGSurfacePortsGive);
        out.header.msgh_id = CG_SURFACE_PORTS_GIVE;
        out.body.msgh_descriptor_count = 1;
        out.surface.name = right;
        out.surface.disposition = MACH_MSG_TYPE_MOVE_SEND;
        out.surface.type = MACH_MSG_PORT_DESCRIPTOR;
    } else {
        out.header.msgh_size = (mach_msg_size_t)sizeof(mach_msg_header_t);
        out.header.msgh_id = CG_SURFACE_PORTS_NONE;
    }
    kr = mach_msg(&out.header, MACH_SEND_MSG | MACH_SEND_TIMEOUT, out.header.msgh_size, 0, MACH_PORT_NULL, 100, MACH_PORT_NULL);
    if (kr != KERN_SUCCESS) {
        mach_msg_destroy(&out.header);
    }
}

CGSurfacePortsService *CGSurfacePortsServe(const char *name, dispatch_queue_t queue, CGSurfacePortsAnswer answer, int *kernel) {
    // bootstrap_check_in gives this task the receive right for `name`; launchd
    // takes the name back when that right goes, at CGSurfacePortsStop or when the app
    // dies, so a crashed app leaves no name behind for the next to trip on.
    mach_port_t port = MACH_PORT_NULL;
    kern_return_t kr = bootstrap_check_in(bootstrap_port, name, &port);
    if (kernel != NULL) {
        *kernel = (int)kr;
    }
    if (kr != KERN_SUCCESS || !MACH_PORT_VALID(port)) {
        return NULL;
    }
    CGSurfacePortsService *service = calloc(1, sizeof(CGSurfacePortsService));
    dispatch_source_t source = service == NULL ? NULL : dispatch_source_create(DISPATCH_SOURCE_TYPE_MACH_RECV, port, 0, queue);
    if (source == NULL) {
        mach_port_mod_refs(mach_task_self(), port, MACH_PORT_RIGHT_RECEIVE, -1);
        free(service);
        return NULL;
    }
    service->port = port;
    service->source = source;
    service->answer = Block_copy(answer);
    dispatch_source_set_event_handler(source, ^{
        CGSurfacePortsTake(service);
    });
    // Everything the service owns is let go in the cancel handler, which dispatch
    // runs on the queue after the last question in hand: nothing is freed under a
    // question being answered.
    dispatch_source_set_cancel_handler(source, ^{
        mach_port_mod_refs(mach_task_self(), service->port, MACH_PORT_RIGHT_RECEIVE, -1);
        Block_release(service->answer);
        free(service);
    });
    dispatch_resume(source);
    return service;
}

void CGSurfacePortsStop(CGSurfacePortsService *service) {
    dispatch_source_t source = service->source;  // read before the cancel handler can free the service
    dispatch_source_cancel(source);
    dispatch_release(source);
}

// ---------------------------------------------------------------------------
// The two-process check.
//
// What it must prove is the claim of the plan item: a surface that is NOT global
// reaches another process through this channel, and through nothing else. One
// process cannot prove that, because inside the process that made it a surface is
// found by its ID whatever the flag says. So the app starts its own executable a
// second time (`--surface-ports-child`) and the two play the app and the helper:
//
//   the parent makes surface P without kIOSurfaceIsGlobal and paints pattern A; makes
//   surface G with the flag (the control); serves P under a name of its own;
//   the child  1. looks P up by ID: must find nothing (the flag is what the old path
//                 leaned on, so without it the old path must fail);
//              2. looks G up by ID: must find it (so 1's nothing is the flag's doing,
//                 not a lookup that never works in this child);
//              3. asks the service for P: must get a surface of P's size and format
//                 carrying pattern A, and paints pattern B into it;
//              4. asks for an ID the parent does not hold: must be refused;
//              5. asks a name nobody checked in: must be told there is no service;
//   the parent then reads pattern B out of its own P (the child drew into the same
//   memory, not a copy), and holds that it was asked exactly twice, gave exactly
//   once, and that the kernel named the child it started as the asker both times.
//
// The child reports by its exit status (one bit per part that failed) and says why
// on stderr; the parent prints one line of JSON for `node scripts/macpack.mjs
// --check`, which runs this in the packed app. A pull request's Mac job packs with
// an ad hoc signature and without the hardened runtime (scripts/macpack.mjs, `sign`),
// so what that job proves is the channel: the name, the port, the refusals. Under
// the Developer ID signature and the hardened runtime the same line is first read
// by the release run's own `--check` (desktop.yml), on the app the owner is sent.
//
// What it does not run is the app's own answer: the block below is the check's, and
// PlateSurfacePorts.swift with DawnPlate's `ports` closure (which pid may ask, how a
// number becomes a surface) is read as text by scripts/surfaceportstest.mjs and runs
// only in the reading on the owner's Mac (docs/plan/needs/13-native-6a-1-ports-mbp.md).

enum {
    CHECK_WIDTH = 64,
    CHECK_HEIGHT = 48,
    CHECK_FORMAT = 0x42475241,  // 'BGRA'
    CHILD_FOUND_BY_ID = 1,
    CHILD_NO_PORT_SURFACE = 2,
    CHILD_WRONG_SHAPE = 4,
    CHILD_WRONG_PICTURE = 8,
    CHILD_ABSENT_NOT_REFUSED = 16,
    CHILD_MISSING_SERVICE_ANSWERED = 32,
    CHILD_CONTROL_NOT_FOUND = 64,
    CHILD_USAGE = 128
};

// Two pictures no cleared or copied surface carries by chance: every byte depends
// on where it is, and A and B differ in every pixel.
static void CheckPixel(int pattern, int x, int y, uint8_t out[4]) {
    if (pattern == 0) {
        out[0] = (uint8_t)(x * 3 + y);
        out[1] = (uint8_t)(x ^ y);
        out[2] = 0xA5;
    } else {
        out[0] = (uint8_t)(x + y * 5);
        out[1] = (uint8_t)(x * 7 - y);
        out[2] = 0x5A;
    }
    out[3] = 0xFF;
}

static void CheckPaint(IOSurfaceRef surface, int pattern) {
    IOSurfaceLock(surface, 0, NULL);
    uint8_t *base = IOSurfaceGetBaseAddress(surface);
    const size_t row = IOSurfaceGetBytesPerRow(surface);
    for (int y = 0; y < CHECK_HEIGHT; y++) {
        for (int x = 0; x < CHECK_WIDTH; x++) {
            CheckPixel(pattern, x, y, base + (size_t)y * row + (size_t)x * 4);
        }
    }
    IOSurfaceUnlock(surface, 0, NULL);
}

static int CheckCarries(IOSurfaceRef surface, int pattern) {
    int same = 1;
    IOSurfaceLock(surface, kIOSurfaceLockReadOnly, NULL);
    const uint8_t *base = IOSurfaceGetBaseAddress(surface);
    const size_t row = IOSurfaceGetBytesPerRow(surface);
    for (int y = 0; y < CHECK_HEIGHT && same; y++) {
        for (int x = 0; x < CHECK_WIDTH; x++) {
            uint8_t want[4];
            CheckPixel(pattern, x, y, want);
            if (memcmp(want, base + (size_t)y * row + (size_t)x * 4, 4) != 0) {
                same = 0;
                break;
            }
        }
    }
    IOSurfaceUnlock(surface, kIOSurfaceLockReadOnly, NULL);
    return same;
}

static void CheckPut(CFMutableDictionaryRef props, CFStringRef key, int32_t value) {
    CFNumberRef number = CFNumberCreate(kCFAllocatorDefault, kCFNumberSInt32Type, &value);
    CFDictionarySetValue(props, key, number);
    CFRelease(number);
}

static IOSurfaceRef CheckSurface(int global) {
    CFMutableDictionaryRef props =
        CFDictionaryCreateMutable(kCFAllocatorDefault, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    CheckPut(props, kIOSurfaceWidth, CHECK_WIDTH);
    CheckPut(props, kIOSurfaceHeight, CHECK_HEIGHT);
    CheckPut(props, kIOSurfaceBytesPerElement, 4);
    CheckPut(props, kIOSurfacePixelFormat, CHECK_FORMAT);
    // The plate says `kIOSurfaceIsGlobal: false` in so many words when its surfaces go
    // by port (DawnPlate.swift), it does not leave the key out. So the check's surface
    // says false too: what the child must fail to find by number is a surface made the
    // way the plate makes one, not one made a neighbouring way.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    CFDictionarySetValue(props, kIOSurfaceIsGlobal, global ? kCFBooleanTrue : kCFBooleanFalse);
#pragma clang diagnostic pop
    IOSurfaceRef surface = IOSurfaceCreate(props);
    CFRelease(props);
    return surface;
}

int CGSurfacePortsCheckChild(const char *service, uint32_t surfaceID, uint32_t globalID) {
    // The parent waits for this process with no clock of its own. A lookup that never
    // came back would hold it, and the Mac job with it, until the job's limit; SIGALRM's
    // default ends the child instead, and the parent reads a status that is no exit.
    alarm(30);
    int faults = 0;
    IOSurfaceRef byID = IOSurfaceLookup(surfaceID);
    if (byID != NULL) {
        faults |= CHILD_FOUND_BY_ID;
        fprintf(stderr, "surface %u was found by its ID from another process though it is not global\n", surfaceID);
        CFRelease(byID);
    }
    IOSurfaceRef control = IOSurfaceLookup(globalID);
    if (control == NULL) {
        faults |= CHILD_CONTROL_NOT_FOUND;
        fprintf(stderr, "the global control surface %u was not found by its ID\n", globalID);
    } else {
        CFRelease(control);
    }

    int why = 0;
    int kernel = 0;
    IOSurfaceRef surface = CGSurfacePortsLookup(service, surfaceID, 5000, &why, &kernel);
    if (surface == NULL) {
        faults |= CHILD_NO_PORT_SURFACE;
        fprintf(stderr, "no surface %u by port: %s (%d)\n", surfaceID, CGSurfacePortsWhy(why), kernel);
    } else {
        if (IOSurfaceGetWidth(surface) != (size_t)CHECK_WIDTH || IOSurfaceGetHeight(surface) != (size_t)CHECK_HEIGHT ||
            IOSurfaceGetPixelFormat(surface) != (OSType)CHECK_FORMAT) {
            faults |= CHILD_WRONG_SHAPE;
            fprintf(stderr, "the surface by port is %zu x %zu, format %#x\n", IOSurfaceGetWidth(surface),
                    IOSurfaceGetHeight(surface), (unsigned)IOSurfaceGetPixelFormat(surface));
        } else if (!CheckCarries(surface, 0)) {
            faults |= CHILD_WRONG_PICTURE;
            fprintf(stderr, "the surface by port does not carry the parent's picture\n");
        } else {
            CheckPaint(surface, 1);
        }
        CFRelease(surface);
    }

    // An ID the parent does not hold. It differs from both surfaces' IDs by
    // construction, whatever numbers the system handed out.
    uint32_t absent = surfaceID ^ 0x40000000u;
    if (absent == globalID) {
        absent ^= 0x20000000u;
    }
    IOSurfaceRef none = CGSurfacePortsLookup(service, absent, 5000, &why, &kernel);
    if (none != NULL || why != CG_SURFACE_PORTS_REFUSED) {
        faults |= CHILD_ABSENT_NOT_REFUSED;
        fprintf(stderr, "asking for a surface the parent does not hold gave: %s (%d)\n", CGSurfacePortsWhy(why), kernel);
        if (none != NULL) {
            CFRelease(none);
        }
    }

    char missing[160];
    snprintf(missing, sizeof(missing), "%.100s.absent", service);
    none = CGSurfacePortsLookup(missing, surfaceID, 1000, &why, &kernel);
    if (none != NULL || why != CG_SURFACE_PORTS_NO_SERVICE) {
        faults |= CHILD_MISSING_SERVICE_ANSWERED;
        fprintf(stderr, "asking a name nobody serves gave: %s (%d)\n", CGSurfacePortsWhy(why), kernel);
        if (none != NULL) {
            CFRelease(none);
        }
    }
    return faults;
}

int CGSurfacePortsCheck(void) {
    IOSurfaceRef surface = CheckSurface(0);
    IOSurfaceRef control = CheckSurface(1);
    if (surface == NULL || control == NULL) {
        printf("{\"surfacePorts\":{\"ok\":false,\"why\":\"no IOSurface could be made\"}}\n");
        return 1;
    }
    CheckPaint(surface, 0);
    const uint32_t surfaceID = IOSurfaceGetID(surface);
    const uint32_t controlID = IOSurfaceGetID(control);

    // The questions are answered on a queue of the check's own, so the parent's
    // thread is free to wait for the child. The counts are written only there and
    // read only after the queue has drained (dispatch_sync below). The answer notes
    // who asked and judges nothing: the child may ask before posix_spawn has told the
    // parent its pid, so the askers are compared with the child once it has ended.
    dispatch_queue_t queue = dispatch_queue_create("art.chromaglass.surfaceports.check", DISPATCH_QUEUE_SERIAL);
    __block int asks = 0;
    __block int gives = 0;
    __block int others = 0;
    __block pid_t first = -1;
    char name[128];
    snprintf(name, sizeof(name), "art.chromaglass.surfaceports.check.%d.%08x", (int)getpid(), arc4random());
    int kernel = 0;
    CGSurfacePortsService *service = CGSurfacePortsServe(
        name, queue,
        ^mach_port_t(uint32_t asked, pid_t asker) {
            if (asks == 0) {
                first = asker;
            } else if (asker != first) {
                others += 1;
            }
            asks += 1;
            if (asked != surfaceID) {
                return MACH_PORT_NULL;
            }
            gives += 1;
            return IOSurfaceCreateMachPort(surface);
        },
        &kernel);
    if (service == NULL) {
        printf("{\"surfacePorts\":{\"ok\":false,\"why\":\"the name could not be checked in\",\"kernel\":%d}}\n", kernel);
        return 1;
    }

    char path[4096];
    uint32_t size = (uint32_t)sizeof(path);
    char surfaceText[16];
    char controlText[16];
    snprintf(surfaceText, sizeof(surfaceText), "%u", surfaceID);
    snprintf(controlText, sizeof(controlText), "%u", controlID);
    int spawned = _NSGetExecutablePath(path, &size) == 0;
    int status = -1;
    pid_t child = 0;
    if (spawned) {
        char *const argv[] = {path, "--surface-ports-child", name, surfaceText, controlText, NULL};
        spawned = posix_spawn(&child, path, NULL, NULL, argv, *_NSGetEnviron()) == 0;
        if (spawned) {
            int waited = 0;
            pid_t done;
            do {
                done = waitpid(child, &waited, 0);
            } while (done == -1 && errno == EINTR);
            status = done == child && WIFEXITED(waited) ? WEXITSTATUS(waited) : -1;
        }
    }
    dispatch_sync(queue, ^{
    });
    CGSurfacePortsStop(service);
    dispatch_release(queue);

    IOSurfaceRef again = IOSurfaceLookup(surfaceID);  // in the process that made it the ID does find it
    const int local = again != NULL;
    if (again != NULL) {
        CFRelease(again);
    }
    const int drawn = CheckCarries(surface, 1);
    const int strangers = (asks > 0 && first != child) ? others + 1 : others;
    const int ok = spawned && status == 0 && asks == 2 && gives == 1 && strangers == 0 && drawn && local;
    printf("{\"surfacePorts\":{\"ok\":%s,\"spawned\":%s,\"child\":%d,\"asks\":%d,\"gives\":%d,\"strangers\":%d,"
           "\"drawn\":%s,\"local\":%s}}\n",
           ok ? "true" : "false", spawned ? "true" : "false", status, asks, gives, strangers, drawn ? "true" : "false",
           local ? "true" : "false");
    fflush(stdout);
    CFRelease(surface);
    CFRelease(control);
    return ok ? 0 : 1;
}

#endif  // __APPLE__
