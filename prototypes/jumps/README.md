# Curves with a color on each side, for the models that have no grid

The freeform-gradient() editor's models are held at points. The diffusion editor's curves have a color on each side, so
the gradient jumps across them, which no sheet through points does. This asks whether those models can have such curves.

    python3 prototypes/jumps/measure.py [output directory]     needs NumPy; takes 20 seconds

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

Two curves that cross ask for four colors at one point, one on each side of each, and the jumps don't give that. What's
left for the sheet then jumps along each curve at the crossing, and a sheet held to that swings far past the colors.
That's most of the 3.28 above. A term for each crossing, that goes around it from one color to the next, would take
it out. It hasn't been tried.
