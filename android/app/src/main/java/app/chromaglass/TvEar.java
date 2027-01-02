package app.chromaglass;

/**
 * Sound to five numbers, ported line for line from the TV ear kit's `ear/ear.mjs`,
 * with {@link Sender} ported from `link/measures.mjs`.
 *
 * Runs on the phone inside {@link TvEarService}; only what {@link #measure()}
 * returns ever leaves the phone, never a sample of the sound.
 *
 *   level, bass, mid, treble   0..1, against the loudest the last while has been
 *   hit                        0..1, the attack of a drum or a chord, 0 between them
 *
 * Arithmetic runs in double and stores back into float arrays to match JavaScript's
 * Float32Array behavior in `ear/ear.mjs`, so measures and drums agree across platforms.
 */
public final class TvEar {

    public static final class Reading {
        public final double level;
        public final double bass;
        public final double mid;
        public final double treble;
        public final double hit;

        public Reading(double level, double bass, double mid, double treble, double hit) {
            this.level = level;
            this.bass = bass;
            this.mid = mid;
            this.treble = treble;
            this.hit = hit;
        }
    }

    /**
     * A room's profile, applied to a reading before the sender hears it: the same
     * arithmetic, in the same order, as `applyRoomCalibration` in
     * `src/lib/tvRoomCalib.ts`.
     *
     * Why it is here and not only in the page: the page's own ear (the one the
     * profile was first written for) is not the ear that runs in the app. This
     * class's listener is, and it sends measures to the TV by itself, with the
     * screen off and the page asleep, so a profile that lived only in the page
     * never reached a measure. It sits beside {@link Reading} with no Android in
     * it so that the check can compile this one file and hold every number it
     * gives against the page's rule, as it does for the ear.
     *
     * The limits below are the page's limits, applied to whatever arrives, so a
     * profile that was stored wrongly (a number missing, or not a number) is
     * treated here exactly as the page treats it: a missing floor is no floor, a
     * missing gain is the lowest gain, a missing band is left as it is.
     */
    public static final class Calibration {
        private final double floor;
        private final double gain;
        private final double eqB;
        private final double eqM;
        private final double eqT;

        public Calibration(double noiseFloor, double inputGain, double bass, double mid, double treble) {
            this.floor = clamp(noiseFloor, 0.0, 0.45);
            this.gain = clamp(inputGain, 0.35, 3.0);
            this.eqB = clamp(bass, 0.5, 2.0);
            this.eqM = clamp(mid, 0.5, 2.0);
            this.eqT = clamp(treble, 0.5, 2.0);
        }

        /** JavaScript's `Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo`. */
        private static double clamp(double v, double lo, double hi) {
            if (Double.isNaN(v) || Double.isInfinite(v)) return lo;
            return Math.max(lo, Math.min(hi, v));
        }

        private double shape(double v, double bandGate, double mult) {
            double raw = clamp(v, 0.0, 1.0);
            double g = raw <= bandGate ? 0.0 : (raw - bandGate) / Math.max(0.15, 1.0 - bandGate);
            return clamp(g * gain * mult, 0.0, 1.0);
        }

        public Reading apply(Reading reading) {
            double rawLevel = clamp(reading.level, 0.0, 1.0);
            double gateDenom = Math.max(0.15, 1.0 - floor);
            double gatedLevel = rawLevel <= floor ? 0.0 : (rawLevel - floor) / gateDenom;
            double level = clamp(gatedLevel * gain, 0.0, 1.0);
            // Below the room's own noise the TV is told of silence in every
            // number, a drum included: a hit with no level under it is the room.
            if (level <= 0.001) return new Reading(0.0, 0.0, 0.0, 0.0, 0.0);
            double bandGate = floor * 0.72;
            return new Reading(
                level,
                shape(reading.bass, bandGate, eqB),
                shape(reading.mid, bandGate, eqM),
                shape(reading.treble, bandGate, eqT),
                clamp(clamp(reading.hit, 0.0, 1.0) * Math.sqrt(gain * eqB), 0.0, 1.0)
            );
        }
    }

    private static final class FftPlan {
        final int size;
        final int[] rev;
        final double[] wr;
        final double[] wi;

