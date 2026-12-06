# How far each model overshoots

The thin plate spline and the biharmonic model both go past the stops' colors. This measures how far, for every
preset of the freeform editor and each of its models, and adds a model that can't: the editor's Weighted average
box, which is inverse distance weighting.

    python3 prototypes/overshoot/measure.py                  in oklab, the grid models' stops as discs
    python3 prototypes/overshoot/measure.py --stops texel    the grid models' stops as points
    python3 prototypes/overshoot/measure.py --space srgb
    python3 prototypes/overshoot/least_tension.py            no browser: the least tension each preset needs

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

## Tension

The editor's Tension setting makes the series' sheet a stretched skin as well: ∆²u − τ²∆u = 0, each cosine divided
by λ(λ + τ²) in place of λ². It's the spline in tension (Schweikert 1966; in two dimensions Franke 1985, and
Mitášová and Mitáš 1993), in the box. Nearer a stop than 1/τ it's the stiff sheet still, so a stop holds a point;
further away it's the harmonic model's skin. The number is τ times the box's shorter side. `measure.py` prints, for
each, how far past the stops' colors the series goes and the share of the box outside sRGB.

Interpolating in oklab:

| Preset | None | 1 | 2 | 4 | 8 | 16 | 32 | 64 | Harmonic grid |
|---|---|---|---|---|---|---|---|---|---|
| Four stops | 0.064, 31% | 0.063, 30% | 0.059, 28% | 0.047, 20% | 0.017, 11% | 0.001, 0% | 0, 0% | 0, 0% | 0, 0% |
| Three stops | 0.060, 20% | 0.059, 19% | 0.056, 18% | 0.044, 14% | 0.016, 3% | 0.001, 0% | 0, 0% | 0, 0% | 0, 0% |
| Six stops | 0.066, 8% | 0.066, 8% | 0.064, 7% | 0.059, 4% | 0.040, 0% | 0.004, 0% | 0, 0% | 0, 0% | 0, 0% |
| Scattered sunset | 0.028, 16% | 0.028, 15% | 0.029, 14% | 0.031, 7% | 0.029, 0% | 0.016, 0% | 0.002, 0% | 0, 0% | 0, 0% |
| Two stops close together | 1.240, 62% | 1.114, 60% | 0.836, 57% | 0.335, 48% | 0.114, 4% | 0.031, 0% | 0.003, 0% | 0, 0% | 0, 0% |
| Stops on a line | 0.076, 30% | 0.075, 28% | 0.072, 25% | 0.058, 17% | 0.023, 9% | 0.002, 0% | 0, 0% | 0, 0% | 0, 0% |
| Stops in one corner | 0.187, 76% | 0.174, 76% | 0.142, 75% | 0.068, 65% | 0.057, 34% | 0.029, 13% | 0.002, 0% | 0, 0% | 0, 0% |
| Spread | 0.071, 34% | 0.070, 34% | 0.065, 31% | 0.049, 11% | 0.017, 0% | 0.002, 0% | 0, 0% | 0, 0% | 0, 0% |
| Opacity | 0.823, 80% | 0.803, 80% | 0.764, 80% | 0.630, 78% | 0.394, 70% | 0.069, 6% | 0.007, 0% | 0, 0% | 0, 0% |
| A color wheel | 0.143, 99% | 0.139, 99% | 0.129, 99% | 0.100, 99% | 0.045, 97% | 0.005, 88% | 0, 27% | 0, 3% | 0, 0% |
| Stops just outside the box | 0.053, 43% | 0.050, 43% | 0.042, 41% | 0.026, 31% | 0.008, 16% | 0.005, 0% | 0.001, 0% | 0, 0% | 0, 0% |
| Thin box | 0.065, 35% | 0.055, 33% | 0.039, 26% | 0.017, 15% | 0.002, 0% | 0, 0% | 0, 0% | 0, 0% | 0, 0% |
| Missing components | 0.050, 56% | 0.050, 54% | 0.049, 47% | 0.044, 42% | 0.027, 37% | 0.002, 26% | 0, 5% | 0, 1% | 0, 0% |
| Finch et al., Figure 8: two points make a ramp | 0.113, 4% | 0.109, 3% | 0.099, 3% | 0.070, 1% | 0.020, 0% | 0.003, 0% | 0, 0% | 0, 0% | 0, 0% |

