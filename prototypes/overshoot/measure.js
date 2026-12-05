// Runs in the freeform editor's page, with the tests' prelude.js: for each preset, reads every model's box back and
// posts how far it goes past the stops' colors and the gamut to measure.py.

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
            rows.push({
                preset: name, model: view.model, lighter: past?.lighter ?? 0, darker: past?.darker ?? 0, moreColorful: past?.moreColorful ?? 0,
                worst: past?.worst ?? 0, outside: stats.outside / stats.count, furthest: stats.furthest,
            });
        }
        t.ok(!gpuError, `${name}: ${gpuError}`);
    }
    const response = await fetch(`http://127.0.0.1:${MEASURE_PORT}/rows`, { method: "POST", body: JSON.stringify(rows) });
    t.ok(response.ok, "the rows were posted");
});