        FftPlan(int size, int[] rev, double[] wr, double[] wi) {
            this.size = size;
            this.rev = rev;
            this.wr = wr;
            this.wi = wi;
        }
    }

    private static final int N = 1024;                      // low-band window for bass pitch resolution
    private static final int HALF = N >> 1;
    private static final int NH = 512;                      // short window for sharp snare/brush timing
    private static final int HALF_H = NH >> 1;

    private static final FftPlan PLAN_LOW = makeFftPlan(N);
    private static final FftPlan PLAN_HI = makeFftPlan(NH);
    private static final float[] WIN_LOW = makeHannWindow(N);
    private static final float[] WIN_HI = makeHannWindow(NH);
    private static final double SCALE_LOW = (16.0 / (3.0 * N * N)) * 2.0;
    private static final double SCALE_HI = (16.0 / (3.0 * NH * NH)) * 2.0;

    private static final double HARD_SILENCE = -88.0;       // dBFS floor for digital silence
    private static final double NOISE_FREE = -58.0;         // above this a signal is clearly over room hiss
    private static final double NOISE_MARGIN = 4.0;         // dB above tracked room floor required below NOISE_FREE
    private static final double[] FLOOR = {-54.0, -58.0, -58.0, -72.0};
    private static final double RANGE = 26.0;               // dB from "barely there" to full

    private static final double LOG_K = 1.0;                // gentle log1p keeps guitar strums under kicks riding on bass
    private static final double LOW_FLOOR = 0.15;           // keeps silent bass bands from amplifying hiss or hum
    private static final double THR_LOW = 0.22;
    private static final double THR_PERC = 0.015;
    private static final double KMAD_LOW = 3.5;
    private static final double KMAD_PERC = 4.0;
    private static final double HARD_MIN = 0.15;
    private static final double PERC_SCALE = 10.0;          // matches percussion margin floor to low margin floor
    private static final double HOLD_LAG = 0.0107;          // ~10.7 ms comparison lag stops rising attacks from self-masking
    private static final double LOCKOUT = 0.14;
    private static final double RETRIG_AFTER = 0.045;       // avoids double-firing a drum's own two-hop rise
    private static final double RETRIG_MULT = 1.3;          // lets a real drum break through a weak prior ripple

    private static FftPlan makeFftPlan(int size) {
        int[] rev = new int[size];
        for (int i = 0; i < size; i++) {
            int x = i;
            int y = 0;
            for (int b = 1; b < size; b <<= 1) {
                y = (y << 1) | (x & 1);
                x >>= 1;
            }
            rev[i] = y;
        }
        int stages = (int) Math.round(Math.log(size) / Math.log(2.0));
        double[] wr = new double[stages];
        double[] wi = new double[stages];
        for (int s = 0; s < stages; s++) {
            double a = (-2.0 * Math.PI) / (2 << s);
            wr[s] = Math.cos(a);
            wi[s] = Math.sin(a);
        }
        return new FftPlan(size, rev, wr, wi);
    }

    private static float[] makeHannWindow(int size) {
        float[] win = new float[size];
        for (int i = 0; i < size; i++) {
            win[i] = (float) (0.5 - 0.5 * Math.cos((2.0 * Math.PI * i) / size));
        }
        return win;
    }

    private static void fftInPlace(float[] re, float[] im, FftPlan plan) {
        int n = plan.size;
        int[] rev = plan.rev;
        double[] wrTab = plan.wr;
        double[] wiTab = plan.wi;
        for (int i = 0; i < n; i++) {
            int j = rev[i];
            if (i < j) {
                float t = re[i];
                re[i] = re[j];
                re[j] = t;
            }
        }
        for (int len = 2, s = 0; len <= n; len <<= 1, s++) {
            double wr = wrTab[s];
            double wi = wiTab[s];
            int h = len >> 1;
            for (int i = 0; i < n; i += len) {
                double cr = 1.0;
                double ci = 0.0;
                for (int k = i; k < i + h; k++) {
                    double reKH = re[k + h];
                    double imKH = im[k + h];
                    double reK = re[k];
                    double imK = im[k];
                    double xr = reKH * cr - imKH * ci;
                    double xi = reKH * ci + imKH * cr;
                    re[k + h] = (float) (reK - xr);
                    im[k + h] = (float) (imK - xi);
                    re[k] = (float) (reK + xr);
                    im[k] = (float) (imK + xi);
                    double t = cr * wr - ci * wi;
                    ci = cr * wi + ci * wr;
                    cr = t;
                }
            }
        }
    }

