import Capacitor
import Foundation
import Network
import UIKit

/**
 Native half of the TV-ear home-network link (`src/lib/tvNear.ts`,
 `docs/near.md` in the TV ear kit).

 The plugin decides nothing about the protocol: it only browses Bonjour for
 `_chromaglass-tv._tcp`, opens one `NWConnection` over TCP (`TCP_NODELAY`)
 and one over UDP to the same resolved home host and port, splits incoming
 TCP bytes on `\n` (closing past 4096 bytes), sends lines and 12-byte
 datagrams, and toggles `UIApplication.shared.isIdleTimerDisabled`.

 It connects only to services discovered by the active browse, and refuses
 any resolved endpoint outside the home-network address ranges.
 */
@objc(TvNearPlugin)
public class TvNearPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TvNearPlugin"
    public let jsName = "TvNear"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "find", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopFinding", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "link", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "say", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "measure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "awake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlink", returnType: CAPPluginReturnPromise)
    ]

    private static let serviceType = "_chromaglass-tv._tcp"
    private static let maxLineBytes = 4096
    private static let measurePacketBytes = 12
    private static let connectTimeoutSeconds: TimeInterval = 8
    private static let browseRetrySeconds: TimeInterval = 2

    private let queue = DispatchQueue(label: "app.chromaglass.tvnear")
    private var browser: NWBrowser?
    private var finding = false
    private var browseGeneration: UInt64 = 0
    private var retryWorkItem: DispatchWorkItem?
    private var nextServiceId = 1
    private var idsByKey: [String: String] = [:]
    private var resultsById: [String: NWBrowser.Result] = [:]

    private var generation: UInt64 = 0
    private var tcp: NWConnection?
    private var udp: NWConnection?
    private var pendingLinkCall: CAPPluginCall?
    private var linkReady = false
    private var receiveBuffer = Data()
    private let awakeLock = NSLock()
    private var awakeHeld = false

    deinit {
        // Release browse, link and screen-awake state if the plugin goes away
        // without the page calling stopFinding, unlink or awake(false).
        let oldBrowser = browser
        let oldRetry = retryWorkItem
        let oldTcp = tcp
        let oldUdp = udp
        let oldPending = pendingLinkCall
        let clearAwake = takeAwakeHeld()
        browser = nil
        retryWorkItem = nil
        tcp = nil
        udp = nil
        pendingLinkCall = nil
        oldRetry?.cancel()
        oldBrowser?.stateUpdateHandler = nil
        oldBrowser?.browseResultsChangedHandler = nil
        oldBrowser?.cancel()
        oldTcp?.stateUpdateHandler = nil
        oldTcp?.cancel()
        oldUdp?.cancel()
        oldPending?.reject("Link cancelled.")
        if clearAwake {
            DispatchQueue.main.async {
                UIApplication.shared.isIdleTimerDisabled = false
            }
        }
    }

    @objc override public func removeAllListeners(_ call: CAPPluginCall?) {
        // CapacitorBridge.reset() calls removeAllListeners with nil when the
        // page reloads or navigates away; tear down browse, link and wake lock.
        queue.async { [weak self] in
            guard let self else { return }
            self.stopBrowserLocked()
            self.teardownLocked(emitClosedWhy: nil)
        }
        clearAwakeIfHeld()
        if let call {
            super.removeAllListeners(call)
        } else {
            eventListeners?.removeAllObjects()
        }
    }

    @objc func find(_ call: CAPPluginCall) {
        queue.async { [weak self] in
            guard let self else {
                call.reject("Plugin unavailable.")
                return
            }
            self.finding = true
            self.startBrowserLocked()
            call.resolve()
        }
    }

    @objc func stopFinding(_ call: CAPPluginCall) {
        queue.async {
            self.stopBrowserLocked()
            call.resolve()
        }
    }

    private func stopBrowserLocked() {
        finding = false
        browseGeneration &+= 1
        retryWorkItem?.cancel()
        retryWorkItem = nil
        browser?.stateUpdateHandler = nil
        browser?.browseResultsChangedHandler = nil
        browser?.cancel()
        browser = nil
    }

    private func startBrowserLocked() {
        browseGeneration &+= 1
        let myBrowseGen = browseGeneration
        retryWorkItem?.cancel()
        retryWorkItem = nil
        browser?.stateUpdateHandler = nil
        browser?.browseResultsChangedHandler = nil
        browser?.cancel()
        browser = nil

        let browser = NWBrowser(
            for: .bonjourWithTXTRecord(type: Self.serviceType, domain: nil),
            using: .tcp
        )
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            guard let self, self.finding, self.browseGeneration == myBrowseGen else { return }
            self.updateFound(results)
        }
        browser.stateUpdateHandler = { [weak self] state in
            guard let self, self.finding, self.browseGeneration == myBrowseGen else { return }
            if case .failed = state {
                // Cancel the failed browser and retry after a short wait so
                // discovery recovers without restarting the app, unless stopped.
                self.resultsById.removeAll()
                self.emitFound([])
                self.browser?.stateUpdateHandler = nil
                self.browser?.browseResultsChangedHandler = nil
                self.browser?.cancel()
                self.browser = nil
                let work = DispatchWorkItem { [weak self] in
                    guard let self, self.finding, self.browseGeneration == myBrowseGen else { return }
                    self.retryWorkItem = nil
                    self.startBrowserLocked()
                }
                self.retryWorkItem = work
                self.queue.asyncAfter(deadline: .now() + Self.browseRetrySeconds, execute: work)
            }
        }
        self.browser = browser
        browser.start(queue: queue)
    }

    @objc func link(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), !id.isEmpty else {
            call.reject("Missing TV id.")
            return
        }
        queue.async { [weak self] in
            guard let self else {
                call.reject("Plugin unavailable.")
                return
            }
            guard let result = self.resultsById[id] else {
                call.reject("That TV is no longer on this Wi-Fi.")
                return
            }
            self.teardownLocked(emitClosedWhy: nil)
            self.generation &+= 1
            let myGen = self.generation
            self.pendingLinkCall = call
            self.linkReady = false

            let tcpOpts = NWProtocolTCP.Options()
            tcpOpts.noDelay = true
            let tcpParams = NWParameters(tls: nil, tcp: tcpOpts)
            // Pin IPv4, as ShowShell.swift does, so a TV with a global IPv6
            // address is not picked and then rejected by the home-address rule.
            (tcpParams.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
            let conn = NWConnection(to: result.endpoint, using: tcpParams)
            self.tcp = conn

            conn.stateUpdateHandler = { [weak self] state in
                guard let self, self.generation == myGen else { return }
                switch state {
                case .ready:
                    self.handleTcpReady(gen: myGen, connection: conn)
                case .failed(let error):
                    self.handleTcpEnded(gen: myGen, why: error.localizedDescription)
                case .cancelled:
                    self.handleTcpEnded(gen: myGen, why: "closed")
                default:
                    break
                }
            }
            conn.start(queue: self.queue)

            self.queue.asyncAfter(deadline: .now() + Self.connectTimeoutSeconds) { [weak self] in
                guard let self, self.generation == myGen, let pending = self.pendingLinkCall else { return }
                self.pendingLinkCall = nil
                self.teardownLocked(emitClosedWhy: nil)
                pending.reject("Could not connect to that TV.")
            }
        }
    }

    @objc func say(_ call: CAPPluginCall) {
        guard let line = call.getString("line") else {
            call.reject("Missing line.")
            return
        }
        let lineBytes = line.utf8.count
        guard lineBytes <= Self.maxLineBytes else {
            call.reject("Line too long.")
            return
        }
        var payload = Data(line.utf8)
        payload.append(0x0A)
        queue.async {
            guard let conn = self.tcp, self.linkReady else {
                call.reject("Not linked to a TV.")
                return
            }
            conn.send(content: payload, completion: .contentProcessed { error in
                if let error {
                    call.reject(error.localizedDescription)
                } else {
                    call.resolve()
                }
            })
        }
    }

    @objc func measure(_ call: CAPPluginCall) {
        guard let raw = call.getArray("bytes"), raw.count == Self.measurePacketBytes else {
            call.reject("Expected twelve bytes.")
            return
        }
        var bytes = [UInt8]()
        bytes.reserveCapacity(Self.measurePacketBytes)
        for item in raw {
            guard let number = item as? NSNumber else {
                call.reject("Invalid measure byte.")
                return
            }
            let value = number.intValue
            guard value >= 0 && value <= 255 else {
                call.reject("Measure byte out of range.")
                return
            }
            bytes.append(UInt8(value))
        }
        let data = Data(bytes)
        queue.async {
            if let udp = self.udp, self.linkReady {
                udp.send(content: data, completion: .contentProcessed { _ in })
            }
            call.resolve()
        }
    }

    @objc func awake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async { [weak self] in
            guard let self else {
                call.resolve(["on": false])
                return
            }
            self.setAwakeHeld(on)
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve(["on": on])
        }
    }

    private func setAwakeHeld(_ on: Bool) {
        awakeLock.lock()
        awakeHeld = on
        awakeLock.unlock()
    }

    private func takeAwakeHeld() -> Bool {
        awakeLock.lock()
        let was = awakeHeld
        awakeHeld = false
        awakeLock.unlock()
        return was
    }

    private func clearAwakeIfHeld() {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.takeAwakeHeld() else { return }
            UIApplication.shared.isIdleTimerDisabled = false
        }
    }

    @objc func unlink(_ call: CAPPluginCall) {
        queue.async {
            self.teardownLocked(emitClosedWhy: nil)
            call.resolve()
        }
    }

    private func updateFound(_ results: Set<NWBrowser.Result>) {
        var active: [String: NWBrowser.Result] = [:]
        var list: [[String: String]] = []

        for result in results {
            guard case .service(let name, _, let domain, _) = result.endpoint else { continue }
            let key = "\(name)\0\(domain)"
            let id: String
            if let existing = idsByKey[key] {
                id = existing
            } else {
                id = "tv-\(nextServiceId)"
                nextServiceId += 1
                idsByKey[key] = id
            }
            // A TV reachable over two interfaces appears once per interface; keep the first.
            if active[id] == nil {
                active[id] = result
                list.append(["id": id, "name": name])
            }
        }
        resultsById = active
        list.sort { ($0["name"] ?? "") < ($1["name"] ?? "") }
        emitFound(list)
    }

    private func emitFound(_ tvs: [[String: String]]) {
        notifyListeners("found", data: ["tvs": tvs])
    }

    private func handleTcpReady(gen: UInt64, connection: NWConnection) {
        guard let pending = pendingLinkCall else { return }
        guard case .hostPort(let host, let port)? = connection.currentPath?.remoteEndpoint else {
            pendingLinkCall = nil
            teardownLocked(emitClosedWhy: nil)
            pending.reject("Could not read TV address.")
            return
        }
        guard Self.isHomeHost(host) else {
            pendingLinkCall = nil
            teardownLocked(emitClosedWhy: nil)
            pending.reject("Refused address outside the home network.")
            return
        }

        let udpParams = NWParameters.udp
        (udpParams.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
        let udpConn = NWConnection(host: host, port: port, using: udpParams)
        udpConn.start(queue: queue)
        udp = udpConn
        linkReady = true
        pendingLinkCall = nil
        pending.resolve()
        receiveNext(gen: gen, connection: connection)
    }

    private func handleTcpEnded(gen: UInt64, why: String) {
        guard generation == gen else { return }
        if let pending = pendingLinkCall {
            pendingLinkCall = nil
            teardownLocked(emitClosedWhy: nil)
            pending.reject(why)
        } else {
            teardownLocked(emitClosedWhy: why)
        }
    }

    private func receiveNext(gen: UInt64, connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: Self.maxLineBytes) { [weak self] content, _, isComplete, error in
            guard let self, self.generation == gen else { return }
            if let content, !content.isEmpty {
                self.receiveBuffer.append(content)
                while let lf = self.receiveBuffer.firstIndex(of: 0x0A) {
                    let lineData = self.receiveBuffer[..<lf]
                    let restStart = self.receiveBuffer.index(after: lf)
                    self.receiveBuffer = Data(self.receiveBuffer[restStart...])
                    if lineData.count > Self.maxLineBytes {
                        self.teardownLocked(emitClosedWhy: "line-too-long")
                        return
                    }
                    if let line = String(data: lineData, encoding: .utf8) {
                        self.notifyListeners("line", data: ["line": line])
                    }
                }
                if self.receiveBuffer.count > Self.maxLineBytes {
                    self.teardownLocked(emitClosedWhy: "line-too-long")
                    return
                }
            }
            if let error {
                self.teardownLocked(emitClosedWhy: error.localizedDescription)
                return
            }
            if isComplete {
                self.teardownLocked(emitClosedWhy: "eof")
                return
            }
            self.receiveNext(gen: gen, connection: connection)
        }
    }

    private func teardownLocked(emitClosedWhy: String?) {
        generation &+= 1
        let oldTcp = tcp
        let oldUdp = udp
        let oldPending = pendingLinkCall
        tcp = nil
        udp = nil
        pendingLinkCall = nil
        linkReady = false
        receiveBuffer.removeAll(keepingCapacity: false)
        oldTcp?.stateUpdateHandler = nil
        oldTcp?.cancel()
        oldUdp?.cancel()
        clearAwakeIfHeld()
        if let oldPending {
            oldPending.reject("Link cancelled.")
        }
        if let why = emitClosedWhy {
            notifyListeners("closed", data: ["why": why])
        }
    }

    /** Home-network check matching `docs/near.md` and `src/lib/tvNear.ts`. */
    private static func isHomeHost(_ host: NWEndpoint.Host) -> Bool {
        switch host {
        case .ipv4(let addr):
            let b = [UInt8](addr.rawValue)
            return b.count == 4 && isHomeIPv4(b[0], b[1], b[2], b[3])
        case .ipv6(let addr):
            let b = [UInt8](addr.rawValue)
            guard b.count == 16 else { return false }
            let isLoopback = b[0..<15].allSatisfy { $0 == 0 } && b[15] == 1
            if isLoopback { return true }
            if b[0] == 0xfe && (b[1] & 0xc0) == 0x80 { return true } // fe80::/10
            if (b[0] & 0xfe) == 0xfc { return true }                 // fc00::/7
            let isV4Mapped = b[0..<10].allSatisfy { $0 == 0 } && b[10] == 0xff && b[11] == 0xff
            if isV4Mapped { return isHomeIPv4(b[12], b[13], b[14], b[15]) }
            return false
        case .name:
            return false
        @unknown default:
            return false
        }
    }

    private static func isHomeIPv4(_ a: UInt8, _ b: UInt8, _ c: UInt8, _ d: UInt8) -> Bool {
        _ = c; _ = d
        return a == 10
            || a == 127
            || (a == 172 && b >= 16 && b <= 31)
            || (a == 192 && b == 168)
            || (a == 169 && b == 254)
    }
}
