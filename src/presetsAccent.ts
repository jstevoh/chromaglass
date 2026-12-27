import type { Preset } from './presets';
import type { SceneMapping } from './types';

/**
 * The looks that phrase the bar (PLAN 57-34, 2026-12-27).
 *
 * What was asked. The owner: "Are we examining time signature? Or music style
 * (eg reggae) For visuals that actually fall on the important beats". The ear
 * learned both (57-33, lib/barGrid.ts: three or four to the bar, and where the
 * low end lands heaviest), and nothing on the plate used it: Accent the One was
 * at zero on every look but Bass Drop, so a one-drop's four kicks were pressed
 * alike and so was a waltz's.
 *
 * ## The accent, and why these looks
 *
 * It suits a look whose kick is a hand on the glass, because a hand can lean
 * and can hold back. So these are the looks with a real press on the kick, by
 * Beat Squeeze or by a palm that is a cord (lib/areaCords.ts `accentOf`), and
 * they differ, because a set in which every look phrased the bar alike would be
 * as even as one in which none did. At 0.4 all four beats are still pressed
 * and the heavy one is a little deeper; at 0.8 two and four all but let go.
 *
 *   - The Crowd Plate stamps (0.8), and Spark Field and the Chemical Clock
 *     lean nearly as far (0.75). The kick presses the whole glass over the
 *     sparks and they rush out from under it, which reads as a breath when it
 *     comes once a bar; and the clock's gel fires a ring for every touch, so
 *     fewer, surer touches are fewer rings running into each other.
 *   - Classic is in the middle (0.5), where the other three beats keep half
 *     their press or more: it is the first look anyone sees, and on a song
 *     whose bar the ear has got wrong it must not look asleep.
 *   - Soap Film is the lightest (0.4): it is swung more than it is pressed.
 *
 * Left even on purpose: the foams (a foam is worked steadily, and the press is
 * all that moves it), the owner's own saved looks, and every look with no
 * press at all, where the dial would move nothing but the rock. A look that is
 * a finished one folded or refilled (presetsLay.ts: Pop Mandala, Fizz) has its
 * parent's.
 *
 * ## The answer
 *
 * A song that names its style by its beats has two of them: the heavy place,
 * and what answers it (reggae's chop on two and four, a waltz's two and three,
 * a rock song's snare; lib/offbeat.ts). So three looks get a second hand, on
 * the answer. It is another hand, in another place, doing another thing, and a
 * small one: two events are told apart by where and what they are, and neither
 * is a push on the whole picture, which moves with the music on no look (the
 * owner, 2026-10-11).
 *
 *   - Milk Marbling: a needle drawn once through the low spot, which had no
 *     hand of the drums' on it. It is how marbling is done: the colours are laid, and a
 *     pin combs them.
 *   - Moire Garden, the same dish under rulings: the paddle in that low spot,
 *     which turns back on each hit, down and up as the guitarist's hand goes.
 *     A turn is what bends a ruling, where a needle's thin line would be lost
 *     between two of them.
 *   - Velvet Underground: a fingertip on the glass over the syrup at the
 *     bottom, while the kick warms and turns the soap at the right.
 *
 * Poster, 1969 and Red Cabbage had one first, and lost it: each answers the
 * music in three ways already, and a fourth is more than an eye can tell
 * apart (`npm run soundpatch` holds a look to three).
 *
 * All three have their places marked already (lib/plateAreas.ts), which is why
 * it is these: a hand with no area works the middle of the dish, where the kick
 * is. All three ride Sound Drive. While the bar is not known the ear gives no
 * off-beat, and they rest. None is past 0.55 of a depth: 0.6 is the most a cord no
 * other look has may have (`npm run desk`).
 *
 * `npm run accentlooks` plays each look the made songs and prints what lands
 * where; `npm run barweight` holds the ear itself.
 */
export const LOOK_ACCENTS: Readonly<Record<string, number>> = {
  classic: 0.5,
  'cut-gels': 0.6,
  'moire-star': 0.7,
  'moire-waves': 0.45,
  'poster-1969': 0.6,
  'moire-press': 0.5,
  'gel-tiles': 0.7,
  'crowd-plate': 0.8,
  'home-movie': 0.55,
  'spark-field': 0.75,
  'oil-and-water': 0.5,
  'red-cabbage': 0.65,
  'chemical-clock': 0.75,
  'soap-film': 0.4,
};

/*
  The gate opens at 0.5 and not at the 0.3 the drums' cords open at: a hit falls
  away over a quarter of a second, and a waltz's three is 0.4 s behind its two,
  so at 0.3 the gate was still open when the second one came and four in ten of
  them were lost. The softest off-beat the ear tells of is over 0.5 (offbeat.ts).
*/
const answer = (cord: Pick<SceneMapping, 'setting' | 'depth' | 'area' | 'size'> & Partial<SceneMapping>): SceneMapping =>
  ({ source: 'hits', feature: 'offbeatHit', mode: 'gate', threshold: 0.5, attack: 0.05, release: 0.12, masters: ['audioImpact'], ...cord });

export const LOOK_ANSWERS: Readonly<Record<string, SceneMapping>> = {
  'milk-marble': answer({ setting: 'areaNeedle', depth: 0.5, area: 2, size: 1, attack: 0, release: 0.1, role: 'needle' }),
  'moire-garden': answer({ setting: 'areaStir', depth: 0.5, area: 2, size: 1 }),
  'velvet-underground': answer({ setting: 'areaPress', depth: 0.55, area: 2, size: 1 }),
};

/** After the music's hands and every look's own are laid, before the copies of finished looks are made (presetsLay.ts). */
export function layAccents(looks: Preset[]): void {
  for (const p of looks) {
    const accent = LOOK_ACCENTS[p.id], hand = LOOK_ANSWERS[p.id];
    if (accent !== undefined) p.settings.beatAccent = accent;
    if (hand) p.settings.sceneMappings = [...(p.settings.sceneMappings ?? []), hand];
  }
}
