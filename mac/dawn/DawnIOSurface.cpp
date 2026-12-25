// One function added to dawn.node (PLAN 13-native-6a): an IOSurface the Mac app
// made, imported into a GPUDevice as Dawn's shared texture memory and handed to
// JavaScript as a GPUTexture the plate draws into.
//
//   const s = dawn.importIOSurface(device, ioSurfaceId, width, height[, format]);
//   s.begin(initialized); ...draw into s.texture, submit...; s.end();
//
// And its twin (PLAN 13-native-6a-1), for a surface that was not made global:
//
//   const s = dawn.importIOSurfaceByPort(device, service, ioSurfaceId, width, height[, format]);
//
// The same import and the same object back; only how the number becomes a
// surface differs. `IOSurfaceLookup` finds another process's surface only when
// it was made with `kIOSurfaceIsGlobal`, which any process of the same user can
// then look up too and which Apple's header calls deprecated. Here the helper
// asks the app instead, on the bootstrap name `service` the app gave it in
// `CG_SURFACE_SERVICE`, and the app answers with a mach port for that surface
// (`IOSurfaceCreateMachPort`), which `IOSurfaceLookupFromMachPort` turns into
// the surface. The asking half is CGSurfacePorts.h, the Swift package's own
// header (mac/Sources/CGSurfacePorts/include), copied beside this file by
// apply.mjs so the app and the add-on cannot disagree about the message; the
// app's half and who it answers are PlateSurfacePorts.swift. It is a second
// function and not a sixth argument so the helper can tell a dawn.node that has
// it from one built before it (`typeof dawn.importIOSurfaceByPort`), and say
// "rebuild" instead of failing on a surface that is no longer global. The ask
// waits up to five seconds: the app answers on its main queue, which a launch
// can keep busy, and a plate that opens late is better than one refused.
//
// `format` (PLAN 13-native-6b-9) is 'bgra8unorm' (the default, and the only
// format before it) or 'rgba16float', the plate's format on an HDR display:
// the surface must have been made with the matching pixel format ('BGRA' or
// 'RGhA', DawnPlate.swift), checked here, because Dawn reading a half-float
// surface as 8-bit (or the other way) gives a texture of the wrong size per
// texel and a plate of noise, not an error. An older dawn.node ignores the
// fifth argument and hands back BGRA; the helper sees the texture's format
// and says to rebuild (scripts/dawnplate-host.mjs openSurfaces).
//
// Why it lives inside dawn.node and not in an addon beside it: the published
// dawn.node hides every symbol but Node's module entry, so another addon can
// neither call Dawn's C API nor reach the wgpu::Device behind a JavaScript
// GPUDevice. Built into dawn.node (mac/dawn/build.sh copies this file into
// Dawn's node binding and registers it beside `create`), it unwraps the device
// the way Dawn's own bindings do and wraps the texture as they do.
//
// No copy anywhere: Dawn's Metal backend makes the MTLTexture over the very
// IOSurface (newTextureWithDescriptor:iosurface:plane:), and the app's
// CGMetalWall reads the same IOSurface as its own texture. Begin and end are
// Dawn's access rules for shared memory: between them the device may write
// the surface; after `end` the commands already submitted still finish on the
// GPU, which is why the helper waits for onSubmittedWorkDone before telling
// the app the frame is there (scripts/dawnplate-host.mjs says why that is the
// first version and what passing Dawn's fence would win).

#include <algorithm>
#include <string>

#include "src/dawn/node/binding/GPUDevice.h"
#include "src/dawn/node/binding/GPUTexture.h"

#if defined(__APPLE__)
#include <IOSurface/IOSurfaceRef.h>
// The header is plain C written for the Swift package's warnings, not Dawn's
// (which are many, and errors in some of its builds): its casts are C's.
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Weverything"
#define CG_SURFACE_PORTS_CLIENT_ONLY 1
#include "CGSurfacePorts.h"
#pragma clang diagnostic pop
#endif

