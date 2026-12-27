#!/usr/bin/env python3
# A sheet that's torn along the curves, with the real cost of bending it: see README.md.
#
#     python3 prototypes/jumps/bending.py [output directory]     it needs NumPy
import os
import sys

import numpy as np

from crossings import around, clear, scenes, terms
from measure import beside, grid, kernel, png, setup, squared, turns
from presets import presets
from slopes import kinked

# How much a bend one way takes from a bend the other way, 0 to 1. At 1 a torn sheet is a membrane.
POISSON = 0.0


# The stretches of the curves that each have a slope change of their own, one for each place. Each is a list of straight
# pieces, and has a point and a normal where its moment is held to 0. A blurred curve has none, as in the grid.
def stretches(curves, places, on, whose):
    pieces, owner, middles, normals, lengths = [], [], [], [], []
    for i, c in enumerate(curves):
        own = np.flatnonzero(whose == i)
        if c.blur or not len(own):
            continue
        flat = c.flat[np.hypot(c.flat[:, 2] - c.flat[:, 0], c.flat[:, 3] - c.flat[:, 1]) > 1e-9]
        size = np.hypot(c.flat[:, 2] - c.flat[:, 0], c.flat[:, 3] - c.flat[:, 1])
        starts = np.concatenate([[0], np.cumsum(size)])
        along = np.array([starts[on[k]] + np.hypot(*(places[k] - c.flat[on[k], :2])) for k in own])
        size = np.hypot(flat[:, 2] - flat[:, 0], flat[:, 3] - flat[:, 1])
        starts, whole = np.concatenate([[0], np.cumsum(size)]), size.sum()
        order = np.argsort(along)
        own, along = own[order], along[order]
        between = (along[1:] + along[:-1]) / 2
        if c.closed:
            seam = (along[-1] + along[0] + whole) / 2
            cuts = [seam - whole, *between, seam]
        else:
            cuts = [0, *between, whole]
        for first, last in zip(cuts, cuts[1:]):
            index, mine = len(middles), []
            for turn in (-1, 0, 1) if c.closed else (0,):
                for k in range(len(flat)):
                    a, b = max(first, starts[k] + turn * whole), min(last, starts[k + 1] + turn * whole)
                    if b - a < 1e-9:
                        continue
                    way = (flat[k, 2:] - flat[k, :2]) / size[k]
                    p = flat[k, :2] + (a - turn * whole - starts[k]) * way
                    mine.append((a, b, p, p + (b - a) * way, way))
            for a, b, p, q, way in mine:
                pieces.append([*p, *q]), owner.append(index)
            # Right in the middle, but for a joint there.
            middle = (first + last) / 2
            a, b, p, q, way = min(mine, key=lambda m: max(m[0] - middle, middle - m[1]))
            t = np.clip((middle - a) / (b - a), 0.05, 0.95)
            middles.append(p + t * (q - p)), normals.append([-way[1], way[0]]), lengths.append(last - first)
    return np.array(pieces).reshape(-1, 4), np.array(owner, int), np.array(middles).reshape(-1, 2), np.array(normals).reshape(-1, 2), np.array(lengths)


# Which places aren't on top of an earlier one, as two in one short piece can be.
def apart(places):
    return np.array([not (squared(places[k:k + 1], places[:k]) < 1e-6).any() for k in range(len(places))])


def local(piece, points):
    way = (piece[2:] - piece[:2]) / np.hypot(*(piece[2:] - piece[:2]))
    normal = np.array([-way[1], way[0]])
    u0, u1 = points - piece[:2], points - piece[2:]
    return way, normal, u0 @ way, u1 @ way, u0 @ normal


# What a change of 1 in the slope across each stretch does at each point. It's the moment the kernel makes across it.
def folds(pieces, owner, count, points, v=None):
    v = POISSON if v is None else v
    out = np.zeros((len(points), count))
    for piece, j in zip(pieces, owner):
        _, _, a0, a1, h = local(piece, points)
        h = np.where(np.abs(h) < 1e-12, 1e-12, h)
        log = lambda a: 0.5 * a * np.log(a * a + h * h) - a + h * np.arctan(a / h)
        tilt = lambda a: a * (np.log(a * a + h * h + 1e-300) + 1)
        whole = 4 * (log(a0) - log(a1) + a0 - a1)
        out[:, j] += whole - (1 - v) * (tilt(a0) - tilt(a1))
    return out


