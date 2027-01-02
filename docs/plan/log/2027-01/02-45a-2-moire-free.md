# The Moiré Pack is free on every plan

Ships: none

The owner's answer of 2027-01-02 to who gets the Moiré Pack: "Free for everyone". Until now it came with Pro, or with a $15 add-on to Home (45a-2), and the store has never opened, so nobody has paid for it.

**What changed.** The lock is taken out, not left in place saying yes to everybody: `canUseMoirePack`, `isPackLocked`, `hasLicensePack` and the pack's checkout address are gone, and so are the Buy card, the sixty-second taste, the lock badges in the Looks grids on the desk and the phone, and the pack's row in the account sheet. The sheets and their sliders move on Free, Home and Pro. Surprise me, Shuffle, a new song and Randomise no longer ask about a pack before they use it; the opening look is still never one of the pack's, which was about first impressions and not about money. The landing card, /pro's table, the Terms and the guide say it is free.

**What stays.** A signed key may still carry a `packs` list and the licence Worker still honours one. No key loses anything, and another pack could use it.

**Checks.** `npm run tiers` line 14 held the lock; it now holds the opposite on all three tiers, and picks a moiré look on Free from the desk's grid and from a phone. `npm run presskit` counts the old $15 as a stray price, now on the landing page too, and has a line for the three pages that say it is free. `npm run signin` 11b holds the landing card to having nothing for sale in it. `npm run panel` holds the random picks to passing no lock.

## Notes

- **45a-2** is superseded: the pack is not sold to Home or to anybody.
- **45a-8** the landing card stays, without its Buy.

## Found

- **45a-2b** the licence Worker and the checkout's server side still know how to file an order for the moiré pack. Nothing links to them and the store's product is a draft. Take the pack's product out when payments move to the new provider, and never publish the draft.
- **34b-1b** Night Rings (62-5) has no still for its card, so `npm run looksgrid`'s line on stills is red on main: 97 of 98 cards have one. Film its still and add it beside the others.
