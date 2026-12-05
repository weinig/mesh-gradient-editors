#!/usr/bin/env python3
# The biharmonic model for stops in a box with mirrored edges, written down outright: no grid and no mesh. The
# gradient is a sum of one function per stop, each a cosine series, and the stops' weights come from a small linear
# solve. See README.md.
#
#   python3 prototypes/series/series.py                     how near the grid is to it, and how many cosines it needs
#   python3 prototypes/series/series.py --image out.png     and a picture of it
#
# Needs NumPy and SciPy (for the grid it's compared with, from ../mesh/mesh.py), and Pillow for the picture.
import argparse
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "mesh"))
import mesh as triangles  # noqa: E402


# MARK: - One stop's function
#
# The box is `aspect` wide and 1 high. With mirrored edges, the functions the box allows are sums of
# cos(m π x / aspect) cos(n π y), and the squared Laplacian multiplies each by λ² = ((m π / aspect)² + (n π)²)².
# A stop at p pulls on the surface at one point, which in cosines is every one of them at once, so its function is
#
#   G(x, p) = Σ ε(m) ε(n) cos(m π x / aspect) cos(n π y) cos(m π p.x / aspect) cos(n π p.y) / λ²
#
# over every m and n but both 0, where ε(0) is 1 and the others 2. The sum over n has a closed form, below, which
# leaves one sum over m whose terms fall off fast: that's `green`, used as the exact answer. `table` is the plain
# double sum cut off, which is what a renderer would draw from.

# Σ over every n but 0 of cos(n π t) / (n π)⁴, for t from 0 to 2: a quartic.
def quartic(t):
    return 2.0 * (1.0 / 90.0 - t ** 2 / 12.0 + t ** 3 / 12.0 - t ** 4 / 48.0)


# Σ over every n, negative too, of cos(n π t) / (α² + (n π)²)², for t from 0 to 2 and α over 0. It's the derivative
# by α² of the well-known Σ cos(n π t) / (α² + (n π)²) = cosh(α (1 - t)) / (α sinh α), written in falling
# exponentials so a large α doesn't overflow.
def summed(alpha, t):
    s = 1.0 - t
    low, high = np.exp(-alpha * (1.0 - s)), np.exp(-alpha * (1.0 + s))
    under = 1.0 - np.exp(-2.0 * alpha)
    cosh, sinh, coth = (low + high) / under, (low - high) / under, (1.0 + np.exp(-2.0 * alpha)) / under
    return (cosh * (1.0 + alpha * coth) - alpha * s * sinh) / (2.0 * alpha ** 3)


# G(x, p) for each x in `points`, summed over m below `terms`. cos(n π y) cos(n π p.y) is half the cosines of the
# difference and of the sum, hence the two of each.
def green(aspect, points, place, terms=2000):
    alpha = np.arange(1, terms) * np.pi / aspect
    apart, together = np.abs(points[:, 1] - place[1]), points[:, 1] + place[1]
    result = 0.5 * (quartic(apart) + quartic(together))
    # A slice of the points at a time, to keep the arrays small.
    for start in range(0, len(points), 4096):
        part = slice(start, start + 4096)
        down = 0.5 * (summed(alpha[None, :], apart[part, None]) + summed(alpha[None, :], together[part, None]))
        result[part] += (2.0 * np.cos(np.outer(points[part, 0], alpha)) * np.cos(alpha * place[0]) * down).sum(1)
    return result


# MARK: - The gradient

# The gradient is c + Σ w(i) G(x, p(i)), with the weights adding up to 0 for each color component. The weights
# and c are what make it each stop's color at the stop: one more unknown and one more equation than there are stops.
# At a stop's own place G's terms fall off slowly, as 1 / m³, so it takes many of them there.
def weights(aspect, places, colors, terms=20000):
    count = len(places)
    system = np.zeros((count + 1, count + 1))
    for k, place in enumerate(places):
        system[:count, k] = green(aspect, places, place, terms)
    system[:count, count] = 1.0
    system[count, :count] = 1.0
    solved = np.linalg.solve(system, np.vstack([colors, np.zeros((1, colors.shape[1]))]))
    return solved[:count], solved[count]