Interpolating in srgb, where "past the stops' colors" is still measured in Oklab, so what's left at the right is
from mixing in srgb and isn't overshoot:

| Preset | None | 1 | 2 | 4 | 8 | 16 | 32 | 64 | Harmonic grid |
|---|---|---|---|---|---|---|---|---|---|
| Four stops | 0.057, 23% | 0.056, 22% | 0.053, 21% | 0.045, 15% | 0.032, 10% | 0.017, 0% | 0.005, 0% | 0.001, 0% | 0, 0% |
| Three stops | 0.122, 17% | 0.116, 16% | 0.101, 15% | 0.068, 13% | 0.037, 5% | 0.015, 0% | 0.004, 0% | 0.001, 0% | 0, 0% |
| Six stops | 0.064, 5% | 0.063, 4% | 0.061, 4% | 0.054, 3% | 0.036, 1% | 0.004, 0% | 0, 0% | 0, 0% | 0, 0% |
| Scattered sunset | 0.021, 13% | 0.021, 12% | 0.022, 10% | 0.024, 2% | 0.024, 0% | 0.014, 0% | 0.002, 0% | 0, 0% | 0, 0% |
| Two stops close together | 1.160, 63% | 1.066, 62% | 0.852, 59% | 0.421, 50% | 0.221, 5% | 0.130, 0% | 0.053, 0% | 0, 0% | 0, 0% |
| Stops on a line | 0.027, 19% | 0.026, 16% | 0.025, 12% | 0.022, 8% | 0.012, 3% | 0.001, 0% | 0, 0% | 0, 0% | 0, 0% |
| Stops in one corner | 0.260, 56% | 0.186, 55% | 0.101, 53% | 0.051, 40% | 0.046, 25% | 0.025, 1% | 0.002, 0% | 0, 0% | 0, 0% |
| Spread | 0.060, 17% | 0.059, 17% | 0.054, 15% | 0.041, 4% | 0.023, 0% | 0.023, 0% | 0.023, 0% | 0.023, 0% | 0.023, 0% |
| Opacity | 2.911, 82% | 2.911, 82% | 2.910, 81% | 2.911, 79% | 2.442, 70% | 0.116, 7% | 0.094, 0% | 0.078, 0% | 0.073, 0% |
| A color wheel | 0.939, 99% | 0.929, 99% | 0.890, 99% | 0.165, 98% | 0.013, 96% | 0.003, 82% | 0, 0% | 0, 0% | 0, 0% |
| Stops just outside the box | 0.089, 39% | 0.088, 39% | 0.086, 37% | 0.079, 31% | 0.062, 15% | 0.045, 0% | 0.034, 0% | 0.028, 0% | 0.018, 0% |
| Thin box | 0.097, 15% | 0.092, 14% | 0.084, 13% | 0.074, 12% | 0.065, 0% | 0.058, 0% | 0.053, 0% | 0.048, 0% | 0.046, 0% |
| Missing components | 0.082, 67% | 0.082, 66% | 0.082, 64% | 0.077, 58% | 0.072, 21% | 0.072, 1% | 0.072, 0% | 0.072, 0% | 0.071, 0% |
| Finch et al., Figure 8: two points make a ramp | 0.133, 3% | 0.128, 3% | 0.116, 2% | 0.081, 1% | 0.019, 0% | 0.002, 0% | 0, 0% | 0, 0% | 0, 0% |

- **It does bring the overshoot down to nothing,** steadily, and at 32 it's under what shows in every preset but
  "Opacity".
- **But not early.** Up to 4 little changes: in oklab "Four stops" goes from 0.064 to 0.047, and "Scattered sunset"
  gets slightly worse. At 8 more than half the presets are still over 0.02, and at 16 three are. That's a length
  of a sixteenth of the box's shorter side, less than the stops are apart.
