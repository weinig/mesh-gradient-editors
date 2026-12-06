# The spline in tension, in the whole plane

`../overshoot` found that the biharmonic series in a box, with tension and stops that hold discs, all but stops
overshooting. This asks whether the box is needed. The thin plate spline is the biharmonic model in the whole
plane, and what WebKit's `freeform-gradient()` draws; the same sheet as a stretched skin as well, ∆²u − τ²∆u = 0,
has a formula there too. It's the spline in tension (Schweikert 1966; in two dimensions Franke 1985, and Mitášová
and Mitáš 1993):

    u(p) = a + Σ wᵢ U(τ |p − pᵢ|),   U(x) = K0(x) + ln(x / 2) + γ,   Σ wᵢ = 0

K0 is the modified Bessel function. U is 0 at a stop, the thin plate spline's r² log r near it, and the harmonic
model's ln r far away. The weights and the constant come from the same small solve as the thin plate spline's, with
no linear part: a skin has no slope to carry far from what holds it. So it's the thin plate spline's code with
another U.

    python3 prototypes/tension-spline/plane.py                    no browser: it runs in JavaScriptCore's shell
    python3 prototypes/tension-spline/plane.py --image out.png    needs Pillow, for a picture

It takes the series' sums and the presets from the freeform editor's source, for the presets with opaque sRGB
stops, in srgb's components. The tension is τ times the box's shorter side. The freeform editor has it too: its
Tension and Stops hold settings are for the thin plate spline's box as well as the series'.

## What it found

In December 2026. How far past the stops' components each goes, the plane's then the box's, with stops that hold
discs of 1%:

| Preset | None | 4 | 8 | 12 | 16 | 24 |
|---|---|---|---|---|---|---|
| Four stops | 0.181, 0.082 | 0.015, 0.055 | 0, 0.013 | 0, 0 | 0, 0 | 0, 0 |
| Three stops | 0.245, 0.066 | 0.009, 0.046 | 0, 0.011 | 0, 0 | 0, 0 | 0, 0 |
| Six stops | 0.089, 0.048 | 0.011, 0.038 | 0, 0.024 | 0, 0.009 | 0, 0.001 | 0, 0.002 |
| Scattered sunset | 0.051, 0.022 | 0.006, 0.021 | 0, 0.016 | 0, 0.009 | 0, 0.004 | 0.001, 0.001 |
| Two stops close together | 0.610, 0.412 | 0.041, 0.060 | 0.002, 0.008 | 0, 0 | 0, 0 | 0, 0 |
| Stops on a line | 0.128, 0.079 | 0.018, 0.058 | 0, 0.024 | 0, 0.002 | 0, 0.002 | 0, 0.003 |
| Stops in one corner | 1.060, 0.371 | 0.064, 0.196 | 0.008, 0.063 | 0, 0.029 | 0, 0.015 | 0.001, 0.002 |
| Spread | 0.246, 0.083 | 0.024, 0.054 | 0, 0.007 | 0, 0 | 0, 0 | 0, 0 |
| Stops just outside the box | 0.191, 0.122 | 0.012, 0.084 | 0, 0.029 | 0, 0.002 | 0, 0.003 | 0, 0.004 |
| Thin box | 0.305, 0.076 | 0, 0.024 | 0, 0.001 | 0, 0 | 0, 0 | 0, 0 |
| Finch et al., Figure 8: two points make a ramp | 0.218, 0.065 | 0.002, 0.036 | 0, 0.001 | 0, 0 | 0, 0 | 0, 0 |

With stops that hold points. The dash is two stops on a line, which the thin plate spline as written here has no
special case for:

| Preset | None | 4 | 8 | 12 | 16 | 24 |
|---|---|---|---|---|---|---|
| Four stops | 0.334, 0.155 | 0.060, 0.114 | 0.009, 0.048 | 0, 0.011 | 0, 0.002 | 0, 0 |
| Three stops | 0.465, 0.155 | 0.042, 0.102 | 0.006, 0.037 | 0, 0.008 | 0, 0.002 | 0, 0 |
| Six stops | 0.192, 0.113 | 0.055, 0.088 | 0.008, 0.059 | 0.002, 0.032 | 0.001, 0.010 | 0, 0.002 |
| Scattered sunset | 0.152, 0.063 | 0.034, 0.066 | 0.005, 0.057 | 0, 0.041 | 0, 0.028 | 0, 0.011 |
| Two stops close together | 9.914, 1.215 | 0.203, 0.303 | 0.088, 0.104 | 0.034, 0.042 | 0.013, 0.017 | 0, 0 |
| Stops on a line | 5.160, 0.191 | 0.072, 0.144 | 0.024, 0.076 | 0.008, 0.032 | 0, 0.009 | 0, 0 |
| Stops in one corner | 1.989, 0.934 | 0.203, 0.493 | 0.067, 0.180 | 0.023, 0.080 | 0.009, 0.051 | 0.001, 0.009 |
| Spread | 0.426, 0.164 | 0.074, 0.114 | 0.013, 0.039 | 0.003, 0.010 | 0, 0.003 | 0, 0 |
| Stops just outside the box | 0.469, 0.317 | 0.055, 0.197 | 0.009, 0.076 | 0.001, 0.017 | 0, 0.004 | 0, 0 |
| Thin box | 1.051, 0.204 | 0.001, 0.048 | 0, 0.005 | 0, 0.001 | 0, 0 | 0, 0 |
| Finch et al., Figure 8: two points make a ramp | – | 0.026, 0.083 | 0.003, 0.024 | 0, 0.005 | 0, 0 | 0, 0 |

