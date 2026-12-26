__COMMON_HEAD__

// MARK: - State

// Stops hold colors at points. A stop's position is a fraction of the box, 0 to 1 across and down, and can be outside
// it; its spread is a percentage. Its weight is the optional number CSS has after a stop's position, any at all, null
// for none, which is 0.
let state = null;

const stop = (x, y, color, spread = 0) => ({ p: [x, y], color, spread, weight: null });

// A stop of each color in a ring around (cx, cy), going clockwise from the top. The radius is a fraction of the box,
// so the ring is round only in a square box.
function ring(cx, cy, r, colors) {
    return colors.map((color, i) => {
        const angle = -Math.PI / 2 + 2 * Math.PI * i / colors.length;
        return stop(cx + r * Math.cos(angle), cy + r * Math.sin(angle), color);
    });
}

const PRESETS = [
    {
        name: "Four stops",
        note: "Four stops, one toward each corner. The thin plate spline and the biharmonic model nearly agree between them. Out past them the spline keeps its slope, and the biharmonic model's is turned flat at the box's edges unless Edges is Natural. The harmonic model never leaves the stops' colors, but rings each one, and nor does the weighted average, which is flat at each.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.2, 0.25, "#ff5f6d"), stop(0.8, 0.22, "#ffc371"), stop(0.25, 0.78, "#2193b0"), stop(0.78, 0.75, "#6dd5ed")],
        },
    },
    {
        name: "Three stops",
        note: "With three stops the thin plate spline is a plane through them. Show the biharmonic grid, set Edges to Natural and Grid stop size to One texel, and it's the same plane.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.2, 0.25, "#f94144"), stop(0.8, 0.3, "#f9c74f"), stop(0.45, 0.8, "#277da1")],
        },
    },
    {
        name: "Six stops",
        note: "Six stops spread around the box. The thin plate spline overshoots a little between them, and the grid models less.",
        state: {
            width: 600, height: 400,
            stops: [
                stop(0.12, 0.2, "#264653"), stop(0.5, 0.12, "#2a9d8f"), stop(0.88, 0.25, "#e9c46a"),
                stop(0.15, 0.8, "#f4a261"), stop(0.55, 0.88, "#e76f51"), stop(0.9, 0.75, "#9b5de5"),
            ],
        },
    },
    {
        name: "Scattered sunset",
        note: "Six stops from dark blue through pink and orange to yellow, some near the box's edges, where the models differ most.",
        state: {
            width: 600, height: 400,
            stops: [
                stop(0.1, 0.08, "#1a1446"), stop(0.7, 0.12, "#5b2a86"), stop(0.3, 0.5, "#e0457b"),
                stop(0.8, 0.6, "#ff8a3d"), stop(0.45, 0.92, "#ffd166"), stop(0.95, 0.95, "#2e1760"),
            ],
        },
    },
    {
        name: "Two stops close together",
        note: "A black and a white stop a short way apart. The thin plate spline carries the steep slope between them across the whole box, far darker than black on one side and brighter than white on the other: try Where it leaves the gamut, or a cross-section through both. The biharmonic model does less of that, and the harmonic model and the weighted average stay between them.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.45, 0.5, "#000000"), stop(0.55, 0.5, "#ffffff"), stop(0.1, 0.15, "#808080"), stop(0.9, 0.85, "#808080")],
        },
    },
    {
        name: "Black and white stops",
        note: "Eight stops, each black or white, so every one is at an end of the stops' range and anything past a stop shows. With discs and one tension of 4 in the stops' scale the spline is still past them, between two stops of one color with one of the other beside them; with Tension in set to Each stop's nearest stop it's all but within them.",
        state: {
            width: 600, height: 400,
            stops: [
                stop(0.12, 0.2, "#000000"), stop(0.38, 0.3, "#000000"), stop(0.6, 0.15, "#ffffff"), stop(0.88, 0.3, "#ffffff"),
                stop(0.2, 0.75, "#ffffff"), stop(0.45, 0.62, "#ffffff"), stop(0.68, 0.7, "#000000"), stop(0.85, 0.85, "#ffffff"),
            ],
        },
    },
    {
        name: "Stops on a line",
        note: "Every stop is on one line, so nothing says how the colors should tilt across it. The thin plate spline doesn't tilt them at all: it's the same on both sides of the line. The grid models are too, but for the box's edges, which aren't.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.15, 0.7, "#3a0ca3"), stop(0.4, 0.55, "#f72585"), stop(0.65, 0.4, "#ffba08"), stop(0.9, 0.25, "#2ec4b6")],
        },
    },
    {
        name: "Stops in one corner",
        note: "All the stops are in one corner. Past them the thin plate spline keeps going in straight lines, and is far out of gamut by the opposite corner. The grid models end at the box.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.08, 0.12, "#ef476f"), stop(0.3, 0.1, "#ffd166"), stop(0.1, 0.4, "#06d6a0"), stop(0.3, 0.38, "#118ab2")],
        },
    },
    {
        name: "Spread",
        note: "The same two colors, with no spread on the left and 60% on the right. Spread holds a stop's color across a disc in the grid models, the dashed circle when it's selected. The thin plate spline and the biharmonic series have only the stop's point, so their boxes are the same on both sides; with Stops hold set to A disc, in Settings, the series holds a ring of points around each stop, and its two discs here, which overlap, each keep their own side.",
        state: {
            width: 600, height: 400,
            stops: [
                stop(0.25, 0.3, "#e63946"), stop(0.25, 0.72, "#457b9d"),
                stop(0.75, 0.3, "#e63946", 60), stop(0.75, 0.72, "#457b9d", 60),
            ],
        },
    },
    {
        name: "Opacity",
        note: "Stops that fade out: alpha is blended along with the color, premultiplied, so a color fades without going gray or dark on its way to transparent. Where a model's alpha overshoots past 0 or 1, it's clipped.",
        state: {
            width: 600, height: 400,
            stops: [
                stop(0.15, 0.5, "#ff006e"), stop(0.5, 0.2, "#3a86ff"), stop(0.85, 0.5, "#ffbe0b"),
                stop(0.5, 0.8, "#3a86ff00"), stop(0.5, 0.5, "#ffffff00"),
            ],
        },
    },
    {
        name: "A color wheel",
        note: "Six hues in a ring around a white stop. Try Interpolate in oklch: each hue is moved by whole turns to within half a turn of the hues' mean, and where a model overshoots, the hue keeps turning.",
        state: {
            width: 500, height: 500,
            stops: [
                ...ring(0.5, 0.5, 0.36, ["#ff0000", "#ffff00", "#00ff00", "#00ffff", "#0000ff", "#ff00ff"]),
                stop(0.5, 0.5, "#ffffff"),
            ],
        },
    },
    {
        name: "Stops just outside the box",
        note: "The magenta and green stops are just outside the box, which CSS allows. The thin plate spline uses them wherever they are. The biharmonic series takes each as if it were where the box's mirrors show it, inside, or with Stops outside set to The box grows, where it is, in a bigger box. With Mirrored or Natural edges the grid models end at the box, so a stop outside it holds nothing unless its disc reaches in. With Open or Free edges the grid reaches past the box and takes them in.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.2, 0.3, "#ff3b30"), stop(0.7, 0.25, "#0a84ff"), stop(0.45, 0.78, "#ffd60a"), stop(1.04, 0.55, "#e040fb"), stop(-0.06, 0.92, "#30d158")],
        },
    },
    {
        name: "Thin box",
        note: "A wide, short box, so the grid models' edges are close to every stop. Try each of Edges: this is where they differ most.",
        state: {
            width: 800, height: 120,
            stops: [stop(0.12, 0.5, "#ff375f"), stop(0.4, 0.2, "#0a84ff"), stop(0.65, 0.8, "#ffd60a"), stop(0.9, 0.4, "#30d158")],
        },
    },
    {
        name: "Missing components",
        note: "Stops with missing (none) components. For now these are 0, as they are in WebKit.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.15, 0.2, "rgb(none 255 0)"), stop(0.85, 0.2, "rgb(255 0 none)"), stop(0.5, 0.85, "rgb(0 none 255)")],
        },
    },
    {
        name: "One stop",
        note: "A single stop. Every model draws its color everywhere.",
        state: {
            width: 600, height: 400,
            stops: [stop(0.5, 0.5, "#5e5ce6")],
        },
    },
    {
        name: "Finch et al., Figure 8: two points make a ramp",
        note: "After Figure 8 of the thin-plate spline paper, without its curve: two points alone give a straight ramp across the whole box. The thin plate spline is that ramp exactly. This sets Edges to Natural and Grid stop size to One texel, as the paper has them, so the biharmonic grid is the same ramp when it's shown; they stay set when you choose another preset. With Mirrored edges or discs its ramp flattens toward the sides, as the biharmonic series' does. The harmonic model only rings each stop, and the weighted average makes a step between them, not a ramp.",
        state: {
            width: 500, height: 500,
            stops: [stop(0.3, 0.5, "#4d4d4d"), stop(0.8, 0.5, "#f2f2f2")],
            edges: "natural", stopSize: "texel",
        },
    },
];

