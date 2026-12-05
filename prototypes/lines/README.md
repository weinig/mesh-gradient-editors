# A line that holds colors, in the cosine series

`../series` writes the biharmonic model down for stops. This asks what a line takes: one that holds a color along
it, running from one end's to the other's, as the points and lines editor's lines do, but holding the color alone
and not the slope across it.

    python3 prototypes/lines/lines.py                     needs NumPy and SciPy; takes five minutes
    python3 prototypes/lines/lines.py --size 96           a smaller table of cosines, and seconds
    python3 prototypes/lines/lines.py --image out.png     and Pillow, for a picture

## Two ways

**A row of stops.** The line is stops along it, each with the line's color there. Nothing new: `../series` as it is.

**A pull spread along the line.** A stop's pull is at a point. A line's is spread along it, as much per length as a
density says, and the density is what's solved for. With the line cut into segments and the density a straight
ramp across each, a segment's cosines have a closed form: the product of the two cosines is half the cosine of a
sum and of a difference, each of which changes evenly along the segment, and a ramp times a cosine integrates to
sines and cosines of the segment's ends. The unknowns are a density at each segment's end. They're solved so that
the gradient has the line's color at those ends, with the stops' weights and the constant as before. This is the
boundary element method, in the box.

## What it found

In December 2026, for a line across the middle of a box 1.5 by 1 and a stop in each of two corners, with 256 × 256
cosines, in a color's components from 0 to 1. "Changed" is how far the gradient is, anywhere in the box, from the
row above's; "off the line" is how far it is from the line's color along the line, between the places it's held.

Evenly spaced:

| Segments | Changed | Off the line | Largest density | | Stops | Changed | Off the line |
|---|---|---|---|---|---|---|---|
| 4 | 0.0342 | 0.0106 | 135 | | 5 | 0.0284 | 0.0058 |
| 8 | 0.0114 | 0.0036 | 329 | | 9 | 0.0061 | 0.0018 |
| 16 | 0.0057 | 0.0013 | 856 | | 17 | 0.0028 | 0.0007 |
| 32 | 0.0029 | 0.0004 | 2,319 | | 33 | 0.0017 | 0.0002 |
| 64 | 0.0015 | 0.0002 | 6,440 | | 65 | 0.0009 | 0.0001 |

Closer together toward the line's ends:

| Segments | Changed | Off the line | Largest density | | Stops | Changed | Off the line |
|---|---|---|---|---|---|---|---|
| 4 | 0.0417 | 0.0091 | 214 | | 5 | 0.0252 | 0.0082 |
| 8 | 0.0101 | 0.0014 | 1,309 | | 9 | 0.0081 | 0.0012 |
| 16 | 0.0025 | 0.0002 | 9,730 | | 17 | 0.0016 | 0.0002 |

- **All four settle on the same gradient.** The finest of each are within 0.0009 of one another.
- **The spread pull is no better than a row of stops.** For the same number of unknowns the stops change less from
  one doubling to the next, and are nearer the line's color between them. Evenly spaced, both halve what's left with
  each doubling: first order.
- **The reason is the line's ends.** The density there grows without limit as the segments get shorter, from 54
  with one segment to 6,440 with 64. What holds a thin plate along a line pulls ever harder toward the line's ends,
  and ramps can't follow that; nor can evenly spaced stops.
- **Spacing them closer toward the ends helps both.** 17 stops spaced that way change the gradient by 0.0016, under
  half a step of 8-bit color, where 17 evenly spaced change it by 0.0028 and 33 by 0.0017.
- **The system gets harder to solve as it grows,** its condition number about ten times for each doubling of even
  segments, and sixty or more for those closer at the ends: 9 × 10⁷ at 16. In double precision that's fine at these
  sizes.
- **A line still fits a small table.** The 64 segments' gradient from 32 × 32 cosines is within 0.0003 of all of
  them, and from 64 × 64 within 0.0001.

So for a line that holds a color, in the series: a row of stops, about 17 for a line this long, closer together
toward its ends. The closed form for a segment works, and isn't needed.

## What it doesn't cover

A line that also holds the slope across it flat, as the editor's band does: that's a second density, of pairs of
opposite pulls. A line with a different color each side, whose jump a cosine series is slow to draw. Curved lines,
which a row of stops takes as they are. Lines that cross or end on one another. Densities that have the ends'
growth built in, which is what would beat first order.
