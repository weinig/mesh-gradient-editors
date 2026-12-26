// The models without a grid, for which a line is a row of places.

const boxOf = model => MODELS.indexOf(model);
const mixAlong = ({ from, to }, t, colors = stopColors()) => colors[from].map((v, k) => v * (1 - t) + colors[to][k] * t);
const stopAt = (x, y, color) => ({ p: [x, y], color, spread: 0 });
const lineOf = (...stops) => ({ stops, closed: false });

// Shows these stops and lines with some models.
async function lay(stops, lines, models) {
    state.stops = stops;
    state.lines = lines;
    state.models = models;
    selection = null;
    changed();
    await sleep(300);
}

test("a line's places are on it, in its colors, no further apart than asked for, and count for as much as its stops", async t => {
    for (const name of ["A line", "A color wheel", "Joined lines", "A line shaped by its handles"]) {
        await preset(name);
        for (const spacing of [3, 8]) {
            set("lineSpacing", String(spacing));
            const places = heldPlaces(), colors = heldColors(), what = `${name}, every ${spacing}%`;
            t.equal(JSON.stringify(places.slice(0, state.stops.length).map(place => place.p)), JSON.stringify(state.stops.map(stop => stop.p)), `${what}: the stops come first`);
            // A stop that lines share counts in each.
            const alone = state.stops.filter((_, i) => !linesThrough(i).length).length, asked = state.lines.reduce((sum, line) => sum + line.stops.length, alone);
            t.below(Math.abs(places.reduce((sum, place) => sum + (place.count ?? 1), 0) - asked), 0.35, `${what}: what they count for, against the lines' stops`);
            const [sx, sy] = boxScale();
            let off = 0, gap = 0, wrong = 0;
            for (const line of state.lines) {
                for (const stretch of lineStretches(line)) {
                    for (let i = 0; i <= 40; ++i) {
                        const p = bezier(stretch.bezier, i / 40);
                        gap = Math.max(gap, Math.min(...places.map(place => Math.hypot((place.p[0] - p[0]) * sx, (place.p[1] - p[1]) * sy))));
                    }
                    places.forEach((place, i) => {
                        const own = place.mix?.map(([stop]) => stop);
                        if (own?.[0] !== stretch.from || own[1] !== stretch.to)
                            return;
                        const share = place.mix[1][1], p = bezier(stretch.bezier, share);
                        off = Math.max(off, Math.hypot(p[0] - place.p[0], p[1] - place.p[1]));
                        mixAlong(stretch, share).forEach((v, k) => wrong = Math.max(wrong, Math.abs(v - colors[i][k])));
                    });
                }
            }
            t.below(off, 1e-9, `${what}: how far a place is from where its color is on the line`);
            t.below(wrong, 1e-9, `${what}: a place's color against the line's`);
            t.below(gap, spacing / 100 * 0.75, `${what}: from anywhere on a line to the nearest place`);
        }
    }
});

