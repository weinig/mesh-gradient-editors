#!/usr/bin/env python3
# A term for each place where curves cross or meet, for the sheets: see README.md.
#
#     python3 prototypes/jumps/crossings.py [output directory]     it needs NumPy
import os
import sys

import numpy as np

from measure import grid, png, setup, spline, squared, turn, turns, kernel
from presets import presets

NEAR = 0.004


# Where two curves cross, or one ends on another, give or take NEAR.
def crossings(curves):
    found = []
    for i in range(len(curves)):
        for j in range(i + 1, len(curves)):
            a, b = curves[i].flat, curves[j].flat
            for p, (ax, ay, bx, by) in enumerate(a):
                for q, (cx, cy, dx, dy) in enumerate(b):
                    ux, uy, vx, vy = bx - ax, by - ay, dx - cx, dy - cy
                    lu, lv = np.hypot(ux, uy), np.hypot(vx, vy)
                    if lu < 1e-7 or lv < 1e-7:
                        continue
                    across = ux * vy - uy * vx
                    if abs(across) < 1e-6 * lu * lv:
                        continue
                    s = ((cx - ax) * vy - (cy - ay) * vx) / across
                    t = ((cx - ax) * uy - (cy - ay) * ux) / across
                    if not (-NEAR / lu <= s <= 1 + NEAR / lu and -NEAR / lv <= t <= 1 + NEAR / lv):
                        continue
                    # The pieces on either side of it find it too.
                    at = np.array([ax + s * ux, ay + s * uy])
                    for known in found:
                        if np.hypot(*(known["at"] - at)) < 2 * NEAR:
                            known["curves"] |= {i, j}
                            break
                    else:
                        found.append({"at": at, "curves": {i, j}})
    return found


# The ways out of a crossing: where each piece leaves a small circle around it.
def rays(curves, crossing):
    at, out = crossing["at"], []
    for i in sorted(crossing["curves"]):
        flat = curves[i].flat
        d = flat[:, 2:] - flat[:, :2]
        for piece in range(len(flat)):
            # Where the piece leaves a small circle around the crossing, outward.
            f = flat[piece, :2] - at
            A, B, C = d[piece] @ d[piece], 2 * f @ d[piece], f @ f - (2 * NEAR) ** 2
            if A < 1e-14 or B * B < 4 * A * C:
                continue
            root = np.sqrt(B * B - 4 * A * C)
            for sign in (-1, 1):
                t = (-B + sign * root) / (2 * A)
                if 0 <= t < 1:
                    p = flat[piece, :2] + t * d[piece]
                    out.append((i, piece, p, np.arctan2(*(p - at)[::-1])))
    return sorted(out, key=lambda r: r[3])


# Each crossing's angles and values, which average 0 around it.
def terms(curves):
    jumps = np.array([c.left - c.right for c in curves])
    result = []
    for crossing in crossings(curves):
        out = rays(curves, crossing)
        if len(out) < 3:
            continue
        values = []
        for i, piece, p, _ in out:
            held = np.array([turn(p[None], c.flat, 0, np.array([piece if k == i else -1]))[0] for k, c in enumerate(curves)])
            values.append((curves[i].left + curves[i].right) / 2 - held @ jumps)
        angles, values = np.array([r[3] for r in out]), np.array(values)
        gaps = np.diff(np.append(angles, angles[0] + 2 * np.pi))
        mean = ((values + np.roll(values, -1, 0)) / 2 * gaps[:, None]).sum(0) / (2 * np.pi)
        blur = max(curves[i].blur for i in crossing["curves"])
        result.append((crossing["at"], angles, gaps, values - mean, blur))
    return result


def around(term, points, reach, ease):
    at, angles, gaps, values, blur = term
    d = points - at
    a = np.arctan2(d[:, 1], d[:, 0])
    i = (np.searchsorted(angles, a, side="right") - 1) % len(angles)
    t = ((a - angles[i]) % (2 * np.pi)) / gaps[i]
    if ease:
        t = t * t * (3 - 2 * t)
    r2 = (d ** 2).sum(1)
    fade = 1 / (1 + r2 / reach ** 2) if reach else np.ones(len(r2))
    fade = fade * r2 / (r2 + blur * blur + 1e-12)
    return (values[i] * (1 - t)[:, None] + values[(i + 1) % len(angles)] * t[:, None]) * fade[:, None]


