// Keeping the thin plate spline and the biharmonic series within the stops' colors: clamped, or eased in.

test("clamped or eased, a box is its own colors put through the limit, and never past the stops'", async t => {
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Two stops close together", "Stops in one corner", "Four stops"]) {
        await preset(name);
        for (const model of ["spline", "series"]) {
            const index = box(model);
            set("limit", "none");
            const free = (await grab(index)).values.slice();
            for (const kind of ["clamp", "ease"]) {
                set("limit", kind);
                const limit = stopLimits(stopColors());
                const readout = await grab(index);
                t.equal(JSON.stringify(views[index].renderer.gradient.limit), JSON.stringify(limit), `${name}, ${model}, ${kind}: the renderer has the limits`);
                let miss = 0, past = 0, changed = 0;
                for (let i = 0; i < free.length; ++i) {
                    const k = i % 4;
                    miss = Math.max(miss, Math.abs(readout.values[i] - limitedComponent(free[i], limit, k)));
                    past = Math.max(past, limit.low[k] - readout.values[i], readout.values[i] - limit.high[k]);
                    changed += Math.abs(readout.values[i] - free[i]) > 1e-4;
                }
                t.below(miss, 2e-5, `${name}, ${model}, ${kind}: the worst miss from the limit of its own colors`);
                t.below(past, 1e-6, `${name}, ${model}, ${kind}: how far past the stops' components`);
                t.above(changed, 10, `${name}, ${model}, ${kind}: texels it changed`);
                // Every stop keeps its color: the limit leaves each stop's own components as they are.
                let atStops = 0;
                for (const color of stopColors())
                    color.forEach((v, k) => atStops = Math.max(atStops, Math.abs(limitedComponent(v, limit, k) - v)));
                t.below(atStops, 1e-12, `${name}, ${model}, ${kind}: how far a stop's color is moved`);
                await sleep(300);
                t.ok((kind === "ease" ? /Eased into the stops' colors/ : /Clamped to the stops' colors/).test(views[index].numbers.textContent), `${name}, ${model}, ${kind}: the numbers say so`);
            }
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("easing has no crease, and bends only near an end of the range", async t => {
    const limit = { low: [0, 0, 0, 0], high: [1, 1, 1, 1], lowKnee: [0.25, 0.25, 0.25, 0.25], highKnee: [0.25, 0.25, 0.25, 0.25] };
    const at = v => limitedComponent(v, limit, 0);
    t.equal(at(0.5), 0.5, "the middle of the range is left alone");
    t.equal(`${at(1.5)} ${at(-2)}`, "1 0", "past an end it's the end");
    const slope = v => (at(v + 1e-6) - at(v - 1e-6)) / 2e-6;
    t.below(Math.abs(slope(0.75) - 1), 1e-4, "where a knee starts, the slope is still 1");
    t.below(Math.abs(slope(1)), 1e-4, "and at the end it's level");
    t.below(Math.abs(slope(0)), 1e-4, "at the other end too");
    let last = -Infinity, rising = true;
    for (let v = -0.5; v <= 1.5; v += 0.001) {
        rising = rising && at(v) >= last;
        last = at(v);
    }
    t.ok(rising, "it never turns back");
    // A knee stops short of the next stop's component.
    state.stops = [{ p: [0.2, 0.5], color: "#000000", spread: 0 }, { p: [0.5, 0.5], color: "#e6e6e6", spread: 0 }, { p: [0.8, 0.5], color: "#ffffff", spread: 0 }];
    set("space", "srgb");
    set("limit", "ease");
    const knees = stopLimits(stopColors());
    t.below(Math.abs(knees.highKnee[0] - 0.1) + Math.abs(knees.lowKnee[0] - 0.25), 0.01, "the knees with a stop a tenth below the top");
});

test("the limit is the spline's and the series' alone, and only on the whole gradient", async t => {
    await preset("Two stops close together");
    selection = 0;
    set("limit", "clamp");
    await sleep(500);
    t.ok(views[box("spline")].renderer.gradient.limit && views[box("series")].renderer.gradient.limit, "the spline and the series are limited");
    t.ok(!views[box("harmonic")].renderer.gradient.limit && !views[box("average")].renderer.gradient.limit, "the others aren't");
    for (const view of ["term", "partial", "seriesTerm", "plane"]) {
        set("view", view);
        await sleep(400);
        t.ok(!views[box("spline")].renderer.gradient.limit && !views[box("series")].renderer.gradient.limit, `${view}: a part of the gradient isn't limited`);
    }
    set("view", "influence");
    await sleep(400);
    t.ok(!views[box("series")].influence.gradient.limit, "nor is the influence");
    set("view", "gradient");
    set("splineDrawing", "pixel");
    await sleep(600);
    for (const model of ["spline", "series"]) {
        const pixel = await drawnPixels(views[box(model)].renderer);
        set("splineDrawing", "grid");
        await sleep(600);
        const grid = await drawnPixels(views[box(model)].renderer);
        set("splineDrawing", "pixel");
        await sleep(600);
        let apart = 0;
        for (let i = 0; i < pixel.length; ++i)
            apart += Math.abs(pixel[i] - grid[i]) > 4;
        t.below(apart / (pixel.length / 4), 2e-3, `${model}: clamped at every pixel as from the grid, the share of pixels more than 4 8-bit steps apart`);
    }
    state.models = ["harmonic", "average"];
    changed();
    await sleep(300);
    t.ok(!shown("limitRow"), "the setting hides with the spline and the series");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
