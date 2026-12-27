#!/usr/bin/env python3
# Letting a sheet's slope change across a curve, at a cost: see README.md.
#
#     python3 prototypes/jumps/slopes.py [output directory]     it needs NumPy
import os
import sys

import numpy as np

from crossings import around, clear, terms
from measure import beside, grid, kernel, png, setup, squared, turns
from presets import presets


# The integral of the logarithm of the distance along each place's own stretch of its curve, from each point. It goes
# through the curve with its value whole and its slope changed.
def kinks(curves, places, on, whose, points):
    result = np.zeros((len(points), len(places)))
    for i, c in enumerate(curves):
        own = np.flatnonzero(whose == i)
        if not len(own):
            continue
        lengths = np.hypot(c.flat[:, 2] - c.flat[:, 0], c.flat[:, 3] - c.flat[:, 1])
        ends = np.concatenate([[0], np.cumsum(lengths)])
        along = np.array([ends[on[k]] + np.hypot(*(places[k] - c.flat[on[k], :2])) for k in own])
        for piece, (x0, y0, x1, y1) in enumerate(c.flat):
            if lengths[piece] < 1e-9:
                continue
            count = int(np.ceil(lengths[piece] / 0.01))
            step, way = lengths[piece] / count, np.array([x1 - x0, y1 - y0]) / lengths[piece]
            for k in range(count):
                gap = np.abs(ends[piece] + (k + 0.5) * step - along)
                nearest = np.minimum(gap, ends[-1] - gap).argmin() if c.closed else gap.argmin()
                offsets = points - (np.array([x0, y0]) + k * step * way)
                x, h = offsets @ way, np.abs(offsets @ np.array([-way[1], way[0]])) + 1e-12
                whole = lambda u: 0.5 * u * np.log(u * u + h * h) - u + h * np.arctan(u / h)
                result[:, own[nearest]] += whole(step - x) - whole(-x)
    return result


# The spline with the crossings' terms, and a kink at each place: the more `give`, the less a kink costs.
def kinked(curves, places, on, whose, points, give):
    jumps, (held, at) = np.array([c.left - c.right for c in curves]), turns(curves, places, on, whose, points)
    crossed = terms(curves)
    add = lambda p: sum((around(t, p, 0.3, 1) for t in crossed), np.zeros((len(p), 3)))
    values = np.array([(curves[i].left + curves[i].right) / 2 for i in whose]) - held @ jumps - add(places)
    between, out = kernel(squared(places, places)), kernel(squared(points, places))
    if give:
        own = kinks(curves, places, on, whose, places)
        between, out = between + give * own @ own.T, out + give * kinks(curves, places, on, whose, points) @ own.T
    n = len(places)
    A = np.zeros((n + 3, n + 3))
    A[:n, :n], A[:n, n:] = between, np.concatenate([np.ones((n, 1)), places], 1)
    A[n:, :n] = A[:n, n:].T
    w = np.linalg.lstsq(A, np.concatenate([values, np.zeros((3, 3))]), rcond=1e-13)[0]
    return out @ w[:n] + np.concatenate([np.ones((len(points), 1)), points], 1) @ w[n:] + at @ jumps + add(points)


if __name__ == "__main__":
    out, gives, rows = sys.argv[1] if len(sys.argv) > 1 else ".", (0, 0.3, 3, 30, 300), []
    print("The worst miss beside the curves, at the places, and how far past 0 to 1 it goes\n")
    print(" " * 26 + "".join(f"{'give ' + str(give):>16}" for give in gives))
    for preset in presets():
        scale, curves, places, on, whose = setup(preset)
        keep = clear(curves, places, whose)
        places, on, whose = places[keep], on[keep], whose[keep]
        width, height, points = grid(scale, 120)
        text, row = "", []
        for give in gives:
            field = lambda p: kinked(curves, places, on, whose, p, give)
            image = field(points)
            text += f"{beside(curves, whose, places, on, field).max():10.3f}{max(0, image.max() - 1, -image.min()):6.2f}"
            row.append(image.reshape(height, width, 3))
        print(f"{preset['name'][:25]:26}{text}", flush=True)
        rows.append(np.concatenate([np.concatenate([r, np.ones((height, max(0, 216 - width), 3))], 1)[:, :216] for r in row], 1))
    png(os.path.join(out, "slopes.png"), np.concatenate(rows, 0))