    private static void shellSort(float[] arr, int count) {
        for (int gap = count >> 1; gap > 0; gap >>= 1) {
            for (int i = gap; i < count; i++) {
                float v = arr[i];
                int j = i;
                while (j >= gap && arr[j - gap] > v) {
                    arr[j] = arr[j - gap];
                    j -= gap;
                }
                arr[j] = v;
            }
        }
    }

    private static double jsRound(double x) {
        return Math.floor(x + 0.5);
    }

    private final double rate;
    private final int hop;
    private final double dt;
    private final float[] buf;
    private final float[] tail;
    private int fresh = 0;
    private final float[] re;
    private final float[] im;
    private final float[] reH;
    private final float[] imH;
    private final float[] pow;
    private final float[] magH;
    private final float[] holdH;

    // Precomputed band bin indices so step() allocates nothing and skips lookups.
    private final int bAllA, bAllB;
    private final int bBassA, bBassB;
    private final int bMidA, bMidB;
    private final int bTrA, bTrB;
    private final int lowA, lowB;
    private final int hiA, hiB, hiC, hiD;
    private final double invSqrtN3, invSqrtN4, invSqrtN5;

    // Precomputed exponential decay coefficients for this sample rate and hop.
    private final double avgAlpha;
    private final double atkAlpha;
    private final double relAlpha;
    private final double floorDown;
    private final double floorUp;
    private final double holdDecay;
    private final double lowDecay;
    private final double fullDecay;
    private final double hardDecay;

    // Delay hold updates to ~HOLD_LAG seconds so finer hops stay invariant to attack rise time.
    private final int lagSteps;
    private final float[][] magRing;
    private final float[] e1Lag;
    private int lagPos = 0;

    // Short flat hold suppresses 2-hop harmonic beating and early room reflections.
    private final int lowRingLen;
    private final float[] r1;
    private int rPos = 0;
    private double h1 = 0.0;

    private final int winLen;
    private final float[] histLow;
    private final float[] histPerc;
    private int histPos = 0;
    private int histCount = 0;
    private final float[] scratch;
    private final float[] scratch2;

    private final double[] peak = {-45.0, -45.0, -45.0, -45.0};
    private final double[] avg = new double[4];
    private boolean hasAvg = false;
    private final double[] db = new double[4];
    private double floorDb = 0.0;
    private boolean hasFloor = false;
    private int steps = 0;
    private double outLevel = 0.0;
    private double outBass = 0.0;
    private double outMid = 0.0;
    private double outTreble = 0.0;
    private double fullAll = 0.0;
    private double full1 = 0.0;
    private double hardLow = 0.0;
    private double hardPerc = 0.0;
    private double since = 1.0;
    private double last = 0.0;
    private double heldHit = 0.0;

    public TvEar(double sampleRate) {
        this(sampleRate, 256);
    }

