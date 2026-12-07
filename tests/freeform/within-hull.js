// The spline solved within the hull of the stops' colors.

// How far the furthest of some colors is outside the hull of `colors`: past a face.
function outsideHull(samples, colors) {
    const { faces } = colorHull(colors);
    let most = 0;
    for (const sample of samples)
        for (const { normal, offset } of faces)
            most = Math.max(most, normal.reduce((sum, v, k) => sum + v * sample[k], 0) - offset);
    return most;
}

test("the hull of some colors has their faces, their edges if they're in a plane, and their ends if they're on a line", async t => {
    const cube = [];
    for (const r of [0, 1])
        for (const g of [0, 1])
            for (const b of [0, 1])
                cube.push([r, g, b, 1]);
    const box = colorHull([...cube, [0.5, 0.5, 0.5, 1], [0.2, 0.9, 0.4, 1]]);
    t.equal(box.dimension, 3, "a cube's corners with alpha of one are in three directions");
    t.equal(box.faces.length, 6, "and have its six faces, whatever is inside");
    t.below(outsideHull(cube, cube), 1e-9, "with every corner within them");
    const triangle = colorHull([[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1], [1 / 3, 1 / 3, 1 / 3, 1]]);
    t.equal(triangle.dimension, 2, "red, green and blue are in a plane");
    t.equal(triangle.faces.length, 3, "with three edges");
    t.ok(triangle.faces.every(({ normal }) => Math.abs(normal[0] + normal[1] + normal[2]) < 1e-9), "whose normals are in the plane");
    const line = colorHull([[0, 0, 0, 1], [1, 1, 1, 1], [0.5, 0.5, 0.5, 1]]);
    t.equal(line.dimension, 1, "black, grey and white are on a line");
    t.equal(line.faces.length, 2, "with two ends");
    const simplex = colorHull([[0, 0, 0, 0], [1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1], [0.5, 0.5, 0.5, 1]]);
    t.equal(simplex.dimension, 4, "with alpha, colors can be in four directions");
    t.equal(simplex.faces.length, 5, "and five colors have five faces");
    t.equal(colorHull([[0.3, 0.3, 0.3, 1], [0.3, 0.3, 0.3, 1]]).dimension, 0, "one color has none");
});

test("solved within their hull, the spline is kept to mixes of the stops' colors and has every stop's color", async t => {
    set("space", "srgb");
    for (const name of ["Four stops", "Three stops", "Six stops", "Two stops close together", "Black and white stops"]) {
        for (const [tension, units, stops] of [[0, "box", "point"], [2, "stops", "point"], [2, "stops", "disc"]]) {
            await preset(name);
            set("seriesStops", stops);
            set("tensionIn", units);
            set("tension", tension);
            const label = `${name}, tension ${tension}, ${stops}s`;
            const colors = stopColors();
            set("limit", "none");
            const free = outsideHull(sampledSpline(), colors);
            set("limit", "within");
            const byComponent = outsideHull(sampledSpline(), colors);
            set("limit", "hull");
            const spline = currentSpline();
            const outside = outsideHull(sampledSpline(), colors);
            t.ok(spline.within?.hull, `${label}: it's solved within the hull`);
            if (!spline.within?.hull)
                continue;
            if (free > 0.02)
                t.above(spline.within.added, 0, `${label}: ${free.toFixed(3)} outside as it is, so points are added (${spline.within.added}, ${spline.within.hull.holds} holds)`);
            t.below(spline.within.added, 160, `${label}: not too many`);
            t.ok(spline.within.finished, `${label}: found in ${spline.within.rounds} rounds`);
            t.equal(spline.held.filter(held => held).length, spline.within.added, `${label}: each is marked`);
            t.below(outside, 0.03, `${label}: it's all but within the hull (${outside.toFixed(4)} outside; component by component, ${byComponent.toFixed(4)})`);
            let off = 0;
            state.stops.forEach((stop, i) => off = Math.max(off, ...splineColor(spline, stop.p).map((v, k) => Math.abs(v - colors[i][k]))));
            t.below(off, 1e-6, `${label}: and has each stop's color at the stop (${off.toExponential(1)})`);
        }
    }
});