namespace {

Napi::Value Fail(Napi::Env env, const std::string& why) {
    Napi::Error::New(env, "importIOSurface: " + why).ThrowAsJavaScriptException();
    return env.Undefined();
}

// Both exports: `byPort` says the arguments carry the app's service name after
// the device, and every argument after it sits one place later (`at`).
Napi::Value Import(const Napi::CallbackInfo& info, bool byPort) {
    Napi::Env env = info.Env();
#if !defined(__APPLE__)
    (void)byPort;
    return Fail(env, "IOSurfaces are a Mac's");
#else
    const size_t at = byPort ? 2 : 1;
    if (info.Length() < at + 3 || !info[0].IsObject() || (byPort && !info[1].IsString()) ||
        !info[at].IsNumber() || !info[at + 1].IsNumber() || !info[at + 2].IsNumber()) {
        return Fail(env, byPort ? "expected (device, service, ioSurfaceId, width, height[, format])"
                                : "expected (device, ioSurfaceId, width, height[, format])");
    }
    std::string format = "bgra8unorm";
    if (info.Length() > at + 3 && info[at + 3].IsString()) {
        format = info[at + 3].As<Napi::String>().Utf8Value();
    }
    if (format != "bgra8unorm" && format != "rgba16float") {
        return Fail(env, "format " + format + " is neither bgra8unorm nor rgba16float");
    }
    const bool half = format == "rgba16float";
    auto* unwrapped = wgpu::interop::GPUDevice::Unwrap(info[0].As<Napi::Object>());
    if (unwrapped == nullptr) {
        return Fail(env, "the first argument is not a GPUDevice");
    }
    // The binding keeps its wgpu::Device private; apply.mjs adds WrappedDevice() to read it.
    wgpu::Device device = static_cast<wgpu::binding::GPUDevice*>(unwrapped)->WrappedDevice();
    if (!device.HasFeature(wgpu::FeatureName::SharedTextureMemoryIOSurface)) {
        return Fail(env, "the device has no SharedTextureMemoryIOSurface (this Dawn asks for it where the adapter has it)");
    }
    uint32_t id = info[at].As<Napi::Number>().Uint32Value();
    uint32_t width = info[at + 1].As<Napi::Number>().Uint32Value();
    uint32_t height = info[at + 2].As<Napi::Number>().Uint32Value();

    IOSurfaceRef surface = nullptr;
    if (byPort) {
        // The app answers with a port for the surface this number finds in its
        // own process, or says no (not its helper asking, or no such surface).
        const std::string service = info[1].As<Napi::String>().Utf8Value();
        int why = CG_SURFACE_PORTS_OK;
        int kernel = 0;
        surface = CGSurfacePortsLookup(service.c_str(), id, 5000, &why, &kernel);
        if (surface == nullptr) {
            return Fail(env, "no IOSurface " + std::to_string(id) + " by port from " + service + ": " +
                                 CGSurfacePortsWhy(why) + " (kernel " + std::to_string(kernel) + ")");
        }
    } else {
        // A surface another process made is found by its ID only when it was made
        // global (kIOSurfaceIsGlobal); DawnPlate.swift makes it so unless the
        // surfaces go by port.
        surface = IOSurfaceLookup(id);
        if (surface == nullptr) {
            return Fail(env, "no IOSurface " + std::to_string(id) + " (made without kIOSurfaceIsGlobal?)");
        }
    }
    if (IOSurfaceGetWidth(surface) != width || IOSurfaceGetHeight(surface) != height) {
        CFRelease(surface);
        return Fail(env, "the surface is not " + std::to_string(width) + "x" + std::to_string(height));
    }
    // 'BGRA' and 'RGhA' (kCVPixelFormatType_32BGRA, kCVPixelFormatType_64RGBAHalf).
    const OSType want = half ? 0x52476841 : 0x42475241;
    if (IOSurfaceGetPixelFormat(surface) != want) {
        CFRelease(surface);
        return Fail(env, "the surface's pixel format is not " + format + "'s (" + (half ? "RGhA" : "BGRA") + ")");
    }

    wgpu::SharedTextureMemoryIOSurfaceDescriptor ioDesc;
    ioDesc.ioSurface = surface;
    wgpu::SharedTextureMemoryDescriptor memDesc;
    memDesc.nextInChain = &ioDesc;
    memDesc.label = "plate IOSurface";
    wgpu::SharedTextureMemory memory = device.ImportSharedTextureMemory(&memDesc);
    // Dawn holds its own reference to the surface from here.
    CFRelease(surface);
    if (memory == nullptr) {
        return Fail(env, "Dawn refused the surface");
    }

    wgpu::TextureDescriptor texDesc;
    texDesc.label = "plate IOSurface";
    texDesc.size = {width, height, 1};
    texDesc.format = half ? wgpu::TextureFormat::RGBA16Float : wgpu::TextureFormat::BGRA8Unorm;
    texDesc.usage = wgpu::TextureUsage::RenderAttachment | wgpu::TextureUsage::TextureBinding;
    wgpu::Texture texture = memory.CreateTexture(&texDesc);
    if (texture == nullptr) {
        return Fail(env, "Dawn made no texture over the surface");
    }

    Napi::Object out = Napi::Object::New(env);
    out.Set("texture", wgpu::interop::GPUTexture::Create<wgpu::binding::GPUTexture>(env, device, texDesc, texture));
    out.Set("begin", Napi::Function::New(env, [memory, texture](const Napi::CallbackInfo& i) -> Napi::Value {
        wgpu::SharedTextureMemoryBeginAccessDescriptor begin;
        begin.initialized = i.Length() > 0 && i[0].ToBoolean().Value();
        begin.concurrentRead = false;
        begin.fenceCount = 0;
        bool ok = memory.BeginAccess(texture, &begin) == wgpu::Status::Success;
        return Napi::Boolean::New(i.Env(), ok);
    }));
    out.Set("end", Napi::Function::New(env, [memory, texture](const Napi::CallbackInfo& i) -> Napi::Value {
        wgpu::SharedTextureMemoryEndAccessState state;
        bool ok = memory.EndAccess(texture, &state) == wgpu::Status::Success;
        return Napi::Boolean::New(i.Env(), ok);
    }));
    return out;
#endif
}

}  // namespace

Napi::Value ImportIOSurface(const Napi::CallbackInfo& info) {
    return Import(info, false);
}

Napi::Value ImportIOSurfaceByPort(const Napi::CallbackInfo& info) {
    return Import(info, true);
}
