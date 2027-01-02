import Foundation

/**
 Sound to five numbers, ported line for line from the TV ear kit's `ear/ear.mjs`.
 Runs on the phone; only what `measure()` returns ever leaves it, never a sample
 of the sound.

   level, bass, mid, treble   0..1, against the loudest the last while has been
   hit                        0..1, the attack of a drum or a chord, 0 between them

 Everything is relative because a phone on a sofa hears a TV at anything from a
 murmur to a party, and phone makers do not agree on how loud a number is.
 */

struct TvEarReading: Equatable {
    var level: Double
    var bass: Double
    var mid: Double
    var treble: Double
    var hit: Double

    static let zero = TvEarReading(level: 0, bass: 0, mid: 0, treble: 0, hit: 0)
}

/**
 A room's profile, applied to a reading before the sender hears it: the same
 arithmetic, in the same order, as `applyRoomCalibration` in
 `src/lib/tvRoomCalib.ts`.

 Why it is here and not only in the page: the page's own ear (the one the profile
 was first written for) is not the ear that runs in the app. This file's ear is,
 and it sends measures to the TV by itself, with the screen off and the page
 asleep, so a profile that lived only in the page never reached a measure. It
 sits beside `TvEarReading` and needs only Foundation so that the check can
 compile this one file and hold every number it gives against the page's rule,
 as it does for the ear.

 The limits are the page's limits, applied to whatever arrives, so a profile
 that was stored wrongly (a number missing, or not a number) is treated here
 exactly as the page treats it: a missing floor is no floor, a missing gain is
 the lowest gain, a missing band is left as it is.
 */
struct TvRoomCalibration: Equatable {
    let floor: Double
    let gain: Double
    let eqB: Double
    let eqM: Double
    let eqT: Double

    init(noiseFloor: Double, inputGain: Double, bass: Double, mid: Double, treble: Double) {
        floor = TvRoomCalibration.clamp(noiseFloor, 0.0, 0.45)
        gain = TvRoomCalibration.clamp(inputGain, 0.35, 3.0)
        eqB = TvRoomCalibration.clamp(bass, 0.5, 2.0)
        eqM = TvRoomCalibration.clamp(mid, 0.5, 2.0)
        eqT = TvRoomCalibration.clamp(treble, 0.5, 2.0)
    }

    /// JavaScript's `Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo`.
    private static func clamp(_ v: Double, _ lo: Double, _ hi: Double) -> Double {
        if !v.isFinite { return lo }
        return max(lo, min(hi, v))
    }

    private func shape(_ v: Double, _ bandGate: Double, _ mult: Double) -> Double {
        let raw = TvRoomCalibration.clamp(v, 0.0, 1.0)
        let g = raw <= bandGate ? 0.0 : (raw - bandGate) / max(0.15, 1.0 - bandGate)
        return TvRoomCalibration.clamp(g * gain * mult, 0.0, 1.0)
    }

    func apply(_ reading: TvEarReading) -> TvEarReading {
        let rawLevel = TvRoomCalibration.clamp(reading.level, 0.0, 1.0)
        let gateDenom = max(0.15, 1.0 - floor)
        let gatedLevel = rawLevel <= floor ? 0.0 : (rawLevel - floor) / gateDenom
        let level = TvRoomCalibration.clamp(gatedLevel * gain, 0.0, 1.0)
        // Below the room's own noise the TV is told of silence in every number,
        // a drum included: a hit with no level under it is the room.
        if level <= 0.001 { return .zero }
        let bandGate = floor * 0.72
        return TvEarReading(
            level: level,
            bass: shape(reading.bass, bandGate, eqB),
            mid: shape(reading.mid, bandGate, eqM),
            treble: shape(reading.treble, bandGate, eqT),
            hit: TvRoomCalibration.clamp(
                TvRoomCalibration.clamp(reading.hit, 0.0, 1.0) * (gain * eqB).squareRoot(), 0.0, 1.0)
        )
    }
}

private struct FftPlan {
    let size: Int
    let rev: [UInt16]
    let wr: [Double]
    let wi: [Double]
}

private let N = 1024                     // low-band window for bass pitch resolution
private let HALF = N >> 1
private let NH = 512                     // short window for sharp snare/brush timing
private let HALF_H = NH >> 1

