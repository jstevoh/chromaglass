/*
 * The edits mac/dawn/build.sh makes to node-webgpu's Dawn: the IOSurface import
 * (PLAN 13-native-6a), and a repair to its buffer mapping, which ended the
 * plate's helper with exit 11 mid-show (PLAN 13-native-9e, below the import's
 * edits). Each finds a line Dawn's sources have and refuses loudly if it is
 * gone, rather than build a dawn.node without the edit. Running it twice
 * changes nothing, and running it on a checkout an older copy of this script
 * edited adds only what is new (each edit looks for its own text).
 *
 * PLAN 13-native-6a-1 added a second export, `importIOSurfaceByPort`, in the
 * same file, and the header it asks the app through: CGSurfacePorts.h is the
 * Swift package's own (mac/Sources/CGSurfacePorts/include), copied beside the
 * .cpp here and never kept twice in the repository, so the app that answers
 * and the add-on that asks are built from one description of the message.
 *
 *   node mac/dawn/apply.mjs <node-webgpu checkout> <DawnIOSurface.cpp>
 */
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [src, cpp] = process.argv.slice(2);
const node = join(src, 'third_party', 'dawn', 'src', 'dawn', 'node');
const MARK = 'PLAN 13-native-6a';

function edit(file, anchor, insert, where = 'after') {
  const path = join(node, file);
  let text = readFileSync(path, 'utf8');
  if (text.includes(insert)) return console.log(`${file}: already edited`);
  if (!text.includes(anchor)) throw new Error(`${file}: "${anchor}" not found: Dawn moved, read the file and move the edit`);
  text = text.replace(anchor, where === 'after' ? `${anchor}\n${insert}` : `${insert}\n${anchor}`);
  writeFileSync(path, text);
  console.log(`${file}: edited`);
}

/** Dawn's own lines put another way: `was` becomes `now`. A file that already says `now` is left alone, and one that says neither ends the script. */
function swap(file, was, now) {
  const path = join(node, file);
  const text = readFileSync(path, 'utf8');
  if (text.includes(now)) return console.log(`${file}: already edited`);
  if (!text.includes(was)) throw new Error(`${file}: "${was}" not found: Dawn moved, read the file and move the edit`);
  writeFileSync(path, text.replace(was, () => now));
  console.log(`${file}: edited`);
}

copyFileSync(cpp, join(node, 'DawnIOSurface.cpp'));
copyFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'Sources', 'CGSurfacePorts', 'include', 'CGSurfacePorts.h'), join(node, 'CGSurfacePorts.h'));

edit('CMakeLists.txt', '    "Module.cpp"', `    "DawnIOSurface.cpp"  # ${MARK}`);
// On Apple only: the file includes IOSurface's header, and the framework is linked with it.
edit('CMakeLists.txt', 'common_compile_options(dawn_node)', `if (APPLE)  # ${MARK}\n    target_link_libraries(dawn_node PRIVATE "-framework IOSurface")\nendif()`);

edit('Module.cpp', 'namespace {', `Napi::Value ImportIOSurface(const Napi::CallbackInfo& info);  // ${MARK}, DawnIOSurface.cpp\n`, 'before');
edit('Module.cpp', '    exports.Set(Napi::String::New(env, "create"), Napi::Function::New<CreateGPU>(env));',
  `    // ${MARK}: an IOSurface as a GPUTexture (DawnIOSurface.cpp).\n    exports.Set(Napi::String::New(env, "importIOSurface"), Napi::Function::New<ImportIOSurface>(env));`);
// PLAN 13-native-6a-1: the same import for a surface the app hands as a mach port.
edit('Module.cpp', 'namespace {', `Napi::Value ImportIOSurfaceByPort(const Napi::CallbackInfo& info);  // ${MARK}-1, DawnIOSurface.cpp\n`, 'before');
edit('Module.cpp', '    exports.Set(Napi::String::New(env, "create"), Napi::Function::New<CreateGPU>(env));',
  `    // ${MARK}-1: the surface asked of the app by port (DawnIOSurface.cpp).\n    exports.Set(Napi::String::New(env, "importIOSurfaceByPort"), Napi::Function::New<ImportIOSurfaceByPort>(env));`);

// The wgpu::Device behind a JavaScript GPUDevice: the binding keeps it private, so one accessor beside ForceLoss.
edit('binding/GPUDevice.h', '    void ForceLoss(wgpu::DeviceLostReason reason, const char* message);',
  `    // ${MARK}: the device DawnIOSurface.cpp imports a surface into.\n    const wgpu::Device& WrappedDevice() const { return device_; }`);

edit('binding/GPUAdapter.cpp', '    desc.requiredFeatureCount = requiredFeatures.size();', `#if defined(__APPLE__)
    // ${MARK}: every device can take an IOSurface (DawnIOSurface.cpp), where the adapter can.
    for (auto f : {wgpu::FeatureName::SharedTextureMemoryIOSurface, wgpu::FeatureName::SharedFenceMTLSharedEvent}) {
        if (adapter_.HasFeature(f) && std::find(requiredFeatures.begin(), requiredFeatures.end(), f) == requiredFeatures.end()) {
            requiredFeatures.push_back(f);
        }
    }
#endif`, 'before');

