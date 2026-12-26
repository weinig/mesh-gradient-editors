// MARK: - The models' controls

// What each choice of Past the stops does, which its help says for the one chosen.
const LIMIT_HELP = {
    none: "Nothing is done: the colors are clipped or gamut mapped to draw them.",
    clamp: "Each of the color's components, in the space it's interpolated in, is held to the range of the stops' own, which leaves a level patch with a crease around it. A color inside the range isn't changed. It isn't part of the model: it's what a rule on top of it would do.",
    ease: "As Clamped, but each component bends as it nears the end of its range so that it gets there level, with no crease. What's near the end is moved toward it, over at most a quarter of the range and never as far as the next stop's component, so every stop keeps its color. It isn't part of the model: it's what a rule on top of it would do.",
    within: "The stops' range is part of the problem: the sheet is the one that bends least among those that never leave it. It lies level where it meets the range and leaves it smoothly, a stop added where the gradient already has its color changes next to nothing, and two stops brought together become one. The spline is its own sum with points added, each holding it at an end of the range: Points the solve added shows them. The series has no formula for it: it takes hundreds of steps, and its box is drawn again as it settles.",
    hull: "As Solved within, but the spline's color is kept within the convex hull of the stops' colors, where every color is a mix of the stops', and not each component within its range, which is a box with corners no stop is near. Two stops then make a gradient between two colors and nothing else, a color with alpha stays under its alpha, and it doesn't matter which axes the space has. The series is still kept within component by component.",
};

// Why a box shows no shares with How the point under the pointer is mixed on, or nothing if it shows them.
function noSharesNote(model) {
    if (model === "biharmonic" || model === "harmonic")
        return "No shares to show: the grid solves for the colors, not for each stop's share of them.";
    if (model === "definition")
        return "No shares to show: how much each stop counts depends on the stops' colors.";
    return (model === "spline" || model === "series") && state.limit !== "none" ? "No shares to show while Past the stops is set." : "";
}

// A setting whose help is too long for a tooltip has an info button that shows it under the setting, and only its
// first sentence as its tooltip. Edges' starts with one of its choices, so it has a tooltip of its own.
const LONGEST_TOOLTIP = 250;
$("edges").closest(".row").title += " Free: both at once, the bigger grid with nothing holding the surface at its sides, as Finch et al. have it. It takes in stops outside the box. The biharmonic series' edges are always mirrors: with Open or Free its box is the bigger one, and with Natural it's as with Mirrored.";
function infoButton(controls, label) {
    const button = document.createElement("button");
    button.className = "info";
    button.title = label;
    for (const [name, value] of [["aria-label", label], ["aria-controls", controls], ["aria-expanded", "false"]])
        button.setAttribute(name, value);
    return button;
}
for (const row of document.querySelectorAll("aside .row[title]")) {
    if (row.title.length < LONGEST_TOOLTIP && !("help" in row.dataset))
        continue;
    const control = row.querySelector("select, input"), help = document.createElement("div"), note = document.createElement("p");
    help.id = `${control.id}Help`;
    help.className = "help";
    help.hidden = true;
    note.className = "note";
    note.textContent = row.title;
    // Which models it's for goes with the help: beside the setting there isn't room for both.
    const models = row.querySelector(".note");
    if (models) {
        models.textContent = `For: ${models.textContent}.`;
        help.append(models);
    }
    help.append(note);
    row.title = control.id === "edges" ? "What happens at the box's sides." : /^.*?\.(?=\s|$)/.exec(row.title)[0];
    row.append(infoButton(help.id, `About ${row.querySelector("label").textContent.trim()}`));
    row.after(help);
}

// Under each box, its model's name, with its note behind an info button, and the line that says why it shows no shares.
for (const view of views) {
    const caption = view.figure.querySelector("figcaption"), note = caption.querySelector(".note");
    note.id = `${view.model}Caption`;
    note.hidden = true;
    note.before(infoButton(note.id, `About the ${caption.querySelector("b").textContent}`));
    view.mixNote = document.createElement("p");
    view.mixNote.className = "note mixNote";
    view.mixNote.hidden = true;
    caption.after(view.mixNote);
    // Under that, how the color at the point under the pointer comes about, where that can be drawn.
    view.workings = Object.assign(document.createElement("div"), { className: "workings", hidden: true });
    view.workings.append(document.createElement("canvas"), Object.assign(document.createElement("p"), { className: "note" }));
    view.mixNote.after(view.workings);
}

