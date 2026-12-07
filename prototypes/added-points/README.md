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
which. It shrinks with the tolerance. Before the rings around close stops it was 0.12 at worst whatever the
tolerance.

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

## What it doesn't cover

- **Which scale the tension is in.** The box's makes the box part of the gradient again, by its size if not its
  place. The stops' moves when a stop lands outside them. A length given with the gradient is neither.
- **Whether it's `../obstacle`'s gradient.** The thin plate here is the whole plane's, bounded in the box; there
  it's the box's, with natural edges or mirrored. They weren't compared.
- **Points for the stops, not discs,** and no stop with a spread.
- **Between the places looked at** it's 0.002 to 0.016 past, and "Scattered sunset" and "Two stops close
  together" stay over 0.01 however small the tolerance: what's left is narrower than the grid and off the rings.
  Looking where the sheet's own slope says it peaks, not at fixed places, would find it.
- **A stop dragged.** The held points change from frame to frame; whether that shows wasn't looked at.
- **Bounds that aren't component by component,** colors with alpha, and spaces other than srgb.
