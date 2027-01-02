package app.chromaglass;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.AudioRecordingConfiguration;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import java.util.List;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

/**
 * Foreground microphone service for TV Ear on Android.
 *
 * Captures room audio with {@link AudioRecord} (preferring
 * {@link MediaRecorder.AudioSource#UNPROCESSED} when the device supports it,
 * falling back to {@link MediaRecorder.AudioSource#VOICE_RECOGNITION}), runs
 * {@link TvEar} and {@link TvEar.Sender} on a dedicated thread, sends 12-byte
 * UDP measures at 30 Hz and {@code {"still":1}} keepalives every 5 s through
 * the active {@link Transport}, reports levels ~10 times a second, and shows a
 * persistent notification with a Stop button while listening.
 *
 * Raw audio never leaves this service or the phone.
 */
public class TvEarService extends Service {

    static final String ACTION_START = "app.chromaglass.TV_EAR_START";
    static final String ACTION_STOP = "app.chromaglass.TV_EAR_STOP";
    static final String EXTRA_TOKEN = "token";
    static final String EXTRA_TV_NAME = "tv_name";
    private static final String EXTRA_START_TOKEN = "start_token";

    private static final String CHANNEL_ID = "tv_ear";
    private static final int NOTIFICATION_ID = 47801;
    private static final int READ_CHUNK_FRAMES = 512;
    private static final int[] CANDIDATE_RATES = {48000, 44100};
    private static final double MEASURES_PER_SECOND = 60.0;
    private static final int PACKET_EVERY_MEASURES = 2;  // 30 Hz over UDP
    private static final int LEVEL_EVERY_MEASURES = 6;   // ~10 Hz across the bridge
    private static final long STILL_MS = 5000L;
    private static final long QUIET_MS = 15000L;
    private static final long HEARTBEAT_MS = 500L;

    interface Transport {
        boolean isLinked();
        void sendMeasure(byte[] twelveBytes);
        void sendStill();
        long getLastHeardMs();
        long getLastSaidMs();
        /**
         * The reading the TV was sent, then the same moment's reading before the
         * room's profile shaped it. A calibration run on the page is made of the
         * second four: a profile worked out from readings a profile had already
         * shaped would measure its own gate, not the room.
         */
        void onLevel(
            double level, double bass, double mid, double treble, double hit,
            double rawLevel, double rawBass, double rawMid, double rawTreble
        );
        void onListeningChanged(boolean active, String reason);
        void onQuietTimeout();
    }

    private static final Object STATIC_LOCK = new Object();
    private static Transport activeTransport;
    private static TvEarService runningInstance;
    private static volatile boolean running = false;
    private static long latestStartToken = 0L;

    /**
     * The room's profile, or null for none. It is the plugin's to set and this
     * service's capture thread's to read, once a measure, so it is one volatile
     * reference to an object that never changes: a change made while listening
     * is heard by the very next measure, with no lock taken sixty times a second.
     * It is static, like the transport, because the plugin sets it before it
     * asks for the service to start, and the service object does not exist yet.
     */
    private static volatile TvEar.Calibration calibration;

    static void setCalibration(TvEar.Calibration next) {
        calibration = next;
    }

    static void setTransport(Transport transport) {
        synchronized (STATIC_LOCK) {
            activeTransport = transport;
        }
    }

    static void clearTransport(Transport transport) {
        synchronized (STATIC_LOCK) {
            if (activeTransport == transport) {
                activeTransport = null;
            }
        }
    }

    static boolean isRunning() {
        return running;
    }

    static void start(Context context, byte[] token, String tvName) {
        final long startToken;
        synchronized (STATIC_LOCK) {
            startToken = ++latestStartToken;
        }
        Intent intent = new Intent(context, TvEarService.class);
        intent.setAction(ACTION_START);
        intent.putExtra(EXTRA_TOKEN, token);
        intent.putExtra(EXTRA_TV_NAME, tvName);
        intent.putExtra(EXTRA_START_TOKEN, startToken);
        ContextCompat.startForegroundService(context, intent);
    }

    static void stopFromPlugin(String reason) {
        final TvEarService svc;
        synchronized (STATIC_LOCK) {
            latestStartToken++;
            svc = runningInstance;
        }
        if (svc != null) {
            svc.stopSession(reason, true);
        }
    }

