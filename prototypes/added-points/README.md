# The plate within the stops' colors, as a spline with added points

`../obstacle` found the one gradient with all three things wanted of it: within the stops' colors, steady as the
stops are edited, and nothing in it but the stops. What it cost was a solve over the whole picture with bounds,
hundreds to thousands of steps of it, where the spline is a sum per pixel after one small solve.

Where the bounded sheet lies against its floor or ceiling it's as if there were more stops there, each holding the
sheet at the bound and allowed to push one way only. So the bounded gradient may be the ordinary spline's sum with
some centers added. This asks how many, and whether what `../obstacle` found survives.

    python3 prototypes/added-points/added.py                   no browser: it runs in JavaScriptCore's shell
    python3 prototypes/added-points/added.py --image out.png   presets: cut off and within, with the points marked

## How it's found

Component by component, with the spline's own kernel: the thin plate's with a plane, or the spline in tension's
with a constant, one tension for every stop.

1. Fit the spline through the stops and whatever points are held so far.
2. Drop any held point whose weight pulls the sheet toward its bound: the sheet would stay within without it.
3. Else look at the sheet at a grid of places over the box, 32 to the box's shorter side. Where it's more than a
   tolerance past the range, hold the place that's furthest past among its neighbors at the bound it's past.
4. Until nothing is dropped or added.

Stops closer together than the grid get places of their own to look at: rings around each, from a quarter of the
way to its nearest stop and doubling out to the grid's spacing. Without them what's wrong between two close stops
is narrower than the grid and isn't seen.

## What it found

In December 2026, in a color's components from 0 to 1.

**A few dozen points, and it always finishes.** Points added over all three components, then the rounds, then how
far past the stops it still is between the places looked at; for a tolerance of 0.01 and of 0.002. Tension is in
the stops' scale: 1 over the furthest stop's distance from the middle of them.

| Preset | Thin plate, past | 0.01 | 0.002 | Tension 1, past | 0.01 | 0.002 | Tension 3, past | 0.002 |
|---|---|---|---|---|---|---|---|---|
| Four stops | 0.351 | 20, 7, 0.009 | 33, 8, 0.003 | 0.159 | 14, 4, 0.009 | 23, 8, 0.002 | 0.026 | 8, 6, 0.003 |
| Three stops | 0.484 | 16, 8, 0.009 | 25, 12, 0.003 | 0.125 | 10, 4, 0.010 | 17, 8, 0.002 | 0.014 | 4, 6, 0.002 |
| Six stops | 0.202 | 16, 4, 0.010 | 29, 8, 0.003 | 0.136 | 12, 4, 0.010 | 23, 8, 0.003 | 0.041 | 12, 6, 0.002 |
| Scattered sunset | 0.167 | 12, 8, 0.016 | 21, 10, 0.016 | 0.104 | 11, 5, 0.014 | 16, 6, 0.014 | 0.042 | 11, 5, 0.003 |
| Two stops close together | 10.121 | 10, 6, 0.014 | 14, 10, 0.012 | 0.494 | 6, 6, 0.013 | 8, 9, 0.012 | 0.190 | 4, 4, 0.013 |
| Black and white stops | 0.683 | 20, 8, 0.011 | 33, 11, 0.005 | 0.430 | 18, 8, 0.011 | 31, 11, 0.005 | 0.185 | 19, 10, 0.005 |
| Stops on a line | | | | 0.169 | 8, 5, 0.010 | 14, 11, 0.003 | 0.058 | 9, 6, 0.003 |
| Stops in one corner | 2.027 | 26, 12, 0.014 | 35, 13, 0.007 | 0.172 | 11, 6, 0.010 | 18, 10, 0.007 | 0.016 | 2, 2, 0.007 |
| Spread | 0.443 | 38, 9, 0.010 | 54, 14, 0.003 | 0.167 | 12, 4, 0.010 | 32, 8, 0.002 | 0.018 | 8, 5, 0.004 |
| Stops just outside the box | 0.483 | 13, 6, 0.011 | 19, 9, 0.009 | 0.240 | 12, 5, 0.011 | 20, 10, 0.006 | 0.070 | 8, 6, 0.003 |
| Thin box | 1.085 | 14, 7, 0.010 | 21, 12, 0.003 | 0.243 | 10, 4, 0.009 | 17, 9, 0.002 | 0.050 | 10, 6, 0.002 |
| Finch et al., Figure 8 | | | | 0.026 | 2, 6, 0.005 | 5, 7, 0.002 | 0.001 | 0, 1, 0.001 |

