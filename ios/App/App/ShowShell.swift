import Capacitor
import Network
import UIKit

/**
 What the app can do for a remote that a web page cannot (PLAN 12-ctl-find).

 Asked for on 2026-12-25: the owner wants to run a show from a large iPad
 instead of a phone. The remote itself is the same page in the app and in
 Safari, so this file is only the two things the page cannot have there.

 `keepAwake` holds the screen on. The page's own wake lock needs a secure
 page, and a show on a laptop is served as plain http on the local network, so
 a browser refuses it: an iPad left for two minutes on a music stand would
 lock in the middle of a set (54n-4d). `isIdleTimerDisabled` has no such rule.
 It belongs to the app and not to the page, so it outlives a reload; the page
 therefore says "off" as plainly as it says "on" (src/lib/iosShell.ts).

 `findShows` looks for shows on the network. The show server already announces
 itself for the TV apps (server/bonjour.js) with its name and a random id for
 the show, never its key, so finding a show is not the same as being let into
 it: the page still asks for the key the first time.
 */
@objc(ShowShellPlugin)
public class ShowShellPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ShowShellPlugin"
    public let jsName = "ShowShell"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "findShows", returnType: CAPPluginReturnPromise)
    ]

    private var search: ShowSearch?

    @objc func keepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve(["on": on])
        }
    }

    @objc func findShows(_ call: CAPPluginCall) {
        let ms = min(max(call.getInt("ms") ?? 2500, 500), 10_000)
        DispatchQueue.main.async {
            // One search at a time: a newer ask ends the older one with
            // whatever it had, so no call is ever left without an answer.
            self.search?.finish()
            let search = ShowSearch { found, denied in
                call.resolve(["shows": found.map { ["name": $0.name, "id": $0.id, "address": $0.address] }, "denied": denied])
            }
            self.search = search
            search.start(for: .milliseconds(ms))
        }
    }
}

/**
 One look round the network. Everything in it runs on the main queue, which is
 what lets it hold plain variables; it does no work there beyond keeping a list.

 A browse gives names and not addresses, and Network has no call that turns one
 into the other: the framework means for an app to connect to the name itself.
 The page needs an address, because its socket is the web view's and not ours.
 So each show found is connected to and let go again at once, and the address
 is read from the connection that worked. That costs one TCP handshake and gives
 something a plain look-up would not: an address in this list has answered.

 IPv4 is asked for by name. The server announces only IPv4 addresses, and an
 IPv6 one on a local link carries an interface suffix no URL can hold.
 */
private final class ShowSearch {
    struct Found {
        let name: String
        let id: String
        let address: String
    }

    private let done: ([Found], Bool) -> Void
    private let browser: NWBrowser
    private var asking: [NWEndpoint: NWConnection] = [:]
    private var found: [Found] = []
    private var denied = false
    private var finished = false

    init(done: @escaping ([Found], Bool) -> Void) {
        self.done = done
        browser = NWBrowser(for: .bonjourWithTXTRecord(type: "_chromaglass._tcp", domain: nil), using: .tcp)
    }

    func start(for time: DispatchTimeInterval) {
        browser.stateUpdateHandler = { [weak self] state in
            switch state {
            case .waiting(let error), .failed(let error):
                // -65570, kDNSServiceErr_PolicyDenied: Local Network is off for
                // this app, or its question is still on the screen. The search
                // carries on either way, since a yes makes the browser ready.
                if case .dns(let code) = error, code == -65570 { self?.denied = true }
            case .ready:
                self?.denied = false
            default:
                break
            }
        }
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            results.forEach { self?.ask($0) }
        }
        browser.start(queue: .main)
        // Held strongly on purpose: the timer is what promises the page an answer.
        DispatchQueue.main.asyncAfter(deadline: .now() + time) { self.finish() }
    }

    private func ask(_ result: NWBrowser.Result) {
        guard !finished, asking[result.endpoint] == nil, case .service(let name, _, _, _) = result.endpoint else { return }
        var id = ""
        if case .bonjour(let text) = result.metadata { id = text["id"] ?? "" }
        let wire = NWParameters.tcp
        (wire.defaultProtocolStack.internetProtocol as? NWProtocolIP.Options)?.version = .v4
        let connection = NWConnection(to: result.endpoint, using: wire)
        asking[result.endpoint] = connection
        connection.stateUpdateHandler = { [weak self, weak connection] state in
            guard let connection else { return }
            switch state {
            case .ready:
                self?.answered(name: name, id: id, at: connection.currentPath?.remoteEndpoint)
                connection.cancel()
            case .failed:
                connection.cancel()
            default:
                break
            }
        }
        connection.start(queue: .main)
    }

    private func answered(name: String, id: String, at endpoint: NWEndpoint?) {
        guard case .hostPort(let host, let port)? = endpoint, case .ipv4(let ip) = host else { return }
        // An address prints with the interface it was reached by ("%en0"), which
        // is ours and not the show's.
        let plain = String("\(ip)".prefix { $0 != "%" })
        let address = "\(plain):\(port.rawValue)"
        // A Mac on Wi-Fi and a cable at once is found once for each, often at one address.
        guard !found.contains(where: { $0.address == address }) else { return }
        found.append(Found(name: name, id: id, address: address))
        // A second show has a moment to answer too; then there is no reason to
        // keep the performer waiting out the whole search.
        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(400)) { [weak self] in self?.finish() }
    }

    func finish() {
        guard !finished else { return }
        finished = true
        browser.cancel()
        asking.values.forEach { $0.cancel() }
        asking = [:]
        done(found.sorted { $0.name < $1.name }, denied && found.isEmpty)
    }
}