private func makeFftPlan(_ size: Int) -> FftPlan {
    var rev = [UInt16](repeating: 0, count: size)
    for i in 0..<size {
        var x = i
        var y = 0
        var b = 1
        while b < size {
            y = (y << 1) | (x & 1)
            x >>= 1
            b <<= 1
        }
        rev[i] = UInt16(y)
    }
    let stages = Int(Foundation.round(log2(Double(size))))
    var wr = [Double](repeating: 0, count: stages)
    var wi = [Double](repeating: 0, count: stages)
    for s in 0..<stages {
        let a = (-2.0 * Double.pi) / Double(2 << s)
        wr[s] = cos(a)
        wi[s] = sin(a)
    }
    return FftPlan(size: size, rev: rev, wr: wr, wi: wi)
}

// Arithmetic runs in Double and writes back to Float buffers, matching JS Float32Array
// operations in `ear/ear.mjs` so values agree across platforms.
private func fftInPlace(_ re: inout [Float], _ im: inout [Float], _ plan: FftPlan) {
    let n = plan.size
    let rev = plan.rev
    let wrTab = plan.wr
    let wiTab = plan.wi
    for i in 0..<n {
        let j = Int(rev[i])
        if i < j {
            let t = re[i]
            re[i] = re[j]
            re[j] = t
        }
    }
    var len = 2
    var s = 0
    while len <= n {
        let wr = wrTab[s]
        let wi = wiTab[s]
        let h = len >> 1
        var i = 0
        while i < n {
            var cr = 1.0
            var ci = 0.0
            for k in i..<(i + h) {
                let reKH = Double(re[k + h])
                let imKH = Double(im[k + h])
                let reK = Double(re[k])
                let imK = Double(im[k])
                let xr = reKH * cr - imKH * ci
                let xi = reKH * ci + imKH * cr
                re[k + h] = Float(reK - xr)
                im[k + h] = Float(imK - xi)
                re[k] = Float(reK + xr)
                im[k] = Float(imK + xi)
                let t = cr * wr - ci * wi
                ci = cr * wi + ci * wr
                cr = t
            }
            i += len
        }
        len <<= 1
        s += 1
    }
}

private func shellSort(_ arr: inout [Float], _ count: Int) {
    var gap = count >> 1
    while gap > 0 {
        for i in gap..<count {
            let v = arr[i]
            var j = i
            while j >= gap && arr[j - gap] > v {
                arr[j] = arr[j - gap]
                j -= gap
            }
            arr[j] = v
        }
        gap >>= 1
    }
}

private func jsRound(_ x: Double) -> Double {
    return floor(x + 0.5)
}

private let PLAN_LOW = makeFftPlan(N)
private let PLAN_HI = makeFftPlan(NH)
private let WIN_LOW: [Float] = (0..<N).map { i in
    Float(0.5 - 0.5 * cos((2.0 * Double.pi * Double(i)) / Double(N)))
}
private let WIN_HI: [Float] = (0..<NH).map { i in
    Float(0.5 - 0.5 * cos((2.0 * Double.pi * Double(i)) / Double(NH)))
}
private let SCALE_LOW = (16.0 / (3.0 * Double(N * N))) * 2.0
private let SCALE_HI = (16.0 / (3.0 * Double(NH * NH))) * 2.0

private let HARD_SILENCE = -88.0    // dBFS floor for digital silence
private let NOISE_FREE = -58.0      // above this a signal is clearly over room hiss
private let NOISE_MARGIN = 4.0      // dB above tracked room floor required below NOISE_FREE
private let FLOOR: [Double] = [-54.0, -58.0, -58.0, -72.0]
private let RANGE = 26.0            // dB from "barely there" to full

private let LOG_K = 1.0             // gentle log1p keeps guitar strums under kicks riding on bass
private let LOW_FLOOR = 0.15        // keeps silent bass bands from amplifying hiss or hum
private let THR_LOW = 0.22
private let THR_PERC = 0.015
private let KMAD_LOW = 3.5
private let KMAD_PERC = 4.0
private let HARD_MIN = 0.15
private let PERC_SCALE = 10.0       // matches percussion margin floor to low margin floor
private let HOLD_LAG = 0.0107       // ~10.7 ms comparison lag stops rising attacks from self-masking
private let LOCKOUT = 0.14
private let RETRIG_AFTER = 0.045    // avoids double-firing a drum's own two-hop rise
private let RETRIG_MULT = 1.3       // lets a real drum break through a weak prior ripple

