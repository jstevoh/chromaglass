# 63-5: Art-Net ArtSync and ANSI E1.31 (sACN) unicast/multicast output

Ships: 63-5

Added `encodeArtSync()` and `decodeArtSync()` (`OpSync 0x5200`, 14-byte Art-Net 4 packet) to `server/artnet.js` and emitted `ArtSync` after multi-fixture / multi-universe frames when `artSync` is enabled so flanking LED pixel bars latch simultaneously without tearing.

Added pure ANSI E1.31-2018 (sACN) encoder/decoder `server/sacn.js` (`SACN_PORT` 5568, `sacnUniverse`, `sacnMulticastAddress` → `239.255.hi.lo`, `encodeSacnDmx`, `decodeSacnDmx`) and included `sacn.js` in `desktop/electron-builder.config.cjs`'s `server` bundle filter. Extended `createLightsOut` (`server/artnet.js`), `src/lib/lightsOut.ts`, `src/lib/remoteProtocol.ts`, `src/app/useShowFeed.ts`, and `src/components/ui/LightsOutRow.tsx` with a live **Art-Net** / **sACN (E1.31)** protocol toggle, an **ArtSync** toggle under Art-Net, and a **Unicast** / **Multicast** toggle under sACN (automatically switching default ports `6454 ↔ 5568`). Filed `docs/plan/needs/63-5-artsync-sacn-check.md` (`Need: check`).