The thin plate has no answer for stops on a line. No solve failed and none was left unfinished, here or in any of
the measures below: 2 to 14 rounds, each a solve the size of the stops and the points. A preset's three
components take 2 to 19 milliseconds in JavaScriptCore's shell, 6 for the middle one. The grid solve in
`../obstacle` didn't finish for "Stops on a line", and its table of cosines took thousands of steps.

The points are few because they don't fill the part of the box that's at a bound. In the picture they're a
scatter, many of them at the box's edges and near stops, and the sheet between them is flat enough to pass.

**A finer grid adds little.** Tension 1, within 0.002: the points, and how far from the gradient at 64.

| Preset | 16 to the side | 32 | 64 |
|---|---|---|---|
| Four stops | 18, 0.010 | 23, 0.005 | 24 |
| Six stops | 19, 0.009 | 23, 0.006 | 23 |
| Two stops close together | 8, 0.012 | 8, 0.010 | 12 |
| Stops in one corner | 11, 0.011 | 18, 0.010 | 19 |

**A stop added where the gradient already has its color changes it by about the tolerance.** In 1 of 2, 9 of 10
and at worst over 40 gradients of 3 to 10 scattered stops, with the tension in the box's scale:

| | No bounds | Cut off after | Within 0.01 | Within 0.002 |
|---|---|---|---|---|
| Thin plate | 0 | 0.053, 0.340, 0.862 | 0.009, 0.025, 0.033 | 0.003, 0.007, 0.015 |
| Tension 1 | 0 | 0.010, 0.174, 0.675 | 0.007, 0.015, 0.025 | 0.002, 0.006, 0.010 |
| Tension 3 | 0 | 0, 0.100, 0.301 | 0.004, 0.012, 0.033 | 0.002, 0.005, 0.007 |

It isn't nothing, as it is on paper: the bounds are held at some places and to a tolerance, and a new stop changes
which. For half of them it shrinks with the tolerance; the worst doesn't, and is the grid's, as the next section
finds. Before the rings around close stops it was 0.12 at worst whatever the tolerance.

**The tension has to be in a scale a stop can't move.** With the tension in the stops' scale, the same measure
within 0.002 is 0.005, 0.016, 0.026 at tension 1 and 0.007, 0.024, 0.080 at tension 3: a stop that lands outside
the others moves their middle and their furthest, and so the tension. The thin plate has no scale to move.

**Two stops brought together become one.** "Six stops", its second stop moved toward its first and given its
color: how far the gradient is from the one without it.

| Share of the way apart | Thin plate | Within | Tension 1 | Within | Tension 3 | Within |
|---|---|---|---|---|---|---|
| 1 | 0.401 | 0.431 | 0.414 | 0.434 | 0.428 | 0.443 |
| 0.2 | 0.096 | 0.090 | 0.088 | 0.089 | 0.083 | 0.093 |
| 0.05 | 0.045 | 0.021 | 0.035 | 0.021 | 0.024 | 0.023 |
| 0.01 | 0.027 | 0.007 | 0.018 | 0.007 | 0.010 | 0.006 |
| 0.001 | 0.018 | 0.004 | 0.012 | 0.003 | 0.005 | 0.003 |

With its own color, from 0.01 of the way apart to 0.001 the bounded gradient moves 0.18 to 0.22 where the plain
splines move 15 to 25: two colors at nearly one place is a cliff either way, but within the range it's a cliff
between two colors and not a spike.

**The box is in the thin plate's and nearly out of the spline in tension's.** The box is where the bounds are
held. How far the gradient in the box is from the one with bounds held in a box as much again each side, within
0.002, and the points that one adds:

