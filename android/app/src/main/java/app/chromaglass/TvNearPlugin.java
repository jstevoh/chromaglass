package app.chromaglass;

import android.app.Activity;
import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.view.WindowManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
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

/**
 * Native half of the TV-ear home-network link on Android (`src/lib/tvNear.ts`,
 * `docs/near.md` in the TV ear kit).
 *
 * The plugin decides nothing about the protocol: it browses NSD for
 * `_chromaglass-tv._tcp.`, resolves services one at a time, opens a TCP
 * `Socket` (`TCP_NODELAY`) and a UDP `DatagramSocket` on dedicated threads to
 * the same resolved home host and port, splits incoming TCP bytes on `\n`
 * (closing past 4096 bytes), sends lines and 12-byte datagrams, and updates
 * `FLAG_KEEP_SCREEN_ON`.
 *
 * It connects only to services returned by the active browse, and refuses any
 * address outside the home-network ranges listed in `docs/near.md`.
 */
@CapacitorPlugin(name = "TvNear")
public class TvNearPlugin extends Plugin {

    private static final String SERVICE_TYPE = "_chromaglass-tv._tcp.";
    private static final int MAX_LINE_BYTES = 4096;
    private static final int MEASURE_PACKET_BYTES = 12;
    private static final int CONNECT_TIMEOUT_MS = 8000;
    private static final long RESOLVE_RETRY_MS = 2500L;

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
                out.write(payload);
                out.flush();
                call.resolve();
            } catch (IOException e) {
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
        call.resolve();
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
        teardown(null);
        call.resolve();
    }

    @Override
    public void removeAllListeners() {
        // Bridge.reset() calls this when the page reloads or navigates away.
        stopDiscovery();
        teardown(null);
        clearAwake();
        super.removeAllListeners();
    }

    @Override
    protected void handleOnDestroy() {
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
                        JSObject data = new JSObject();
                        data.put("line", line);
                        notifyListeners("line", data);
                    } else {
                        if (lineLen >= MAX_LINE_BYTES) {
                            teardownIfCurrent(myGen, "line-too-long");
                            return;
                        }
                        lineBuf[lineLen++] = b;
                    }
                }
            }
        } catch (IOException e) {
            String msg = e.getMessage();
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
        JSObject data = new JSObject();
        data.put("why", emitClosedWhy);
        notifyListeners("closed", data);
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