def exact(aspect, places, weight, constant, points):
    return constant + sum(green(aspect, points, place)[:, None] * weight[k] for k, place in enumerate(places))


# The gradient's cosines: `size` × `size` numbers for each color component, the one for m and n being
# ε(m) ε(n) / λ² Σ w(i) cos(m π p(i).x / aspect) cos(n π p(i).y). The first is the constant.
def table(aspect, places, weight, constant, size):
    m = np.arange(size)
    twice = np.where(m == 0, 1.0, 2.0)
    squared = (m[:, None] * np.pi / aspect) ** 2 + (m[None, :] * np.pi) ** 2
    squared[0, 0] = 1.0
    scale = twice[:, None] * twice[None, :] / squared ** 2
    scale[0, 0] = 0.0
    across = np.cos(np.outer(places[:, 0], m) * np.pi / aspect)
    down = np.cos(np.outer(places[:, 1], m) * np.pi)
    cosines = np.einsum("ic,im,in,mn->mnc", weight, across, down, scale)
    cosines[0, 0] = constant
    return cosines


# The gradient from its cosines, at every x in `xs` for every y in `ys`: an inverse cosine transform.
def drawn(aspect, cosines, xs, ys):
    size = len(cosines)
    across = np.cos(np.outer(xs, np.arange(size)) * np.pi / aspect)
    down = np.cos(np.outer(ys, np.arange(size)) * np.pi)
    return np.einsum("xm,yn,mnc->yxc", across, down, cosines)


# MARK: - Comparing

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", help="where to write a picture of the gradient")
    arguments = parser.parse_args()
    aspect, places, colors = triangles.stops_of()

    started = time.time()
    weight, constant = weights(aspect, places, colors)
    print(f"The weights of {len(places)} stops: {(time.time() - started) * 1000:.0f} ms.")
    # Compared at 151 × 101 places, which are corners of the grids below.
    xs, ys = np.arange(151) / 100.0, np.arange(101) / 100.0
    points = np.column_stack([np.tile(xs, len(ys)), np.repeat(ys, len(xs))])
    truth = exact(aspect, places, weight, constant, points).reshape(len(ys), len(xs), -1)
    at_stops = exact(aspect, places, weight, constant, places)
    print(f"At the stops it's off their colors by at most {np.abs(at_stops - colors).max():.1e}.")

    print("The grid against it, in a color's components from 0 to 1:")
    for rows in (200, 400):
        grid = triangles.grid(aspect, places, colors, rows)[::rows // 100, ::rows // 100]
        off = np.abs(grid - truth).max(axis=2)
        print(f"  {round(aspect * rows) + 1:5d} × {rows + 1:<4d} mean {off.mean():.6f}  furthest {off.max():.6f}")

    print("Its cosines cut off, against it:")
    for size in (8, 16, 32, 64, 128, 256):
        cosines = table(aspect, places, weight, constant, size)
        off = np.abs(drawn(aspect, cosines, xs, ys) - truth).max(axis=2)
        print(f"  {size:4d} × {size:<4d} mean {off.mean():.6f}  furthest {off.max():.6f}")
    if arguments.image:
        picture(arguments.image, aspect, table(aspect, places, weight, constant, 256))


def picture(path, aspect, cosines, height=400):
    from PIL import Image
    width = round(aspect * height)
    colors = drawn(aspect, cosines, (np.arange(width) + 0.5) / height, (np.arange(height) + 0.5) / height)
    Image.fromarray((np.clip(colors, 0, 1) * 255).round().astype(np.uint8)).save(path)


if __name__ == "__main__":
    main()