// MARK: - Presets to look at

// `count` stops spread evenly over a disc, as a sunflower's seeds are, each a golden angle on from the last. `color` is
// given how far around each is, in degrees, and how far out, from 0 to 1.
function sunflower(cx, cy, r, count, color) {
    return Array.from({ length: count }, (_, i) => {
        const angle = i * Math.PI * (3 - Math.sqrt(5)), out = Math.sqrt((i + 0.5) / count);
        return stop(cx + r * out * Math.cos(angle), cy + r * out * Math.sin(angle), color(angle * 180 / Math.PI, out));
    });
}

// Pictures more than cases, in a group of their own under the others. The presets above are what prototypes/ measures
// over, so these are kept apart from them.
PRESETS.push(...[
    {
        name: "Aurora",
        note: "A band of green under violet across a night sky. The dark stops along the top and bottom are what shape it: move one and the band bends. The shadowed average pulls it into separate glows, and the spline and the biharmonic models make its colors more vivid than the stops'.",
        state: {
            width: 720, height: 400,
            stops: [
                stop(0.04, 0.08, "#050b24"), stop(0.5, 0.04, "#0a1033"), stop(0.96, 0.1, "#070a22"),
                stop(0.1, 0.55, "#1fd18b"), stop(0.34, 0.38, "#3cf2a6"), stop(0.6, 0.52, "#27c9a0"), stop(0.88, 0.34, "#5af0b8"),
                stop(0.22, 0.2, "#5b3fa8"), stop(0.72, 0.22, "#8a4fd0"),
                stop(0.06, 0.94, "#04121f"), stop(0.48, 0.9, "#062233"), stop(0.94, 0.88, "#04101d"),
            ],
        },
    },
    {
        name: "First light",
        note: "A horizon, from rows of stops that nearly match along each row and change from one to the next. The low sun is one pale stop between two orange ones. Every model has the rows; how smoothly they run between the stops is what tells the models apart.",
        state: {
            width: 720, height: 420,
            stops: [
                stop(0.1, 0.05, "#1d2b64"), stop(0.55, 0.03, "#22357a"), stop(0.95, 0.07, "#1a2558"),
                stop(0.05, 0.38, "#6a5a9e"), stop(0.5, 0.36, "#c77d9b"), stop(0.95, 0.4, "#75609f"),
                stop(0.12, 0.62, "#e58a6f"), stop(0.52, 0.62, "#fff0c2"), stop(0.9, 0.64, "#ee9068"),
                stop(0.05, 0.92, "#23213f"), stop(0.5, 0.95, "#4a2f4d"), stop(0.95, 0.92, "#1f1d39"),
            ],
        },
    },
    {
        name: "Silk",
        note: "Light and dark by turns in slanting rows, like folds in cloth. A row reads as a fold because its stops are nearer each other than the next row's; set the rows closer and it breaks into beads, as it does in the harmonic model already.",
        state: {
            width: 600, height: 420,
            stops: ["#7a2456", "#ffdbe9", "#8f2f66", "#ffe3ee"].flatMap((color, i) => [0.18, 0.12, 0, -0.06, -0.16].map((shift, j) =>
                stop(Math.round(100 * (0.05 + 0.3 * i + shift)) / 100, 0.04 + 0.23 * j, color))).filter(({ p: [x] }) => x >= 0 && x <= 1),
        },
    },
    {
        name: "A lit ball",
        note: "Shading a round thing with six stops: a highlight, the lit side, the dark side, and light come back up from below. The box is the ball's: it wants a border-radius of 50%.",
        state: {
            width: 480, height: 480,
            stops: [
                stop(0.34, 0.28, "#fff6e0"), stop(0.55, 0.5, "#ff8a3d"), stop(0.14, 0.6, "#f0702e"), stop(0.74, 0.14, "#e2602a"),
                stop(0.8, 0.72, "#5a1430"), stop(0.52, 0.96, "#a8385a"),
            ],
        },
    },
    {
        name: "Soap film",
        note: "Pale hues that come round again, close together in lightness, so what shows is nearly hue alone. The models differ less here than anywhere, but for the harmonic one, which fades to the stops' average.",
        state: {
            width: 600, height: 420,
            stops: [
                stop(0.08, 0.1, "#ffd6e8"), stop(0.38, 0.14, "#c9f2ff"), stop(0.68, 0.06, "#fff3c4"), stop(0.95, 0.2, "#d9ccff"),
                stop(0.2, 0.5, "#d5ffe0"), stop(0.52, 0.46, "#ffc9d9"), stop(0.8, 0.56, "#bfeaff"),
                stop(0.05, 0.9, "#cfd4ff"), stop(0.36, 0.84, "#fff0b8"), stop(0.65, 0.92, "#d0ffe9"), stop(0.94, 0.88, "#ffd0f0"),
            ],
        },
    },
    {
        name: "Pinwheel",
        note: "Forty stops placed as a sunflower's seeds are, with hues that go once around the middle and twist as they go out. No stop is on a spiral arm; the arms are what the models make of the hues between.",
        state: {
            width: 500, height: 500,
            stops: sunflower(0.5, 0.5, 0.56, 40, (around, out) => `oklch(0.75 0.14 ${Math.round((around + 400 * out) % 360)})`),
        },
    },
    {
        name: "Checkers",
        note: "Two colors by turns, five by three. Nothing here says which way a color should join up, so each model shows its own habit: soft checks, spots, peaks, or colors past both.",
        state: {
            width: 600, height: 360,
            stops: Array.from({ length: 15 }, (_, i) => stop((i % 5 + 0.5) / 5, (Math.floor(i / 5) + 0.5) / 3, i % 2 ? "#ffd23f" : "#3a0ca3")),
        },
    },
    {
        name: "An edge from pairs",
        note: "There are no lines here, only points, but pairs of stops a short way apart, one each side of a curve, make an edge that's sharp where they are and soft between them. It's the hardest thing here for a model that carries slopes: the spline goes far past both colors, and the bounded spline doesn't.",
        state: {
            width: 600, height: 400,
            stops: [
                ...[[0.08, 0.62], [0.29, 0.44], [0.5, 0.42], [0.71, 0.56], [0.92, 0.5]].flatMap(([x, y], i) => [
                    stop(x, y - 0.035, ["#ff9e6d", "#ffb37a", "#ffc48c", "#ffb07a", "#ff9468"][i]), stop(x, y + 0.035, ["#16325c", "#1b3f70", "#20497f", "#1a3a69", "#142c52"][i]),
                ]),
                stop(0.5, 0.04, "#ffe8c7"), stop(0.5, 0.97, "#0a1730"),
            ],
        },
    },
    {
        name: "Wide gamut",
        note: "Five Display P3 colors, all more vivid than sRGB can be. Compare the settings of Out of gamut, and try Where it leaves the gamut.",
        state: {
            width: 600, height: 400,
            stops: [
                stop(0.1, 0.15, "color(display-p3 1 0 0.1)"), stop(0.88, 0.12, "color(display-p3 1 0.75 0)"),
                stop(0.5, 0.45, "color(display-p3 1 0.1 0.8)"), stop(0.12, 0.88, "color(display-p3 0.2 0.1 1)"), stop(0.9, 0.85, "color(display-p3 0 1 0.35)"),
            ],
        },
    },
    {
        name: "Smoke",
        note: "One color at different alphas, over whatever is behind it: try each Backdrop.",
        state: {
            width: 600, height: 420,
            stops: [
                stop(0.5, 0.96, "#2b2d42"), stop(0.42, 0.68, "#2b2d42d9"), stop(0.6, 0.46, "#2b2d42a6"), stop(0.38, 0.26, "#2b2d4266"), stop(0.62, 0.08, "#2b2d4226"),
                stop(0.08, 0.15, "#2b2d4200"), stop(0.12, 0.6, "#2b2d4200"), stop(0.92, 0.3, "#2b2d4200"), stop(0.88, 0.75, "#2b2d4200"),
            ],
        },
    },
    {
        name: "Louder and quieter stops",
        note: "Six stops alike but for their weights. In most models the pink stop's 2 makes it count as if it were four times as near, and the blue one's −2 as if it were four times as far. In the Bounded biharmonic and the Harmonic grid, which work out each stop's share, they make its share count four times as much, and a quarter as much.",
        state: {
            width: 600, height: 400,
            stops: [
                { ...stop(0.3, 0.35, "#ff2e88"), weight: 2 }, stop(0.7, 0.2, "#ffc93c"), { ...stop(0.72, 0.65, "#3a86ff"), weight: -2 },
                stop(0.12, 0.85, "#22c1a4"), stop(0.45, 0.8, "#f5f1e8"), stop(0.93, 0.9, "#7b4bd6"),
            ],
        },
    },
].map(preset => ({ ...preset, group: "More to look at" })));

