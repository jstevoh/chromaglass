import Foundation

/// The system's sound on its way to the page (PLAN.md 13-native-3, stereo 13-native-3b).
///
/// CoreAudio's tap on the system mix (the app's `SystemSound`) calls back every few
/// milliseconds with whatever the output device plays: interleaved or not, usually
/// two channels of 32-bit floats at 48 kHz. The page's side of the bridge
/// (`onSystemAudioPcm`, played into the ear by `src/lib/systemTap.ts`) wants two
/// channels of samples and their rate. This is what happens in between, with no
/// CoreAudio in it so the check can feed it a known wave from a terminal
/// (`cgshell-probe pcm`): fold to a left and a right, gather into packets of a fixed
/// size, and write each as base64 of little-endian floats, left and right in turn.
///
/// Why two channels and not one (13-native-3b, Gate A row 26): this stream is not
/// only the ear's. `systemTap.ts` plays it into the stream the page's recorder takes
/// when the sound source is the system, so a take made in the native app carried
/// whatever this sent. Until 12-19 that was one channel, folded here, and every such
/// take played mono where the Electron app's (its own capture of the system, two
/// channels) played stereo. The ear does not mind: its analyser sums the channels
/// back to one, which is the fold this used to do, done one step later.
///
/// How more than two channels fold: a surround device's channels alternate in
/// CoreAudio's order, front left and front right first, so the even ones go to the
/// left and the odd ones to the right, each side averaged over its own count. A
/// device with one channel sends it to both sides, so the page always hears two and
/// never has to change how it builds its buffers when the output device changes.
///
/// Why base64 of floats and not a list of numbers: the app speaks to the page by
/// evaluating JavaScript, and 96 000 numbers a second as text is about a megabyte of
/// source a second to parse on the page's own thread. The same samples as base64 are
/// a third of that (about 512 KB a second for two channels, twice the one channel's)
/// and decode in one pass (bridge.js `floats`). Why floats and not 16-bit: the page's
/// recorder is given this stream as well as the ear.
///
/// Why 1024 frames a packet: 21 ms at 48 kHz. The ear's own window is 2048 samples,
/// so nothing it measures arrives later for the gathering, and forty-seven
/// evaluations a second is a load the page does not notice.
///
/// When each packet was heard (PLAN 54i-13a). The tap's callback is stamped with the
/// host time of its first frame (`AudioTimeStamp.mHostTime`, mach ticks), and until
/// 12-23 that stamp went to the recorder's side only (`onSamples`) and never to the
/// page: a packet reached the ear as samples and a rate, so how late the plate heard
/// the Mac's sound could be guessed from the parts but not read. Now every payload
/// carries `host`, the host time of its own first frame in nanoseconds, and
/// `hostToWallMs`, what to add to `host / 1e6` for the wall clock's milliseconds since
/// 1970, so the page and the plate's helper (which share no clock with mach time
/// but both read the wall) can say how old a reading is. A packet's first frame is
/// rarely a callback's first frame (callbacks are a few hundred frames, packets 1024),
/// so the packer keeps the newest callback's stamp as an anchor, the frame it fell on
/// and its host time, and counts back from it at the sample rate. Why the newest and
/// not the stamp of the callback the packet began in: the two clocks drift apart by
/// parts in a million, which over one packet is nothing, but the newest stamp is the
/// truest and costs nothing to keep. Why nanoseconds and not ticks: on Apple silicon a
/// tick is 125/3 ns, and the page should not need the timebase to read a time; the
/// app passes its timebase as `nsPerTick` (1 in the probe, which hands in nanoseconds).
public struct PcmPacker {
    public static let packetFrames = 1024
    /// What every payload carries, whatever the device has: see above.
    public static let channels = 2

    public private(set) var sampleRate: Double
    /// Left and right in turn, `channels` floats to a frame.
    private var pending: [Float] = []
    /// The newest callback's stamp: the frame of `pending` it fell on and that frame's host time in ticks.
    private var anchor: (frame: Int, host: Double)?
    /// Nanoseconds to a host tick (`mach_timebase_info`'s numer / denom).
    public let nsPerTick: Double
    /// Wall milliseconds less host milliseconds, refit by the app each minute (SystemSound); nil until it is read.
    public var hostToWallMs: Double?

