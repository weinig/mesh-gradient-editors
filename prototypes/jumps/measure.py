#!/usr/bin/env python3
# Two-sided curves for the models that have no grid: see README.md.
#
#     python3 prototypes/jumps/measure.py [output directory]     it needs NumPy
import os
import struct
import sys
import time
import zlib

import numpy as np

from presets import presets

SPACING = 0.04


def color(text):
    return np.array([int(text[i:i + 2], 16) / 255 for i in (1, 3, 5)])


# How much of a curve's jump is at each point: the angle it takes up as seen from there, as a part of a whole turn, over
# 0 on its left and under 0 on its right. `skip` gives, for each point, the piece it's on, which counts for nothing.
def turn(points, flat, blur=0.0, skip=None):
    total = np.zeros(len(points))
    for i, (x0, y0, x1, y1) in enumerate(flat):
        ax, ay, bx, by = x0 - points[:, 0], y0 - points[:, 1], x1 - points[:, 0], y1 - points[:, 1]
        length = np.hypot(x1 - x0, y1 - y0)
        if length < 1e-9:
            continue
        if blur:
            tx, ty = (x1 - x0) / length, (y1 - y0) / length
            h = ax * by - ay * bx
            h = h / length
            far = np.sqrt(h * h + blur * blur)
            part = h / far * (np.arctan((bx * tx + by * ty) / far) - np.arctan((ax * tx + ay * ty) / far))
        else:
            part = np.arctan2(ax * by - ay * bx, ax * bx + ay * by)
        if skip is not None:
            part = np.where(skip == i, 0, part)
        # With y down, a curve goes past clockwise as seen from its left, which is under 0 here.
        total -= part
    return total / (2 * np.pi)


class Curve:
    def __init__(self, data, scale, shorter):
        self.flat = np.array(data["flat"]) * np.array([*scale, *scale])
        self.left, self.right, self.closed = color(data["left"]), color(data["right"]), data["closed"]
        self.blur = data["blur"] / shorter / 2
        self.strength = data["strength"] / 100

    # Places along it, each the middle of a stretch, closer together toward open ends, and the piece each is on. With
    # `corners`, there's one just to either side of a sharp corner too.
    def places(self, spacing, corners=False):
        lengths = np.hypot(self.flat[:, 2] - self.flat[:, 0], self.flat[:, 3] - self.flat[:, 1])
        ends = np.concatenate([[0], np.cumsum(lengths)])
        whole = ends[-1]
        count = max(4 if self.closed else 2, int(np.ceil(whole / spacing)))
        gap = whole / count
        at = [(i + 0.5) * gap for i in range(count)]
        if not self.closed:
            at = sorted(at + [gap * 0.02, gap * 0.2, whole - gap * 0.2, whole - gap * 0.02])
        if corners:
            ways = (self.flat[:, 2:] - self.flat[:, :2]) / lengths[:, None]
            for k in range(0 if self.closed else 1, len(ways)):
                if ways[k] @ ways[k - 1] < np.cos(np.pi / 4):
                    at += [(ends[k] - 0.2 * gap) % whole, ends[k] + 0.2 * gap]
            at.sort()
        points, on = [], []
        for d in at:
            i = min(len(lengths) - 1, int(np.searchsorted(ends, d, side="right")) - 1)
            # Never at a joint, where which side of the next piece it's on is anyone's guess.
            t = min(0.98, max(0.02, (d - ends[i]) / lengths[i]))
            points.append(self.flat[i, :2] * (1 - t) + self.flat[i, 2:] * t)
            on.append(i)
        return np.array(points), np.array(on)


def kernel(d2):
    return np.where(d2 > 0, 0.5 * d2 * np.log(np.maximum(d2, 1e-300)), 0)


def squared(a, b):
    return (a[:, None, 0] - b[None, :, 0]) ** 2 + (a[:, None, 1] - b[None, :, 1]) ** 2


def setup(preset, spacing=SPACING, corners=False):
    shorter = min(preset["width"], preset["height"])
    scale = (preset["width"] / shorter, preset["height"] / shorter)
    curves = [Curve(c, scale, shorter) for c in preset["curves"]]
    places, on, whose = [], [], []
    for i, curve in reversed(list(enumerate(curves))):
        points, pieces = curve.places(spacing, corners)
        # Where curves cross, the later one's places are kept.
        for p, piece in zip(points, pieces):
            if not any(w != i and np.hypot(*(p - q)) < 0.4 * spacing for q, w in zip(places, whose)):
                places.append(p), on.append(piece), whose.append(i)
    return scale, curves, np.array(places), np.array(on), np.array(whose)


def grid(scale, height=160):
    width = round(height * scale[0] / scale[1])
    y, x = np.mgrid[0:height, 0:width]
    return width, height, np.stack([(x.ravel() + 0.5) / width * scale[0], (y.ravel() + 0.5) / height * scale[1]], 1)