How far the box's colors are from their average, with discs, against the series with no tension:

| Preset | The series at 12 | The plane at 4 | 8 | 12 |
|---|---|---|---|---|
| Four stops | 81% | 89% | 77% | 70% |
| Three stops | 79% | 87% | 75% | 68% |
| Six stops | 89% | 93% | 86% | 80% |
| Scattered sunset | 83% | 95% | 87% | 80% |
| Two stops close together | 38% | 53% | 38% | 31% |
| Stops on a line | 78% | 84% | 75% | 69% |
| Stops in one corner | 65% | 77% | 64% | 57% |
| Spread | 73% | 84% | 70% | 62% |
| Stops just outside the box | 84% | 87% | 78% | 71% |
| Thin box | 79% | 75% | 64% | 58% |
| Finch et al., Figure 8: two points make a ramp | 70% | 77% | 64% | 57% |

How far the series' gradient over a box changes when the box is made twice as wide, the stops left where they
were, with discs. The plane's doesn't change:

| Preset | None | 4 | 8 | 12 | 16 | 24 |
|---|---|---|---|---|---|---|
| Four stops | 0.083 | 0.085 | 0.085 | 0.082 | 0.078 | 0.073 |
| Three stops | 0.206 | 0.120 | 0.089 | 0.077 | 0.070 | 0.062 |
| Six stops | 0.029 | 0.037 | 0.048 | 0.053 | 0.055 | 0.056 |
| Scattered sunset | 0.176 | 0.140 | 0.117 | 0.103 | 0.094 | 0.085 |
| Two stops close together | 0.367 | 0.184 | 0.088 | 0.057 | 0.043 | 0.030 |
| Stops on a line | 0.344 | 0.226 | 0.172 | 0.146 | 0.132 | 0.115 |
| Stops in one corner | 0.124 | 0.033 | 0.019 | 0.015 | 0.013 | 0.011 |
| Spread | 0.101 | 0.107 | 0.097 | 0.087 | 0.080 | 0.071 |
| Stops just outside the box | 0.219 | 0.203 | 0.179 | 0.162 | 0.151 | 0.136 |
| Thin box | 0.034 | 0.007 | 0.010 | 0.012 | 0.014 | 0.015 |
| Finch et al., Figure 8: two points make a ramp | 0.086 | 0.051 | 0.040 | 0.036 | 0.033 | 0.029 |

- **In the plane it takes less tension.** With discs the plane is within 0.01 of the stops' colors at 8 in every
  preset, and within 0.07 at 4. The box needs 12 for most and 24 for "Stops in one corner".
- **And keeps about as much color.** The plane at 8 keeps a little less than the series at 12, and at 4 more, in
  all but "Thin box".
- **Points nearly do.** Without discs the plane is within 0.04 at 12 and 0.013 at 16.
- **It doesn't depend on the box.** The series' gradient moves by 0.01 to 0.16 at a tension of 12 when the box doubles,
  and by more with none. The plane's is the same wherever the box's edges are, as the thin plate spline's is. The tension is a
  length, and here it's in the box's shorter side, which is the one thing left that's the box's.
- **It isn't the series' gradient.** At a tension of 12 the two are 0.10 to 0.27 apart: the box's edges are mirrors,
  and the plane has none.
- **What it costs.** A sum over every place for every pixel, as the thin plate spline has, where the series' table
  costs the same however many stops there are; and K0, which is two short polynomials.

So for a gradient from points alone, the spline in tension with small discs and a tension of about 8 is the thin
plate spline WebKit draws with one function changed, and it has none of what was wrong with it: it stays within
the stops' colors, it doesn't run away past them, and it needs no special case for stops on a line.

## What the tension is in

A tension is one over a length, and above it's in the box's shorter side. The other choice is the stops' own
scale: how far the farthest stop is from their center, which is the length the thin plate spline is already fit
in. Then nothing of the box is left in the formula. The least tension, of 1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24 and
up, that keeps the plane's gradient within 0.01 of the stops' components, in the box's shorter side, and that
times the stops' scale:

| Preset | The stops' scale | Points: tension, times the scale | Discs: tension, times the scale |
|---|---|---|---|
| Four stops | 0.52 | 8, 4.2 | 6, 3.1 |
| Three stops | 0.50 | 8, 4.0 | 4, 2.0 |
| Six stops | 0.67 | 8, 5.3 | 6, 4.0 |
| Scattered sunset | 0.81 | 8, 6.5 | 4, 3.2 |
| Two stops close together | 0.69 | 24, 16.7 | 8, 5.6 |
| Stops on a line | 0.61 | 12, 7.3 | 6, 3.6 |
| Stops in one corner | 0.22 | 16, 3.5 | 8, 1.7 |
| Spread | 0.43 | 12, 5.2 | 6, 2.6 |
| Stops just outside the box | 0.87 | 8, 6.9 | 6, 5.2 |
| Thin box | 2.65 | 3, 8.0 | 1.5, 4.0 |
| Finch et al., Figure 8: two points make a ramp | 0.25 | 6, 1.5 | 3, 0.8 |

And with the stops of three presets drawn in toward a corner of the box or its middle, with discs:

| Preset | Drawn toward | As it is | To 75% | 50% | 35% | 25% |
|---|---|---|---|---|---|---|
| Six stops | a corner | 6, 4.0 | 6, 3.0 | 8, 2.7 | 12, 2.8 | 12, 2.0 |
| Six stops | the middle | 6, 4.0 | 6, 3.0 | 8, 2.7 | 12, 2.8 | 12, 2.0 |
| Four stops | a corner | 6, 3.1 | 6, 2.4 | 8, 2.1 | 12, 2.2 | 16, 2.1 |
| Four stops | the middle | 6, 3.1 | 6, 2.4 | 8, 2.1 | 12, 2.2 | 16, 2.1 |
| Scattered sunset | a corner | 4, 3.2 | 6, 3.6 | 6, 2.4 | 8, 2.3 | 12, 2.4 |
| Scattered sunset | the middle | 4, 3.2 | 6, 3.6 | 8, 3.2 | 12, 3.4 | 12, 2.4 |

- **In the stops' scale it's nearly level.** Drawn in to a quarter of their size, the tension the stops need goes
  from 4 or 6 to 12 or 16 in the box's shorter side, and stays between 2 and 3.6 in their own scale. Toward a
  corner or toward the middle makes no difference in the plane, where the series needed more in a corner.
- **Across the presets it's 1.7 to 4 for most, with discs:** 0.8 for two stops alone, and 5.2 and 5.6 for "Stops
  just outside the box" and "Two stops close together".
- **So a tension of about 4 in the stops' scale, with discs, is a default with nothing to choose** and nothing of
  the box in it. Those last two presets are the ones it leaves over 0.01. What "Two stops close together" needs is
  a tension that follows how near the nearest stops are, which nothing here has tried.
- **The discs are still in the box's units** here, 1% of its shorter side. In the stops' scale they'd be a share of
  that.

The editor's Tension in setting has both.

## A tension for each stop

What "Two stops close together" wants is more tension where stops are close. So each stop is given its own: a
number over the distance to its nearest stop, used in that stop's U, and its ring's. It's no longer one sheet's
equation, only the same sum with a tension in each term, and the solve's matrix is no longer symmetric. With discs:
how far past the stops' components, and the colors kept against a tension of 4 in the stops' scale.

| Preset | Stops' scale: 4 | 6 | Nearest stop: 2 | 3 | 4 | 6 |
|---|---|---|---|---|---|---|
| Four stops | 0, 100% | 0, 90% | 0.020, 115% | 0.001, 107% | 0, 100% | 0, 91% |
| Three stops | 0, 100% | 0, 90% | 0.032, 122% | 0.005, 114% | 0, 107% | 0, 98% |
| Six stops | 0, 100% | 0, 94% | 0.021, 105% | 0.002, 101% | 0, 97% | 0, 91% |
| Scattered sunset | 0.001, 100% | 0, 95% | 0.007, 102% | 0, 97% | 0, 93% | 0, 86% |
| Two stops close together | 0.018, 100% | 0, 82% | 0, 60% | 0, 51% | 0, 45% | 0, 39% |
| Stops on a line | 0.002, 100% | 0, 92% | 0.009, 105% | 0.001, 98% | 0, 92% | 0, 84% |
| Stops in one corner | 0, 100% | 0.001, 90% | 0.015, 129% | 0, 116% | 0, 107% | 0, 96% |
| Spread | 0, 100% | 0, 88% | 0.010, 121% | 0, 108% | 0, 99% | 0, 87% |
| Stops just outside the box | 0.006, 100% | 0, 94% | 0.020, 103% | 0.003, 99% | 0, 94% | 0, 87% |
| Thin box | 0.004, 100% | 0, 95% | 0.019, 102% | 0.003, 99% | 0, 96% | 0, 89% |
| Finch et al., Figure 8: two points make a ramp | 0, 100% | 0, 89% | 0.002, 147% | 0, 133% | 0, 123% | 0, 109% |

