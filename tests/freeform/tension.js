// Tension in the biharmonic series: the sheet as a stretched skin too, each cosine divided by λ (λ + τ²).

// How far a table goes past the range of the stops' components, at most, over the gradient box.
function tablePastStops(table, colors) {
    let past = 0;
    for (let i = 0; i <= 48; ++i) {
        for (let j = 0; j <= 48; ++j) {
            const color = tableColor(table, state.cosines, state.cosines, seriesFraction([i / 48, j / 48]));
            for (let k = 0; k < 3; ++k) {
                const own = colors.map(stop => stop[k]);
                past = Math.max(past, Math.min(...own) - color[k], color[k] - Math.max(...own));
            }
        }
    }
    return past;
}

test("with tension the series still has each stop's color, and its box is its table", async t => {
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Four stops", "Two stops close together", "Stops just outside the box", "Thin box", "Opacity"]) {
        await preset(name);
        for (const tension of [1, 8, 64]) {
            set("tension", tension);
            const { series, colors, table } = seriesHere();
            t.equal(series.tension, tension, `${name}, ${tension}: the fit has the tension`);
            let worst = 0, between = 0;
            series.places.forEach((place, i) => {
                for (let k = 0; k < 4; ++k) {
                    let value = series.constant[k];
                    series.places.forEach((other, j) => value += series.weights[j][k] * seriesPull(...series.size, place, other, tension));
                    worst = Math.max(worst, Math.abs(value - colors[series.stops[i]][k]));
                }
            });
            t.below(worst, 1e-9, `${name}, ${tension}: the whole series' worst miss at a stop`);
            for (let k = 0; k < 4; ++k)
                t.below(Math.abs(series.weights.reduce((sum, weight) => sum + weight[k], 0)), 1e-6, `${name}, ${tension}: the weights' sum`);
            // The table against the whole series, away from the stops, where what's cut off is least.
            for (const at of [[0.13, 0.41], [0.77, 0.9], [0.5, 0.07]]) {
                const place = [at[0] * series.size[0], at[1] * series.size[1]];
                const color = tableColor(table, state.cosines, state.cosines, at);
                for (let k = 0; k < 4; ++k) {
                    let value = series.constant[k];
                    series.places.forEach((other, j) => value += series.weights[j][k] * seriesPull(...series.size, place, other, tension));
                    between = Math.max(between, Math.abs(value - color[k]));
                }
            }
            t.below(between, name === "Two stops close together" ? 0.02 : 0.004, `${name}, ${tension}: the table against the whole series, between the stops`);
            const readout = await grab(SERIES);
            let off = 0;
            for (let y = 3; y < readout.height; y += 9) {
                for (let x = 3; x < readout.width; x += 9) {
                    const color = tableColor(table, state.cosines, state.cosines, seriesFraction([(x + 0.5) / readout.width, (y + 0.5) / readout.height]));
                    for (let k = 0; k < 4; ++k)
                        off = Math.max(off, Math.abs(readout.values[4 * (y * readout.width + x) + k] - color[k]));
                }
            }
            t.below(off, 1e-4, `${name}, ${tension}: the box is the table at each texel`);
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("more tension goes less far past the stops' colors", async t => {
    set("space", "srgb");
    for (const name of ["Four stops", "Two stops close together", "Stops in one corner"]) {
        await preset(name);
        const past = [];
        for (const tension of [0, 4, 16, 64]) {
            set("tension", tension);
            const { colors, table } = seriesHere();
            past.push(tablePastStops(table, colors));
        }
        t.ok(past.every((v, i) => !i || v < past[i - 1]), `${name}: it falls as the tension grows: ${past.map(v => v.toFixed(4)).join(", ")}`);
        t.below(past[3], 0.5 * past[0], `${name}: with 64, against half of with none (${past[0].toFixed(4)})`);
    }
});

test("the tension setting shows with the series, is said in the numbers, and is kept in a link", async t => {
    set("numbers", true);
    await preset("Four stops");
    t.ok(shown("tensionRow"), "the row shows");
    t.equal($("tension").value, "0", "and starts at none");
    await sleep(300);
    t.ok(!/tension/.test(views[SERIES].numbers.textContent), "with none, the numbers don't mention it");
    set("tension", 8);
    await sleep(300);
    t.ok(/With a tension of 8, it's the harmonic model's skin further from a stop than 13% of the box's shorter side/.test(views[SERIES].numbers.textContent), "with 8, they say how far");
    const data = { stops: structuredClone(state.stops), tension: 8 };
    t.ok(acceptsState(data) && data.tension === 8, "a link's tension is taken");
    const bad = { stops: structuredClone(state.stops), tension: 3 };
    t.ok(acceptsState(bad) && bad.tension === 0, "and one that isn't a choice is none");
    // G from a stop is a peak at the stop now, and the view of it is still within -1 to 1.
    selection = 0;
    set("view", "pull");
    await sleep(400);
    const pull = views[SERIES].influence.gradient.series;
    const pullTable = seriesTable(pull, 64);
    let furthest = 0;
    for (let i = 0; i <= 40; ++i) {
        for (let j = 0; j <= 40; ++j)
            furthest = Math.max(furthest, Math.abs(tableColor(pullTable, 64, 64, [i / 40, j / 40])[0]));
    }
    t.below(furthest, 1.02, "a stop's pull stays within 1 of 0");
    t.above(furthest, 0.5, "and gets most of the way there");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
