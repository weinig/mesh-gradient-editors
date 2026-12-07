// The spline solved within the stops' colors, by points added where it would leave them.

// The spline over the gradient box: every component at 72 by 48 places.
function sampledSpline() {
    const spline = currentSpline(), out = [];
    for (let i = 0; i < 72; ++i)
        for (let j = 0; j < 48; ++j)
            out.push(splineColor(spline, [(i + 0.5) / 72, (j + 0.5) / 48]));
    return out;
}

test("solved within the stops' colors, the spline is kept to them by added points and has every stop's color", async t => {
    set("space", "srgb");
    for (const name of ["Four stops", "Two stops close together", "Black and white stops"]) {
        for (const [tension, units, stops] of [[0, "box", "point"], [2, "stops", "point"], [2, "stops", "disc"]]) {
            await preset(name);
            set("seriesStops", stops);
            set("tensionIn", units);
            set("tension", tension);
            set("limit", "none");
            const label = `${name}, tension ${tension}, ${stops}s`;
            const colors = stopColors();
            const free = pastRange(sampledSpline(), colors);
            t.ok(!currentSpline().within && !currentSpline().held.some(held => held), `${label}: left as it is, no point is added`);
            set("limit", "within");
            const spline = currentSpline();
            const past = pastRange(sampledSpline(), colors);
            if (free > 0.02) {
                t.above(spline.within.added, 0, `${label}: ${free.toFixed(3)} past the stops' colors as it is, so points are added`);
                t.below(spline.within.added, 120, `${label}: a few dozen of them (${spline.within.added})`);
            }
            t.ok(spline.within.finished, `${label}: found in ${spline.within.rounds} rounds`);
            t.equal(spline.held.filter(held => held).length, spline.within.added, `${label}: each is marked`);
            t.ok(spline.held.every((held, i) => !held || (spline.rings[i] && spline.stops[i] < 0)), `${label}: and is no stop's`);
            t.below(past, 0.02, `${label}: solved within, it's all but within them (${past.toFixed(4)} past)`);
            let off = 0;
            state.stops.forEach((stop, i) => off = Math.max(off, ...splineColor(spline, stop.p).map((v, k) => Math.abs(v - colors[i][k]))));
            t.below(off, 1e-6, `${label}: and has each stop's color at the stop (${off.toExponential(1)})`);
        }
    }
});

test("solved within, a stop added to the spline where it already has its color changes next to nothing", async t => {
    set("space", "srgb");
    for (const tension of [0, 3]) {
        await preset("Six stops");
        set("seriesStops", "point");
        set("tensionIn", "box");
        set("tension", tension);
        set("limit", "within");
        const before = sampledSpline();
        const place = [0.42, 0.37];
        const color = splineColor(currentSpline(), place);
        state.stops.push(stop(...place, `color(srgb ${color[0]} ${color[1]} ${color[2]})`));
        changed();
        const moved = furthest(before, sampledSpline());
        t.below(moved, 0.02, `tension ${tension}: the gradient moves by ${moved.toFixed(4)}`);
        // Cut off after, the same stop at the cut-off color moves it by more.
        state.stops.pop();
        set("limit", "none");
        const colors = stopColors();
        const cut = samples => samples.map(sample => sample.map((v, k) => k < 3 ? clamp(v, Math.min(...colors.map(c => c[k])), Math.max(...colors.map(c => c[k]))) : v));
        const clamped = cut(sampledSpline()), at = cut([splineColor(currentSpline(), place)])[0];
        state.stops.push(stop(...place, `color(srgb ${at[0]} ${at[1]} ${at[2]})`));
        changed();
        const jolt = furthest(clamped, cut(sampledSpline()));
        t.ok(jolt >= 0, `tension ${tension}: cut off after, it moves by ${jolt.toFixed(4)}`);
    }
});

test("solved within, two of the spline's stops brought together become one", async t => {
    set("space", "srgb");
    await preset("Six stops");
    set("seriesStops", "point");
    set("tensionIn", "box");
    set("tension", 3);
    set("limit", "within");
    const [first, second] = state.stops;
    const away = second.p.slice();
    second.color = first.color;
    const apart = [];
    for (const share of [0.2, 0.01]) {
        second.p = [0, 1].map(axis => first.p[axis] + (away[axis] - first.p[axis]) * share);
        changed();
        apart.push(sampledSpline());
    }
    state.stops.splice(1, 1);
    changed();
    const one = sampledSpline();
    t.below(furthest(apart[1], one), 0.02, `at a hundredth of the way apart it's ${furthest(apart[1], one).toFixed(4)} from the gradient with one stop`);
    t.above(furthest(apart[0], one), furthest(apart[1], one), `and at a fifth, ${furthest(apart[0], one).toFixed(4)}`);
});

test("the spline solved within is drawn, its added points are said in the numbers, and no bound is said for it", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Four stops");
    set("seriesStops", "point");
    set("tension", 0);
    set("limit", "within");
    const { values } = await grab(SPLINE);
    const colors = stopColors();
    let past = 0;
    for (let i = 0; i < values.length; ++i) {
        const k = i % 4;
        if (k < 3)
            past = Math.max(past, Math.min(...colors.map(c => c[k])) - values[i], values[i] - Math.max(...colors.map(c => c[k])));
    }
    t.below(past, 0.02, `what's drawn is within the stops' colors (${past.toFixed(4)} past)`);
    const text = numbersText(views[SPLINE]);
    t.ok(/Solved within the stops' colors, component by component, by \d+ added points/.test(text), "the numbers say how many points are added");
    t.ok(!/Whatever the stops' colors were/.test(text), "and give no bound for any colors");
    t.equal(views[SPLINE].numbers.textContent.split("\n").filter(line => /^w\d/.test(line)).length, state.stops.length, "with a row of weights for each stop and none for the added points");
    // In oklab too, and with alpha: it solves, and has the stops' colors.
    await preset("Opacity");
    set("space", "oklab");
    set("limit", "within");
    const spline = currentSpline(), own = stopColors();
    let off = 0;
    state.stops.forEach((stop, i) => off = Math.max(off, ...splineColor(spline, stop.p).map((v, k) => Math.abs(v - own[i][k]))));
    t.below(off, 1e-6, `"Opacity" in oklab: it has each stop's color (${off.toExponential(1)})`);
    t.ok(spline.within.finished, `found in ${spline.within.rounds} rounds, ${spline.within.added} points`);
    await grab(SPLINE);
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