- **With 3 over the distance to the nearest stop, every preset is within 0.005,** and with 4 within 0.0005,
  "Two stops close together" among them.
- **And it keeps as much of the colors or more:** at 3 it's within 3% of a tension of 4 in the stops' scale, or
  above it, in all but "Two stops close together", whose two near stops are tight spots, which is what stops their slope
  from carrying across the box.
- **It needs nothing but the stops.** No box, no scale, no number to choose: 3 or 4 could be fixed. (Looked at
  harder, below: 5.)

The editor's Tension in has it as Each stop's nearest stop, for the spline.

### Looked at harder

    python3 prototypes/tension-spline/each.py             takes a few minutes
    python3 prototypes/tension-spline/each.py --opacity   all but the first, slow parts

That left three things open: whether the solve can fail, now that its matrix isn't symmetric; the discs, which were
still 1% of the box's shorter side; and the corner in a stop's tension when which stop is nearest changes.

**The disc, from the nearest stop too.** A disc that's a share of the stop's distance to its nearest stop, with the
tension 3 over that distance. Then nothing is measured in the box, and the same stops drawn larger, smaller or
elsewhere make the same gradient. Past the stops' components, and the colors kept against a disc of 1% of the box:

| Preset | 2% of nearest | 5% | 10% | 5%, tension 4 |
|---|---|---|---|---|
| Four stops | 0.001, 100% | 0.001, 101% | 0.006, 104% | 0.001, 96% |
| Three stops | 0.004, 100% | 0.002, 102% | 0.006, 105% | 0.002, 97% |
| Six stops | 0.002, 100% | 0.002, 101% | 0.004, 105% | 0.002, 98% |
| Scattered sunset | 0, 100% | 0.001, 101% | 0.005, 104% | 0.001, 97% |
| Two stops close together | 0, 98% | 0, 98% | 0, 100% | 0, 87% |
| Stops on a line | 0.001, 100% | 0.001, 101% | 0.005, 104% | 0.001, 96% |
| Stops in one corner | 0.001, 100% | 0, 100% | 0.006, 103% | 0, 93% |
| Spread | 0.001, 100% | 0.001, 101% | 0.004, 104% | 0.001, 93% |
| Stops just outside the box | 0.003, 100% | 0.001, 102% | 0.008, 106% | 0.001, 98% |
| Thin box | 0, 100% | 0.002, 103% | 0.007, 107% | 0.002, 100% |
| Finch et al., Figure 8: two points make a ramp | 0, 100% | 0.001, 102% | 0.004, 106% | 0.001, 95% |

5% is within 0.002 in every preset. The 10% column is one ring of 8, which is too few for its size; with a second
ring one step in, as the editor's wide discs have, 10% is within 0.002 too.

**Random stops.** 200 gradients of each kind, with 2 to 24 stops and random colors, in boxes from square to twice
as wide, at a tension of 3. "Off the stops" is the worst miss of a stop's color at the stop.

| Kind | Disc | Solves failed | Worst condition | Off the stops | Past the stops: median, 9 in 10, worst |
|---|---|---|---|---|---|
| Scattered | 1% of the box | 0 | 3 × 10⁶ | 3 × 10⁻¹³ | 0, 0.001, 0.064 |
| | 5% of nearest | 0 | 6 × 10⁵ | 2 × 10⁻¹⁴ | 0, 0.001, 0.002 |
| | none | 0 | 3 × 10² | 2 × 10⁻¹⁵ | 0.004, 0.016, 0.029 |
| Scattered, each black or white | 1% of the box | 0 | 5 × 10⁶ | 5 × 10⁻¹³ | 0.002, 0.012, 0.085 |
| | 5% of nearest | 0 | 7 × 10⁵ | 2 × 10⁻¹⁴ | 0.001, 0.010, 0.029 |
| | none | 0 | 4 × 10² | 3 × 10⁻¹⁵ | 0.032, 0.056, 0.095 |
| In clusters of three, 3% across | 1% of the box | 0 | 3 × 10⁶ | 2 × 10⁻¹¹ | 0.002, 0.378, 36 |
| | 5% of nearest | 0 | 8 × 10⁵ | 3 × 10⁻¹⁴ | 0, 0, 0 |
| | none | 0 | 8 × 10² | 8 × 10⁻¹⁵ | 0, 0, 0.004 |
| On a line | 1% of the box | 0 | 1 × 10⁷ | 2 × 10⁻¹² | 0, 0.013, 1.8 |
| | 5% of nearest | 0 | 9 × 10⁵ | 3 × 10⁻¹⁴ | 0, 0, 0.001 |
| | none | 0 | 6 × 10² | 4 × 10⁻¹⁵ | 0, 0.006, 0.018 |
| Within 0.0001 of a line | 1% of the box | 0 | 2 × 10⁶ | 2 × 10⁻¹² | 0, 0.016, 3.6 |
| | 5% of nearest | 0 | 7 × 10⁵ | 2 × 10⁻¹⁴ | 0, 0, 0.001 |
| | none | 0 | 6 × 10² | 4 × 10⁻¹⁵ | 0, 0.007, 0.023 |
| On a grid | 1% of the box | 0 | 3 × 10⁵ | 1 × 10⁻¹⁴ | 0, 0.001, 0.001 |
| | 5% of nearest | 0 | 3 × 10⁵ | 1 × 10⁻¹⁴ | 0, 0.001, 0.002 |
| | none | 0 | 2 × 10² | 2 × 10⁻¹⁵ | 0.006, 0.017, 0.057 |
| In pairs 0.001 apart | 1% of the box | 0 | 7 × 10⁶ | 3 × 10⁻¹³ | 0, 0, 0.114 |
| | 5% of nearest | 0 | 1 × 10⁶ | 6 × 10⁻¹⁴ | 0, 0, 0.001 |
| | none | 0 | 1 × 10³ | 2 × 10⁻¹⁴ | 0, 0, 0.005 |

