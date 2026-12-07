# The plate solved within the stops' colors

`../tension-spline` ends with three things to want of a gradient from stops, and nothing that has all three: that
it stays within the stops' colors, that editing the stops doesn't jolt it, and that nothing is in it but the stops.
`../natural` hasn't them either. This tries the one way that has them on paper.

The thin plate spline is the sheet that bends least among those with each stop's color at the stop. Ask instead
for the sheet that bends least among those with each stop's color **and nowhere past the stops' range**, in each
of the color's components. It's an obstacle problem: the sheet lies against a floor and a ceiling where it would
have gone through them, and leaves them smoothly. The editor's Clamped setting cuts the spline off at the same
floor and ceiling after it's solved, which isn't this: the rest of that sheet was shaped by the part cut away.

    python3 prototypes/obstacle/obstacle.py                   no browser: it runs in JavaScriptCore's shell
    python3 prototypes/obstacle/obstacle.py --image out.png   presets, then two stops brought together

It solves on a small grid over the box, with natural edges, stops moved to their nearest nodes: a primal-dual
active set, and where that goes round in circles, relaxing a node at a time within the bounds.

## What it found

In December 2026, in a color's components from 0 to 1.

**A stop added where the gradient already has its color changes nothing.** At worst over 40 gradients of 3 to 10
scattered stops:

| The plate | Clamped after | Solved within the range |
|---|---|---|
| 0.00000000002 | 0.91 | 0.00000001 |

The plate and the plate within the range are each the least of an energy the stops aren't in, so a stop that
agrees leaves the least where it was; what's left is how far the solves were run. The clamped plate isn't the
least of anything, and a stop put at a color it was cut off to is news to the plate under it.

**Two stops brought together become one.** "Six stops" on a grid of 37 across, its second stop moved toward its
first and given its color: how far the gradient is from the one without the second stop.

| Cells apart | The plate | Solved within the range | | Spline in tension, each stop's own (from `../tension-spline/moves.py`) |
|---|---|---|---|---|
| 14 | 0.484 | 0.439 | | 0.471 |
| 7 | 0.269 | 0.226 | | 0.264 |
| 4 | 0.158 | 0.123 | | about 0.19 |
| 2 | 0.170 | 0.075 | | about 0.25 |
| 1 | 0.132 | 0.038 | | about 0.31 |

With its own color the gradient moves 0.16 to 0.24 from each row to the next, and no more as they close, where
the plate's moves 0.53 in the last.

**It's within the stops' colors by construction, and it isn't the clamped plate.** On a grid of 31 across:

| Preset | The plate, past the stops | From clamped, at most | 0.02 or more from clamped | At a bound: clamped | Within |
|---|---|---|---|---|---|
| Four stops | 0.393 | 0.193 | 66% | 59% | 21% |
| Three stops | 0.493 | 0.496 | 75% | 72% | 18% |
| Six stops | 0.299 | 0.094 | 58% | 39% | 14% |
| Scattered sunset | 0.268 | 0.183 | 77% | 35% | 9% |
| Two stops close together | 9.813 | 0.867 | 77% | 92% | 4% |
| Black and white stops | 0.887 | 0.222 | 54% | 41% | 15% |
| Stops in one corner | 1.861 | 0.392 | 87% | 78% | 24% |
| Spread | 0.472 | 0.127 | 36% | 58% | 15% |
| Stops just outside the box | 0.784 | 0.365 | 85% | 51% | 13% |
| Thin box | 0.855 | 0.954 | 95% | 73% | 17% |
| Finch et al., Figure 8: two points make a ramp | 0.385 | 0.129 | 49% | 49% | 6% |

"At a bound" is the share of the box where some component is at the floor or the ceiling: where the gradient is
level in that component. Clamping leaves a third to nine tenths of the box so; solving within the range, a
twentieth to a quarter.

**How it looks.** Like the thin plate spline with its colors turned down to the stops', and unlike the spline in
tension, whose stops are patches on a ground of their average.

- Where the stops fill the box it's the plate's picture, a little softer, with no patch that reads as flat.
- "Two stops close together" is a black lobe and a white one, each most of a half of the box, turning to grey
  toward the far corners. Clamped it's a box cut in two; in tension, a small mark on grey.