// The boxes a setting changes, by its control, which are outlined while the pointer is over the setting or the
// keyboard is in it. A formula's box only has a use for the grid when it's drawn from it.
const usesGrid = model => model === "biharmonic" || model === "harmonic";
const drawnFromGrid = model => usesGrid(model) || !views.find(view => view.model === model).renderer?.gradient?.perPixel;
const hasBox = model => model === "series" || model === "bounded";
const SETTING_MODELS = {
    splineDrawing: model => !usesGrid(model),
    cosines: hasBox,
    limit: model => model === "spline" || model === "series",
    seriesStops: model => takesDiscs(model),
    tension: model => takesDiscs(model),
    tensionIn: model => takesDiscs(model),
    outside: hasBox,
    power: model => model === "average",
    ...Object.fromEntries(Object.entries(MIX_OPTIONS).map(([name, option]) => [name, model => model === option.model])),
    resolution: drawnFromGrid,
    editing: drawnFromGrid,
    edges: model => usesGrid(model) || hasBox(model),
    stopSize: usesGrid,
};
const settingRows = new Map(Object.entries(SETTING_MODELS).map(([id, uses]) => [$(id).closest(".row"), uses]));
let pointedSetting = null, focusedSetting = null;
function updateAffected() {
    const row = [pointedSetting, focusedSetting].find(row => row && !row.hidden), uses = settingRows.get(row);
    for (const view of views)
        view.figure.classList.toggle("affected", !!uses && uses(view.model));
}
for (const row of settingRows.keys()) {
    row.addEventListener("pointerenter", event => {
        if (event.pointerType === "touch")
            return;
        pointedSetting = row;
        updateAffected();
    });
    row.addEventListener("pointerleave", () => {
        if (pointedSetting === row)
            pointedSetting = null;
        updateAffected();
    });
    row.addEventListener("focusin", event => {
        focusedSetting = event.target.matches(":focus-visible") ? row : null;
        updateAffected();
    });
    row.addEventListener("focusout", () => {
        focusedSetting = null;
        updateAffected();
    });
}