const influenceAvailable = () => selection !== null && !!state.stops[selection];

// What the shared code needs from this editor: which state a preset sets, which preset to start from, what to reset
// when a preset is chosen, and which links it can read.
const PRESET_KEYS = ["stops"];
const TWO_SIDED_LINES = false;
const DEFAULT_PRESET = 0;
// The boxes shown to start with: the biharmonic model as its series, not as its grid.
EXTRA.defaultModels = ["spline", "series", "harmonic", "average"];

// A preset, and the page as it opens, start with the first stop selected.
function resetEditing() {
    selection = state.stops.length ? 0 : null;
}

// After undo or redo, the selection stays if its stop is still there.
function restoredEditing() {
    if (selection !== null && !state.stops[selection])
        selection = null;
}

function deleteSelection() {
    if (selection === null || !state.stops[selection])
        return false;
    deleteStop(selection);
    return true;
}

// Moves the selected stop by fractions of the box.
function nudgeSelection(dx, dy) {
    const stop = selection !== null && state.stops[selection];
    if (!stop)
        return false;
    stop.p = [stop.p[0] + dx, stop.p[1] + dy];
    return true;
}

function cancelEditing() {
    selection = null;
}

// A link from the freeform-gradient() editor as it was before it took this one's place: short names, positions in
// percent, and a stop's spread the radius of its disc as a fraction of half the box's shorter side. Rewritten as
// this editor's own.
function fromOldLink(data) {
    const finite = v => typeof v === "number" && Number.isFinite(v);
    const old = { ...data };
    for (const key of Object.keys(data)) {
        if (key !== "v")
            delete data[key];
    }
    const discs = old.ho !== "points";
    const defaultSpread = finite(old.ds) ? old.ds : 0.02;
    const spreads = Array.isArray(old.sp) ? old.sp : [];
    data.stops = old.p.filter(Array.isArray).map((entry, i) => {
        const radius = discs ? clamp(finite(spreads[i]) ? spreads[i] : defaultSpread, 0, 1) / 2 : 0;
        return {
            color: String(entry[0]), p: [entry[1] / 100, entry[2] / 100], weight: finite(entry[3]) ? entry[3] : null,
            spread: Math.round(clamp((radius - STOP_RADIUS) / (FULL_SPREAD - STOP_RADIUS), 0, 1) * 100),
        };
    });
    const views = { influence: "influence", difference: "difference", grid: "holds", plane: "plane", term: "term", basis: "basis" };
    Object.assign(data, {
        width: old.w, height: old.h, space: old.s, showStops: old.o !== 0, backdrop: old.k,
        gamutMapping: old.gmap, gamut: old.gm ?? "display-p3",
        edges: old.ed, stopSize: discs ? "disc" : "texel",
        view: views[old.vw] ?? (old.cl === 1 ? "gamut" : "gradient"),
        normalization: old.n === 1,
        crossSection: old.x === 1, sectionKind: old.xk === 1 ? "line" : "row", sectionRow: finite(old.r) ? old.r / 100 : 0.5,
        sample: old.m === 1, sheet: old.d === 1, numbers: old.nb === 1, about: old.ab === 1, otherCurves: old.oc === 1,
    });
    if (Array.isArray(old.ms))
        data.models = old.ms;
    if (Array.isArray(old.xs) && old.xs.length === 4 && old.xs.every(finite))
        data.section = [[old.xs[0] / 100, old.xs[1] / 100], [old.xs[2] / 100, old.xs[3] / 100]];
    if (Number.isInteger(old.dc) && old.dc >= 0 && old.dc < 4)
        data.sheetHeight = `c${old.dc}`;
}

