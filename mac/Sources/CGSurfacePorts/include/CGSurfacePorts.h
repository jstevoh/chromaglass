// A plate surface handed from the Mac app to its helper as a mach port, not looked
// up by a number anyone can guess (PLAN 13-native-6a-1).
//
// What was there: the app made every surface the helper draws into with
// kIOSurfaceIsGlobal and sent the helper the surface's ID in a JSON line; the helper's
// dawn.node called IOSurfaceLookup(id). A global surface can be looked up by any task
// on the machine that tries small numbers, which is why Apple calls the flag
// deprecated: the plate, and a film's frames, were readable and writable by every
// program the owner runs. It works, so it shipped first (13-native-6a), with this
// file owed.
//
// What this is: the smallest channel that carries a port right between two
// processes that share nothing but a pipe. The app checks a name in with the
// bootstrap server (bootstrap_check_in, what Chromium's MachPortRendezvous does on
// macOS) and tells the helper the name in its environment. The helper looks the name
// up, sends one small message that says which surface it wants (the same ID the JSON
// line named, now only a name), and gets back either a send right made by
// IOSurfaceCreateMachPort, which IOSurfaceLookupFromMachPort turns into the surface,
// or a refusal. A surface that is not global can be reached no other way from another
// process, so the flag comes off.
//
// Why a request and an answer and not the ports pushed ahead of the JSON line: a
// port sent in a message nobody receives keeps its surface alive (a 4K half-float
// surface is about 66 MB), and the helper may be slow to start, be reopened, or die
// with messages still queued. Asking when the JSON line arrives means a right exists
// only while somebody is waiting for it, and the app keeps no table of ports: it
// answers from whatever the number finds in its own process at that moment.
//
// Why the client is `static inline` in this header: the helper's half is compiled
// into dawn.node by Dawn's own CMake build (mac/dawn/build.sh), which only copies
// files beside Dawn's node binding. A header needs no line in that build; a second
// source file would. The server and the two-process check are in CGSurfacePorts.c,
// which only the app links. Define CG_SURFACE_PORTS_CLIENT_ONLY before including this
// file to get the client alone (no blocks, no dispatch), which is what C++ in
// dawn.node wants.
//
// Everything here is Apple's; on another system the header is empty, so the Swift
// package still resolves where only its core is built.

#ifndef CG_SURFACE_PORTS_H
#define CG_SURFACE_PORTS_H

#if defined(__APPLE__)

#include <stdint.h>
#include <string.h>
#include <sys/types.h>
#include <mach/mach.h>
#include <servers/bootstrap.h>
#include <IOSurface/IOSurfaceRef.h>

