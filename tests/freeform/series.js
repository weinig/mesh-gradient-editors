// The biharmonic series' box: its formula, what it draws, and its own views. Colors run 0 to 1.

const SERIES = MODELS.indexOf("series");

// The series fit here, in doubles, from the page's stops, with its table.
function seriesHere() {
    const { points } = gradientData("series");
    const colors = state.stops.map((_, i) => points.slice(i * 8, i * 8 + 4));
    const series = fitSeries(colors);
    return { series, colors, table: seriesTable(series, state.cosines) };
}

test("the series has each stop's color at the stop, but for what its table cuts off", async t => {
    set("space", "srgb");
    for (const { name } of PRESETS) {
        await preset(name);
        const { series, colors } = seriesHere();
        // The whole series: the constant and each stop's G, summed exactly.
        let worst = 0;
        series.places.forEach((place, i) => {
            for (let k = 0; k < 4; ++k) {
                let value = series.constant[k];
                series.places.forEach((other, j) => value += series.weights[j][k] * seriesPull(...series.size, place, other));
                worst = Math.max(worst, Math.abs(value - colors[series.stops[i]][k]));
            }
        });
        t.below(worst, 1e-9, `${name}: the whole series' worst miss at a stop`);
        for (let k = 0; k < 4; ++k)
            t.below(Math.abs(series.weights.reduce((sum, weight) => sum + weight[k], 0)), 1e-6, `${name}: the weights' sum`);
        // Cut off at 64 cosines each way, and at 16.
        const miss = cosines => {
            const table = seriesTable(series, cosines);
            let off = 0;
            series.places.forEach(([x, y], i) => {
                const color = tableColor(table, cosines, cosines, [x / series.size[0], y / series.size[1]]);
                color.forEach((value, k) => off = Math.max(off, Math.abs(value - colors[series.stops[i]][k])));
            });
            return off;
        };
        t.below(miss(64), 0.004, `${name}: 64 cosines' worst miss at a stop`);
        t.below(miss(64), miss(16) + 1e-12, `${name}: 64 cosines miss by no more than 16 do`);
    }
});

test("G is the same summed either way, and is the plain double sum", async t => {
    for (const [width, height, a, b] of [[1.5, 1, [0.15, 0.08], [1.05, 0.12]], [1.5, 1, [0.4, 0.3], [0.4, 0.3]], [1, 6.67, [0.3, 1], [0.31, 1.02]], [6.67, 1, [3, 0.5], [3, 0.5]]]) {
        const across = pullAcross(width, height, ...a, ...b), down = pullAcross(height, width, a[1], a[0], b[1], b[0]);
        t.below(Math.abs(across - down) / Math.abs(across), 1e-7, `${width} × ${height}: summed across and down`);
        let plain = 0;
        for (let m = 0; m < 400; ++m) {
            for (let n = 0; n < 400; ++n) {
                if (m || n)
                    plain += (m ? 2 : 1) * (n ? 2 : 1) * Math.cos(m * Math.PI * a[0] / width) * Math.cos(n * Math.PI * a[1] / height) * Math.cos(m * Math.PI * b[0] / width) * Math.cos(n * Math.PI * b[1] / height) / ((m * Math.PI / width) ** 2 + (n * Math.PI / height) ** 2) ** 2;
            }
        }
        t.below(Math.abs(seriesPull(width, height, a, b) - plain) / Math.abs(plain), 1e-4, `${width} × ${height}: the double sum's first 400 each way`);
    }
});

test("the series' box is its table at each texel", async t => {
    set("space", "srgb");
    set("numbers", true);
    for (const name of ["Four stops", "Scattered sunset", "Two stops close together", "Stops just outside the box", "Thin box", "Opacity"]) {
        await preset(name);
        const { table } = seriesHere();
        const readout = await grab(SERIES);
        const [low, high] = range(readout);
        let worst = 0;
        // Every seventh texel each way: the table has 4,096 cosines to add up at each.
        for (let y = 3; y < readout.height; y += 7) {
            for (let x = 3; x < readout.width; x += 7) {
                const color = tableColor(table, state.cosines, state.cosines, [(x + 0.5) / readout.width, (y + 0.5) / readout.height]);
                for (let k = 0; k < 4; ++k)
                    worst = Math.max(worst, Math.abs(readout.values[4 * (y * readout.width + x) + k] - color[k]));
            }
        }
        t.below(worst / Math.max(1, high - low), 1e-4, `${name}: the worst miss from the table`);
        t.ok(!gpuError, `${name}: ${gpuError}`);
    }
});

