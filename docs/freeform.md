# A freeform gradient: a definition to argue with

This says what one candidate for a gradient from scattered stops is, exactly enough that two engines could be held
to it. It's what the freeform editor draws as the spline with Past the stops: Solved within their hull, and what
`prototypes/tension-spline`, `prototypes/obstacle` and `prototypes/added-points` led to. Every choice in it that
could have gone another way is listed at the end, with what's known about it.

## What it takes

- A box.
- Stops, each a point and a color. A stop may be outside the box. Of stops at one point, the last counts.
- An interpolation space.

And nothing else: no size for a stop, no tension, no edges. Lengths below are in units of the box's shorter side.

## What it is

Colors are in the interpolation space, premultiplied by alpha: four components, *u* = (*u*₁, …, *u*₄), each a
function on the plane. Let *H* be the convex hull of the stops' colors, in those four components: every mix of
them.

The gradient is the *u* that minimizes

    Σₖ ∫ (uₖ,xx² + 2 uₖ,xy² + uₖ,yy²) + τ² (uₖ,x² + uₖ,y²)

over the plane, among those with

1. each stop's color at its point, and
2. a color in *H* at every one of the places below.

τ is a constant, 1. The first term is a thin plate's bending and the second a stretched skin's: far from the stops
the sheet goes level.

With one stop, or stops all of one color, the gradient is that color.

**The places** are where the hull is held. They are the centers of a grid's cells over the box, 32 cells to the
shorter side and the nearest whole number to the longer, but for a cell whose center is within half a cell of a
stop. And around each stop, rings of 8 places: the first at a quarter of the distance to its nearest stop, each
next ring twice as far out and turned a sixteenth of a turn, while the ring is nearer than two cells. A ring's
place is left out if it's outside the box, nearer a stop than half its ring's distance, or nearer an earlier place
than an eighth of it.

That is a convex problem with one answer. An engine may find it any way and stop when no place is further outside
*H* than 0.002 of a component's range.

## What it comes to

The answer is a sum, the same at every point:

    u(x) = a + Σᵢ wᵢ U(τ |x − pᵢ|) + Σⱼ λⱼ nⱼ U(τ |x − qⱼ|)

    U(r) = K₀(r) + ln(r / 2) + γ

- *pᵢ* are the stops and *wᵢ* their weights, a color's worth each. *a* is a color.
- *qⱼ* are some of the places, the ones where the gradient is on a face of *H*; *nⱼ* is that face's outward
  normal, and λⱼ ≥ 0 is how hard the place is pushed in. A place on an edge or a corner of *H* is there once for
  each face.
- The weights add up to nothing: Σ *wᵢ* + Σ λⱼ *nⱼ* = 0.
- K₀ is the modified Bessel function and γ Euler's constant. *U* is 0 at 0, the thin plate spline's *r*² log *r*
  near it, and a logarithm far away.

With no place held it's the spline in tension through the stops. One way to find the rest: fit; let go of any hold
with λ under 0; else hold the places furthest outside, each at the face it's furthest past; and again.

## What it has

- **Every color is a mix of the stops'.** Two stops make a gradient between two colors. A color stays in any gamut
  that's convex in the space, and under its alpha: over 40 gradients with alpha, 0.004 over at most, where kept
  component by component they're 0.33 over.
- **A stop added where the gradient already has its color changes next to nothing:** 0.004 typically and 0.012 at
  worst over 40 opaque gradients, at the tolerance above, and 0.005 and 0.04 with alpha; 0.001 and 0.008, opaque,
  at a tenth of the tolerance. Cut off at each component's
  range after fitting, the same edit moves a gradient by up to 0.7.
- **Two stops brought together become one:** 0.006 from the gradient with one, at a thousandth of the way apart.
- **It doesn't depend on which axes the space has,** or on any other mix of the components.
- **It's drawn as a sum at each pixel,** after a solve of 1 to 24 milliseconds in script for the editor's presets of 2 to 8
  stops, with 11 to 68 places held in 7 to 43 rounds; up to 115 milliseconds and 186 holds for ten stops with
  alpha.

## What it isn't

- **The thin plate spline,** which is this with τ = 0 and no hull: 0.27 to 9.8 past the stops' colors for the
  editor's presets.
- **That spline clamped.** Clamping leaves level patches with creases around them, and a stop put on one is news
  to the spline under it.
- **As steady as the spline when a stop is dragged.** A stop moved round a small circle in 240 steps moves the
  spline by 0.003 a step at most, and this by 0.010 to 0.013, about 3 of 255: most likely a hold taken up or let go.
- **Independent of the box.** The box is where the hull is held and what τ and the grid are measured in.

## What could have gone another way

| Choice | Here | Instead | What's known |
|---|---|---|---|
| The bounds | The colors' hull | Each component within the stops' range | By component it's 0.03 to 0.28 outside the hull, moves 0.07 to 0.15 if the space's axes are turned, and with alpha can go over it. The hull's solve is two to five times the work. |
| τ | 1 | 0, the thin plate; or more | How far the gradient moves if the hull is held in a box as much again each side, for the presets: 0.009 to 0.18 with 0, the plate leaving the hull wherever it isn't held; 0.003 to 0.02 with 1, and 0.05 and 0.06 for two; to 0.016 with 2 and 0.014 with 3, and 0.03 for one whose stops are outside the box. More tension makes stops patches on their average. Which looks right hasn't been settled by eye. |
| τ's length | The box's shorter side | The stops' spread; a length given with the gradient | Any length taken from the stops moves when a stop lands outside the others: a stop that agrees then moves the gradient by up to 0.03, and 0.08 with a τ of 3, by component. |
| Where the hull is held | A grid's places and rings | Everywhere in the box | Everywhere has no finite form. The gradient at a grid of 32 is 0.007 to 0.03 from the one at 64, and by component each doubling about halves it. Holding points where the gradient peaks was no better and less steady. |
| The rings | As above | None | Without them, what's wrong between two stops closer than a cell isn't seen: a stop that agrees moved a gradient by 0.11, by component. They're the least principled part. |
| The tolerance | 0.002 | Exact | Exact is the definition; the tolerance is how far an engine may stop short. Two engines at 0.002 can differ by about that. |
| A stop's size | None | A disc, a spread | The editor has discs. They weren't needed for any of the three properties. |
| Hues | Not said | | A hull of colors with a hue in them isn't a set of mixes. A polar space would need the hull taken in its rectangular twin. |

## What isn't known

The figures above are `prototypes/added-points/definition.py`'s, which runs the editor's own solve as this
has it, and `hull.py`'s.


- **How it looks against τ = 0 and τ = 3,** to someone choosing between them.
- **Whether a grid of 32 is enough.** Between places the gradient is 0.002 to 0.006 outside the hull, and 0.02
  between two stops much closer than a cell.
- **The cost for many stops.** The hull's faces are found by trying every four colors, and the holds grow with the
  stops.
- **Anything outside srgb.**
- **How many rounds it can take.** The editor stops at 200. At 60, 1 in 40 opaque gradients and 6 in 40 with alpha
  weren't finished; at 200, one with alpha at a τ of 2.
