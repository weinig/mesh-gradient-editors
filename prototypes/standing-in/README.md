# The mix of stops that best stands in for a point

A gradient model with no solve ahead of drawing, that stays within the stops' colors, looks more like
`docs/freeform.md`'s definition than any other average here, and takes the weight css-images-5 gives a stop.

    python3 prototypes/standing-in/measure.py            no browser: it runs in JavaScriptCore's shell; seconds
    python3 prototypes/standing-in/measure.py --tried    the ways that were given up
    python3 -m http.server --bind 127.0.0.1 -d prototypes/standing-in    then open gpu.html: accuracy and speed

`compare.png` is seven gradients: the definition, this, and the shadowed average. `weights.png` is "Six stops" with
its second stop's weight at -12, -4, -1, 0, 1, 4 and 12: this, then the shadowed average.

## What was asked for

From csswg-drafts issues 7648, 14907 and 14796, the explainer and the draft:

- It has to be possible on a GPU. The group adopted `freeform-gradient()` with that as the likely killer.
- A weight is any number, 0 by default: how much a color dominates relative to the others.
- People write it by hand, so it has to do what they'd expect, and look right as a stop moves.
- It works in any interpolation space. That's easiest for a model that gives each stop a share of a pixel, and
  leaves mixing the colors to the space.
- Lines and shapes may come later.

## What it is

At each point *x*, of all the mixes of the stops, shares *s* of 0 or more that add up to 1, take the one with the
least

    2 Σᵢ sᵢ |x − pᵢ|^β − Σᵢⱼ sᵢ sⱼ |pᵢ − pⱼ|^β + μ v(x) Σᵢ sᵢ ln(sᵢ / qᵢ)

- The first two terms are the energy distance, squared, between the point and the mix: how badly those stops, in
  those amounts, stand in for something at *x*. β = 1.2.
- *q* is the plain weighted average's shares, (2^weight / distance)⁴ made to add up to 1. The last term is how far
  the mix strays from it. μ = 0.2.
- *v* is (Σ distance⁻⁴)^(−β/4), about the distance to the nearest stop to the power β.

It's convex with one answer, each point is on its own, and it has no length in it: scaling the box scales the picture.
At a stop *q* is all that stop's, so the color is exact.

Why it does better than an average: an average asks only how far each stop is. This also asks how far the stops are
from each other, so a stop behind another adds little, and two together count as about one.

## Against the others

How far from the definition on average, and the bending and stretching as a multiple of the definition's. The
constants were chosen on the presets and ten gradients at random. The three sets of 24 weren't used for that.

| | Presets | Two stops close | At random, 1 | 2 | 3 |
|---|---|---|---|---|---|
| This | 0.022, 1.18 | 0.208, 1.18 | 0.067, 1.13 | 0.064, 1.13 | 0.071, 1.14 |
| Shadowed average | 0.028, 1.39 | 0.250, 1.27 | 0.076, 1.25 | 0.075, 1.27 | 0.079, 1.28 |
| Weighted average | 0.084, 1.94 | 0.376, 2.14 | 0.154, 1.94 | 0.149, 1.96 | 0.156, 2.01 |

A second stop of the first's color put beside it, 0.1, 0.02 and 0.002 away, and how far the gradient moves:

| The definition | This | Shadowed average | Weighted average |
|---|---|---|---|
| 0.011, 0.003, 0.001 | 0.011, 0.004, 0.003 | 0.014, 0.007, 0.006 | 0.043, 0.038, 0.036 |

A stop dragged in 240 steps moves it 0.0024 a step at most, and the shadowed average 0.0027.

## Weights

The share of the box the second of "Six stops" has:

| Weight | -40 | -12 | -4 | -2 | -1 | 0 | 1 | 2 | 4 | 8 | 12 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| This | 0.2% | 2.4% | 7.6% | 12% | 15% | 18% | 22% | 25% | 31% | 43% | 53% | 100% |
| Shadowed average | 0% | 0% | 0.3% | 3.2% | 8.8% | 18% | 33% | 55% | 92% | 99.8% | 100% | 100% |

A heavy stop spreads until it meets the others, and they keep their places. In the shadowed average it runs over them
and leaves dots. This is gentler for each 1, which may be too gentle: the scale is a choice.

It was too gentle beside the editor's other models, so there a weight counts three times over: -4 is the -12 here, and 4 the 12.

## On a GPU