test("the biharmonic grid settles on the series as it gets finer", async t => {
    set("space", "srgb");
    set("numbers", true);
    set("edges", "mirrored");
    set("stopSize", "texel");
    await preset("Six stops");
    // Only the two boxes, so that each is wide enough for a grid of 512.
    state.models = ["series", "biharmonic"];
    changed();
    await sleep(400);
    // At the same places in both boxes: their grids can differ by a row.
    const apart = async resolution => {
        set("resolution", resolution);
        const series = await grab(SERIES), grid = await grab(box("biharmonic"));
        let worst = 0;
        for (let i = 0.5; i < 150; ++i) {
            for (let j = 0.5; j < 100; ++j)
                worst = Math.max(worst, difference(sampleReadout(series, [i / 150, j / 100]), sampleReadout(grid, [i / 150, j / 100])));
        }
        return worst;
    };
    const coarse = await apart("128"), fine = await apart("512");
    // The grid's solve is in single precision, whose noise at 512 is from 0.0007 to 0.002 here, as the box's size and so
    // the grid's rows change. Coarser than that, at 128, it's 0.003 off. With stops nearer an edge or each other the
    // noise is up to 0.014, and can be more than the coarse grid is off.
    t.below(fine, 0.003, "at 512 texels, the worst difference from the series");
    t.below(fine, coarse, `and less than at 128 (${coarse.toFixed(5)})`);
    await sleep(300);
    t.ok(/At most [\d.e-]+ from the biharmonic series/.test(views[box("biharmonic")].numbers.textContent), "the grid's numbers say how far it is from the series");
    set("stopSize", "disc");
    t.above(await apart("512"), 4 * fine, "with discs it's a different gradient");
});

test("a stop outside the box counts as where the box's mirrors show it", async t => {
    await preset("Four stops");
    state.stops[2].p = [0.25, 0.3];
    const inside = seriesHere();
    state.stops[1].p = [2 - state.stops[1].p[0], state.stops[1].p[1]];
    state.stops[2].p = [0.25, -0.3];
    changed();
    const outside = seriesHere();
    t.equal(outside.series.moved.join(), "false,true,true,false", "which stops the mirrors moved");
    t.below(difference(inside.table, outside.table), 1e-6, "the worst difference between the two tables");
    const { points } = gradientData("series");
    t.below(Math.abs(points[8 + 4] - (2 - state.stops[1].p[0])), 1e-9, "the renderer marks the stop where the mirrors show it");
    // With open edges the series' box is twice the size, and takes the stops in where they are.
    set("edges", "open");
    const open = seriesHere();
    t.equal(open.series.size.join(), "3,2", "the series' box with open edges, in units of the box's shorter side");
    t.equal(open.series.moved.join(), "false,false,false,false", "and no stop is moved");
    await sleep(500);
    t.equal(views[SERIES].renderer.gradient.window.join(), "0.25,0.25,0.5,0.5", "the box is the middle of the series' box");
    t.ok(!gpuError, `open edges gave a WebGPU error: ${gpuError}`);
});

