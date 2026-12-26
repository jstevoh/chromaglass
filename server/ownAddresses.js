/**
 * This machine's own addresses, as a phone or an iPad beside it can use them
 * (PLAN 54n-4b, and the owner's question of 2026-12-25: can the iPad be wired
 * to the laptop by USB-C?). A module of its own so `npm run controller` and
 * `npm run phonelink` measure the rules that ship and not a copy of them:
 * remote-server.js starts a server when it is imported.
 *
 * Why a number is the wrong thing to print in a QR code over a cable. An iPad
 * on a USB-C cable is a small network of two with nobody handing out
 * addresses, so each end picks one for itself out of 169.254.x.x. It takes the
 * better part of half a minute, and when the cable is jogged both ends may
 * pick again: a code scanned before that points at an address nobody has any
 * more. People who measured the link reported exactly this (two drops in 90
 * seconds, a new address after each). The laptop's NAME does not change. macOS
 * answers for `<name>.local` on every link it has, the cable and the Wi-Fi at
 * once, so a page opened by name can lose the cable, find the laptop again on
 * the Wi-Fi, and come back to the cable, with nobody scanning anything.
 */
import { execFile } from 'node:child_process';
import { networkInterfaces } from 'node:os';

/** The machine's IPv4 addresses on every network it is on, loopback left out. */
export const lanAddresses = (interfaces = networkInterfaces()) =>
  Object.values(interfaces)
    .flat()
    .filter((n) => n && n.family === 'IPv4' && !n.internal)
    .map((n) => n.address);

/** A name macOS answers for on the local link: letters, digits and hyphens, then `.local`. */
const asLocalName = (raw) => {
  const label = String(raw ?? '').trim().replace(/\.local\.?$/i, '');
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label) ? `${label}.local` : null;
};

/**
 * The name other devices find this Mac by, `<LocalHostName>.local`, or null.
 *
 * It comes from `scutil`, not from `os.hostname()`: the host name is often one
 * the router handed out (`something.lan`), which means nothing on a cable. Only
 * macOS is asked, because only there is the answer known to be served: a Linux
 * box may or may not run Avahi, and a name nobody answers for is worse than a
 * number. `CHROMAGLASS_LOCAL_NAME` sets it by hand (the checks plant one with
 * it, and a Linux laptop that does run Avahi can say so); set but empty, it
 * says there is none.
 *
 * Asked again every minute and never waited for: macOS renames a machine that
 * meets its own name on a network ("-2"), and a synchronous call would hold
 * the relay's loop, and with it every hand on the plate, for as long as
 * scutil took.
 */
export const watchLocalName = ({ platform = process.platform, env = process.env, everyMs = 60_000, run = execFile } = {}) => {
  if (env.CHROMAGLASS_LOCAL_NAME !== undefined) {
    const planted = asLocalName(env.CHROMAGLASS_LOCAL_NAME);
    return { name: () => planted, ready: Promise.resolve(planted) };
  }
  if (platform !== 'darwin') return { name: () => null, ready: Promise.resolve(null) };
  let name = null;
  const ask = () => new Promise((done) => {
    run('/usr/sbin/scutil', ['--get', 'LocalHostName'], { timeout: 3000 }, (error, out) => {
      // A failed read keeps the last good name: a slow moment is not a rename.
      if (!error) name = asLocalName(out);
      done(name);
    });
  });
  const ready = ask();
  setInterval(ask, everyMs).unref();
  return { name: () => name, ready };
};

/** An IPv6 address as its eight groups in lower case without leading zeros, or null if it is not one. */
export const ipv6Groups = (address) => {
  const a = String(address ?? '').trim().replace(/%.*$/, '').toLowerCase();
  if (!a.includes(':') || a.includes('.')) return null;
  const [head, tail = ''] = a.split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const groups = a.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h;
  return groups.map((g) => g.replace(/^0+(?=.)/, ''));
};

/** fe80::/10, the addresses that exist only between two ends of one link. */
const isLinkLocal = (groups) => /^fe[89ab][0-9a-f]$/.test(groups[0] ?? '');

/**
 * Whom an IPv6 caller is counted as. Out on the internet one household holds a
 * whole /64, so a caller there is its /64. On the link itself it is the other
 * way round: every device shares fe80::/64 and has one address in it, so
 * counting by the /64 would put every phone in the room on one count, and four
 * strangers' knocks would shut the iPad out. The laptop's own /64 is the same
 * room by another name, so `near` (the caller came straight here, and
 * `nearbyIpv6` says it is ours) counts by the address too.
 *
 * What that gives away, knowingly: a device on the link can make itself new
 * addresses for ever and so is never locked out by its own count. Guessing is
 * still held by the count of wrong keys from everyone together, and a device
 * that far in could take a venue's IPv4 addresses one after another as well.
 */
export const ipv6Caller = (address, near = false) => {
  const groups = ipv6Groups(address) ?? [];
  return near || isLinkLocal(groups) ? groups.join(':') : `${groups.slice(0, 4).join(':')}::/64`;
};

/**
 * Whether an IPv6 caller is on this machine's own link or network: itself, a
 * link-local neighbour, or an address in the same /64 as one of its own.
 *
 * The show server was IPv4 only until now, and at home that also meant nobody
 * outside could reach it: the router's NAT stood in front. IPv6 has no NAT, so
 * a laptop on a network with global addresses and an open firewall would be
 * knocked on from anywhere. The show is for the room, so the IPv6 door opens
 * to the room and to nobody else; from farther away the way in is the tunnel,
 * as it was.
 */
export const nearbyIpv6 = (address, interfaces = networkInterfaces()) => {
  const groups = ipv6Groups(address);
  if (!groups || groups.length !== 8) return false;
  if (groups.join(':') === '0:0:0:0:0:0:0:1' || isLinkLocal(groups)) return true;
  const net = groups.slice(0, 4).join(':');
  return Object.values(interfaces).flat().some((n) => {
    if (!n || n.family !== 'IPv6' || n.internal) return false;
    const own = ipv6Groups(n.address);
    return own !== null && !isLinkLocal(own) && own.slice(0, 4).join(':') === net;
  });
};
