# How far each model overshoots

The thin plate spline and the biharmonic model both go past the stops' colors. This measures how far, for every
preset of the freeform editor and each of its models, and adds a model that can't: the editor's Weighted average
box, which is inverse distance weighting.

    python3 prototypes/overshoot/measure.py                  in oklab, the grid models' stops as discs
    python3 prototypes/overshoot/measure.py --stops texel    the grid models' stops as points
    python3 prototypes/overshoot/measure.py --space srgb

It opens the built freeform editor in Safari as the tests do, reads each box back, and prints two tables. Build the
editor first.

## What it found

In December 2026, interpolating in oklab, with mirrored edges and a grid of 512.

How far past the stops' colors each model goes, in Oklab: lighter than the lightest stop, darker than the darkest,
or more colorful than the most colorful, whichever is most. 0.005 is about the least that shows.

| Preset | Thin plate spline | Biharmonic series | Biharmonic grid, discs | Harmonic grid | Weighted average |
|---|---|---|---|---|---|
| Four stops | 0.145 | 0.064 | 0.032 | 0 | 0 |
| Three stops | 0.231 | 0.060 | 0.029 | 0 | 0 |
| Six stops | 0.103 | 0.066 | 0.029 | 0 | 0 |
| Scattered sunset | 0.073 | 0.028 | 0.011 | 0 | 0 |
| Two stops close together | 10.244 | 1.240 | 0.435 | 0 | 0 |
| Stops on a line | 0.161 | 0.076 | 0.041 | 0 | 0 |
| Stops in one corner | 0.673 | 0.187 | 0.076 | 0 | 0 |
| Spread | 0.194 | 0.071 | 0.035 | 0 | 0 |
| Opacity | 2.290 | 0.823 | 0.276 | 0 | 0 |
| A color wheel | 0.272 | 0.143 | 0.047 | 0 | 0 |
| Stops just outside the box | 0.149 | 0.053 | 0.023 | 0 | 0 |
| Thin box | 0.319 | 0.065 | 0.031 | 0 | 0 |
| Missing components | 0.237 | 0.050 | 0.020 | 0 | 0 |
| One stop | 0 | 0 | 0 | 0 | 0 |
| Finch et al., Figure 8: two points make a ramp | 0.323 | 0.113 | 0.054 | 0 | 0 |

The share of the box outside sRGB:

| Preset | Thin plate spline | Biharmonic series | Biharmonic grid, discs | Harmonic grid | Weighted average |
|---|---|---|---|---|---|
| Four stops | 42% | 31% | 23% | 0% | 0% |
| Three stops | 45% | 20% | 9% | 0% | 0% |
| Six stops | 13% | 8% | 0% | 0% | 0% |
| Scattered sunset | 24% | 16% | 7% | 0% | 0% |
| Two stops close together | 91% | 62% | 43% | 0% | 0% |
| Stops on a line | 20% | 30% | 17% | 0% | 0% |
| Stops in one corner | 77% | 76% | 48% | 0% | 0% |
| Spread | 46% | 34% | 0% | 0% | 0% |
| Opacity | 80% | 80% | 77% | 0% | 0% |
| A color wheel | 100% | 99% | 96% | 0% | 0% |
| Stops just outside the box | 41% | 43% | 44% | 0% | 0% |
| Thin box | 62% | 35% | 27% | 0% | 0% |
| Missing components | 74% | 56% | 43% | 0% | 14% |
| One stop | 0% | 0% | 0% | 0% | 0% |
| Finch et al., Figure 8: two points make a ramp | 16% | 4% | 3% | 0% | 0% |

- **The series overshoots less than the spline in every preset, by 1.6 to 8 times.** Least in "Six stops", where
  the stops fill the box; most in "Two stops close together", where the spline carries a steep slope across the
  whole plane and the box's edges turn the series flat.
- **It still overshoots enough to see everywhere but "One stop".** And the part of the box out of gamut is often
  nearly the spline's: in "Stops in one corner" 76% against 77%, and in "Stops on a line" and "Stops just outside the
  box" more.
- **Discs halve it again.** The grid's stops here hold a disc, which holds the slope flat there. With the grid's
  stops as points (`--stops texel`) its column is the series' to within 0.002 in all but four presets: "Two stops
  close together" and "Opacity", by 0.018 in 1.2 and 0.005 in 0.8; and "Spread" and "Stops just outside the box",
  where the two aren't the same gradient, since the grid has a spread and takes no stop outside the box.
- **The harmonic model and the weighted average never go past the stops' colors,** as they can't. The average's 14%
  outside sRGB in "Missing components" is from mixing in oklab, where a mix of two sRGB colors can leave sRGB, and
  isn't overshoot.

## What it doesn't cover

How each looks. The weighted average is level at every stop and carries no slope past them, so its stops show as
spots and two stops make a step, not a ramp: the editor's box shows it, and its About text lists the rest. Nothing
here weighs that against the overshoot.

Clamping or gamut mapping the spline or the series after the fact, which is the other way to deal with it.
