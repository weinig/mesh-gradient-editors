#!/usr/bin/env python3
# Measures how far each of the freeform editor's models goes past the stops' colors, for every preset: opens the
# built editor in Safari as the tests do, reads each box back, and prints a table. See README.md.
#
#   python3 prototypes/overshoot/measure.py                    in oklab, with the editor's usual settings
#   python3 prototypes/overshoot/measure.py --space srgb
#   python3 prototypes/overshoot/measure.py --stops texel      the grid models' stops hold one texel, not a disc
import argparse
import http.server
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(os.path.dirname(here))
rows = []


class Receiver(http.server.BaseHTTPRequestHandler):
    def allow(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204)
        self.allow()
        self.end_headers()

    def do_POST(self):
        rows.extend(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
        self.send_response(200)
        self.allow()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *arguments):
        pass


def table(title, cell):
    models = list(dict.fromkeys(row["model"] for row in rows))
    presets = list(dict.fromkeys(row["preset"] for row in rows))
    by = {(row["preset"], row["model"]): row for row in rows}
    lines = [f"{title}\n", "| Preset | " + " | ".join(models) + " |", "|---|" + "---|" * len(models)]
    for preset in presets:
        lines.append(f"| {preset} | " + " | ".join(cell(by[preset, model]) for model in models) + " |")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Measure the freeform editor's models' overshoot.")
    parser.add_argument("--space", default="oklab", help="the space to interpolate in")
    parser.add_argument("--stops", default="disc", choices=["disc", "texel"], help="what a stop holds in the grid models")
    parser.add_argument("--edges", default="mirrored", help="the grid models' edges")
    parser.add_argument("--timeout", type=int, default=900)
    arguments = parser.parse_args()

    # The tests' runner, pointed at a folder with this measurement as the freeform editor's only case.
    spec = importlib.util.spec_from_file_location("harness", os.path.join(root, "tests", "run.py"))
    harness = importlib.util.module_from_spec(spec)
    sys.modules["harness"] = harness
    spec.loader.exec_module(harness)
    if harness.screen_is_locked():
        sys.exit("The screen is locked. Safari draws no frames behind a locked screen.")
    subprocess.Popen(["caffeinate", "-di", "-w", str(os.getpid())])

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Receiver)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    folder = tempfile.mkdtemp(prefix="gradient-editor-measure-")
    os.mkdir(os.path.join(folder, "freeform"))
    shutil.copy(os.path.join(root, "tests", "prelude.js"), folder)
    settings = {"space": arguments.space, "stopSize": arguments.stops, "edges": arguments.edges, "gamut": "srgb", "view": "gradient"}
    with open(os.path.join(folder, "freeform", "measure.js"), "w") as case:
        case.write(f"const MEASURE_PORT = {server.server_address[1]};\nconst MEASURE_SETTINGS = {json.dumps(settings)};\n")
        case.write(open(os.path.join(here, "measure.js")).read())
    harness.here = folder
    try:
        results = harness.run("freeform", "", arguments.timeout)
    finally:
        shutil.rmtree(folder)
        server.shutdown()
    failures = [failure for _, failed in results for failure in failed]
    for failure in failures:
        print(failure)
    if failures or not rows:
        sys.exit(1)
    print(table("Furthest past the stops' colors, in Oklab (lighter, darker or more colorful, whichever is most):",
                lambda row: f"{row['worst']:.3f}" if row["worst"] >= 0.0005 else "0"))
    print()
    print(table("Share of the box outside sRGB, and how far past 0 to 1 at most:",
                lambda row: f"{100 * row['outside']:.0f}%, {row['furthest']:.2f}" if row["outside"] > 0 else "0%"))
    print()
    limited = [row for row in rows if "clamp" in row]
    presets = list(dict.fromkeys(row["preset"] for row in limited))
    by = {(row["preset"], row["model"]): row for row in limited}
    print("Kept to the stops' colors: the share of the box each changes by 0.02 or more in a component, and the share still"
          " outside sRGB after:\n")
    print("| Preset | spline, clamped | spline, eased | series, clamped | series, eased |")
    print("|---|---|---|---|---|")
    for preset in presets:
        cells = [f"{100 * by[preset, model][kind]['moved']:.0f}%, then {100 * by[preset, model][kind]['outside']:.0f}%"
                 for model in ("spline", "series") for kind in ("clamp", "ease")]
        print(f"| {preset} | " + " | ".join(cells) + " |")
    print()
    tense = [row for row in rows if "tension" in row]
    by = {(row["preset"], row["model"]): row for row in rows}
    tensions = list(tense[0]["tension"]) if tense else []
    for title, key in (("its stops points", "tension"), ("its stops discs", "discs")):
        print(f"The series with tension, {title}: how far past the stops' colors, the share outside sRGB, and how far its"
              " colors are from their average as a share of the harmonic grid's. The harmonic grid's for comparison:\n")
        print("| Preset | None | " + " | ".join(tensions) + " | Harmonic grid |")
        print("|---|---|" + "---|" * len(tensions) + "---|")
        for row in tense:
            level = by[row["preset"], "harmonic"]["spread"]
            cell = lambda entry: f"{entry['worst']:.3f}, {100 * entry['outside']:.0f}%, {100 * entry['spread'] / level:.0f}%" if level else "0"
            first = row if key == "tension" else row[key]["0"]
            cells = [cell(first)] + [cell(row[key][tension]) for tension in tensions] + [cell(by[row["preset"], "harmonic"])]
            print(f"| {row['preset']} | " + " | ".join(cells) + " |")
        print()
    planes = [row for row in rows if "plane" in row]
    for among, title, key in (("plane", "in the stops' scale, its stops points", "point"), ("plane", "in the stops' scale, its stops discs", "disc"),
                              ("nearest", "over each stop's distance to its nearest stop, its stops points", "point"),
                              ("nearest", "over each stop's distance to its nearest stop, its stops discs", "disc")):
        print(f"The spline in tension, {title}: how far past the stops' colors, the share outside"
              " sRGB, and how far its colors are from their average as a share of the harmonic grid's:\n")
        tensions = list(planes[0][among][key]) if planes else []
        print("| Preset | None | " + " | ".join(tensions) + " |")
        print("|---|---|" + "---|" * len(tensions))
        for row in planes:
            level = by[row["preset"], "harmonic"]["spread"]
            cell = lambda entry: f"{entry['worst']:.3f}, {100 * entry['outside']:.0f}%, {100 * entry['spread'] / level:.0f}%" if level else "0"
            print(f"| {row['preset']} | " + " | ".join([cell(row)] + [cell(row[among][key][tension]) for tension in tensions]) + " |")
        print()


if __name__ == "__main__":
    main()