# The turns of every curve at the places and at the points.
def turns(curves, places, on, whose, points):
    held = np.stack([turn(places, c.flat, c.blur, np.where(whose == i, on, -1)) for i, c in enumerate(curves)], 1)
    return held, np.stack([turn(points, c.flat, c.blur) for c in curves], 1)


def spline(curves, places, whose, held, at, points):
    jumps = np.array([c.left - c.right for c in curves])
    values = np.array([(curves[i].left + curves[i].right) / 2 for i in whose]) - held @ jumps
    n = len(places)
    A = np.zeros((n + 3, n + 3))
    A[:n, :n] = kernel(squared(places, places))
    P = np.concatenate([np.ones((n, 1)), places], 1)
    A[:n, n:], A[n:, :n] = P, P.T
    w = np.linalg.lstsq(A, np.concatenate([values, np.zeros((3, 3))]), rcond=1e-12)[0]
    return kernel(squared(points, places)) @ w[:n] + np.concatenate([np.ones((len(points), 1)), points], 1) @ w[n:] + at @ jumps


# How much of each curve is its left color at each point, 0 to 1: a half and its turn, less what that's off by along the
# curve, which is averaged by how near each of its places is.
def split(curves, places, whose, held, at, points, power=3):
    d2 = np.maximum(squared(points, places), 1e-12)
    result = np.empty_like(at)
    for i in range(len(curves)):
        own = whose == i
        if not own.any():
            result[:, i] = 0.5 + at[:, i]
            continue
        near = d2[:, own] ** (-power / 2)
        near /= near.max(1, keepdims=True)
        result[:, i] = 0.5 + at[:, i] - near @ held[own, i] / near.sum(1)
    return np.clip(result, 0, 1)


def average(curves, places, whose, held, at, points, power=2):
    d2 = np.maximum(squared(points, places), 1e-12)
    w = d2 ** (-power / 2)
    w /= w.sum(1, keepdims=True)
    return mixed(curves, whose, w, split(curves, places, whose, held, at, points))


def mixed(curves, whose, w, left):
    out = 0
    for i, c in enumerate(curves):
        share = w[:, whose == i].sum(1, keepdims=True)
        out = out + share * (left[:, i:i + 1] * c.left + (1 - left[:, i:i + 1]) * c.right)
    return out


def shadowed(curves, places, whose, held, at, points, q=8, s=1.5, directions=32):
    offsets = places[None] - points[:, None]
    d2 = np.maximum((offsets ** 2).sum(2), 1e-12)
    near = 1 / np.sqrt(d2.min(1, keepdims=True))
    w = np.zeros(d2.shape)
    for d in range(directions):
        a = 2 * np.pi * (d + 0.5) / directions
        c = np.maximum(0, (offsets @ np.array([np.cos(a), np.sin(a)])) / d2 / near) ** q
        total = c.sum(1, keepdims=True)
        w += c * np.where(total > 1e-30, np.maximum(total, 1e-30) ** (s / q - 1), 0)
    w /= w.sum(1, keepdims=True)
    return mixed(curves, whose, w, split(curves, places, whose, held, at, points))


def png(path, image):
    image = (np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)
    h, w, _ = image.shape
    raw = b"".join(b"\0" + row.tobytes() for row in image)
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    with open(path, "wb") as file:
        file.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))


# How far each model is from the curves' colors just beside them, and how far past 0 and 1 it goes.
def beside(curves, whose, places, on, field):
    worst = []
    for i, c in enumerate(curves):
        own = whose == i
        if c.blur or not own.any():
            continue
        f = c.flat[on[own]]
        n = np.stack([f[:, 3] - f[:, 1], f[:, 0] - f[:, 2]], 1)
        n /= np.hypot(n[:, 0], n[:, 1])[:, None]
        for side, want in ((1, c.left), (-1, c.right)):
            worst.append(np.abs(field(places[own] + side * 5e-4 * n) - want).max(1))
    return np.concatenate(worst) if worst else np.zeros(1)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    rows = []
    print(f"{'':44}{'places':>7}  " + "".join(f"{m:>26}" for m in ("spline", "average", "shadowed")))
    for preset in presets():
        scale, curves, places, on, whose = setup(preset)
        width, height, points = grid(scale)
        row, text = [], ""
        for model in (spline, average, shadowed):
            def field(p):
                held, at = turns(curves, places, on, whose, p)
                return model(curves, places, whose, held, at, p)
            image = field(points)
            off = beside(curves, whose, places, on, field)
            past = max(0, image.max() - 1, -image.min())
            text += f"  off {np.median(off):.3f} {off.max():.3f} past {past:.2f}"
            row.append(image.reshape(height, width, 3))
        print(f"{preset['name'][:43]:44}{len(places):7}{text}", flush=True)
        w = 320
        padded = [np.concatenate([r, np.ones((height, max(0, w - r.shape[1]), 3))], 1)[:, :w] for r in row]
        rows.append(np.concatenate(padded, 1))
    half = (len(rows) + 1) // 2
    for k, part in enumerate((rows[:half], rows[half:])):
        png(os.path.join(out, f"jumps-{k + 1}.png"), np.concatenate(part, 0))