    private final Object sessionLock = new Object();
    private volatile boolean capturing = false;
    private long sessionGen = 0;
    private Thread captureThread;
    private AudioRecord activeRecord;
    private AudioManager audioManager;
    private AudioManager.AudioRecordingCallback recordingCallback;
    private ScheduledExecutorService heartbeatExecutor;
    private ScheduledFuture<?> heartbeatFuture;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        synchronized (STATIC_LOCK) {
            runningInstance = this;
        }
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : null;
        if (ACTION_STOP.equals(action)) {
            stopSession("stopped", true);
            return START_NOT_STICKY;
        }

        byte[] token = intent != null ? intent.getByteArrayExtra(EXTRA_TOKEN) : null;
        String tvName = cleanName(intent != null ? intent.getStringExtra(EXTRA_TV_NAME) : null);
        long startToken = intent != null ? intent.getLongExtra(EXTRA_START_TOKEN, -1L) : -1L;

        // Call startForeground immediately on start so Android never raises
        // ForegroundServiceDidNotStartInTimeException, even if we bail out right after.
        boolean startedForeground = startForegroundCompat(buildNotification(tvName));
        if (!startedForeground) {
            notifyStopped("mic-refused");
            stopSelf();
            return START_NOT_STICKY;
        }

        // Bail out if Stop, unlink, or a newer Listen arrived while startService was queued.
        synchronized (STATIC_LOCK) {
            if (startToken != latestStartToken) {
                ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
                stopSelf();
                return START_NOT_STICKY;
            }
        }

        if (token == null || token.length != 4) {
            stopSession("error", true);
            return START_NOT_STICKY;
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED) {
            stopSession("mic-refused", true);
            return START_NOT_STICKY;
        }

        Transport transport = getTransport();
        if (transport == null || !transport.isLinked()) {
            stopSession("closed", true);
            return START_NOT_STICKY;
        }