// PLAN 13-native-9e: the helper that draws the plate ended by itself (signal 11), five to
// seventy-three seconds in, in most app runs on some days and in one of eleven on another. The Mac's
// crash reports of it all stop in the same place, Dawn's binding rejecting a promise through Node, and
// the promise was no longer there.
//
// What happens. A page may destroy or unmap a buffer while `mapAsync` on it is still waiting. (Which
// of the engine's buffers does is not known: PLAN 13-native-9e-5.) `DetachMappings` rejects the
// promise there and then, as WebGPU asks. Nobody holds a settled promise, so the next garbage
// collection takes it, and the finalizer below deletes the promise's `State`. Dawn's own callback for
// that map comes later, on the next ProcessEvents, still holding a copy of the promise: a bare pointer
// to the deleted State. It asks `GetState()`, reads whatever the allocator has put there since, and
// where that happens to be a zero it reads "Pending" and rejects a promise Node freed long ago. It
// needs a collection between the two, which is why it came and went.
//
// So the State belongs to everybody who holds the promise: JavaScript's finalizer gives up its share
// and the last C++ copy frees it. The callback then reads "Rejected", which is the answer its
// own early return was written for.
swap('interop/Core.h', '#include <limits>\n', '#include <limits>\n#include <memory>\n');
swap('interop/Core.h', `        : state_(new State{Napi::Promise::Deferred::New(env), info}) {
        state_->deferred.Promise().AddFinalizer(
            [](Napi::Env, State* state) {
                if (state->state == PromiseState::Pending) {
                    ::wgpu::utils::Fatal("Promise not resolved or rejected", state->info.file,
                                         state->info.line, state->info.function);
                }
                delete state;
            },
            state_);
    }

    State* const state_;`, `        : state_(new State{Napi::Promise::Deferred::New(env), info}) {
        // PLAN 13-native-9e: JavaScript's share of the State. A C++ copy of this promise may outlive it.
        state_->deferred.Promise().AddFinalizer(
            [](Napi::Env, std::shared_ptr<State>* share) {
                State* state = share->get();
                if (state->state == PromiseState::Pending) {
                    ::wgpu::utils::Fatal("Promise not resolved or rejected", state->info.file,
                                         state->info.line, state->info.function);
                }
                delete share;
            },
            new std::shared_ptr<State>(state_));
    }

    std::shared_ptr<State> const state_;`);

// The same callback also writes to the GPUBuffer it was asked through (`mapped_`, `pending_map_`),
// and the JavaScript wrapper that owns it can be collected while the map waits. The engine's own reads
// keep their buffer in reach until the map answers, so this one is not what the Mac met, but it is
// the same lines writing into freed memory. `alive_` dies with the wrapper; the callback looks at it
// before it touches the wrapper, and takes its own share of the runner it rejects through. Both
// happen on Node's one thread, so nothing can die between the look and the write.
swap('binding/GPUBuffer.h', '    std::string label_;\n};', `    std::string label_;
    // PLAN 13-native-9e: gone when this wrapper is, so a late map callback can tell.
    std::shared_ptr<char> alive_ = std::make_shared<char>();
};`);
swap('binding/GPUBuffer.cpp', '        [ctx = std::move(ctx), this](wgpu::MapAsyncStatus status, wgpu::StringView) {',
  `        // PLAN 13-native-9e: \`this\` is only good while \`alive\` is.
        [ctx = std::move(ctx), this, async = async_, alive = std::weak_ptr<char>(alive_)](
            wgpu::MapAsyncStatus status, wgpu::StringView) {`);
swap('binding/GPUBuffer.cpp', '                    mapped_ = true;\n', '                    if (!alive.expired()) {\n                        mapped_ = true;\n                    }\n');
swap('binding/GPUBuffer.cpp', '                    async_->Reject(ctx->env, ctx->promise, Errors::AbortError(ctx->env));', '                    async->Reject(ctx->env, ctx->promise, Errors::AbortError(ctx->env));');
swap('binding/GPUBuffer.cpp', '                    async_->Reject(ctx->env, ctx->promise, Errors::OperationError(ctx->env));', '                    async->Reject(ctx->env, ctx->promise, Errors::OperationError(ctx->env));');
swap('binding/GPUBuffer.cpp', '            assert(*pending_map_ == ctx->promise);\n', `            if (alive.expired()) {
                return;
            }
            assert(*pending_map_ == ctx->promise);\n`);

// Apple silicon only: half the compile of the package's universal build.
const build = join(src, 'build', 'build.js');
let b = readFileSync(build, 'utf8');
if (b.includes('-DCMAKE_OSX_ARCHITECTURES="x86_64;arm64"')) {
  b = b.replace('-DCMAKE_OSX_ARCHITECTURES="x86_64;arm64"', '-DCMAKE_OSX_ARCHITECTURES=arm64');
  console.log('build.js: arm64 only');
}
// The package names Xcode's own SDK; the Mac's active one (Xcode's or the Command Line Tools') builds the same (build.js runs cmake through a shell).
const XCODE_SDK = '/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk';
if (b.includes(XCODE_SDK)) {
  b = b.replace(XCODE_SDK, '$(xcrun --show-sdk-path)');
  console.log('build.js: the active SDK');
}
writeFileSync(build, b);
