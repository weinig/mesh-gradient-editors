// MARK: - The comparison

// What's compared: stops that pull the models apart, each with what to look for.
const presetScene = (name, title, note) => {
    const { width, height, stops } = PRESETS.find(preset => preset.name === name).state;
    return { name: title, note, width, height, stops: structuredClone(stops) };
};
const SCENES = [
    presetScene("Four stops", "Four stops", "The plain case. Look at the corners past the stops, and for rings or points around them."),
    presetScene("Two stops close together", "Two stops close together", "Black and white side by side between two grays. Does the steep slope between them stay between them?"),
    {
        name: "A crowd and one alone", note: "Six blues close together against one orange and one green. Does the crowd win by its number?", width: 600, height: 400,
        stops: [
            stop(0.14, 0.38, "#1d4ed8"), stop(0.22, 0.3, "#2563eb"), stop(0.3, 0.38, "#1d4ed8"), stop(0.14, 0.56, "#3b82f6"), stop(0.24, 0.62, "#1e40af"), stop(0.31, 0.52, "#2563eb"),
            stop(0.8, 0.3, "#fb923c"), stop(0.72, 0.85, "#4ade80"),
        ],
    },
    presetScene("Stops in one corner", "Stops in one corner", "Most of the box is past every stop. What goes there?"),
    presetScene("Black and white stops", "Black and white stops", "Every stop is at an end of the range, so anything past one is out of gamut."),
    presetScene("Stops just outside the box", "Stops just outside the box", "Magenta is just past the right edge and green past the bottom of the left one, so neither is marked. Do they still count?"),
    presetScene("First light", "First light", "Twelve stops in rows. Do the rows run smoothly, or break into spots?"),
    presetScene("Pinwheel", "Pinwheel", "Forty stops: how each model holds up, and slows down, with many."),
];

// One stop in the middle of four, at each of these weights.
const WEIGHTS = [-4, -2, -1, 0, 1, 2, 4];
const WEIGHTED = 4;
const WEIGHT_ROWS = WEIGHTS.map(weight => ({
    name: weight ? `Weight ${weight > 0 ? "+" : "−"}${Math.abs(weight)}` : "No weight", weight, width: 600, height: 400,
    stops: [stop(0.15, 0.2, "#0f766e"), stop(0.85, 0.15, "#1d4ed8"), stop(0.12, 0.85, "#fbbf24"), stop(0.88, 0.82, "#7c3aed"), { ...stop(0.5, 0.5, "#ff2e88"), weight: weight || null }],
}));

