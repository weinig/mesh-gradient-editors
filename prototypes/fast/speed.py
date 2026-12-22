#!/usr/bin/env python3
"""How long the GPU takes over the definition and the biharmonic, drawn at every pixel and small and scaled up, and
solved on a grid, with the freeform editor's own renderers. Opens the built editor in Safari, as tests/run.py does.

python3 prototypes/fast/speed.py                 the built page
python3 prototypes/fast/speed.py --against REV   and the page built at REV
python3 prototypes/fast/speed.py --steps         and how near the grid's solve comes with fewer steps
"""

import os
import subprocess
import sys

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..", "..")
sys.path.insert(0, os.path.join(root, "tests"))
import run

CASE = r"""
cases.length = 0;
test("speed", async t => {
    const say = text => t.ok(false, text);
    const WIDTH = 2048, HEIGHT = 1366;
    const format = navigator.gpu.getPreferredCanvasFormat();
    const texture = device.createTexture({ size: [WIDTH, HEIGHT], format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    // The middle of seven timings of `encode` done `times` over in one submission.
    const time = async (encode, times) => {
        const each = [];
        for (let i = 0; i < 8; ++i) {
            const start = performance.now(), encoder = device.createCommandEncoder();
            for (let j = 0; j < times; ++j)
                encode(encoder);
            device.queue.submit([encoder.finish()]);
            await device.queue.onSubmittedWorkDone();
            if (i)
                each.push((performance.now() - start) / times);
        }
        return each.sort((a, b) => a - b)[3];
    };
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const free = { tension: 0, limit: "none", tensionIn: "box", seriesStops: "point", stopSize: "texel", edges: "mirrored", space: "srgb", view: "gradient" };
    Object.assign(state, free, { width: 1536, height: 1024 });
    const maker = (model, settings) => {
        Object.assign(state, free, settings);
        const renderer = new (MODEL_RENDERERS[model] ?? WebGPUFreeformGradientRenderer)(device, { shader: SHADER, format });
        renderer.setGradient({ ...gradientData(model), gamutMapping: 0 });
        renderer.prepare(WIDTH, HEIGHT);
        return renderer;
    };
    const solve = async renderer => {
        const encoder = device.createCommandEncoder();
        encodeSolve(renderer, encoder, WIDTH, HEIGHT);
        device.queue.submit([encoder.finish()]);
        await device.queue.onSubmittedWorkDone();
    };
    for (const count of [4, 8, 16]) {
        state.stops = Array.from({ length: count }, () => stop(random(), random(), `rgb(${[0, 1, 2].map(() => Math.floor(256 * random())).join(" ")})`));
        for (const [name, model, settings] of [["definition", "spline", { tension: 1, limit: "hull" }], ["series, 64 cosines", "series", { cosines: 64 }], ["series, 32 cosines", "series", { cosines: 32 }]]) {
            const line = [];
            for (const [drawing, resolution] of [["pixel", 256], ["grid", 512], ["grid", 256]]) {
                const renderer = maker(model, { ...settings, splineDrawing: drawing, resolution });
                renderer.setGradient({ ...renderer.gradient, resolution });
                await solve(renderer);
                const draw = await time(encoder => renderer.encode(encoder, texture.createView(), WIDTH, HEIGHT), drawing === "pixel" ? 6 : 40);
                if (drawing === "pixel")
                    line.push(`every pixel ${draw.toFixed(2)} ms`);
                else
                    line.push(`${resolution} across ${(draw + await time(encoder => renderer.encodeSolve(encoder), 20)).toFixed(2)} ms`);
                renderer.destroy?.();
            }
            say(`${count} stops, ${name}: ${line.join(", ")}`);
        }
        if (count === 4)
            continue;
        const line = [];
        for (const resolution of [256, 512, 1024]) {
            const renderer = maker("biharmonic", {});
            renderer.setGradient({ ...renderer.gradient, resolution });
            await solve(renderer);
            line.push(`${resolution} across ${(await time(encoder => renderer.encodeSolve(encoder), 4)).toFixed(1)} ms`);
            if (STEPS) {
                const values = async renderer => {
                    renderer.solvedSize = null;
                    await solve(renderer);
                    const level = renderer.levels[0];
                    return (await dumpTextures(renderer, [["values", level.values.texture]], level.width, level.height)).values;
                };
                // The series is what the grid comes to as it gets finer, from another formula altogether.
                const series = maker("series", { cosines: 64 });
                series.setGradient({ ...series.gradient, resolution });
                const exact = await values(series), apart = [];
                for (const [first, second, restart] of [[16, 16, 0], [40, 40, 10], [40, 40, 5], [16, 8, 0], [16, 8, 4], [12, 8, 0], [12, 8, 4], [12, 6, 0], [12, 6, 6], [10, 6, 0], [8, 8, 0], [8, 8, 4]]) {
                    renderer.finestSteps = first;
                    renderer.finestRefining = second;
                    renderer.finestRestart = restart;
                    const got = await values(renderer);
                    let worst = 0, sum = 0;
                    for (let i = 0; i < got.length; ++i) {
                        worst = Math.max(worst, Math.abs(got[i] - exact[i]));
                        sum += (got[i] - exact[i]) ** 2;
                    }
                    apart.push(`${first}+${second}${restart ? " afresh every " + restart : ""}: ${worst.toExponential(1)}, ${Math.sqrt(sum / got.length).toExponential(1)}`);
                }
                say(`${count} stops, grid of ${resolution}, furthest and RMS from the series, by steps in the first solve and the second: ${apart.join("; ")}`);
            }
            renderer.destroy?.();
        }
        say(`${count} stops, biharmonic grid: ${line.join(", ")}`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
"""

capture = open(os.path.join(root, "prototypes", "exact", "capture.js")).read()
DUMP = capture[capture.index("async function dumpTextures"):capture.index('\ntest("capture"')]
page_for = run.page_for
revision = sys.argv[sys.argv.index("--against") + 1] if "--against" in sys.argv else None
if run.screen_is_locked():
    sys.exit("The screen is locked, and Safari draws nothing behind it.")
subprocess.run(["caffeinate", "-u", "-t", "2"])
subprocess.Popen(["caffeinate", "-di", "-w", str(os.getpid())])
for label, rev in [("built now", None)] + ([(revision, revision)] if revision else []):
    def timed_page(editor, only, name):
        steps = "--steps" in sys.argv and not rev
        page = page_for(editor, [], name)
        if rev:
            built = open(os.path.join(root, run.EDITORS[editor])).read()
            tail = page[built.index("</body>"):]
            old = subprocess.run(["git", "-C", root, "show", f"{rev}:{run.EDITORS[editor]}"], capture_output=True, text=True, check=True).stdout
            page = old[:old.index("</body>")] + tail
        assert page.count("runCases();\n") == 1
        return page.replace("runCases();\n", f"const STEPS = {str(steps).lower()};\n" + DUMP + CASE + "\nrunCases();\n")

    run.page_for = timed_page
    print(label)
    for name, lines in run.run("freeform", [], 110):
        print("\n".join(lines))
