#!/usr/bin/env python3
# The biharmonic model solved on a triangle mesh fitted to the stops, where the renderer solves it on a grid of
# texels. A first look at the approach of Boyé, Barla and Guennebaud, "A Vectorial Solver for Free-form Vector
# Gradients" (2012): stops only, and the simplest elements. See README.md.
#
#   python3 prototypes/mesh/mesh.py                      how near the mesh's answer is to a fine grid's, mesh by mesh
#   python3 prototypes/mesh/mesh.py --image out.png      and a picture of the finest mesh's gradient and its triangles
#
# Needs NumPy and SciPy, and Pillow for the picture.
import argparse
import time

import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as spla
from scipy.spatial import Delaunay, cKDTree

# The editors' "Scattered sunset": stops 0 to 1 across and down a 600 × 400 box, and their colors.
BOX = (600, 400)
STOPS = [(0.1, 0.08, "#1a1446"), (0.7, 0.12, "#5b2a86"), (0.3, 0.5, "#e0457b"),
         (0.8, 0.6, "#ff8a3d"), (0.45, 0.92, "#ffd166"), (0.95, 0.95, "#2e1760")]


def stops_of(box=BOX, stops=STOPS):
    aspect = box[0] / box[1]
    # Places in units of the box's height, so the box is `aspect` wide and 1 high.
    places = np.array([[x * aspect, y] for x, y, _ in stops])
    colors = np.array([[int(color[k:k + 2], 16) / 255 for k in (1, 3, 5)] for _, _, color in stops])
    return aspect, places, colors


# MARK: - The mesh

