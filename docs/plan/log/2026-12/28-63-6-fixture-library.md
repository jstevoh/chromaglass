# 63-6: Fixture library — GDTF / Open Fixture Library importer and club fixture presets

Ships: 63-6

Implemented `src/lib/fixtureLibrary.ts` and wired it into the Venue Rig editor (`src/components/ui/LightsRigEditor.tsx`):

- **GDTF (`.gdtf` ZIP archive & `description.xml`) importer**: zero-dependency ZIP reader (`extractZipEntry`, supporting Store and Deflate via standard `DecompressionStream('deflate-raw')` with 8 MB archive / 4 MB XML zip-bomb limits) and pure XML parser (`parseGdtfXml`) mapping DIN SPEC 15800 attributes (`Dimmer`, `ColorAdd_R/G/B/W/WW/CW/RY/UV`, `ColorSub_C/M/Y`, 16-bit `Pan`/`Tilt`, `Zoom`, `Shutter1` with `Open` detection, `Smoke`/`Haze`/`Fog` → `hold`) plus automatic pixel-bar cell collapsing (`detectPixelBar`).
- **Open Fixture Library (OFL `.json`) importer (`parseOflFixture`)**: maps `availableChannels`, `fineChannelAliases`, `capability`/`capabilities` (`Intensity`, `ColorIntensity`, `Pan`, `Tilt`, `Zoom`, `ShutterStrobe` Open byte, `Fog`), and non-zero `defaultValue` constants onto our bounded `RigFixtureGroup` slot vocabulary.
- **Built-in small-club fixture presets (`CLUB_FIXTURE_PRESETS`)**: 11 common club models (Chauvet SlimPAR Pro H / Freedom Par Hex-4 / COLORband PiX / Intimidator Spot 260 / Hurricane Haze 4D, ADJ Mega Hex Par / Focus Spot 4Z, Elation SixPar 200, Robe Robin LEDBeam 150, Martin MAC Aura, Look Unique 2.1 Hazer) selectable from one dropdown beside **Import GDTF / OFL** (with multi-mode picker when a fixture defines multiple DMX modes).