| Preset | Thin plate | Tension 1 | Tension 3 |
|---|---|---|---|
| Four stops | 0.093, 64 | 0.007, 26 | 0.000, 8 |
| Three stops | 0.076, 60 | 0.007, 22 | 0.000, 4 |
| Six stops | 0.023, 49 | 0.004, 25 | 0.000, 12 |
| Scattered sunset | 0.192, 57 | 0.054, 35 | 0.004, 11 |
| Two stops close together | 0.036, 20 | 0.000, 8 | 0.000, 4 |
| Black and white stops | 0.012, 49 | 0.009, 36 | 0.001, 20 |
| Stops on a line | | 0.010, 19 | 0.000, 9 |
| Stops in one corner | 0.193, 63 | 0.004, 18 | 0.000, 2 |
| Spread | 0.020, 74 | 0.005, 27 | 0.000, 8 |
| Stops just outside the box | 0.089, 53 | 0.034, 28 | 0.002, 9 |
| Thin box | 0.131, 42 | 0.014, 19 | 0.005, 9 |
| Finch et al., Figure 8 | | 0.000, 5 | 0.000, 0 |

The thin plate grows without limit away from its stops, so wherever the bounds stop being held it leaves them,
and what's held outside the box bends what's inside. In tension the sheet goes level far away by itself. With a
tension of 3 the box is out of the gradient to 0.005; with 1, to 0.01 for most and 0.05 for two.

**How it looks.** The thin plate within is `../obstacle`'s picture: the plate with its colors turned down to the
stops'. Tension 1 within is close to it where the stops fill the box, and goes toward the stops' average where
they don't: "Stops in one corner" fades to a grey green across the box where the thin plate carries the corner's
last color the whole way. "Two stops close together" is the black lobe and the white one either way.

## Where the points are held

Held at a grid's places, the answer is the grid's as much as the stops'. `slide.py` asks whether holding the
sheet where it peaks, not at the nearest place, does away with that.

    python3 prototypes/added-points/slide.py           the two ways side by side
    python3 prototypes/added-points/slide.py --rate    how fast each closes on its own answer

**A held point can't be moved to the peak beside it.** The first try walked every held point uphill each round.
It never finished: a point moved to the peak next to it lets go of the peak it was holding, which comes back, and
the two change places for as long as it's let run: 400 rounds, and still 0.04 to 4 past the stops.

**Held where the sheet was furthest past, and left there, it finishes and is within the tolerance everywhere.** A
place of the grid's that's past the range is walked uphill before it's held, and once nothing is past it looks
again at a grid twice as fine. Then between places it's 0.002 past for a tolerance of 0.002 and 0.0005 for 0.0005,
where at a grid's places it was up to 0.016. It takes more points for it, 16 to 102 at tension 1, and 12
milliseconds for the middle preset where the grid's places take 5.

**But the answer doesn't settle any faster, and a stop that agrees moves it more.** Tension 1.

| | At the grid's places | Where the sheet peaks |
|---|---|---|
| From a grid of 32 to one of 64 | 0.002 to 0.010 | 0 to 0.023 |
| From within 0.002 to within 0.0005 | | 0.003 to 0.015 |
| A stop that agrees, within 0.002: 1 of 2, 9 of 10, worst | 0.002, 0.006, 0.010 | 0.006, 0.015, 0.034 |
| The same, within 0.0005 | 0.001, 0.006, 0.010 | 0.004, 0.013, 0.043 |

Bounds held at a grid's places are a problem of their own with one answer, whatever order the points are found
in, and a stop that agrees leaves the same places to be held: with a tolerance of 0.00002, for half the gradients
it moves nothing at all. Held where the sheet happened to peak, the points are the solve's history, and another
stop is another history.

**Each way closes on its answer slowly.** At the grid's places, within 0.0002: how far the gradient is from the
one at a grid twice as fine. Where the sheet peaks: from the one at a quarter of the tolerance.

| Preset | 16 to 32 | 32 to 64 | 64 to 128 | Points at 128 | 0.002 to 0.0005 | 0.0005 to 0.000125 | Points |
|---|---|---|---|---|---|---|---|
| Four stops | 0.007 | 0.005 | 0.002 | 56 | 0.004 | 0.002 | 62 |
| Six stops | 0.006 | 0.003 | 0.002 | 52 | 0.005 | 0.002 | 57 |
| Two stops close together | 0.018 | 0.007 | 0.003 | 21 | 0.017 | 0.001 | 78 |
| Stops in one corner | 0.013 | 0.011 | 0.005 | 38 | 0.006 | 0.002 | 55 |
| Black and white stops | 0.015 | 0.005 | 0.005 | 70 | | | |

