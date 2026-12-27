// Ports for a self-test that has to open some: ones no other copy of it, and
// no runner's harness, is using on this machine (PLAN.md 50h-28).
//
// What was reported (2026-12-26, two and then four copies of a pull request's
// checks run side by side on one of the owner's Macs, as its runners will).
// `macguard` and `checks` went red in the copies that came second, on commits
// with nothing wrong. harnessreap.mjs's self-test put its made-up server on
// 34178 "in the third runner's block, which no Mac uses", and ports.mjs's used
// 14357, 24357 and 34357. Two copies therefore met on one number, and since
// the light runners (19ak-98) the third block belongs to a real runner, so the
// self-test could also meet a harness. HARNESS_PORT_SHIFT cannot keep them
// apart: these self-tests are about the shifts, so they set it themselves.
//
// Why not the operating system's free port (`listen(0)`), which the rest of
// those self-tests use. It is free when asked and then given up, so it does for
// one server started at once; these need a set of ports at fixed distances, or
// more than a hundred in a row, that stay theirs for a minute.
//
// So a set of ports has one more, its lock, that the self-test listens on for
// as long as it runs. A second copy finds the lock held and takes the next set.
// The lock is a listener and not a file because the system drops it with the
// process, however that ends; a file outlives a cancelled job. The lock is
// taken before the ports are looked at, so two copies never try the same ones.
import net from 'node:net';

// In use on any of the three ways a server here listens. macOS lets one
// address be taken while another of the same port is open, so each is asked.
// A machine with no IPv6 answers with another error, which is not "in use".
const taken = (port, host) => new Promise((done) => {
  const s = net.createServer();
  s.once('error', (e) => done(e.code === 'EADDRINUSE'));
  s.listen({ port, host, exclusive: true }, () => s.close(() => done(false)));
});
export async function inUse(port) {
  for (const h of ['127.0.0.1', '::1', '::']) if (await taken(port, h)) return true;
  return false;
}

const hold = (port) => new Promise((done) => {
  const s = net.createServer((c) => c.destroy());
  s.once('error', () => done(null));
  s.listen({ port, host: '127.0.0.1', exclusive: true }, () => { s.unref(); done(s); });
});

/**
 * The first of `sets` ({ lock, ports }) that nobody holds and whose ports are
 * all closed: { ports, lock, release() }. Throws when there is none, so a
 * self-test never goes on with a port that is somebody's.
 */
export async function claim(sets) {
  for (const { lock, ports } of sets) {
    const held = await hold(lock);
    if (!held) continue;
    let free = true;
    for (const p of ports) if (await inUse(p)) { free = false; break; }
    if (free) return { lock, ports, release: () => new Promise((r) => held.close(r)) };
    await new Promise((r) => held.close(r));
  }
  throw new Error(`no spare ports: all ${sets.length} sets are held or in use`);
}