test("every model has the line's colors along it, and those that promise to stay within the stops'", async t => {
    set("numbers", true);
    for (const name of ["A line", "Joined lines", "A sunset"]) {
        await preset(name);
        for (const [model, most] of [["spline", 0.03], ["definition", 0.03], ["average", 0.06], ["shadowed", 0.05], ["standin", 0.03], ["bounded", 0.06]]) {
            state.models = [model];
            changed();
            if (model === "bounded") {
                for (let tries = 0; tries < 5000 && !boundedShares(true).settled; ++tries)
                    await sleep(0);
            }
            const readout = await grab(boxOf(model)), colors = stopColors(), { width, height, values } = readout;
            let miss = 0, past = 0;
            for (const line of state.lines) {
                for (const stretch of lineStretches(line)) {
                    for (let i = 1; i < 20; ++i) {
                        const [x, y] = bezier(stretch.bezier, i / 20), at = 4 * (Math.min(height - 1, Math.floor(y * height)) * width + Math.min(width - 1, Math.floor(x * width)));
                        mixAlong(stretch, i / 20, colors).forEach((v, k) => miss = Math.max(miss, Math.abs(v - values[at + k])));
                    }
                }
            }
            t.below(miss, most, `${name}, ${model}: the worst miss along the lines`);
            if (model !== "spline") {
                for (let i = 0; i < values.length; ++i)
                    past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - values[i], values[i] - Math.max(...colors.map(c => c[i % 4])));
                t.below(past, model === "definition" ? 0.02 : 1e-5, `${name}, ${model}: past the stops' colors`);
            }
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("how finely a line is cut into places barely changes the averages", async t => {
    await preset("Joined lines");
    for (const model of ["average", "shadowed", "standin"]) {
        const at = spacing => {
            state.lineSpacing = spacing;
            const average = averageCenters(heldColors(), model);
            return [[0.2, 0.6], [0.8, 0.7], [0.5, 0.15], [0.05, 0.95], [0.95, 0.5]].map(p => averageColor(average, p));
        };
        const coarse = at(6), fine = at(2);
        t.below(Math.max(...coarse.flatMap((color, i) => color.map((v, k) => Math.abs(v - fine[i][k])))), 0.02, `${model}: every 6% against every 2%`);
    }
});

test("the balanced average takes fewer places, which count for as much", async t => {
    await preset("Joined lines");
    const { centers, pulls } = averageCenters(heldColors(), "standin");
    t.ok(heldPlaces().length > 40 && centers.length <= 24, `${centers.length} of ${heldPlaces().length}`);
    t.below(Math.abs(pulls.reduce((sum, pull) => sum + pull ** 4, 0) - heldPlaces().reduce((sum, place) => sum + (place.count ?? 1), 0)), 1e-9, "what they count for");
});

test("shares are the stops', and add up to the color", async t => {
    await preset("Joined lines");
    const colors = stopColors(), p = [0.42, 0.61];
    for (const model of ["spline", "series", "average", "shadowed", "standin", "bounded"]) {
        const shares = sharesAt(model, p);
        t.equal(shares.length, state.stops.length, `${model}: one for each stop`);
        t.below(Math.abs(shares.reduce((sum, share) => sum + share, 0) - 1), 1e-3, `${model}: they add up to 1`);
    }
    const mixedHere = model => colors[0].map((_, k) => sharesAt(model, p).reduce((sum, share, i) => sum + share * colors[i][k], 0));
    for (const [model, color] of [["spline", splineColor(currentSpline(), p)], ["standin", averageColor(averageCenters(heldColors(), "standin"), p)], ["average", averageColor(averageCenters(heldColors(), "average"), p)]])
        t.below(Math.max(...mixedHere(model).map((v, k) => Math.abs(v - color[k]))), 1e-6, `${model}: mixing the stops by them gives its color`);
});

test("each stop's territory is a stop's own, with places along lines", async t => {
    await preset("Joined lines");
    state.models = ["average", "shadowed", "standin", "bounded"];
    set("view", "territory");
    await sleep(1500);
    for (const model of ["average", "shadowed", "standin"]) {
        const { average } = gradientData(model, "picture"), own = average.stops;
        t.equal(own.length, state.stops.length, `${model}: a color for each stop`);
        t.ok(average.own.some(place => packedMix(place) >>> 24 > 0), `${model}: and centers that are mixes`);
    }
    // Halfway along a stretch the two stops at its ends have the same share.
    const [stretch] = lineStretches(state.lines[0]), shares = sharesAt("standin", bezier(stretch.bezier, 0.5));
    t.below(Math.abs(shares[stretch.from] - shares[stretch.to]), 0.08, "halfway along a line its two stops are even");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("lines that cross, run side by side, or share their ends draw, and the bounded spline stays within", async t => {
    const red = "red", blue = "blue", lime = "lime", yellow = "yellow";
    const cases = {
        crossing: [[stopAt(0.1, 0.1, red), stopAt(0.9, 0.9, blue), stopAt(0.1, 0.9, lime), stopAt(0.9, 0.1, yellow)], [lineOf(0, 1), lineOf(2, 3)]],
        "side by side": [[stopAt(0.1, 0.5, red), stopAt(0.9, 0.5, blue), stopAt(0.1, 0.56, lime), stopAt(0.9, 0.56, yellow)], [lineOf(0, 1), lineOf(2, 3)]],
        "through a stop": [[stopAt(0.1, 0.5, red), stopAt(0.9, 0.5, blue), stopAt(0.5, 0.5, lime)], [lineOf(0, 1)]],
        "of no length": [[stopAt(0.5, 0.5, red), stopAt(0.5, 0.5, blue), stopAt(0.8, 0.2, lime)], [lineOf(0, 1)]],
        "ends in one place": [[stopAt(0.5, 0.5, red), stopAt(0.8, 0.2, blue), stopAt(0.5, 0.5, lime), stopAt(0.2, 0.2, "black")], [lineOf(0, 1), lineOf(2, 3)]],
        closed: [[stopAt(0.2, 0.2, red), stopAt(0.8, 0.2, blue), stopAt(0.8, 0.8, lime), stopAt(0.2, 0.8, yellow)], [{ stops: [0, 1, 2, 3], closed: true }]],
        "with an opacity": [[stopAt(0.1, 0.3, "rgb(255 0 0 / 0.2)"), stopAt(0.9, 0.3, blue), stopAt(0.1, 0.8, lime), stopAt(0.9, 0.8, "rgb(255 255 0 / 0.5)")], [lineOf(0, 1), lineOf(2, 3)]],
        "one stop": [[stopAt(0.5, 0.5, red)], []],
        "no stops": [[], []],
    };
    for (const [name, [stops, lines]] of Object.entries(cases)) {
        await lay(stops, lines, MODELS.slice());
        await sleep(500);
        t.ok(!gpuError, `${name}: ${gpuError}`);
        if (stops.length < 2)
            continue;
        const spline = currentSpline("definition"), colors = stopColors();
        let past = 0;
        for (let i = 0; i <= 60; ++i) {
            for (let j = 0; j <= 60; ++j)
                splineColor(spline, [i / 60, j / 60]).forEach((v, k) => past = Math.max(past, v - Math.max(...colors.map(c => c[k])), Math.min(...colors.map(c => c[k])) - v));
        }
        t.ok(spline.within.finished, `${name}: the bounded spline's solve finished`);
        t.below(past, 0.03, `${name}: past the stops' colors`);
    }
});

test("the models' settings, views, and CSS", async t => {
    await preset("Joined lines");
    state.models = ["biharmonic", "harmonic"];
    changed();
    await sleep(100);
    t.ok(!shown("lineSpacingRow") && !shown("linePlacesRow") && !shown("splineDrawingRow"), "with the grids alone there are no places to set");
    state.models = ["standin", "spline"];
    state.linePlaces = true;
    set("lineSpacing", "6");
    await sleep(300);
    t.ok(shown("lineSpacingRow") && shown("linePlacesRow"), "with the others there are");
    t.ok(cssText().startsWith("background-image: freeform-gradient(balanced in oklab"), "the CSS has the first box's model");
    const back = decodeState(encodeState());
    t.equal(`${back.lineSpacing} ${back.linePlaces} ${back.models.join("+")}`, "6 true spline+standin", "and a link has the settings");
    state.models = MODELS.slice();
    set("mix", true);
    set("numbers", true);
    set("sheet", true);
    selection = 1;
    changed();
    for (const option of $("view").options) {
        if (option.disabled)
            continue;
        set("view", option.value);
        await sleep(500);
        t.ok(!gpuError, `the ${option.value} view: ${gpuError}`);
    }
});
