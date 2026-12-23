// The bounded spline's own box: the spline with a tension of 1, within the hull of the stops' colors.

const DEFINITION = MODELS.indexOf("definition");

test("the bounded spline's box is the spline with its settings, whatever the spline's own are", async t => {
    state.models = ["spline", "definition"];
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Six stops", "Opacity", "Stops just outside the box", "One stop"]) {
        await preset(name);
        set("tension", "1");
        set("tensionIn", "box");
        set("limit", "hull");
        const same = JSON.stringify(currentSpline()), own = JSON.stringify(currentSpline("definition"));
        t.ok(same === own, `${name}: the same as the spline set to it`);
        set("tension", "4");
        set("tensionIn", "nearest");
        set("limit", "none");
        t.ok(JSON.stringify(currentSpline("definition")) === own && JSON.stringify(currentSpline()) !== own, `${name}: and it stays so when the spline's settings change`);
        const spline = currentSpline("definition"), readout = await grab(DEFINITION);
        let worst = 0;
        for (let y = 0; y < readout.height; y += 9) {
            for (let x = 0; x < readout.width; x += 9)
                splineColor(spline, [(x + 0.5) / readout.width, (y + 0.5) / readout.height]).forEach((v, k) => worst = Math.max(worst, Math.abs(v - readout.values[4 * (y * readout.width + x) + k])));
        }
        t.below(worst, 1e-3, `${name}: the furthest the GPU's sum is from the script's`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the bounded spline is in the CSS, the numbers and a new stop's color, and drawn alike both ways", async t => {
    state.models = ["definition"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Six stops");
    set("splineDrawing", "pixel");
    await grab(DEFINITION);
    t.ok(/freeform-gradient\(bounded-spline in srgb,/.test(cssText()), "the CSS names it");
    t.ok(/Solved within the hull of the stops' colors/.test(EXTRA.numbers(views[DEFINITION], await grab(DEFINITION))), "the numbers say how it was solved");
    const p = [0.42, 0.37], { rgb } = appearance(splineColor(currentSpline("definition"), p), state.space), added = parseColor(colorAt(p)).c;
    t.below(Math.max(...rgb.map((v, k) => Math.abs(v - added[k]))), 1 / 255, "a new stop takes its color there");
    const pixel = await drawnPixels(views[DEFINITION].renderer);
    set("splineDrawing", "grid");
    await grab(DEFINITION);
    const grid = await drawnPixels(views[DEFINITION].renderer);
    let apart = 0;
    for (let i = 0; i < pixel.length; ++i)
        apart += Math.abs(pixel[i] - grid[i]) > 4;
    t.below(apart / (pixel.length / 4), 1e-3, "the share of pixels more than 4 8-bit steps apart");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
