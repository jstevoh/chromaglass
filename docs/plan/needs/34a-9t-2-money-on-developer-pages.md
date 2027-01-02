# 34a-9t-2: what the developer pages say about money, and whether they name the Lamp
Need: owner
Item: 34a-9t-2
Waits: the developer page's wording on tiers and prices (34a-9t-2) and the Studio's hardware drawer (34a-9t-8)
Added: 2027-01-02

The developer pages (`public/developers.html`, `public/cartridges.html`) now name no tier, price,
store, payout or pass, and say there is no shop: nothing is for sale yet, and the page they
replace named a Home price that is not the one on `pro.html`. The owner's call: leave money
off these pages until sales open, or show `pro.html`'s tiers with its "not for sale yet"
wording. `npm run devsite` holds the pages to whichever is chosen (its `SALES` list).

The Studio also keeps a closed drawer, "Hardware dials · On the way", that names "a ChromaGlass
Lamp" with no model, price or date. If the Lamp should not be named in public yet, the drawer
comes out of `public/cartridges.html`.
