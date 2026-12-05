# The biharmonic model on a triangle mesh

The renderer solves the biharmonic model on a grid of texels. Boyé, Barla and Guennebaud's "A Vectorial Solver for
Free-form Vector Gradients" (2012) solves it on a triangle mesh fitted to the curves and points instead, and draws
the triangles. `mesh.py` is a first look at that: stops only, mirrored edges, and the simplest elements.

    python3 prototypes/mesh/mesh.py                      needs NumPy and SciPy
    python3 prototypes/mesh/mesh.py --image out.png      and Pillow, for a picture of the gradient and its triangles

## What it does

- The mesh has a vertex at each stop, six more around it, and is fine near the stops and coarser away from them. It
  is a Delaunay triangulation refined by adding the circumcenters of triangles that are too big or too thin.
- The solve is the mixed method of Jacobson et al. (2010) on linear triangles: the squared Laplacian, from the
  mesh's cotangent Laplacian and each vertex's share of the area. Asking nothing at the box's sides gives the
  renderer's mirrored edges. The paper uses quadratic patches from cubic elements, which this doesn't.
- It compares the result with the same problem solved outright on a 601 × 401 grid whose corners the stops are on.

## What it found

In November 2026, for the editors' "Scattered sunset", in a color's components from 0 to 1:

| Vertices | Triangles | Meshing | Solving | Mean | Furthest |
|---|---|---|---|---|---|
| 257 | 480 | 0.01 s | 0.00 s | 0.0056 | 0.039 |
| 474 | 905 | 0.02 s | 0.00 s | 0.0039 | 0.035 |
| 1013 | 1954 | 0.06 s | 0.01 s | 0.0011 | 0.016 |
| 2573 | 5022 | 0.20 s | 0.02 s | 0.0003 | 0.005 |
| 7838 | 15458 | 0.70 s | 0.09 s | 0.0001 | 0.001 |

The mesh and the grid come to the same gradient. A step of 8-bit color is 0.004, so about 2,500 vertices are
within a step everywhere. With linear triangles that is no fewer unknowns than a grid needs when its stops are on
its corners; what the mesh buys is that the stops are always on vertices, wherever they are and whatever the box's
size.

## What it doesn't cover

Lines, tears, slopes, blur, natural edges, and quadratic patches.