test("solved within their hull, two colors make a gradient between the two and nothing else", async t => {
    set("space", "srgb");
    await preset("Two stops close together");
    set("seriesStops", "point");
    set("tensionIn", "box");
    set("tension", 0);
    state.stops.splice(2);
    const [first, second] = state.stops;
    first.color = "color(srgb 0.9 0.2 0.1)";
    second.color = "color(srgb 0.1 0.5 0.8)";
    set("limit", "hull");
    changed();
    const [a, b] = stopColors(), along = b.map((v, k) => v - a[k]), length = Math.hypot(...along);
    let off = 0, low = Infinity, high = -Infinity;
    for (const sample of sampledSpline()) {
        const share = sample.reduce((sum, v, k) => sum + (v - a[k]) * along[k], 0) / (length * length);
        off = Math.max(off, Math.hypot(...sample.map((v, k) => v - a[k] - share * along[k])));
        low = Math.min(low, share);
        high = Math.max(high, share);
    }
    t.below(off, 1e-6, `every color is on the line between the two (${off.toExponential(1)} off it)`);
    t.above(low, -0.03, `none before the first (${low.toFixed(4)})`);
    t.below(high, 1.03, `and none past the second (${high.toFixed(4)})`);
    t.equal(currentSpline().within.hull.dimension, 1, "the hull is a line");
});

test("solved within their hull, a stop that agrees changes next to nothing and two stops brought together become one", async t => {
    set("space", "srgb");
    for (const tension of [0, 3]) {
        await preset("Six stops");
        set("seriesStops", "point");
        set("tensionIn", "box");
        set("tension", tension);
        set("limit", "hull");
        const before = sampledSpline();
        const place = [0.42, 0.37];
        const color = splineColor(currentSpline(), place);
        state.stops.push(stop(...place, `color(srgb ${color[0]} ${color[1]} ${color[2]})`));
        changed();
        const moved = furthest(before, sampledSpline());
        t.below(moved, 0.03, `tension ${tension}: with a stop added where it already has its color, the gradient moves by ${moved.toFixed(4)}`);
    }
    await preset("Six stops");
    set("seriesStops", "point");
    set("tensionIn", "box");
    set("tension", 3);
    set("limit", "hull");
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
    t.below(furthest(apart[1], one), 0.03, `two stops a hundredth of the way apart are ${furthest(apart[1], one).toFixed(4)} from the gradient with one`);
    t.above(furthest(apart[0], one), furthest(apart[1], one), `and at a fifth, ${furthest(apart[0], one).toFixed(4)}`);
});

test("the spline solved within their hull is offered, drawn, said in the numbers, and keeps a color under its alpha", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Four stops");
    set("seriesStops", "point");
    set("tension", 0);
    set("limit", "hull");
    t.equal($("limit").value, "hull", "the setting has it");
    t.equal(state.limit, "hull", "and keeps it");
    const { values } = await grab(SPLINE);
    const colors = stopColors(), drawn = [];
    for (let i = 0; i < values.length; i += 4)
        drawn.push([values[i], values[i + 1], values[i + 2], values[i + 3]]);
    const outside = outsideHull(drawn, colors);
    t.below(outside, 0.03, `what's drawn is within the hull (${outside.toFixed(4)} outside)`);
    const text = numbersText(views[SPLINE]);
    t.ok(/Solved within the hull of the stops' colors, \d+ faces: every color is a mix of the stops'\. \d+ added points/.test(text), "the numbers say the hull's faces and how many points are added");
    t.ok(!/Whatever the stops' colors were/.test(text), "and give no bound for any colors");
    t.equal(views[SPLINE].numbers.textContent.split("\n").filter(line => /^w\d/.test(line)).length, state.stops.length, "with a row of weights for each stop and none for the added points");
    // With alpha, in oklab: four components. Premultiplied, every component's size stays under alpha's.
    await preset("Opacity");
    set("space", "oklab");
    set("limit", "hull");
    const spline = currentSpline(), own = stopColors();
    let off = 0;
    state.stops.forEach((stop, i) => off = Math.max(off, ...splineColor(spline, stop.p).map((v, k) => Math.abs(v - own[i][k]))));
    t.below(off, 1e-6, `"Opacity" in oklab: it has each stop's color (${off.toExponential(1)})`);
    t.ok(spline.within.finished, `found in ${spline.within.rounds} rounds, ${spline.within.added} points, a hull in ${spline.within.hull.dimension} directions with ${spline.within.hull.faces} faces`);
    const samples = sampledSpline();
    t.below(outsideHull(samples, own), 0.03, `and is within the hull (${outsideHull(samples, own).toFixed(4)} outside)`);
    const lightness = samples.reduce((most, sample) => Math.max(most, sample[0] - sample[3]), -Infinity);
    t.below(lightness, 0.03, `its premultiplied lightness is under its alpha (${lightness.toFixed(4)} over at most)`);
    await grab(SPLINE);
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
