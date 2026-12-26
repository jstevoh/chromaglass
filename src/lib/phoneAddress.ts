/**
 * Which address the phone's QR code carries (PLAN 54n-4b).
 *
 * What was wrong. The code always carried the first address the show server
 * listed, and the order of that list is the order the operating system keeps
 * its network cards in. A laptop on one Wi-Fi has one address and it was
 * right. A laptop on a Wi-Fi with an iPad on a USB-C cable, or with a phone's
 * hotspot beside the venue's network, has two, and the code was a coin toss: an
 * iPad on the cable was sent to an address only the Wi-Fi could reach.
 *
 * The rule:
 *
 * - One ordinary address: that address, as it always was. A number needs
 *   nothing from the network, while a name needs multicast, which some venues
 *   block and older Android phones never learned.
 * - More than one, or one a cable gave itself (169.254.x.x): the Mac's name,
 *   when the show server knows it. It answers on every link at once, so it is
 *   right for whichever one the device is on, and stays right when the cable
 *   comes out (server/ownAddresses.js).
 * - No name (an older show server, or not a Mac): the first ordinary address,
 *   and the cable's own numbers last.
 *
 * Every address is offered, so the one the rule did not pick is one tap away.
 *
 * A guest's code is not the performer's. Guests bring whatever phone they have,
 * they are never on the cable, and they are strangers to the Mac's name, so
 * theirs is always an ordinary number when there is one. The account's list of
 * shows carries the same one, since what opens it may be any phone.
 *
 * No number at all is still not "no show server". A Mac on nothing but a cable
 * has none for the seconds before the link gives itself one, and the name
 * answers over IPv6 all the while, so the name is offered alone.
 */

/** An address a machine gave itself because nobody handed one out: a cable between two devices. */
export const isSelfGiven = (host: string): boolean => host.startsWith('169.254.');

export interface PhoneAddress {
  /** What goes in the link. */
  host: string;
  /** What the chooser calls it. */
  label: string;
}

/** Ordinary addresses first, in the server's order, then the ones a cable gave itself. */
const sorted = (hosts: readonly string[]): string[] => [
  ...hosts.filter((h) => !isSelfGiven(h)),
  ...hosts.filter(isSelfGiven),
];

/** Every address a phone can be sent to, the best one first. */
export function phoneAddresses(info: { hosts: readonly string[]; name?: string | null }): PhoneAddress[] {
  const hosts = sorted(info.hosts.filter(Boolean));
  const numbers = hosts.map((host) => ({ host, label: isSelfGiven(host) ? 'Cable' : host }));
  if (!info.name) return numbers;
  const byName = { host: info.name, label: 'By name' };
  return hosts.length !== 1 || isSelfGiven(hosts[0]) ? [byName, ...numbers] : [...numbers, byName];
}

/** The address a guest's code carries: an ordinary number if there is one, the name when there is no number at all. */
export function guestAddress(info: { hosts: readonly string[]; name?: string | null }): string {
  return sorted(info.hosts.filter(Boolean))[0] ?? info.name ?? '';
}
