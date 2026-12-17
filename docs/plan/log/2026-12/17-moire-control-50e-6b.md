# 50e-6b follow-up: the moire control finds its call again (lab9 red on three deploys)

Ships: 50e-6b (fixes-main)

#1646 moved the moire sheets' call behind a stand-alone `if (U.moireAmount >= 0.001)` and gave the
product's factor a name (`sheets`), so `scripts/moire.mjs`'s control, which searched for
`color * moireSheets(uv, normal0)`, found 0 of 1 and the build plugin threw: lab9 red on every
deploy since 3557058. The control now rewrites the one assignment `sheets = moireSheets(uv, normal0);`
to `sheets = vec3f(1.0);`, the same white the old rewrite multiplied by, and still demands exactly one
hit. #1646's gate is untouched, and the bars of the check are untouched.

## Notes
- The control stays honest only while it counts one hit: a rename or a second call site makes it throw.
