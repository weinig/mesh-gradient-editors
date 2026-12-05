# The biharmonic model as a cosine series

For stops in a box with mirrored edges, the biharmonic model has an answer that can be written down: no grid, no
mesh, and nothing to iterate. `series.py` computes it and compares the grid with it.
The freeform editor's Biharmonic series box draws it.

    python3 prototypes/series/series.py                     needs NumPy and SciPy
    python3 prototypes/series/series.py --image out.png     and Pillow, for a picture

## The form

The box is `aspect` wide and 1 high. The gradient is

    u(x) = c + Σ w(i) G(x, p(i))        with Σ w(i) = 0

where p(i) are the stops, and G is the surface a single pull at p makes in a box with mirrored edges:

    G(x, p) = Σ ε(m) ε(n) cos(m π x / aspect) cos(n π y) cos(m π p.x / aspect) cos(n π p.y) / λ(m, n)²
    λ(m, n) = (m π / aspect)² + (n π)²,   ε(0) = 1 and the others 2,   over every m and n but both 0

- The weights w and the constant c make u each stop's color at the stop: a linear solve with one more unknown than
  there are stops, per color component. Six stops take 16 ms here, nearly all of it summing G between the stops.
- With the weights known, u is itself a cosine series, so a table of its cosines draws it at any size: an inverse
  cosine transform, or a sum per pixel.
- It is the thin-plate spline's kin: the spline is the same sum with r² log r for G, which is the pull's surface
  with no box. G is r² log r plus what the mirrored edges add.
- The sum over n has a closed form, which leaves one fast sum over m. The script uses that as the exact answer.

## What it found

In November 2026, for the editors' "Scattered sunset", in a color's components from 0 to 1 (a step of 8-bit color
is 0.004):

The grid of `../mesh/mesh.py`, stops on its corners, against the exact answer:

| Grid | Mean | Furthest |
|---|---|---|
| 301 × 201 | 0.000052 | 0.000143 |
| 601 × 401 | 0.000015 | 0.000041 |
| 1201 × 801 | 0.000004 | 0.000012 |

So the grid converges to it, a quarter of the error for each doubling.

The cosines cut off, against the exact answer:

| Cosines | Mean | Furthest |
|---|---|---|
| 8 × 8 | 0.001019 | 0.0129 |
| 16 × 16 | 0.000132 | 0.0030 |
| 32 × 32 | 0.000009 | 0.0007 |
| 64 × 64 | 0.000001 | 0.0002 |

16 × 16 cosines are within a step of 8-bit color everywhere. The furthest error is at the stops, where the surface
bends most.

## What it doesn't cover

Lines, tears, slopes, blur, stops with a size, and natural edges.

A line of held colors can be many stops in a row. Tried once, outside this script, with a straight line and two
stops: the gradient settles as the stops on the line double (it changed by 0.0005 from 25 to 50, and 0.00006 from
200 to 400), the solve stays well behaved, and 64 × 64 cosines still draw it to 0.00005. A two-sided line would
need pulls of a second kind, a pair of opposite pulls either side of it, which nothing here tries. Ilbery et al.,
"Biharmonic diffusion curve images from boundary elements" (2013), is that method with no box.
