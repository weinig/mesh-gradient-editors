// The thin plate spline in tension: in the whole plane, with K0(x) + ln(x / 2) + γ for r² log r and no slope far away.

const SPLINE = MODELS.indexOf("spline");

test("the spline in tension's U is the thin plate spline's near a stop and the harmonic model's far away", async t => {
    // K0 itself, from its integral: ∫ exp(−x cosh s) ds over s from 0.
    const k0 = x => {
        let sum = 0;
        for (let i = 0; i < 40000; ++i)
            sum += Math.exp(-x * Math.cosh((i + 0.5) * 0.0005)) * 0.0005;
        return sum;
    };
    for (const x of [0.05, 0.5, 1.9, 2, 2.1, 5, 20])
        t.below(Math.abs(tenseBasis(x) - (k0(x) + Math.log(x / 2) + EULER_GAMMA)), 2e-7, `at ${x}, against K0's integral`);
    t.equal(tenseBasis(0), 0, "0 at the stop");
    const near = 0.01;
    t.below(Math.abs(tenseBasis(near) / ((near / 2) ** 2 * (1 - EULER_GAMMA - Math.log(near / 2))) - 1), 1e-3, "near it, (x/2)² (1 − γ − ln(x/2))");
    t.below(Math.abs(tenseBasis(30) - Math.log(15) - EULER_GAMMA), 1e-12, "far away, ln(x/2) + γ");
});