// A link's stops, made sound: each with a position and a color.
function acceptsState(data) {
    if (!Array.isArray(data.stops) && Array.isArray(data.p))
        fromOldLink(data);
    if (!Array.isArray(data.stops))
        return false;
    const finite = v => typeof v === "number" && Number.isFinite(v);
    data.stops = data.stops.filter(stop => !!stop && Array.isArray(stop.p) && finite(stop.p[0]) && finite(stop.p[1]) && typeof stop.color === "string").map(stop => ({
        p: stop.p.slice(0, 2), color: fadedColor(stop.color, finite(stop.opacity) ? clamp(stop.opacity, 0, 100) : 100),
        spread: finite(stop.spread) ? clamp(stop.spread, 0, 100) : 0,
        weight: finite(stop.weight) ? stop.weight : null,
    }));
    if (!STOP_SIZES.includes(data.stopSize))
        data.stopSize = "disc";
    acceptsModels(data);
    return true;
}

function presetState(index) {
    return {
        ...commonState(),
        showStops: state?.showStops ?? true,
        stopSize: state?.stopSize ?? "disc",
        ...modelsState(),
        ...structuredClone(PRESETS[index].state),
    };
}

// What holds the models: the stops, each at its point.
const heldPlaces = () => state.stops;
const colorStops = () => state.stops;
const isChosen = index => index === selection;
// No curve here has a color on each side.
const heldJumps = () => null;