    // Default 256-sample hop (~5.3 ms at 48 kHz) avoids beating against 60 fps frames so a
    // drum always lands well inside the 1024-sample window by the first frame after onset.
    public TvEar(double sampleRate, int hop) {
        this.rate = sampleRate;
        this.hop = hop;
        this.dt = hop / sampleRate;
        this.buf = new float[N];
        this.tail = new float[hop];
        this.re = new float[N];
        this.im = new float[N];
        this.reH = new float[NH];
        this.imH = new float[NH];
        this.pow = new float[HALF];
        this.magH = new float[HALF_H];
        this.holdH = new float[HALF_H];

        this.bAllA = bin(40, N);
        this.bAllB = bin(10000, N);
        this.bBassA = bin(40, N);
        this.bBassB = bin(160, N);
        this.bMidA = bin(200, N);
        this.bMidB = bin(2000, N);
        this.bTrA = bin(2500, N);
        this.bTrB = bin(10000, N);
        this.lowA = bin(140, N);
        this.lowB = bin(260, N);
        this.hiA = bin(800, NH);
        this.hiB = bin(2200, NH);
        this.hiC = bin(5000, NH);
        this.hiD = bin(11000, NH);
        this.invSqrtN3 = 1.0 / Math.sqrt(Math.max(1, this.hiB - this.hiA));
        this.invSqrtN4 = 1.0 / Math.sqrt(Math.max(1, this.hiC - this.hiB));
        this.invSqrtN5 = 1.0 / Math.sqrt(Math.max(1, this.hiD - this.hiC));

        this.avgAlpha = 1.0 - Math.exp(-dt / 3.0);
        this.atkAlpha = 1.0 - Math.exp(-dt / 0.015);
        this.relAlpha = 1.0 - Math.exp(-dt / 0.16);
        this.floorDown = 1.0 - Math.exp(-dt / 0.35);
        this.floorUp = 1.0 - Math.exp(-dt / 15.0);
        this.holdDecay = Math.exp(-dt / 0.09);
        this.lowDecay = Math.exp(-dt / 0.06);
        this.fullDecay = Math.exp(-dt / 6.0);
        this.hardDecay = Math.exp(-dt / 8.0);

        this.lagSteps = Math.max(0, (int) jsRound(HOLD_LAG / dt) - 1);
        if (this.lagSteps > 0) {
            this.magRing = new float[this.lagSteps][HALF_H];
            this.e1Lag = new float[this.lagSteps];
        } else {
            this.magRing = null;
            this.e1Lag = null;
        }

        this.lowRingLen = Math.max(2, (int) jsRound(0.032 / dt));
        this.r1 = new float[this.lowRingLen];

        this.winLen = Math.max(24, (int) jsRound(1.2 / dt));
        this.histLow = new float[this.winLen];
        this.histPerc = new float[this.winLen];
        this.scratch = new float[this.winLen];
        this.scratch2 = new float[this.winLen];
    }

    public int bin(double hz, int size) {
        return Math.max(1, Math.min((size >> 1) - 2, (int) jsRound((hz * size) / rate)));
    }

    /** Feed samples as they come; any length. */
    public void push(float[] x) {
        push(x, 0, x.length);
    }

    /** Feed a slice of samples; any length. */
    public void push(float[] x, int offset, int length) {
        int shift = N - hop;
        int end = offset + length;
        for (int i = offset; i < end; i++) {
            tail[fresh++] = x[i];
            if (fresh == hop) {
                System.arraycopy(buf, hop, buf, 0, shift);
                System.arraycopy(tail, 0, buf, shift, hop);
                fresh = 0;
                step();
            }
        }
    }

    private double medianThreshold(float[] ring, int count, double kMad, double base) {
        if (count == 0) return base;
        float[] s = scratch;
        float[] s2 = scratch2;
        System.arraycopy(ring, 0, s, 0, count);
        shellSort(s, count);
        double med = s[count >> 1];
        for (int i = 0; i < count; i++) {
            s2[i] = (float) Math.abs(s[i] - med);
        }
        shellSort(s2, count);
        return med + kMad * s2[count >> 1] + base;
    }

