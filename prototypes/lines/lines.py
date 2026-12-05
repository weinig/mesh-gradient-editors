#!/usr/bin/env python3
# A line that holds colors, in the biharmonic model's cosine series: not as a row of stops, but as a pull spread
# along it, whose cosines can be written down. See README.md.
#
#   python3 prototypes/lines/lines.py                     how few unknowns a line takes, against a row of stops
#   python3 prototypes/lines/lines.py --image out.png     and a picture of it
#
# Needs NumPy, SciPy (for ../series/series.py's imports), and Pillow for the picture.
import argparse
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "series"))
import series  # noqa: E402

# The box is ASPECT wide and 1 high. A line from one place to another holds a color that runs from its first end's to
# its last's, and two stops hold theirs.
ASPECT = 1.5
LINE = np.array([[0.3, 0.25], [1.1, 0.7]])
LINE_COLORS = np.array([[0.88, 0.27, 0.48], [1.0, 0.82, 0.4]])
STOPS = np.array([[0.25, 0.8], [1.25, 0.2]])
STOP_COLORS = np.array([[0.10, 0.08, 0.27], [0.18, 0.09, 0.38]])


# MARK: - A pull spread along a segment
#
# A stop's pull is at one point, and its cosines are ε(m) ε(n) cos(m π p.x / aspect) cos(n π p.y) / λ². A pull
# spread along a segment from a to b, as much per length as a density says, has the same over the segment summed:
#
#   ε(m) ε(n) / λ² ∫ density(s) cos(m π x(s) / aspect) cos(n π y(s)) ds
#
# The two cosines' product is half the cosine of a sum and of a difference, each a cosine of something that changes
# evenly along the segment, so with a density that's a straight ramp the sum over the segment has a closed form.
# The densities here are ramps: 1 at one end of a segment and 0 at the other.

# ∫ cos(c0 + c1 s) ds and ∫ s cos(c0 + c1 s) ds for s from 0 to 1.
def ramp_integrals(c0, c1):
    small = np.abs(c1) < 1e-4
    safe = np.where(small, 1.0, c1)
    whole = np.where(small, np.cos(c0) - c1 * np.sin(c0) / 2, (np.sin(c0 + c1) - np.sin(c0)) / safe)
    ramp = np.where(small, np.cos(c0) / 2 - c1 * np.sin(c0) / 3,
                    np.sin(c0 + c1) / safe + (np.cos(c0 + c1) - np.cos(c0)) / safe ** 2)
    return whole, ramp


# The cosines of two pulls along the segment from a to b, `size` each way: one with a density of 1 at a falling to 0
# at b, and one rising from 0 at a to 1 at b.
def segment_tables(aspect, a, b, size):
    m = np.arange(size)
    across, down = m[:, None] * np.pi / aspect, m[None, :] * np.pi
    twice = np.where(m == 0, 1.0, 2.0)
    squared = across ** 2 + down ** 2
    squared[0, 0] = 1.0
    scale = twice[:, None] * twice[None, :] / squared ** 2 * np.linalg.norm(b - a)
    scale[0, 0] = 0.0
    whole, ramp = 0.0, 0.0
    for sign in (1.0, -1.0):
        w, r = ramp_integrals(across * a[0] + sign * down * a[1], across * (b[0] - a[0]) + sign * down * (b[1] - a[1]))
        whole, ramp = whole + 0.5 * w, ramp + 0.5 * r
    return scale * (whole - ramp), scale * ramp


# A table's value at each of `points`.
def at(aspect, table, points):
    size = len(table)
    across = np.cos(np.outer(points[:, 0], np.arange(size)) * np.pi / aspect)
    down = np.cos(np.outer(points[:, 1], np.arange(size)) * np.pi)
    return np.einsum("km,kn,mn->k", across, down, table)


# MARK: - The gradient

# Where `count` places are along the line, from 0 at one end to 1 at the other: evenly, or closer together toward
# the ends, as a circle's evenly spaced points are when seen edge on.
def evenly(count):
    return np.linspace(0, 1, count)


def toward_ends(count):
    return (1 - np.cos(np.pi * np.arange(count) / (count - 1))) / 2


