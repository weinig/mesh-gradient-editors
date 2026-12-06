// Runs in the freeform editor's page, with the tests' prelude.js: for each preset, reads every model's box back and
// posts how far it goes past the stops' colors and the gamut to measure.py.

// How far a box's colors are from their average, root mean square, in the components they're interpolated in.
function spreadOf(values) {
    const mean = [0, 0, 0], count = values.length / 4;
    for (let i = 0; i < values.length; i += 4)
        [0, 1, 2].forEach(k => mean[k] += values[i + k] / count);
    let sum = 0;
    for (let i = 0; i < values.length; i += 4)
        [0, 1, 2].forEach(k => sum += (values[i + k] - mean[k]) ** 2);
    return Math.sqrt(sum / count);
}

test("measure", async t => {
    const rows = [];
    set("numbers", true);
    for (const { name } of PRESETS) {
        await preset(name);
        Object.assign(state, { models: MODELS.slice(), ...MEASURE_SETTINGS });
        changed();
        await sleep(400);
        for (const [index, view] of views.entries()) {
            const readout = await grab(index);
            // Fills in the readout's stats and how far it's past the stops' colors.
            numbersText(view);
            const { past, stats } = readout;
            const row = {
                preset: name, model: view.model, lighter: past?.lighter ?? 0, darker: past?.darker ?? 0, moreColorful: past?.moreColorful ?? 0,
                worst: past?.worst ?? 0, outside: stats.outside / stats.count, furthest: stats.furthest, spread: spreadOf(readout.values),
            };
            rows.push(row);
            // For the models that can be kept to the stops' colors: how much of the box clamping and easing change by
            // 0.02 or more in any component, which is five steps of 8-bit color, how far at most, and what's still
            // outside the gamut after.
            if (view.model !== "spline" && view.model !== "series")
                continue;
            const free = readout.values.slice();
            for (const kind of ["clamp", "ease"]) {
                state.limit = kind;
                changed();
                const limited = await grab(index);
                numbersText(view);
                let moved = 0, furthest = 0;
                for (let i = 0; i < free.length; i += 4) {
                    const most = Math.max(...[0, 1, 2, 3].map(k => Math.abs(limited.values[i + k] - free[i + k])));
                    moved += most >= 0.02;
                    furthest = Math.max(furthest, most);
                }
                row[kind] = { moved: moved / (free.length / 4), furthest, outside: limited.stats.outside / limited.stats.count, worst: limited.past?.worst ?? 0 };
            }
            state.limit = "none";
            changed();
            // For the spline: in tension, in the stops' scale, its stops holding points and then discs.
            if (view.model === "spline") {
                row.plane = { point: {}, disc: {} };
                state.tensionIn = "stops";
                for (const holds of ["point", "disc"]) {
                    state.seriesStops = holds;
                    for (const tension of [2, 3, 4, 6, 8]) {
                        state.tension = tension;
                        changed();
                        const tense = await grab(index);
                        numbersText(view);
                        row.plane[holds][tension] = { worst: tense.past?.worst ?? 0, outside: tense.stats.outside / tense.stats.count, spread: spreadOf(tense.values) };
                    }
                }
                // And with each stop's tension its own, over the distance to its nearest stop.
                row.nearest = { point: {}, disc: {} };
                state.tensionIn = "nearest";
                for (const holds of ["point", "disc"]) {
                    state.seriesStops = holds;
                    for (const tension of [2, 3, 4, 6]) {
                        state.tension = tension;
                        changed();
                        const tense = await grab(index);
                        numbersText(view);
                        row.nearest[holds][tension] = { worst: tense.past?.worst ?? 0, outside: tense.stats.outside / tense.stats.count, spread: spreadOf(tense.values) };
                    }
                }
                state.tension = 0;
                state.tensionIn = "box";
                state.seriesStops = "point";
                changed();
            }
            // For the series: the same with each tension, its stops holding points and then discs.
            if (view.model !== "series")
                continue;
            row.tension = {};
            row.discs = {};
            for (const [holds, into] of [["point", row.tension], ["disc", row.discs]]) {
                state.seriesStops = holds;
                for (const tension of [0, 1, 2, 4, 8, 16, 32, 64]) {
                    if (holds === "point" && !tension)
                        continue;
                    state.tension = tension;
                    changed();
                    const tense = await grab(index);
                    numbersText(view);
                    into[tension] = { worst: tense.past?.worst ?? 0, outside: tense.stats.outside / tense.stats.count, spread: spreadOf(tense.values) };
                }
            }
            state.tension = 0;
            state.seriesStops = "point";
            changed();
        }
        t.ok(!gpuError, `${name}: ${gpuError}`);
    }
    const response = await fetch(`http://127.0.0.1:${MEASURE_PORT}/rows`, { method: "POST", body: JSON.stringify(rows) });
    t.ok(response.ok, "the rows were posted");
});