    public void step() {
        double dtLocal = this.dt;
        for (int i = 0; i < N; i++) {
            re[i] = (float) ((double) buf[i] * (double) WIN_LOW[i]);
            im[i] = 0.0f;
        }
        fftInPlace(re, im, PLAN_LOW);

        // Run a shorter window on the newest samples so high-frequency snare and brush
        // attacks are localized without adding lookahead wait.
        int off = N - NH;
        for (int i = 0; i < NH; i++) {
            reH[i] = (float) ((double) buf[off + i] * (double) WIN_HI[i]);
            imH[i] = 0.0f;
        }
        fftInPlace(reH, imH, PLAN_HI);

        double eAll = 0.0;
        double eBass = 0.0;
        double eMid = 0.0;
        double eTr = 0.0;
        for (int k = 1; k < HALF; k++) {
            double rk = re[k];
            double ik = im[k];
            double p = (rk * rk + ik * ik) * SCALE_LOW;
            pow[k] = (float) p;
            if (k >= bAllA && k <= bAllB) eAll += p;
            if (k >= bBassA && k <= bBassB) eBass += p;
            if (k >= bMidA && k <= bMidB) eMid += p;
            if (k >= bTrA && k <= bTrB) eTr += p;
        }
        for (int k = 1; k < HALF_H; k++) {
            double rk = reH[k];
            double ik = imH[k];
            magH[k] = (float) Math.sqrt((rk * rk + ik * ik) * SCALE_HI);
        }

        db[0] = 10.0 * Math.log10(eAll + 1e-12);
        db[1] = 10.0 * Math.log10(eBass + 1e-12);
        db[2] = 10.0 * Math.log10(eMid + 1e-12);
        db[3] = 10.0 * Math.log10(eTr + 1e-12);
        double dbLevel = db[0];
        steps++;
        // Wait until the analysis buffer is full before seeding the room floor so a
        // half-empty first frame does not bias the floor 3 dB low on steady hiss.
        boolean bufFull = steps * hop >= N;
        if (bufFull) {
            if (!hasFloor) {
                floorDb = dbLevel;
                hasFloor = true;
            } else {
                floorDb += (dbLevel - floorDb) * (dbLevel < floorDb ? floorDown : floorUp);
            }
        }
        boolean audible = bufFull && dbLevel > HARD_SILENCE
            && (dbLevel > NOISE_FREE || dbLevel > floorDb + NOISE_MARGIN);

        if (!hasAvg) {
            System.arraycopy(db, 0, avg, 0, 4);
            hasAvg = true;
        }
        for (int i = 0; i < 4; i++) {
            // The loudest lately: up at once, down 1.5 dB a second, so a quiet song
            // after a loud one is heard again within ten seconds.
            double p = Math.max(db[i], Math.max(peak[i] - 1.5 * dtLocal, FLOOR[i]));
            peak[i] = p;
            avg[i] += (db[i] - avg[i]) * avgAlpha;
            double near = Math.min(1.0, Math.max(0.0, (db[i] - (p - RANGE)) / RANGE));
            double over = i == 0 ? 1.0 : Math.min(1.0, Math.max(0.0, 0.5 + (db[i] - avg[i]) / 14.0));
            double v = audible ? near * over : 0.0;
            double prev = i == 0 ? outLevel : i == 1 ? outBass : i == 2 ? outMid : outTreble;
            double next = prev + (v - prev) * (v > prev ? atkAlpha : relAlpha);
            if (i == 0) outLevel = next;
            else if (i == 1) outBass = next;
            else if (i == 2) outMid = next;
            else outTreble = next;
        }

        // Low channel: kick-punch energy in 140-260 Hz (above guitar chord fundamentals
        // and mains hum, below vowel F1).
        double p1 = 0.0;
        for (int k = lowA; k < lowB; k++) p1 += pow[k];
        double e1 = Math.sqrt(p1);
        double allE = Math.sqrt(eAll);
        fullAll = Math.max(allE, fullAll * fullDecay);
        full1 = Math.max(e1, Math.max(full1 * fullDecay, LOW_FLOOR * fullAll));
        double m1 = h1 * lowDecay;
        for (int i = 0; i < lowRingLen; i++) {
            if (r1[i] > m1) m1 = r1[i];
        }
        double sc1 = LOG_K / Math.max(full1, 1e-9);
        double fLow = Math.max(0.0, Math.log1p(e1 * sc1) - Math.log1p(m1 * sc1));
        double d1 = e1;
        if (lagSteps > 0) {
            d1 = e1Lag[lagPos];
            e1Lag[lagPos] = (float) e1;
        }
        r1[rPos] = (float) d1;
        rPos = (rPos + 1) % lowRingLen;
        h1 = Math.max(d1, m1);

        // Broadband percussion channel: SuperFlux against a decaying per-bin hold
        // across three upper octaves (0.8-2.2, 2.2-5, 5-11 kHz).
        double d3 = 0.0;
        double d4 = 0.0;
        double d5 = 0.0;
        for (int k = hiA; k < hiB; k++) {
            double hm = Math.max(holdH[k - 1], Math.max(holdH[k], holdH[k + 1]));
            double df = magH[k] - hm;
            if (df > 0.0) d3 += df;
        }
        for (int k = hiB; k < hiC; k++) {
            double hm = Math.max(holdH[k - 1], Math.max(holdH[k], holdH[k + 1]));
            double df = magH[k] - hm;
            if (df > 0.0) d4 += df;
        }
        for (int k = hiC; k < hiD; k++) {
            double hm = Math.max(holdH[k - 1], Math.max(holdH[k], holdH[k + 1]));
            double df = magH[k] - hm;
            if (df > 0.0) d5 += df;
        }
        double percRaw = Math.cbrt((d3 * invSqrtN3) * (d4 * invSqrtN4) * (d5 * invSqrtN5));
        if (lagSteps > 0) {
            float[] delayed = magRing[lagPos];
            for (int k = 1; k < HALF_H; k++) {
                holdH[k] = (float) Math.max((double) delayed[k], (double) holdH[k] * holdDecay);
                delayed[k] = magH[k];
            }
            lagPos = (lagPos + 1) % lagSteps;
        } else {
            for (int k = 1; k < HALF_H; k++) {
                holdH[k] = (float) Math.max((double) magH[k], (double) holdH[k] * holdDecay);
            }
        }
        double fPerc = percRaw / Math.max(fullAll, 1e-9);

        int c = histCount;
        double thrLow = medianThreshold(histLow, c, KMAD_LOW, THR_LOW);
        double thrPerc = medianThreshold(histPerc, c, KMAD_PERC, THR_PERC);
        since += dtLocal;
        double overLow = 0.0;
        double overPerc = 0.0;
        if (c > 20 && audible) {
            overLow = Math.max(0.0, fLow - thrLow);
            overPerc = Math.max(0.0, fPerc - thrPerc);
        }
        histLow[histPos] = (float) fLow;
        histPerc[histPos] = (float) fPerc;
        histPos = (histPos + 1) % winLen;
        if (histCount < winLen) histCount++;

        // Per-channel running peak lets brushes and soft kicks press firmly without
        // letting loud snares drown out kicks.
        hardLow = Math.max(overLow, Math.max(hardLow * hardDecay, HARD_MIN));
        hardPerc = Math.max(overPerc, Math.max(hardPerc * hardDecay, HARD_MIN / PERC_SCALE));
        double hitLow = overLow > 0.0 ? overLow / hardLow : 0.0;
        double hitPerc = overPerc > 0.0 ? overPerc / hardPerc : 0.0;
        double hit = hitLow > hitPerc ? hitLow : hitPerc;
        if (hit > 0.12 && (since > LOCKOUT || (since > RETRIG_AFTER && hit > RETRIG_MULT * last))) {
            if (hit > heldHit) heldHit = hit;
            last = hit;
            since = 0.0;
        }
    }

