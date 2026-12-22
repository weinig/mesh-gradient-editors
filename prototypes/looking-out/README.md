# An average that looks out from each point

`docs/freeform.md`'s definition does everything asked of it but two things: it needs a solve in script before it can
be drawn, and it has nothing to do with the weight css-images-5 gives a stop. A weighted average has no solve and
takes a weight easily, but a stop's color leaks across the whole box, past the stops in front of it. This is an
average that doesn't leak. The freeform editor has it as Shadowed average.

    python3 prototypes/looking-out/measure.py    no browser: it runs in JavaScriptCore's shell
    python3 prototypes/looking-out/speed.py      GPU times, in Safari, with the editor's own renderers

## What it is

Stand at a point and look in each direction *e*. A stop at distance *r*, at an angle *a* off that direction, counts
as

    c = 2^weight max(cos a, 0) / r

1 / (2c) is how far the point's own cell would reach that way before it met that stop's, in the Voronoi diagram of
the stops with the point added. The stop with the most *c* is the one the cell would meet, and it hides the others:

- The stops share a direction by c^q, with q = 8.
- A direction counts for (Σ c^q)^(s / q), about the most *c* there to the power s = 1.5.
- The color is the average over all directions. The editor sums 32.

Every share is positive, so every color is a mix of the stops'. At a stop its own share is everything.

## Weights

A weight multiplies how near a stop counts as being: twice as near for each 1, half for each -1. 0 is no weight, and
the same weight on every stop is none too. For the second of "Six stops", its share of the box:

| Weight | -12 | -4 | -2 | -1 | 0 | 1 | 2 | 4 | 8 |
|---|---|---|---|---|---|---|---|---|---|
| Share | 0.0% | 0.3% | 3.2% | 8.8% | 18.2% | 33.0% | 55.3% | 91.5% | 99.8% |

The stop has its own color at its point at any weight. Far under 0 the gradient is the one without the stop, but for
a dot at it that gets smaller and never quite goes.

## Speed

Milliseconds of GPU time to draw every pixel of 2048 by 1366, on an M3 Max:

| Stops | 4 | 8 | 16 | 32 | 64 |
|---|---|---|---|---|---|
| Shadowed average | 1.6 | 2.7 | 4.9 | 9.3 | 18.2 |
| Weighted average | 0.3 | 0.4 | 0.6 | 1.1 | 1.9 |
| Thin plate spline | 0.3 | 0.3 | 0.4 | 0.7 | 1.3 |
| The definition | 4.2 | 8.1 | 11.0 | | |
| Its solve in script, first | 34 | 43 | 52 | | |

It needn't be drawn at every pixel. Worked out at an eighth of the size each way and scaled up, no color of any preset
is off by more than 0.0016, under half an 8-bit step. That's 1/64 of the pixels. It wasn't timed that way, or
measured with weights, and a stop with a weight well under 0 makes a dot that would need the full size.

## Against the others

How far each is from the definition on average, over the presets but "Two stops close together", and how far a stop
added where the gradient already has its color changes it, in 1 of 2 and at worst of 40:

| | From the definition | A stop that agrees |
|---|---|---|
| The definition | | 0.004, 0.017 |
| Weighted average, 1 / distance² | 0.084 | 0.055, 0.199 |
| Shadowed average | 0.028 | 0.054, 0.115 |

- **It looks much more like the definition than the plain average does,** a third as far from it.
- **Dragging a stop is as smooth:** a stop round a circle of 0.08 in 240 steps moves it 0.003 a step at most, and
  the definition 0.005.
- **It isn't steady when a stop that agrees is added.** The new stop makes a flat place at itself, and what it hides
  changes. It moves a quarter of the box by over 0.01, where the plain average moves half.
- **Two stops of one color brought together aren't quite one:** 0.028 from it, where the definition is 0.002 and the
  plain average 0.119.
- **"Two stops close together" is far from the definition,** 0.25 on average. The definition carries the slope between
  the two on past them; an average has nothing to carry.

## The two numbers

q from 6 to 12 and s from 1.1 to 2 were tried against the definition, over the presets and 40 gradients at random. s
is best from 1.4 to 1.6 whatever q is. A smaller s is steadier but its stops are sharper points, and at 1 they're
cones. A larger q is a little nearer the definition and needs more directions.