About half for each doubling of the grid, and half for each quarter of the tolerance. Where the sheet lies
against a bound over a patch, points stand in for the patch, and a few dozen stand in for it roughly. Two
renderers that hold the bounds differently would agree to about 0.005, 1 in 255, at a grid of 64 or a tolerance
of 0.0005, and not to much better for any work worth doing.

**What's left of a stop that agrees is the grid's too.** At the grid's places the worst case stays 0.010 at every
tolerance with the rings, and 0.11 without them: between places the sheet is a little past the range, a stop put
there takes the color that's drawn, and the stop itself takes its nearest place from the grid.

**A stop dragged doesn't jump.** "Six stops", its second stop round a small circle in 240 steps: the gradient
moves 0.007 to 0.008 in a step at most, either way, where with no bounds it moves 0.003, and no step is more than
0.004 beyond the steps either side of it.

So the grid's places are the better of the two: one answer, less work, and steadier under a stop that agrees. What
they give up is 0.002 to 0.016 past the range between places, which is small enough to cut off.

## Bounds as the stops' hull

Component by component the bounds are a box in the color's space, and the box has corners no stop is near: red,
green and blue stops allow white, black and yellow. `hull.py` keeps the gradient within the convex hull of the
stops' colors instead, where every color is a mix of the stops'.

    python3 prototypes/added-points/hull.py                   the measures
    python3 prototypes/added-points/hull.py --image out.png   component by component beside within the hull

The hull's faces are found by trying every three of the colors. Colors all in a plane have a polygon's edges, and
all on a line the two ends: the spline never leaves the plane or the line by itself. A place is then held at a
face: the color there is on it, and the added point's weight is some amount of the face's normal, with the sign
that pushes inward. The three components are one solve, with a row and an unknown for each place held at a face.
A place can be held at two or three faces, where the gradient is on an edge or at a corner of the hull. The rest
is `added.py`'s: the same places, the same adding and dropping.

**Component by component the gradient is well outside the hull.** At a grid of 32, within 0.002, the tension in
the stops' scale. How far outside the hull the component-by-component gradient is; then within the hull, the
places held, the rounds, and how far it is from the component-by-component gradient.

| Preset | Hull | Thin plate: outside | Held, rounds | Apart | Tension 1: outside | Held, rounds | Apart |
|---|---|---|---|---|---|---|---|
| Four stops | 4 faces | 0.062 | 49, 21 | 0.169 | 0.033 | 39, 21 | 0.098 |
| Three stops | 3 edges | 0.161 | 30, 20 | 0.150 | 0.064 | 21, 19 | 0.063 |
| Six stops | 8 faces | 0.097 | 60, 20 | 0.097 | 0.075 | 51, 18 | 0.077 |
| Scattered sunset | 8 faces | 0.066 | 41, 24 | 0.107 | 0.056 | 37, 17 | 0.065 |
| Two stops close together | 2 ends | 0.021 | 16, 11 | 0.004 | 0.021 | 10, 9 | 0.004 |
| Black and white stops | 2 ends | 0.009 | 39, 14 | 0.003 | 0.009 | 35, 13 | 0.002 |
| Stops on a line | 4 faces | | | | 0.049 | 34, 24 | 0.048 |
| Stops in one corner | 4 faces | 0.064 | 29, 35 | 0.068 | 0.032 | 21, 19 | 0.060 |
| Spread | 2 ends | 0.004 | 25, 14 | 0.005 | 0.004 | 26, 8 | 0.004 |
| Stops just outside the box | 6 faces | 0.196 | 36, 23 | 0.185 | 0.141 | 39, 22 | 0.136 |
| Thin box | 4 faces | 0.275 | 55, 20 | 0.310 | 0.137 | 49, 19 | 0.154 |

With colors on a line the two are the same thing, and agree to the tolerance. Otherwise the component-by-component
gradient is 0.03 to 0.28 outside the hull, and the two gradients are 0.05 to 0.31 apart. Every solve finished, in
8 to 35 rounds, with 10 to 60 places held and at most 71 holds. Within the hull it's 0.002 to 0.006 outside between
the places, and 0.009 and 0.021 for the two presets `added.py` leaves so.