def crossed(curves, places, whose, held, at, points, reach, ease):
    jumps = np.array([c.left - c.right for c in curves])
    all_terms = terms(curves)
    add = lambda p: sum((around(t, p, reach, ease) for t in all_terms), np.zeros((len(p), 3)))
    values = np.array([(curves[i].left + curves[i].right) / 2 for i in whose]) - held @ jumps - add(places)
    n = len(places)
    A = np.zeros((n + 3, n + 3))
    A[:n, :n] = kernel(squared(places, places))
    P = np.concatenate([np.ones((n, 1)), places], 1)
    A[:n, n:], A[n:, :n] = P, P.T
    w = np.linalg.lstsq(A, np.concatenate([values, np.zeros((3, 3))]), rcond=1e-12)[0]
    return kernel(squared(points, places)) @ w[:n] + np.concatenate([np.ones((len(points), 1)), points], 1) @ w[n:] + at @ jumps + add(points)


def distance(p, flat):
    a, d = flat[:, :2], flat[:, 2:] - flat[:, :2]
    t = np.clip(((p - a) * d).sum(1) / np.maximum((d ** 2).sum(1), 1e-18), 0, 1)
    return np.hypot(*(a + t[:, None] * d - p).T).min()


# Which places aren't right on another curve.
def clear(curves, places, whose):
    return np.array([all(distance(p, c.flat) >= NEAR for i, c in enumerate(curves) if i != w) for p, w in zip(places, whose)])


# Points all along the curves, just to either side, with the colors there, and how far each is from a crossing.
def alongside(curves, off=5e-4):
    points, wanted = [], []
    for c in curves:
        if c.blur:
            continue
        for x0, y0, x1, y1 in c.flat:
            d = np.array([x1 - x0, y1 - y0])
            length = np.hypot(*d)
            if length < 1e-7:
                continue
            count = int(np.ceil(length / 0.003))
            on = np.array([x0, y0]) + (np.arange(count)[:, None] + 0.5) / count * d
            for side, color in ((1, c.left), (-1, c.right)):
                points.append(on + side * off * np.array([d[1], -d[0]]) / length)
                wanted.append(np.tile(color, (count, 1)))
    points = np.concatenate(points)
    return points, np.concatenate(wanted), np.min([np.hypot(*(points - c["at"]).T) for c in crossings(curves)], 0)


# Lines that cross, in a square box.
def scenes():
    line = lambda a, b, left, right: {"flat": [[*a, *b]], "left": left, "right": right, "closed": False, "blur": 0, "strength": 100}
    red, blue, yellow, green = "#e63326", "#1a4de6", "#f2d91a", "#1a994d"
    level = line((0.1, 0.5), (0.9, 0.5), red, blue)
    for name, curves in (
        ("Square", [level, line((0.5, 0.1), (0.5, 0.9), yellow, green)]),
        ("Shallow", [line((0.1, 0.4), (0.9, 0.6), red, blue), line((0.1, 0.6), (0.9, 0.4), yellow, green)]),
        ("One ends on another", [level, line((0.5, 0.5), (0.5, 0.95), yellow, green)]),
        ("Three", [level, line((0.3, 0.1), (0.7, 0.9), yellow, green), line((0.3, 0.9), (0.7, 0.1), "#ffffff", "#1a1a1a")]),
    ):
        yield {"name": name, "width": 400, "height": 400, "curves": curves}


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    ways = [("as it was", False, None), ("clear of others", True, None)]
    ways += [(f"{'eased' if e else 'straight'}, reach {r or 'any'}", True, (r, e)) for e in (0, 1) for r in (0.3, 0)]
    rows = []
    print("Beside the curves within 0.05 of a crossing, the typical (median) miss and the worst, and how far past 0 to 1 it goes anywhere\n")
    print(" " * 22 + "".join(f"{name:>24}" for name, *_ in ways))
    for preset in [*scenes(), *presets()]:
        scale, curves, places, on, whose = setup(preset)
        if not any(len(rays(curves, c)) > 2 for c in crossings(curves)):
            continue
        width, height, points = grid(scale)
        beside_points, wanted, far = alongside(curves)
        close = (far > NEAR) & (far < 0.05)
        text, row = "", []
        for name, only_clear, way in ways:
            keep = clear(curves, places, whose) if only_clear else np.ones(len(places), bool)

            def field(p):
                held, at = turns(curves, places[keep], on[keep], whose[keep], p)
                return crossed(curves, places[keep], whose[keep], held, at, p, *way) if way else spline(curves, places[keep], whose[keep], held, at, p)
            image, miss = field(points), np.abs(field(beside_points[close]) - wanted[close]).max(1)
            text += f"{np.median(miss):10.3f}{miss.max():7.3f}{max(0, image.max() - 1, -image.min()):7.2f}"
            row.append(image.reshape(height, width, 3))
        print(f"{preset['name'][:21]:22}{text}", flush=True)
        rows.append(np.concatenate([np.concatenate([r, np.ones((height, max(0, 240 - width), 3))], 1)[:, :240] for r in row], 1))
    png(os.path.join(out, "crossings.png"), np.concatenate(rows, 0))