function updateModelControls() {
    $("splineDrawing").value = state.splineDrawing;
    const formulas = ["spline", "series", "average", "shadowed", "definition", "standin", "bounded"].some(model => state.models.includes(model));
    $("splineDrawingRow").hidden = !formulas;
    $("splineHeading").hidden = !formulas;
    $("power").value = String(state.power);
    $("powerRow").hidden = !state.models.includes("average");
    for (const [name, { model }] of Object.entries(MIX_OPTIONS)) {
        $(name).value = String(state[name]);
        $(`${name}Row`).hidden = !state.models.includes(model);
    }
    const boxed = state.models.includes("series") || state.models.includes("bounded"), grids = state.models.includes("biharmonic") || state.models.includes("harmonic");
    $("gridHeading").hidden = $("stopSizeRow").hidden = !grids;
    $("edges").closest(".row").hidden = !grids && !boxed;
    $("addedPoints").checked = state.addedPoints;
    $("addedPointsRow").hidden = !state.models.includes("definition") && !(state.models.includes("spline") && splineWithin());
    $("rule").checked = state.rule;
    $("ruleRow").hidden = !state.models.some(usesGrid);
    $("termsRow").hidden = state.view !== "terms";
    $("terms").max = String(state.stops.length);
    $("terms").value = String(shownTerms());
    $("termsValue").textContent = `${shownTerms()} of ${state.stops.length}`;
    $("playTerms").textContent = termsPlayer.playing ? "Stop" : "Play";
    $("roundRow").hidden = state.view !== "rounds";
    if (state.view === "rounds") {
        $("round").max = String(definitionRounds());
        $("round").value = String(shownRound());
        $("roundValue").textContent = `${shownRound()} of ${definitionRounds()}`;
        $("playRound").textContent = roundPlayer.playing ? "Stop" : "Play";
    }
    $("pushes").checked = state.pushes;
    $("pushesRow").hidden = !state.sheet || !state.models.some(model => isSpline(model) || model === "series");
    $("mix").checked = state.mix;
    for (const view of views) {
        const text = state.mix && state.stops.length && !seriesShows(view) ? noSharesNote(view.model) : "";
        view.mixNote.textContent = text;
        view.mixNote.hidden = !text;
    }
    $("mixRow").hidden = !state.models.some(model => model === "spline" || model === "series" || mixesByShares(model));
    $("settleRow").hidden = !state.models.includes("bounded");
    // A field says so when none of the models shown uses it.
    $("spreadNote").hidden = state.models.some(model => hasSpread({ model }));
    $("cosines").value = String(state.cosines);
    $("cosinesRow").hidden = !boxed;
    $("limit").value = state.limit;
    $("limitHelp").lastElementChild.textContent = LIMIT_HELP[state.limit];
    $("limitRow").hidden = !state.models.includes("spline") && !state.models.includes("series");
    $("outside").value = state.outside;
    $("outsideRow").hidden = !boxed;
    $("seriesStops").value = state.seriesStops;
    $("seriesStopsRow").hidden = !state.models.some(takesDiscs);
    $("tension").value = String(state.tension);
    $("tensionRow").hidden = !state.models.some(takesDiscs);
    $("tensionIn").value = state.tensionIn;
    $("tensionInRow").hidden = !state.models.some(takesDiscs) || !state.tension;
    $("cutRow").hidden = state.view !== "partial";
    $("cut").max = String(state.cosines);
    $("cut").value = String(Math.min(state.cut, state.cosines));
    $("cutValue").textContent = `${Math.min(state.cut, state.cosines)} × ${Math.min(state.cut, state.cosines)}`;
    $("playCut").textContent = cutPlaying ? "Stop" : "Play";
    $("waveRow").hidden = state.view !== "wave" && state.view !== "table";
    for (const [id, axis] of [["waveAcross", 0], ["waveDown", 1]]) {
        $(id).max = String(state.cosines - 1);
        if (document.activeElement !== $(id))
            $(id).value = String(Math.min(state.wave[axis], state.cosines - 1));
    }
    $("normalization").checked = state.normalization;
    $("normalizationRow").hidden = !state.models.includes("spline");
    // The note is the info button's to show, whether or not the normalization is drawn.
    if (state.models.includes("spline")) {
        const spline = currentSpline();
        let text = `The spline is fit after moving the stops so their center is at (0, 0), and scaling them so the farthest is at a distance of 1: here ${(spline.scale * 100).toFixed(1)}% of the box's shorter side. This doesn't change the result. It keeps the numbers in the solve a similar size.`;
        if (spline.line)
            text += " The stops are on a line, so the linear part is a + b·t along that line: nothing says how it should tilt across it.";
        else if (spline.centers.length === 1)
            text += " With one stop, the linear part is a constant, a.";
        if (spline.tension)
            text += " In tension the linear part is a alone, and the tension is scaled with the stops.";
        $("normalizationNote").textContent = text;
    }
    $("reach").checked = state.reach;
    $("reachRow").hidden = !state.models.includes("spline") || !state.tension;
    $("reachNote").textContent = "In tension a stop's term bends like a thin plate near the stop and spreads like a stretched skin far from it. The dashed circle around each stop is where one gives way to the other: 1 over its tension from the stop. "
        + (state.tensionIn === "nearest"
            ? `Each stop's tension is ${state.tension} over the distance to its nearest stop, the one the dotted line joins it to, so its circle is ${(100 / state.tension).toPrecision(2)}% of the way there. Bring two stops together and both circles shrink with them: the pair then colors less and less of the box, and the other stops' colors fill in.`
            : "With one tension every stop's circle is the same size, however near its neighbors are.");
    updateAffected();
}

