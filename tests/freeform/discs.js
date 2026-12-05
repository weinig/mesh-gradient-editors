// The biharmonic series with stops that hold a disc: each stop's point and a ring of points around it.

test("with A disc, each stop has a ring, the series has its color there, and is all but level inside", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Four stops");
    const points = seriesHere();
    t.equal(points.series.places.length, state.stops.length, "with A point, a place for each stop");
    set("seriesStops", "disc");
    const { series, colors, table } = seriesHere();
    t.equal(series.places.length, 9 * state.stops.length, "with A disc and no spread, nine for each");
    t.equal(series.rings.filter(ring => ring).length, 8 * state.stops.length, "eight of them its ring's");
    const whole = place => [0, 1, 2, 3].map(k => series.places.reduce((value, other, j) => value + series.weights[j][k] * seriesPull(...series.size, place, other), series.constant[k]));
    let worst = 0, inside = 0, radius = 0;
    series.places.forEach((place, i) => {
        whole(place).forEach((value, k) => worst = Math.max(worst, Math.abs(value - colors[series.stops[i]][k])));
        if (!series.rings[i])
            return;
        const center = series.places[series.stops.indexOf(series.stops[i])];
        radius = Math.max(radius, Math.hypot(place[0] - center[0], place[1] - center[1]));
        // Half way out, and between two of the ring's points.
        whole([0.5 * (place[0] + center[0]), 0.5 * (place[1] + center[1])]).forEach((value, k) => inside = Math.max(inside, Math.abs(value - colors[series.stops[i]][k])));
    });
    t.below(worst, 1e-8, "the whole series' worst miss at a place");
    t.below(Math.abs(radius - 0.01), 1e-9, "the ring is 1% of the box's shorter side out");
    t.below(inside, 0.002, "how far from the stop's color it is inside the disc");
    t.above(difference(points.table, table), 0.005, "and the gradient is another than with points");
    const readout = await grab(SERIES);
    let off = 0;
    for (let y = 3; y < readout.height; y += 9) {
        for (let x = 3; x < readout.width; x += 9) {
            const color = tableColor(table, state.cosines, state.cosines, seriesFraction([(x + 0.5) / readout.width, (y + 0.5) / readout.height]));
            for (let k = 0; k < 4; ++k)
                off = Math.max(off, Math.abs(readout.values[4 * (y * readout.width + x) + k] - color[k]));
        }
    }
    t.below(off, 1e-4, "the box is the table at each texel");
    await sleep(300);
    t.ok(/Each stop holds a disc: its point and a ring of points around it, 36 places in all/.test(views[SERIES].numbers.textContent), "the numbers say so");
    t.equal(views[SERIES].numbers.textContent.split("\n").filter(line => /^w\d/.test(line)).length, state.stops.length, "with a row of weights for each stop");
    state.stops[0].spread = 50;
    changed();
    const wide = seriesHere();
    t.equal(wide.series.rings.filter((ring, i) => ring && wide.series.stops[i] === 0).length, 96, "a wide disc has two rings of 48");
    // Level inside: half way out from its middle, all round.
    const wholeWide = place => [0, 1, 2, 3].map(k => wide.series.places.reduce((value, other, j) => value + wide.series.weights[j][k] * seriesPull(...wide.series.size, place, other), wide.series.constant[k]));
    const middle = wide.series.places[wide.series.stops.indexOf(0)];
    let tilt = 0;
    for (let k = 0; k < 8; ++k)
        wholeWide([middle[0] + 0.09 * Math.cos(k * Math.PI / 4), middle[1] + 0.09 * Math.sin(k * Math.PI / 4)]).forEach((value, c) => tilt = Math.max(tilt, Math.abs(value - wide.colors[0][c])));
    t.below(tilt, 0.01, "and is level inside: how far from the stop's color half way out");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("under tension, discs go less far past the stops' colors than points, and keep the colors apart", async t => {
    set("space", "srgb");
    await preset("Six stops");
    const spread = table => {
        const colors = [];
        for (let i = 0; i <= 30; ++i) {
            for (let j = 0; j <= 30; ++j)
                colors.push(tableColor(table, state.cosines, state.cosines, seriesFraction([i / 30, j / 30])));
        }
        const mean = [0, 1, 2].map(k => colors.reduce((sum, c) => sum + c[k], 0) / colors.length);
        return Math.sqrt(colors.reduce((sum, c) => sum + [0, 1, 2].reduce((part, k) => part + (c[k] - mean[k]) ** 2, 0), 0) / colors.length);
    };
    const past = () => {
        const { colors, table } = seriesHere();
        return tablePastStops(table, colors);
    };
    const none = spread(seriesHere().table), free = past();
    set("tension", 8);
    const points = past();
    set("seriesStops", "disc");
    const discs = past(), kept = spread(seriesHere().table);
    t.below(points, free, `with points and a tension of 8, how far past the stops' colors (${free.toFixed(3)} with none)`);
    t.below(discs, 0.6 * points, `with discs, against 0.6 of with points (${points.toFixed(3)})`);
    t.above(kept, 0.85 * none, `and how far the colors are from their average, against 0.85 of with no tension (${none.toFixed(3)})`);
});

test("the Stops hold setting shows with the series, gives its stops a spread, and is kept in a link", async t => {
    await preset("Four stops");
    t.ok(shown("seriesStopsRow"), "the row shows");
    t.equal($("seriesStops").value, "point", "and starts at a point");
    const data = { stops: structuredClone(state.stops), seriesStops: "disc" };
    t.ok(acceptsState(data) && data.seriesStops === "disc", "a link's is taken");
    const bad = { stops: structuredClone(state.stops), seriesStops: "square" };
    t.ok(acceptsState(bad) && bad.seriesStops === "point", "and one that isn't a choice is a point");
    t.ok(!hasSpread(views[SERIES]), "with a point the series has no use for a spread");
    set("seriesStops", "disc");
    t.ok(hasSpread(views[SERIES]), "with a disc it has");
    state.models = ["series"];
    state.stops[0].spread = 30;
    set("tension", 16);
    t.ok(/freeform-gradient\(biharmonic tension 16 in /.test(cssText()), "the CSS has the tension");
    t.ok(/ spread 30%/.test(cssText()), "and the spread");
    set("tension", 0);
    t.ok(/freeform-gradient\(biharmonic in /.test(cssText()), "and with no tension, none");
});
