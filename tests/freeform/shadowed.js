// The shadowed average's box, and stops' weights. Colors run 0 to 1.

const SHADOWED = MODELS.indexOf("shadowed");
const shadowedHere = () => averageCenters(stopColors(), "shadowed");

// The worst difference between a box and a formula's color at its texels.
function missOf(readout, average) {
    let worst = 0;
    for (let y = 0; y < readout.height; y += 5) {
        for (let x = 0; x < readout.width; x += 5) {
            const color = averageColor(average, [(x + 0.5) / readout.width, (y + 0.5) / readout.height]);
            for (let k = 0; k < 4; ++k)
                worst = Math.max(worst, Math.abs(readout.values[4 * (y * readout.width + x) + k] - color[k]));
        }
    }
    return worst;
}

test("the shadowed average's box is its formula, within the stops' colors, with each stop's color at the stop", async t => {
    state.models = MODELS.slice();
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Four stops", "Two stops close together", "Stops just outside the box", "Opacity", "One stop"]) {
        await preset(name);
        for (const weights of [[], [3, -2, 0, 1.5], [60, -60]]) {
            state.stops.forEach((stop, i) => stop.weight = weights[i] ?? null);
            changed();
            const average = shadowedHere(), colors = stopColors(), readout = await grab(SHADOWED);
            t.below(missOf(readout, average), 2e-3, `${name}, weights ${weights}: the worst miss from the formula`);
            let past = 0;
            for (let i = 0; i < readout.values.length; ++i)
                past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - readout.values[i], readout.values[i] - Math.max(...colors.map(c => c[i % 4])));
            t.below(past, 1e-5, `${name}, weights ${weights}: how far past the stops' components`);
            let off = 0;
            state.stops.forEach((stop, i) => averageColor(average, stop.p).forEach((v, k) => off = Math.max(off, Math.abs(v - colors[i][k]))));
            t.below(off, 1e-6, `${name}, weights ${weights}: the worst miss at a stop`);
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("a stop's weight makes its color count for more or less in both averages, and none at all far under 0", async t => {
    set("space", "srgb");
    await preset("Six stops");
    for (const model of ["average", "shadowed"]) {
        const share = weight => {
            state.stops[1].weight = weight;
            const average = averageCenters(state.stops.map((_, i) => i === 1 ? [1, 1, 1, 1] : [0, 0, 0, 1]), model);
            let sum = 0;
            for (let i = 0; i < 20; ++i)
                for (let j = 0; j < 20; ++j)
                    sum += averageColor(average, [(i + 0.5) / 20, (j + 0.5) / 20])[0] / 400;
            return sum;
        };
        const shares = [-20, -2, -1, 0, 1, 2, 8].map(share);
        t.ok(shares.every((v, i) => !i || v > shares[i - 1]), `${model}: its share of the box grows with its weight (${shares.map(v => v.toFixed(3)).join(", ")})`);
        t.below(shares[0], 1e-4, `${model}: at −20 it has none`);
        t.above(shares.at(-1), 0.95, `${model}: at 8 nearly all`);
        // The same weight for every stop is no weight at all.
        state.stops.forEach(stop => stop.weight = 5);
        const alike = averageColor(averageCenters(stopColors(), model), [0.4, 0.3]);
        state.stops.forEach(stop => stop.weight = null);
        const none = averageColor(averageCenters(stopColors(), model), [0.4, 0.3]);
        t.below(Math.max(...alike.map((v, k) => Math.abs(v - none[k]))), 1e-9, `${model}: the same for all changes nothing`);
    }
});

test("the shadowed average drawn at every pixel is the one from the grid, and its CSS has the weights", async t => {
    state.models = ["shadowed"];
    await preset("Four stops");
    state.stops[1].weight = 1.5;
    set("splineDrawing", "pixel");
    await sleep(700);
    const pixel = await drawnPixels(views[SHADOWED].renderer);
    set("splineDrawing", "grid");
    await sleep(700);
    const grid = await drawnPixels(views[SHADOWED].renderer);
    let apart = 0;
    for (let i = 0; i < pixel.length; ++i)
        apart += Math.abs(pixel[i] - grid[i]) > 4;
    t.below(apart / (pixel.length / 4), 1e-3, "the share of pixels more than 4 8-bit steps apart");
    t.ok(/freeform-gradient\(shadowed in oklab,/.test(cssText()) && / \/ 1\.5,/.test(cssText()), "the CSS");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("a stop added with only the shadowed average shown takes its color there", async t => {
    state.models = ["shadowed"];
    set("space", "srgb");
    await preset("Six stops");
    const p = [0.42, 0.37], { rgb } = appearance(averageColor(shadowedHere(), p), state.space);
    const added = parseColor(colorAt(p)).c;
    t.below(Math.max(...rgb.map((v, k) => Math.abs(v - added[k]))), 1 / 255, "the color it takes");
    const shares = EXTRA.sample(views[SHADOWED], state.stops[1].p)[0];
    t.ok(/2: 100%/.test(shares) && !/1: [1-9]/.test(shares), "and at a stop the color is all that stop's");
});