- **By then each stop is a spot.** Further than 1/τ from every stop the skin has nothing to hold it but points, and
  a point can't hold a skin: the color there falls back toward the box's average. At 16 every stop is a soft dot
  on a muted ground. How muted is in the next table's third number.
- **It's still well short of the harmonic grid.** The harmonic grid's colors are the nearest their average of any
  model here. With points and a tension of 16 the series' are half again as far from it, in all but two presets.

## Tension with stops that hold a disc

The editor's Stops hold setting, for the series, gives each stop a disc out to its spread, 1% of the box's shorter
side at the least, as the grid models have. The series has only points, so a disc is the stop's point and a ring
of points around it, about 1.5% apart, all its color; a disc of 3% or more has a second ring one step in, which
holds the slope across the rim, and a sheet held level all round is level inside. Where discs overlap each keeps
its own side.

Interpolating in oklab, with discs: how far past the stops' colors, the share outside sRGB, and how far the box's
colors are from their average as a share of the harmonic grid's.

| Preset | None | 1 | 2 | 4 | 8 | 16 | 32 | 64 | Harmonic grid |
|---|---|---|---|---|---|---|---|---|---|
| Four stops | 0.033, 23%, 189% | 0.032, 23%, 188% | 0.030, 21%, 186% | 0.023, 14%, 181% | 0.004, 5%, 168% | 0, 0%, 150% | 0.001, 0%, 133% | 0.002, 0%, 119% | 0, 0%, 100% |
| Three stops | 0.029, 10%, 207% | 0.028, 9%, 206% | 0.027, 8%, 203% | 0.021, 5%, 195% | 0.005, 0%, 179% | 0, 0%, 157% | 0.001, 0%, 137% | 0.002, 0%, 122% | 0, 0%, 100% |
| Six stops | 0.029, 0%, 173% | 0.029, 0%, 173% | 0.028, 0%, 172% | 0.026, 0%, 169% | 0.016, 0%, 162% | 0.001, 0%, 148% | 0.001, 0%, 132% | 0.003, 0%, 120% | 0, 0%, 100% |
| Scattered sunset | 0.011, 7%, 190% | 0.011, 6%, 189% | 0.011, 4%, 187% | 0.011, 0%, 181% | 0.009, 0%, 168% | 0.003, 0%, 150% | 0.002, 0%, 133% | 0.003, 0%, 120% | 0, 0%, 100% |
| Two stops close together | 0.439, 43%, 747% | 0.395, 42%, 721% | 0.289, 38%, 659% | 0.074, 16%, 520% | 0.013, 0%, 357% | 0.006, 0%, 242% | 0.009, 0%, 177% | 0.014, 0%, 141% | 0, 0%, 100% |
| Stops on a line | 0.041, 16%, 191% | 0.040, 15%, 189% | 0.038, 13%, 186% | 0.029, 9%, 177% | 0.007, 0%, 163% | 0.001, 0%, 145% | 0.001, 0%, 130% | 0.003, 0%, 118% | 0, 0%, 100% |
| Stops in one corner | 0.085, 48%, 322% | 0.067, 47%, 309% | 0.034, 43%, 282% | 0.026, 33%, 239% | 0.022, 22%, 200% | 0.009, 1%, 171% | 0.002, 0%, 147% | 0.003, 0%, 128% | 0, 0%, 100% |
| Spread | 0.090, 2%, 136% | 0.090, 2%, 136% | 0.089, 2%, 135% | 0.089, 2%, 132% | 0.086, 2%, 126% | 0.077, 1%, 118% | 0.059, 1%, 111% | 0.035, 0%, 106% | 0, 0%, 100% |
| Opacity | 0.280, 78%, 220% | 0.282, 77%, 219% | 0.270, 77%, 216% | 0.230, 75%, 207% | 0.114, 56%, 189% | 0.008, 0%, 166% | 0, 0%, 143% | 0.001, 0%, 125% | 0, 0%, 100% |
| A color wheel | 0.048, 96%, 163% | 0.047, 96%, 163% | 0.043, 96%, 162% | 0.032, 96%, 160% | 0.006, 93%, 154% | 0.001, 69%, 143% | 0.002, 27%, 130% | 0.004, 6%, 118% | 0, 0%, 100% |
| Stops just outside the box | 0.012, 23%, 212% | 0.012, 23%, 211% | 0.011, 22%, 210% | 0.008, 17%, 204% | 0.001, 8%, 191% | 0.001, 0%, 171% | 0.001, 0%, 153% | 0.002, 0%, 139% | 0, 0%, 100% |
| Thin box | 0.025, 24%, 141% | 0.023, 20%, 139% | 0.018, 16%, 136% | 0.008, 10%, 130% | 0, 0%, 123% | 0, 0%, 116% | 0, 0%, 110% | 0, 0%, 106% | 0, 0%, 100% |
| Missing components | 0.020, 43%, 191% | 0.020, 43%, 190% | 0.020, 42%, 187% | 0.018, 40%, 179% | 0.011, 35%, 165% | 0.001, 24%, 148% | 0.002, 7%, 131% | 0.003, 2%, 119% | 0, 0%, 100% |
| Finch et al., Figure 8: two points make a ramp | 0.055, 0%, 272% | 0.053, 0%, 269% | 0.047, 0%, 263% | 0.030, 0%, 245% | 0.002, 0%, 211% | 0.001, 0%, 175% | 0.002, 0%, 146% | 0.003, 0%, 126% | 0, 0%, 100% |