// What happens as something moves, from 0 to 1: a stop, whether there is one, or the box. `figures` are those that say
// something about it: how fast a place's color changes, how much of the box changes at that step, and how much of it
// differs from the first to the last, or how much its colors do on average. A resized box is compared place for place as if stretched, so a gradient that
// only stretches with its box doesn't change.
const between = (a, b, t) => a + (b - a) * t;
const MOTIONS = [
    {
        name: "A stop passes close by another", note: "White goes from left to right, just over a black stop in the middle. Does the rest of the picture stay calm as they pass?",
        figures: ["fastest", "stirs", "frame"],
        at: t => ({ width: 600, height: 400, stops: [stop(0.12, 0.2, "#0f766e"), stop(0.85, 0.15, "#1d4ed8"), stop(0.15, 0.85, "#fbbf24"), stop(0.88, 0.85, "#db2777"), stop(0.5, 0.5, "#000000"), stop(between(0.25, 0.75, t), 0.47, "#ffffff")] }),
    },
    {
        name: "A stop leaves the box", note: "Pink goes out past the right edge, and at the very end it's taken away. Does it let go smoothly, or does the picture jump when it's gone?",
        figures: ["fastest", "stirs", "gone", "frame"], leaves: true,
        at: t => ({ width: 600, height: 400, stops: [stop(0.15, 0.2, "#0f766e"), stop(0.8, 0.15, "#1d4ed8"), stop(0.15, 0.85, "#fbbf24"), stop(0.8, 0.85, "#7c3aed"), ...(t < 1 ? [stop(between(0.5, 1.5, t), 0.5, "#ff2e88")] : [])] }),
    },
    {
        name: "A stop is added", note: "Pink is added near the left edge. How far from it does the picture change?",
        figures: ["changes"], steps: 1,
        at: t => ({ width: 600, height: 400, stops: [stop(0.35, 0.15, "#0f766e"), stop(0.85, 0.15, "#1d4ed8"), stop(0.35, 0.85, "#fbbf24"), stop(0.85, 0.85, "#7c3aed"), ...(t < 1 ? [] : [stop(0.15, 0.5, "#ff2e88")])] }),
    },
    {
        name: "The box changes shape", note: "From three times as wide as it's tall to half as wide. Does the gradient stretch with the box, or rearrange itself?",
        figures: ["fastest", "drift", "frame"],
        at: t => ({ width: Math.round(between(900, 200, t)), height: Math.round(between(300, 400, t)), stops: [stop(0.15, 0.2, "#0f766e"), stop(0.85, 0.15, "#1d4ed8"), stop(0.12, 0.85, "#fbbf24"), stop(0.88, 0.82, "#7c3aed"), stop(0.45, 0.55, "#ff2e88")] }),
    },
];
// How many steps a motion is measured in, which is a second of it at 60 frames a second, how many places across and
// down are compared, and how much a color changes before it's counted as having.
const MOTION_STEPS = 60, MOTION_ACROSS = 96, MOTION_DOWN = 64, CHANGE_LEAST = 0.02;

// How big a picture is drawn, on its longer side, and how much larger than its scene what's timed is.
const PICTURE_SIDE = 600, TIMED_SCALE = 2;
// How far past the stops' colors counts as past them: less can't be seen.
const PAST_LEAST = 0.01;

const names = Object.fromEntries(views.map(view => [view.model, view.figure.querySelector("figcaption b").textContent]));
const cells = [], motionCells = [], worstFigures = {};
let sheetDone = false;

// The editor's state for one scene and model.
function sheetState(scene, model) {
    const { width, height, stops } = scene;
    return { ...presetState(DEFAULT_PRESET), space: "oklab", width, height, stops: structuredClone(stops), models: [model] };
}

// The page's own part of the shared code: nothing here follows a change to the state, but the pictures drawn below.
render = () => {};
writeHash = () => {};
// The editor's keys act on its state, which isn't shown.
addEventListener("keydown", event => event.stopImmediatePropagation(), true);

function element(name, properties = {}, ...children) {
    const made = Object.assign(document.createElement(name), properties);
    made.append(...children);
    return made;
}

const stopMarks = stops => stops.map(({ p: [x, y], color }) => {
    const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const [name, value] of Object.entries({ cx: `${x * 100}%`, cy: `${y * 100}%`, r: 3, fill: swatchColor(color) }))
        circle.setAttribute(name, value);
    return circle;
});

function addCell(row, scene, model) {
    const figures = element("div", { className: "figures" }), picture = element("a", { className: "picture", target: "_blank", title: `Open in the editor: ${names[model]}` });
    const drawn = element("canvas", { className: "drawn" }), marks = element("canvas", { className: "pastMarks" });
    drawn.setAttribute("role", "img");
    drawn.setAttribute("aria-label", `${scene.name}, ${names[model]}`);
    picture.style.aspectRatio = `${scene.width} / ${scene.height}`;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.append(...stopMarks(scene.stops));
    picture.append(drawn, marks, svg);
    state = sheetState(scene, model);
    picture.href = `freeform-gradient-editor.html#${encodeState()}`;
    const figure = element("div", { className: "sheetCell" }, picture, figures);
    figure.dataset.model = model;
    row.append(figure);
    cells.push({ scene, model, figure, drawn, marks, figures, past: null, covers: null, solved: null, solve: null, draw: null });
}