`gpu.html` has two shaders for the same answer, in 32-bit floats. The first solves all the stops together each round, by
Newton's method. The second solves together only those with a share over 0.0003 and moves the rest one by one, starts
from the average with no weights, and stops when nothing moves. Milliseconds on an M3 Max, 12 rounds at most:

| Stops | 4 | 8 | 16 | 32 |
|---|---|---|---|---|
| 2048 by 1366, all together | 4.1 | 45 | 600 | |
| 2048 by 1366, those that matter | 4.5 | 17 | 80 | 480 |
| 512 by 342, all together | 1.1 | 2.8 | 35 | 420 |
| 512 by 342, those that matter | 1.3 | 1.6 | 5.2 | 34 |
| 256 by 171, all together | 0.2 | 0.8 | 9.5 | 110 |
| 256 by 171, those that matter | 0.4 | 1.4 | 2.1 | 10 |

Times under about 2 vary from run to run: 8 stops at 256 have also taken 0.3.

The second is within 0.0004 of the answer in 64-bit after 12 rounds, on 8, 16 and 32 stops, stops 0.002 apart, rings,
a clump, and weights from -8 to 8. The first is within 0.0001 on all but the weights from -8 to 8, where it can be off by
0.39: it starts too far away. Capping how many are solved together is faster still, but at 16 a ring of 32 is off by 0.008.

Drawn small and scaled up to 2048 by 1366, the most it's off over the presets. An 8-bit step is 0.0039.

| | Bilinear | Cubic | Scaling, cubic |
|---|---|---|---|
| A quarter each way | 0.0017 | 0.0009 | 0.20 ms |
| An eighth | 0.0048 | 0.0027 | 0.13 ms |

It's in the freeform editor as Balanced average, with μ and β to choose. There it solves the stops with a share over
0.0001 together, for 16 rounds at most: with this page's settings it was 0.005 off on 15 stops in a lattice. With more
than 16 stops it's drawn from the editor's grid.

## What's wrong with it

- **Many stops still cost.** Drawn at an eighth and scaled up, 16 are about 2 ms and 32 about 10. Every pixel at full size
  is slow past 8.
- **A stop that agrees changes it:** 0.051 in 1 of 2 and 0.147 at worst, where the shadowed average is 0.054 and
  0.115 and the definition 0.004. No model of this kind can escape that. If shares are smooth, never under 0, and
  don't depend on the colors, every other stop's share is at its least at a stop, so its slope is 0 there and the
  gradient is level at every stop.
- **"Two stops close together" is still far from the definition,** which carries the slope between them on.
- **Three constants,** β, μ and the 4, chosen by closeness to the definition and not by eye.
- **Lines aren't tried.** A line would be a row of stops, and 32 stops is already a lot.

## What was tried first

| | Presets | What became of it |
|---|---|---|
| The least change to a soft average that stays in the hull | | No better: nearly every stop is a corner of its hull, and level there whatever is done. |
| What's ahead and what's behind on each line through the point, interpolated: Gordon and Wixom's, for stops | 0.024, 1.29 | A better shadowed average, a little. |
| The spline's own shares, those under 0 made 0, to the power 1.25 and shared out again | 0.026, 1.25 | Cheapest of all, one small inverse. Two stops close together flood the box: 0.25 at 0.002 apart. |
| From there, toward the spline's color as far as the hull lets it | 0.029, 3.11 | Creases you can see. |
| The same with a bump for each stop as wide as its gap | 0.038, 1.37 | No flood, and no hiding either. |

`tried.js` has all but the first.

## What it's related to

No one was found to have put these parts together, or used them for a gradient, but the search was a short one. The
parts aren't new:

- Kriging with weights kept from going under 0 ("Kriging Without Negative Weights", Mathematical Geology, 1987) is the
  first two terms with another kernel. It creases where a weight reaches 0.
- Maximum-entropy approximants (Arroyo and Ortiz 2006; Sukumar and Wright, with a prior) have the last term, and
  hold the mix's center at the point where this has a distance.
- The distance is the one kernel herding makes small.
- The shadowed average turns out to be kin to ray-traced diffusion curves. Prévost, Jarosz and Sorkine-Hornung (2015)
  average what each ray from a pixel hits by 1 / distance²; the shadowed average is that with each stop a card facing
  the pixel.
- Positive Gordon-Wixom coordinates (Manson, Li and Schaefer 2011) are where the pairs along a line come from.