- **Discs alone halve the overshoot,** as they do in the grid: "Four stops" 0.064 to 0.033, "Scattered sunset"
  0.028 to 0.011.
- **Discs and a tension of 16 have none to speak of:** under 0.01 in every preset but "Spread", and nothing
  outside sRGB in all but four. At 8 it's under 0.025 in all but
  "Spread" and "Opacity".
- **And keep most of the gradient.** At 16 the colors are still about one and a half times as far from their
  average as the harmonic grid's, and four fifths as far as with no tension ("Four stops": 150% against 189%). At 8
  it's nine tenths.
- **So this is a middle:** the series with small discs and a tension of 8 to 16. It's a formula, it's level at each
  stop, it overshoots by less than shows, and it's between the biharmonic and the harmonic in how far a stop's
  color carries.
- **What's left.** "Spread" stays at 0.09 until the tension is high: its two discs overlap, and where each is cut
  off its rim isn't held level. Past 16 a little overshoot comes back, mostly 0.002 to 0.004, from the ring being
  points and the table being cut off at 64 cosines. And the ring is a stand-in: nine places a stop, each pair of
  which is a sum of its own. It's still quick: for 24 stops, 216 places and 23,436 sums, 0.16 seconds in
  JavaScriptCore.
- **It looks as the numbers say.** In the editor, "Six stops" with discs and a tension of 8 is the untensioned
  gradient a little calmer; at 16 each stop is a soft blob and the ground between is muted, but well short of the
  harmonic grid's gray. "Two stops close together" goes from a box split in black and white to a dark and a light
  patch on gray.

## Which tension

`least_tension.py` asks whether the tension a gradient needs follows from its stops, which would leave nothing to
choose. For each preset with opaque sRGB stops it finds the least tension, of 0, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48,
64 and 96, at which the series stays within 0.01 of the stops' components in srgb, with points and with discs of
1%. It runs the editor's own sums in JavaScriptCore's shell, with no browser.

    python3 prototypes/overshoot/least_tension.py

Distances are in the box's shorter side. "Reach" is the longer side of the box around the stops. "Colors kept" is
how far the box's colors are from their average at that tension with discs, against no tension. The three columns
after the tensions are for discs.

