// Stops' weights in the sheets, which light stops hold by springs and heavy ones shift, and in the harmonic grid, whose shares they multiply. Colors
// run 0 to 1.

const weighted = (...weights) => state.stops.forEach((stop, i) => stop.weight = weights[i] ?? null);

test("weights shift no stop, take no point past another or out of the box, and can be undone", async t => {
    for (const [name, ...weights] of [["Six stops", 4], ["Six stops", -8, 0, 8, -3], ["Two stops close together", 3, -2, 0, 1.5], ["First light", 2, -2, 1, 5, -4]]) {
        await preset(name);
        weighted(...weights);
        const shift = weightShift("spline"), what = `${name}, weights ${weights}`, at = p => shifted(shift, p);
        t.below(Math.max(...state.stops.map(({ p }) => Math.hypot(...at(p).map((v, axis) => v - p[axis])))), 1e-9, `${what}: the furthest a stop is from itself`);
        let least = Infinity, out = 0, back = 0;
        for (let i = 0; i < 40; ++i) {
            for (let j = 0; j < 30; ++j) {
                const p = [(i + 0.5) / 40, (j + 0.5) / 30], h = 1e-6, from = at(p), right = at([p[0] + h, p[1]]), down = at([p[0], p[1] + h]);
                least = Math.min(least, ((right[0] - from[0]) * (down[1] - from[1]) - (right[1] - from[1]) * (down[0] - from[0])) / h ** 2);
                out = Math.max(out, -Math.min(...from), Math.max(...from) - 1);
                back = Math.max(back, Math.hypot(...at(unshifted(shift, p)).map((v, axis) => v - p[axis])));
            }
        }
        t.above(least, -1e-6, `${what}: the least a patch keeps of its area, under 0 where it's turned over`);
        t.below(out, 1e-9, `${what}: how far out of the box a color is read`);
        t.below(back, 1e-3, `${what}: how far off undoing it is`);
    }
    await preset("Six stops");
    state.stops.forEach(stop => stop.weight = 3);
    t.equal(weightShift("spline"), null, "stops with the same weight are as they are with none");
});