- **The solve never failed,** in 4,200 gradients, and its condition number stays under 10⁷, which double
  precision takes easily. That isn't a proof.
- **With random colors, a disc of 5% of the way to the nearest stop is never more than 0.002 past the stops'
  colors,** in 1,200 gradients, with 4 in place of 3 the same.
- **Random colors flatter it.** A stop is only past the stops' colors near a stop at an end of their range, and
  with random colors few are. With every stop black or white all of them are, and at 3 one gradient in ten is 0.010
  past or more, the worst 0.029: the sheet sags between two stops of one color when a slope arrives from a third.
- **A disc of 1% of the box fails when stops are closer than the discs are wide:** here the rings of different
  colors cross, and the gradient goes anywhere. The editor leaves out a ring's points that are nearer another
  stop; sizing the disc from the nearest stop needs no such rule, since the discs can't meet.
- **With no discs the spline in tension is alone within 0.03** for scattered stops, and 0.06 on a grid.

**Which disc and which tension,** then, for stops each black or white: 200 gradients of each, past the stops in
9 of 10 and at worst, and the colors kept against the same disc at 4.

| Disc | 3 | 4 | 5 | 6 | 8 |
|---|---|---|---|---|---|
| 2% of nearest | 0.019, 0.041, 106% | 0.004, 0.014, 100% | 0, 0.002, 95% | 0, 0.001, 91% | 0, 0.001, 85% |
| 5% | 0.012, 0.030, 106% | 0.002, 0.009, 100% | 0.002, 0.003, 96% | 0.002, 0.003, 92% | 0.003, 0.004, 87% |
| 10%, two rings, 2 to 10 stops | 0.002, 0.014, 105% | 0.002, 0.005, 100% | 0.002, 0.003, 97% | 0.002, 0.003, 94% | 0.003, 0.003, 90% |

So 3 is too little. 4 with a 5% disc is within 0.002 nine times in ten and 0.009 at worst, and 5 within 0.003
always, for 4% of the colors. Past 5 nothing is gained; what's left is probably the ring of 8 not being a disc.

**"Opacity"** is the one preset left past its stops in the editor's measurement, 0.049 at 3. Its stops are blended
premultiplied, and a color is what's left after dividing by alpha. In the premultiplied components and alpha it's
0.012 past at 3 and 0.002 at 4, like the black or white stops: it has two transparent stops side by side. Dividing
by alpha then makes that 0.145 at 3 and 0.050 at 4 where alpha is 0.05 or more, and 0.020 and 0.001 where alpha is
0.2 or more. Times alpha, which is how much of it shows, it's 0.008 and 0.003.

**The most any colors can do.** Random colors flattered it, and black or white stops are one hard choice among
many. The gradient is each stop's color times that stop's share of it, where a stop's share is the gradient with
that stop 1 and the rest 0. So with components from 0 to 1, the furthest past them the gradient can be at a place,
for the worst colors there could be, is half of what the sizes of the shares add up to over 1. That's the Lebesgue
function of interpolation, and it has no colors in it. It's 0 where the gradient is an average of the stops'
colors. Its most over the box, with a 5% disc and a ring of 6:

| Preset | Thin plate spline | One tension, 4 in the stops' scale | Each stop's own: 4, points | 3 | 4 | 5 | 8 |
|---|---|---|---|---|---|---|---|
| Four stops | 0.484 | 0 | 0.020 | 0.002 | 0.002 | 0.002 | 0.003 |
| Three stops | 1.051 | 0 | 0.021 | 0.003 | 0.003 | 0.003 | 0.004 |
| Six stops | 0.409 | 0.013 | 0.031 | 0.009 | 0.003 | 0.003 | 0.004 |
| Scattered sunset | 0.897 | 0.043 | 0.035 | 0.014 | 0.002 | 0.002 | 0.004 |
| Two stops close together | 10.6 | 0.084 | 0.010 | 0.001 | 0 | 0 | 0 |
| Black and white stops | 0.990 | 0.069 | 0.064 | 0.035 | 0.015 | 0.003 | 0.004 |
| Stops on a line | 7.59 | 0.011 | 0.027 | 0.004 | 0.002 | 0.002 | 0.003 |
| Stops in one corner | 3.29 | 0.001 | 0.021 | 0.002 | 0.001 | 0.001 | 0.002 |
| Spread | 0.675 | 0 | 0.018 | 0.002 | 0.002 | 0.002 | 0.003 |
| Stops just outside the box | 0.854 | 0.035 | 0.040 | 0.020 | 0.004 | 0.003 | 0.003 |
| Thin box | 1.138 | 0.026 | 0.028 | 0.005 | 0.002 | 0.003 | 0.004 |

