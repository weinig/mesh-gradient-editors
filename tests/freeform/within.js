// The biharmonic series solved within the stops' colors.

// Takes the bounded solve's steps here and now, until it settles: a page that's covered gets no frames to take
// them in.
async function settleWithin() {
    for (let tries = 0; tries < 20000; ++tries) {
        const bounded = withinSeries(currentSeries().series, stopColors(), modelColors("series"), true);
        if (bounded.settled)
            return bounded;
        if (tries % 10 === 0)
            await sleep(0);
    }
    throw new Error("the bounded solve never settled");
}

// The series' table over the gradient box: every component at 36 by 24 places.
function sampledSeries() {
    const { table } = currentSeries(), out = [];
    for (let i = 0; i < 36; ++i)
        for (let j = 0; j < 24; ++j)
            out.push(tableColor(table, state.cosines, state.cosines, seriesFraction([(i + 0.5) / 36, (j + 0.5) / 24])));
    return out;
}

function pastRange(samples, colors) {
    let past = 0;
    for (let k = 0; k < 3; ++k) {
        const low = Math.min(...colors.map(color => color[k])), high = Math.max(...colors.map(color => color[k]));
        for (const sample of samples)
            past = Math.max(past, low - sample[k], sample[k] - high);
    }
    return past;
}

const furthest = (a, b) => a.reduce((most, sample, i) => Math.max(most, ...sample.map((v, k) => Math.abs(v - b[i][k]))), 0);

test("solved within the stops' colors, the series stays within them and keeps every stop's color", async t => {
    set("space", "srgb");
    set("cosines", "32");
    for (const name of ["Four stops", "Two stops close together"]) {
        await preset(name);
        set("seriesStops", "point");
        set("tension", 0);
        set("limit", "none");
        const colors = stopColors();
        const free = pastRange(sampledSeries(), colors);
        t.above(free, 0.05, `${name}: left as it is, the series is past the stops' colors (${free.toFixed(3)})`);
        set("limit", "within");
        const bounded = await settleWithin();
        t.below(bounded.steps, WITHIN_MOST_STEPS, `${name}: it settles (${bounded.steps} steps)`);
        const samples = sampledSeries();
        const past = pastRange(samples, colors);
        t.below(past, 0.02, `${name}: solved within, it's all but within them (${past.toFixed(4)})`);
        let off = 0;
        state.stops.forEach((stop, i) => {
            const color = tableColor(currentSeries().table, state.cosines, state.cosines, seriesFraction(stop.p));
            off = Math.max(off, ...color.map((v, k) => Math.abs(v - colors[i][k])));
        });
        t.below(off, 1e-6, `${name}: and has each stop's color at the stop (${off.toExponential(1)})`);
        // It isn't the series cut off: the rest of the sheet is shaped by the range too.
        const clamped = sampledSeries().map(sample => sample.slice());
        set("limit", "none");
        const cut = sampledSeries().map(sample => sample.map((v, k) => k < 3 ? clamp(v, Math.min(...colors.map(c => c[k])), Math.max(...colors.map(c => c[k]))) : v));
        t.above(furthest(clamped, cut), 0.03, `${name}: and it isn't the series cut off (${furthest(clamped, cut).toFixed(3)} from it)`);
    }
});

test("solved within, a stop added where the gradient already has its color changes next to nothing", async t => {
    set("space", "srgb");
    set("cosines", "32");
    await preset("Six stops");
    set("seriesStops", "point");
    set("tension", 0);
    set("limit", "within");
    await settleWithin();
    const before = sampledSeries();
    const place = [0.42, 0.37];
    const color = seriesColorAt(place);
    state.stops.push(stop(...place, `color(srgb ${color[0]} ${color[1]} ${color[2]})`));
    changed();
    await settleWithin();
    const within = furthest(before, sampledSeries());
    t.below(within, 0.01, `the gradient moves by ${within.toFixed(4)}`);
    // Each stop's own tension, for the same stop in the spline, moves it by more than ten times that.
    state.stops.pop();
    set("limit", "none");
    set("seriesStops", "disc");
    set("tensionIn", "nearest");
    set("tension", 5);
    const grid = () => {
        const spline = currentSpline(), out = [];
        for (let i = 0; i < 36; ++i)
            for (let j = 0; j < 24; ++j)
                out.push(splineColor(spline, [(i + 0.5) / 36, (j + 0.5) / 24]));
        return out;
    };
    const tense = grid();
    const own = splineColor(currentSpline(), place);
    state.stops.push(stop(...place, `color(srgb ${own[0]} ${own[1]} ${own[2]})`));
    changed();
    const moved = furthest(tense, grid());
    t.above(moved, 10 * within, `where each stop's own tension moves the spline by ${moved.toFixed(4)}`);
});

test("solved within is offered, drawn as it settles, and said in the numbers", async t => {
    set("space", "srgb");
    set("cosines", "32");
    set("numbers", true);
    await preset("Four stops");
    set("limit", "within");
    await settleWithin();
    const { values } = await grab(SERIES);
    const colors = stopColors();
    let past = 0;
    for (let i = 0; i < values.length; ++i) {
        const k = i % 4;
        if (k < 3)
            past = Math.max(past, Math.min(...colors.map(c => c[k])) - values[i], values[i] - Math.max(...colors.map(c => c[k])));
    }
    t.below(past, 0.02, `what's drawn is within the stops' colors (${past.toFixed(4)} past)`);
    t.ok(/Solved within the stops' colors.*\d+ steps, and settled/.test(numbersText(views[SERIES])), "the numbers say it's solved within, and settled");
    const link = location.hash;
    t.equal(state.limit, "within", "the setting is kept");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("solved within, stops however close stay within the stops' colors and keep their own, as drawn too", async t => {
    state.models = ["series"];
    set("numbers", true);
    set("space", "srgb");
    set("cosines", "32");
    set("seriesStops", "point");
    set("tension", 0);
    await preset("Two stops close together");
    set("limit", "within");
    for (const apart of [0.05, 0.01, 0.003]) {
        state.stops[0].p = [0.5 - apart / 2, 0.5];
        state.stops[1].p = [0.5 + apart / 2, 0.5];
        changed();
        const bounded = await settleWithin(), colors = stopColors();
        t.below(bounded.steps, WITHIN_MOST_STEPS, `${apart} apart: it settles (${bounded.steps} steps)`);
        t.below(pastRange(sampledSeries(), colors), 0.03, `${apart} apart: how far its table is past the stops' colors`);
        t.below(Math.max(...state.stops.map((stop, i) => Math.max(...seriesColorAt(stop.p).map((v, k) => Math.abs(v - colors[i][k]))))), 1e-6, `${apart} apart: how far a stop is from its color`);
        const readout = await grab(SERIES);
        t.below(boxMiss(readout, seriesColorAt), 3e-3, `${apart} apart: how far the box is from it`);
    }
    t.ok(/closer together than the table's waves/.test(numbersText(views[SERIES])), "the numbers say what's done about them");
    // In one place they're an even mix, which is where bringing them together ends.
    const near = sampledSeries();
    state.stops[0].p = [0.5, 0.5];
    state.stops[1].p = [0.5, 0.5];
    changed();
    await settleWithin();
    t.below(furthest(near, sampledSeries()), 0.15, "bringing them together ends where they're in one place");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