// A motion's row, with a slider and a button to play it. Its pictures are drawn straight to their canvases.
function addMotion(motion, rows) {
    const steps = motion.steps ?? MOTION_STEPS * 4, row = element("div", { className: "sheetRow" });
    const slider = element("input", { type: "range", min: 0, max: steps, value: 0, ariaLabel: motion.name }), play = element("button", { textContent: "Play" });
    const box = element("input", { type: "checkbox" });
    box.addEventListener("change", () => moveTo(motion, Number(box.checked)));
    Object.assign(motion, { slider, play, box, t: 0, playing: null });
    slider.addEventListener("input", () => {
        stopPlaying(motion);
        moveTo(motion, slider.value / steps);
    });
    play.addEventListener("click", () => motion.playing === null ? startPlaying(motion, steps) : stopPlaying(motion));
    rows.append(element("div", { className: "motionControls" }, ...(motion.steps === 1 ? [element("label", {}, box, " Add it")] : [play, slider])), row);
    for (const model of MODELS) {
        const figures = element("div", { className: "figures" }), picture = element("a", { className: "picture", target: "_blank", title: `Open in the editor: ${names[model]}` });
        const drawn = element("canvas", { className: "drawn" }), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        drawn.setAttribute("role", "img");
        drawn.setAttribute("aria-label", `${motion.name}, ${names[model]}`);
        svg.setAttribute("aria-hidden", "true");
        picture.append(drawn, svg);
        const figure = element("div", { className: "sheetCell motionCell" }, picture, figures);
        figure.dataset.model = model;
        row.append(figure);
        const cell = { motion, model, figure, picture, drawn, svg, figures, fastest: null, stirs: null, gone: null, changes: null, drift: null, frame: null };
        motionCells.push(cell);
        showMotionFigures(cell);
    }
}

const FIGURE_NAMES = { fastest: "Fastest", stirs: "Stirs", gone: "Let go", changes: "Changes", drift: "Drift", frame: "Frame" };
function showMotionFigures(cell) {
    cell.figures.replaceChildren(...cell.motion.figures.flatMap(key => figureLine(FIGURE_NAMES[key], cell[key] === null ? "…" : key === "frame" ? timeText(cell[key]) : ["fastest", "gone", "drift"].includes(key) ? cell[key].toFixed(2) : `${Math.round(cell[key] * 100)}%`)));
}

function layOut() {
    const heading = element("div", { className: "sheetRow names" }, ...MODELS.map(model => {
        const name = element("div", { textContent: names[model] });
        name.dataset.model = model;
        return name;
    }));
    const about = (name, note) => element("div", { className: "sheetScene" }, element("h2", { textContent: name }), ...(note ? [element("p", { className: "note", textContent: note })] : []));
    const rows = $("sheetRows");
    rows.append(heading);
    const add = scene => {
        const row = element("div", { className: "sheetRow" });
        for (const model of MODELS)
            addCell(row, scene, model);
        rows.append(row);
    };
    rows.append(about("The worst of each", "Over every scene and motion below, and what the middle stop covers from the least weight to the most."), element("div", { className: "sheetRow" }, ...MODELS.map(model => {
        const cell = element("div", { className: "sheetCell" }, worstFigures[model] = element("div", { className: "figures" }));
        cell.dataset.model = model;
        return cell;
    })));
    for (const scene of SCENES) {
        rows.append(about(`${scene.name}, ${scene.width} × ${scene.height}`, scene.note));
        add(scene);
    }
    const moving = about("As things move", "Drag a slider, or press Play. Hiding models makes the rest play more smoothly.");
    moving.id = "motion";
    rows.append(moving);
    for (const motion of MOTIONS) {
        rows.append(about(motion.name, motion.note));
        addMotion(motion, rows);
    }
    const weighing = about("One stop's weight", "Pink in the middle of four, at weights from −4 to +4. A working weight should give it steadily more of the box, with nothing past the stops' colors.");
    weighing.id = "weights";
    rows.append(weighing);
    for (const scene of WEIGHT_ROWS) {
        rows.append(about(scene.name));
        add(scene);
    }
    for (const model of MODELS) {
        const box = element("input", { type: "checkbox", checked: true });
        box.dataset.model = model;
        box.addEventListener("change", showModels);
        $("shownModels").append(element("label", {}, box, ` ${names[model]}`));
    }
}