    public init(sampleRate: Double, nsPerTick: Double = 1) {
        self.sampleRate = sampleRate
        self.nsPerTick = nsPerTick
        pending.reserveCapacity(PcmPacker.packetFrames * PcmPacker.channels * 2)
    }

    /// Fold `frames` frames of `channels` channels to a left and a right and add them.
    /// `interleaved` is CoreAudio's own word for the layout: `LRLR…` in one buffer, or
    /// each channel whole, one after the other, which is what `samples` then holds. A
    /// value that is not a number becomes silence and anything past full scale is held
    /// to it: the page schedules these straight into an audio graph.
    /// `host` is the host time, in ticks, of the first of these frames (the callback's stamp).
    public mutating func add(_ samples: UnsafeBufferPointer<Float>, channels: Int, frames: Int, interleaved: Bool, host: UInt64? = nil) {
        guard channels > 0, frames > 0, samples.count >= channels * frames else { return }
        if let host { anchor = (frame: pending.count / PcmPacker.channels, host: Double(host)) }
        // Even channels to the left, odd to the right; one channel to both.
        let leftCount = (channels + 1) / 2
        let rightCount = channels / 2
        let leftScale = 1 / Float(leftCount)
        let rightScale = rightCount > 0 ? 1 / Float(rightCount) : 0
        for frame in 0..<frames {
            var left: Float = 0, right: Float = 0
            for channel in 0..<channels {
                let s = interleaved ? samples[frame * channels + channel] : samples[channel * frames + frame]
                if channel % 2 == 0 { left += s } else { right += s }
            }
            let l = left * leftScale
            let r = rightCount > 0 ? right * rightScale : l
            pending.append(PcmPacker.held(l))
            pending.append(PcmPacker.held(r))
        }
    }

    public mutating func add(_ samples: [Float], channels: Int, interleaved: Bool = true, host: UInt64? = nil) {
        samples.withUnsafeBufferPointer { add($0, channels: channels, frames: samples.count / max(1, channels), interleaved: interleaved, host: host) }
    }

    /// The host time, in nanoseconds, of the first frame still pending: counted back from the anchor at the sample rate.
    func firstFrameNs() -> Double? {
        guard let anchor, sampleRate > 0 else { return nil }
        return anchor.host * nsPerTick - Double(anchor.frame) * 1e9 / sampleRate
    }

    /// Every whole packet gathered so far, as payloads for the `system-audio-pcm` channel.
    public mutating func drain() -> [[String: Any]] {
        var out: [[String: Any]] = []
        let floats = PcmPacker.packetFrames * PcmPacker.channels
        while pending.count >= floats {
            let packet = Array(pending.prefix(floats))
            var payload = PcmPacker.payload(packet, sampleRate: sampleRate, channels: PcmPacker.channels)
            // Whole nanoseconds: mach time is days of uptime at most, far inside a double's exact integers.
            if let ns = firstFrameNs() { payload["host"] = Int64(ns.rounded()) }
            if let hostToWallMs { payload["hostToWallMs"] = hostToWallMs }
            pending.removeFirst(floats)
            if let a = anchor { anchor = (frame: a.frame - PcmPacker.packetFrames, host: a.host) }
            out.append(payload)
        }
        return out
    }

    /// A device change mid-song: what was gathered at the old rate is dropped, since
    /// a packet must be all one rate, and 21 ms of sound is not worth a wrong pitch.
    public mutating func reset(sampleRate: Double) {
        self.sampleRate = sampleRate
        pending.removeAll(keepingCapacity: true)
        anchor = nil
    }

    static func held(_ value: Float) -> Float { value.isFinite ? max(-1, min(1, value)) : 0 }

    /// `samples` interleaved, `channels` to a frame. The page reads `channels` to
    /// split them (bridge.js); a payload without it is one channel, which is what the
    /// Electron app's own tap still sends.
    public static func payload(_ samples: [Float], sampleRate: Double, channels: Int = 1) -> [String: Any] {
        var data = Data(capacity: samples.count * 4)
        for sample in samples {
            var bits = sample.bitPattern.littleEndian
            withUnsafeBytes(of: &bits) { data.append(contentsOf: $0) }
        }
        return ["f32": data.base64EncodedString(), "sampleRate": Int(sampleRate.rounded()), "channels": channels]
    }
}