test("one stop, two stops, and stops in the same place", async t => {
    set("space", "srgb");
    set("numbers", true);
    state.stops = [{ p: [0.3, 0.4], color: "#ff8000", spread: 0 }];
    let readout = await grab(SERIES);
    t.below(Math.max(...[0, 1, 2, 3].map(k => Math.abs(sampleReadout(readout, [0.8, 0.1])[k] - [1, 128 / 255, 0, 1][k]))), 1e-6, "one stop's color fills the box");
    state.stops = [{ p: [0.3, 0.5], color: "#000000", spread: 0 }, { p: [0.7, 0.5], color: "#ffffff", spread: 0 }];
    readout = await grab(SERIES);
    t.below(Math.abs(sampleReadout(readout, [0.5, 0.5])[0] - 0.5), 0.01, "between two stops, half way");
    const [low, high] = range(readout);
    t.ok(low > -0.5 && high < 1.5, `two stops stay bounded (${low.toFixed(3)} to ${high.toFixed(3)})`);
    state.stops = [{ p: [0.3, 0.4], color: "#ff0000", spread: 0 }, { p: [0.7, 0.6], color: "#0000ff", spread: 0 }, { p: [0.3, 0.4], color: "#00ff00", spread: 0 }];
    readout = await grab(SERIES);
    const at = sampleReadout(readout, [0.3, 0.4]);
    t.below(Math.hypot(at[0], at[1] - 1, at[2]), 0.02, "the last of two stops in one place is used");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the series' own views, numbers and shares", async t => {
    await preset("Scattered sunset");
    selection = 2;
    set("numbers", true);
    set("view", "partial");
    set("cut", "4");
    await sleep(400);
    t.ok(shown("cutRow") && !shown("waveRow"), "adding up the cosines has its slider");
    t.equal(views[SERIES].renderer.gradient.series.cut, 4, "and the renderer adds up that many");
    await grab(SERIES);
    await sleep(300);
    t.ok(/The series, from 4 × 4 cosines of the table's 64 × 64/.test(views[SERIES].numbers.textContent), "which the numbers say");
    set("view", "seriesTerm");
    await sleep(400);
    t.equal(views[SERIES].renderer.gradient.series.weights.filter(weight => weight.some(v => v)).length, 1, "the selected stop's term has one stop's weights");
    set("view", "pull");
    await sleep(400);
    const pull = views[SERIES].influence.gradient.series;
    const pullTable = seriesTable(pull, 16);
    let furthest = 0;
    for (let i = 0; i <= 40; ++i) {
        for (let j = 0; j <= 40; ++j)
            furthest = Math.max(furthest, Math.abs(tableColor(pullTable, 16, 16, [i / 40, j / 40])[0]));
    }
    t.below(Math.abs(furthest - 1), 0.02, "a stop's pull is 1 from 0 where it's furthest");
    t.below(Math.abs(seriesTable(pull, 64)[0]), 1e-12, "and 0 on average");
    set("view", "table");
    await sleep(300);
    t.ok(shown("waveRow"), "the table shows which cosine is chosen");
    const count = state.stops.length;
    await pointer(SERIES).click(5.5 / 64, 3.5 / 64);
    t.equal(state.wave.join(), "5,3", "a click on a cell of the table chooses its cosine");
    t.equal(state.stops.length, count, "and adds no stop");
    set("view", "wave");
    await sleep(400);
    t.equal(views[SERIES].influence.gradient.series.single.join(), "5,3", "one cosine is the chosen one");
    set("waveAcross", "2");
    t.equal(state.wave.join(), "2,3", "or the one typed in");
    set("view", "mirror");
    await sleep(400);
    t.equal(views[SERIES].renderer.gradient.shown.join(), "-1,-1,3,3", "among its mirror images the box is the middle third");
    t.ok(views[SERIES].renderer.gradient.perPixel, "drawn at every pixel");
    await pointer(SERIES).click(0.5, 0.5);
    t.equal(state.stops.length, count, "where a click adds no stop");
    selection = null;
    changed();
    await sleep(300);
    t.ok($("view").querySelector('[value="pull"]').disabled && !$("view").querySelector('[value="table"]').disabled, "a stop's pull needs a selected stop, the table doesn't");
    set("view", "gradient");
    await grab(SERIES);
    await sleep(300);
    t.ok(/The series, from 64 × 64 cosines: cut off there, it's off the stops' colors by at most [\d.e-]+ at the stops/.test(views[SERIES].numbers.textContent), "the series' numbers");
    t.ok(/\nc\t.*\nw1\t.*\nw2\t/.test(views[SERIES].numbers.textContent), "with its constant and weights");
    const shares = EXTRA.sample(views[SERIES], state.stops[1].p)[0];
    t.equal(shares, "Each stop's share: 1: 0%, 2: 100%, 3: 0%, 4: 0%, 5: 0%, 6: 0%", "at a stop, the color is all that stop's");
    set("cosines", "16");
    await sleep(400);
    t.equal(views[SERIES].renderer.gradient.series.cosines, 16, "a smaller table");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the series drawn at every pixel is the one drawn from the grid", async t => {
    for (const [name, limit] of [["Four stops", 4], ["Scattered sunset", 4]]) {
        await preset(name);
        set("splineDrawing", "pixel");
        await sleep(600);
        t.ok(views[SERIES].renderer.gradient.perPixel, `${name}: the renderer draws at every pixel`);
        const pixel = await drawnPixels(views[SERIES].renderer);
        set("splineDrawing", "grid");
        await sleep(600);
        const grid = await drawnPixels(views[SERIES].renderer);
        t.ok(!gpuError, `${name}: ${gpuError}`);
        t.above(Math.max(...pixel.subarray(0, 4000)), 100, `${name}: something is drawn`);
        let apart = 0;
        for (let i = 0; i < pixel.length; ++i)
            apart += Math.abs(pixel[i] - grid[i]) > limit;
        t.below(apart / (pixel.length / 4), 1e-4, `${name}: the share of pixels more than ${limit} 8-bit steps apart`);
    }
});

test("a new stop takes the series' color there when the spline isn't shown", async t => {
    await preset("Four stops");
    state.models = ["series", "harmonic"];
    changed();
    await sleep(300);
    const before = seriesColorAt([0.3, 0.6]);
    await pointer(SERIES).click(0.5, 0.5);
    t.equal(state.stops.length, 5, "a stop is added");
    const after = seriesColorAt([0.3, 0.6]);
    t.below(Math.max(...before.map((v, k) => Math.abs(v - after[k]))), 0.01, "and the series elsewhere moves by");
});

test("with The box grows, the series takes a stop outside the box where it is", async t => {
    set("space", "srgb");
    set("numbers", true);
    await preset("Stops just outside the box");
    const mirrored = seriesHere();
    t.equal(mirrored.series.moved.filter(moved => moved).length, 2, "mirrored in, two stops are moved");
    set("outside", "grow");
    const grown = seriesHere();
    t.equal(grown.series.moved.filter(moved => moved).length, 0, "with a box that grows, none is");
    // The magenta stop is 4% past the right side and the green one 6% past the left: of a box 1.5 by 1.
    t.below(Math.abs(grown.series.size[0] - 1.5 * 1.1) + Math.abs(grown.series.size[1] - 1), 1e-9, "the series' box takes them in");
    t.below(Math.abs(grown.series.origin[0] - 0.09) + Math.abs(grown.series.origin[1]), 1e-9, "with the gradient box inside it");
    t.above(difference(mirrored.table, grown.table), 0.01, "and the gradient is another");
    const readout = await grab(SERIES);
    let worst = 0;
    for (let y = 3; y < readout.height; y += 7) {
        for (let x = 3; x < readout.width; x += 7) {
            const color = tableColor(grown.table, state.cosines, state.cosines, seriesFraction([(x + 0.5) / readout.width, (y + 0.5) / readout.height]));
            for (let k = 0; k < 4; ++k)
                worst = Math.max(worst, Math.abs(readout.values[4 * (y * readout.width + x) + k] - color[k]));
        }
    }
    t.below(worst, 1e-4, "the box is the grown series' table at each texel");
    await sleep(300);
    t.ok(/The series' box has grown to 110% × 100% of the box/.test(views[SERIES].numbers.textContent), "which the numbers say");
    set("splineDrawing", "pixel");
    await sleep(600);
    const pixel = await drawnPixels(views[SERIES].renderer);
    set("splineDrawing", "grid");
    await sleep(600);
    const grid = await drawnPixels(views[SERIES].renderer);
    let apart = 0;
    for (let i = 0; i < pixel.length; ++i)
        apart += Math.abs(pixel[i] - grid[i]) > 4;
    t.below(apart / (pixel.length / 4), 1e-3, "drawn at every pixel as from the grid: the share of pixels more than 4 8-bit steps apart");
    set("edges", "open");
    t.equal(seriesHere().series.size.join(), "3,2", "with open edges the bigger box already takes the stops in");
    await sleep(500);
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