function showModels() {
    const shown = new Set([...$("shownModels").querySelectorAll("input:checked")].map(box => box.dataset.model));
    for (const each of $("sheetRows").querySelectorAll("[data-model]"))
        each.hidden = !shown.has(each.dataset.model);
    $("comparison").style.setProperty("--models", Math.max(1, shown.size));
    // Those that were hidden haven't followed.
    MOTIONS.forEach(motion => motion.waits = true);
    drawWaiting();
}

const timeText = ms => ms === null ? "…" : ms < 0.1 ? "under 0.1 ms" : ms < 10 ? `${ms.toFixed(1)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
const pastText = past => past === null ? "…" : past > PAST_LEAST ? past.toFixed(2) : "0";
const coversText = covers => covers === null ? "…" : `${Math.round(covers * 100)}%`;
const figureLine = (name, text, over = false) => [element("span", { textContent: name }), element("b", { textContent: text, className: over ? "over" : "" })];

function showFigures(cell) {
    const { scene, past, covers, solve, draw } = cell;
    cell.figures.replaceChildren(
        ...figureLine("Past", pastText(past), past > PAST_LEAST),
        ...("weight" in scene ? figureLine("Covers", coversText(covers)) : [...figureLine("Solve", timeText(solve)), ...figureLine("Draw", timeText(draw))]));
    showWorst(cell.model);
}

// The model's worst of each, once they're all in, and what the least and the most weight cover.
function showWorst(model) {
    const own = cells.filter(cell => cell.model === model);
    const worst = (key, list) => list.length && list.every(cell => cell[key] !== null) ? Math.max(...list.map(cell => cell[key])) : null;
    const scenes = own.filter(cell => !("weight" in cell.scene)), weighted = own.filter(cell => "weight" in cell.scene);
    const moved = key => worst(key, motionCells.filter(cell => cell.model === model && cell.motion.figures.includes(key)));
    const pastWorst = worst("past", own), fastest = moved("fastest"), covered = weight => coversText(weighted.find(cell => cell.scene.weight === weight)?.covers ?? null);
    worstFigures[model].replaceChildren(
        ...figureLine("Past", pastText(pastWorst), pastWorst > PAST_LEAST),
        ...figureLine("Solve", timeText(worst("solve", scenes))), ...figureLine("Draw", timeText(worst("draw", scenes))),
        ...figureLine("Fastest", fastest === null ? "…" : fastest.toFixed(2)), ...figureLine("Frame", timeText(moved("frame"))),
        ...figureLine("Covers", `${covered(WEIGHTS[0])} to ${covered(WEIGHTS.at(-1))}`));
}

// MARK: - Drawing and measuring

// What the models keep from one gradient to the next, let go, so that the next is worked out from the start.
function forget() {
    fittedSpline = fittedDefinition = fittedSeries = seriesPulls = boundedSolve = within = fittedRounds = null;
}

// Solves the bounded biharmonic to the end, letting the page go on in between, and returns how many milliseconds of
// work that took: seconds, with many stops.
async function solveBounded() {
    let took = 0;
    forget();
    do {
        const start = performance.now();
        while (!boundedShares(true).settled && performance.now() - start < 60) { }
        took += performance.now() - start;
        await new Promise(resolve => setTimeout(resolve));
    } while (!boundedSolve.settled);
    return took;
}

// The gradient as the renderer takes it.
function sheetGradient(model) {
    const data = pointGradient(model);
    return { ...windowed(data), gamutMapping: state.gamutMapping === "map" ? 1 : 0, edgeStrips: state.edgeStrips, naturalEdges: naturalEdges() };
}

const sheetFormat = () => navigator.gpu.getPreferredCanvasFormat();
const target = (width, height) => device.createTexture({ size: [width, height], format: sheetFormat(), usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });

function solveNow(renderer, width, height) {
    renderer.prepare(width, height);
    const encoder = device.createCommandEncoder();
    renderer.encodeSolve(encoder);
    renderer.solvedSize = [width, height];
    device.queue.submit([encoder.finish()]);
}

// Draws a cell's picture, and measures its colors.
async function drawCell(cell) {
    const { scene, model } = cell, { renderer } = views.find(view => view.model === model);
    state = sheetState(scene, model);
    if (model === "bounded")
        cell.solved = await solveBounded();
    else
        forget();
    const scale = PICTURE_SIDE / Math.max(scene.width, scene.height), width = Math.round(scene.width * scale), height = Math.round(scene.height * scale);
    renderer.setGradient(sheetGradient(model));
    solveNow(renderer, width, height);
    const texture = target(width, height), stride = Math.ceil(width * 4 / 256) * 256;
    const read = device.createBuffer({ size: stride * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = device.createCommandEncoder();
    renderer.encode(encoder, texture.createView(), width, height);
    encoder.copyTextureToBuffer({ texture }, { buffer: read, bytesPerRow: stride }, [width, height]);
    device.queue.submit([encoder.finish()]);
    const colors = stopColors(), from = { solveSpace: state.space, solveWindow: viewWindow() };
    await Promise.all([read.mapAsync(GPUMapMode.READ), readBack(from, renderer, 0)]);
    const bytes = new Uint8Array(read.getMappedRange()), image = new ImageData(width, height), [red, blue] = sheetFormat().startsWith("bgra") ? [2, 0] : [0, 2];
    for (let y = 0; y < height; ++y) {
        for (let x = 0; x < width; ++x) {
            const at = y * stride + x * 4, to = (y * width + x) * 4, alpha = bytes[at + 3];
            [red, 1, blue].forEach((k, i) => image.data[to + i] = alpha ? Math.round(bytes[at + k] * 255 / alpha) : 0);
            image.data[to + 3] = alpha;
        }
    }
    read.destroy();
    texture.destroy();
    Object.assign(cell.drawn, { width, height });
    cell.drawn.getContext("2d").putImageData(image, 0, 0);
    measureColors(cell, from.readout, colors);
    showFigures(cell);
}

// How far the colors go past the stops', marked where they do, and how much of the box is nearest the weighted stop's.
function measureColors(cell, { width, height, values }, colors) {
    const low = [0, 1, 2, 3].map(k => Math.min(...colors.map(color => color[k]))), high = [0, 1, 2, 3].map(k => Math.max(...colors.map(color => color[k])));
    const marks = new ImageData(width, height);
    let past = 0, covered = 0;
    for (let i = 0; i < width * height; ++i) {
        let most = 0;
        for (let k = 0; k < 4; ++k)
            most = Math.max(most, low[k] - values[i * 4 + k], values[i * 4 + k] - high[k]);
        past = Math.max(past, most);
        // Diagonal stripes, so the colors still show between them.
        if (most > PAST_LEAST && (i % width + Math.floor(i / width)) % 12 < 5)
            marks.data.set([255, 0, 200, 255], i * 4);
        const apart = colors.map(color => color.reduce((sum, v, k) => sum + (v - values[i * 4 + k]) ** 2, 0));
        covered += colors.length > WEIGHTED && apart[WEIGHTED] === Math.min(...apart);
    }
    Object.assign(cell.marks, { width, height });
    cell.marks.getContext("2d").putImageData(marks, 0, 0);
    cell.past = past;
    cell.covers = covered / (width * height);
}

// Milliseconds for one `run`, from as many as take long enough for the clock, which can tick in whole ones.
const TIMED_MOST = 16384;
async function timed(run, finish = () => {}) {
    await finish();
    let count = 1;
    for (;;) {
        const start = performance.now();
        for (let i = 0; i < count; ++i)
            run();
        await finish();
        const took = performance.now() - start;
        if (took >= 30 || count >= TIMED_MOST)
            return took / count;
        count = Math.min(TIMED_MOST, Math.max(count * 2, Math.ceil(count * 40 / Math.max(took, 1))));
    }
}

// Times working a cell's gradient out and drawing it. A grid is solved on the GPU, and so is a series that weights
// shift; the other formulas have only their few numbers to work out, and the GPU works out each pixel as it draws.
async function timeCell(cell) {
    const { scene, model } = cell, { renderer } = views.find(view => view.model === model);
    state = sheetState(scene, model);
    const width = scene.width * TIMED_SCALE, height = scene.height * TIMED_SCALE, finish = () => device.queue.onSubmittedWorkDone();
    let data, work;
    if (model === "bounded") {
        // Solved once when it was drawn, which is enough to time it by.
        work = cell.solved ?? await solveBounded();
        cell.solved = null;
        // Any table takes as long to draw as the finished one.
        data = sheetGradient(model);
    } else {
        work = await timed(() => {
            forget();
            data = sheetGradient(model);
        });
    }
    renderer.setGradient(data);
    solveNow(renderer, width, height);
    const solve = data.perPixel ? 0 : await timed(() => solveNow(renderer, width, height), finish);
    const texture = target(width, height), view = texture.createView();
    cell.draw = await timed(() => {
        const encoder = device.createCommandEncoder();
        renderer.encode(encoder, view, width, height);
        device.queue.submit([encoder.finish()]);
    }, finish);
    cell.solve = work + solve;
    texture.destroy();
    showFigures(cell);
}

// MARK: - Motion

// Draws a motion's shown models as it is now. A picture being drawn or timed has the renderers and the state to itself
// until it's done, so meanwhile a motion waits its turn. Measuring a motion sets both again after each wait, so others
// can be drawn then, but for the bounded biharmonic while its own solve is going on from one step to the next.
let measuring = null, waitingFrame = null;
const canDraw = cell => !measuring || ("motion" in measuring && !(cell.model === "bounded" && measuring.model === "bounded"));
function moveTo(motion, t) {
    motion.t = t;
    motion.waits = true;
    drawSoon();
}

function drawSoon() {
    waitingFrame ??= requestAnimationFrame(() => {
        waitingFrame = null;
        drawWaiting();
    });
}

function drawWaiting() {
    if (!views[0].renderer)
        return;
    for (const motion of MOTIONS.filter(motion => motion.waits)) {
        motion.waits = false;
        for (const cell of motionCells.filter(cell => cell.motion === motion))
            cell.waits = true;
    }
    for (const cell of motionCells.filter(cell => cell.waits && !cell.figure.hidden && canDraw(cell))) {
        cell.waits = false;
        drawMotion(cell);
    }
}

function motionScene({ motion, model }, t) {
    return sheetState({ ...motion.at(t) }, model);
}

function drawMotion(cell) {
    const { motion, model, drawn, svg, picture } = cell, { renderer } = views.find(view => view.model === model);
    state = motionScene(cell, motion.t);
    // The box is as large as fits in its cell, which is as tall for each of them.
    const scale = Math.min(PICTURE_SIDE / state.width, 400 / state.height), width = Math.round(state.width * scale), height = Math.round(state.height * scale);
    if (drawn.width !== width || drawn.height !== height)
        Object.assign(drawn, { width, height });
    if (!cell.context) {
        cell.context = drawn.getContext("webgpu");
        cell.context.configure({ device, format: sheetFormat(), alphaMode: "premultiplied" });
    }
    Object.assign(picture.style, { width: `${width / PICTURE_SIDE * 100}%`, aspectRatio: `${width} / ${height}` });
    // It goes on from what it had for a moment each time, and until it settles.
    if (model === "bounded" && !boundedShares(true).settled) {
        cell.waits = true;
        drawSoon();
    }
    renderer.setGradient(sheetGradient(model));
    solveNow(renderer, width, height);
    const encoder = device.createCommandEncoder();
    renderer.encode(encoder, cell.context.getCurrentTexture().createView(), width, height);
    device.queue.submit([encoder.finish()]);
    svg.replaceChildren(...stopMarks(state.stops));
    picture.href = `freeform-gradient-editor.html#${encodeState()}`;
}