final class TvEar {
    let rate: Double
    let hop: Int
    private let dt: Double
    private var buf: [Float]
    private var tail: [Float]
    private var fresh = 0
    private var re: [Float]
    private var im: [Float]
    private var reH: [Float]
    private var imH: [Float]
    private var pow: [Float]
    private var magH: [Float]
    private var holdH: [Float]

    // Precomputed band bin indices so step() allocates nothing and skips lookups.
    private let bAllA: Int
    private let bAllB: Int
    private let bBassA: Int
    private let bBassB: Int
    private let bMidA: Int
    private let bMidB: Int
    private let bTrA: Int
    private let bTrB: Int
    private let lowA: Int
    private let lowB: Int
    private let hiA: Int
    private let hiB: Int
    private let hiC: Int
    private let hiD: Int
    private let invSqrtN3: Double
    private let invSqrtN4: Double
    private let invSqrtN5: Double

    // Precomputed exponential decay coefficients for this sample rate and hop.
    private let avgAlpha: Double
    private let atkAlpha: Double
    private let relAlpha: Double
    private let floorDown: Double
    private let floorUp: Double
    private let holdDecay: Double
    private let lowDecay: Double
    private let fullDecay: Double
    private let hardDecay: Double

    // Delay hold updates to ~HOLD_LAG seconds so finer hops stay invariant to attack rise time.
    private let lagSteps: Int
    private var magRing: [[Float]]?
    private var e1Lag: [Float]?
    private var lagPos = 0

    // Short flat hold suppresses 2-hop harmonic beating and early room reflections.
    private let lowRingLen: Int
    private var r1: [Float]
    private var rPos = 0
    private var h1 = 0.0

    private let winLen: Int
    private var histLow: [Float]
    private var histPerc: [Float]
    private var histPos = 0
    private var histCount = 0
    private var scratch: [Float]
    private var scratch2: [Float]

    private var peak: [Double] = [-45.0, -45.0, -45.0, -45.0]
    private var avg: [Double] = [0.0, 0.0, 0.0, 0.0]
    private var hasAvg = false
    private var db: [Double] = [0.0, 0.0, 0.0, 0.0]
    private var floorDb = 0.0
    private var hasFloor = false
    private var steps = 0
    private var out = TvEarReading.zero
    private var fullAll = 0.0
    private var full1 = 0.0
    private var hardLow = 0.0
    private var hardPerc = 0.0
    private var since = 1.0
    private var last = 0.0
    private var heldHit = 0.0

