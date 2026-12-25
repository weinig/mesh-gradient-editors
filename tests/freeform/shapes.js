// What 3D, the cross-section and Numbers show of a view of one number, the pins and pushes in 3D, and the work.

const shapeOf = async model => {
    const view = views[MODELS.indexOf(model)];
    await grab(MODELS.indexOf(model));
    for (let tries = 0; tries < 100 && (!shapeReadout(view) || view.shape.reading); ++tries)
        await sleep(50);
    return shapeReadout(view);
};

test("3D and the cross-section have the selected stop's influence when that's shown, in every box", async t => {
    state.models = MODELS.slice();
    set("sheet", true);
    set("crossSection", true);
    selection = 1;
    await settleShares();
    set("view", "influence");
    for (const model of MODELS) {
        const readout = await shapeOf(model);
        t.ok(!!readout, `${model}: it's read back`);
        const at = state.stops.map(stop => shapeAt(readout, stop.p));
        t.ok(at.every((v, i) => Math.abs(v - (i === 1 ? 1 : 0)) < 0.06), `${model}: 1 at the stop and 0 at the others (${at.map(v => v.toFixed(3)).join(", ")})`);
        const shares = sharesAt(model, [0.4, 0.45]);
        if (shares)
            t.below(Math.abs(shares[1] - shapeAt(readout, [0.4, 0.45])), 0.01, `${model}: and between them its share`);
    }
    set("view", "gradient");
    await sleep(300);
    t.ok(views.every(view => !scalarShown(view)), "and the gradient again after");
});

test("a view of one number's cross-section and 3D have its own values, below 0 too", async t => {
    state.models = ["spline", "series"];
    set("sheet", true);
    set("numbers", true);
    set("view", "basis");
    const basis = await shapeOf("spline"), spline = currentSpline(), [sx, sy] = spline.boxScale;
    for (const p of [[0.5, 0.5], [0.9, 0.8], [0.3, 0.2]]) {
        const r = Math.hypot((p[0] - state.stops[0].p[0]) * sx, (p[1] - state.stops[0].p[1]) * sy) / spline.scale;
        t.below(Math.abs(shapeAt(basis, p) - r * r * Math.log(r)), 0.01, `U(r) at ${p}`);
    }
    drawPanels();
    t.ok(/the U\(r\) shown goes from −?-?[\d.]+ to/.test(numbersText(views[0])), "Numbers says how far it goes");
    state.wave = [2, 1];
    set("view", "wave");
    const wave = await shapeOf("series");
    for (const p of [[0.5, 0.1], [0.1, 0.9], [0.95, 0.05]])
        t.below(Math.abs(shapeAt(wave, p) - Math.cos(2 * Math.PI * p[0]) * Math.cos(Math.PI * p[1])), 0.01, `the cosine at ${p}`);
});

test("the pushes on a sheet balance, agree between models, and grow as two stops meet", async t => {
    state.models = ["spline", "series", "definition"];
    await preset("Black and white stops");
    const pushes = model => pushesOf(model, 0).map(({ push }) => push), size = list => Math.max(...list.map(Math.abs));
    for (const model of state.models)
        t.below(Math.abs(pushes(model).reduce((a, b) => a + b, 0)) / size(pushes(model)), 1e-6, `${model}: they add up to 0`);
    const [spline, series] = [pushes("spline"), pushes("series")];
    t.ok(Math.abs(spline[1] / series[1] - 1) < 0.2 && Math.abs(spline[2] / series[2] - 1) < 0.35, `the spline's and the series' are the same kind of number (${spline[1].toFixed(0)} and ${series[1].toFixed(0)})`);
    t.ok(pushesOf("definition", 0).some(({ added }) => added), "the bounded spline has its added points'");
    // With three the sheet is a plane, which takes no pushing.
    state.stops = [stop(0.3, 0.5, "white"), stop(0.6, 0.5, "black"), stop(0.5, 0.9, "white"), stop(0.8, 0.2, "black")];
    const apart = size(pushes("spline"));
    state.stops[1].p = [0.35, 0.5];
    const near = pushes("spline");
    t.above(size(near), 4 * apart, "closer stops are pushed harder");
    t.ok(near[0] > 0 && near[1] < 0, "the light one up and the dark one down");
    set("tension", 4);
    const tense = pushes("spline");
    t.ok(tense[0] > 0 && tense[1] < 0, "with tension too");
    t.equal(pushesOf("harmonic", 0), null, "the membrane has none");
    set("sheet", true);
    const marks = () => EXTRA.sheetMarks({ view: views[0], ctx: null, project: (u, v, z) => [u, v, z], scalar: false, component: 0, range: [0, 1], heightAt: () => 0, ink: "0, 0, 0" }).length;
    const all = marks();
    updateControls();
    t.ok(shown("pushesRow"), "the choice is there with 3D");
    set("pushes", false);
    t.equal(all - marks(), 4, "an arrow for each stop goes with the choice");
    set("showStops", false);
    t.equal(marks(), 0, "and the pins go with the stops");
});

test("Numbers has the work of every model, and the grids' passes are counted", async t => {
    state.models = MODELS.slice();
    set("numbers", true);
    for (const model of MODELS) {
        const readout = await grab(MODELS.indexOf(model));
        const text = numbersText(views[MODELS.indexOf(model)]);
        t.ok(/The work: The CPU solves/.test(text) && !/undefined|NaN/.test(text), `${model}: ${text.slice(-200)}`);
    }
    t.above(views[MODELS.indexOf("biharmonic")].renderer.dispatches, 3 * views[MODELS.indexOf("harmonic")].renderer.dispatches, "the biharmonic takes far more than the harmonic");
    set("view", "relaxation");
    set("steps", 5);
    await grab(MODELS.indexOf("harmonic"));
    const passes = views[MODELS.indexOf("harmonic")].renderer.dispatches;
    t.ok(passes >= 32 && passes < 40, `relaxing 32 steps is a pass each (${passes})`);
    set("view", "gradient");
    await sleep(500);
});

test("a territory keeps its stop's hue where hues are interpolated", async t => {
    state.models = ["average", "bounded"];
    for (const space of ["hwb", "oklch"]) {
        set("space", space);
        set("view", "territory");
        await sleep(800);
        const hue = HUE_INDEX[space], colors = stopColors();
        for (const model of state.models) {
            const view = views[MODELS.indexOf(model)];
            const from = { solveKey: "territory", solveSpace: space, solveWindow: viewWindow(), readKey: null, readout: null };
            requestReadback(from, view.influence, 0);
            for (let tries = 0; tries < 100 && !from.readout; ++tries)
                await sleep(50);
            // Beside the first stop, and not at it.
            const color = sampleReadout(from.readout, state.stops[0].p.map(v => v - 0.08));
            t.below(Math.abs(normalizedHue(color[hue] - colors[0][hue] + 180) - 180), 0.5, `${model} in ${space}: the hue`);
            t.ok(color[3] < 0.999 && color[3] > 0.3, `${model} in ${space}: and it's fainter there (${color[3].toFixed(3)})`);
        }
        set("view", "gradient");
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