__MODELS_STATE__
__MODELS_MODELS__
// The gradient as the renderer takes it.
const gradientData = pointGradient;

__COMMON_PAGE__
__MODELS_NOTES__
// MARK: - Overlay

const ACCENT = "#0a84ff";

// A stop can be outside the box, which CSS allows, so each box's overlay reaches this many CSS pixels past it on
// every side: editor.css has the same number.
const REACH = 28;

// Whether a stop has been dragged out past what the overlay shows, and goes when it's let go.
function outside(view, [x, y]) {
    const [width, height] = boxSize(view);
    const limit = REACH - 4;
    return x * width < -limit || x * width > width + limit || y * height < -limit || y * height > height + limit;
}

__MODELS_OVERLAY__
// Each stop as a swatch of its color, and the selected stop's spread as a dashed circle.
function drawOverlay(view) {
    const canvas = view.overlay;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Drawn in the box's own pixels, from its top left corner, which is REACH into the overlay.
    const scale = canvas.width / (canvas.clientWidth || 1);
    ctx.setTransform(scale, 0, 0, scale, REACH * scale, REACH * scale);
    const size = boxSize(view);
    const toPixels = ([x, y]) => [x * size[0], y * size[1]];
    const own = seriesShows(view);
    if (own === "table")
        return drawTable(ctx, size);
    if (own === "mirror")
        return drawMirrors(ctx, size);
    if (state.crossSection)
        drawSection(ctx, toPixels);
    drawSplineParts(view, ctx, size);
    if (state.mix)
        drawMix(view, ctx, toPixels);
    if (state.rule && usesGrid(view.model)) {
        const [x, y] = toPixels(mixAt);
        strokeTwice(ctx, () => ctx.rect(x - 5, y - 5, 10, 10));
    }
    // Where a point of the model's sheet shows, which weights shift, some of them out of the box.
    const shift = weightShift(view.model), onSheet = p => toPixels(unshifted(shift, p));
    const inBox = draw => {
        ctx.save();
        if (shift) {
            ctx.beginPath();
            ctx.rect(0, 0, ...size);
            ctx.clip();
        }
        draw();
        ctx.restore();
    };
    if (state.view === "rounds" && view.model === "definition")
        inBox(() => drawRound(ctx, onSheet));
    else if (state.addedPoints && isSpline(view.model))
        inBox(() => drawSplineRings(ctx, onSheet, view.model, true));
    if (!state.showStops)
        return;
    if (view.model === "series" || view.model === "bounded") {
        drawReflections(ctx, toPixels);
        inBox(() => drawRings(ctx, onSheet, view.model === "bounded" ? boundedPlaces() : seriesPlaces()));
    }
    if (isSpline(view.model))
        inBox(() => drawSplineRings(ctx, onSheet, view.model));

    const selected = selection !== null ? state.stops[selection] : null;
    if (selected && hasSpread(view)) {
        const [sx, sy] = boxScale();
        const at = toPixels(selected.p);
        const radius = takesDiscs(view.model) ? seriesRadius(selected) : spreadRadius(selected);
        ctx.beginPath();
        ctx.ellipse(...at, radius / sx * size[0], radius / sy * size[1], 0, 0, 2 * Math.PI);
        ctx.setLineDash([5, 4]);
        for (const [style, width] of [["rgba(0, 0, 0, 0.5)", 2.5], ["#fff", 1.25]]) {
            ctx.strokeStyle = style;
            ctx.lineWidth = width;
            ctx.stroke();
        }
        ctx.setLineDash([]);
    }

    state.stops.forEach((stop, i) => {
        const at = toPixels(stop.p);
        const radius = i === selection ? 8 : 6.5;
        ctx.globalAlpha = drag?.kind === "stop" && drag.index === i && outside(view, stop.p) ? 0.35 : 1;
        ctx.beginPath();
        ctx.arc(...at, radius + 2.5, 0, 2 * Math.PI);
        ctx.fillStyle = i === selection ? ACCENT : "#fff";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(...at, radius, 0, 2 * Math.PI);
        ctx.fillStyle = swatchColor(stop.color);
        ctx.fill();
        ctx.globalAlpha = 1;
    });
    if (state.mix)
        drawMixShares(view, ctx, toPixels);
}