And for 200 gradients of 3 to 24 scattered stops, in 1 of 2, 9 of 10 and at worst:

| | 1 of 2 | 9 of 10 | Worst |
|---|---|---|---|
| Thin plate spline | 2.2 | 4.4 | 17.6 |
| One tension, 4 in the stops' scale, disc 1% of the box | 0.260 | 0.462 | 8.0 |
| Each stop's own: 4, points | 0.038 | 0.055 | 0.083 |
| 3, disc 5% | 0.023 | 0.035 | 0.052 |
| 4, disc 5% | 0.006 | 0.013 | 0.022 |
| 5, disc 5% | 0.002 | 0.003 | 0.004 |
| 8, disc 5% | 0.002 | 0.004 | 0.004 |

- **At 5, no colors can put it more than 0.004 past them,** in any preset or any of the 200. That's a bound, not a
  sample of colors. At 4 some can by 0.022, and at 3 by 0.052.
- **Past 5 it doesn't improve:** 0.002 to 0.004 is what the ring leaves.
- **The thin plate spline's is 2 for a usual gradient:** with the wrong colors it can be twice the whole range
  past them. One tension in the stops' scale, which did well on the presets, is 0.26 for a usual scattering,
  because scattered stops have close pairs and its discs are in the box.

The editor's numbers give this for the spline's box and the series', for the stops as they are.

So the number is 5, and with it and the 5% disc the spline in tension is, to within 0.004, an average of the stops'
colors everywhere, while still passing through every stop.

**A disc with no ring.** A ring of 8 makes nine terms of every stop. One term whose U is level out to the disc's
rim and starts from there, U(τ (r − radius)) past the rim, would be one. It's worse than no disc: the presets are
up to 0.042 past at 4 with a 5% disc, where the ring is within 0.002 and a point alone does better, and wider
is worse. One term can only be level about its own stop, and the others' terms still slope across the disc. The
ring's points are what hold the slope down.

**A ring of fewer points** does as well. A 5% disc, for the presets and for 200 gradients of black or white stops:

| Points | At 4: black or white past in 9 of 10, at worst; presets' worst | At 5 | From a ring of 12, at worst | From itself turned half a step |
|---|---|---|---|---|
| 3 | 0.003, 0.012; 0.002 | 0.001, 0.002; 0.002 | 0.010 | 0.008 |
| 4 | 0.002, 0.010; 0.002 | 0.002, 0.002; 0.002 | 0.003 | 0.003 |
| 5 | 0.002, 0.009; 0.002 | 0.002, 0.003; 0.002 | 0.001 | 0.001 |
| 6 | 0.002, 0.009; 0.002 | 0.002, 0.003; 0.003 | 0.001 | 0.001 |
| 8 | 0.002, 0.009; 0.002 | 0.002, 0.003; 0.003 | 0 | 0 |

Even three keep it within the stops' colors as well as eight. What fewer cost is that the gradient depends on
which way the ring is turned: 0.008 with 3, 0.003 with 4, and 0.001, under half a step of 8-bit color, from 5. So
a ring of 5 or 6 is enough, which is six or seven terms a stop in place of nine. The editor's ring is 6 when the
disc is sized from the nearest stop; the tables above this were made with 8.

**Wider discs.** A stop's spread makes its disc wider: up to 40% of the way to the nearest stop, where two stops'
discs are still a fifth of the way apart. With the ring's points 5% of that distance apart, 8 to 48 of them, and
a second ring from 10%: a 20% disc is within 0.003 in every preset and a 40% disc within 0.014, whatever the
tension, and in 360 random gradients of 2 to 6 stops within 0.015. A wider disc keeps more of the colors: about 113%
at 20%, and 126% at 40%.

**The corner.** A stop dragged across "Six stops" in 400 steps, past the others. The most the gradient changes
from one step to the next is 0.017, and the most that change itself changes is 0.005, the same as with a nearest
distance that changes smoothly (the power mean of the distances, with powers −8 and −4), and about the same as
with one tension in the stops' scale (0.017 and 0.004). The corner doesn't show.

The editor now sizes the discs this way when the tension is each stop's own: 5% of the way to the nearest stop, to
40% with the stop's spread.