# The line cut into `elements` equal segments, with a density at each of their ends for each color component, ramps
# between: the unknowns, with a weight for each stop and the constant. They're such that the gradient has the line's
# color at each of those ends and each stop's color at the stop, and that all the pull adds up to nothing.
#
# Returns the gradient as a table of cosines, the densities, and the system's condition number.
def solve(elements, size, spaced=None):
    along = (spaced or evenly)(elements + 1)[:, None]
    nodes = LINE[0] + along * (LINE[1] - LINE[0])
    node_colors = LINE_COLORS[0] + along * (LINE_COLORS[1] - LINE_COLORS[0])
    # Each node's pull: the ramps of the segments either side of it. And how much pull it is in all.
    tables = np.zeros((elements + 1, size, size))
    totals = np.zeros(elements + 1)
    for e in range(elements):
        falling, rising = segment_tables(ASPECT, nodes[e], nodes[e + 1], size)
        tables[e] += falling
        tables[e + 1] += rising
        totals[[e, e + 1]] += np.linalg.norm(nodes[e + 1] - nodes[e]) / 2
    held = np.vstack([nodes, STOPS])
    count = len(held)
    system = np.zeros((count + 1, count + 1))
    for i, table in enumerate(tables):
        system[:count, i] = at(ASPECT, table, held)
    for k, place in enumerate(STOPS):
        system[:count, elements + 1 + k] = series.green(ASPECT, held, place, 4000)
    system[:count, count] = 1.0
    system[count, :elements + 1] = totals
    system[count, elements + 1:count] = 1.0
    solved = np.linalg.solve(system, np.vstack([node_colors, STOP_COLORS, np.zeros((1, 3))]))
    density, weight, constant = solved[:elements + 1], solved[elements + 1:count], solved[count]
    cosines = np.einsum("ic,imn->mnc", density, tables) + series.table(ASPECT, STOPS, weight, constant, size)
    cosines[0, 0] = constant
    return cosines, density, np.linalg.cond(system)


# The line as a row of `count` stops and nothing else, as ../series does stops: the gradient's table.
def row_of_stops(count, size, spaced=evenly):
    along = spaced(count)[:, None]
    places = np.vstack([LINE[0] + along * (LINE[1] - LINE[0]), STOPS])
    colors = np.vstack([LINE_COLORS[0] + along * (LINE_COLORS[1] - LINE_COLORS[0]), STOP_COLORS])
    weight, constant = series.weights(ASPECT, places, colors, 4000)
    return series.table(ASPECT, places, weight, constant, size)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--image", help="where to write a picture of the gradient")
    parser.add_argument("--size", type=int, default=256, help="how many cosines each way")
    arguments = parser.parse_args()
    size = arguments.size
    xs, ys = (np.arange(150) + 0.5) / 100.0, (np.arange(100) + 0.5) / 100.0
    drawn = lambda cosines: series.drawn(ASPECT, cosines, xs, ys)
    # Along the line, between its ends: how far the gradient is from the color the line holds.
    along = np.linspace(0, 1, 401)[:, None]
    on_line = LINE[0] + along * (LINE[1] - LINE[0])
    line_colors = LINE_COLORS[0] + along * (LINE_COLORS[1] - LINE_COLORS[0])
    off_line = lambda cosines: np.abs(np.stack([at(ASPECT, cosines[:, :, c], on_line) for c in range(3)], 1) - line_colors).max()

    print(f"With {size} × {size} cosines, in a color's components from 0 to 1. \"Changed\" is how far the gradient is,")
    print("anywhere in the box, from the row above's; \"off the line\" how far it is from the line's color along the line.")
    finest = {}
    # Segments closer together than the shortest cosine's wave can't be told apart, so those stop sooner.
    for name, spaced, most in (("evenly spaced", evenly, 64), ("closer together toward the line's ends", toward_ends, 16)):
        print(f"\nThe line as segments with a density at each end, {name}:")
        print("  segments  unknowns  changed  off the line  condition  largest density")
        last = None
        for elements in (1, 2, 4, 8, 16, 32, 64):
            if elements > most:
                break
            cosines, density, condition = solve(elements, size, spaced)
            picture = drawn(cosines)
            changed = "       " if last is None else f"{np.abs(picture - last).max():7.5f}"
            print(f"  {elements:8d}  {elements + 1:8d}  {changed}  {off_line(cosines):12.5f}  {condition:9.1e}  {np.abs(density).max():15.1f}")
            last = picture
        finest[f"segments, {name}"] = (last, cosines)

        print(f"\nThe line as a row of stops, {name}:")
        print("     stops  changed  off the line")
        last = None
        for count in (2, 3, 5, 9, 17, 33, 65):
            if count > most + 1:
                break
            cosines = row_of_stops(count, size, spaced)
            picture = drawn(cosines)
            changed = "       " if last is None else f"{np.abs(picture - last).max():7.5f}"
            print(f"  {count:8d}  {changed}  {off_line(cosines):12.5f}")
            last = picture
        finest[f"stops, {name}"] = (last, cosines)

    print("\nHow far apart the finest of each are:")
    names = list(finest)
    for i, first in enumerate(names):
        for second in names[i + 1:]:
            print(f"  {np.abs(finest[first][0] - finest[second][0]).max():.5f}  {first}; {second}")

    whole = finest["segments, evenly spaced"][1]
    print("\nThe 64 even segments from fewer cosines, against all of them:")
    for cut in (16, 32, 64, 128):
        if cut < size:
            print(f"  {cut:4d} × {cut:<4d} furthest {np.abs(drawn(whole[:cut, :cut]) - drawn(whole)).max():.5f}")
    if arguments.image:
        from PIL import Image
        height = 400
        colors = series.drawn(ASPECT, whole, (np.arange(round(ASPECT * height)) + 0.5) / height, (np.arange(height) + 0.5) / height)
        Image.fromarray((np.clip(colors, 0, 1) * 255).round().astype(np.uint8)).save(arguments.image)


if __name__ == "__main__":
    main()