**It costs two to five times the solve.** 1 to 51 milliseconds here for a preset where component by component is
1 to 12: about twice the places, and one system three times the size where there were three. Over 40 gradients
of 3 to 10 stops with random colors, 11 to 109 holds and at most 136 milliseconds.

**The colors' axes are out of it.** The same colors given along other axes, grey, red against green and blue
against yellow, are the same hull turned, and the gradient within it is the same to six places. Component by
component the ranges are along the new axes and the gradient moves 0.065 to 0.148 for the presets whose colors
aren't on a line. So is any other mix of the components: the hull's gradient is the same in every space that's a
matrix away from another, as the spline with no bounds is.

**A stop that agrees moves it about twice as much, and less as the tolerance shrinks.** In 1 of 2, 9 of 10 and at
worst over 40 gradients, the tension in the box's scale:

| | Component by component, within 0.002 | Within the hull, 0.002 | Within the hull, 0.0002 |
|---|---|---|---|
| Thin plate | 0.003, 0.007, 0.015 | 0.006, 0.013, 0.033 | |
| Tension 1 | 0.002, 0.006, 0.010 | 0.004, 0.013, 0.021 | 0.001, 0.005, 0.008 |
| Tension 3 | 0.002, 0.005, 0.007 | 0.004, 0.009, 0.014 | |

The new stop's color can be up to the tolerance outside the hull, which then grows; bringing it onto the hull
first made no difference to the worst. Unlike component by component, the worst case here does shrink with the
tolerance.

**Two stops brought together become one,** as before: 0.43 to 0.45 apart at the whole way, 0.02 at a twentieth,
0.003 to 0.006 at a thousandth. With its own color, from 0.01 of the way apart to 0.001 it moves 0.37 to 0.39,
where component by component it's 0.18 to 0.22.

**The grid is in it as much.** Tension 1, from the gradient at 64: 0.009 to 0.020 at 16, 0.007 to 0.032 at 32.

**How it looks.** The same picture a little quieter. Component by component, "Four stops" has a cyan in its
bottom corner brighter than its cyan stop and "Three stops" a yellow past its yellow; within the hull the corners
hold the stops' colors or a mix of them. Where the stops fill the box the two are hard to tell apart.

What the hull gives that the box of ranges doesn't:

- **Two stops make a gradient between two colors,** in any space: every color is on the line between them.
- **A premultiplied color stays under its alpha, and a color in a gamut that's convex in the space stays in it:**
  each is a convex set with the stops in it, so the hull is inside. `hull.py` is in three components and ran
  neither; the editor's hull is in four.
- **Nothing depends on which axes the space has.**

## The definition, measured

`docs/freeform.md` writes the candidate down: the hull in four components, the tension 1 over the box's shorter
side. `definition.py` takes the editor's own solve out of `editor.js` and measures that. The figures here are with
the places the editor had then; the next section changes them.

    python3 prototypes/added-points/definition.py

**The presets.** Places held, rounds, and milliseconds here:

| Tension | Places | Rounds | Milliseconds | Outside the hull between places |
|---|---|---|---|---|
| 1 | 11 to 68 | 7 to 43 | 1 to 24 | 0.001 to 0.005, and 0.009 and 0.021 for two |
| 2 | 8 to 59 | 6 to 44 | 1 to 19 | the same |
| 3 | 6 to 49 | 5 to 37 | 1 to 10 | the same |

**The box.** How far the gradient moves if the hull is held in a box as much again each side:

| Preset | No tension | 1 | 2 | 3 |
|---|---|---|---|---|
| Four stops | 0.027 | 0.009 | 0.005 | 0.004 |
| Three stops | 0.048 | 0.008 | 0.005 | 0.004 |
| Six stops | 0.009 | 0.004 | 0.004 | 0.002 |
| Scattered sunset | 0.090 | 0.021 | 0.016 | 0.010 |
| Two stops close together | 0.035 | 0.006 | 0.000 | 0.000 |
| Black and white stops | 0.010 | 0.008 | 0.008 | 0.003 |
| Stops on a line | | 0.018 | 0.007 | 0.008 |
| Stops in one corner | 0.178 | 0.057 | 0.012 | 0.014 |
| Spread | 0.019 | 0.003 | 0.002 | 0.001 |
| Stops just outside the box | 0.075 | 0.051 | 0.033 | 0.034 |
| Thin box | 0.023 | 0.009 | 0.005 | 0.003 |
| Finch et al., Figure 8 | | 0.007 | 0.001 | 0.000 |

