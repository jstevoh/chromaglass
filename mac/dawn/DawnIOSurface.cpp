// One function added to dawn.node (PLAN 13-native-6a): an IOSurface the Mac app
// made, imported into a GPUDevice as Dawn's shared texture memory and handed to
// JavaScript as a GPUTexture the plate draws into.
//
//   const s = dawn.importIOSurface(device, ioSurfaceId, width, height);
//   s.begin(initialized); ...draw into s.texture, submit...; s.end();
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
#endif

namespace {

Napi::Value Fail(Napi::Env env, const std::string& why) {
    Napi::Error::New(env, "importIOSurface: " + why).ThrowAsJavaScriptException();
    return env.Undefined();
}

}  // namespace

Napi::Value ImportIOSurface(const Napi::CallbackInfo& info) {
    Napi::Env env = info.Env();
#if !defined(__APPLE__)
    return Fail(env, "IOSurfaces are a Mac's");
#else
    if (info.Length() < 4 || !info[0].IsObject() || !info[1].IsNumber() || !info[2].IsNumber() ||
        !info[3].IsNumber()) {
        return Fail(env, "expected (device, ioSurfaceId, width, height)");
    }
    auto* unwrapped = wgpu::interop::GPUDevice::Unwrap(info[0].As<Napi::Object>());
    if (unwrapped == nullptr) {
        return Fail(env, "the first argument is not a GPUDevice");
    }
    // The binding keeps its wgpu::Device private; apply.mjs adds WrappedDevice() to read it.
    wgpu::Device device = static_cast<wgpu::binding::GPUDevice*>(unwrapped)->WrappedDevice();
    if (!device.HasFeature(wgpu::FeatureName::SharedTextureMemoryIOSurface)) {
        return Fail(env, "the device has no SharedTextureMemoryIOSurface (this Dawn asks for it where the adapter has it)");
    }
    uint32_t id = info[1].As<Napi::Number>().Uint32Value();
    uint32_t width = info[2].As<Napi::Number>().Uint32Value();
    uint32_t height = info[3].As<Napi::Number>().Uint32Value();

    // A surface another process made is found by its ID only when it was made
    // global (kIOSurfaceIsGlobal); DawnPlate.swift makes it so.
    IOSurfaceRef surface = IOSurfaceLookup(id);
    if (surface == nullptr) {
        return Fail(env, "no IOSurface " + std::to_string(id) + " (made without kIOSurfaceIsGlobal?)");
    }
    if (IOSurfaceGetWidth(surface) != width || IOSurfaceGetHeight(surface) != height) {
        CFRelease(surface);
        return Fail(env, "the surface is not " + std::to_string(width) + "x" + std::to_string(height));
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
    texDesc.format = wgpu::TextureFormat::BGRA8Unorm;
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
