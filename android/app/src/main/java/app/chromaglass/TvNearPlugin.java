package app.chromaglass;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.SystemClock;
import android.view.WindowManager;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Native half of the TV-ear home-network link on Android (`src/lib/tvNear.ts`,
 * `docs/near.md` in the TV ear kit).
 *
 * The plugin browses NSD for `_chromaglass-tv._tcp.`, resolves services one at
 * a time, opens a TCP `Socket` (`TCP_NODELAY`) and a UDP `DatagramSocket` on
 * dedicated threads to the same resolved home host and port, splits incoming
 * TCP bytes on `\n` (closing past 4096 bytes), sends lines and 12-byte
 * datagrams, and starts/stops {@link TvEarService} so listening continues with
 * the screen off.
 *
 * It connects only to services returned by the active browse, and refuses any
 * address outside the home-network ranges listed in `docs/near.md`.
 */
@CapacitorPlugin(
    name = "TvNear",
    permissions = {
        @Permission(alias = "microphone", strings = {Manifest.permission.RECORD_AUDIO}),
        @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
    }
)
public class TvNearPlugin extends Plugin {

    private static final String SERVICE_TYPE = "_chromaglass-tv._tcp.";
    private static final int MAX_LINE_BYTES = 4096;
    private static final int MEASURE_PACKET_BYTES = 12;
    private static final int CONNECT_TIMEOUT_MS = 8000;
    private static final long RESOLVE_RETRY_MS = 2500L;
    private static final byte[] STILL_PAYLOAD = "{\"still\":1}\n".getBytes(StandardCharsets.UTF_8);

    private final Object lock = new Object();
    private NsdManager nsdManager;
    private NsdManager.DiscoveryListener discoveryListener;
    private int nextServiceId = 1;
    private final Map<String, String> idsByName = new HashMap<>();
    private final Map<String, NsdServiceInfo> resolvedById = new LinkedHashMap<>();
    private final ArrayDeque<NsdServiceInfo> resolveQueue = new ArrayDeque<>();
    // Failed resolves are kept here and retried once by timer (and again on the next service found).
    private final Map<String, NsdServiceInfo> failedToRetry = new LinkedHashMap<>();
    private final Set<String> retriedByTimer = new HashSet<>();
    private final ScheduledExecutorService retryScheduler = Executors.newSingleThreadScheduledExecutor();
    private ScheduledFuture<?> retryFuture;
    private long discoveryGen = 0;
    private boolean resolving = false;

    private final ExecutorService connectExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService tcpWriteExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService udpWriteExecutor = Executors.newSingleThreadExecutor();

    private long generation = 0;
    private Socket connectingSocket;
    private Socket tcpSocket;
    private OutputStream tcpOut;
    private DatagramSocket udpSocket;
    private InetAddress targetHost;
    private int targetPort = -1;
    private Thread readerThread;
    private volatile boolean awakeHeld = false;
    private boolean listeningWantsSleep = false;
    private Boolean savedKeepScreenOn = null;
    private volatile boolean appVisible = true;
    private volatile boolean notificationsAsked = false;
    private volatile long lastHeardMs = 0L;
    private volatile long lastSaidMs = 0L;
    private volatile String lastStopReason = null;
    private volatile byte[] pendingListenToken = null;
    private volatile String pendingListenTvName = "";

    private final TvEarService.Transport serviceTransport = new TvEarService.Transport() {
        @Override
        public boolean isLinked() {
            synchronized (lock) {
                return tcpOut != null && udpSocket != null && targetHost != null && targetPort > 0;
            }
        }

        @Override
        public void sendMeasure(byte[] twelveBytes) {
            sendMeasureBytes(twelveBytes);
        }

        @Override
        public void sendStill() {
            sendRawLine(STILL_PAYLOAD);
        }

        @Override
        public long getLastHeardMs() {
            return lastHeardMs;
        }

        @Override
        public long getLastSaidMs() {
            return lastSaidMs;
        }

        @Override
        public void onLevel(
            double level, double bass, double mid, double treble, double hit,
            double rawLevel, double rawBass, double rawMid, double rawTreble
        ) {
            JSObject data = new JSObject();
            data.put("level", level);
            data.put("bass", bass);
            data.put("mid", mid);
            data.put("treble", treble);
            data.put("hit", hit);
            // What the ear measured before the room's profile: a calibration run
            // on the page is made of these (see TvEarService.Transport.onLevel).
            JSObject raw = new JSObject();
            raw.put("level", rawLevel);
            raw.put("bass", rawBass);
            raw.put("mid", rawMid);
            raw.put("treble", rawTreble);
            data.put("raw", raw);
            notifyListeners("level", data);
        }

        @Override
        public void onListeningChanged(boolean active, String reason) {
            if (!active && reason != null) {
                lastStopReason = reason;
            } else if (active) {
                lastStopReason = null;
            }
            if (active) {
                beginListeningSleep();
            } else {
                endListeningSleep();
            }
            JSObject data = new JSObject();
            data.put("active", active);
            if (reason != null) {
                data.put("reason", reason);
            }
            notifyListeners("listening", data);
        }

        @Override
        public void onQuietTimeout() {
            teardown("quiet-timeout");
        }
    };