#ifdef __cplusplus
extern "C" {
#endif

#pragma clang assume_nonnull begin

// The three messages. The IDs are four letters ("CGS1" and so on) so a stray
// message from some other sender is told apart at once.
#define CG_SURFACE_PORTS_ASK 0x43475331
#define CG_SURFACE_PORTS_GIVE 0x43475332
#define CG_SURFACE_PORTS_NONE 0x43475333

// Mach messages are laid out on four-byte boundaries whatever the compiler's
// default, so the structs say so (as <mach/message.h>'s own do).
#pragma pack(push, 4)
typedef struct {
    mach_msg_header_t header;
    uint32_t surface;  // the IOSurfaceID the JSON line named
} CGSurfacePortsAsk;

typedef struct {
    mach_msg_header_t header;
    mach_msg_body_t body;
    mach_msg_port_descriptor_t surface;  // a send right from IOSurfaceCreateMachPort
} CGSurfacePortsGive;
#pragma pack(pop)

// Why a lookup gave nothing, for the error the helper prints. `kernel` (when asked
// for) carries the mach or bootstrap return beside it.
enum {
    CG_SURFACE_PORTS_OK = 0,
    CG_SURFACE_PORTS_NO_SERVICE = 1,   // the name is not checked in (the app is gone, or the name is wrong)
    CG_SURFACE_PORTS_NO_ANSWER = 2,    // the message was not sent or not answered in time
    CG_SURFACE_PORTS_REFUSED = 3,      // not the app's helper asking, or the ID finds no surface there
    CG_SURFACE_PORTS_MALFORMED = 4,    // an answer that is neither a surface nor a refusal
    CG_SURFACE_PORTS_NO_SURFACE = 5,   // a port arrived and IOSurface made nothing of it
    CG_SURFACE_PORTS_NO_PORT = 6       // this process could not make a port to be answered on
};

static inline const char *CGSurfacePortsWhy(int why) {
    switch (why) {
        case CG_SURFACE_PORTS_OK: return "ok";
        case CG_SURFACE_PORTS_NO_SERVICE: return "the app's surface service is not there";
        case CG_SURFACE_PORTS_NO_ANSWER: return "the app did not answer";
        case CG_SURFACE_PORTS_REFUSED: return "the app has no such surface for this asker";
        case CG_SURFACE_PORTS_MALFORMED: return "the answer was not a surface";
        case CG_SURFACE_PORTS_NO_SURFACE: return "the port that came is not a surface's";
        case CG_SURFACE_PORTS_NO_PORT: return "no port to be answered on";
        default: return "unknown";
    }
}

// The helper's half: ask the service checked in as `service` for the surface the
// app calls `surfaceID`, waiting at most `timeoutMs` for the message to be taken and
// as long again for the answer. Returns the surface, retained (the caller releases
// it), or NULL with the reason in `why`.
//
// One mach_msg call sends and receives: the reply port is a receive right made for
// this one question, sent as a send-once right, so the answer can come from nobody
// but the task that received the question, and a server that drops the question
// without answering makes the kernel answer for it (a send-once notification, read
// here as "no answer") rather than leave the helper waiting out its timeout.
//
// Rights are counted by hand: the looked-up send right to the service and the reply
// port's receive right are given back on every path; the surface's send right is
// given back once IOSurfaceLookupFromMachPort has taken its own reference; an answer
// of an unexpected shape is destroyed whole, so a port inside it is not leaked.
//
// A send that times out is not tidied further than this: the helper asks one
// question at a time, so the service's queue cannot be full of its own questions,
// and the open fails loudly straight after.
CF_RETURNS_RETAINED static inline IOSurfaceRef _Nullable CGSurfacePortsLookup(const char *service, uint32_t surfaceID,
                                                                              uint32_t timeoutMs, int *_Nullable why,
                                                                              int *_Nullable kernel) {
    int reason = CG_SURFACE_PORTS_OK;
    IOSurfaceRef found = NULL;
    mach_port_t server = MACH_PORT_NULL;
    mach_port_t reply = MACH_PORT_NULL;
    kern_return_t kr = bootstrap_look_up(bootstrap_port, service, &server);
    if (kr != KERN_SUCCESS || !MACH_PORT_VALID(server)) {
        reason = CG_SURFACE_PORTS_NO_SERVICE;
        server = MACH_PORT_NULL;
    } else {
        kern_return_t made = mach_port_allocate(mach_task_self(), MACH_PORT_RIGHT_RECEIVE, &reply);
        if (made != KERN_SUCCESS) {
            kr = made;
            reason = CG_SURFACE_PORTS_NO_PORT;
            reply = MACH_PORT_NULL;
        }
    }
    if (reason == CG_SURFACE_PORTS_OK) {
        // The question and the answer share one buffer, as mach_msg wants: the answer
        // is the larger, and the kernel appends a trailer to what it delivers.
        union {
            CGSurfacePortsAsk ask;
            struct {
                CGSurfacePortsGive give;
                mach_msg_max_trailer_t trailer;
            } answer;
        } m;
        memset(&m, 0, sizeof(m));
        m.ask.header.msgh_bits = MACH_MSGH_BITS(MACH_MSG_TYPE_COPY_SEND, MACH_MSG_TYPE_MAKE_SEND_ONCE);
        m.ask.header.msgh_size = (mach_msg_size_t)sizeof(CGSurfacePortsAsk);
        m.ask.header.msgh_remote_port = server;
        m.ask.header.msgh_local_port = reply;
        m.ask.header.msgh_id = CG_SURFACE_PORTS_ASK;
        m.ask.surface = surfaceID;
        kr = mach_msg(&m.ask.header, MACH_SEND_MSG | MACH_RCV_MSG | MACH_SEND_TIMEOUT | MACH_RCV_TIMEOUT,
                      (mach_msg_size_t)sizeof(CGSurfacePortsAsk), (mach_msg_size_t)sizeof(m), reply, timeoutMs, MACH_PORT_NULL);
        if (kr != KERN_SUCCESS) {
            reason = CG_SURFACE_PORTS_NO_ANSWER;
        } else {
            const mach_msg_header_t *h = &m.answer.give.header;
            const int complex = (h->msgh_bits & MACH_MSGH_BITS_COMPLEX) != 0;
            if (h->msgh_id == CG_SURFACE_PORTS_GIVE && complex && h->msgh_size >= sizeof(CGSurfacePortsGive) &&
                m.answer.give.body.msgh_descriptor_count == 1 && m.answer.give.surface.type == MACH_MSG_PORT_DESCRIPTOR &&
                MACH_PORT_VALID(m.answer.give.surface.name)) {
                mach_port_t port = m.answer.give.surface.name;
                found = IOSurfaceLookupFromMachPort(port);
                mach_port_deallocate(mach_task_self(), port);
                if (found == NULL) {
                    reason = CG_SURFACE_PORTS_NO_SURFACE;
                }
            } else if (h->msgh_id == CG_SURFACE_PORTS_NONE && !complex) {
                reason = CG_SURFACE_PORTS_REFUSED;
            } else if (!complex) {
                // The kernel's word that the question was dropped unanswered, or a
                // stranger's plain message: nothing in it to give back.
                reason = h->msgh_id == MACH_NOTIFY_SEND_ONCE ? CG_SURFACE_PORTS_NO_ANSWER : CG_SURFACE_PORTS_MALFORMED;
            } else {
                mach_msg_destroy(&m.answer.give.header);
                reason = CG_SURFACE_PORTS_MALFORMED;
            }
        }
    }
    if (reply != MACH_PORT_NULL) {
        mach_port_mod_refs(mach_task_self(), reply, MACH_PORT_RIGHT_RECEIVE, -1);
    }
    if (server != MACH_PORT_NULL) {
        mach_port_deallocate(mach_task_self(), server);
    }
    if (why != NULL) {
        *why = reason;
    }
    if (kernel != NULL) {
        *kernel = (int)kr;
    }
    return found;
}

#pragma clang assume_nonnull end

#ifndef CG_SURFACE_PORTS_CLIENT_ONLY

#include <dispatch/dispatch.h>

#pragma clang assume_nonnull begin

// The app's half (CGSurfacePorts.c).
//
// `answer` is called on `queue` for each question, with the ID asked for and the
// process that asked (from the kernel's audit trailer on the message, so it cannot
// be forged by the asker). It returns a send right to give away, made by
// IOSurfaceCreateMachPort, or MACH_PORT_NULL to refuse. The right is consumed
// either way: moved to the asker, or released if the answer could not be sent.
typedef mach_port_t (^CGSurfacePortsAnswer)(uint32_t surfaceID, pid_t asker);

typedef struct CGSurfacePortsService CGSurfacePortsService;

// Check `name` in with the bootstrap server (at most 127 characters, and unique:
// a name already checked in by a live process is refused) and answer on `queue`
// until CGSurfacePortsStop. NULL with the bootstrap return in `kernel` when the
// name could not be checked in.
CGSurfacePortsService *_Nullable CGSurfacePortsServe(const char *name, dispatch_queue_t queue, CGSurfacePortsAnswer answer,
                                                     int *_Nullable kernel);

// Stop answering and give the name back. Questions already queued are dropped by
// the kernel when the receive right goes, which tells each asker "no answer".
void CGSurfacePortsStop(CGSurfacePortsService *service);

// The two-process known answer (`ChromaGlassNative --surface-ports-check`, read by
// `node scripts/macpack.mjs --check`): this process makes a surface that is not
// global, serves it, and starts its own executable again as the asker. Prints one
// line of JSON on stdout and returns 0 when every part held. CGSurfacePorts.c says
// what the parts are.
int CGSurfacePortsCheck(void);
// The asker's side of that check: `surfaceID` is the surface to get by port,
// `globalID` a second surface made global as the control for the lookup by ID.
// Its return is a set of bits the parent reads.
int CGSurfacePortsCheckChild(const char *service, uint32_t surfaceID, uint32_t globalID);

#pragma clang assume_nonnull end

#endif  // CG_SURFACE_PORTS_CLIENT_ONLY

#ifdef __cplusplus
}
#endif

#endif  // __APPLE__

#endif  // CG_SURFACE_PORTS_H