test("in tension the spline has each stop's color, its box is the formula, and it goes less far past the stops", async t => {
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Four stops", "Two stops close together", "Stops in one corner"]) {
        await preset(name);
        set("seriesStops", "point");
        set("tension", 0);
        const free = (await grab(SPLINE)).values.slice();
        const colors = stopColors();
        const past = values => {
            let most = 0;
            for (let i = 0; i < values.length; ++i) {
                const k = i % 4, own = colors.map(color => color[k]);
                if (k < 3)
                    most = Math.max(most, Math.min(...own) - values[i], values[i] - Math.max(...own));
            }
            return most;
        };
        for (const [holds, tension, limit] of [["point", 8, 2e-4], ["disc", 8, 2e-3], ["disc", 12, 2e-3]]) {
            set("seriesStops", holds);
            set("tension", tension);
            const spline = currentSpline();
            t.below(Math.abs(spline.tension - tension * spline.scale), 1e-12, `${name}, ${holds}, ${tension}: the fit has the tension, in its own units`);
            t.equal(spline.polynomial.slice(4).every(v => v === 0), true, `${name}, ${holds}, ${tension}: with no slope in its linear part`);
            t.equal(spline.centers.length, (holds === "disc" ? 9 : 1) * state.stops.length, `${name}, ${holds}, ${tension}: its places`);
            let miss = 0;
            state.stops.forEach((stop, i) => splineColor(spline, stop.p).forEach((v, k) => miss = Math.max(miss, Math.abs(v - colors[i][k]))));
            t.below(miss, 1e-8, `${name}, ${holds}, ${tension}: the worst miss at a stop`);
            for (let k = 0; k < 4; ++k)
                t.below(Math.abs(spline.centers.reduce((sum, center) => sum + center[2 + k], 0)), 1e-6 * spline.centers.reduce((sum, center) => sum + Math.abs(center[2 + k]), 1), `${name}, ${holds}, ${tension}: the weights' sum`);
            const readout = await grab(SPLINE);
            t.below(worstMiss(readout, (x, y) => splineColor(spline, [x, y])), limit, `${name}, ${holds}, ${tension}: the box against the formula`);
            t.below(past(readout.values), 0.35 * past(free), `${name}, ${holds}, ${tension}: how far past the stops' components, against 0.35 of with none (${past(free).toFixed(3)})`);
            await sleep(300);
            t.ok(new RegExp(`In tension, ${tension}: U is K0`).test(views[SPLINE].numbers.textContent), `${name}, ${holds}, ${tension}: the numbers say so`);
        }
        set("tension", 12);
        set("seriesStops", "disc");
        t.below(past((await grab(SPLINE)).values), 0.01, `${name}: with discs and 12, how far past the stops' components`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the spline in tension is the same in any box, and drawn at every pixel as from the grid", async t => {
    set("space", "srgb");
    await preset("Four stops");
    set("tension", 8);
    set("seriesStops", "disc");
    const at = [[0.3, 0.4], [0.62, 0.7], [0.1, 0.9]];
    const before = at.map(p => splineColor(currentSpline(), p));
    // Twice as wide, the stops where they were.
    state.width *= 2;
    state.stops.forEach(stop => stop.p[0] /= 2);
    changed();
    const after = at.map(p => splineColor(currentSpline(), [p[0] / 2, p[1]]));
    t.below(Math.max(...before.flatMap((color, i) => color.map((v, k) => Math.abs(v - after[i][k])))), 1e-9, "the colors where they were, in a box twice as wide");
    set("splineDrawing", "pixel");
    await sleep(600);
    const pixel = await drawnPixels(views[SPLINE].renderer);
    set("splineDrawing", "grid");
    await sleep(600);
    const grid = await drawnPixels(views[SPLINE].renderer);
    let apart = 0;
    for (let i = 0; i < pixel.length; ++i)
        apart += Math.abs(pixel[i] - grid[i]) > 4;
    t.above(Math.max(...pixel.subarray(0, 4000)), 100, "something is drawn");
    t.below(apart / (pixel.length / 4), 1e-4, "the share of pixels more than 4 8-bit steps apart");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the spline's CSS is WebKit's with no tension and points, and made up with them", async t => {
    await preset("Four stops");
    state.models = ["spline"];
    changed();
    t.ok(!/tension|spline/.test(cssText()), "with neither, what WebKit takes");
    set("tension", 8);
    t.ok(/freeform-gradient\(spline tension 8 in /.test(cssText()), "with tension, the model and the tension");
    t.ok(shown("tensionRow") && shown("seriesStopsRow"), "and the settings show for the spline alone");
    selection = 0;
    set("view", "basis");
    await sleep(400);
    const basis = views[SPLINE].influence.gradient.spline;
    const center = basis.centers[0];
    t.below(Math.abs(splineColor(basis, [(center[0] * basis.scale + basis.origin[0] + basis.scale) / basis.boxScale[0], (center[1] * basis.scale + basis.origin[1]) / basis.boxScale[1]])[0] - 1), 1e-9, "U in tension is drawn 1 at r = 1");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("in the stops' scale, the spline in tension is the same for the same stops drawn smaller", async t => {
    set("space", "srgb");
    await preset("Four stops");
    set("seriesStops", "point");
    set("tension", 4);
    await sleep(300);
    t.ok(shown("tensionInRow"), "with a tension, what it's in shows");
    set("tensionIn", "stops");
    const spline = currentSpline();
    t.below(Math.abs(spline.tension - 4), 1e-12, "the fit's tension is the number itself, in its own units");
    t.below(Math.abs(boxTension() - 4 / stopsScale()), 1e-12, "and in the box's shorter side, that over the stops' scale");
    const at = [[0.3, 0.4], [0.62, 0.7], [0.1, 0.9]];
    const before = at.map(p => splineColor(spline, p));
    // Every stop half as far from the box's middle: the gradient is the same one, half the size.
    state.stops.forEach(stop => stop.p = stop.p.map(v => 0.5 + 0.5 * (v - 0.5)));
    changed();
    const after = at.map(p => splineColor(currentSpline(), p.map(v => 0.5 + 0.5 * (v - 0.5))));
    t.below(Math.max(...before.flatMap((color, i) => color.map((v, k) => Math.abs(v - after[i][k])))), 1e-9, "the colors, where they've moved to");
    t.ok(/freeform-gradient\(spline tension 4 stops in /.test((state.models = ["spline"], cssText())), "the CSS says which");
    t.ok(/In tension, 4 in the stops' scale/.test(coefficientsText(currentSpline())), "and the numbers");
    const data = { stops: structuredClone(state.stops), tensionIn: "stops" };
    t.ok(acceptsState(data) && data.tensionIn === "stops", "a link's is taken");
    set("tension", 0);
    await sleep(300);
    t.ok(!shown("tensionInRow"), "with no tension it's hidden");
});

test("with each stop's nearest stop, a stop's tension is its own, and close stops no longer overshoot", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Two stops close together");
    set("seriesStops", "disc");
    set("tension", 3);
    set("tensionIn", "stops");
    const colors = stopColors();
    const past = values => {
        let most = 0;
        for (let i = 0; i < values.length; ++i) {
            const k = i % 4, own = colors.map(color => color[k]);
            if (k < 3)
                most = Math.max(most, Math.min(...own) - values[i], values[i] - Math.max(...own));
        }
        return most;
    };
    const inScale = past((await grab(SPLINE)).values);
    set("tensionIn", "nearest");
    const spline = currentSpline();
    // The black and white stops are a tenth of the box's width apart, and the gray ones far from any.
    const [sx, sy] = boxScale();
    const apart = (a, b) => Math.hypot((state.stops[a].p[0] - state.stops[b].p[0]) * sx, (state.stops[a].p[1] - state.stops[b].p[1]) * sy);
    const first = spline.stops.indexOf(0), third = spline.stops.indexOf(2);
    t.below(Math.abs(spline.tensions[first] - 3 / (apart(0, 1) / spline.scale)), 1e-9, "the black stop's tension is 3 over its distance to the white one");
    t.below(Math.abs(spline.tensions[third] - 3 / (Math.min(apart(2, 0), apart(2, 1), apart(2, 3)) / spline.scale)), 1e-9, "and a gray one's over its distance to its nearest");
    t.above(spline.tensions[first], 2 * spline.tensions[third], "so the close ones are tighter");
    t.equal(spline.tensions.filter((v, i) => spline.stops[i] === 0 && v === spline.tensions[first]).length, 7, "a stop's ring has its tension");
    let miss = 0;
    state.stops.forEach((stop, i) => splineColor(spline, stop.p).forEach((v, k) => miss = Math.max(miss, Math.abs(v - colors[i][k]))));
    t.below(miss, 1e-8, "the worst miss at a stop");
    const readout = await grab(SPLINE);
    t.below(worstMiss(readout, (x, y) => splineColor(spline, [x, y])), 2e-3, "the box against the formula");
    const own = past(readout.values);
    t.below(own, 0.005, `how far past the stops' components (${inScale.toFixed(3)} in the stops' scale)`);
    t.below(own, 0.5 * inScale, "against half of that");
    t.ok(/over each stop's distance to its nearest stop/.test(coefficientsText(spline)), "the numbers say so");
    t.ok(/freeform-gradient\(spline tension 3 nearest in /.test((state.models = ["spline"], cssText())), "and the CSS");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("with each stop's nearest stop, its disc is sized from it too, and the gradient is the same in any box", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Six stops");
    set("seriesStops", "disc");
    set("tension", 3);
    set("tensionIn", "box");
    t.below(Math.abs(seriesRadius(state.stops[0]) - 0.01), 1e-12, "in the box's shorter side a disc is 1% of it");
    set("tensionIn", "nearest");
    const [sx, sy] = boxScale();
    const nearest = i => Math.min(...state.stops.filter((_, j) => j !== i).map(other => Math.hypot((other.p[0] - state.stops[i].p[0]) * sx, (other.p[1] - state.stops[i].p[1]) * sy)));
    state.stops.forEach((stop, i) => t.below(Math.abs(seriesRadius(stop) - 0.05 * nearest(i)), 1e-12, `stop ${i}'s disc is 5% of the way to its nearest`));
    t.equal(ringPlaces(0).length, 6, "a ring of 6");
    state.stops.forEach((_, i) => ringPlaces(i).forEach(place =>
        t.below(Math.abs(Math.hypot(place[0] - state.stops[i].p[0] * sx, place[1] - state.stops[i].p[1] * sy) - 0.05 * nearest(i)), 1e-12, "on the disc's rim")));
    // The same stops in a box twice as wide and half again as tall: the same colors at the same places.
    const spline = currentSpline();
    const before = state.stops.map(stop => stop.p.slice());
    const probes = [[0.3, 0.4], [0.55, 0.2], [0.8, 0.75], [0.1, 0.9]];
    const first = probes.map(p => splineColor(spline, p));
    const { width, height } = state;
    state.stops.forEach(stop => stop.p = [stop.p[0] / 2, stop.p[1] / 1.5]);
    Object.assign(state, { width: 2 * width, height: 1.5 * height });
    changed();
    await sleep(300);
    const wide = currentSpline();
    let most = 0;
    probes.forEach((p, i) => splineColor(wide, [p[0] / 2, p[1] / 1.5]).forEach((v, k) => most = Math.max(most, Math.abs(v - first[i][k]))));
    t.below(most, 1e-8, "the same in a larger box");
    state.stops.forEach((stop, i) => stop.p = before[i]);
    Object.assign(state, { width, height });
    // A wide disc has a second ring, and with its spread at its most is 40% of the way to its nearest stop.
    state.stops[0].spread = 100;
    changed();
    await sleep(300);
    t.below(Math.abs(seriesRadius(state.stops[0]) - 0.4 * nearest(0)), 1e-12, "at a spread of 100, 40% of the way");
    t.equal(ringPlaces(0).length, 96, "two rings of 48, none left out");
    const readout = await grab(SPLINE);
    const colors = stopColors();
    let past = 0;
    for (let i = 0; i < readout.values.length; ++i) {
        const k = i % 4, own = colors.map(color => color[k]);
        if (k < 3)
            past = Math.max(past, Math.min(...own) - readout.values[i], readout.values[i] - Math.max(...own));
    }
    t.below(past, 0.02, "how far past the stops' components with a wide disc");
    // Two stops at one place: the one that's used has a tension from the nearest stop elsewhere.
    state.stops[0].spread = 0;
    state.stops[1].p = state.stops[0].p.slice();
    changed();
    await sleep(300);
    const shared = currentSpline();
    t.ok(shared.tensions.every(v => Number.isFinite(v) && v > 0), "stops at one place leave every tension finite");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("stops that share the colors at the ends of their range are kept to them by each stop's own tension", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Black and white stops");
    set("seriesStops", "disc");
    set("tension", 4);
    const past = async tensionIn => {
        set("tensionIn", tensionIn);
        const { values } = await grab(SPLINE);
        let most = 0;
        for (let i = 0; i < values.length; ++i)
            if (i % 4 < 3)
                most = Math.max(most, -values[i], values[i] - 1);
        return most;
    };
    const one = await past("stops"), own = await past("nearest");
    t.above(one, 0.01, `with one tension of 4 in the stops' scale it's past black or white (${one.toFixed(4)})`);
    t.below(own, 0.005, `with each stop's own it's all but within them (${own.toFixed(4)})`);
    t.ok(SERIES_TENSIONS.includes(5), "5 is a tension");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the numbers say the most any colors could be past the stops", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Black and white stops");
    set("seriesStops", "point");
    set("tension", 0);
    const thin = mostPast("spline");
    t.above(thin, 0.5, `the thin plate spline could be far past them (${thin.toFixed(3)})`);
    // The stops here are black or white, and the worst colors for a place are black or white too, so what the box
    // is past them is under the most it could be, and at least a fair part of it.
    const { values } = await grab(SPLINE);
    let past = 0;
    for (let i = 0; i < values.length; ++i)
        if (i % 4 < 3)
            past = Math.max(past, -values[i], values[i] - 1);
    t.below(past, thin + 1e-3, `these colors are past by ${past.toFixed(3)}, which is no more`);
    set("seriesStops", "disc");
    set("tensionIn", "nearest");
    set("tension", 3);
    const three = mostPast("spline");
    set("tension", 5);
    const five = mostPast("spline");
    t.below(five, 0.006, `with each stop's own tension of 5 and discs, next to nothing (${five.toFixed(4)})`);
    t.above(three, 2 * five, `and at 3 more (${three.toFixed(4)})`);
    await sleep(300);
    t.ok(/Whatever the stops' colors were, it could be at most 0\.00\d of their range past them/.test(numbersText(views[SPLINE])), "the numbers say so");
    t.ok(Number.isFinite(mostPast("series")), "and the series has one");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("how far each stop's tension lets it bend can be drawn, for the spline in tension", async t => {
    await preset("Six stops");
    set("tension", 0);
    await sleep(100);
    t.ok($("reachRow").hidden, "with no tension there's nothing to draw");
    set("tensionIn", "nearest");
    set("tension", 5);
    set("reach", true);
    await sleep(300);
    t.ok(!$("reachRow").hidden && state.reach, "in tension it's offered, and on");
    t.ok($("reachNote").textContent.includes("20% of the way there"), "its note says how far a tension of 5 reaches toward the nearest stop");
    const spline = currentSpline();
    const own = spline.tensions.filter((_, i) => !spline.rings[i]);
    t.ok(own.every(tension => tension > 0) && new Set(own.map(tension => tension.toFixed(6))).size > 1, "each stop's circle is its own size");
    set("tensionIn", "stops");
    await sleep(300);
    t.ok($("reachNote").textContent.includes("the same size"), "and with one tension, all one size");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