test("each sheet's box is its sheet read where the heavy stops have it, with the light ones' own colors around them", async t => {
    state.models = ["spline", "definition", "series", "biharmonic"];
    set("space", "srgb");
    set("numbers", true);
    for (const drawing of ["pixel", "grid"]) {
        await preset("Six stops");
        set("splineDrawing", drawing);
        const plain = await grab(MODELS.indexOf("biharmonic"));
        weighted(2, -2, 0, 1);
        const sampled = p => {
            const at = [p[0] * plain.width - 0.5, p[1] * plain.height - 0.5], corner = at.map(Math.floor), part = at.map((v, axis) => v - corner[axis]);
            return [0, 1, 2, 3].map(k => [0, 1, 2, 3].reduce((sum, i) => {
                const x = clamp(corner[0] + (i & 1), 0, plain.width - 1), y = clamp(corner[1] + (i >> 1), 0, plain.height - 1);
                return sum + plain.values[4 * (y * plain.width + x) + k] * (i & 1 ? part[0] : 1 - part[0]) * (i >> 1 ? part[1] : 1 - part[1]);
            }, 0));
        };
        for (const [model, colorOf, most] of [["spline", p => splineColor(currentSpline(), p), 2e-3], ["definition", p => splineColor(currentSpline("definition"), p), 2e-3], ["series", seriesColorAt, 3e-3], ["biharmonic", sampled, 5e-3]]) {
            // The grid's solve without weights is only what heavy stops shift, so it has no light ones here.
            weighted(2, model === "biharmonic" ? 0 : -2, 0, 1);
            const shift = weightShift(model);
            t.equal(shift.dots.length, model === "biharmonic" ? 0 : 1, `${model}: the light stops`);
            const readout = await grab(MODELS.indexOf(model));
            t.below(boxMiss(readout, p => weighedColor(shift, p, colorOf, heldColors())), most, `${model}, by ${drawing}: the worst miss`);
        }
        weighted(2, -2, 0, 1);
        await grab(MODELS.indexOf("spline"));
        if (drawing === "pixel") {
            for (const model of ["spline", "definition"]) {
                const pixel = await drawnPixels(views[MODELS.indexOf(model)].renderer);
                set("splineDrawing", "grid");
                await grab(MODELS.indexOf(model));
                const grid = await drawnPixels(views[MODELS.indexOf(model)].renderer);
                t.below(pixel.reduce((sum, v, i) => sum + (Math.abs(v - grid[i]) > 4), 0) / (pixel.length / 4), 2e-3, `${model}: the share of pixels drawn differently at every pixel and from the grid`);
                set("splineDrawing", "pixel");
            }
        }
    }
    const held = await grab(MODELS.indexOf("definition"));
    t.below(pastStopsBy(held, stopColors()), 0.01, "the bounded spline stays within the stops' colors");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("a light stop goes toward not being there, but for a dot of its color, and doesn't fan out", async t => {
    set("space", "srgb");
    const readers = { spline: p => splineColor(currentSpline(), p), definition: p => splineColor(currentSpline("definition"), p), series: seriesColorAt };
    const apart = (a, b) => Math.max(...a.map((v, k) => Math.abs(v - b[k])));
    for (const [name, light] of [["Four stops", 0], ["Six stops", 1], ["Black and white stops", 5]]) {
        for (const [model, read] of Object.entries(readers)) {
            const what = `${name}, ${model}`, colorAt = p => weighedColor(weightShift(model), p, read, heldColors());
            const places = Array.from({ length: 96 }, (_, i) => [(i % 12 + 0.5) / 12, (Math.floor(i / 12) + 0.5) / 8]);
            await preset(name);
            const own = stopColors()[light], [x, y] = state.stops[light].p;
            state.stops[light].weight = -10;
            const lightest = places.map(colorAt);
            t.below(apart(colorAt([x, y]), own), 1e-4, `${what}: how far the light stop is from its color at its point`);
            // Colors a little way out all around the stop, past its dot: with a fan they're those of the stops each way.
            const around = Array.from({ length: 16 }, (_, i) => colorAt([x + 0.02 * Math.cos(i * Math.PI / 8), y + 0.02 * Math.sin(i * Math.PI / 8)]));
            t.below(Math.max(...around.map(color => apart(color, around[0]))), 0.15, `${what}: how much the colors close around it differ`);
            state.stops.splice(light, 1);
            const without = places.map(colorAt), misses = places.map((_, i) => apart(lightest[i], without[i]));
            t.below(misses.reduce((sum, v) => sum + v, 0) / misses.length, model === "definition" ? 0.04 : 0.02, `${what}: how far from the gradient without the stop, on average`);
        }
    }
});

test("a weight that slides past 0 changes nothing at once, and the bounded spline stays within the stops' colors", async t => {
    set("space", "srgb");
    for (const [name, ...weights] of [["Four stops", 1], ["Three stops", 0, 1], ["Six stops", 0, 1, 0, 0, -1], ["Stops in one corner", 0, 0, 0, 1], ["Stops on a line", 0, 1]]) {
        await preset(name);
        let last = null, most = 0, past = 0;
        for (const by of [-6, -4, -2, -0.05, 0, 0.05]) {
            weighted(...weights.map(weight => weight * by));
            const shift = weightShift("definition"), held = heldColors(), colors = Array.from({ length: 96 }, (_, i) => weighedColor(shift, [(i % 12 + 0.5) / 12, (Math.floor(i / 12) + 0.5) / 8], p => splineColor(currentSpline("definition"), p), held));
            past = Math.max(past, ...colors.map(color => Math.max(...color.map((v, k) => Math.max(Math.min(...held.map(c => c[k])) - v, v - Math.max(...held.map(c => c[k])))))));
            if (Math.abs(by) < 0.1 && last)
                most = Math.max(most, by > -0.05 ? Math.max(...colors.map((color, i) => Math.max(...color.map((v, k) => Math.abs(v - last[i][k]))))) : 0);
            last = colors;
        }
        t.below(most, 0.05, `${name}: the most a color changes for a twentieth of a weight`);
        t.below(past, 0.012, `${name}: how far past the stops' colors`);
    }
});

test("the harmonic grid's weights multiply its shares, with stops that aren't opaque too", async t => {
    state.models = ["harmonic"];
    set("space", "srgb");
    set("numbers", true);
    const at = MODELS.indexOf("harmonic");
    for (const alphas of [["", "", ""], ["80", "", "33"]]) {
        await preset("Six stops");
        state.stops = ["#ff0000", "#00ff00", "#0000ff"].map((color, i) => ({ ...stop([0.2, 0.8, 0.45][i], [0.3, 0.4, 0.8][i], color + alphas[i]) }));
        // With one component to a stop, a point's color is its shares, times each stop's alpha.
        const alpha = stopColors().map(color => color[3]), plain = await grab(at);
        for (const weights of [[1, 0, 0], [-3, 2, 0], [8, 0, -8]]) {
            weighted(...weights);
            const readout = await grab(at);
            let worst = 0;
            for (let c = 0; c < plain.width * plain.height; c += 37) {
                const shares = weights.map((weight, k) => plain.values[4 * c + k] / alpha[k] * 2 ** weight), total = shares.reduce((a, b) => a + b, 0);
                worst = Math.max(worst, ...shares.map((share, k) => Math.abs(share / total * alpha[k] - readout.values[4 * c + k])));
            }
            t.below(worst, 5e-3, `alphas ${alpha.map(v => v.toFixed(2))}, weights ${weights}: the worst miss`);
        }
        weighted();
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("every model's CSS has the weights, and the views of a sheet's parts leave them out", async t => {
    await preset("Six stops");
    weighted(2);
    for (const model of MODELS) {
        state.models = [model];
        t.ok(/ \/ 2\b/.test(cssText()), `${model}: its CSS has the weight`);
    }
    state.models = ["spline"];
    state.view = "plane";
    t.equal(weightShift("spline"), null, "the linear part isn't shifted");
    state.view = "gradient";
});

test("a view of a part of one model leaves the others' weights and limits as they are", async t => {
    state.models = ["spline", "definition", "series", "biharmonic"];
    await preset("Louder and quieter stops");
    set("limit", "clamp");
    for (const [view, model] of [["gradient", null], ["plane", "spline"], ["term", "spline"], ["partial", "series"], ["seriesTerm", "series"], ["mirror", "series"]]) {
        set("view", view);
        for (const other of SHIFTED_MODELS)
            t.equal(!!gradientData(other).shift, other !== model, `${view}: whether the ${other} is shifted`);
        for (const other of ["spline", "series"])
            t.equal(!!gradientData(other).limit, other !== model || view === "mirror", `${view}: whether the ${other} is clamped`);
    }
});
