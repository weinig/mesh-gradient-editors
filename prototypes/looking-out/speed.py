#!/usr/bin/env python3
"""How long the GPU takes to draw each formula at every pixel of a 2048 by 1366 box, for more and more stops, with the
freeform editor's own renderers. Opens the built editor in Safari for a few seconds, as tests/run.py does.

python3 prototypes/looking-out/speed.py
"""

import os
import subprocess
import sys

here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(here, "..", "..", "tests"))
import run

CASE = r"""
cases.length = 0;
test("speed", async t => {
    const WIDTH = 2048, HEIGHT = 1366, DRAWS = 12;
    const format = navigator.gpu.getPreferredCanvasFormat();
    const texture = device.createTexture({ size: [WIDTH, HEIGHT], format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const time = async (renderer, draws) => {
        const start = performance.now();
        const encoder = device.createCommandEncoder();
        for (let i = 0; i < draws; ++i)
            renderer.encode(encoder, texture.createView(), WIDTH, HEIGHT);
        device.queue.submit([encoder.finish()]);
        await device.queue.onSubmittedWorkDone();
        return performance.now() - start;
    };
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const free = { tension: 0, limit: "none", tensionIn: "box", seriesStops: "point", splineDrawing: "pixel" };
    const kinds = [["definition", "spline", { ...free, tension: 1, limit: "hull" }], ["thin plate spline", "spline", free], ["weighted average", "average", free], ["shadowed average", "shadowed", free]];
    state.width = 1500, state.height = 1000;
    for (const count of [4, 8, 16, 32, 64]) {
        state.stops = Array.from({ length: count }, () => stop(random(), random(), `rgb(${[0, 1, 2].map(() => Math.floor(256 * random())).join(" ")})`));
        for (const [name, model, settings] of kinds) {
            // The hull's solve grows fast with the stops.
            if (name === "definition" && count > 16)
                continue;
            Object.assign(state, settings);
            const renderer = new MODEL_RENDERERS[model](device, { shader: SHADER, format });
            const start = performance.now();
            const data = gradientData(model);
            const solve = performance.now() - start;
            renderer.setGradient({ ...data, gamutMapping: 0 });
            const encoder = device.createCommandEncoder();
            encodeSolve(renderer, encoder, 256, 171);
            device.queue.submit([encoder.finish()]);
            await device.queue.onSubmittedWorkDone();
            await time(renderer, 2);
            const each = [];
            for (let i = 0; i < 7; ++i)
                each.push(await time(renderer, DRAWS) / DRAWS);
            each.sort((a, b) => a - b);
            const terms = data.spline?.centers.length ?? data.average.centers?.length;
            t.ok(false, `${count} stops, ${name}: ${terms} terms, ${solve.toFixed(1)} ms before drawing, ${each[3].toFixed(2)} ms to draw (${each[0].toFixed(2)} to ${each[6].toFixed(2)})`);
            renderer.destroy();
        }
    }
});
"""

page_for = run.page_for


def timed_page(editor, only, name):
    page = page_for(editor, [], name)
    assert page.count("runCases();\n") == 1
    return page.replace("runCases();\n", CASE + "\nrunCases();\n")


run.page_for = timed_page
if run.screen_is_locked():
    sys.exit("The screen is locked, and Safari draws nothing behind it.")
subprocess.Popen(["caffeinate", "-di", "-w", str(os.getpid())])
for name, lines in run.run("freeform", [], 120):
    print("\n".join(lines))