// MARK: - Editing

// The selected stop, by index.
let selection = null;
let drag = null;

const subtract = (a, b) => [a[0] - b[0], a[1] - b[1]];

// What's under a point in CSS pixels of `view`'s box, from its top left corner: an end of the cross-section, a stop,
// or the selected stop's spread circle, in that order.
function hitTest(view, point) {
    const size = boxSize(view);
    const toPixels = ([x, y]) => [x * size[0], y * size[1]];
    const distance = at => Math.hypot(at[0] - point[0], at[1] - point[1]);
    // A row lies under everything else, so it's tried last.
    const end = state.sectionKind === "line" ? sectionHit(point, toPixels) : null;
    if (end)
        return end;
    for (let i = state.stops.length - 1; i >= 0; --i) {
        if (distance(toPixels(state.stops[i].p)) <= 9)
            return { kind: "stop", index: i };
    }
    if (selection !== null && state.stops[selection] && hasSpread(view)) {
        const stop = state.stops[selection];
        const [sx, sy] = boxScale();
        const radius = takesDiscs(view.model) ? seriesRadius(stop) : spreadRadius(stop);
        const offset = subtract(point, toPixels(stop.p));
        // How far out the point is, as a fraction of the circle's radius in that direction.
        const reach = Math.hypot(offset[0] / (radius / sx * size[0]), offset[1] / (radius / sy * size[1]));
        if (Math.abs(reach - 1) * Math.hypot(...offset) / Math.max(reach, 1e-6) <= 5)
            return { kind: "spread", index: selection };
    }
    return sectionHit(point, toPixels);
}

// The color a new stop takes. While the thin plate spline is shown it's the spline's color there, so the spline
// changes as little as it can; failing that the bounded spline's, if it's shown, then the biharmonic series', and then
// the bounded biharmonic's, the balanced average's or the shadowed average's; otherwise the stops' colors around it,
// weighted by the inverse square of how far each is.
function colorAt(p) {
    if (!state.stops.length)
        return "#7f7f7f";
    const spline = state.models.find(isSpline);
    if (spline) {
        const { rgb, alpha } = appearance(keptColor(splineColor(currentSpline(spline), shifted(weightShift(spline), p)), spline), state.space);
        if (alpha > 1 / 255)
            return hexWithAlpha({ space: "srgb", c: rgb.map(v => clamp(v, 0, 1)), alpha: clamp(alpha, 0, 1) });
    }
    if (state.models.includes("series")) {
        const { rgb, alpha } = appearance(keptColor(seriesColorAt(shifted(weightShift("series"), p)), "series"), state.space);
        if (alpha > 1 / 255)
            return hexWithAlpha({ space: "srgb", c: rgb.map(v => clamp(v, 0, 1)), alpha: clamp(alpha, 0, 1) });
    }
    const mix = ["bounded", "standin", "shadowed"].find(model => state.models.includes(model));
    if (mix) {
        const colors = stopColors(), color = mix === "bounded" ? mixed(boundedSharesAt(p), colors) : averageColor(averageCenters(heldColors(colors), mix), p);
        const { rgb, alpha } = appearance(color, state.space);
        if (alpha > 1 / 255)
            return hexWithAlpha({ space: "srgb", c: rgb.map(v => clamp(v, 0, 1)), alpha: clamp(alpha, 0, 1) });
    }
    const [sx, sy] = boxScale();
    let total = 0;
    const sum = [0, 0, 0, 0];
    for (const stop of state.stops) {
        const weight = 1 / Math.max(((stop.p[0] - p[0]) * sx) ** 2 + ((stop.p[1] - p[1]) * sy) ** 2, 1e-8);
        const color = parseColor(stop.color) ?? parseColor("black");
        const srgb = fromXYZ("srgb", toXYZ(color.space, color.c.map(v => Number.isNaN(v) ? 0 : v)));
        srgb.forEach((v, k) => sum[k] += weight * v);
        sum[3] += weight * (Number.isNaN(color.alpha) ? 0 : color.alpha);
        total += weight;
    }
    return hexWithAlpha({ space: "srgb", c: sum.slice(0, 3).map(v => clamp(v / total, 0, 1)), alpha: sum[3] / total });
}

function addStop(p) {
    state.stops.push({ p, color: colorAt(p), spread: 0, weight: null });
    return state.stops.length - 1;
}

function deleteStop(index) {
    state.stops.splice(index, 1);
    selection = null;
    // A drag knows its stop by its index, which is another's now.
    if (drag?.kind !== "section")
        drag = null;
}

