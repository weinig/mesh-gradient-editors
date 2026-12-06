# Natural neighbors

`../tension-spline` ends with three things to want of a gradient from stops and no way that has all three: that it
stays within the stops' colors, that editing the stops doesn't jolt it, and that nothing is in it but the stops.
Natural neighbor interpolation (Sibson 1981) is the usual answer to the first with no number to choose, so this
asks whether it has the rest.

    python3 prototypes/natural/natural.py                     no browser: it runs in JavaScriptCore's shell
    python3 prototypes/natural/natural.py --image out.png     three presets, beside the spline in tension

## What it is

Every stop owns the part of the plane nearer it than any other stop, its cell. Put a new stop at a place and it
takes a cell of its own out of the others'. The place's color is the stops' colors, each in proportion to how much
of its cell the new one took. So it's an average of the stops near the place, and the stop's own color at a stop.

`natural.py` works the cells out on a raster, as Park et al.'s discrete Sibson interpolation (2006) does. Cells at
the outside of the stops go on forever, so the raster has to end somewhere: at the box, or at the box and as much
again on every side.

## What it found

In December 2026, in a color's components from 0 to 1.

**It never goes past the stops' colors,** in any preset, as it can't.

**Two stops brought together become one.** "Six stops", its second stop moved toward its first and given its
color: how far the gradient is from the one without the second stop.

| Share of the way apart | Natural neighbors | Spline in tension, each stop's own, 5, disc 5% |
|---|---|---|
| 1 | 0.415 | 0.471 |
| 0.2 | 0.111 | 0.191 |
| 0.05 | 0.027 | 0.305 |
| 0.01 | 0.006 | 0.397 |

**A stop added where the gradient already has its color changes it as much as the spline's does, and more.** For
150 gradients of 3 to 12 scattered stops and a place each, in 1 of 2, 9 of 10 and at worst, apart by whether the
new stop is then some stop's nearest:

| | It is | It isn't |
|---|---|---|
| Natural neighbors, in the box | 0.055, 0.103, 0.378 | 0.118, 0.189, 0.306 |
| The box and as much again each side | 0.069, 0.165, 0.284 | 0.195, 0.329, 0.464 |
| Spline in tension, each stop's own, 5, disc 5% | 0.044, 0.103, 0.228 | 0.010, 0.015, 0.023 |

**Where the raster ends is most of the picture.** How far the gradient in the box is from the one with as much
again each side, and from the spline in tension:

| Preset | As much again each side | Spline in tension |
|---|---|---|
| Four stops | 0.166 | 0.261 |
| Three stops | 0.149 | 0.151 |
| Six stops | 0.099 | 0.157 |
| Scattered sunset | 0.482 | 0.264 |
| Two stops close together | 0.385 | 0.355 |
| Black and white stops | 0.533 | 0.318 |
| Stops on a line | 0.365 | 0.286 |
| Stops in one corner | 0.166 | 0.315 |
| Spread | 0.126 | 0.181 |
| Stops just outside the box | 0.310 | 0.258 |
| Thin box | 0.215 | 0.234 |
| Finch et al., Figure 8: two points make a ramp | 0.084 | 0.212 |

Cells half the size change it by 0.002 to 0.013, so the raster itself isn't what these are measuring.

**Every stop is a point like a cone's.** A step either side of a stop, the gradient changes by the same amount
with the same sign: nothing cancels, at 2% of the way to the nearest stop or at 1%. The picture shows it, with
creases running out from the stops where a cell is cut off by the raster's end, and two close stops as a wedge
across the whole box.

- **It has the first of the three, and half of the second.** Within the stops' colors always, and stops merge
  into one with no jump, which each stop's own tension can't do. But a stop that agrees with the gradient still
  moves it, by 0.05 to 0.12 for half: its cell is taken from its neighbors whatever its color.
- **It hasn't the third.** Between stops the cells are the stops' alone. Past the outermost stops they're whatever
  the raster's end makes them, and that's where most of a box is when its stops are few. A gradient for a box
  would have to say what's past the stops: the box's sides, mirrors in them, or stops at infinity.
- **And it looks like what it is:** flat-sided, pointed at the stops, creased. Sibson's smoother kind fits a slope
  at each stop and blends them, which rounds the points and can then go past the stops' colors.

So natural neighbors isn't the way with all three either. What it adds to the table is that merging without a
jump and staying within the colors can go together; what it costs is smoothness and a rule for the outside.

## What it doesn't cover

The exact cells, from a Delaunay triangulation, which the raster only stands in for. Mirrored stops, which would
give the outside a rule in the box's terms. Sibson's C¹ interpolant and Farin's, and Laplace (non-Sibsonian)
weights. Colors with alpha, and spaces other than srgb.