- "Stops in one corner" carries the corner's colors across the box and then holds the last of them, where the
  spline in tension fills the box with their average.
- Two stops of one color brought together stay the one dark patch they were.

So it has the three: within the colors, steady under a stop that agrees and under two that meet, and nothing in
it but the stops and their range. And it keeps what the thin plate spline was liked for.

## What it costs

- **No formula.** The spline in tension is a sum per pixel after one small solve. This is a solve over the whole
  picture, with bounds: here 11 to 38 rounds of the active set for most presets, each a solve of the plate, and
  14,000 sweeps of relaxation for "Two stops close together" where the active set didn't settle. "Stops on a
  line" didn't finish in 40,000. A renderer would want a multigrid that keeps the bounds, which this isn't.
  `../added-points` finds it can be a sum per pixel after all: the spline with a few dozen points added.
- **A box.** The plate is solved on a grid over the box with natural edges, so the box is in it as it is in the
  editors' biharmonic grid. In the whole plane the same problem has an answer too, which a grid can only
  approach.
- **Its bounds are a box in the space it's interpolated in,** as the editor's Clamped has them: in oklab that
  box isn't inside sRGB, and with alpha a premultiplied component within its range can still be over its alpha.
- **The range belongs to all the stops at once.** A stop of a new brightest color lifts the ceiling everywhere.
  A stop that agrees can't, since it's within the range already.

## As a table of cosines, and in the editor

In a box with mirrored edges the plate is the biharmonic series, and whatever the bounds make of it is still a
table of cosines. `cosines.py` solves it that way, by the alternating direction method of multipliers: one copy of
the gradient is a table, free to go past the range but pulled toward the other copy; the other is the first cut
off to the range; a running correction draws the two together. The table's step is a division for each cosine and
a small solve for the stops, as the series' own fit is, and the other's is a clamp for each sample. The stops are
where they are, not at nodes.

    python3 prototypes/obstacle/cosines.py 24      24 cosines and samples each way

With 24 each way, in the component the series takes furthest past the stops: how far that is, the steps until the
gradient is within 0.002 of where it ends for two strengths of the pull, and how far past the range the table
still is between its samples.

| Preset | The series, past | Steps: pull 30 | Pull 300 | Between samples |
|---|---|---|---|---|
| Four stops | 0.156 | 410 | 420 | 0.003 |
| Three stops | 0.155 | 430 | 1,190 | 0.004 |
| Six stops | 0.112 | 410 | 360 | 0.003 |
| Scattered sunset | 0.062 | 1,290 | 850 | 0.004 |
| Two stops close together | 1.233 | 1,470 | 890 | 0.011 |
| Black and white stops | 0.393 | 5,540 | 1,150 | 0.007 |
| Stops on a line | 0.189 | 4,490 | 2,120 | 0.005 |
| Stops in one corner | 0.936 | 1,530 | 5,890 | 0.007 |
| Spread | 0.164 | 100 | 140 | 0.003 |
| Stops just outside the box | 0.317 | 490 | 620 | 0.002 |
| Thin box | 0.201 | 380 | 3,790 | 0.011 |
| Finch et al., Figure 8: two points make a ramp | 0.134 | 190 | 630 | 0.002 |

- **It gets there, in hundreds to thousands of steps.** No pull is best for every preset, and changing it as it
  goes, by how far apart the two copies are against how fast they move, was no better: 30 to 1,500 steps for ten
  presets and over 14,000 for two.
- **The table is within the range at its samples and 0.002 to 0.011 past it between them,** where the sheet turns
  to lie level and a table that ends at 24 cosines rings a little.
- **Every stop has its color exactly,** at every step: the stops are the table's own conditions.

The freeform editor has it as Past the stops: Solved within, for the series. It takes steps for a few
milliseconds each time the box is drawn, from where it had got to, and draws again until it settles, so a
dragged stop is followed roughly and then caught up with. It solves at 32 samples each way at most. The series'
tension and discs go into it as they are.

## What it doesn't cover

Stops with a spread. Bounds that aren't component by component: a gamut, or a color's distance from the others.
The same with tension, which would turn the far corners toward the average. A solver that settles every time, and
one fast enough to drag a stop with. A grid fine enough to say how smoothly it leaves the floor. Colors with
alpha, and spaces other than srgb.