$("splineDrawing").addEventListener("change", () => {
    state.splineDrawing = $("splineDrawing").value;
    changed();
});
$("power").addEventListener("change", () => {
    state.power = Number($("power").value);
    changed();
});
for (const name of Object.keys(MIX_OPTIONS)) {
    $(name).addEventListener("change", () => {
        state[name] = Number($(name).value);
        changed();
    });
}
$("mix").addEventListener("change", () => {
    state.mix = $("mix").checked;
    changed();
});
for (const view of views) {
    view.overlay.addEventListener("pointermove", event => {
        const rect = view.stage.getBoundingClientRect(), p = [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
        if (!(state.mix || state.rule) || p.some(v => v < 0 || v > 1))
            return;
        mixAt = p;
        scheduleRender();
    });
}
// Solves the bounded biharmonic's shares again from every stop having the same everywhere, slowly enough to watch.
$("settle").addEventListener("click", () => {
    boundedSolve = null;
    boundedSlowly = true;
    scheduleRender();
});
$("limit").addEventListener("change", () => {
    state.limit = $("limit").value;
    changed();
});
$("seriesStops").addEventListener("change", () => {
    state.seriesStops = $("seriesStops").value;
    changed();
});
$("tensionIn").addEventListener("change", () => {
    state.tensionIn = $("tensionIn").value;
    changed();
});
$("tension").addEventListener("change", () => {
    state.tension = Number($("tension").value);
    changed();
});
$("outside").addEventListener("change", () => {
    state.outside = $("outside").value;
    changed();
});
$("cosines").addEventListener("change", () => {
    state.cosines = Number($("cosines").value);
    changed();
});
// The series' own rows go under the view they're for, with the grid's.
$("levelRow").before($("cutRow"), $("waveRow"));
for (const [id, axis] of [["waveAcross", 0], ["waveDown", 1]]) {
    $(id).addEventListener("change", () => {
        const value = parseInt($(id).value, 10);
        if (Number.isFinite(value))
            state.wave[axis] = clamp(value, 0, state.cosines - 1);
        changed();
    });
}

// Playing the cosines adds one more each way eight times a second, from the constant alone to the whole table.
let cutPlaying = null;
function stopCutPlaying() {
    if (cutPlaying)
        cancelAnimationFrame(cutPlaying.frame);
    cutPlaying = null;
}
$("cut").addEventListener("input", () => {
    stopCutPlaying();
    state.cut = Number($("cut").value);
    changed();
});
$("playCut").addEventListener("click", () => {
    if (cutPlaying) {
        stopCutPlaying();
        updateControls();
        return;
    }
    cutPlaying = { start: performance.now(), frame: 0 };
    const tick = now => {
        const cut = clamp(1 + Math.floor((now - cutPlaying.start) / 125), 1, state.cosines);
        if (cut !== state.cut) {
            state.cut = cut;
            changed();
        }
        if (cut >= state.cosines || state.view !== "partial") {
            stopCutPlaying();
            updateControls();
        } else {
            cutPlaying.frame = requestAnimationFrame(tick);
        }
    };
    state.cut = 1;
    changed();
    cutPlaying.frame = requestAnimationFrame(tick);
});
// A slider that goes with a view, and the button that plays it: from `first`, one more every `every` milliseconds, up to
// the slider's end.
function player(id, view, first, every, last) {
    const button = $(`play${id[0].toUpperCase()}${id.slice(1)}`), own = { playing: null };
    const stop = () => {
        cancelAnimationFrame(own.playing?.frame);
        own.playing = null;
    };
    $(id).addEventListener("input", () => {
        stop();
        state[id] = Number($(id).value);
        changed();
    });
    button.addEventListener("click", () => {
        if (own.playing) {
            stop();
            updateControls();
            return;
        }
        const start = performance.now();
        const tick = now => {
            const at = clamp(first + Math.floor((now - start) / every), first, last());
            if (at !== state[id]) {
                state[id] = at;
                changed();
            }
            if (at >= last() || state.view !== view) {
                stop();
                updateControls();
            } else
                own.playing.frame = requestAnimationFrame(tick);
        };
        state[id] = first;
        changed();
        own.playing = { frame: requestAnimationFrame(tick) };
    });
    return own;
}
const termsPlayer = player("terms", "terms", 0, 700, () => state.stops.length);
const roundPlayer = player("round", "rounds", 1, 400, definitionRounds);
$("levelRow").before($("termsRow"), $("roundRow"));
$("rule").addEventListener("change", () => {
    state.rule = $("rule").checked;
    changed();
});
$("normalization").addEventListener("change", () => {
    state.normalization = $("normalization").checked;
    changed();
});
$("addedPoints").addEventListener("change", () => {
    state.addedPoints = $("addedPoints").checked;
    changed();
});
// It goes with 3D's own.
$("sheetRow").after($("pushesRow"));
$("pushes").addEventListener("change", () => {
    state.pushes = $("pushes").checked;
    changed();
});
$("reach").addEventListener("change", () => {
    state.reach = $("reach").checked;
    changed();
});