for (const view of views) {
    const overlay = view.overlay;
    // Places are the box's, though the events are the overlay's, which reaches past it.
    const point = event => {
        const rect = view.stage.getBoundingClientRect();
        return [event.clientX - rect.left, event.clientY - rect.top];
    };
    const fraction = event => {
        const rect = view.stage.getBoundingClientRect();
        return [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height];
    };
    const inBox = ([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1;

    const press = event => {
        event.preventDefault();
        try {
            overlay.setPointerCapture(event.pointerId);
        } catch { }
        const at = fraction(event);
        // The table's cells choose a cosine, and nothing is edited among the mirror images.
        const own = seriesShows(view);
        if (own) {
            if (own === "table" && inBox(at))
                state.wave = at.map(v => Math.min(Math.floor(v * state.cosines), state.cosines - 1));
            changed();
            return;
        }
        const hit = hitTest(view, point(event));
        if (hit?.kind === "section") {
            drag = { kind: "section", end: hit.end };
        } else if (hit?.kind === "spread") {
            // A disc sized from the nearest stop is dragged in that distance.
            drag = { kind: "spread", index: hit.index, from: takesDiscs(view.model) ? discsFrom(hit.index) : 0 };
        } else if (hit?.kind === "stop") {
            selection = hit.index;
            drag = { kind: "stop", index: hit.index, start: at, origin: state.stops[hit.index].p.slice() };
        } else if (inBox(at)) {
            selection = addStop(at);
            drag = { kind: "stop", index: selection, start: at, origin: at.slice() };
        }
        changed();
    };
    overlay.addEventListener("pointerdown", event => {
        if (event.button === 0)
            press(event);
    });

    overlay.addEventListener("pointermove", event => {
        // After a menu closes, WebKit sends the next press as a move with the button newly held.
        if (!drag && pressedWithoutDown(event)) {
            press(event);
            return;
        }
        const at = fraction(event);
        if (!drag && seriesShows(view)) {
            overlay.style.cursor = seriesShows(view) === "table" && inBox(at) ? "pointer" : "";
            return;
        }
        if (!drag) {
            const hit = hitTest(view, point(event));
            overlay.style.cursor = !hit ? (inBox(at) ? "crosshair" : "") : hit.kind === "section" ? (hit.end === "row" ? "ns-resize" : "move") : hit.kind === "spread" ? "ew-resize" : "grab";
            return;
        }
        if (drag.kind === "section") {
            dragSection(drag.end, at);
            changed();
            return;
        }
        const stop = state.stops[drag.index];
        if (!stop)
            return;
        if (drag.kind === "spread") {
            const [sx, sy] = boxScale();
            const reach = Math.hypot((at[0] - stop.p[0]) * sx, (at[1] - stop.p[1]) * sy);
            stop.spread = Math.round(clamp(drag.from ? (reach / drag.from - NEAREST_DISC) / (NEAREST_FULL_SPREAD - NEAREST_DISC)
                : (reach - STOP_RADIUS) / (FULL_SPREAD - STOP_RADIUS), 0, 1) * 100);
        } else {
            const delta = subtract(at, drag.start);
            stop.p = [drag.origin[0] + delta[0], drag.origin[1] + delta[1]];
        }
        changed();
    });

    const endDrag = () => {
        if (!drag)
            return;
        const finished = drag;
        drag = null;
        // A stop dragged out past the overlay goes.
        if (finished.kind === "stop" && outside(view, state.stops[finished.index]?.p ?? [0, 0]))
            deleteStop(finished.index);
        changed();
    };
    overlay.addEventListener("pointerup", endDrag);
    overlay.addEventListener("pointercancel", endDrag);
}

// MARK: - Controls

__MODELS_CONTROLS__
function updateControls() {
    updateCommonControls();
    $("showStops").checked = state.showStops;
    $("stopSize").value = state.stopSize;
    updateModelControls();
    updateStopList();

    const selected = selection !== null ? state.stops[selection] : null;
    $("stopFields").disabled = !selected;
    $("deleteStop").disabled = !selected;
    $("clearStops").disabled = !state.stops.length;
    $("stopHeading").classList.toggle("none", !selected);
    $("stopTitle").textContent = selected ? `Stop ${selection + 1}` : state.stops.length ? "No stop selected" : "No stops";
    if (!selected) {
        for (const id of ["stopText", "stopX", "stopY", "stopWeight"])
            $(id).value = "";
        $("spreadValue").textContent = "";
        return;
    }
    if (document.activeElement !== $("stopText"))
        $("stopText").value = selected.color;
    $("stopPicker").value = hexColor(selected.color);
    for (const [id, axis] of [["stopX", 0], ["stopY", 1]]) {
        if (document.activeElement !== $(id))
            $(id).value = Math.round(selected.p[axis] * 1000) / 10;
    }
    if (document.activeElement !== $("stopWeight"))
        $("stopWeight").value = selected.weight ?? 0;
    $("spread").value = selected.spread;
    $("spreadValue").textContent = selected.spread + "%";
}

// Each stop as a chip that selects it.
function updateStopList() {
    const list = $("stopList");
    if (list.children.length !== state.stops.length) {
        list.replaceChildren(...state.stops.map((_, index) => {
            const button = document.createElement("button");
            button.className = "chip";
            button.append(document.createElement("span"));
            button.addEventListener("click", () => {
                selection = index;
                changed();
            });
            return button;
        }));
    }
    state.stops.forEach((stop, index) => {
        const button = list.children[index];
        button.firstChild.style.background = swatchColor(stop.color);
        button.title = `Stop ${index + 1}: ${stop.color}`;
        button.classList.toggle("selected", index === selection);
    });
}

$("stopPicker").addEventListener("input", () => {
    if (selection === null)
        return;
    state.stops[selection].color = pickedColor($("stopPicker"));
    $("stopText").value = state.stops[selection].color;
    changed();
});
$("stopText").addEventListener("input", () => {
    if (selection === null || !parseColor($("stopText").value.trim()))
        return;
    state.stops[selection].color = $("stopText").value.trim();
    changed();
});
$("stopText").addEventListener("change", () => updateControls());
// A new stop goes in the middle of the box, or beside the selected one, in the color there.
$("addStop").addEventListener("click", () => {
    const near = selection !== null ? state.stops[selection].p : null;
    const p = near ? [clamp(near[0] + 0.08, 0.02, 0.98), clamp(near[1] + 0.08, 0.02, 0.98)] : [0.5, 0.5];
    selection = addStop(p);
    changed();
});
for (const [id, axis] of [["stopX", 0], ["stopY", 1]]) {
    $(id).addEventListener("change", () => {
        const value = parseFloat($(id).value);
        if (selection !== null && Number.isFinite(value))
            state.stops[selection].p[axis] = clamp(value, -100, 200) / 100;
        changed();
    });
}
$("stopWeight").addEventListener("input", () => {
    const value = parseFloat($("stopWeight").value);
    if (selection === null || !Number.isFinite(value))
        return;
    state.stops[selection].weight = value || null;
    changed();
});
$("stopSize").addEventListener("change", () => {
    state.stopSize = $("stopSize").value;
    changed();
});
for (const id of ["spread"]) {
    $(id).addEventListener("input", () => {
        if (selection === null)
            return;
        adjusting = true;
        state.stops[selection][id] = Number($(id).value);
        changed();
    });
    $(id).addEventListener("change", () => {
        adjusting = false;
        changed();
    });
}
$("deleteStop").addEventListener("click", () => {
    if (selection === null)
        return;
    deleteStop(selection);
    changed();
});
$("clearStops").addEventListener("click", () => {
    state.stops = [];
    selection = null;
    changed();
});
$("showStops").addEventListener("change", () => {
    state.showStops = $("showStops").checked;
    changed();
});

__COMMON_CONTROLS__

// MARK: - CSS

// With the thin plate spline first among the boxes, the freeform-gradient() WebKit takes:
//
//   freeform-gradient( <color-interpolation-method>? , <freeform-color-stop># )
//   <freeform-color-stop> = <color> <position> [ / <number> ]?
//
// With another model first, or settings WebKit's doesn't have, a made-up one, in which the series is biharmonic, with
// its tension if it has any, what's done past the stops, whether its box grows, and its spreads if its stops hold discs:
//
//   freeform-gradient( [ [ spline | biharmonic ] <sheet>? | harmonic | average | shadowed | bounded-spline | balanced | bounded <sheet>? ] in <space> , <stop># )
//   <sheet> = [ tension <number> [ stops | nearest ]? ]? [ clamped | eased | within | within-hull ]? grow?
//   <stop> = <color> <position> [ spread <percentage> ]? [ / <number> ]?

const number = v => String(Math.round(v * 100) / 100 || 0);
const percent = v => `${number(v * 100)}%`;

// How WebCore stores a color, which decides the default interpolation method: 8-bit sRGB means sRGB, anything else
// OKLab. (consumeFreeformGradient() in CSSPropertyParserConsumer+Image.cpp)
function colorPrecision(stop) {
    const color = parseColor(stop.color);
    if (!color || color.resolvedByBrowser)
        return "unknown";
    return color.eightBit ? "8bit" : "float";
}

// The interpolation method, unless it's the one WebKit would choose from the stops' colors.
function splinePrelude() {
    const precisions = state.stops.map(colorPrecision);
    if (precisions.length && !precisions.includes("unknown") && state.space === (precisions.includes("float") ? "oklab" : "srgb"))
        return "";
    return `in ${state.space}`;
}

function splineCSS() {
    const stops = state.stops.map(stop => `${stop.color.trim()} ${percent(stop.p[0])} ${percent(stop.p[1])}${stop.weight === null ? "" : ` / ${stop.weight}`}`);
    return `background-image: freeform-gradient(${[splinePrelude(), ...stops].filter(Boolean).join(",\n    ")});`;
}

function stopText(stop, withSpread, withWeight) {
    const parts = [stop.color.trim(), percent(stop.p[0]), percent(stop.p[1])];
    if (withSpread && stop.spread)
        parts.push(`spread ${stop.spread}%`);
    if (withWeight && stop.weight)
        parts.push("/", stop.weight);
    return parts.join(" ");
}

// The model is the one shown, or the first of several: the spline, unless it's hidden.
function cssText() {
    const model = state.models[0];
    if (model === "spline" && !state.tension && state.seriesStops !== "disc" && state.limit === "none")
        return splineCSS();
    // The series is the biharmonic model, and it and the averages have nothing for a spread to do.
    const grid = model === "biharmonic" || model === "harmonic" || (takesDiscs(model) && state.seriesStops === "disc");
    return `background-image: freeform-gradient(${[`${modelCSS(model)} in ${state.space}`, ...state.stops.map(stop => stopText(stop, grid, true))].join(",\n    ")});`;
}

__MODELS_MORE__
__COMMON_FRAGMENT__