// There and back, four seconds each way.
function startPlaying(motion, steps) {
    const start = performance.now() - motion.t * 4000;
    motion.play.textContent = "Pause";
    const go = now => {
        const t = Math.max(0, now - start) / 4000 % 2;
        moveTo(motion, t > 1 ? 2 - t : t);
        motion.slider.value = motion.t * steps;
        motion.playing = requestAnimationFrame(go);
    };
    motion.playing = requestAnimationFrame(go);
}

function stopPlaying(motion) {
    cancelAnimationFrame(motion.playing);
    motion.playing = null;
    motion.play.textContent = "Play";
}

// Solves a motion's gradient at a moment, and returns a promise in a list, for its colors at the same places of the box
// whatever its shape. So the next can be solved while these are on their way.
async function motionColors(cell, t) {
    const { model } = cell, { renderer } = views.find(view => view.model === model);
    state = motionScene(cell, t);
    if (model === "bounded") {
        for (let settled = false, i = 0; !settled; ++i) {
            if (i % 8 === 7) {
                await new Promise(resolve => setTimeout(resolve));
                state = motionScene(cell, t);
            }
            const start = performance.now();
            settled = boundedShares(true).settled;
            cell.solving += performance.now() - start;
        }
    }
    renderer.setGradient(sheetGradient(model));
    solveNow(renderer, state.width, state.height);
    const from = { solveSpace: state.space, solveWindow: viewWindow() };
    return [readBack(from, renderer, 0).then(() => evenColors(from.readout))];
}

