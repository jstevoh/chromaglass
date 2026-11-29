import Foundation

/// The system's sound on its way to the page (PLAN.md 13-native-3).
///
/// CoreAudio's tap on the system mix (the app's `SystemSound`) calls back every few
/// milliseconds with whatever the output device plays: interleaved or not, usually
/// two channels of 32-bit floats at 48 kHz. The page's side of the bridge
/// (`onSystemAudioPcm`, played into the ear by `src/lib/systemTap.ts`) wants one
/// channel of samples and their rate. This is what happens in between, with no
/// CoreAudio in it so the check can feed it a known wave from a terminal
/// (`cgshell-probe pcm`): fold to one channel, gather into packets of a fixed size,
/// and write each as base64 of little-endian floats.
///
/// Why base64 of floats and not a list of numbers: the app speaks to the page by
/// evaluating JavaScript, and 48 000 numbers a second as text is about half a
/// megabyte of source a second to parse on the page's own thread. The same samples as
/// base64 are a third of that and decode in one pass (bridge.js `floats`). Why floats
/// and not 16-bit: the page's recorder is given this stream as well as the ear.
///
/// Why 1024 frames a packet: 21 ms at 48 kHz. The ear's own window is 2048 samples,
/// so nothing it measures arrives later for the gathering, and forty-seven
/// evaluations a second is a load the page does not notice. Stereo for the recorder
/// is owed with the recorder itself (13-native-5).
public struct PcmPacker {
    public static let packetFrames = 1024

    public private(set) var sampleRate: Double
    private var pending: [Float] = []

    public init(sampleRate: Double) {
        self.sampleRate = sampleRate
        pending.reserveCapacity(PcmPacker.packetFrames * 2)
    }

    /// Fold `frames` frames of `channels` channels to one and add them. `interleaved`
    /// is CoreAudio's own word for the layout: `LRLR…` in one buffer, or each channel
    /// whole, one after the other, which is what `samples` then holds. A value that is
    /// not a number becomes silence and anything past full scale is held to it: the
    /// page schedules these straight into an audio graph.
    public mutating func add(_ samples: UnsafeBufferPointer<Float>, channels: Int, frames: Int, interleaved: Bool) {
        guard channels > 0, frames > 0, samples.count >= channels * frames else { return }
        let scale = 1 / Float(channels)
        for frame in 0..<frames {
            var sum: Float = 0
            for channel in 0..<channels {
                sum += interleaved ? samples[frame * channels + channel] : samples[channel * frames + frame]
            }
            let value = sum * scale
            pending.append(value.isFinite ? max(-1, min(1, value)) : 0)
        }
    }

    public mutating func add(_ samples: [Float], channels: Int, interleaved: Bool = true) {
        samples.withUnsafeBufferPointer { add($0, channels: channels, frames: samples.count / max(1, channels), interleaved: interleaved) }
    }

    /// Every whole packet gathered so far, as payloads for the `system-audio-pcm` channel.
    public mutating func drain() -> [[String: Any]] {
        var out: [[String: Any]] = []
        while pending.count >= PcmPacker.packetFrames {
            let packet = Array(pending.prefix(PcmPacker.packetFrames))
            pending.removeFirst(PcmPacker.packetFrames)
            out.append(PcmPacker.payload(packet, sampleRate: sampleRate))
        }
        return out
    }

    /// A device change mid-song: what was gathered at the old rate is dropped, since
    /// a packet must be all one rate, and 21 ms of sound is not worth a wrong pitch.
    public mutating func reset(sampleRate: Double) {
        self.sampleRate = sampleRate
        pending.removeAll(keepingCapacity: true)
    }

    public static func payload(_ samples: [Float], sampleRate: Double) -> [String: Any] {
        var data = Data(capacity: samples.count * 4)
        for sample in samples {
            var bits = sample.bitPattern.littleEndian
            withUnsafeBytes(of: &bits) { data.append(contentsOf: $0) }
        }
        return ["f32": data.base64EncodedString(), "sampleRate": Int(sampleRate.rounded())]
    }
}
