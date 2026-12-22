// The stand-in, the bounded biharmonic, and what the models that mix the stops' colors have in common.

const STANDIN = MODELS.indexOf("standin"), BOUNDED = MODELS.indexOf("bounded");

// Takes the bounded biharmonic's steps here and now, until it settles.
async function settleShares() {
    for (let tries = 0; tries < 5000; ++tries) {
        if (boundedShares(true).settled)
            return boundedShares();
        if (tries % 10 === 0)
            await sleep(0);
    }
    throw new Error("the shares never settled");
}

// The worst difference between a box and a color worked out here, over some of its texels.
function boxMiss(readout, colorOf, step = 9) {
    let worst = 0;
    for (let y = 0; y < readout.height; y += step) {
        for (let x = 0; x < readout.width; x += step)
            colorOf([(x + 0.5) / readout.width, (y + 0.5) / readout.height]).forEach((v, k) => worst = Math.max(worst, Math.abs(readout.values[4 * (y * readout.width + x) + k] - v)));
    }
    return worst;
}

function pastStopsBy(readout, colors) {
    let past = 0;
    for (let i = 0; i < readout.values.length; ++i)
        past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - readout.values[i], readout.values[i] - Math.max(...colors.map(c => c[i % 4])));
    return past;
}

test("the stand-in's box is its answer in double precision, weights and options too, within the stops' colors", async t => {
    state.models = ["standin"];
    set("space", "srgb");
    set("numbers", true);
    for (const [name, weights, options] of [["Four stops", [], {}], ["Two stops close together", [3, -2, 0, 1.5], {}], ["Aurora", [], {}], ["Aurora", [8, -8, 0, 4, -4], {}],
        ["Stops just outside the box", [12, -12], {}], ["Checkers", [], {}], ["One stop", [], {}], ["Six stops", [], { standBlend: 0.05 }], ["Six stops", [], { standBlend: 3, standReach: 1.8 }], ["Six stops", [2], { standReach: 0.8 }]]) {
        await preset(name);
        state.stops.forEach((stop, i) => stop.weight = weights[i] ?? null);
        Object.assign(state, { standBlend: 0.2, standReach: 1.2 }, options);
        changed();
        const average = averageCenters(stopColors(), "standin"), readout = await grab(STANDIN), what = `${name}, weights ${weights}, ${JSON.stringify(options)}`;
        t.below(boxMiss(readout, p => averageColor(average, p)), 4e-3, `${what}: the worst miss`);
        t.below(pastStopsBy(readout, stopColors()), 1e-5, `${what}: past the stops`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the stand-in draws from the grid with many stops, and at every pixel with few", async t => {
    state.models = ["standin"];
    await preset("Pinwheel");
    await sleep(400);
    t.ok(state.stops.length > 16 && !views[STANDIN].renderer.gradient.perPixel, "with 40 stops it's from the grid");
    await preset("Six stops");
    await sleep(400);
    t.ok(views[STANDIN].renderer.gradient.perPixel, "with 6 it isn't");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the bounded biharmonic's shares are 0 or more, add up to 1, and are each stop's own at the stop", async t => {
    for (const name of ["Four stops", "Two stops close together", "Aurora", "Stops just outside the box"]) {
        await preset(name);
        state.outside = "grow";
        const solve = await settleShares();
        t.below(solve.steps, BOUNDED_MOST_STEPS - 1, `${name}: it settles (${solve.steps} steps)`);
        let under = 0, sum = 0;
        for (let i = 0; i < 24; ++i) {
            for (let j = 0; j < 16; ++j) {
                const shares = Array.from({ length: solve.groups }, (_, g) => [...tableColor(solve.tables.subarray(g * solve.N ** 2 * 4, (g + 1) * solve.N ** 2 * 4), solve.N, solve.N, seriesFraction([(i + 0.5) / 24, (j + 0.5) / 16]))]).flat();
                under = Math.max(under, -Math.min(...shares));
                sum = Math.max(sum, Math.abs(shares.reduce((a, b) => a + b, 0) - 1));
            }
        }
        t.below(under, 0.02, `${name}: how far under 0 between the table's samples`);
        t.below(sum, 2e-3, `${name}: how far from adding up to 1`);
        for (const [i, stop] of state.stops.entries())
            t.above(boundedSharesAt(stop.p)[i], 0.999, `${name}: stop ${i + 1}'s share at itself`);
    }
});

test("the bounded biharmonic's box is its shares, and a new color or weight needs no solve", async t => {
    state.models = ["bounded"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Six stops");
    await settleShares();
    const steps = boundedShares().steps;
    state.stops[1].weight = 3;
    state.stops[2].color = "#00ff80";
    changed();
    const readout = await grab(BOUNDED), colors = stopColors();
    t.equal(boundedShares().steps, steps, "no step was taken");
    t.below(boxMiss(readout, p => mixed(boundedSharesAt(p), colors)), 2e-3, "the worst miss");
    t.below(pastStopsBy(readout, colors), 1e-5, "past the stops");
    // It takes the series' settings. A disc smaller than its table can tell from a point is a point, so one is given a spread.
    state.stops[0].spread = 40;
    for (const [key, value] of [["tension", 4], ["seriesStops", "disc"], ["cosines", 16]]) {
        const before = boundedShares();
        state[key] = value;
        t.ok(boundedShares() !== before, `a change to ${key} is a new solve`);
    }
    t.equal(boundedShares().N, 16, "its table is the size chosen");
    await settleShares();
    const [sx] = boxScale(), radius = seriesRadius(state.stops[0]);
    t.above(boundedSharesAt([state.stops[0].p[0] + 0.7 * radius / sx, state.stops[0].p[1]])[0], 0.97, "a disc's share holds out to near its rim");
    t.ok(/^background-image: freeform-gradient\(bounded tension 4 in srgb,/.test(cssText()) && / spread 40%/.test(cssText()) && / \/ 3,/.test(cssText()), "the CSS has its tension, spread and weight");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("solving again slowly starts over and settles where it was", async t => {
    state.models = ["bounded"];
    await preset("Six stops");
    await settleShares();
    const before = boundedSharesAt([0.4, 0.6]);
    $("settle").click();
    t.ok(boundedSlowly && !boundedShares().settled, "it starts over");
    await settleShares();
    t.ok(!boundedSlowly, "and is done with going slowly");
    t.below(Math.max(...boundedSharesAt([0.4, 0.6]).map((v, i) => Math.abs(v - before[i]))), 0.01, "the shares are what they were");
});

test("a weight counts the same way in every model that takes one", async t => {
    await preset("Six stops");
    await settleShares();
    for (const model of ["average", "shadowed", "standin", "bounded"]) {
        const share = weight => {
            state.stops[1].weight = weight;
            let sum = 0;
            for (let i = 0; i < 12; ++i)
                for (let j = 0; j < 12; ++j)
                    sum += sharesAt(model, [(i + 0.5) / 12, (j + 0.5) / 12])[1] / 144;
            return sum;
        };
        const shares = [-12, -2, 0, 2, 12].map(share);
        t.ok(shares.every((v, i) => !i || v > shares[i - 1]), `${model}: more weight, more of the box (${shares.map(v => v.toFixed(3)).join(", ")})`);
    }
});

test("each stop's territory is the color of the stop with the most share", async t => {
    state.models = ["average", "shadowed", "standin", "bounded"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Six stops");
    state.stops[1].weight = 1;
    await settleShares();
    set("view", "territory");
    const colors = stopColors();
    for (const model of state.models) {
        const readout = await grab(MODELS.indexOf(model));
        let wrong = 0, count = 0;
        for (let y = 5; y < readout.height; y += 11) {
            for (let x = 5; x < readout.width; x += 11) {
                const shares = sharesAt(model, [(x + 0.5) / readout.width, (y + 0.5) / readout.height]), order = shares.map((_, i) => i).sort((a, b) => shares[b] - shares[a]);
                if (shares[order[0]] - shares[order[1]] < 0.03)
                    continue;
                ++count;
                const by = 0.3 + 0.7 * shares[order[0]];
                wrong += colors[order[0]].some((v, k) => Math.abs(v * by - readout.values[4 * (y * readout.width + x) + k]) > 0.01);
            }
        }
        t.equal(wrong, 0, `${model}: places in the wrong territory, of ${count}`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the shadowed average's settings change its box as they change its formula", async t => {
    state.models = ["shadowed"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Six stops");
    for (const [name, value] of [["shadowSharpness", 2], ["shadowSharpness", 16], ["shadowFalloff", 3], ["shadowDirections", 8], ["shadowDirections", 64]]) {
        const before = averageColor(averageCenters(stopColors(), "shadowed"), [0.4, 0.55]);
        set(name, String(value));
        const average = averageCenters(stopColors(), "shadowed"), after = averageColor(average, [0.4, 0.55]);
        t.above(Math.max(...after.map((v, k) => Math.abs(v - before[k]))), 1e-5, `${name} ${value}: it changes`);
        t.below(boxMiss(await grab(MODELS.indexOf("shadowed")), p => averageColor(average, p)), 2e-3, `${name} ${value}: the worst miss`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("each model's settings show when it does, and a field no model shown uses says so", async t => {
    const rows = models => {
        state.models = models;
        changed();
        updateControls();
        return ["splineDrawingRow", "cosinesRow", "limitRow", "seriesStopsRow", "tensionRow", "outsideRow", "powerRow", "shadowSharpnessRow", "standBlendRow", "stopSizeRow", "mixRow", "settleRow", "weightNote", "spreadNote"]
            .filter(id => !$(id).hidden).map(id => id.replace("Row", "")).join();
    };
    t.equal(rows(["spline"]), "splineDrawing,limit,seriesStops,tension,mix,weightNote,spreadNote", "the spline's");
    t.equal(rows(["series"]), "splineDrawing,cosines,limit,seriesStops,tension,outside,mix,weightNote,spreadNote", "the series'");
    t.equal(rows(["harmonic"]), "stopSize,weightNote", "a grid's");
    t.equal(rows(["average"]), "splineDrawing,power,mix,spreadNote", "the weighted average's");
    t.equal(rows(["shadowed"]), "splineDrawing,shadowSharpness,mix,spreadNote", "the shadowed average's");
    t.equal(rows(["definition"]), "splineDrawing,weightNote,spreadNote", "the definition's");
    t.equal(rows(["standin"]), "splineDrawing,standBlend,mix,spreadNote", "the stand-in's");
    t.equal(rows(["bounded"]), "splineDrawing,cosines,seriesStops,tension,outside,mix,settle,spreadNote", "the bounded biharmonic's");
});

test("the definition before it's held goes past the stops, and isn't the definition", async t => {
    const at = MODELS.indexOf("definition");
    state.models = ["definition"];
    set("space", "srgb");
    set("numbers", true);
    await preset("Four stops");
    const held = await grab(at);
    set("view", "unheld");
    const unheld = await grab(at);
    t.above(pastStopsBy(unheld, stopColors()), 0.05, "it goes past");
    t.below(pastStopsBy(held, stopColors()), 0.01, "where the definition doesn't");
    t.above(difference(held.values, unheld.values), 0.05, "they differ");
    state.models = ["spline"];
    t.ok(!viewAvailable("unheld") && !viewAvailable("territory"), "neither it nor territories are offered for the spline alone");
});

test("the mix at the pointer is drawn for every model with shares, and follows the pointer", async t => {
    state.models = MODELS.slice();
    await preset("Six stops");
    set("mix", true);
    pointer(STANDIN).fire("pointermove", 0.3, 0.6, { buttons: 0 });
    await sleep(300);
    t.below(Math.hypot(mixAt[0] - 0.3, mixAt[1] - 0.6), 0.01, "the point follows the pointer");
    for (const model of MODELS) {
        const shares = sharesAt(model, mixAt);
        t.equal(!!shares, !["biharmonic", "harmonic", "definition"].includes(model), `${model}: whether it has shares`);
        if (shares)
            t.below(Math.abs(shares.reduce((a, b) => a + b, 0) - 1), 1e-3, `${model}: they add up to 1`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