| Preset | Stops | Nearest stop: mean, least | Reach | Least tension: points, discs | Times the mean nearest | Times the reach | Colors kept |
|---|---|---|---|---|---|---|---|
| Four stops | 4 | 0.53, 0.53 | 0.90 | 16, 12 | 6.4 | 10.8 | 81% |
| Three stops | 3 | 0.69, 0.67 | 0.90 | 12, 12 | 8.2 | 10.8 | 79% |
| Six stops | 6 | 0.55, 0.50 | 1.17 | 16, 12 | 6.6 | 14.0 | 89% |
| Scattered sunset | 6 | 0.47, 0.42 | 1.28 | 32, 12 | 5.6 | 15.3 | 83% |
| Two stops close together | 4 | 0.39, 0.15 | 1.20 | 24, 8 | 3.1 | 9.6 | 48% |
| Stops on a line | 4 | 0.40, 0.40 | 1.13 | 16, 12 | 4.8 | 13.5 | 78% |
| Stops in one corner | 4 | 0.28, 0.28 | 0.33 | 24, 24 | 6.7 | 7.9 | 56% |
| Spread | 4 | 0.42, 0.42 | 0.75 | 12, 8 | 3.4 | 6.0 | 81% |
| Stops just outside the box | 5 | 0.63, 0.59 | 1.65 | 16, 12 | 7.5 | 19.8 | 84% |
| Thin box | 4 | 1.77, 1.71 | 5.20 | 8, 6 | 10.6 | 31.2 | 86% |
| Finch et al., Figure 8: two points make a ramp | 2 | 0.50, 0.50 | 0.50 | 12, 8 | 4.0 | 4.0 | 78% |

The same with the stops of three presets drawn in toward the box's top left corner, or toward its middle, to a
share of where they were, with discs: the least tension, and the colors kept.

| Preset | Drawn toward | As it is | To 75% | 50% | 35% | 25% |
|---|---|---|---|---|---|---|
| Six stops | a corner | 12, 89% | 16, 73% | 24, 51% | 24, 39% | 32, 29% |
| Six stops | the middle | 12, 89% | 12, 81% | 12, 64% | 12, 52% | 16, 38% |
| Four stops | a corner | 12, 81% | 12, 73% | 16, 56% | 24, 41% | 24, 34% |
| Four stops | the middle | 12, 81% | 12, 74% | 12, 62% | 12, 52% | 16, 38% |
| Scattered sunset | a corner | 12, 83% | 16, 70% | 24, 37% | 24, 24% | 32, 17% |
| Scattered sunset | the middle | 12, 83% | 12, 83% | 12, 67% | 12, 52% | 12, 42% |

- **With discs it's 12 for most:** six of the eleven, with 6 or 8 for four and 24 for "Stops in one corner".
  With points it's 8 to 32, and less even.
- **It doesn't follow the stops' spacing or their reach.** Were the tension one over some share of either, its
  column would be level: times the mean distance between stops it runs from 3 to 11, and times the reach from 4
  to 31.
- **Drawn toward the middle, it stays 12.** Down to a third of the size, and 16 only at a quarter in two of the
  three. So a tension fixed in the box's shorter side holds for stops of any spacing, as long as they're about
  the box's middle.
- **Drawn into a corner, it rises, to 24 or 32 at a quarter.** What overshoots there is the sheet carrying the stops'
  slope across the empty rest of the box, and the further that is the more tension it takes. So what the tension
  follows is how far the box runs on past the stops.
- **And the colors go.** With the stops in a quarter of the box, in a corner, the tension that stops the overshoot
  keeps a sixth to a third of the colors: most of the box is then the stops' average. That's what a bounded
  gradient has to do there, since the alternative is carrying the slope on.
- **So about 12, fixed in the box's shorter side, is a fair default,** and keeps about four fifths of the colors
  where the stops fill the box. A spec could fix it, or take it as a number with that default; a tension worked
  out from where the stops are would have to measure the empty part, and nothing here says how. The editor's
  Tension has 12 and 24.

## The spline in tension

`../tension-spline` has the same tension in the whole plane: the thin plate spline with another U, and with the
tension in the stops' own scale, nothing of the box in it. The editor's spline box draws it, and `measure.py`
measures it as it does the rest. Interpolating in oklab, with stops that hold discs: how far past the stops'
colors, the share outside sRGB, and how far the colors are from their average as a share of the harmonic grid's.
None is the thin plate spline.