    /** The numbers to send. A hit is handed over once, so none is lost or doubled. */
    public Reading measure() {
        Reading m = new Reading(outLevel, outBass, outMid, outTreble, heldHit);
        heldHit = 0.0;
        return m;
    }

    /**
     * Eight-byte measure packet framing, ported from the TV ear kit's `link/measures.mjs`.
     */
    public static final class Sender {
        public static final int VERSION = 1;
        public static final int BYTES = 8;
        public static final int PER_SECOND = 30;

        private int count = 0;
        private int hits = 0;
        private double hard = 0.0;
        private double pending = 0.0;
        private Reading now = null;

        private static byte toByte(double v) {
            double scaled = (!Double.isNaN(v) && !Double.isInfinite(v)) ? v * 255.0 : 0.0;
            int n = (int) jsRound(scaled);
            if (n < 0) n = 0;
            else if (n > 255) n = 255;
            return (byte) n;
        }

        /** Every measure the ear makes goes in, so that no hit falls between two packets. */
        public void hear(Reading m) {
            now = m;
            if (m.hit > 0.0) {
                if (pending == 0.0) hits = (hits + 1) & 255;
                if (m.hit > pending) pending = m.hit;
                hard = pending;
            }
        }

        public byte[] packet() {
            double level = now != null ? now.level : 0.0;
            double bass = now != null ? now.bass : 0.0;
            double mid = now != null ? now.mid : 0.0;
            double treble = now != null ? now.treble : 0.0;
            byte[] p = new byte[] {
                (byte) VERSION,
                (byte) count,
                toByte(level),
                toByte(bass),
                toByte(mid),
                toByte(treble),
                toByte(hard),
                (byte) hits
            };
            count = (count + 1) & 255;
            pending = 0.0;
            return p;
        }
    }
}