    // Default 256-sample hop (~5.3 ms at 48 kHz) avoids beating against 60 fps frames so a
    // drum always lands well inside the 1024-sample window by the first frame after onset.
    init(sampleRate: Double, hop: Int = 256) {
        self.rate = sampleRate
        self.hop = hop
        let dt = Double(hop) / sampleRate
        self.dt = dt
        self.buf = [Float](repeating: 0, count: N)
        self.tail = [Float](repeating: 0, count: hop)
        self.re = [Float](repeating: 0, count: N)
        self.im = [Float](repeating: 0, count: N)
        self.reH = [Float](repeating: 0, count: NH)
        self.imH = [Float](repeating: 0, count: NH)
        self.pow = [Float](repeating: 0, count: HALF)
        self.magH = [Float](repeating: 0, count: HALF_H)
        self.holdH = [Float](repeating: 0, count: HALF_H)

        func makeBin(_ hz: Double, _ size: Int) -> Int {
            return max(1, min((size >> 1) - 2, Int(jsRound((hz * Double(size)) / sampleRate))))
        }

        self.bAllA = makeBin(40, N)
        self.bAllB = makeBin(10000, N)
        self.bBassA = makeBin(40, N)
        self.bBassB = makeBin(160, N)
        self.bMidA = makeBin(200, N)
        self.bMidB = makeBin(2000, N)
        self.bTrA = makeBin(2500, N)
        self.bTrB = makeBin(10000, N)
        self.lowA = makeBin(140, N)
        self.lowB = makeBin(260, N)
        self.hiA = makeBin(800, NH)
        self.hiB = makeBin(2200, NH)
        self.hiC = makeBin(5000, NH)
        self.hiD = makeBin(11000, NH)
        self.invSqrtN3 = 1.0 / sqrt(Double(max(1, self.hiB - self.hiA)))
        self.invSqrtN4 = 1.0 / sqrt(Double(max(1, self.hiC - self.hiB)))
        self.invSqrtN5 = 1.0 / sqrt(Double(max(1, self.hiD - self.hiC)))

        self.avgAlpha = 1.0 - exp(-dt / 3.0)
        self.atkAlpha = 1.0 - exp(-dt / 0.015)
        self.relAlpha = 1.0 - exp(-dt / 0.16)
        self.floorDown = 1.0 - exp(-dt / 0.35)
        self.floorUp = 1.0 - exp(-dt / 15.0)
        self.holdDecay = exp(-dt / 0.09)
        self.lowDecay = exp(-dt / 0.06)
        self.fullDecay = exp(-dt / 6.0)
        self.hardDecay = exp(-dt / 8.0)

        let lagSteps = max(0, Int(jsRound(HOLD_LAG / dt)) - 1)
        self.lagSteps = lagSteps
        if lagSteps > 0 {
            self.magRing = (0..<lagSteps).map { _ in [Float](repeating: 0, count: HALF_H) }
            self.e1Lag = [Float](repeating: 0, count: lagSteps)
        } else {
            self.magRing = nil
            self.e1Lag = nil
        }

        let lowRingLen = max(2, Int(jsRound(0.032 / dt)))
        self.lowRingLen = lowRingLen
        self.r1 = [Float](repeating: 0, count: lowRingLen)

        let winLen = max(24, Int(jsRound(1.2 / dt)))
        self.winLen = winLen
        self.histLow = [Float](repeating: 0, count: winLen)
        self.histPerc = [Float](repeating: 0, count: winLen)
        self.scratch = [Float](repeating: 0, count: winLen)
        self.scratch2 = [Float](repeating: 0, count: winLen)
    }

    func bin(_ hz: Double, _ size: Int) -> Int {
        return max(1, min((size >> 1) - 2, Int(jsRound((hz * Double(size)) / rate))))
    }

    /** Feed samples as they come; any length. */
    func push(_ x: UnsafeBufferPointer<Float>) {
        let shift = N - hop
        for i in 0..<x.count {
            tail[fresh] = x[i]
            fresh += 1
            if fresh == hop {
                for j in 0..<shift {
                    buf[j] = buf[j + hop]
                }
                for j in 0..<hop {
                    buf[shift + j] = tail[j]
                }
                fresh = 0
                step()
            }
        }
    }

    func push(_ x: [Float]) {
        x.withUnsafeBufferPointer { push($0) }
    }

    private func medianThreshold(_ ring: [Float], _ count: Int, _ kMad: Double, _ base: Double) -> Double {
        if count == 0 { return base }
        for i in 0..<count { scratch[i] = ring[i] }
        shellSort(&scratch, count)
        let med = Double(scratch[count >> 1])
        for i in 0..<count { scratch2[i] = Float(abs(Double(scratch[i]) - med)) }
        shellSort(&scratch2, count)
        return med + kMad * Double(scratch2[count >> 1]) + base
    }