| Preset | None | 2 | 3 | 4 | 6 | 8 |
|---|---|---|---|---|---|---|
| Four stops | 0.145, 42%, 234% | 0.001, 7%, 169% | 0, 0%, 159% | 0, 0%, 150% | 0, 0%, 137% | 0, 0%, 127% |
| Three stops | 0.231, 45%, 311% | 0, 0%, 179% | 0, 0%, 165% | 0, 0%, 155% | 0, 0%, 139% | 0, 0%, 129% |
| Six stops | 0.103, 13%, 184% | 0, 0%, 163% | 0, 0%, 158% | 0, 0%, 153% | 0, 0%, 143% | 0, 0%, 135% |
| Scattered sunset | 0.073, 24%, 225% | 0.009, 2%, 187% | 0.003, 1%, 182% | 0, 0%, 177% | 0, 0%, 167% | 0, 0%, 159% |
| Two stops close together | 10.244, 91%, 6255% | 0.076, 5%, 445% | 0.046, 2%, 382% | 0.026, 1%, 336% | 0.006, 0%, 276% | 0.003, 0%, 238% |
| Stops on a line | 0.161, 20%, 195% | 0.003, 3%, 163% | 0, 2%, 154% | 0, 1%, 147% | 0, 0%, 136% | 0, 0%, 128% |
| Stops in one corner | 0.673, 77%, 682% | 0, 1%, 170% | 0, 0%, 153% | 0.001, 0%, 142% | 0.001, 0%, 127% | 0.001, 0%, 118% |
| Spread | 0.194, 46%, 196% | 0.088, 2%, 124% | 0.087, 2%, 120% | 0.085, 2%, 116% | 0.080, 1%, 112% | 0.074, 1%, 108% |
| Opacity | 2.290, 80%, 316% | 0.242, 69%, 198% | 0.176, 43%, 186% | 0.117, 8%, 176% | 0.013, 2%, 160% | 0.002, 0%, 150% |
| A color wheel | 0.272, 100%, 199% | 0.001, 71%, 146% | 0.001, 51%, 139% | 0.001, 40%, 134% | 0.001, 19%, 125% | 0.001, 9%, 118% |
| Stops just outside the box | 0.149, 41%, 239% | 0.011, 11%, 195% | 0.004, 4%, 189% | 0.001, 0%, 183% | 0, 0%, 172% | 0, 0%, 162% |
| Thin box | 0.319, 62%, 186% | 0.011, 11%, 130% | 0.003, 8%, 128% | 0.002, 1%, 125% | 0, 0%, 120% | 0, 0%, 115% |
| Missing components | 0.237, 74%, 259% | 0, 35%, 174% | 0, 29%, 163% | 0, 21%, 154% | 0, 7%, 141% | 0, 4%, 131% |
| Finch et al., Figure 8: two points make a ramp | 0.323, 16%, 381% | 0, 0%, 174% | 0, 0%, 154% | 0, 0%, 142% | 0.001, 0%, 126% | 0.001, 0%, 116% |

With stops that hold points:

| Preset | None | 2 | 3 | 4 | 6 | 8 |
|---|---|---|---|---|---|---|
| Four stops | 0.145, 42%, 234% | 0.012, 17%, 176% | 0.004, 5%, 162% | 0.002, 1%, 152% | 0.001, 0%, 136% | 0, 0%, 126% |
| Three stops | 0.231, 45%, 311% | 0.007, 7%, 185% | 0.003, 0%, 168% | 0.001, 0%, 155% | 0, 0%, 138% | 0, 0%, 127% |
| Six stops | 0.103, 13%, 184% | 0.012, 5%, 170% | 0.005, 0%, 162% | 0.002, 0%, 155% | 0.001, 0%, 144% | 0, 0%, 135% |
| Scattered sunset | 0.073, 24%, 225% | 0.029, 13%, 200% | 0.018, 10%, 192% | 0.010, 5%, 184% | 0.003, 1%, 171% | 0.001, 0%, 160% |
| Two stops close together | 10.244, 91%, 6255% | 0.291, 36%, 650% | 0.207, 15%, 513% | 0.155, 7%, 429% | 0.091, 2%, 328% | 0.057, 1%, 270% |
| Stops on a line | 0.161, 20%, 195% | 0.017, 9%, 168% | 0.006, 5%, 158% | 0.003, 4%, 150% | 0.001, 1%, 137% | 0, 0%, 128% |
| Stops in one corner | 0.673, 77%, 682% | 0.007, 6%, 179% | 0.002, 1%, 155% | 0.001, 0%, 141% | 0, 0%, 123% | 0, 0%, 112% |
| Spread | 0.194, 46%, 196% | 0.022, 0%, 117% | 0.008, 0%, 102% | 0.004, 0%, 92% | 0.001, 0%, 79% | 0, 0%, 71% |
| Opacity | 2.290, 80%, 316% | 0.655, 76%, 216% | 0.525, 62%, 196% | 0.379, 33%, 182% | 0.195, 7%, 162% | 0.067, 2%, 149% |
| A color wheel | 0.272, 100%, 199% | 0.025, 97%, 154% | 0.010, 69%, 144% | 0.006, 55%, 137% | 0.003, 31%, 125% | 0.001, 13%, 117% |
| Stops just outside the box | 0.149, 41%, 239% | 0.034, 26%, 205% | 0.018, 20%, 196% | 0.009, 11%, 188% | 0.003, 1%, 174% | 0.001, 0%, 163% |
| Thin box | 0.319, 62%, 186% | 0.031, 21%, 133% | 0.012, 14%, 130% | 0.008, 10%, 127% | 0.004, 2%, 121% | 0.002, 0%, 115% |
| Missing components | 0.237, 74%, 259% | 0.007, 42%, 177% | 0.002, 34%, 164% | 0.001, 26%, 154% | 0, 8%, 139% | 0, 4%, 129% |
| Finch et al., Figure 8: two points make a ramp | 0.323, 16%, 381% | 0.004, 0%, 176% | 0.001, 0%, 153% | 0, 0%, 139% | 0, 0%, 121% | 0, 0%, 111% |

- **With discs and a tension of 4 in the stops' scale, it's within 0.002 in every preset but three:** "Two stops
  close together" at 0.026, "Opacity" at 0.117, and "Spread", whose discs overlap. At 6 the first two are 0.006
  and 0.013.
- **Points come close:** at 4, 0.01 or under in all but "Two stops close together" and "Opacity"; at 6, within 0.004
  in all but those.
- **It keeps the colors about as the series does.** At 4 they're around one and a half times as far from their
  average as the harmonic grid's, where the thin plate spline's are nearly twice or more.
- **In the editor it looks the part:** "Six stops" at 4 with discs is the thin plate spline's gradient without the
  glare past the stops, each stop a soft patch, and much like the series with the same tension beside it.

### A tension for each stop

`../tension-spline` went on to give each stop its own tension, the number over the distance to its nearest stop,
and a disc sized from that distance too: 5% of the way there. The editor's Tension in has it as Each stop's nearest
stop. The same measurement, in oklab, with discs:

| Preset | None | 2 | 3 | 4 | 6 |
|---|---|---|---|---|---|
| Four stops | 0.145, 42%, 234% | 0.001, 5%, 170% | 0.001, 0%, 161% | 0.001, 0%, 154% | 0.001, 0%, 142% |
| Three stops | 0.231, 45%, 311% | 0.001, 0%, 188% | 0.001, 0%, 179% | 0.001, 0%, 171% | 0.001, 0%, 158% |
| Six stops | 0.103, 13%, 184% | 0.001, 0%, 161% | 0.001, 0%, 156% | 0.001, 0%, 151% | 0.001, 0%, 143% |
| Scattered sunset | 0.073, 24%, 225% | 0.001, 0%, 181% | 0.001, 0%, 174% | 0.001, 0%, 167% | 0.001, 0%, 156% |
| Two stops close together | 10.244, 91%, 6255% | 0.002, 0%, 201% | 0.002, 0%, 168% | 0.002, 0%, 150% | 0.003, 0%, 130% |
| Stops on a line | 0.161, 20%, 195% | 0.001, 1%, 155% | 0.001, 0%, 145% | 0.001, 0%, 138% | 0.001, 0%, 128% |
| Stops in one corner | 0.673, 77%, 682% | 0.001, 3%, 182% | 0.001, 0%, 164% | 0.001, 0%, 153% | 0.001, 0%, 139% |
| Spread | 0.194, 46%, 196% | 0.003, 0%, 114% | 0.001, 0%, 107% | 0.001, 0%, 102% | 0.001, 0%, 96% |
| Opacity | 2.290, 80%, 316% | 0.141, 72%, 190% | 0.049, 13%, 176% | 0.006, 2%, 166% | 0, 0%, 152% |
| A color wheel | 0.272, 100%, 199% | 0.001, 66%, 145% | 0.001, 49%, 139% | 0.001, 39%, 135% | 0.002, 21%, 127% |
| Stops just outside the box | 0.149, 41%, 239% | 0.001, 0%, 190% | 0.001, 0%, 183% | 0.001, 0%, 177% | 0.001, 0%, 166% |
| Thin box | 0.319, 62%, 186% | 0.001, 0%, 129% | 0.001, 0%, 126% | 0.001, 0%, 123% | 0.001, 0%, 117% |
| Missing components | 0.237, 74%, 259% | 0.001, 39%, 183% | 0.001, 32%, 177% | 0.001, 31%, 171% | 0.002, 23%, 161% |
| Black and white stops | 0.692, 35%, 213% | 0.024, 11%, 165% | 0.003, 0%, 157% | 0.003, 0%, 150% | 0.003, 0%, 139% |
| Finch et al., Figure 8: two points make a ramp | 0.323, 16%, 381% | 0.001, 0%, 209% | 0.001, 0%, 191% | 0.001, 0%, 179% | 0.002, 0%, 161% |

- **At 3 it's within 0.002 in every preset but "Opacity"**, at 0.049, which at 4 is 0.006. That one is its two
  transparent stops side by side, made larger by dividing by alpha; `../tension-spline` has it, and finds that
  stops sharing the colors at the ends of their range want more than these presets' 3: at 5, no colors at all can
  put it more than 0.004 past them. "Two stops close
  together" is 0.002 where one tension in the stops' scale left 0.026 at 4, and "Spread" 0.001 where it left 0.085:
  discs sized from the nearest stop can't overlap.
- **"Black and white stops" was added for this,** and is in no table above: eight stops, each at an end of the
  stops' range. With discs and one tension in the stops' scale it's 0.065 past at 3, 0.030 at 4 and 0.004 at 6;
  with each stop's own, 0.003 from 3 on.
- **It keeps the colors as well:** at 3, as much as a tension of 4 in the stops' scale or more, to within 2%, in
  every preset but "Two stops close together", whose 336% there was the overshoot.
- **"A color wheel" and "Missing components" are still partly outside sRGB,** 49% and 32% at 3, without being
  past their stops' colors: as with one tension, that's oklab between those stops and not the sheet.

## What it doesn't cover

How each looks. The weighted average is level at every stop and carries no slope past them, so its stops show as
spots and two stops make a step, not a ramp: the editor's box shows it, and its About text lists the rest. Nothing
here weighs that against the overshoot.

Limits that aren't component by component: gamut mapping in place of clamping, or a limit on the color as it's
drawn. And limiting the biharmonic grid, which has no setting for it.

The range as part of the problem and not a rule on top of it: `../obstacle` has that, and the editor's Past the
stops has it as Solved within, for the series.

A disc held as a disc, not as a ring of points: a pull spread around its rim, as `../lines` tried for a line. And
how the tensioned series looks beside the others, which the numbers here only stand in for.