A tension of 1 takes most of the box out and leaves 0.05 for two presets; 2 leaves 0.03 for one, whose stops are
outside the box, where a larger box holds the hull around them and a smaller can't.

**A stop that agrees, and alpha.** Over 40 gradients of 3 to 10 stops: in 1 of 2, 9 of 10, and at worst.

| | By component | Within the hull | Over its alpha: by component | Within the hull |
|---|---|---|---|---|
| Opaque, tension 1 | 0.002, 0.006, 0.010 | 0.004, 0.010, 0.012 | | |
| Opaque, 2 | 0.002, 0.006, 0.007 | 0.003, 0.009, 0.014 | | |
| Opaque, 3 | 0.002, 0.005, 0.006 | 0.003, 0.007, 0.012 | | |
| With alpha, 1 | 0.002, 0.004, 0.005 | 0.005, 0.016, 0.038 | 0.325 | 0.004 |
| With alpha, 2 | 0.002, 0.005, 0.005 | 0.005, 0.021, 0.069 | 0.318 | 0.006 |
| With alpha, 3 | 0.001, 0.004, 0.005 | 0.006, 0.019, 0.039 | 0.308 | 0.004 |

Component by component a premultiplied color is a third over its alpha; within the hull it isn't. In four
components the hull has up to 28 faces and takes up to 186 holds and 115 milliseconds, and a stop that agrees
moves it three times what it does opaque.

**The rounds it's given matter.** The editor stopped at 60 rounds and 160 holds. At that, 1 of the 40 opaque
gradients and 6 or 7 of the 40 with alpha weren't finished: a stop that agrees then moved one by 0.33, and one was
0.065 over its alpha. With five times the room every one finishes. The editor now stops at 200 and 240, where one
with alpha at a tension of 2 is left unfinished.

**A stop dragged shows the holds changing.** "Six stops", its second stop round a circle of 0.08 in 240 steps:
the most the gradient moves in a step.

| Tension | No bounds | By component | Within the hull |
|---|---|---|---|
| 1 | 0.003 | 0.004 | 0.010 |
| 2 | 0.003 | 0.005 | 0.013 |
| 3 | 0.003 | 0.006 | 0.012 |

Half the steps are 0.002 to 0.003 whichever it is. The largest within the hull are 2 or 3 of 255.

**Which of it is the tolerance and which the grid.** Tension 1, with room to finish:
`definition.py --tolerance 0.0005 --grid 64`. A stop that agrees, at worst over the 40; then the dragged stop's
largest step.

| Tolerance, grid | Agrees: opaque | With alpha | Dragged: by component | Within the hull | Holds, milliseconds at most, with alpha |
|---|---|---|---|---|---|
| 0.002, 32 | 0.012 | 0.035 | 0.0041 | 0.0102 | 186, 94 |
| 0.0005, 32 | 0.009 | 0.024 | 0.0030 | 0.0097 | 274, 763 |
| 0.000125, 32 | 0.009 | 0.012 | 0.0026 | 0.0097 | 378, 593 |
| 0.0005, 64 | 0.008 | 0.013 | 0.0027 | 0.0066 | 320, 1,695 |

- **A stop that agrees is the tolerance's, down to what the grid leaves:** with alpha it falls by a third for each
  quarter of the tolerance, and opaque it stops at 0.009, as it did component by component.
- **The dragged stop's step within the hull is the grid's.** A sixteenth of the tolerance leaves it where it was,
  and twice the grid takes a third off. Component by component it was the tolerance's and comes down to the
  spline's own 0.003. Within the hull a hold is at a place and a face, and what moves as the stop does is which.
- **Either costs.** With alpha a quarter of the tolerance is eight times the solve, and twice the grid twice that
  again.

## What the dragged stop and the grid were showing

`patch.py` set out to find a better way to hold a patch of contact, and found the patch wasn't the trouble. It's
`hull.py`'s solve with its parts switched off one at a time, a tension of 1 in the box, within 0.0005.

    python3 prototypes/added-points/patch.py            where a dragged stop's steps come from
    python3 prototypes/added-points/patch.py --rest     the grid and a stop that agrees, the same ways
    python3 prototypes/added-points/patch.py --where    where in the box a finer grid changes the gradient
    python3 prototypes/added-points/patch.py --stops    the slope at the stops, and stops as discs
    python3 prototypes/added-points/patch.py --core     rings of places closing in on each stop

