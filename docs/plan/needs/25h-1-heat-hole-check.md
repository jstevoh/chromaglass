# 25h-1: heat-cord surface opening line in areacords (after 18f-2 lands)
Need: check
Item: 25h-1
Run: `npm run heathole -- --owed=oil,soap`
Waits: `18f-2` (heat's own pull on the surface) to land against `npm run heathole`; then Claude Code to add the heat-cord line to `scripts/areacords.mjs`
Added: 2026-12-22

1. **Written 2026-12-25:** `npm run heathole` is `18f-2`'s red check. A warm spot must open an even film of oil, and thin an even film of soap to where film + γT/SOAP_DROP is level, at any Soap Bursts dial. Both lines are red on `main`, where heat pulls on nothing but an oil rim.
2. **Still unwritten, and cannot pass before 18f-2:** the cord itself, in `npm run areacords`: a heat cord opens the soap well's surface on a level plate against the same cord with heat off. Today `areacords` checks only that `areaHeat` warms the well.