# The moment each stretch's slope change makes across each other one, along all of it.
def moments(pieces, owner, middles, normals, lengths, v=None):
    v = POISSON if v is None else v
    out = np.zeros((len(middles), len(middles)))
    for piece, j in zip(pieces, owner):
        way, normal, a0, a1, h = local(piece, middles)
        s, c = normals @ way, normals @ normal

        def F(a):
            r2 = a * a + h * h
            nnt, nnn, ttt = 2 * a / r2 - 4 * a * h * h / r2 ** 2, 6 * h / r2 - 4 * h ** 3 / r2 ** 2, 6 * a / r2 - 4 * a ** 3 / r2 ** 2
            both = s * s * nnt + 2 * s * c * nnn - c * c * (2 * nnt + ttt)
            bend = (-1 + s * s - c * c) * 4 * a / r2 + 2 * s * c * 4 * h / r2
            return (1 - v) ** 2 * both + v * (1 - v) * bend
        out[:, j] += F(a0) - F(a1)
    return out * lengths[:, None]


def torn(curves, places, on, whose, v=None):
    jumps, held = np.array([c.left - c.right for c in curves]), turns(curves, places, on, whose, places[:1])[0]
    crossed = terms(curves)
    add = lambda p: sum((around(t, p, 0.3, 1) for t in crossed), np.zeros((len(p), 3)))
    extra = lambda p: turns(curves, places, on, whose, p)[1] @ jumps + add(p)
    values = np.array([(curves[i].left + curves[i].right) / 2 for i in whose]) - held @ jumps - add(places)
    pieces, owner, middles, normals, lengths = stretches(curves, places, on, whose)
    n, m = len(places), len(middles)
    K = folds(pieces, owner, m, places, v)
    A = np.zeros((n + m + 3, n + m + 3))
    A[:n, :n], A[:n, n:n + m], A[:n, n + m:] = kernel(squared(places, places)), K, np.concatenate([np.ones((n, 1)), places], 1)
    A[n:, :n] = A[:n, n:].T
    N = moments(pieces, owner, middles, normals, lengths, v)
    A[n:n + m, n:n + m] = (N + N.T) / 2
    right = np.concatenate([values, np.zeros((m + 3, 3))])
    w = np.linalg.lstsq(A, right, rcond=1e-12)[0]
    condition = np.linalg.eigvalsh((N + N.T) / 2).max() if m else 0

    def field(p):
        ones = np.concatenate([np.ones((len(p), 1)), p], 1)
        return kernel(squared(p, places)) @ w[:n] + folds(pieces, owner, m, p, v) @ w[n:n + m] + ones @ w[n + m:] + extra(p)
    return field, condition


if __name__ == "__main__":
    out, rows = sys.argv[1] if len(sys.argv) > 1 else ".", []
    ways = [("not torn", None), *((f"torn, {v}", v) for v in (0, 0.5, 0.9))]
    print("The worst miss beside the curves, at the places, and how far past 0 to 1 it goes\n")
    print(" " * 26 + "".join(f"{name:>16}" for name, _ in ways))
    for preset in [*scenes(), *presets()]:
        scale, curves, places, on, whose = setup(preset, corners=True)
        keep = clear(curves, places, whose) & apart(places)
        places, on, whose = places[keep], on[keep], whose[keep]
        width, height, points = grid(scale, 120)
        text, row = "", []
        for name, v in ways:
            field, top = (lambda p: kinked(curves, places, on, whose, p, 0)), -1
            if v is not None:
                field, top = torn(curves, places, on, whose, v)
            image = field(points)
            text += f"{beside(curves, whose, places, on, field).max():9.3f}{max(0, image.max() - 1, -image.min()):6.2f}{'!' if top > 0 else ' '}"
            row.append(image.reshape(height, width, 3))
        print(f"{preset['name'][:25]:26}{text}", flush=True)
        rows.append(np.concatenate([np.concatenate([r, np.ones((height, max(0, 216 - width), 3))], 1)[:, :216] for r in row], 1))
    png(os.path.join(out, "bending.png"), np.concatenate(rows, 0))
