# 34a-19: Interactive Browser Phase-Diagram Explorer

Ships: 34a-19

Adds a zero-dependency interactive browser Phase-Diagram Explorer (`public/explorer.html` + modular `public/explorer/{sweeps,render,app}.js`, matching `public/cartridges.html` design tokens with zero impact on `main.tsx` startup):

- **Four Interactive Dimensionless 2D Sweeps (`public/explorer/sweeps.js`)**:
  - **Chiral Capillary `(Ca, ν_o/ν_e)`**: Capillary number vs. signed odd/Hall viscosity ratio (Plateau–Rayleigh Pearling, Achiral Saffman–Taylor Fingers, CCW/CW Chiral Edge Waves, Topological Spiral Cascades → `chiral-edge` / `glass-pearls`).
  - **Jamming & Viscoelasticity `(Ca, Wi/DST)`**: Capillary drive vs. Wyart–Cates discontinuous shear thickening & Weissenberg elasticity (Newtonian Hele-Shaw, Viscoelastic Polymer Web, Shear-Jammed Ridge, Fractured Canyon Jamming → `oobleck-drop` / `polymer-whip`).
  - **Magneto-Acoustic Lattice `(Bo_m, Γ/Γ_c)`**: Magnetic Bond number vs. dual-tone Faraday shaking drive (Flat Interface, Subharmonic Faraday Squares, Couder–Bush Pilot-Wave Corral, Rosensweig Ferrofluid Labyrinth, Magneto-Acoustic Superlattice → `magnetic-lattice` / `quantum-walkers`).
  - **Active Nematics & Marbling `(ζ, σ/σ_0)`**: Beris–Edwards active nematic stress vs. oil-meniscus partitioning (Combed Ebru Marbling, Stick-Slip Striated Shear, Meniscus-Docked Nematic Domains, Active `±1/2` Defect Turbulence → `living-silk`, `ebru-marble`, `glass-slip`).
- **Deterministic Seeded Matrix & Live Inspector (`public/explorer/render.js`, `public/explorer/app.js`)**:
  - Selectable `5×5`, `6×6`, or `7×7` seeded Canvas2D phase-space grid with keyboard arrow navigation, continuous `(u, v)` fine-tuning sliders, and live animated/pausable 320×200 inspector preview respecting `prefers-reduced-motion`.
  - Displays live Dimensionless Groups, Physical SI Parameters, and ChromaGlass settings patch.
  - One-click **Open in ChromaGlass** (`show?look=<id>&set=...`, path-aware for both `/` and `/latest/`), **Export SI JSON**, **Export Look JSON**, and **Copy link**.

## Found

- **34a-19** (M, open): Build the interactive browser Phase-Diagram Explorer (`public/explorer.html` + `public/explorer/*.js`) sweeping `(Ca, ν_o/ν_e)`, `(Ca, Wi/DST)`, `(Bo_m, Γ)`, and `(ζ, σ)` with deterministic seeds, SI/Look JSON export, and one-click ChromaGlass launch.