function evenColors({ width, height, values }) {
    const colors = new Float32Array(MOTION_ACROSS * MOTION_DOWN * 4);
    for (let j = 0; j < MOTION_DOWN; ++j) {
        for (let i = 0; i < MOTION_ACROSS; ++i) {
            const x = clamp((i + 0.5) / MOTION_ACROSS * width - 0.5, 0, width - 1), y = clamp((j + 0.5) / MOTION_DOWN * height - 0.5, 0, height - 1);
            const x0 = Math.min(Math.floor(x), width - 2), y0 = Math.min(Math.floor(y), height - 2), a = x - x0, b = y - y0;
            for (let k = 0; k < 4; ++k) {
                const value = (dx, dy) => values[((y0 + dy) * width + x0 + dx) * 4 + k];
                colors[(j * MOTION_ACROSS + i) * 4 + k] = (1 - b) * ((1 - a) * value(0, 0) + a * value(1, 0)) + b * ((1 - a) * value(0, 1) + a * value(1, 1));
            }
        }
    }
    return colors;
}

// The most any place's color changes from one to the other, the average, and the share of places that change enough to
// see.
function colorChange(a, b) {
    let most = 0, changed = 0, sum = 0;
    for (let i = 0; i < a.length; i += 4) {
        const apart = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2], a[i + 3] - b[i + 3]);
        most = Math.max(most, apart);
        sum += apart;
        changed += apart > CHANGE_LEAST;
    }
    return { most, changed: changed / (a.length / 4), mean: sum / (a.length / 4) };
}