    func step() {
        let dt = self.dt
        for i in 0..<N {
            re[i] = Float(Double(buf[i]) * Double(WIN_LOW[i]))
            im[i] = 0
        }
        fftInPlace(&re, &im, PLAN_LOW)

        // Run a shorter window on the newest samples so high-frequency snare and brush
        // attacks are localized without adding lookahead wait.
        let off = N - NH
        for i in 0..<NH {
            reH[i] = Float(Double(buf[off + i]) * Double(WIN_HI[i]))
            imH[i] = 0
        }
        fftInPlace(&reH, &imH, PLAN_HI)

        var eAll = 0.0
        var eBass = 0.0
        var eMid = 0.0
        var eTr = 0.0
        for k in 1..<HALF {
            let rk = Double(re[k])
            let ik = Double(im[k])
            let p = (rk * rk + ik * ik) * SCALE_LOW
            pow[k] = Float(p)
            if k >= bAllA && k <= bAllB { eAll += p }
            if k >= bBassA && k <= bBassB { eBass += p }
            if k >= bMidA && k <= bMidB { eMid += p }
            if k >= bTrA && k <= bTrB { eTr += p }
        }
        for k in 1..<HALF_H {
            let rk = Double(reH[k])
            let ik = Double(imH[k])
            magH[k] = Float(sqrt((rk * rk + ik * ik) * SCALE_HI))
        }

        db[0] = 10.0 * log10(eAll + 1e-12)
        db[1] = 10.0 * log10(eBass + 1e-12)
        db[2] = 10.0 * log10(eMid + 1e-12)
        db[3] = 10.0 * log10(eTr + 1e-12)
        let dbLevel = db[0]
        steps += 1
        // Wait until the analysis buffer is full before seeding the room floor so a
        // half-empty first frame does not bias the floor 3 dB low on steady hiss.
        let bufFull = steps * hop >= N
        if bufFull {
            if !hasFloor {
                floorDb = dbLevel
                hasFloor = true
            } else {
                floorDb += (dbLevel - floorDb) * (dbLevel < floorDb ? floorDown : floorUp)
            }
        }
        let audible = bufFull && dbLevel > HARD_SILENCE && (dbLevel > NOISE_FREE || dbLevel > floorDb + NOISE_MARGIN)

        if !hasAvg {
            for i in 0..<4 { avg[i] = db[i] }
            hasAvg = true
        }
        for i in 0..<4 {
            // The loudest lately: up at once, down 1.5 dB a second, so a quiet song
            // after a loud one is heard again within ten seconds.
            let p = max(db[i], peak[i] - 1.5 * dt, FLOOR[i])
            peak[i] = p
            avg[i] += (db[i] - avg[i]) * avgAlpha
            let near = min(1.0, max(0.0, (db[i] - (p - RANGE)) / RANGE))
            let over = i == 0 ? 1.0 : min(1.0, max(0.0, 0.5 + (db[i] - avg[i]) / 14.0))
            let v = audible ? near * over : 0.0
            let prev: Double
            if i == 0 { prev = out.level }
            else if i == 1 { prev = out.bass }
            else if i == 2 { prev = out.mid }
            else { prev = out.treble }
            let next = prev + (v - prev) * (v > prev ? atkAlpha : relAlpha)
            if i == 0 { out.level = next }
            else if i == 1 { out.bass = next }
            else if i == 2 { out.mid = next }
            else { out.treble = next }
        }

        // Low channel: kick-punch energy in 140-260 Hz (above guitar chord fundamentals
        // and mains hum, below vowel F1).
        var p1 = 0.0
        for k in lowA..<lowB { p1 += Double(pow[k]) }
        let e1 = sqrt(p1)
        let allE = sqrt(eAll)
        fullAll = max(allE, fullAll * fullDecay)
        full1 = max(e1, full1 * fullDecay, LOW_FLOOR * fullAll)
        var m1 = h1 * lowDecay
        for i in 0..<lowRingLen {
            let rv = Double(r1[i])
            if rv > m1 { m1 = rv }
        }
        let sc1 = LOG_K / max(full1, 1e-9)
        let fLow = max(0.0, log1p(e1 * sc1) - log1p(m1 * sc1))
        var d1 = e1
        if lagSteps > 0 {
            d1 = Double(e1Lag![lagPos])
            e1Lag![lagPos] = Float(e1)
        }
        r1[rPos] = Float(d1)
        rPos = (rPos + 1) % lowRingLen
        h1 = max(d1, m1)

        // Broadband percussion channel: SuperFlux against a decaying per-bin hold
        // across three upper octaves (0.8-2.2, 2.2-5, 5-11 kHz).
        var d3 = 0.0
        var d4 = 0.0
        var d5 = 0.0
        for k in hiA..<hiB {
            let hm = Double(max(holdH[k - 1], holdH[k], holdH[k + 1]))
            let df = Double(magH[k]) - hm
            if df > 0 { d3 += df }
        }
        for k in hiB..<hiC {
            let hm = Double(max(holdH[k - 1], holdH[k], holdH[k + 1]))
            let df = Double(magH[k]) - hm
            if df > 0 { d4 += df }
        }
        for k in hiC..<hiD {
            let hm = Double(max(holdH[k - 1], holdH[k], holdH[k + 1]))
            let df = Double(magH[k]) - hm
            if df > 0 { d5 += df }
        }
        let percRaw = cbrt((d3 * invSqrtN3) * (d4 * invSqrtN4) * (d5 * invSqrtN5))
        if lagSteps > 0 {
            for k in 1..<HALF_H {
                holdH[k] = Float(max(Double(magRing![lagPos][k]), Double(holdH[k]) * holdDecay))
                magRing![lagPos][k] = magH[k]
            }
            lagPos = (lagPos + 1) % lagSteps
        } else {
            for k in 1..<HALF_H {
                holdH[k] = Float(max(Double(magH[k]), Double(holdH[k]) * holdDecay))
            }
        }
        let fPerc = percRaw / max(fullAll, 1e-9)

        let c = histCount
        let thrLow = medianThreshold(histLow, c, KMAD_LOW, THR_LOW)
        let thrPerc = medianThreshold(histPerc, c, KMAD_PERC, THR_PERC)
        since += dt
        var overLow = 0.0
        var overPerc = 0.0
        if c > 20 && audible {
            overLow = max(0.0, fLow - thrLow)
            overPerc = max(0.0, fPerc - thrPerc)
        }
        histLow[histPos] = Float(fLow)
        histPerc[histPos] = Float(fPerc)
        histPos = (histPos + 1) % winLen
        if histCount < winLen { histCount += 1 }

        // Per-channel running peak lets brushes and soft kicks press firmly without
        // letting loud snares drown out kicks.
        hardLow = max(overLow, hardLow * hardDecay, HARD_MIN)
        hardPerc = max(overPerc, hardPerc * hardDecay, HARD_MIN / PERC_SCALE)
        let hitLow = overLow > 0 ? overLow / hardLow : 0.0
        let hitPerc = overPerc > 0 ? overPerc / hardPerc : 0.0
        let hit = hitLow > hitPerc ? hitLow : hitPerc
        if hit > 0.12 && (since > LOCKOUT || (since > RETRIG_AFTER && hit > RETRIG_MULT * last)) {
            if hit > heldHit { heldHit = hit }
            last = hit
            since = 0
        }
    }

