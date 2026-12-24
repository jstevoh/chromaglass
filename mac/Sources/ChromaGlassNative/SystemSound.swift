#if canImport(AppKit)
import AudioToolbox
import ChromaGlassShellCore
import CoreAudio
import Foundation

/// What this Mac is playing, for the show to hear (PLAN.md 13-native-3).
///
/// The Electron app hears the system's sound through the screen-sharing loopback
/// (ScreenCaptureKit, answered for the page's `getDisplayMedia`), which needs the
/// Screen Recording permission and shows the purple "your screen is being shared"
/// mark for a show that shares no screen. macOS has a door made for exactly this
/// since 14.2, a tap on the output mix (`AudioHardwareCreateProcessTap`): it asks
/// only for "System Audio Recording Only", shows only the sound mark, and hands over
/// the device's own samples on the device's own clock. This is that door.
///
/// The tap is not itself a thing that can be read. It is put inside a private
/// aggregate device, beside the output device whose clock it shares, and the
/// aggregate is read as any input device is. So: describe the tap (every process,
/// both channels, nobody muted), make it, make the aggregate around it, read. And
/// when the Mac's output moves (headphones in, a sound card switched on at
/// soundcheck) the aggregate is bound to a device that is no longer the one playing,
/// so all of it is made again.
///
/// Each callback is folded and gathered by the core's `PcmPacker`, which says why the
/// packets are the size and form they are, and whole packets go to the main thread
/// for the page (bridge.js `onSystemAudioPcm`).
///
/// What the app cannot know is whether macOS let it listen. There is no question to
/// ask the system: a tap that was refused runs like any other and delivers silence.
/// `stats` therefore says what was heard (callbacks, frames, the loudest sample), so
/// the check, and one day the page, can tell a quiet room from a closed door.
final class SystemSound {
    /// Called on the main thread with payloads for the `system-audio-pcm` channel.
    var onPackets: (([[String: Any]]) -> Void)?
    /// Called on the tap's own serial queue with every callback's samples as they came
    /// (samples, channels, frames, interleaved, sample rate, host time of the first frame),
    /// for a reader that needs them whole and timed rather than packed for the page: the
    /// surface recorder (13-native-9) muxes them into its take. Set it before `start()`.
    /// The buffer is only valid during the call.
    var onSamples: ((UnsafeBufferPointer<Float>, Int, Int, Bool, Double, UInt64) -> Void)?

    private var tap = AudioObjectID(kAudioObjectUnknown)
    private var device = AudioObjectID(kAudioObjectUnknown)
    private var proc: AudioDeviceIOProcID?
    private var format = AudioStreamBasicDescription()
    private var running = false
    private var watching = false
    private var problem = ""

    /// The reading happens here and nowhere else, so the packer needs no lock.
    private let queue = DispatchQueue(label: "art.chromaglass.systemsound", qos: .userInteractive)
    private var packer = PcmPacker(sampleRate: 48_000, nsPerTick: SystemSound.nsPerTick)
    /// When the packer's mach-to-wall offset was last read, in host ticks (PLAN 54i-13a).
    private var fittedAt: UInt64 = 0

    /// Nanoseconds to a host tick: 1 on Intel, 125/3 on Apple silicon.
    static let nsPerTick: Double = {
        var base = mach_timebase_info_data_t()
        mach_timebase_info(&base)
        return base.denom == 0 ? 1 : Double(base.numer) / Double(base.denom)
    }()

    /// What to add to a host time in milliseconds for the wall clock's (PLAN 54i-13a): the
    /// wall read between two host reads, against their middle, so the pair is off by at most
    /// half the few hundred nanoseconds between them. Read again each minute because the
    /// wall is slewed by the network's time service and mach time is not: a minute of slew
    /// is a few milliseconds at the very most, under the packet's own 21 ms.
    static func hostToWallMs() -> Double {
        let before = mach_absolute_time()
        let wall = Date().timeIntervalSince1970 * 1000
        let after = mach_absolute_time()
        let middle = (Double(before) + Double(after)) / 2
        return wall - middle * nsPerTick / 1e6
    }
    private var scratch: [Float] = []
    private var callbacks = 0
    private var frames = 0
    private var peak: Float = 0

