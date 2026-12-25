// The views that take a model's solve apart: the spline a term at a time, the bounded spline's rounds, the grids' rule
// and the balanced average's balance.

test("the spline's terms add up to it, a stop at a time", async t => {
    state.models = ["spline", "definition"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Six stops");
    set("view", "terms");
    await sleep(200);
    t.ok(shown("termsRow"), "the slider is there");
    t.equal($("terms").max, "6", "with a place for each stop");
    const p = [0.63, 0.31], whole = currentSpline(), at = () => splineColor(viewSpline(whole), p);
    set("terms", 0);
    t.equal(viewSpline(whole).centers.length, 0, "none is the linear part alone");
    let last = at();
    for (let n = 1; n <= 6; ++n) {
        set("terms", n);
        const now = at(), i = n - 1, [cx, cy, ...weight] = whole.centers[i], [sx, sy] = whole.boxScale;
        const basis = splineBasis(((p[0] * sx - whole.origin[0]) / whole.scale - cx) ** 2 + ((p[1] * sy - whole.origin[1]) / whole.scale - cy) ** 2, 0);
        t.below(Math.max(...now.map((v, k) => Math.abs(v - last[k] - weight[k] * basis))), 1e-9, `stop ${n} adds its own term`);
        last = now;
        if (n === 4) {
            const readout = await grab(0);
            t.below(Math.max(...sampleReadout(readout, p).map((v, k) => Math.abs(v - now[k]))), 2e-3, "the box has the part's color");
            t.ok(!/holds a disc/.test(numbersText(views[0])), "and Numbers doesn't take the stops for discs");
            t.equal(pushesOf("spline", 0).filter(({ push }) => push).length, 4, "and only those stops push");
        }
    }
    t.below(Math.max(...last.map((v, k) => Math.abs(v - splineColor(whole, p)[k]))), 1e-12, "with all of them it's the spline");
    set("terms", 0);
    $("playTerms").click();
    await sleep(1000);
    t.ok(termsPlayer.playing && state.terms >= 1, "it plays");
    $("playTerms").click();
    t.ok(!termsPlayer.playing, "and stops");
});

test("the bounded spline's rounds go from the sheet before it's held to the solved one", async t => {
    state.models = ["definition"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Black and white stops");
    const colors = stopColors(), whole = currentSpline("definition"), count = definitionRounds();
    set("view", "rounds");
    set("round", 1);
    const p = [0.9, 0.1], first = splineColor(viewDefinition(), p), unheld = splineColor(fitSpline(colors, false, true), p);
    t.below(Math.max(...first.map((v, k) => Math.abs(v - unheld[k]))), 1e-6, "round 1 is the sheet with nothing holding it");
    let held = [], changes = 0;
    for (let round = 1; round < count; ++round) {
        state.round = round;
        const { added, next, gone } = viewDefinition().within;
        t.ok(!!next.length !== !!gone.length, `round ${round} finds places to hold, or lets some go`);
        held.push(added);
        changes += next.length + gone.length;
        state.stops.forEach((stop, i) => t.below(Math.max(...splineColor(viewDefinition(), stop.p).map((v, k) => Math.abs(v - colors[i][k]))), 1e-5, `round ${round}: stop ${i + 1} has its color`));
    }
    t.ok(count > 3 && held[0] === 0 && changes > 0, `there are rounds to see (${count})`);
    state.round = 3;
    changed();
    await sleep(300);
    t.ok(/Round 3 of/.test(numbersText({ ...views[DEFINITION], readout: await grab(DEFINITION) })), "Numbers says which");
    const readout = await grab(DEFINITION);
    t.below(Math.max(...sampleReadout(readout, p).map((v, k) => Math.abs(v - splineColor(viewDefinition(), p)[k]))), 3e-3, "the box has that round");
    set("round", count);
    t.ok(viewDefinition() === whole, "the last round is the solve");
});

test("the grids' rule holds at every free texel, and is what the relaxation is working toward", async t => {
    state.models = ["biharmonic", "harmonic"];
    set("space", "srgb");
    set("rule", true);
    for (const model of state.models) {
        const view = views[MODELS.indexOf(model)];
        await grab(MODELS.indexOf(model));
        t.below(Math.abs(ruleTexels(model).reduce((sum, { share }) => sum + share, 0) - 1), 1e-12, `${model}: its parts add up to 1`);
        for (const p of [[0.5, 0.5], [0.02, 0.4], [0.7, 0.999], [0.001, 0.001]]) {
            const { color, made, held } = ruleAt(view, p);
            t.equal(held, 0, `${model}: ${p} is free`);
            t.below(Math.max(...color.map((v, k) => Math.abs(v - made[k]))), 5e-4, `${model}: at ${p}, what's left over`);
        }
        t.above(ruleAt(view, state.stops[0].p).held, 0.5, `${model}: a stop's own texel is held`);
        EXTRA.drawPanel(view);
        t.ok(!view.workings.hidden && /left over|A stop holds it/.test(view.workings.textContent), `${model}: it's shown under the box`);
    }
    set("view", "relaxation");
    set("steps", 4);
    const view = views[MODELS.indexOf("harmonic")];
    await grab(MODELS.indexOf("harmonic"));
    const beside = state.stops[0].p.map((v, k) => v + (k ? 0 : 0.012));
    const { color, made } = ruleAt(view, beside);
    t.above(Math.max(...color.map((v, k) => Math.abs(v - made[k]))), 1e-4, "after 16 relaxing steps it doesn't hold beside a stop yet");
    set("view", "gradient");
    state.stops[0].weight = 1;
    EXTRA.drawPanel(view);
    t.ok(view.workings.querySelector("canvas").hidden && /weights/.test(view.workings.textContent), "with weights it says why it can't be shown");
    set("rule", false);
    EXTRA.drawPanel(view);
    t.ok(view.workings.hidden, "and it goes when it's off");
});

test("the balanced average's shares are the ones where every stop comes to the same", async t => {
    state.models = ["standin"];
    await preset("Six stops");
    state.stops[2].weight = 1;
    set("mix", true);
    for (const p of [[0.5, 0.45], [0.2, 0.7], [0.93, 0.08]]) {
        const rows = balanceAt(p), shares = sharesAt("standin", p);
        t.below(Math.max(...rows.map(({ share, stop }) => Math.abs(share - shares[stop]))), 1e-6, `at ${p}: they're the model's own shares`);
        const sums = rows.filter(({ share }) => share > 1e-6).map(({ distance, apart, average }) => distance + apart + average);
        t.below((Math.max(...sums) - Math.min(...sums)) / rows[0].distance, 1e-4, `at ${p}: they come to the same`);
    }
    mixAt = [0.5, 0.45];
    EXTRA.drawPanel(views[MODELS.indexOf("standin")]);
    t.ok(!views[MODELS.indexOf("standin")].workings.hidden, "it's shown under the box");
    // Two in one place count once, as the last.
    state.stops.push({ ...structuredClone(state.stops[0]), color: "#fff" });
    t.ok(balanceAt([0.5, 0.45]).every(({ stop }) => stop !== 0), "a stop another has taken the place of isn't listed");
});
