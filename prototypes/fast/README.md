# Making the definition and the biharmonic fast

The definition (`docs/freeform.md`) and the biharmonic with mirrored edges, solved and drawn faster in the freeform
editor, with the same answers.

    python3 prototypes/fast/solve.py --against 6b15f15   the solves in script, and how far the answers moved
    python3 prototypes/fast/speed.py --against 6b15f15   the GPU's part, in Safari; --steps for the grid's accuracy
    python3 prototypes/fast/small.py                     how far a small drawing scaled up is off

## Solving, in script

On an M3 Max, in milliseconds, the best of many:

| | Definition before | after | Series before | after |
|---|---|---|---|---|
| Three stops | 6.1 | 2.6 | 0.28 | 0.09 |
| Six stops | 15.2 | 6.0 | 0.60 | 0.19 |
| Black and white stops, 8 | 7.0 | 2.9 | 0.80 | 0.26 |
| Thin box, 3 | 25.5 | 10.9 | 0.37 | 0.12 |
| 8 at random | 26.2 | 9.6 | 0.81 | 0.27 |
| 16 at random, with alpha | 177 | 52 | 1.7 | 0.6 |
| 32 at random, with alpha | 234 | 56 | 3.6 | 1.4 |

The first solve on a page, before the script is compiled, takes two to four times as long. The definition's colors are
within 1e-9 of the old ones. Where the hull's solve has equal places to choose from, as with Spread, it can hold
others, and be up to 0.002 from the old one, which is the tolerance. The series' pulls are within 6e-9 of the old
ones, which were cut short: summed fifty times further, the old sum comes to the new one, to 4e-11.

What the definition's solve does differently:

- **One inverse.** The spline's own system was solved again for each place held. It's inverted once.
- **One factorization.** The holds' system was built and solved afresh each round. It's symmetric, so it's now
  factored as L Lᵀ, and L is kept from round to round up to the first hold that was let go. With no tension and stops
  all on a line it isn't definite, and is solved outright as before.
- **What a held place does everywhere is worked out once,** with the spline's points already against it, so a round's
  sheet is one sum over the holds. Between two of the grid's places U is one of nx × ny numbers, looked up.
- **U is two polynomials and one logarithm,** not a loop.
- **The hull gives up on a plane at the first color past it,** and makes no arrays for the ones it tries.

And the series': a stop's pull on itself took 4000 terms that fall off as 1 / m³. Σ cos(m θ) / m³ has a closed form,
so it's taken off and added back, and a few terms are left. The table is summed stop by stop in one flat array.

## Drawing, on the GPU

At 2048 by 1366, in milliseconds:

| | Every pixel before | after | 256 across before | after |
|---|---|---|---|---|
| Definition, 4 stops | 4.8 | 2.2 | 0.6 | 0.3 |
| Definition, 8 stops | 9.3 | 3.8 | 0.9 | 0.5 |
| Definition, 16 stops | 11.8 | 4.8 | 1.1 | 0.5 |
| Series, 64 cosines | 85 | 0.8 | 4.8 | 0.7 |
| Series, 32 cosines | 18 | 0.5 | 1.3 | 0.4 |

"256 across" fills the grid and every coarser level, which the editor's views read, and scales it up.

The series was adding up its whole table at every pixel. Every pixel in a column has the same cosines across, so
those sums are done once for the column, and a pixel is left one sum of 64 and not 4096. It takes the same time for
any number of stops. The definition's U is polynomials in the shader too.

## Small and scaled up

The furthest any color is off at a texel for every 8 by 8 pixels, in steps of 1/255: 0.1 to 0.9 for the definition
over the presets and 0.00 to 0.11 for the series. With 8 and 16 stops at random, some very close together, it's 1.9
and 2.6 for the definition and 0.2 and 0.6 for the series. The editor already draws this way with Drawn set to its
grid, so nothing was added.

## The grid

The biharmonic grid solves twice when stops are points, the second time with each held texel's color corrected for
where in the texel the stop is. The second solve repeated the first from nothing. It now starts from the first's
answer, on the coarser levels it already has, and takes 8 steps. With natural edges or tears it's still
solved from nothing: started from the first's answer, three stops made a plane that was off by up to 0.2.

Milliseconds for a whole solve:

| | Before | After |
|---|---|---|
| 256 across | 25 | 17 |
| 512 across | 39 | 27 |
| 1024 across | 95 | 66 |

It's as near the series as it was: over four presets at twelve heights each, 0.0033 off at worst on average and
0.0100 at most, where it was 0.0039 and 0.0140. More steps bring it no nearer: what's left is 32-bit noise and the grid's
own coarseness. With
8 stops at random, two of them close together, that's 0.87 of a color's range at 256 across, 0.27 at 512 and 0.04 at
1024. So for stops that are points the series is the way to draw the biharmonic: exact, and 0.3 ms to fit and 0.8 ms to
draw against 27. The grid is for what the series has no formula for: lines, tears, and edges that aren't mirrors.

## Left

- **The definition's solve is now most of its cost.** It takes 8 to 32 rounds from nothing. Starting from the last
  frame's holds while a stop is dragged would save most of them, but the answer would then depend, within the
  tolerance, on how the stop got there.
- **The solve on the GPU** wasn't tried. Each round depends on the last, and reading an answer back costs a frame.
