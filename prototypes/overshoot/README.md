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

## Keeping it within the stops' colors

The editor's Past the stops setting does to the spline and the series what a rule on top of them might: Clamped
holds each of the color's components, in the space it's interpolated in, to the range of the stops' own; Eased in
does the same, but bends a component as it nears an end of its range so that it gets there level. The bend is over
at most a quarter of the range, and stops short of the next stop's component, so every stop keeps its color either
way. `measure.py` also prints how much of the box each changes by 0.02 or more in a component, five steps of 8-bit
color, and how much is still outside sRGB after.

Interpolating in srgb:

| Preset | Spline, clamped | Spline, eased | Series, clamped | Series, eased |
|---|---|---|---|---|
| Four stops | 50%, then 0% | 61%, then 0% | 34%, then 0% | 50%, then 0% |
| Three stops | 64%, then 0% | 72%, then 0% | 28%, then 0% | 43%, then 0% |
| Six stops | 26%, then 0% | 27%, then 0% | 25%, then 0% | 26%, then 0% |
| Scattered sunset | 19%, then 0% | 23%, then 0% | 10%, then 0% | 13%, then 0% |
| Two stops close together | 91%, then 0% | 93%, then 0% | 62%, then 0% | 69%, then 0% |
| Stops on a line | 17%, then 0% | 19%, then 0% | 42%, then 0% | 44%, then 0% |
| Stops in one corner | 84%, then 0% | 84%, then 0% | 69%, then 0% | 69%, then 0% |
| Spread | 55%, then 0% | 61%, then 0% | 51%, then 0% | 59%, then 0% |
| Opacity | 82%, then 42% | 91%, then 42% | 80%, then 43% | 91%, then 44% |
| A color wheel | 96%, then 0% | 99%, then 0% | 97%, then 0% | 99%, then 0% |
| Stops just outside the box | 38%, then 0% | 43%, then 0% | 41%, then 0% | 44%, then 0% |
| Thin box | 62%, then 0% | 74%, then 0% | 15%, then 0% | 56%, then 0% |
| Missing components | 74%, then 0% | 90%, then 0% | 63%, then 0% | 88%, then 0% |
| Finch et al., Figure 8: two points make a ramp | 47%, then 0% | 55%, then 0% | 33%, then 0% | 44%, then 0% |

Interpolating in oklab:

| Preset | Spline, clamped | Spline, eased | Series, clamped | Series, eased |
|---|---|---|---|---|
| Four stops | 43%, then 20% | 43%, then 21% | 18%, then 17% | 18%, then 18% |
| Three stops | 60%, then 22% | 60%, then 23% | 32%, then 10% | 32%, then 12% |
| Six stops | 10%, then 11% | 10%, then 12% | 9%, then 7% | 9%, then 8% |
| Scattered sunset | 6%, then 21% | 6%, then 23% | 0%, then 16% | 0%, then 19% |
| Two stops close together | 91%, then 0% | 93%, then 0% | 62%, then 0% | 69%, then 0% |
| Stops on a line | 9%, then 12% | 9%, then 13% | 8%, then 24% | 8%, then 32% |
| Stops in one corner | 73%, then 74% | 73%, then 74% | 72%, then 73% | 72%, then 73% |
| Spread | 51%, then 0% | 51%, then 0% | 44%, then 0% | 44%, then 0% |
| Opacity | 52%, then 65% | 69%, then 67% | 46%, then 65% | 63%, then 68% |
| A color wheel | 42%, then 100% | 43%, then 100% | 32%, then 99% | 32%, then 99% |
| Stops just outside the box | 30%, then 19% | 30%, then 22% | 23%, then 25% | 23%, then 29% |
| Thin box | 51%, then 51% | 51%, then 52% | 23%, then 28% | 23%, then 28% |
| Missing components | 49%, then 70% | 49%, then 72% | 10%, then 51% | 10%, then 56% |
| Finch et al., Figure 8: two points make a ramp | 46%, then 0% | 47%, then 0% | 31%, then 0% | 32%, then 0% |

- **It isn't a touch-up.** In srgb, clamping changes a tenth of the series' box at the least ("Scattered sunset") and
  nearly all of it at the most, and typically a third to a half. What it changes it makes level, so the gradient
  gains flat patches the size of the overshoot.
- **Clamping creases, and easing doesn't but changes more.** The editor's Lines of equal lightness show it: clamped,
  the lines kink where a component meets its limit, and the spline has a ridge across the box at a stop's height;
  eased, they turn smoothly. Easing never changes less of the box than clamping.
- **In srgb it puts the whole box in sRGB; in oklab it doesn't.** The stops' range, component by component, is a
  box in the space interpolated in. In srgb that box is inside sRGB. In oklab it isn't: "Scattered sunset" is 16%
  outside sRGB before and after, and "Stops in one corner" 76% before and 73% after. So in oklab a rule like this
  keeps the colors between the stops' lightness and their a and b, and still needs gamut mapping.
- **"Opacity" is still 42% outside in srgb.** The components are premultiplied, and a premultiplied component held
  to the stops' range can still be more than the alpha it's divided by. A rule would have to limit the color as it's
  drawn, not as it's interpolated.

## What it doesn't cover

How each looks. The weighted average is level at every stop and carries no slope past them, so its stops show as
spots and two stops make a step, not a ramp: the editor's box shows it, and its About text lists the rest. Nothing
here weighs that against the overshoot.

Limits that aren't component by component: gamut mapping in place of clamping, or a limit on the color as it's
drawn. And limiting the biharmonic grid, which has no setting for it.