# A triangulation of the box with a vertex at each stop, fine around the stops and coarser away from them: an edge
# is about `fine` long at a stop and grows by `grade` for each unit of distance from the nearest one, up to `coarse`.
# It's a Delaunay triangulation refined by adding the circumcenters of triangles that are too big or too thin, as
# Ruppert's and Chew's methods do, a batch at a time. The first vertices are the stops, in order.
def build_mesh(aspect, places, fine, coarse, grade, least_angle=25.0):
    stops = cKDTree(places)
    size_at = lambda points: np.minimum(coarse, fine + grade * stops.query(points)[0])
    inside = lambda points: np.clip(points, [0.0, 0.0], [aspect, 1.0])
    corners = np.array([[0.0, 0.0], [aspect, 0.0], [0.0, 1.0], [aspect, 1.0]])
    # Six vertices around each stop, as the paper has, so the triangles that meet at one are even.
    angles = np.arange(6) * np.pi / 3
    rings = (places[:, None, :] + fine * np.stack([np.cos(angles), np.sin(angles)], -1)[None]).reshape(-1, 2)
    rings = rings[np.all((rings > 0) & (rings < [aspect, 1.0]), axis=1)]
    points = np.vstack([places, corners, rings])
    thinnest = 1.0 / (2.0 * np.sin(np.radians(least_angle)))
    for _ in range(200):
        mesh = Delaunay(points)
        a, b, c = (points[mesh.simplices[:, k]] for k in range(3))
        # Each triangle's circumcenter and circumradius, and its shortest side.
        ab, ac = b - a, c - a
        d = 2.0 * (ab[:, 0] * ac[:, 1] - ab[:, 1] * ac[:, 0])
        ab2, ac2 = (ab ** 2).sum(1), (ac ** 2).sum(1)
        center = a + np.stack([ac[:, 1] * ab2 - ab[:, 1] * ac2, ab[:, 0] * ac2 - ac[:, 0] * ab2], -1) / d[:, None]
        radius = np.hypot(*(center - a).T)
        shortest = np.sqrt(np.minimum(np.minimum(ab2, ac2), ((c - b) ** 2).sum(1)))
        size = size_at((a + b + c) / 3.0)
        # How far past the limits a triangle is: over 1 is too big or too thin.
        excess = np.maximum(radius / size, radius / shortest / thinnest)
        bad = np.flatnonzero(excess > 1.0)
        if not bad.size:
            break
        # The worst first. A circumcenter outside the box is brought to its side, which splits the side.
        bad = bad[np.argsort(-excess[bad])]
        added = inside(center[bad])
        room = 0.5 * size_at(added)
        far = cKDTree(points).query(added)[0] > room
        added, room = added[far], room[far]
        kept = []
        cells = {}
        # No two of a batch closer than the size there: a grid of buckets finds a new vertex's neighbors.
        bucket = fine / 2.0
        for point, space in zip(added, room):
            key = (int(point[0] // bucket), int(point[1] // bucket))
            reach = int(np.ceil(space / bucket))
            near = False
            for dx in range(-reach, reach + 1):
                for dy in range(-reach, reach + 1):
                    for other in cells.get((key[0] + dx, key[1] + dy), ()):
                        if np.hypot(*(point - other)) < space:
                            near = True
            if not near:
                cells.setdefault(key, []).append(point)
                kept.append(point)
        if not kept:
            break
        points = np.vstack([points, kept])
    return Delaunay(points)


# MARK: - The solve

# The mesh's Laplacian, from the cotangents of its angles, and each vertex's share of the area: a third of each
# triangle it's a corner of.
def laplacian(mesh):
    points, triangles = mesh.points, mesh.simplices
    count = len(points)
    rows, columns, values = [], [], []
    area = np.zeros(count)
    corners = [points[triangles[:, k]] for k in range(3)]
    double = np.abs((corners[1][:, 0] - corners[0][:, 0]) * (corners[2][:, 1] - corners[0][:, 1])
                    - (corners[1][:, 1] - corners[0][:, 1]) * (corners[2][:, 0] - corners[0][:, 0]))
    for k in range(3):
        i, j, opposite = triangles[:, (k + 1) % 3], triangles[:, (k + 2) % 3], corners[k]
        u, v = points[i] - opposite, points[j] - opposite
        cotangent = (u * v).sum(1) / double / 2.0
        for r, c, value in ((i, j, -cotangent), (j, i, -cotangent), (i, i, cotangent), (j, j, cotangent)):
            rows.append(r)
            columns.append(c)
            values.append(value)
        np.add.at(area, triangles[:, k], double / 6.0)
    matrix = sp.csr_matrix((np.concatenate(values), (np.concatenate(rows), np.concatenate(columns))), shape=(count, count))
    return matrix, area


# The colors at every vertex: the stops' at the stops, and elsewhere what makes the squared Laplacian, summed over
# the box, least. Nothing is asked of the surface at the box's sides, which with this energy leaves it flat across
# them: the renderer's mirrored edges. This is the mixed method of Jacobson et al. (2010) on linear triangles.
def solve(mesh, colors):
    stiffness, area = laplacian(mesh)
    energy = (stiffness @ sp.diags(1.0 / area) @ stiffness).tocsr()
    held = np.arange(len(colors))
    free = np.arange(len(colors), len(mesh.points))
    factors = spla.splu(energy[free][:, free].tocsc())
    values = np.zeros((len(mesh.points), colors.shape[1]))
    values[held] = colors
    right = -(energy[free][:, held] @ colors)
    values[free] = np.column_stack([factors.solve(right[:, k]) for k in range(colors.shape[1])])
    return values


# The mesh's colors at `points`: across each triangle, its corners' colors by how near each is.
def evaluate(mesh, values, points):
    found = mesh.find_simplex(points)
    assert (found >= 0).all()
    transform = mesh.transform[found]
    two = np.einsum("nij,nj->ni", transform[:, :2], points - transform[:, 2])
    weights = np.column_stack([two, 1.0 - two.sum(1)])
    return np.einsum("nk,nkc->nc", weights, values[mesh.simplices[found]])


# MARK: - The grid to compare with

# The same problem on a grid with `rows` squares down the box, a value at each corner of a square, so that the stops
# are exactly on corners: the thin plate's energy in second differences, mirrored at the sides, solved outright.
def grid(aspect, places, colors, rows):
    columns = round(aspect * rows)
    width, height = columns + 1, rows + 1
    index = np.arange(width * height).reshape(height, width)
    terms_rows, terms_columns, coefficients, weights = [], [], [], []
    count = 0

    def add(nodes, values, weight):
        nonlocal count
        terms = count + np.arange(nodes[0].size)
        for node, value in zip(nodes, values):
            terms_rows.append(terms)
            terms_columns.append(node.ravel())
            coefficients.append(np.full(terms.size, float(value)))
        weights.append(np.broadcast_to(weight, nodes[0].shape).ravel().astype(float))
        count += terms.size

    # A corner on a side counts for half, and at a side the second difference is the mirrored one.
    across = np.ones(width)
    across[[0, -1]] = 0.5
    down = np.ones(height)
    down[[0, -1]] = 0.5
    both = down[:, None] * across[None, :]
    add([index[:, :-2], index[:, 1:-1], index[:, 2:]], [1, -2, 1], both[:, 1:-1])
    add([index[:, 1], index[:, 0]], [2, -2], both[:, 0])
    add([index[:, -2], index[:, -1]], [2, -2], both[:, -1])
    add([index[:-2], index[1:-1], index[2:]], [1, -2, 1], both[1:-1])
    add([index[1], index[0]], [2, -2], both[0])
    add([index[-2], index[-1]], [2, -2], both[-1])
    add([index[:-1, :-1], index[:-1, 1:], index[1:, :-1], index[1:, 1:]], [1, -1, -1, 1], 2.0)
    matrix = sp.csr_matrix((np.concatenate(coefficients), (np.concatenate(terms_rows), np.concatenate(terms_columns))),
                           shape=(count, width * height))
    energy = (matrix.T @ sp.diags(np.concatenate(weights)) @ matrix).tocsr()
    at = np.round(places * rows).astype(int)
    assert np.abs(places * rows - at).max() < 1e-9, "the stops aren't on the grid's corners"
    held = index[at[:, 1], at[:, 0]]
    free = np.setdiff1d(np.arange(width * height), held)
    factors = spla.splu(energy[free][:, free].tocsc())
    values = np.zeros((width * height, colors.shape[1]))
    values[held] = colors
    right = -(energy[free][:, held] @ colors)
    values[free] = np.column_stack([factors.solve(right[:, k]) for k in range(colors.shape[1])])
    return values.reshape(height, width, -1)


# MARK: - Comparing

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rows", type=int, default=400, help="the comparison grid's squares down the box: a multiple of 400, for the stops to be on corners")
    parser.add_argument("--image", help="where to write a picture of the finest mesh's gradient and triangles")
    arguments = parser.parse_args()
    aspect, places, colors = stops_of()

    started = time.time()
    fine_grid = grid(aspect, places, colors, arguments.rows)
    coarse_grid = grid(aspect, places, colors, arguments.rows // 2)
    print(f"The grid: {fine_grid.shape[1]} × {fine_grid.shape[0]} values, solved in {time.time() - started:.1f} s."
          f" Its own error, from the grid half as fine: about {np.abs(fine_grid[::2, ::2] - coarse_grid).max() / 3:.5f}.")
    # Compared at the corners of a grid a quarter as fine, which are corners of the fine one.
    step = 4
    sample = fine_grid[::step, ::step]
    ys, xs = np.mgrid[0:sample.shape[0], 0:sample.shape[1]]
    points = np.column_stack([xs.ravel() * step / arguments.rows, ys.ravel() * step / arguments.rows])
    points = np.clip(points, 0.0, [aspect, 1.0])

    print("The mesh against it, in a color's components from 0 to 1:")
    print(f"{'vertices':>9} {'triangles':>9} {'mesh':>7} {'solve':>7} {'mean':>8} {'99%':>8} {'furthest':>8}")
    for fine, coarse, grade in ((0.02, 0.25, 0.5), (0.01, 0.12, 0.35), (0.005, 0.06, 0.25), (0.0025, 0.03, 0.18), (0.00125, 0.015, 0.125)):
        started = time.time()
        mesh = build_mesh(aspect, places, fine, coarse, grade)
        meshed = time.time() - started
        started = time.time()
        values = solve(mesh, colors)
        solved = time.time() - started
        off = np.abs(evaluate(mesh, values, points) - sample.reshape(-1, colors.shape[1])).max(axis=1)
        print(f"{len(mesh.points):9d} {len(mesh.simplices):9d} {meshed:6.2f}s {solved:6.2f}s {off.mean():8.5f}"
              f" {np.sort(off)[int(0.99 * off.size)]:8.5f} {off.max():8.5f}")
    if arguments.image:
        picture(arguments.image, aspect, mesh, values)


# The gradient from the mesh, beside the same with the mesh's edges drawn over it.
def picture(path, aspect, mesh, values, height=400):
    from PIL import Image, ImageDraw
    width = round(aspect * height)
    ys, xs = np.mgrid[0:height, 0:width]
    points = np.column_stack([(xs.ravel() + 0.5) / height, (ys.ravel() + 0.5) / height])
    drawn = np.clip(evaluate(mesh, values, points), 0, 1).reshape(height, width, 3)
    plain = Image.fromarray((drawn * 255).round().astype(np.uint8))
    lined = plain.copy()
    draw = ImageDraw.Draw(lined)
    for triangle in mesh.simplices:
        corners = [tuple(mesh.points[k] * height) for k in triangle]
        draw.line(corners + corners[:1], fill=(255, 255, 255), width=1)
    both = Image.new("RGB", (2 * width + 8, height), (255, 255, 255))
    both.paste(plain, (0, 0))
    both.paste(lined, (width + 8, 0))
    both.save(path)


if __name__ == "__main__":
    main()
