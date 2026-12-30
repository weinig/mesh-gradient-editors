// The models side by side: one long drawing and timing of every picture, which every case waits for.

async function finished() {
    for (let tries = 0; tries < 6000 && !sheetDone; ++tries) {
        if ($("progress").className === "error")
            throw new Error($("progress").textContent);
        await sleep(100);
    }
    if (!sheetDone)
        throw new Error(`never finished, at: ${$("progress").textContent}`);
}
const label = cell => `${cell.scene.name}, ${cell.model}`;

test("every scene is drawn by every model, with its stops' colors at its stops", async t => {
    await finished();
    t.equal(cells.length, (SCENES.length + WEIGHT_ROWS.length) * MODELS.length, "a picture for each scene and model");
    for (const cell of cells) {
        const { width, height } = cell.drawn;
        t.equal(Math.max(width, height), PICTURE_SIDE, `${label(cell)}: its longer side`);
        // The harmonic model and a light stop come to a point at a stop, which a pixel beside it has left already.
        if (cell.model === "harmonic" || cell.scene.weight < 0)
            continue;
        const context = cell.drawn.getContext("2d");
        let worst = 0;
        for (const { p: [x, y], color } of cell.scene.stops) {
            if (x < 0 || x >= 1 || y < 0 || y >= 1)
                continue;
            const drawn = context.getImageData(Math.floor(x * width), Math.floor(y * height), 1, 1).data, { rgb } = appearance(rendererColors([interpolationComponents(color)])[0], "oklab");
            rgb.forEach((v, k) => worst = Math.max(worst, Math.abs(drawn[k] / 255 - clamp(v, 0, 1))));
        }
        t.below(worst, 0.06, `${label(cell)}: the worst miss of a stop's color`);
    }
});

test("the models that can't go past the stops' colors don't, and the others are marked where they do", async t => {
    await finished();
    for (const cell of cells) {
        if (!["spline", "series", "biharmonic"].includes(cell.model))
            t.below(cell.past, PAST_LEAST, `${label(cell)}: how far past`);
        const { width, height } = cell.marks, { data } = cell.marks.getContext("2d").getImageData(0, 0, width, height);
        t.equal(data.some(v => v), cell.past > PAST_LEAST, `${label(cell)}: whether it's marked`);
    }
    const close = cells.find(cell => cell.model === "spline" && cell.scene.name === "Two stops close together");
    t.above(close.past, 5, "the spline past two close stops");
});

test("a stop covers more of the box the more it weighs, in every model", async t => {
    await finished();
    for (const model of MODELS) {
        const covers = WEIGHTS.map(weight => cells.find(cell => cell.model === model && cell.scene.weight === weight).covers);
        t.ok(covers.every((v, i) => !i || v >= covers[i - 1]), `${model}: ${covers.map(v => v.toFixed(3)).join(" ")}`);
        t.above(covers.at(-1) - covers[0], 0.2, `${model}: from the least weight to the most`);
    }
});

test("each picture is timed, and opens in the editor as it is here", async t => {
    await finished();
    for (const cell of cells) {
        if (!("weight" in cell.scene))
            t.ok(cell.solve > 0 && cell.draw > 0, `${label(cell)}: ${cell.solve} ms, ${cell.draw} ms`);
        const linked = decodeState(new URL(cell.drawn.parentElement.href).hash.slice(1));
        t.equal(JSON.stringify([linked.stops, linked.width, linked.height, linked.models, linked.space]), JSON.stringify([cell.scene.stops, cell.scene.width, cell.scene.height, [cell.model], "oklab"]), `${label(cell)}: its link`);
    }
});

test("hiding a model takes its column away and leaves the rest more room", async t => {
    await finished();
    const width = model => cells.find(cell => cell.model === model).figure.getBoundingClientRect().width;
    const before = width("spline"), box = document.querySelector('#shownModels input[data-model="harmonic"]');
    box.click();
    t.equal(width("harmonic"), 0, "the hidden model's picture");
    t.above(width("spline"), before + 1, "another's picture");
    t.equal([...document.querySelectorAll(".sheetRow.names > :not([hidden])")].length, MODELS.length - 1, "names left");
    box.click();
    t.equal(width("spline"), before, "put back");
});