async function measureMotion(cell) {
    const { motion } = cell, steps = motion.steps ?? MOTION_STEPS;
    cell.solving = 0;
    const first = await (await motionColors(cell, 0))[0];
    cell.solving = 0;
    let last = first, coming = [], fastest = { most: 0, changed: 0 };
    cell.steps = [];
    for (let i = 1; i <= steps; ++i) {
        // A few at a time: each waits on the GPU for much longer than it takes.
        if (!coming.length) {
            for (let j = i; j <= steps && coming.length < 8; ++j)
                coming.push(...await motionColors(cell, j / steps));
        }
        const colors = await coming.shift(), change = colorChange(last, colors);
        cell.steps.push(change.most);
        // Being taken away is a figure of its own.
        if (motion.leaves && i === steps)
            cell.gone = change.most;
        else if (change.most > fastest.most)
            fastest = change;
        last = colors;
    }
    cell.fastest = fastest.most;
    cell.stirs = fastest.changed;
    const whole = colorChange(first, last);
    cell.changes = whole.changed;
    cell.drift = whole.mean;
    // The bounded biharmonic's solve takes so much longer than drawing it that it's all that counts, and it's been timed.
    if (motion.figures.includes("frame"))
        cell.frame = cell.model === "bounded" ? cell.solving / steps : await timeMotion(cell);
    showMotionFigures(cell);
    showWorst(cell.model);
}

