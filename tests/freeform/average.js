// The weighted average's box, measured from what it draws. Colors run 0 to 1.

const AVERAGE = MODELS.indexOf("average");

// The average's stops here, from the page's.
function averageHere() {
    const { points } = gradientData("average");
    return averageCenters(state.stops.map((_, i) => points.slice(i * 8, i * 8 + 4)));
}

test("the average's box is the formula at each texel, and has each stop's color at the stop", async t => {
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Four stops", "Scattered sunset", "Two stops close together", "Stops just outside the box", "Opacity"]) {
        await preset(name);
        const average = averageHere();
        const readout = await grab(AVERAGE);
        let worst = 0;
        for (let y = 0; y < readout.height; y += 3) {
            for (let x = 0; x < readout.width; x += 3) {
                const color = averageColor(average, [(x + 0.5) / readout.width, (y + 0.5) / readout.height]);
                for (let k = 0; k < 4; ++k)
                    worst = Math.max(worst, Math.abs(readout.values[4 * (y * readout.width + x) + k] - color[k]));
            }
        }
        t.below(worst, 2e-4, `${name}: the worst miss from the formula`);
        let atStops = 0;
        state.stops.forEach((stop, i) => averageColor(average, stop.p).forEach((v, k) => atStops = Math.max(atStops, Math.abs(v - average.centers[i][2 + k]))));
        t.below(atStops, 1e-6, `${name}: the worst miss at a stop`);
        t.ok(!gpuError, `${name}: ${gpuError}`);
    }
});

test("the average never leaves the stops' colors, whatever the power", async t => {
    set("space", "srgb");
    set("numbers", true);
    for (const power of ["1", "2", "4"]) {
        set("power", power);
        for (const name of ["Two stops close together", "Stops in one corner", "Six stops"]) {
            await preset(name);
            const { centers } = averageHere();
            const readout = await grab(AVERAGE);
            let past = 0;
            for (let k = 0; k < 4; ++k) {
                const low = Math.min(...centers.map(center => center[2 + k])), high = Math.max(...centers.map(center => center[2 + k]));
                for (let i = k; i < readout.values.length; i += 4)
                    past = Math.max(past, low - readout.values[i], readout.values[i] - high);
            }
            t.below(past, 1e-5, `${name}, power ${power}: how far past the stops' components`);
            await sleep(300);
            t.ok(/Within the stops' colors/.test(views[AVERAGE].numbers.textContent), `${name}, power ${power}: the numbers say it's within the stops' colors`);
        }
    }
    t.equal(views[AVERAGE].renderer.gradient.average.power, 4, "the renderer has the power");
});

test("the average's shares, influence, CSS and drawing", async t => {
    await preset("Four stops");
    const shares = EXTRA.sample(views[AVERAGE], state.stops[1].p)[0];
    t.equal(shares, "Each stop's share: 1: 0%, 2: 100%, 3: 0%, 4: 0%", "at a stop, the color is all that stop's");
    const middle = EXTRA.sample(views[AVERAGE], [0.5, 0.5])[0].match(/\d+%/g).map(parseFloat);
    t.below(Math.abs(middle.reduce((sum, share) => sum + share, 0) - 100), 2, "the shares add up to 100%, but for rounding");
    t.ok(middle.every(share => share >= 0 && share <= 100), "each between 0 and 100%");
    state.models = ["average"];
    changed();
    await sleep(300);
    t.ok($("output").value.startsWith("background-image: freeform-gradient(average in oklab,") && !/spread/.test($("output").value), "its CSS names it, with no spread");
    t.ok(shown("powerRow") && !shown("cosinesRow"), "its power shows, and not the series' cosines");
    selection = 0;
    set("view", "influence");
    await sleep(500);
    t.ok(!gpuError, `the influence gave a WebGPU error: ${gpuError}`);
    set("view", "gradient");
    set("splineDrawing", "pixel");
    await sleep(600);
    t.ok(views[AVERAGE].renderer.gradient.perPixel, "drawn at every pixel");
    const pixel = await drawnPixels(views[AVERAGE].renderer);
    set("splineDrawing", "grid");
    await sleep(600);
    const grid = await drawnPixels(views[AVERAGE].renderer);
    let apart = 0;
    for (let i = 0; i < pixel.length; ++i)
        apart += Math.abs(pixel[i] - grid[i]) > 4;
    t.below(apart / (pixel.length / 4), 1e-3, "the share of pixels more than 4 8-bit steps apart from the grid's");
    state.stops = [{ p: [0.3, 0.4], color: "#ff0000", spread: 0 }, { p: [0.7, 0.6], color: "#0000ff", spread: 0 }, { p: [0.3, 0.4], color: "#00ff00", spread: 0 }];
    t.equal(averageHere().centers.length, 2, "the last of two stops in one place is used");
});
