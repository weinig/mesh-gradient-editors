# Bounded biharmonic shares

Jacobson, Baran, Popović and Sorkine's weights from "Bounded Biharmonic Weights for Real-Time Deformation" (2011), as a
gradient. Each stop gets a share of every pixel: 1 at itself and 0 at the other stops, never under 0, adding to 1, and
bending as little as they can together. The color is the stops' colors mixed by the shares.

    python3 prototypes/bounded-biharmonic/measure.py look|twins|agree|weights|cost|draw      it needs NumPy

`compare.png`, top to bottom: the biharmonic, this, the stand-in from `../standing-in`, the shadowed average. Left to
right: six stops, 5, 8 and 12 at random, a white stop beside a dark one, and the second of the six at weight -4, 4 and 12.

## How it differs from the definition

The definition keeps the *color* within the stops' colors. This keeps every *share* from going under 0, which is
stricter. In return the shares don't depend on the colors: new colors or weights are a mix again, with no solve.
Moving a stop is a solve.

## What was found

On a grid of 72 by 48. The first two columns are over eight gradients at random, the third over ten.

| | From the clamped biharmonic | Bending, against the biharmonic | A stop that agrees: 1 of 2, worst | A twin .125, .063, .021 away |
|---|---|---|---|---|
| Bounded biharmonic | 0.131 | 1.56 | 0.063, 0.162 | 0.029, 0.023, 0.016 |
| Stand-in | 0.148 | 2.16 | 0.067, 0.116 | 0.013, 0.008, 0.005 |
| Shadowed average | 0.154 | 2.20 | 0.057, 0.106 | 0.018, 0.013, 0.009 |

- **The smoothest of the three,** and the nearest to the biharmonic, though not by a lot.
- **It has what every model of its kind has.** Shares that are smooth and never under 0 are level at every stop, so a
  stop that agrees changes it.

## Weights

Nothing in the solve takes a weight. Here each share is multiplied by 2^weight and they're made to add to 1 again. The
share of the box the second of the six has:

| Weight | -12 | -4 | -2 | -1 | 0 | 1 | 2 | 4 | 12 |
|---|---|---|---|---|---|---|---|---|---|
| Bounded biharmonic | 0.3% | 4.6% | 10% | 14% | 19% | 24% | 30% | 40% | 66% |
| Stand-in | 3.6% | 10% | 15% | 17% | 19% | 22% | 25% | 31% | 55% |
| Shadowed average | 0% | 0.4% | 4.2% | 10% | 19% | 32% | 58% | 92% | 100% |

The amounts are good up to about 4. At 12 it has hard scalloped edges, where the other shares reach 0 or near it.

## What it costs

A solve over the whole box with a layer for each stop, where the definition has one for each color component. From
nothing it took 260 to 640 rounds here, each a transform there and back of every layer, and after 80 to 200 rounds
it was still off by 0.014 to 0.004. It wasn't solved on a GPU.

It's in the freeform editor as Bounded biharmonic, solved on the CPU with tables of 32 by 32 cosines, going on from the
last answer when a stop moves. From nothing it settles in 0.1 to 1.4 s for most presets, and 2 to 6 s or more for the
ones with the most stops, a few milliseconds a frame. Drawing it is a sum of the tables, and a new color or weight needs
no solve.

Two things it needed there:

- **Stops close together.** A table can't go from 1 to 0 in less than its finest wave. Two stops 0.3% of the box apart
  had shares from -3.5 to 4.5, and never settled. Now as two stops come within 2.5 samples, what they're held to goes
  from 1 and 0 to a half each, and the way from one to the other is put back when the shares are read. The shares stay
  within 0.03 of 0 to 1, each stop keeps its color, and two in one place are an even mix.
- **A pull that starts weak.** With a strong pull all along the solve crept, and said it had settled up to 0.18 off,
  so the shares depended on where a stop had come from. At 30 for 200 steps and then 300, they don't, to 0.01.