- **What isn't known.** Why the solve doesn't fail. And whether something that knows a stop's neighbors' colors,
  and not only how far the nearest is, would do with less tension.

## As the stops are edited

`moves.py` asks what each way does when a stop arrives, and when two meet. It runs as `each.py` does.

    python3 prototypes/tension-spline/moves.py

**A stop added where the gradient already has its color.** It says nothing new, so the gradient might stay as it
is. How far it changes, anywhere in the box, in a color's components: for 300 gradients of 3 to 12 scattered
stops and a place each, in 1 of 2, 9 of 10 and at worst, apart by whether the new stop is then some stop's
nearest.

| | It is | It isn't |
|---|---|---|
| Thin plate spline | 0, 0, 0 | 0, 0, 0 |
| One tension, 8 in the box, points | 0, 0, 0 | 0, 0, 0 |
| One tension, 4 in the stops' scale, points | 0.011, 0.030, 0.117 | 0.020, 0.136, 0.356 |
| One tension, 4 in the stops' scale, disc 1% of the box | 0.030, 0.054, 0.484 | 0.033, 0.088, 0.243 |
| Each stop's own, 5, points | 0.041, 0.100, 0.214 | 0, 0, 0 |
| Each stop's own, 5, disc 5% | 0.044, 0.105, 0.228 | 0.010, 0.017, 0.023 |
| Its own, from a smooth nearest distance, power 2 | 0.030, 0.067, 0.207 | 0.007, 0.018, 0.039 |

In the presets, with each stop's own tension of 5 and a disc of 5%, it's 0.05 to 0.15 for half of the places and
up to 0.35; "Two stops close together" is the one preset under 0.03. By how near the new stop is to the stop it's
nearest, as a share of that stop's nearest distance before, in 1 of 2 and at worst:

| | Under 0.25 | 0.25 to 0.5 | 0.5 to 1 | 1 to 2 | Over 2 |
|---|---|---|---|---|---|
| Each stop's own, 5, disc 5% | 0.132, 0.250 | 0.079, 0.153 | 0.035, 0.091 | 0.018, 0.065 | 0.016, 0.041 |

**Two stops brought together.** "Six stops", its second stop moved toward its first, to a share of the way apart.
First with the first's color, where the two are one stop said twice: how far the gradient is from the one without
the second stop. Then with its own color: how far past the stops' components.

| Share | Thin plate spline | One tension, 4 in the stops' scale, points | Each stop's own, 5, disc 5% | | Thin plate spline | One tension | Each stop's own |
|---|---|---|---|---|---|---|---|
| 1 | 0.401 | 0.446 | 0.471 | | 0.184 | 0.019 | 0.001 |
| 0.5 | 0.200 | 0.242 | 0.264 | | 0.167 | 0.026 | 0.001 |
| 0.2 | 0.096 | 0.093 | 0.191 | | 0.252 | 0.064 | 0.001 |
| 0.1 | 0.062 | 0.044 | 0.253 | | 0.477 | 0.172 | 0.001 |
| 0.05 | 0.045 | 0.022 | 0.305 | | 0.880 | 0.372 | 0.001 |
| 0.01 | 0.027 | 0.006 | 0.397 | | 3.740 | 1.633 | 0.000 |
| 0.001 | 0.018 | 0.003 | 0.479 | | 28.590 | 11.901 | 0.000 |

- **A fixed sheet doesn't notice a stop that agrees with it.** The thin plate spline, and the spline in tension
  with one tension fixed in the box and stops that are points, are each the least of an energy that doesn't
  depend on the stops. A stop where the gradient already has its color leaves that least where it was: 0 to the
  last digit.
- **Each stop's own tension does, by 0.04 for half and 0.1 for a tenth,** ten to twenty-five steps of 8-bit color,
  when the new stop is some stop's nearest, as it was for two in three. Nearer than a quarter of the way it's
  0.13 for half. The new stop halves or quarters its neighbor's reach, and the gradient is redrawn around both.
- **One tension in the stops' scale changes too, less:** the new stop moves the stops' center and their scale, and
  so every stop's tension. And a disc is a new thing held, flat, wherever it's put.
- **Two stops of one color, brought together, don't become one stop.** With one sheet they do: the gradient comes
  to the one without the second stop, within 0.003 or 0.018. With each stop's own tension it goes away from it
  from a fifth of the way in, to 0.48: both stops' tensions grow without limit as they close, each reaches no
  further than the other, and the pair ends as a pinprick of its color in a gradient of the other stops'. When
  the two are at the same place the last is used, alone, with its reach back: a jump of 0.48.
- **That is the same thing that keeps it within the stops' colors.** Two stops of different colors a thousandth
  of the way apart put the thin plate spline 29 past them and one tension 12; each stop's own, nothing. It gets
  there by taking the pair out of the gradient.