// How long a frame of a motion takes, as large as the others are timed, going on from the frame before as a page would.
async function timeMotion(cell) {
    const { model } = cell, { renderer } = views.find(view => view.model === model), finish = () => device.queue.onSubmittedWorkDone();
    let texture = null;
    await (await motionColors(cell, 0))[0];
    await finish();
    const start = performance.now();
    for (let i = 1; i < MOTION_STEPS; ++i) {
        state = motionScene(cell, i / MOTION_STEPS);
        const width = state.width * TIMED_SCALE, height = state.height * TIMED_SCALE;
        if (texture?.width !== width || texture.height !== height) {
            texture?.destroy();
            texture = target(width, height);
        }
        renderer.setGradient(sheetGradient(model));
        solveNow(renderer, width, height);
        const encoder = device.createCommandEncoder();
        renderer.encode(encoder, texture.createView(), width, height);
        device.queue.submit([encoder.finish()]);
    }
    await finish();
    texture.destroy();
    return (performance.now() - start) / (MOTION_STEPS - 1);
}

// Goes through `list` a cell at a time, with the page free to follow in between.
async function each(list, doing, run) {
    for (const [i, cell] of list.entries()) {
        $("progress").textContent = `${doing} ${i + 1} of ${list.length}…`;
        measuring = null;
        drawWaiting();
        await new Promise(resolve => setTimeout(resolve));
        measuring = cell;
        await run(cell);
        if (gpuError)
            throw new Error(gpuError);
    }
    $("progress").textContent = "";
    measuring = null;
    drawWaiting();
}

async function timeAll() {
    $("timeAgain").disabled = true;
    const list = cells.filter(cell => !("weight" in cell.scene));
    for (const cell of list) {
        cell.solve = cell.draw = null;
        showFigures(cell);
    }
    await each(list, "Timing", timeCell);
    $("timeAgain").disabled = false;
}

function failed(error) {
    $("progress").textContent = `Stopped: ${error.message}`;
    $("progress").className = "error";
    console.error(error);
}

for (const [id, name] of [["markStops", "marksStops"], ["markPast", "marksPast"]]) {
    const mark = () => $("comparison").classList.toggle(name, $(id).checked);
    $(id).addEventListener("change", mark);
    mark();
}
$("timeAgain").addEventListener("click", () => timeAll().catch(failed));

for (const view of views)
    view.figure.hidden = true;
state = presetState(DEFAULT_PRESET);
layOut();
cells.forEach(showFigures);
showModels();
setUpGPU().then(async () => {
    // The bounded biharmonic last, since it's slow to solve.
    const inTurn = list => [...list.filter(cell => cell.model !== "bounded"), ...list.filter(cell => cell.model === "bounded")];
    await each(inTurn(cells), "Drawing", drawCell);
    const isSlow = cell => cell.model === "bounded";
    await each(motionCells.filter(cell => !isSlow(cell)), "Moving", measureMotion);
    await timeAll();
    $("timeAgain").disabled = true;
    await each(motionCells.filter(isSlow), "Moving", measureMotion);
    $("timeAgain").disabled = false;
    sheetDone = true;
}).catch(failed);
