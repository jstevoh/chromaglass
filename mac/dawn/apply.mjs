/*
 * The three edits mac/dawn/build.sh makes to node-webgpu's Dawn (PLAN
 * 13-native-6a). Each finds one line Dawn's sources have had for years and
 * refuses loudly if it is gone, rather than build a dawn.node without the
 * import. Running it twice changes nothing, and running it on a checkout an
 * older copy of this script edited adds only what is new (each edit looks for
 * its own text).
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