- **A smooth nearest distance, or one that stops shrinking, doesn't get both.** The smooth one changes about a
  quarter less and still loses the pair. A tension from no nearer than 0.1 of the stops' scale loses less of the
  pair (0.29 for 0.48) and then goes 0.36 past it at a thousandth apart; from no nearer than 0.3, 0.17 and 2.2.

How far past the stops' components each goes, for 200 gradients of 3 to 24 scattered stops each black or white,
and for 200 of pairs of stops 0.02 apart, in 9 of 10 and at worst:

| | Scattered | Pairs |
|---|---|---|
| Thin plate spline | 2.4, 31 | 15, 257 |
| One tension, 8 in the box, points | 0.59, 2.4 | 1.5, 5.6 |
| One tension, 4 in the stops' scale, points | 0.79, 3.1 | 2.3, 5.6 |
| Each stop's own, 5, disc 5% | 0.002, 0.003 | 0.000, 0.002 |
| Its own, from no nearer than 0.1 of the stops' scale | 0.002, 0.118 | 0.013, 0.102 |
| From no nearer than 0.3 | 0.069, 0.729 | 0.306, 0.734 |

So there are three things to want, and nothing here has all three: a gradient that stays within its stops'
colors, one that a stop which agrees with it doesn't change and that two stops become one in, and one with
nothing in it but the stops. The thin plate spline has the last two. One tension fixed in the box has the second
and, with enough tension for the stops at hand, most of the first. Each stop's own tension has the first and the
last. The second is what an editor shows: with each stop's own tension a gradient shifts under a stop as it's
dropped in, and two stops dragged together fade out of it.

### How they look

`looks.py` draws the ways side by side, the presets or two stops brought together, with no browser:

    python3 prototypes/tension-spline/looks.py out.png
    python3 prototypes/tension-spline/looks.py --meet out.png

- **Each stop's own tension looks much the same at 3, 5 and 8,** and like one tension in the stops' scale where the
  stops are evenly spread. At 8 the stops begin to read as spots on a level ground; at 3 they run together most.
- **Two stops brought together are plain to see.** With one sheet the pair stays one dark patch the size it was.
  With each stop's own tension the patch shrinks with the distance, to a dot, and the ground around it turns to
  the other stops' colors.
- **"Two stops close together" is a small black and white mark on grey** with each stop's own tension, where one
  tension gives the two a lobe each a third of the box across, and the thin plate spline, clipped, a box that's
  half black and half white.

### A stop's term at more than one scale

`scales.py` tries to keep the pair. A stop's U becomes a mix of U at several tensions: a share from its nearest
stop, for the sharp turn, and the rest from the stops' scale or from every other stop, for the reach.

    python3 prototypes/tension-spline/scales.py
    python3 prototypes/tension-spline/scales.py --image out.png

The most any colors could be past the stops, for 150 gradients of 3 to 24 scattered stops and 150 of pairs 0.02
apart, in 9 of 10 and at worst; a stop added where the gradient has its color, in 1 of 2 and 9 of 10; and "Six
stops" with its second stop a hundredth and a thousandth of the way from its first, in its color: how far from
the gradient without it.

| A stop's U | Scattered | Pairs | A stop added | Two as one: 0.01, 0.001 |
|---|---|---|---|---|
| Its nearest alone, 5 | 0.003, 0.005 | 0.001, 0.002 | 0.031, 0.107 | 0.397, 0.479 |
| One tension, 4 in the stops' scale | 0.693, 1.235 | 2.215, 3.164 | 0.032, 0.062 | 0.035, 0.040 |
| Half its nearest, half the stops' scale | 0.041, 0.059 | 0.001, 0.003 | 0.028, 0.082 | 0.315, 0.405 |
| A quarter its nearest, the rest the scale | 0.111, 0.145 | 0.028, 0.047 | 0.028, 0.069 | 0.229, 0.312 |
| Every other stop alike | 0.179, 0.268 | 0.189, 0.325 | 0.029, 0.053 | 0.209, 0.286 |
| Half its nearest, half every other stop | 0.027, 0.047 | 0.001, 0.002 | 0.030, 0.084 | 0.342, 0.430 |

- **A mix loses the pair more slowly, and still loses it.** Every mix is further from one stop at a thousandth
  than at a hundredth, with no sign of settling. Any share of a tension that grows as the stops close leaves the
  stop at the bottom of a well in its own term, as deep as the log of how close they are: the stop keeps its
  color, at a point, and the rest of its term has less and less to do with it.
- **And it pays for the reach with the bound,** ten times or more: 0.04 to 0.27 for 0.005.
- **So the sharp turn has to belong to the pair's difference, not to each stop.** Two close stops want one wide
  term for what they share and one narrow one for how they differ. That's a hierarchy of the stops, which nothing
  here tries, and which would have its own jumps where the grouping changes.

## What it doesn't cover

How it looks in the editor beside the grid models. A disc held as a disc and not as a ring of points. A proof
that the solve can't fail. A hierarchy of the stops. `../natural` and `../obstacle` look at two other ways to get
what `moves.py` asks for.
