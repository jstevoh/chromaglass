# 57-21 reviewed: the soap drop's solver half, and a film to make
Ships: none

The soap drop on the snare (PR 2590) was built while another job held the Mac, so its solver half was left to run. Run
on software WebGPU before it merged: `npm run soapdrop` all ok (the ring of color runs out 2.37 mm on Soapy Mess, 2.09
on Mushy Mushy, 1.98 on Louche and 1.34 on Foam Light in 0.4 s, water 0.16 to 0.28), `npm run airbeat` all ok,
`npm run areacords` 42/42. The two reasons in `scripts/checks.json` that still said the looks had no cord now say what
the check holds; no command and no bar moved.

## Notes
- **57-21**: a before and after film on a real GPU is asked for in `docs/plan/needs/57-21-soap-drop-film.md`.
