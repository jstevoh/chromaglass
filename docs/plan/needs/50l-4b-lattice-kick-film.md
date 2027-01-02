# 50l-4b: does Magnetic Lattice flare white on a loud kick?
Need: mac
Mac: mbp
Item: 50l-4b
Run: Magnetic Lattice through a minute of a song with a loud, clear kick, once as it is and once with the cord pulled (scripts/appfilm.mjs, `"pull": ["kickHit>magnetStrength"]`), 1920x1080, 60 fps
Waits: a film of Magnetic Lattice on Metal to a song with a loud kick, read for the share of the frame that is white in the 0.3 s after each kick against the share at rest.
Added: 2027-01-02

PR 2717 brought the look's magnet down from 8.5 times the spikes' onset to 1.007 times (`npm run lookfaults -- --part=lattice` holds that). Its kick cord on `magnetStrength` has depth 0.16 and the setting's travel is 3, so a full kick adds up to 0.48 and the strength reaches 1.00: 1.94 times the onset, where `spikesOnAxis` says the spikes stand fully, for the cord's release of 0.28 s. The check prints this and does not judge it, because a lattice that rises on the kick may be what the look is for.

What to read: if the frame goes white on kicks as it did at rest before the fix, lower the cord's depth until a full kick stays under about 1.3 times the onset (`fieldOnAxis` in `src/gpu/wgsl/spikes.ts`; the check prints the number), and say so in the log. If it reads as spikes rising and falling with the kick, close this with the film.
