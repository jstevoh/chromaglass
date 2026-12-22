# The phone's link banner shows the look's name again

Ships: 47f-8

The upright phone's Draw header gives the link banner 257 wide since the layer tile moved in
beside it (47f-7). Its one line was shared out address first: the desk address kept up to 44%,
and the look's name took what was left, 3 px of the 58 "Lava Pop" wants. The check that was
there, "phone: it names the look", reads the banner's text, and a name cut to nothing by
`truncate` is still in the text, so it stayed green: a claim that something shows needs its box measured.

Where the banner's text block is narrow (under 320 px, a container query on the block itself) a
banner with a look to name now takes two lines: the link and the address, then the look's name
with the whole line. The two 16 px lines sit inside the 44 px Retry already holds, so the banner
is 54 tall as before. Controls and Songs name no look and are one line as before.

`npm run draw` measures the name's box on the upright and sideways phone and the iPad both ways.
Before: upright phone 3 of 58 px, iPad upright 57 of 58 (one short, so it drew an ellipsis there
too). After: all four whole, upright phone address 76 px (65 before), banner 54 px. 95 of 95
(91 and the four new lines); `npm run phone` 466 of 466.

## Notes

- **47f-9**: unchanged; the banner fix does not touch the tool rail.