    @Override
    protected void handleOnStart() {
        super.handleOnStart();
        appVisible = true;
    }

    @Override
    protected void handleOnStop() {
        appVisible = false;
        super.handleOnStop();
    }

    @PluginMethod
    public void find(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            call.reject("Context unavailable.");
            return;
        }
        NsdManager manager = (NsdManager) context.getSystemService(Context.NSD_SERVICE);
        if (manager == null) {
            call.reject("Network discovery is unavailable on this phone.");
            return;
        }
        stopDiscovery();
        final long myDiscoveryGen;
        synchronized (lock) {
            nsdManager = manager;
            resolvedById.clear();
            resolveQueue.clear();
            failedToRetry.clear();
            retriedByTimer.clear();
            cancelRetryLocked();
            // Leave `resolving` to the resolve callbacks so a new find does not
            // start a second concurrent resolve on older Android versions.
            myDiscoveryGen = ++discoveryGen;
        }
        NsdManager.DiscoveryListener listener = new NsdManager.DiscoveryListener() {
            @Override
            public void onStartDiscoveryFailed(String serviceType, int errorCode) {
                synchronized (lock) {
                    if (discoveryGen != myDiscoveryGen) return;
                }
                emitFound();
            }

            @Override
            public void onStopDiscoveryFailed(String serviceType, int errorCode) {
                // Nothing to report: discovery is already ending.
            }

            @Override
            public void onDiscoveryStarted(String serviceType) {
                // Results arrive in onServiceFound.
            }

            @Override
            public void onDiscoveryStopped(String serviceType) {
                // Cleanup handled in stopDiscovery.
            }

            @Override
            public void onServiceFound(NsdServiceInfo serviceInfo) {
                if (serviceInfo == null) return;
                String name = serviceInfo.getServiceName();
                if (name == null || name.isEmpty()) return;
                synchronized (lock) {
                    if (discoveryGen != myDiscoveryGen || discoveryListener == null) return;
                    if (!idsByName.containsKey(name)) {
                        idsByName.put(name, "tv-" + nextServiceId++);
                    }
                    failedToRetry.remove(name);
                    retriedByTimer.remove(name);
                    requeueFailedLocked();
                    // Replace any queued copy with the newest info for this service name.
                    Iterator<NsdServiceInfo> it = resolveQueue.iterator();
                    while (it.hasNext()) {
                        if (name.equals(it.next().getServiceName())) {
                            it.remove();
                        }
                    }
                    resolveQueue.addLast(serviceInfo);
                    resolveNextLocked();
                }
            }

            @Override
            public void onServiceLost(NsdServiceInfo serviceInfo) {
                if (serviceInfo == null) return;
                String name = serviceInfo.getServiceName();
                if (name == null) return;
                synchronized (lock) {
                    if (discoveryGen != myDiscoveryGen) return;
                    failedToRetry.remove(name);
                    retriedByTimer.remove(name);
                    Iterator<NsdServiceInfo> it = resolveQueue.iterator();
                    while (it.hasNext()) {
                        if (name.equals(it.next().getServiceName())) {
                            it.remove();
                        }
                    }
                    String id = idsByName.get(name);
                    if (id != null) {
                        resolvedById.remove(id);
                    }
                }
                emitFound();
            }
        };
        synchronized (lock) {
            discoveryListener = listener;
        }
        try {
            manager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener);
            call.resolve();
        } catch (RuntimeException e) {
            synchronized (lock) {
                if (discoveryGen == myDiscoveryGen) discoveryListener = null;
            }
            call.reject("Could not search for TVs on this Wi-Fi.");
        }
    }

    @PluginMethod
    public void stopFinding(PluginCall call) {
        stopDiscovery();
        call.resolve();
    }

    @PluginMethod
    public void link(PluginCall call) {
        String id = call.getString("id");
        if (id == null || id.isEmpty()) {
            call.reject("Missing TV id.");
            return;
        }
        final NsdServiceInfo info;
        synchronized (lock) {
            info = resolvedById.get(id);
        }
        if (info == null || info.getHost() == null || info.getPort() <= 0) {
            call.reject("That TV is no longer on this Wi-Fi.");
            return;
        }
        final InetAddress host = info.getHost();
        final int port = info.getPort();
        if (!isHomeAddress(host)) {
            call.reject("Refused address outside the home network.");
            return;
        }

        TvEarService.stopFromPlugin(null);
        final long myGen = teardown(null);
        connectExecutor.execute(() -> {
            final Socket socket;
            synchronized (lock) {
                if (generation != myGen) {
                    call.reject("Link cancelled.");
                    return;
                }
                // Keep the socket while connecting so unlink or a newer link can close it.
                socket = new Socket();
                connectingSocket = socket;
            }
            DatagramSocket dgram = null;
            try {
                socket.setTcpNoDelay(true);
                socket.connect(new InetSocketAddress(host, port), CONNECT_TIMEOUT_MS);
                if (!isHomeAddress(socket.getInetAddress())) {
                    closeQuietly(socket);
                    call.reject("Refused address outside the home network.");
                    return;
                }
                OutputStream out = socket.getOutputStream();
                dgram = new DatagramSocket();
                synchronized (lock) {
                    if (connectingSocket == socket) connectingSocket = null;
                    if (generation != myGen) {
                        closeQuietly(socket);
                        closeQuietly(dgram);
                        call.reject("Link cancelled.");
                        return;
                    }
                    tcpSocket = socket;
                    tcpOut = out;
                    udpSocket = dgram;
                    targetHost = socket.getInetAddress();
                    targetPort = port;
                    long now = SystemClock.elapsedRealtime();
                    lastHeardMs = now;
                    lastSaidMs = now;
                    Thread reader = new Thread(() -> readLoop(myGen, socket), "tv-near-reader");
                    reader.setDaemon(true);
                    readerThread = reader;
                    reader.start();
                }
                call.resolve();
            } catch (IOException e) {
                closeQuietly(socket);
                closeQuietly(dgram);
                final boolean cancelled;
                synchronized (lock) {
                    cancelled = generation != myGen;
                }
                if (cancelled) {
                    call.reject("Link cancelled.");
                } else {
                    String msg = e.getMessage();
                    call.reject(msg != null && !msg.isEmpty() ? msg : "Could not connect to that TV.");
                }
            } finally {
                synchronized (lock) {
                    if (connectingSocket == socket) connectingSocket = null;
                }
            }
        });
    }

    @PluginMethod
    public void say(PluginCall call) {
        String line = call.getString("line");
        if (line == null) {
            call.reject("Missing line.");
            return;
        }
        byte[] raw = line.getBytes(StandardCharsets.UTF_8);
        if (raw.length > MAX_LINE_BYTES) {
            call.reject("Line too long.");
            return;
        }
        byte[] payload = new byte[raw.length + 1];
        System.arraycopy(raw, 0, payload, 0, raw.length);
        payload[raw.length] = '\n';

        final long myGen;
        final OutputStream out;
        synchronized (lock) {
            myGen = generation;
            out = tcpOut;
        }
        if (out == null) {
            call.reject("Not linked to a TV.");
            return;
        }
        tcpWriteExecutor.execute(() -> {
            synchronized (lock) {
                if (generation != myGen || tcpOut != out) {
                    call.reject("Not linked to a TV.");
                    return;
                }
            }
            try {
                lastSaidMs = SystemClock.elapsedRealtime();
                out.write(payload);
                out.flush();
                call.resolve();
            } catch (IOException e) {
                TvEarService.stopFromPlugin("closed");
                teardownIfCurrent(myGen, e.getMessage() != null ? e.getMessage() : "write-failed");
                call.reject("Could not send to TV.");
            }
        });
    }

    @PluginMethod
    public void measure(PluginCall call) {
        JSArray arr = call.getArray("bytes");
        if (arr == null || arr.length() != MEASURE_PACKET_BYTES) {
            call.reject("Expected twelve bytes.");
            return;
        }
        byte[] data = new byte[MEASURE_PACKET_BYTES];
        for (int i = 0; i < MEASURE_PACKET_BYTES; i++) {
            try {
                int v = arr.getInt(i);
                if (v < 0 || v > 255) {
                    call.reject("Measure byte out of range.");
                    return;
                }
                data[i] = (byte) v;
            } catch (JSONException e) {
                call.reject("Invalid measure byte.");
                return;
            }
        }

        sendMeasureBytes(data);
        call.resolve();
    }

    private void sendMeasureBytes(byte[] data) {
        final long myGen;
        final DatagramSocket dgram;
        final InetAddress host;
        final int port;
        synchronized (lock) {
            myGen = generation;
            dgram = udpSocket;
            host = targetHost;
            port = targetPort;
        }
        if (dgram != null && host != null && port > 0) {
            udpWriteExecutor.execute(() -> {
                synchronized (lock) {
                    if (generation != myGen || udpSocket != dgram) return;
                }
                try {
                    dgram.send(new DatagramPacket(data, data.length, host, port));
                } catch (IOException ignored) {
                    // UDP measures are best-effort; TCP reports a lost link.
                }
            });
        }
    }

    private void sendRawLine(byte[] payload) {
        final long myGen;
        final OutputStream out;
        synchronized (lock) {
            myGen = generation;
            out = tcpOut;
        }
        if (out == null) return;
        tcpWriteExecutor.execute(() -> {
            synchronized (lock) {
                if (generation != myGen || tcpOut != out) return;
            }
            try {
                lastSaidMs = SystemClock.elapsedRealtime();
                out.write(payload);
                out.flush();
            } catch (IOException e) {
                TvEarService.stopFromPlugin("closed");
                teardownIfCurrent(myGen, e.getMessage() != null ? e.getMessage() : "write-failed");
            }
        });
    }

    @PluginMethod
    public void listen(PluginCall call) {
        String tokenHex = call.getString("token");
        byte[] token = parseTokenHex(tokenHex);
        if (token == null) {
            call.reject("not-linked");
            return;
        }
        if (!serviceTransport.isLinked()) {
            call.reject("not-linked");
            return;
        }
        Activity activity = getActivity();
        if (!appVisible || activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.reject("not-foreground");
            return;
        }

        // The profile given with Listen is set here, at once, and not when the
        // service starts: the microphone may still have to be asked for, and a
        // change the page makes while that question is on the screen (a
        // calibration run begun by the same tap) arrives after this call and
        // has to win. Capacitor hands a plugin its calls one at a time, in the
        // order the page made them. No profile given is no profile: a person
        // who pressed Reset must not be left with the last one.
        TvEarService.setCalibration(readCalibration(call));

        pendingListenToken = token;
        String tvName = call.getString("tvName");
        pendingListenTvName = tvName != null ? tvName : "";

        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "onMicrophonePermission");
            return;
        }
        continueAfterMicrophonePermission(call);
    }

    /**
     * The room's profile for the listener, changeable while it listens: the page
     * sends none (`calibration: null`) for the ten seconds of a calibration run,
     * so the run is made of what the room sounds like and not of what the last
     * profile let through, then sends the profile the run made. Also how Reset
     * and a new profile reach a listener that is already running.
     */
    @PluginMethod
    public void setCalibration(PluginCall call) {
        TvEarService.setCalibration(readCalibration(call));
        call.resolve();
    }

    /**
     * The profile in a call, or null when it carries none. A number that is
     * missing is read as the page reads it (`applyRoomCalibration` in
     * `src/lib/tvRoomCalib.ts`): no floor, the lowest gain, a band left as it is;
     * TvEar.Calibration holds the limits.
     */
    private static TvEar.Calibration readCalibration(PluginCall call) {
        JSObject cal = call.getObject("calibration", null);
        if (cal == null) return null;
        JSONObject eq = cal.optJSONObject("bandEq");
        return new TvEar.Calibration(
            cal.optDouble("noiseFloor", Double.NaN),
            cal.optDouble("inputGain", Double.NaN),
            eq != null ? eq.optDouble("bass", 1.0) : 1.0,
            eq != null ? eq.optDouble("mid", 1.0) : 1.0,
            eq != null ? eq.optDouble("treble", 1.0) : 1.0
        );
    }

    @PermissionCallback
    private void onMicrophonePermission(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            pendingListenToken = null;
            call.reject("mic-refused");
            return;
        }
        continueAfterMicrophonePermission(call);
    }

    private void continueAfterMicrophonePermission(PluginCall call) {
        Context context = getContext();
        if (context == null) {
            pendingListenToken = null;
            call.reject("mic-busy");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && !notificationsAsked
            && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            notificationsAsked = true;
            requestPermissionForAlias("notifications", call, "onNotificationsPermission");
            return;
        }
        startEarService(call);
    }

    @PermissionCallback
    private void onNotificationsPermission(PluginCall call) {
        // Proceed even if notifications were refused: the microphone service still works.
        startEarService(call);
    }

    private void startEarService(PluginCall call) {
        byte[] token = pendingListenToken;
        String tvName = pendingListenTvName;
        pendingListenToken = null;
        if (token == null || !serviceTransport.isLinked()) {
            call.reject("not-linked");
            return;
        }
        Activity activity = getActivity();
        if (!appVisible || activity == null || activity.isFinishing() || activity.isDestroyed()) {
            call.reject("not-foreground");
            return;
        }
        Context context = getContext();
        if (context == null) {
            call.reject("mic-busy");
            return;
        }
        lastStopReason = null;
        TvEarService.setTransport(serviceTransport);
        try {
            TvEarService.start(context.getApplicationContext(), token, tvName);
            call.resolve();
        } catch (RuntimeException e) {
            endListeningSleep();
            call.reject("mic-busy");
        }
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        pendingListenToken = null;
        TvEarService.stopFromPlugin("stopped");
        endListeningSleep();
        call.resolve();
    }

    @PluginMethod
    public void listeningState(PluginCall call) {
        JSObject data = new JSObject();
        data.put("active", TvEarService.isRunning());
        if (lastStopReason != null) {
            data.put("reason", lastStopReason);
        }
        call.resolve(data);
    }

    private void beginListeningSleep() {
        synchronized (lock) {
            listeningWantsSleep = true;
        }
        syncKeepScreenOnOnUi();
    }

    private void endListeningSleep() {
        synchronized (lock) {
            listeningWantsSleep = false;
        }
        syncKeepScreenOnOnUi();
    }

    private void syncKeepScreenOnOnUi() {
        Activity activity = getActivity();
        if (activity == null) return;
        activity.runOnUiThread(() -> {
            android.view.Window window = activity.getWindow();
            if (window == null) return;
            synchronized (lock) {
                if (listeningWantsSleep) {
                    if (savedKeepScreenOn == null) {
                        int flags = window.getAttributes().flags;
                        savedKeepScreenOn = (flags & WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) != 0;
                    }
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                } else if (savedKeepScreenOn != null) {
                    boolean restore = savedKeepScreenOn;
                    savedKeepScreenOn = null;
                    if (restore) {
                        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    } else {
                        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    }
                }
            }
        });
    }

    @PluginMethod
    public void awake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        Activity activity = getActivity();
        if (activity == null) {
            call.resolve(new JSObject().put("on", false));
            return;
        }
        activity.runOnUiThread(() -> {
            awakeHeld = on;
            if (on) {
                activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            JSObject ret = new JSObject();
            ret.put("on", on);
            call.resolve(ret);
        });
    }

    private void clearAwake() {
        Activity activity = getActivity();
        if (activity == null) {
            awakeHeld = false;
            return;
        }
        activity.runOnUiThread(() -> {
            if (!awakeHeld) return;
            awakeHeld = false;
            activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    @PluginMethod
    public void unlink(PluginCall call) {
        pendingListenToken = null;
        TvEarService.stopFromPlugin(null);
        endListeningSleep();
        teardown(null);
        call.resolve();
    }

    @Override
    public void removeAllListeners() {
        // Bridge.reset() calls this when the page reloads or navigates away.
        pendingListenToken = null;
        TvEarService.stopFromPlugin(null);
        endListeningSleep();
        stopDiscovery();
        teardown(null);
        clearAwake();
        super.removeAllListeners();
    }

    @Override
    protected void handleOnDestroy() {
        pendingListenToken = null;
        TvEarService.stopFromPlugin(null);
        endListeningSleep();
        TvEarService.clearTransport(serviceTransport);
        stopDiscovery();
        teardown(null);
        clearAwake();
        connectExecutor.shutdownNow();
        tcpWriteExecutor.shutdownNow();
        udpWriteExecutor.shutdownNow();
        retryScheduler.shutdownNow();
        super.handleOnDestroy();
    }

    private void stopDiscovery() {
        final NsdManager manager;
        final NsdManager.DiscoveryListener listener;
        synchronized (lock) {
            manager = nsdManager;
            listener = discoveryListener;
            discoveryListener = null;
            discoveryGen++;
            resolveQueue.clear();
            failedToRetry.clear();
            retriedByTimer.clear();
            cancelRetryLocked();
            // Leave `resolving` to the active resolve callback so older Android
            // versions do not answer the next resolve with FAILURE_ALREADY_ACTIVE.
        }
        if (manager != null && listener != null) {
            try {
                manager.stopServiceDiscovery(listener);
            } catch (IllegalArgumentException ignored) {
                // Listener was already stopped or never finished starting.
            }
        }
    }

    /** Caller holds {@code lock}. */
    private boolean queueContainsNameLocked(String name) {
        for (NsdServiceInfo info : resolveQueue) {
            if (name.equals(info.getServiceName())) return true;
        }
        return false;
    }

    /** Caller holds {@code lock}. */
    private void cancelRetryLocked() {
        if (retryFuture != null) {
            retryFuture.cancel(false);
            retryFuture = null;
        }
    }

    /** Caller holds {@code lock}. */
    private void scheduleRetryLocked(long myDiscoveryGen) {
        if (retryFuture != null || discoveryListener == null || retryScheduler.isShutdown()) return;
        try {
            retryFuture = retryScheduler.schedule(() -> {
                synchronized (lock) {
                    retryFuture = null;
                    if (discoveryGen != myDiscoveryGen || discoveryListener == null) return;
                    requeueFailedFromTimerLocked();
                    resolveNextLocked();
                }
            }, RESOLVE_RETRY_MS, TimeUnit.MILLISECONDS);
        } catch (RuntimeException ignored) {
            retryFuture = null;
        }
    }

    /** Caller holds {@code lock}. */
    private void requeueFailedFromTimerLocked() {
        if (failedToRetry.isEmpty()) return;
        Iterator<Map.Entry<String, NsdServiceInfo>> it = failedToRetry.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<String, NsdServiceInfo> entry = it.next();
            String name = entry.getKey();
            String id = idsByName.get(name);
            if (id != null && resolvedById.containsKey(id)) {
                retriedByTimer.remove(name);
                it.remove();
                continue;
            }
            if (retriedByTimer.contains(name)) continue;
            retriedByTimer.add(name);
            if (!queueContainsNameLocked(name)) {
                resolveQueue.addLast(entry.getValue());
            }
            it.remove();
        }
    }

    /** Caller holds {@code lock}. */
    private void rememberFailedLocked(NsdServiceInfo info) {
        String name = info != null ? info.getServiceName() : null;
        if (name == null || name.isEmpty()) return;
        String id = idsByName.get(name);
        if (id != null && resolvedById.containsKey(id)) return;
        if (!queueContainsNameLocked(name)) {
            failedToRetry.put(name, info);
            if (!retriedByTimer.contains(name)) {
                scheduleRetryLocked(discoveryGen);
            }
        }
    }

    /** Caller holds {@code lock}. */
    private void requeueFailedLocked() {
        if (failedToRetry.isEmpty()) return;
        for (Map.Entry<String, NsdServiceInfo> entry : failedToRetry.entrySet()) {
            String name = entry.getKey();
            String id = idsByName.get(name);
            if (id != null && resolvedById.containsKey(id)) continue;
            if (!queueContainsNameLocked(name)) {
                resolveQueue.addLast(entry.getValue());
            }
        }
        failedToRetry.clear();
    }

    /** Caller holds {@code lock}. NsdManager allows only one resolve at a time on API < 34. */
    @SuppressWarnings("deprecation")
    private void resolveNextLocked() {
        if (resolving || discoveryListener == null || nsdManager == null) return;
        final NsdServiceInfo next = resolveQueue.pollFirst();
        if (next == null) return;
        resolving = true;
        final long myDiscoveryGen = discoveryGen;
        final NsdManager manager = nsdManager;
        try {
            manager.resolveService(next, new NsdManager.ResolveListener() {
                @Override
                public void onResolveFailed(NsdServiceInfo serviceInfo, int errorCode) {
                    synchronized (lock) {
                        resolving = false;
                        if (discoveryGen == myDiscoveryGen && discoveryListener != null) {
                            rememberFailedLocked(next);
                        }
                        resolveNextLocked();
                    }
                }

                @Override
                public void onServiceResolved(NsdServiceInfo serviceInfo) {
                    boolean changed = false;
                    synchronized (lock) {
                        resolving = false;
                        if (discoveryGen == myDiscoveryGen && discoveryListener != null) {
                            String name = serviceInfo != null ? serviceInfo.getServiceName() : null;
                            InetAddress host = serviceInfo != null ? serviceInfo.getHost() : null;
                            if (name != null) {
                                failedToRetry.remove(name);
                                retriedByTimer.remove(name);
                            }
                            if (name != null && host != null && isHomeAddress(host) && serviceInfo.getPort() > 0) {
                                String id = idsByName.get(name);
                                if (id == null) {
                                    id = "tv-" + nextServiceId++;
                                    idsByName.put(name, id);
                                }
                                resolvedById.put(id, serviceInfo);
                                changed = true;
                            }
                        }
                        resolveNextLocked();
                    }
                    if (changed) emitFound();
                }
            });
        } catch (RuntimeException e) {
            resolving = false;
            if (discoveryGen == myDiscoveryGen && discoveryListener != null) {
                rememberFailedLocked(next);
            }
            resolveNextLocked();
        }
    }

    private void emitFound() {
        List<Map.Entry<String, NsdServiceInfo>> entries;
        synchronized (lock) {
            entries = new ArrayList<>(resolvedById.entrySet());
        }
        Collections.sort(entries, new Comparator<Map.Entry<String, NsdServiceInfo>>() {
            @Override
            public int compare(Map.Entry<String, NsdServiceInfo> a, Map.Entry<String, NsdServiceInfo> b) {
                String na = a.getValue().getServiceName() == null ? "" : a.getValue().getServiceName();
                String nb = b.getValue().getServiceName() == null ? "" : b.getValue().getServiceName();
                return na.compareTo(nb);
            }
        });
        JSArray tvs = new JSArray();
        for (Map.Entry<String, NsdServiceInfo> entry : entries) {
            String name = entry.getValue().getServiceName();
            if (name == null || name.isEmpty()) continue;
            JSObject item = new JSObject();
            item.put("id", entry.getKey());
            item.put("name", name);
            tvs.put(item);
        }
        JSObject data = new JSObject();
        data.put("tvs", tvs);
        notifyListeners("found", data);
    }

    private void readLoop(long myGen, Socket socket) {
        byte[] chunk = new byte[1024];
        byte[] lineBuf = new byte[MAX_LINE_BYTES];
        int lineLen = 0;
        try {
            InputStream in = socket.getInputStream();
            while (true) {
                int n = in.read(chunk);
                if (n < 0) {
                    TvEarService.stopFromPlugin("closed");
                    teardownIfCurrent(myGen, "eof");
                    return;
                }
                for (int i = 0; i < n; i++) {
                    byte b = chunk[i];
                    if (b == '\n') {
                        String line = new String(lineBuf, 0, lineLen, StandardCharsets.UTF_8);
                        lineLen = 0;
                        synchronized (lock) {
                            if (generation != myGen) return;
                        }
                        lastHeardMs = SystemClock.elapsedRealtime();
                        JSObject data = new JSObject();
                        data.put("line", line);
                        notifyListeners("line", data);
                        if (isReplacedLine(line)) {
                            // Stop the service and close sockets immediately even if the
                            // web view is suspended behind a locked screen.
                            if (TvEarService.isRunning()) {
                                TvEarService.stopFromPlugin("replaced");
                            } else {
                                lastStopReason = "replaced";
                            }
                            teardownIfCurrent(myGen, null);
                            return;
                        }
                    } else {
                        if (lineLen >= MAX_LINE_BYTES) {
                            TvEarService.stopFromPlugin("closed");
                            teardownIfCurrent(myGen, "line-too-long");
                            return;
                        }
                        lineBuf[lineLen++] = b;
                    }
                }
            }
        } catch (IOException e) {
            String msg = e.getMessage();
            TvEarService.stopFromPlugin("closed");
            teardownIfCurrent(myGen, msg != null && !msg.isEmpty() ? msg : "closed");
        }
    }

    private long teardown(String emitClosedWhy) {
        final Socket oldConnecting;
        final Socket oldTcp;
        final DatagramSocket oldUdp;
        final long nextGen;
        synchronized (lock) {
            generation++;
            nextGen = generation;
            oldConnecting = connectingSocket;
            oldTcp = tcpSocket;
            oldUdp = udpSocket;
            connectingSocket = null;
            tcpSocket = null;
            tcpOut = null;
            udpSocket = null;
            targetHost = null;
            targetPort = -1;
            readerThread = null;
        }
        closeQuietly(oldConnecting);
        closeQuietly(oldTcp);
        closeQuietly(oldUdp);
        clearAwake();
        if (emitClosedWhy != null) {
            JSObject data = new JSObject();
            data.put("why", emitClosedWhy);
            notifyListeners("closed", data);
        }
        return nextGen;
    }

    private void teardownIfCurrent(long myGen, String emitClosedWhy) {
        final Socket oldConnecting;
        final Socket oldTcp;
        final DatagramSocket oldUdp;
        synchronized (lock) {
            if (generation != myGen) return;
            generation++;
            oldConnecting = connectingSocket;
            oldTcp = tcpSocket;
            oldUdp = udpSocket;
            connectingSocket = null;
            tcpSocket = null;
            tcpOut = null;
            udpSocket = null;
            targetHost = null;
            targetPort = -1;
            readerThread = null;
        }
        closeQuietly(oldConnecting);
        closeQuietly(oldTcp);
        closeQuietly(oldUdp);
        clearAwake();
        if (emitClosedWhy != null) {
            JSObject data = new JSObject();
            data.put("why", emitClosedWhy);
            notifyListeners("closed", data);
        }
    }

    private static boolean isReplacedLine(String line) {
        try {
            JSONObject obj = new JSONObject(line);
            return obj.optBoolean("replaced", false);
        } catch (JSONException ignored) {
            return false;
        }
    }

    private static byte[] parseTokenHex(String hex) {
        if (hex == null || hex.length() != 8) return null;
        byte[] out = new byte[4];
        for (int i = 0; i < 4; i++) {
            int hi = Character.digit(hex.charAt(i * 2), 16);
            int lo = Character.digit(hex.charAt(i * 2 + 1), 16);
            if (hi < 0 || lo < 0) return null;
            out[i] = (byte) ((hi << 4) | lo);
        }
        return out;
    }

    /** Home-network check matching `docs/near.md` and `src/lib/tvNear.ts`. */
    private static boolean isHomeAddress(InetAddress addr) {
        if (addr == null) return false;
        byte[] b = addr.getAddress();
        if (b == null) return false;
        if (b.length == 4) {
            return isHomeIPv4(b[0] & 0xff, b[1] & 0xff);
        }
        if (b.length == 16) {
            boolean loopback = true;
            for (int i = 0; i < 15; i++) {
                if (b[i] != 0) {
                    loopback = false;
                    break;
                }
            }
            if (loopback && b[15] == 1) return true;
            int b0 = b[0] & 0xff;
            int b1 = b[1] & 0xff;
            if (b0 == 0xfe && (b1 & 0xc0) == 0x80) return true; // fe80::/10
            if ((b0 & 0xfe) == 0xfc) return true;                 // fc00::/7
            boolean v4Mapped = true;
            for (int i = 0; i < 10; i++) {
                if (b[i] != 0) {
                    v4Mapped = false;
                    break;
                }
            }
            if (v4Mapped && (b[10] & 0xff) == 0xff && (b[11] & 0xff) == 0xff) {
                return isHomeIPv4(b[12] & 0xff, b[13] & 0xff);
            }
            return false;
        }
        return false;
    }

    private static boolean isHomeIPv4(int a, int b) {
        return a == 10
            || a == 127
            || (a == 172 && b >= 16 && b <= 31)
            || (a == 192 && b == 168)
            || (a == 169 && b == 254);
    }

    private static void closeQuietly(Socket socket) {
        if (socket == null) return;
        try { socket.close(); } catch (IOException ignored) {}
    }

    private static void closeQuietly(DatagramSocket socket) {
        if (socket == null) return;
        socket.close();
    }
}