    var stats: [String: Any] {
        queue.sync {
            ["running": running, "problem": problem, "callbacks": callbacks, "frames": frames, "peak": Double(peak),
             "sampleRate": format.mSampleRate, "channels": Int(format.mChannelsPerFrame)]
        }
    }

    private static func address(_ selector: AudioObjectPropertySelector) -> AudioObjectPropertyAddress {
        AudioObjectPropertyAddress(mSelector: selector, mScope: kAudioObjectPropertyScopeGlobal, mElement: kAudioObjectPropertyElementMain)
    }

    /// The device the Mac is playing through, by the name CoreAudio keeps for it.
    private static func outputUID() -> String? {
        var id = AudioObjectID(kAudioObjectUnknown)
        var size = UInt32(MemoryLayout<AudioObjectID>.size)
        var where_ = address(kAudioHardwarePropertyDefaultOutputDevice)
        guard AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &where_, 0, nil, &size, &id) == noErr, id != kAudioObjectUnknown else { return nil }
        var uid: Unmanaged<CFString>?
        size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
        where_ = address(kAudioDevicePropertyDeviceUID)
        guard AudioObjectGetPropertyData(id, &where_, 0, nil, &size, &uid) == noErr, let got = uid else { return nil }
        return got.takeRetainedValue() as String
    }

    /// Start listening. True when the tap is made and being read, which is all the
    /// app can know; whether there is sound in it is `stats`.
    @discardableResult
    func start() -> Bool {
        if running { return true }
        guard #available(macOS 14.2, *) else { problem = "this macOS has no tap on the system's sound"; return false }
        guard let output = SystemSound.outputUID() else { problem = "this Mac has no sound output"; return false }

        let description = CATapDescription(stereoGlobalTapButExcludeProcesses: [])
        description.uuid = UUID()
        description.name = "ChromaGlass"
        // Ours alone: no other program on the Mac sees a tap it could read the show's sound through.
        description.isPrivate = true
        description.muteBehavior = .unmuted
        var made = AudioObjectID(kAudioObjectUnknown)
        var status = AudioHardwareCreateProcessTap(description, &made)
        guard status == noErr, made != kAudioObjectUnknown else { return fail("the tap was not made", status) }
        tap = made

        var size = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
        var where_ = SystemSound.address(kAudioTapPropertyFormat)
        var heard = AudioStreamBasicDescription()
        status = AudioObjectGetPropertyData(tap, &where_, 0, nil, &size, &heard)
        guard status == noErr else { return fail("the tap did not say what it carries", status) }
        // Thirty-two bit floats are what a tap carries; anything else is read as
        // silence below rather than as noise, and said here.
        guard heard.mFormatID == kAudioFormatLinearPCM, heard.mFormatFlags & kAudioFormatFlagIsFloat != 0, heard.mBitsPerChannel == 32 else {
            return fail("the tap carries a format this app does not read", 0)
        }
        queue.sync {
            format = heard
            packer.reset(sampleRate: heard.mSampleRate)
        }

        let aggregate: [String: Any] = [
            kAudioAggregateDeviceNameKey: "ChromaGlass System Sound",
            kAudioAggregateDeviceUIDKey: UUID().uuidString,
            kAudioAggregateDeviceMainSubDeviceKey: output,
            kAudioAggregateDeviceIsPrivateKey: true,
            kAudioAggregateDeviceIsStackedKey: false,
            kAudioAggregateDeviceTapAutoStartKey: true,
            kAudioAggregateDeviceSubDeviceListKey: [[kAudioSubDeviceUIDKey: output]],
            kAudioAggregateDeviceTapListKey: [[kAudioSubTapDriftCompensationKey: true, kAudioSubTapUIDKey: description.uuid.uuidString]],
        ]
        status = AudioHardwareCreateAggregateDevice(aggregate as CFDictionary, &device)
        guard status == noErr else { return fail("the device around the tap was not made", status) }
        status = AudioDeviceCreateIOProcIDWithBlock(&proc, device, queue) { [weak self] _, input, inputTime, _, _ in self?.heard(input, at: inputTime.pointee) }
        guard status == noErr, proc != nil else { return fail("the tap could not be read", status) }
        status = AudioDeviceStart(device, proc)
        guard status == noErr else { return fail("the tap did not start", status) }
        queue.sync { running = true; problem = "" }

        if !watching {
            watching = true
            var output = SystemSound.address(kAudioHardwarePropertyDefaultOutputDevice)
            AudioObjectAddPropertyListenerBlock(AudioObjectID(kAudioObjectSystemObject), &output, DispatchQueue.main) { [weak self] _, _ in
                guard let self, self.running else { return }
                self.stop()
                self.start()
            }
        }
        return true
    }

    private func fail(_ what: String, _ status: OSStatus) -> Bool {
        AppLog.say("sound", "the system's sound is not heard: \(what) (\(status)).")
        stop()
        queue.sync { problem = what }
        return false
    }

    func stop() {
        if let proc {
            AudioDeviceStop(device, proc)
            AudioDeviceDestroyIOProcID(device, proc)
        }
        proc = nil
        if device != kAudioObjectUnknown { AudioHardwareDestroyAggregateDevice(device) }
        device = AudioObjectID(kAudioObjectUnknown)
        if tap != kAudioObjectUnknown, #available(macOS 14.2, *) { AudioHardwareDestroyProcessTap(tap) }
        tap = AudioObjectID(kAudioObjectUnknown)
        // After the last callback has returned: the device is stopped, and this waits
        // behind whatever the queue still held.
        queue.sync { running = false }
    }

    /// One callback: whatever the device played since the last, a few milliseconds of it.
    private func heard(_ input: UnsafePointer<AudioBufferList>, at time: AudioTimeStamp) {
        // The input's own host time when the device gave one, so a recorder lines the sound
        // up with the frames by the clock that stamped them, not by when this block ran.
        let host = time.mFlags.contains(.hostTimeValid) ? time.mHostTime : mach_absolute_time()
        // The page's packets carry their host time and the offset to the wall (54i-13a); refit each minute.
        if packer.hostToWallMs == nil || Double(host &- fittedAt) * SystemSound.nsPerTick > 60e9 {
            packer.hostToWallMs = SystemSound.hostToWallMs()
            fittedAt = host
        }
        let buffers = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: input))
        guard let first = buffers.first, let data = first.mData else { return }
        let interleaved = format.mFormatFlags & kAudioFormatFlagIsNonInterleaved == 0
        var channels = Int(first.mNumberChannels)
        var count = 0
        if interleaved || buffers.count == 1 {
            count = Int(first.mDataByteSize) / (4 * max(1, channels))
            packer.add(UnsafeBufferPointer(start: data.assumingMemoryBound(to: Float.self), count: count * channels), channels: channels, frames: count, interleaved: true, host: host)
            note(UnsafeBufferPointer(start: data.assumingMemoryBound(to: Float.self), count: count * channels))
            onSamples?(UnsafeBufferPointer(start: data.assumingMemoryBound(to: Float.self), count: count * channels), channels, count, true, format.mSampleRate, host)
        } else {
            // A buffer a channel: laid end to end, which is the packer's other layout.
            channels = buffers.count
            count = Int(first.mDataByteSize) / 4
            scratch.removeAll(keepingCapacity: true)
            for buffer in buffers {
                guard let each = buffer.mData, Int(buffer.mDataByteSize) / 4 == count else { return }
                scratch.append(contentsOf: UnsafeBufferPointer(start: each.assumingMemoryBound(to: Float.self), count: count))
            }
            scratch.withUnsafeBufferPointer {
                packer.add($0, channels: channels, frames: count, interleaved: false, host: host)
                note($0)
                onSamples?($0, channels, count, false, format.mSampleRate, host)
            }
        }
        callbacks += 1
        frames += count
        let packets = packer.drain()
        if !packets.isEmpty { DispatchQueue.main.async { [weak self] in self?.onPackets?(packets) } }
    }

    private func note(_ samples: UnsafeBufferPointer<Float>) {
        for sample in samples where sample.isFinite && abs(sample) > peak { peak = abs(sample) }
    }
}
#endif
