# 61c-2: the layout check knows the Add-ons panel's body

Ships: none

The Add-ons panel (61c-2, second piece) merged with `npm run layout` red on one line, as its own
entry said it would: "every panel there is, docked, draws its own body, readable and big enough
to use — no body: addons (no body)", 114 of 115. The check finds a desk panel that is not a
settings section by the `data-testid` of its body, from a list in `scripts/layout.mjs`
(`OWN_BODY`), and the new panel was not in it; its builder may not edit a check. This adds
`addons: 'addons-panel'`, on the owner's yes. Measured on the built app: 114 of 115 before,
115 of 115 after, so the panel is asked what every other panel is (its own body, readable, big
enough to use) and passes.

## Notes
- **61c-2**: the layout line is answered (`docs/plan/needs/61c-2-layout-own-body.md` is removed here). The knob (`midi`) and the set list (`set`) are still left.