    /** The numbers to send. A hit is handed over once, so none is lost or doubled. */
    func measure() -> TvEarReading {
        let m = TvEarReading(level: out.level, bass: out.bass, mid: out.mid, treble: out.treble, hit: heldHit)
        heldHit = 0
        return m
    }
}

/**
 Eight-byte measure packet framing, ported from the TV ear kit's `link/measures.mjs`.
 */
final class TvMeasureSender {
    static let VERSION: UInt8 = 1
    static let BYTES = 8
    static let PER_SECOND = 30

    private var count = 0
    private var hits = 0
    private var hard = 0.0
    private var pending = 0.0
    private var now: TvEarReading?

    private static func byte(_ v: Double) -> UInt8 {
        let scaled = v.isFinite ? v * 255.0 : 0.0
        return UInt8(max(0, min(255, Int(jsRound(scaled)))))
    }

    /** Every measure the ear makes goes in, so that no hit falls between two packets. */
    func hear(_ m: TvEarReading) {
        now = m
        if m.hit > 0 {
            if pending == 0 { hits = (hits + 1) & 255 }
            pending = max(pending, m.hit)
            hard = pending
        }
    }

    func packet() -> [UInt8] {
        let m = now ?? TvEarReading.zero
        let p: [UInt8] = [
            Self.VERSION,
            UInt8(count),
            Self.byte(m.level),
            Self.byte(m.bass),
            Self.byte(m.mid),
            Self.byte(m.treble),
            Self.byte(hard),
            UInt8(hits)
        ]
        count = (count + 1) & 255
        pending = 0
        return p
    }
}