**The dragged stop's steps were a rule's.** A place of the grid's within half a cell of a stop was left to the
stop, so as a stop moved the places beside it came and went. "Six stops", the largest step:

| | Largest step |
|---|---|
| No bounds | 0.0028 |
| As it was | 0.0099 |
| No rings | 0.0099 |
| No place left out | 0.0059 |
| The same, within 0.00005 | 0.0055 |
| The same, at a grid of 64 | 0.0054 |

The rings held nothing here. With no place left out the grid's gradients and a stop that agrees are as they were,
and no solve failed: a place beside a stop is nearly in the hull already. What's left, twice the spline's, is
there at any tolerance and grid, with 20 to 120 holds changing every step: in a level patch a place pushes with
next to nothing and comes and goes freely.

**The rings weren't needed within the hull.** A stop that agrees, over 40 gradients, in 1 of 2, 9 of 10 and at
worst: 0.0012, 0.0052, 0.0107 with them and 0.0009, 0.0020, 0.0107 without, within 0.0005. They help "Two stops
close together" at a grid of 16 and nothing else measured.

**A finer grid changes the gradient everywhere, and doesn't settle.** "Four stops" moves 0.008 from 16 to 32,
0.008 to 64 and 0.007 to 128: 0.003 on average over the box, and most a third of the box from any stop.

**It's the stops.** A stop whose color is a corner of the hull can't have a slope: either way along it the color
would leave the hull. So held everywhere, the gradient is level at every such stop. A point can't hold a plate's
slope, so that isn't something to ask for outright, and the grid's places only bring it about as they close in.
The largest slope at a stop:

| Preset | No bounds | Grid of 16 | 32 | 64 | 128 |
|---|---|---|---|---|---|
| Four stops | 1.39 | 0.53 | 0.40 | 0.37 | 0.31 |
| Three stops | 1.19 | 0.44 | 0.30 | 0.30 | 0.23 |
| Six stops | 1.19 | 0.48 | 0.33 | 0.26 | 0.26 |
| Stops in one corner | 3.23 | 1.49 | 1.23 | 1.29 | 1.19 |

Stops made discs of 0.01, their color at 8 places round them, are level to begin with, and the grid nearly drops
out: 0.0004 on average between 32 and 64 where points have 0.0032. But a disc is more stop, and one added where
the gradient has its color and a slope isn't a stop that agrees.

**Rings of places closing in on each stop do it without that.** Places to hold the hull at, not more of the stop:
8 to a ring, each ring half as far out as the last, from a 64th of the shorter side. How far the gradient at 32
is from the one at 64, on average and at most; the largest slope at a stop; how far from two rings fewer.

| Preset | No rings | 3 rings | 5 rings | Slope: none, 3, 5 | 5 from 3 | 7 from 5 |
|---|---|---|---|---|---|---|
| Four stops | 0.0032, 0.008 | 0.0008, 0.003 | 0.0009, 0.003 | 0.37, 0.19, 0.11 | 0.0006, 0.002 | 0 |
| Six stops | 0.0010, 0.003 | 0.0005, 0.001 | 0.0003, 0.001 | 0.26, 0.19, 0.14 | 0.0006, 0.001 | 0 |
| Scattered sunset | 0.0034, 0.007 | 0.0005, 0.002 | 0.0005, 0.002 | 1.05, 1.00, 0.98 | 0.0009, 0.003 | 0 |
| Three stops | 0.0008, 0.003 | 0.0008, 0.002 | 0.0003, 0.001 | 0.30, 0.20, 0.14 | 0.0004, 0.001 | 0 |
| Stops in one corner | 0.0061, 0.010 | 0.0045, 0.013 | 0.0061, 0.011 | 1.29, 0.72, 0.72 | 0.0041, 0.008 | 0 |

- **The grid's share falls to a third or less for four of the five,** to 0.0003 to 0.0009 on average and 0.001 to
  0.003 at most. "Stops in one corner" is as it was: its stops are close together in a corner of a box they don't
  fill, and what the grid changes there is something else.
