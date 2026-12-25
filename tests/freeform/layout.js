// The boxes' layout, the settings' help, and what the boxes say about themselves.

const figureOf = model => views[MODELS.indexOf(model)].figure;
const settingRow = id => $(id).closest(".row");

test("boxes are as many to a row as fit at 300 pixels, and the rest go on rows below", async t => {
    state.models = MODELS.slice();
    changed();
    await sleep(300);
    const boxes = views.map(view => view.stage.getBoundingClientRect()), across = new Set(boxes.map(box => Math.round(box.left))).size;
    const area = $("views").clientWidth;
    t.ok(boxes.every(box => box.width >= Math.min(300, area) - 1), `none is narrower (${Math.round(boxes[0].width)} in ${area})`);
    t.equal(across, Math.max(1, Math.floor((area + 56) / 356)), "as many across as fit");
    t.equal(new Set(boxes.map(box => Math.round(box.top))).size, Math.ceil(MODELS.length / across), "on as many rows as that takes");
});

test("a box's note and a setting's long help are behind info buttons, and go with their row", async t => {
    state.models = MODELS.slice();
    set("tension", 4);
    for (const model of MODELS) {
        const button = figureOf(model).querySelector("figcaption .info"), note = $(button.getAttribute("aria-controls"));
        t.ok(note.hidden && note.textContent.length > 40, `${model}: its note starts hidden`);
        button.click();
        t.ok(!note.hidden && button.getAttribute("aria-expanded") === "true", `${model}: and is shown by its button`);
        button.click();
    }
    const longest = Math.max(...[...document.querySelectorAll("aside .row[title]")].map(row => row.title.length));
    t.below(longest, 250, `no setting has a tooltip as long as its help was (${longest})`);
    const help = $("limitHelp");
    document.querySelector("[aria-controls=limitHelp]").click();
    t.ok(help.offsetHeight > 0, "a setting's help is shown under it");
    set("limit", "clamp");
    updateControls();
    const clamped = help.textContent;
    set("limit", "hull");
    updateControls();
    t.ok(/crease/.test(clamped) && /convex hull/.test(help.textContent) && !/crease/.test(help.textContent), "Past the stops says what the one chosen does");
    state.models = ["harmonic"];
    changed();
    updateControls();
    t.equal(help.offsetHeight, 0, "and it goes when its setting does");
});

test("pointing at a setting outlines the boxes it changes", async t => {
    state.models = MODELS.slice();
    set("splineDrawing", "pixel");
    set("tension", 0);
    await sleep(500);
    const outlined = id => {
        settingRow(id).dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
        const models = MODELS.filter(model => figureOf(model).classList.contains("affected")).join();
        settingRow(id).dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
        t.equal(document.querySelectorAll(".affected").length, 0, `${id}: none is once it leaves`);
        return models;
    };
    t.equal(outlined("limit"), "spline,series", "Past the stops");
    t.equal(outlined("tension"), "spline,series,bounded", "Tension");
    t.equal(outlined("stopSize"), "biharmonic,harmonic", "Grid stop size");
    t.equal(outlined("shadowFalloff"), "shadowed", "Falls away by");
    t.equal(outlined("splineDrawing"), "spline,series,average,shadowed,definition,standin,bounded", "Drawn");
    t.equal(outlined("resolution"), "biharmonic,harmonic", "Grid, with the formulas drawn at every pixel");
    set("splineDrawing", "grid");
    await sleep(500);
    t.equal(outlined("resolution"), MODELS.join(), "and drawn from the grid");
});

test("the points the solve added are drawn only when asked for, with or without the stops", async t => {
    state.models = ["definition"];
    await preset("Two stops close together");
    const overlay = figureOf("definition").querySelector(".overlay");
    const drawn = () => {
        updateControls();
        drawOverlay(views[MODELS.indexOf("definition")]);
        return overlay.getContext("2d").getImageData(0, 0, overlay.width, overlay.height).data.reduce((sum, v, i) => sum + (i % 4 === 3 && v > 0), 0);
    };
    set("showStops", false);
    t.equal(drawn(), 0, "with neither, nothing is");
    t.above(currentSpline("definition").within.added, 0, "though some are added");
    set("addedPoints", true);
    t.above(drawn(), 0, "asked for, they are, without the stops");
    t.ok(!$("addedPointsRow").hidden, "it's offered for the bounded spline");
    state.models = ["spline"];
    set("limit", "none");
    updateControls();
    t.ok($("addedPointsRow").hidden, "and not for the spline as it is");
    set("limit", "within");
    updateControls();
    t.ok(!$("addedPointsRow").hidden, "but for the spline solved within");
    const data = { stops: structuredClone(state.stops) };
    t.ok(acceptsState(data) && data.addedPoints === false, "a link from before has it off");
});

test("a box with no shares to show for the point under the pointer says why", async t => {
    state.models = MODELS.slice();
    await preset("Four stops");
    set("limit", "none");
    set("mix", true);
    const saying = () => {
        updateControls();
        return views.filter(view => !view.mixNote.hidden).map(view => view.model).join();
    };
    t.equal(saying(), "biharmonic,harmonic,definition", "the grids and the bounded spline");
    set("limit", "clamp");
    t.equal(saying(), "spline,series,biharmonic,harmonic,definition", "and the spline and the series, when they're limited");
    for (const view of views)
        t.equal(!!sharesAt(view.model, [0.4, 0.4]), view.mixNote.hidden, `${view.model}: it says so just when there are none`);
    set("mix", false);
    t.equal(saying(), "", "and nothing is said with it off");
});
