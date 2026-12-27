# Curves with a color on each side, for the models that have no grid

The freeform-gradient() editor's models are held at points. The diffusion editor's curves have a color on each side, so
the gradient jumps across them, which no sheet through points does. This asks whether those models can have such curves.

    python3 prototypes/jumps/measure.py [output directory]       the models; needs NumPy, takes 20 seconds
    python3 prototypes/jumps/crossings.py [output directory]     where curves cross
    python3 prototypes/jumps/slopes.py [output directory]        a slope that changes across a curve
    python3 prototypes/jumps/bending.py [output directory]       the same, with what it costs to bend

It takes the curves from the diffusion editor's own presets, and draws each with the thin plate spline, the weighted
average and the shadowed average.

## The jump

The angle a curve takes up as seen from a point, as a part of a whole turn, is a half on one side of the curve and
minus a half on the other. It's that much everywhere along the curve, smooth and harmonic everywhere else, and fades
from one side to the other around an open end. For a closed curve it's 1 inside and 0 outside. For a curve of straight
pieces it's a sum of arctangents.

**A sheet** is then each curve's angle times the difference between its colors, plus an ordinary sheet through places
along the curves, held to what's left: the middle of the two colors, less the angles there.

**An average** has a share for each curve, divided between its two colors by a half and the angle, less what the angle
is on the curve itself near there. So it's still a mix of the curves' colors everywhere.

## What it found

In December 2026, for the 13 presets, with a place every 4% of the box's shorter side:

- Just beside the curves the colors are typically (the median) within 0.004 of the right ones, in components from 0 to 1.
- At worst they're 0.019 off, but for two presets where curves meet or come close: 0.068 for Sunset, and 0.054 for the
  figure from Orzan et al.
- The averages never go past 0 to 1. The spline does: by 3.28 for Overlapping shapes, 1.43 for A leaf, 0.79 for Rings,
  0.29 for Flat and smooth, and at most 0.04 for the rest.
- A place at a joint between two pieces is no good: the next piece's angle there is noise. The places are kept 2% of a
  piece away from its ends.
- The weighted average shows the places as dots, which measuring the distance to a short stretch of the curve in place
  of a point takes care of in the editor. Colors leak through closed curves. The shadowed average has neither trouble.

## Where curves cross

Two curves that cross ask for four colors at one point, one between each two ways out of it. The jumps leave the sheet to
be a different color along each way, and it can't be all of them at the crossing, so it swings near there.

So each crossing has a term of its own. For each way out, it takes what's asked of the sheet there, less the mean of
those, and goes around the crossing from one to the next, by the angle. It eases in and out of each, and fades out with
distance, to a half at 0.3 of the box's shorter side. The sheet is then held to one color all around the crossing.

Beside the curves within 0.05 of a crossing, in December 2026, with the thin plate spline: the typical miss and the worst,
and how far past 0 to 1 it goes anywhere.

|                                  | Without             | With                |
|----------------------------------|---------------------|---------------------|
| Two lines, square                | 0.063, 0.392, 0.19  | 0.001, 0.010, 0     |
| Two lines, 28° apart             | 0.082, 0.778, 2.51  | 0.002, 0.066, 0     |
| One that ends on another         | 0.056, 0.385, 2.63  | 0.003, 0.025, 0.03  |
| Three lines through a point      | 0.144, 1.382, 1.05  | 0.001, 0.024, 0     |
| Overlapping shapes, the preset   | 0.075, 0.931, 3.28  | 0.002, 0.015, 2.86  |

- Going straight from one way to the next, with no ease, misses by more, and has creases where a curve ends or bends away.
- With no fade it does as well, but for the two lines 28° apart, which go past by 0.33.
- A place right on another curve could be on either side of it, so those are left out. In Overlapping shapes a curve ends
  on another, and that alone was 3.28 in place of 2.47.
- It isn't done for a curve that crosses itself.

## A slope that carries on through a curve

Overlapping shapes still goes far past, and A leaf and Rings do with nothing crossing. All of it is away from the
curves, in the box's corners. The biharmonic grid stays close to the colors with the same curves, whether they're flat or
free. It's torn along them, so its slope can be different on either side, and the sheet's can't: a slope inside a closed
curve carries on outside.

`slopes.py` gives each place a kink, that lets the slope change there at a cost that's only a stand-in for how much a
kinked sheet bends. At best A leaf goes past by 0.87 in place of 1.43 and Overlapping shapes by 1.77 in place of 2.86, and
it misses beside the curves by more.

## A sheet that's torn along the curves

`bending.py` uses the real cost. The sheet is torn along each curve, and each place's stretch of it has a fold: the
surface that has a slope that changes by one amount across that stretch, and pushes nowhere. How much of each comes from
the bending of the whole being least, which is that no moment is left along any curve, as at the edge of a sheet of
paper. They're solved for along with the sheet, and a straight piece's part is two logarithms and an arctangent.

How far past 0 to 1 the thin plate spline goes, in December 2026:

|                                    | Whole | Torn |
|------------------------------------|-------|------|
| Overlapping shapes                 | 2.86  | 0.54 |
| A leaf                             | 1.26  | 0    |
| Rings                              | 0.78  | 0    |
| Flat and smooth                    | 0.28  | 0.16 |
| One that ends on another           | 0.03  | 0.08 |

The rest are at most 0.04 both ways. It misses beside the curves by no more than before.

- What's inside a closed curve no longer tilts what's outside, so there's no need for a sheet for each region.
- The moment has to be held to 0 at the middle of each stretch. What the others make there is large and nearly cancels, and
  anywhere else it cancels less the closer the places are: at one every 1% the shaded sphere went past by 1.06.
- A sharp corner needs a place just to either side of it. Without, A leaf goes past by 0.25 with a place every 4%, and
  by 0.02 with one every 2%. The table has them both ways.
- Cutting the stretches where curves cross as well makes no difference.
- The jumps' and crossings' own moments are left out. At a crossing they have no limit, and with them in, two lines 28° apart
  went past by 114.
- How much a bend one way takes from one the other way, Poisson's ratio, makes little difference below 0.5. At 1 it would
  be a membrane.
- The editor adds the thin plate spline's folds to the series and the bounded spline too, where they aren't quite the best
  ones. The series' box has flat edges, which the folds don't: it goes past by 0.15 outside the shaded sphere, where it was 0.