- **Five rings are enough:** two more change nothing, at this tolerance. The innermost is 0.001 from the stop.
- **The dragged stop's largest step falls again,** from 0.0059 to 0.0039, where the spline's is 0.0028.
- **A stop that agrees moves it a little more:** 0.0019, 0.0057, 0.0178 where it was 0.0009, 0.0020, 0.0107. The
  new stop brings rings of its own, and they hold the hull where the grid hadn't looked.
- **It costs** 10 to 30 more holds.

**Component by component the same places are better too.** A stop that agrees, within 0.0005: 0.0007, 0.0062,
0.0095 as it was and 0.0006, 0.0016, 0.0027 with these. Past the range between the places: 0.084 as it was and
0.027. The first rings were only needed for what the rule left out.

So: no place left out, the first rings gone, and five rings closing in on each stop. The editor has that now, for
both ways of solving within. `definition.py` again, on the editor as it is:

| Tension 1 | Before | Now |
|---|---|---|
| The dragged stop's largest step, within the hull | 0.0102 | 0.0048 |
| A stop that agrees, opaque: 1 of 2, 9 of 10, worst | 0.004, 0.010, 0.012 | 0.004, 0.011, 0.017 |
| With alpha | 0.005, 0.016, 0.038 | 0.005, 0.026, 0.048 |
| Outside the hull between places, the presets | 0.001 to 0.021 | 0.001 to 0.006 |
| Places held, the presets | 11 to 68 | 16 to 88 |
| Rounds | 7 to 43 | 8 to 25 |
| Unfinished of 240 gradients | 1 | 0 |

A stop that agrees moves it a little more, and with alpha one gradient of 40 took 0.65 seconds.

## What it comes to

A gradient that is drawn as the spline is, a sum over centers at each pixel, and has the three things wanted:

- **Within the stops' colors,** to the tolerance, by points added where it would have left them.
- **Steady under editing,** to about the tolerance: a stop that agrees, and two that meet.
- **Nothing but the stops** and one number, a tension in a scale the stops' edits don't move; and with a tension
  of 1 to 3, next to nothing of the box.

The cost over the spline is the solve before drawing, 2 to 19 milliseconds here, and the added centers in the
sum: 5 to 32 at tension 1, for 2 to 8 stops.

## In the editor

The freeform editor has it as Past the stops: Solved within, for the spline, as it has `../obstacle`'s table of
cosines for the series. The spline is fit, the points are found, and the same shader draws the sum; the added
points show as dark dots, and the numbers say how many and in how many rounds. It's with whatever tension and
stops the spline has: discs' rings are held as the stops are, and with each stop's own tension an added point
has the mean of them. Its tests have it within 0.02 of the range for three presets with no tension, with tension,
and with discs, and a stop that agrees or two that meet moving it by under 0.02.

The hull is Solved within their hull, for the spline; the series has it component by component. The hull there is
in the color's four components, premultiplied, so with alpha a color stays under its alpha: its faces are found by
trying every set of as many colors as the colors differ in directions. The spline's own system is solved once for
the stops and once for each place held, which leaves a small system each round for how much each hold pushes.
Its tests have it within 0.03 of the hull for five presets, two colors making a gradient on the line between
them, and "Opacity" in oklab under its alpha.

## What it doesn't cover

- **Which scale the tension is in.** The box's makes the box part of the gradient again, by its size if not its
  place. The stops' moves when a stop lands outside them. A length given with the gradient is neither.
- **Whether it's `../obstacle`'s gradient.** The thin plate here is the whole plane's, bounded in the box; there
  it's the box's, with natural edges or mirrored. They weren't compared.
- **Points for the stops, not discs,** and no stop with a spread.
- **Between the places looked at** it's 0.002 to 0.016 past, and "Scattered sunset" and "Two stops close
  together" stay over 0.01 however small the tolerance: what's left is narrower than the grid and off the rings.
- **A way that closes on the answer fast.** Points stand in for a patch slowly. Holding the slope at a point as
  well as the height, or a curve round the patch, wasn't tried.
- **The hull measured with alpha or in other spaces.** The editor has both; `hull.py`'s figures are srgb, opaque.
- **A hull for many stops.** Trying every four of the colors is fine for ten and slow for a hundred.