        startCapture(token, transport);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        stopSession(null, false);
        synchronized (STATIC_LOCK) {
            if (runningInstance == this) {
                runningInstance = null;
            }
        }
        super.onDestroy();
    }

    private Transport getTransport() {
        synchronized (STATIC_LOCK) {
            return activeTransport;
        }
    }

    private boolean startForegroundCompat(Notification notification) {
        try {
            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                : 0;
            ServiceCompat.startForeground(this, NOTIFICATION_ID, notification, type);
            return true;
        } catch (SecurityException | IllegalStateException e) {
            return false;
        }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "TV Ear",
                    NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("Shown while ChromaGlass listens to the room for your TV.");
                channel.setShowBadge(false);
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String tvName) {
        String label = tvName.isEmpty() ? "your TV" : tvName;

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, TvEarService.class);
        stopIntent.setAction(ACTION_STOP);
        PendingIntent stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("ChromaGlass is listening for " + label)
            .setContentText("The sound stays on this phone.")
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(contentIntent)
            .addAction(0, "Stop", stopPending)
            .build();
    }

    private void startCapture(final byte[] token, final Transport transport) {
        stopCaptureOnly();

        final AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        final RecordSetup setup = openAudioRecord(am);
        if (setup == null) {
            stopSession("no-mic", true);
            return;
        }

        final long myGen;
        synchronized (sessionLock) {
            myGen = ++sessionGen;
            capturing = true;
            running = true;
            activeRecord = setup.record;
            audioManager = am;
        }

        registerRecordingCallback(am, setup.record.getAudioSessionId(), myGen);
        startHeartbeat(myGen, transport);

        try {
            setup.record.startRecording();
        } catch (IllegalStateException e) {
            stopSessionIfCurrent(myGen, "mic-busy", true);
            return;
        }

        transport.onListeningChanged(true, null);

        Thread thread = new Thread(() -> runLoop(myGen, setup, token, transport, am), "tv-ear-audio");
        thread.setPriority(Thread.MAX_PRIORITY);
        synchronized (sessionLock) {
            captureThread = thread;
        }
        thread.start();
    }

    private void registerRecordingCallback(AudioManager am, final int sessionId, final long myGen) {
        if (am == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return;
        AudioManager.AudioRecordingCallback cb = new AudioManager.AudioRecordingCallback() {
            @Override
            public void onRecordingConfigChanged(List<AudioRecordingConfiguration> configs) {
                if (configs == null) return;
                synchronized (sessionLock) {
                    if (!capturing || sessionGen != myGen) return;
                }
                for (AudioRecordingConfiguration cfg : configs) {
                    if (cfg.getClientAudioSessionId() == sessionId && cfg.isClientSilenced()) {
                        // Another app or a call silenced our capture; stop only if this session is still current.
                        stopSessionIfCurrent(myGen, "interrupted", true);
                        return;
                    }
                }
            }
        };
        try {
            am.registerAudioRecordingCallback(cb, null);
            synchronized (sessionLock) {
                recordingCallback = cb;
            }
        } catch (RuntimeException ignored) {
            // Fall back to mode checks inside runLoop.
        }
    }

    private void startHeartbeat(final long myGen, final Transport transport) {
        synchronized (sessionLock) {
            if (heartbeatExecutor == null || heartbeatExecutor.isShutdown()) {
                heartbeatExecutor = Executors.newSingleThreadScheduledExecutor();
            }
            if (heartbeatFuture != null) {
                heartbeatFuture.cancel(false);
            }
            heartbeatFuture = heartbeatExecutor.scheduleAtFixedRate(() -> {
                synchronized (sessionLock) {
                    if (!capturing || sessionGen != myGen) return;
                }
                if (!transport.isLinked()) {
                    stopSessionIfCurrent(myGen, "closed", true);
                    return;
                }
                long now = SystemClock.elapsedRealtime();
                long lastHeard = transport.getLastHeardMs();
                if (now >= lastHeard && now - lastHeard >= QUIET_MS) {
                    if (stopSessionIfCurrent(myGen, "gone", true)) {
                        transport.onQuietTimeout();
                    }
                    return;
                }
                long lastSaid = transport.getLastSaidMs();
                if (now >= lastSaid && now - lastSaid >= STILL_MS) {
                    transport.sendStill();
                }
            }, HEARTBEAT_MS, HEARTBEAT_MS, TimeUnit.MILLISECONDS);
        }
    }

    private void runLoop(
        long myGen,
        RecordSetup setup,
        byte[] token,
        Transport transport,
        AudioManager am
    ) {
        TvEar ear = new TvEar(setup.sampleRate);
        TvEar.Sender sender = new TvEar.Sender();
        double sampleCursor = 0.0;
        double samplesPerMeasure = setup.sampleRate / MEASURES_PER_SECOND;
        double nextMeasureAt = samplesPerMeasure;
        int measureCount = 0;
        double peakHit = 0.0;

        float[] floatBuf = new float[READ_CHUNK_FRAMES];
        short[] shortBuf = setup.isFloat ? null : new short[READ_CHUNK_FRAMES];
        byte[] payload = new byte[12];
        System.arraycopy(token, 0, payload, 0, 4);

        String stopReason = null;
        try {
            while (true) {
                synchronized (sessionLock) {
                    if (!capturing || sessionGen != myGen) break;
                }
                if (!transport.isLinked()) {
                    stopReason = "closed";
                    break;
                }
                if (am != null) {
                    int mode = am.getMode();
                    if (mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION) {
                        stopReason = "interrupted";
                        break;
                    }
                }

                int read;
                if (setup.isFloat) {
                    read = setup.record.read(floatBuf, 0, READ_CHUNK_FRAMES, AudioRecord.READ_BLOCKING);
                } else {
                    read = setup.record.read(shortBuf, 0, READ_CHUNK_FRAMES);
                    if (read > 0) {
                        for (int i = 0; i < read; i++) {
                            floatBuf[i] = shortBuf[i] / 32768.0f;
                        }
                    }
                }
                if (read < 0) {
                    stopReason = "interrupted";
                    break;
                }
                if (read == 0) continue;

                int pos = 0;
                while (pos < read) {
                    int remaining = read - pos;
                    int needed = (int) Math.ceil(nextMeasureAt - sampleCursor);
                    int take = Math.max(1, Math.min(remaining, needed));
                    ear.push(floatBuf, pos, take);
                    pos += take;
                    sampleCursor += take;

                    if (sampleCursor + 1e-6 >= nextMeasureAt) {
                        nextMeasureAt += samplesPerMeasure;
                        // The room's profile shapes the reading before the sender
                        // hears it, so what the TV is sent is what the page's own
                        // ear would have sent (`tvEarListen.ts` does the same two
                        // steps). The reference is read once a measure: the page
                        // takes the profile away for a calibration run and gives
                        // the new one back after, while this loop keeps running.
                        TvEar.Reading raw = ear.measure();
                        TvEar.Calibration room = calibration;
                        TvEar.Reading m = room != null ? room.apply(raw) : raw;
                        sender.hear(m);
                        if (m.hit > peakHit) peakHit = m.hit;
                        measureCount++;

                        if (measureCount % PACKET_EVERY_MEASURES == 0) {
                            byte[] pkt = sender.packet();
                            System.arraycopy(pkt, 0, payload, 4, 8);
                            byte[] packetCopy = new byte[12];
                            System.arraycopy(payload, 0, packetCopy, 0, 12);
                            transport.sendMeasure(packetCopy);
                        }
                        if (measureCount % LEVEL_EVERY_MEASURES == 0) {
                            transport.onLevel(
                                m.level, m.bass, m.mid, m.treble, peakHit,
                                raw.level, raw.bass, raw.mid, raw.treble
                            );
                            peakHit = 0.0;
                        }
                    }
                }
            }
        } catch (RuntimeException e) {
            stopReason = "error";
        } finally {
            if (stopReason != null) {
                stopSessionIfCurrent(myGen, stopReason, true);
            }
        }
    }

    private void stopCaptureOnly() {
        final AudioRecord oldRecord;
        final AudioManager oldAm;
        final AudioManager.AudioRecordingCallback oldCb;
        final ScheduledFuture<?> oldFuture;
        synchronized (sessionLock) {
            capturing = false;
            running = false;
            sessionGen++;
            oldRecord = activeRecord;
            activeRecord = null;
            oldAm = audioManager;
            audioManager = null;
            oldCb = recordingCallback;
            recordingCallback = null;
            oldFuture = heartbeatFuture;
            heartbeatFuture = null;
            captureThread = null;
        }
        if (oldFuture != null) {
            oldFuture.cancel(false);
        }
        if (oldAm != null && oldCb != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                oldAm.unregisterAudioRecordingCallback(oldCb);
            } catch (RuntimeException ignored) {
                // Already unregistered.
            }
        }
        releaseRecord(oldRecord);
    }

    private boolean stopSessionIfCurrent(long expectedGen, String reason, boolean stopService) {
        final AudioRecord oldRecord;
        final AudioManager oldAm;
        final AudioManager.AudioRecordingCallback oldCb;
        final ScheduledFuture<?> oldFuture;
        final boolean wasRunning;
        synchronized (sessionLock) {
            if (sessionGen != expectedGen) return false;
            wasRunning = capturing || activeRecord != null || running;
            capturing = false;
            running = false;
            sessionGen++;
            oldRecord = activeRecord;
            activeRecord = null;
            oldAm = audioManager;
            audioManager = null;
            oldCb = recordingCallback;
            recordingCallback = null;
            oldFuture = heartbeatFuture;
            heartbeatFuture = null;
            captureThread = null;
        }
        cleanupStoppedSession(oldRecord, oldAm, oldCb, oldFuture, wasRunning, reason, stopService);
        return true;
    }

    private void stopSession(String reason, boolean stopService) {
        final AudioRecord oldRecord;
        final AudioManager oldAm;
        final AudioManager.AudioRecordingCallback oldCb;
        final ScheduledFuture<?> oldFuture;
        final boolean wasRunning;
        synchronized (sessionLock) {
            wasRunning = capturing || activeRecord != null || running;
            capturing = false;
            running = false;
            sessionGen++;
            oldRecord = activeRecord;
            activeRecord = null;
            oldAm = audioManager;
            audioManager = null;
            oldCb = recordingCallback;
            recordingCallback = null;
            oldFuture = heartbeatFuture;
            heartbeatFuture = null;
            captureThread = null;
        }
        cleanupStoppedSession(oldRecord, oldAm, oldCb, oldFuture, wasRunning, reason, stopService);
    }

    private void cleanupStoppedSession(
        AudioRecord oldRecord,
        AudioManager oldAm,
        AudioManager.AudioRecordingCallback oldCb,
        ScheduledFuture<?> oldFuture,
        boolean wasRunning,
        String reason,
        boolean stopService
    ) {
        if (oldFuture != null) {
            oldFuture.cancel(false);
        }
        if (oldAm != null && oldCb != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            try {
                oldAm.unregisterAudioRecordingCallback(oldCb);
            } catch (RuntimeException ignored) {
                // Already unregistered.
            }
        }
        releaseRecord(oldRecord);
        if (reason != null && (wasRunning || "stopped".equals(reason))) {
            notifyStopped(reason);
        }
        if (stopService) {
            ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
            stopSelf();
        }
        if (!stopService) {
            ScheduledExecutorService exec;
            synchronized (sessionLock) {
                exec = heartbeatExecutor;
                heartbeatExecutor = null;
            }
            if (exec != null) {
                exec.shutdownNow();
            }
        }
    }

    private void notifyStopped(String reason) {
        Transport transport = getTransport();
        if (transport != null) {
            transport.onListeningChanged(false, reason);
        }
    }

    private static void releaseRecord(AudioRecord record) {
        if (record == null) return;
        try {
            if (record.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) {
                record.stop();
            }
        } catch (IllegalStateException ignored) {
            // Already stopped.
        }
        try {
            record.release();
        } catch (RuntimeException ignored) {
            // Already released.
        }
    }

    private static final class RecordSetup {
        final AudioRecord record;
        final int sampleRate;
        final boolean isFloat;

        RecordSetup(AudioRecord record, int sampleRate, boolean isFloat) {
            this.record = record;
            this.sampleRate = sampleRate;
            this.isFloat = isFloat;
        }
    }

    private RecordSetup openAudioRecord(AudioManager am) {
        boolean hasUnprocessed = false;
        if (am != null) {
            String prop = am.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED);
            hasUnprocessed = "true".equals(prop);
        }
        int[] sources = hasUnprocessed
            ? new int[] {MediaRecorder.AudioSource.UNPROCESSED, MediaRecorder.AudioSource.VOICE_RECOGNITION}
            : new int[] {MediaRecorder.AudioSource.VOICE_RECOGNITION};
        int[] encodings = {AudioFormat.ENCODING_PCM_FLOAT, AudioFormat.ENCODING_PCM_16BIT};

        for (int source : sources) {
            for (int rate : CANDIDATE_RATES) {
                for (int encoding : encodings) {
                    int minBuf = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, encoding);
                    if (minBuf <= 0) continue;
                    int bytesPerSample = encoding == AudioFormat.ENCODING_PCM_FLOAT ? 4 : 2;
                    int bufSize = Math.max(minBuf, READ_CHUNK_FRAMES * bytesPerSample * 4);
                    AudioRecord record = null;
                    try {
                        record = new AudioRecord(
                            source,
                            rate,
                            AudioFormat.CHANNEL_IN_MONO,
                            encoding,
                            bufSize
                        );
                        if (record.getState() == AudioRecord.STATE_INITIALIZED) {
                            return new RecordSetup(record, rate, encoding == AudioFormat.ENCODING_PCM_FLOAT);
                        }
                    } catch (IllegalArgumentException | SecurityException ignored) {
                        // Try next source/rate/encoding combination.
                    }
                    releaseRecord(record);
                }
            }
        }
        return null;
    }

    private static String cleanName(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder();
        boolean lastSpace = false;
        for (int i = 0; i < raw.length() && sb.length() < 64; i++) {
            char c = raw.charAt(i);
            if (c < 0x20 || (c >= 0x7f && c <= 0x9f)) {
                if (!lastSpace && sb.length() > 0) {
                    sb.append(' ');
                    lastSpace = true;
                }
            } else {
                sb.append(c);
                lastSpace = false;
            }
        }
        return sb.toString().trim();
    }
}
