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
    if (!SPLINE_DRAWINGS.includes(data.splineDrawing))
        data.splineDrawing = "pixel";
    data.normalization = !!data.normalization;
    data.reach = !!data.reach;
    data.addedPoints = !!data.addedPoints;
    data.pushes = data.pushes !== false;
    data.rule = !!data.rule;
    data.terms = Number.isInteger(data.terms) ? Math.max(data.terms, 0) : 1;
    data.round = Number.isInteger(data.round) ? clamp(data.round, 1, WITHIN_SPLINE_ROUNDS) : 1;
    if (!LIMITS.includes(data.limit))
        data.limit = "none";
    if (!SERIES_STOPS.includes(data.seriesStops))
        data.seriesStops = "point";
    if (!TENSION_UNITS.includes(data.tensionIn))
        data.tensionIn = "box";
    if (!SERIES_TENSIONS.includes(data.tension))
        data.tension = 0;
    if (!SERIES_OUTSIDE.includes(data.outside))
        data.outside = "mirror";
    if (!AVERAGE_POWERS.includes(data.power))
        data.power = 2;
    for (const [name, { values, value }] of Object.entries(MIX_OPTIONS)) {
        if (!values.includes(data[name]))
            data[name] = value;
    }
    data.mix = !!data.mix;
    if (!SERIES_COSINES.includes(data.cosines))
        data.cosines = SERIES_MOST;
    data.cut = Number.isInteger(data.cut) ? clamp(data.cut, 1, SERIES_MOST) : 8;
    data.wave = Array.isArray(data.wave) && data.wave.length === 2 && data.wave.every(Number.isInteger)
        ? data.wave.map(v => clamp(v, 0, SERIES_MOST - 1)) : [2, 1];
    return true;
}

function presetState(index) {
    return {
        ...commonState(),
        showStops: state?.showStops ?? true,
        stopSize: state?.stopSize ?? "disc",
        splineDrawing: state?.splineDrawing ?? "pixel",
        normalization: state?.normalization ?? false,
        reach: state?.reach ?? false,
        addedPoints: state?.addedPoints ?? false,
        pushes: state?.pushes ?? true,
        rule: state?.rule ?? false,
        terms: state?.terms ?? 1,
        round: state?.round ?? 1,
        limit: state?.limit ?? "none",
        seriesStops: state?.seriesStops ?? "point",
        tension: state?.tension ?? 0,
        tensionIn: state?.tensionIn ?? "box",
        outside: state?.outside ?? "mirror",
        power: state?.power ?? 2,
        ...Object.fromEntries(Object.entries(MIX_OPTIONS).map(([name, { value }]) => [name, state?.[name] ?? value])),
        mix: state?.mix ?? false,
        cosines: state?.cosines ?? SERIES_MOST,
        cut: state?.cut ?? 8,
        wave: state?.wave ?? [2, 1],
        ...structuredClone(PRESETS[index].state),
    };
}

// MARK: - Weights for the sheets

// The models that mix the stops' colors by shares over 0 take a stop's weight as a number to multiply its share or its
// nearness by. The sheets have no such shares, so a weight moves where they're read instead: each point takes the
// sheet's color from a place that's shifted toward the stops with more weight and away from those with less. Near a
// stop, each 1 of weight reads from half as far away, as if the stop were twice as near. A stop's own point stays
// where it is, so it keeps its color, and as only places on the sheet are read, the colors go nowhere new.
//
// One long shift can carry two points past each other, which shows a part of the gradient twice. So it's taken in
// steps of at most SHIFT_STEP of weight, each too short to. With q the stops' shares of the plain average with the
// power 2, a step is
//
//   x′ = (x + Σ qᵢ (mᵢ − 1) pᵢ) / Σ qᵢ mᵢ,    mᵢ = 2^(wᵢ / steps)
//
// A shift toward an edge of the box slows over the last SHIFT_RIM of the way, so nothing outside the box is read.
// Weights count from the middle one of them, so that stops with the same weight are as they'd be with none.
// This has to match shifted() in shiftShader().
const SHIFT_STEP = 0.5, SHIFT_MOST = 10, SHIFT_RIM = 0.15;
const SHIFTED_MODELS = ["spline", "definition", "series", "biharmonic"];

// The shift for a model with the weights as they are, in units of the box's shorter side, or null if there's none.
// The views that show a part of a sheet show it as it is.
function weightShift(model) {
    if (!SHIFTED_MODELS.includes(model) || showsPart(model) || (model === "series" && state.view === "mirror") || state.stops.length < 2)
        return null;
    const weights = state.stops.map(stop => clamp(stop.weight ?? 0, -SHIFT_MOST, SHIFT_MOST)), order = weights.slice().sort((a, b) => a - b);
    const middle = (order[(order.length - 1) >> 1] + order[order.length >> 1]) / 2, most = Math.max(...weights.map(weight => Math.abs(weight - middle)));
    if (!most)
        return null;
    const box = boxScale(), steps = Math.ceil(most / SHIFT_STEP);
    return {
        box, steps, stops: state.stops.map((stop, i) => {
            const [x, y] = model === "series" ? seriesPoint(stop) : stop.p;
            return [x * box[0], y * box[1], 2 ** ((weights[i] - middle) / steps)];
        }),
    };
}

// One step's move, for a point in the shift's units.
function shiftStep({ box, stops }, at) {
    const toward = [0, 0];
    let total = 0;
    stops.forEach(([x, y, pull]) => {
        const share = 1 / ((x - at[0]) ** 2 + (y - at[1]) ** 2 + 1e-12);
        toward[0] += share * (pull - 1) * (x - at[0]);
        toward[1] += share * (pull - 1) * (y - at[1]);
        total += share * pull;
    });
    return toward.map((v, axis) => v / total * clamp((v > 0 ? box[axis] - at[axis] : at[axis]) / SHIFT_RIM, 0, 1));
}

// Where a point's color is read, both 0 to 1 across and down the box.
function shifted(shift, p) {
    if (!shift)
        return p;
    let at = p.map((v, axis) => v * shift.box[axis]);
    for (let step = 0; step < shift.steps; ++step)
        at = shiftStep(shift, at).map((v, axis) => at[axis] + v);
    return at.map((v, axis) => v / shift.box[axis]);
}

// The point whose color is read at a place: the steps undone, last first, each by going back until it leads there.
function unshifted(shift, p) {
    if (!shift)
        return p;
    let at = p.map((v, axis) => v * shift.box[axis]);
    for (let step = 0; step < shift.steps; ++step) {
        const to = at;
        for (let round = 0, moved = 1; round < 30 && moved > 1e-5; ++round) {
            const next = shiftStep(shift, at).map((v, axis) => to[axis] - v);
            moved = Math.hypot(next[0] - at[0], next[1] - at[1]);
            at = next;
        }
    }
    return at.map((v, axis) => v / shift.box[axis]);
}

// The shift as its shader takes it, with the part of what's drawn that the box takes up.
function packedShift(shift, window = [0, 0, 1, 1]) {
    const { box, steps, stops } = shift ?? { box: [1, 1], steps: 0, stops: [] };
    return Float32Array.from([...window, ...box, steps, stops.length, ...stops.flatMap(stop => [...stop, 0]), 0, 0, 0, 0]);
}

const shiftShader = binding => `
struct Shift {
    window: vec4f,
    box: vec2f,
    steps: f32,
    count: f32,
    stops: array<vec4f>,
}
@group(0) @binding(${binding}) var<storage, read> shift: Shift;

fn shifted(point: vec2f) -> vec2f {
    var at = point;
    for (var step = 0u; step < u32(shift.steps); step++) {
        var toward = vec2f(0.0);
        var total = 0.0;
        for (var i = 0u; i < u32(shift.count); i++) {
            let offset = shift.stops[i].xy - at;
            let share = 1.0 / (dot(offset, offset) + 1e-12);
            toward += share * (shift.stops[i].z - 1.0) * offset;
            total += share * shift.stops[i].z;
        }
        toward /= total;
        at += toward * saturate(select(at, shift.box - at, toward > vec2f(0.0)) / ${SHIFT_RIM});
    }
    return at;
}
`;

// Reads a grid's texels again from where the shift has them, between its texels by Catmull and Rom's cubic.
const SHIFT_GRID_SHADER = `
${shiftShader(0)}
@group(0) @binding(1) var shiftIn: texture_2d<f32>;
@group(0) @binding(2) var shiftOut: texture_storage_2d<rgba32float, write>;

fn cubic(t: f32) -> vec4f {
    return 0.5 * vec4f(t * (t * (2.0 - t) - 1.0), t * t * (3.0 * t - 5.0) + 2.0, t * (t * (4.0 - 3.0 * t) + 1.0), t * t * (t - 1.0));
}

@compute @workgroup_size(8, 8)
fn shiftGrid(@builtin(global_invocation_id) id: vec3<u32>) {
    let size = textureDimensions(shiftOut);
    if (id.x >= size.x || id.y >= size.y) {
        return;
    }
    let point = ((vec2f(id.xy) + 0.5) / vec2f(size) - shift.window.xy) / shift.window.zw * shift.box;
    let at = (shifted(point) / shift.box * shift.window.zw + shift.window.xy) * vec2f(size) - 0.5;
    let corner = vec2i(floor(at));
    let across = cubic(at.x - floor(at.x));
    let down = cubic(at.y - floor(at.y));
    var color = vec4f(0.0);
    for (var y = 0; y < 4; y++) {
        for (var x = 0; x < 4; x++) {
            color += across[x] * down[y] * textureLoad(shiftIn, clamp(corner + vec2i(x - 1, y - 1), vec2i(0), vec2i(size) - 1), 0);
        }
    }
    textureStore(shiftOut, vec2<i32>(id.xy), color);
}
`;

// Shifts every level of a renderer's solution, if its gradient has weights.
function encodeShift(renderer, encoder) {
    const { device, gradient, levels } = renderer;
    if (!gradient.shift || gradient.isEmpty)
        return;
    renderer.shiftPipeline ??= device.createComputePipeline({ layout: "auto", compute: { module: device.createShaderModule({ code: SHIFT_GRID_SHADER }), entryPoint: "shiftGrid" } });
    renderer.shiftBuffer = renderer.storageBuffer(renderer.shiftBuffer, packedShift(gradient.shift, gradient.window));
    const pass = encoder.beginComputePass();
    pass.setPipeline(renderer.shiftPipeline);
    for (const { values, width, height } of levels) {
        pass.setBindGroup(0, renderer.bindGroup(renderer.shiftPipeline, [
            { binding: 0, resource: { buffer: renderer.shiftBuffer } },
            { binding: 1, resource: renderer.view(values.texture) },
            { binding: 2, resource: renderer.view(values.next) },
        ]));
        pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
        values.flip();
    }
    pass.end();
}

class BiharmonicRenderer extends WebGPUFreeformGradientRenderer {
    encodeSolve(encoder) {
        super.encodeSolve(encoder);
        encodeShift(this, encoder);
    }
}
MODEL_RENDERERS.biharmonic = BiharmonicRenderer;

// The harmonic model does have shares over 0: a membrane goes nowhere past what holds it, so one held to 1 at a stop and
// 0 at the others is that stop's share. Its weights multiply those, as the bounded biharmonic's do, without finding
// them one at a time: the membrane is solved for each stop's color times its number, and for the numbers alone, and one
// over the other is the mix. A color's alpha is its number already where every stop is opaque.
//
// The solve for the gradient without weights is still taken, for what the stops hold and for the view of it relaxing.
const HARMONIC_MOST = 8;
const HARMONIC_WEIGHTS_SHADER = `
@group(0) @binding(0) var colors: texture_2d<f32>;
@group(0) @binding(1) var pulls: texture_2d<f32>;
@group(0) @binding(2) var mixOut: texture_storage_2d<rgba32float, write>;
@compute @workgroup_size(8, 8)
fn mixWeights(@builtin(global_invocation_id) id: vec3<u32>) {
    let size = textureDimensions(mixOut);
    if (id.x >= size.x || id.y >= size.y) {
        return;
    }
    textureStore(mixOut, vec2<i32>(id.xy), textureLoad(colors, id.xy, 0) / max(textureLoad(pulls, id.xy, 0).a, 1e-20));
}
`;
class HarmonicRenderer extends WebGPUFreeformGradientRenderer {
    constructor(device, options) {
        super(device, options);
        this.shaderOptions = options;
        // Those that solve for the colors and for the numbers, made when there are first weights.
        this.weighted = [];
    }

    prepare(width, height) {
        this.boxSize = [width, height];
        return super.prepare(width, height);
    }

    encodeSolve(encoder) {
        super.encodeSolve(encoder);
        const { device, gradient, levels } = this;
        if (!gradient.pulls || gradient.isEmpty)
            return;
        const times = color => {
            const points = gradient.points.slice(), average = [0, 0, 0, 0];
            gradient.pulls.forEach((pull, i) => {
                for (let k = 0; k < 4; ++k) {
                    points[8 * i + k] = pull * (color ? points[8 * i + k] : 1);
                    average[k] += points[8 * i + k] / gradient.pulls.length;
                }
            });
            return { ...gradient, points, average };
        };
        const solved = (gradient.isOpaque ? [true] : [true, false]).map((color, i) => {
            const renderer = this.weighted[i] ??= new WebGPUFreeformGradientRenderer(device, this.shaderOptions);
            renderer.setGradient(times(color));
            renderer.prepare(...this.boxSize);
            renderer.encodeSolve(encoder);
            return renderer;
        });
        this.weightsPipeline ??= device.createComputePipeline({ layout: "auto", compute: { module: device.createShaderModule({ code: HARMONIC_WEIGHTS_SHADER }), entryPoint: "mixWeights" } });
        const pass = encoder.beginComputePass();
        pass.setPipeline(this.weightsPipeline);
        levels.forEach(({ values, width, height }, index) => {
            const [colors, pulls = colors] = solved.map(renderer => renderer.levels[index].values.texture);
            pass.setBindGroup(0, this.bindGroup(this.weightsPipeline, [
                { binding: 0, resource: this.view(colors) },
                { binding: 1, resource: this.view(pulls) },
                { binding: 2, resource: this.view(values.texture) },
            ]));
            pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
        });
        pass.end();
    }

    destroy() {
        this.weighted.forEach(renderer => renderer.destroy());
        super.destroy();
    }
}
MODEL_RENDERERS.harmonic = HarmonicRenderer;

// MARK: - Thin plate spline

// The bounded spline, docs/freeform.md's definition and `definition` in links and here, is the spline with its
// settings chosen: a tension of 1 in the box's shorter side, stops that are points, and colors within the hull of the
// stops'. It has a box of its own, which the spline's settings don't change.
const DEFINITION_TENSION = 1;
const isSpline = model => model === "spline" || model === "definition";

const boxScale = () => {
    const shorter = Math.min(state.width, state.height);
    return [state.width / shorter, state.height / shorter];
};

// U(r) = r² log(r), from the square of r, and 0 at 0, its limit.
const radialBasis = squaredDistance => squaredDistance > 0 ? 0.5 * squaredDistance * Math.log(squaredDistance) : 0;

// The spline in tension's U: what a stop does to a sheet that's a stretched skin as well, ∆²u − τ²∆u = 0, in the
// whole plane. With x the tension times the distance it's K0(x) + ln(x / 2) + γ, K0 the modified Bessel function:
// 0 at the stop, (x / 2)² (1 − γ − ln(x / 2)) near it, which is the thin plate spline's r² log r, and ln(x / 2) + γ
// far away, the harmonic model's. From K0's series up to 2, and past that its asymptotic form (Abramowitz and
// Stegun, 9.8.6).
const EULER_GAMMA = 0.5772156649015329;
function tenseBasis(x) {
    if (x <= 0)
        return 0;
    if (x <= 2) {
        // Σ tᵏ / k!² (Hₖ − l) over k from 1, Hₖ being 1 + 1/2 + … + 1/k: nine terms leave less than 1e-12.
        const t = x * x / 4, l = Math.log(x / 2) + EULER_GAMMA;
        return t * (1.0 + t * (0.375 + t * (0.05092592592592592 + t * (0.003616898148148148 + t * (0.0001585648148148148 + t * (4.72608024691358e-06 + t * (1.0207455998272325e-07 + t * (1.6718048413148328e-09 + t * (2.1483350211950277e-11)))))))))
            - l * (t * (1.0 + t * (0.25 + t * (0.027777777777777776 + t * (0.001736111111111111 + t * (6.944444444444444e-05 + t * (1.9290123456790124e-06 + t * (3.936759889140842e-08 + t * (6.151187326782565e-10 + t * (7.594058428126624e-12))))))))));
    }
    const u = 2 / x;
    return Math.exp(-x) / Math.sqrt(x) * (1.25331414 + u * (-0.07832358 + u * (0.02189568 + u * (-0.01062446 + u * (0.00587872 + u * (-0.0025154 + u * 0.00053208))))))
        + Math.log(x / 2) + EULER_GAMMA;
}

// A spline's U, from the square of the distance: the thin plate spline's, or with tension, in the spline's own
// units, the spline in tension's.
const splineBasis = (squaredDistance, tension) => tension ? tenseBasis(tension * Math.sqrt(squaredDistance)) : radialBasis(squaredDistance);

// The same in a shader.
const SPLINE_BASIS_SHADER = `
fn tenseBasis(x: f32) -> f32 {
    if (x <= 2.0) {
        // Eight terms are all a 32-bit float can tell apart.
        let t = 0.25 * x * x;
        let l = log(0.5 * x) + 0.5772156649;
        return t * (1 + t * (0.375 + t * (0.0509259259 + t * (0.00361689815 + t * (0.000158564815 + t * (4.72608025e-06 + t * (1.0207456e-07 + t * (1.67180484e-09))))))))
            - l * (t * (1 + t * (0.25 + t * (0.0277777778 + t * (0.00173611111 + t * (6.94444444e-05 + t * (1.92901235e-06 + t * (3.93675989e-08 + t * (6.15118733e-10)))))))));
    }
    let u = 2.0 / x;
    return exp(-x) / sqrt(x) * (1.25331414 + u * (-0.07832358 + u * (0.02189568 + u * (-0.01062446 + u * (0.00587872 + u * (-0.0025154 + u * 0.00053208))))))
        + log(0.5 * x) + 0.5772156649;
}

fn splineBasis(squaredDistance: f32, tension: f32) -> f32 {
    if (squaredDistance <= 0.0) {
        return 0.0;
    }
    if (tension > 0.0) {
        return tenseBasis(tension * sqrt(squaredDistance));
    }
    return 0.5 * squaredDistance * log(squaredDistance);
}
`;

// Solves `matrix * x = values` for each of the 4 columns of values, by Gaussian elimination with partial pivoting.
// Returns null if the matrix is singular.
function solveLinear(matrix, values, size) {
    const element = (row, column) => matrix[row * size + column];
    for (let column = 0; column < size; ++column) {
        let pivot = column;
        for (let row = column + 1; row < size; ++row) {
            if (Math.abs(element(row, column)) > Math.abs(element(pivot, column)))
                pivot = row;
        }
        if (Math.abs(element(pivot, column)) < 1e-12)
            return null;
        if (pivot !== column) {
            for (let i = 0; i < size; ++i)
                [matrix[pivot * size + i], matrix[column * size + i]] = [matrix[column * size + i], matrix[pivot * size + i]];
            [values[pivot], values[column]] = [values[column], values[pivot]];
        }
        for (let row = column + 1; row < size; ++row) {
            const factor = element(row, column) / element(column, column);
            if (!factor)
                continue;
            for (let i = column; i < size; ++i)
                matrix[row * size + i] -= factor * element(column, i);
            for (let component = 0; component < 4; ++component)
                values[row][component] -= factor * values[column][component];
        }
    }
    for (let row = size; row--;) {
        for (let i = row + 1; i < size; ++i) {
            for (let component = 0; component < 4; ++component)
                values[row][component] -= element(row, i) * values[i][component];
        }
        for (let component = 0; component < 4; ++component)
            values[row][component] /= element(row, row);
    }
    return values;
}

// The thin plate spline through the stops, as WebKit's FreeformGradient fits it:
// for each component, a + b x + c y plus a weight for each stop times U of the distance to it, the weights such that
// the spline has each stop's color at the stop and bends as little as it can.
//
// `colors` are the stops' as the renderer takes them: premultiplied, a polar space's hues moved to within half a turn
// of their mean. Positions are in units of the box's shorter side, then moved by -origin and divided by scale, so
// the stops' centroid is at 0 and the farthest stop at a distance of 1.
function fitSpline(colors, within = false, defined = false, rounds = undefined) {
    const [sx, sy] = boxScale();
    // Where stops share a position, the last one is used.
    const points = [];
    const add = (position, i, ring) => {
        const existing = points.findIndex(point => point.position[0] === position[0] && point.position[1] === position[1]);
        if (existing >= 0)
            points.splice(existing, 1);
        points.push({ position, color: colors[i], stop: i, ring });
    };
    // With discs, after each stop's own place, those of its ring, as the series has them.
    state.stops.forEach((stop, i) => {
        add([stop.p[0] * sx, stop.p[1] * sy], i, false);
        for (const position of defined ? [] : ringPlaces(i))
            add(position, i, true);
    });
    if (!points.length)
        return { boxScale: [sx, sy], origin: [0, 0], scale: 1, tension: 0, polynomial: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], centers: [], stops: [], rings: [], tensions: [], line: null };

    // The stops' own places decide the center and the scale, so a ring doesn't move them.
    const own = points.filter(point => !point.ring);
    const origin = [0, 0];
    for (const point of own) {
        origin[0] += point.position[0] / own.length;
        origin[1] += point.position[1] / own.length;
    }
    let farthest = 0;
    for (const point of own)
        farthest = Math.max(farthest, Math.hypot(point.position[0] - origin[0], point.position[1] - origin[1]));
    const scale = farthest > 0 ? farthest : 1;
    for (const point of points)
        point.position = [(point.position[0] - origin[0]) / scale, (point.position[1] - origin[1]) / scale];
    // The tension is in the box's shorter side; here it's in the spline's own units. Or it's each stop's own: the
    // number over the distance to its nearest stop, which its ring has too.
    let tension = (defined ? DEFINITION_TENSION : boxTension()) * scale;
    for (const point of points)
        point.tension = tension;
    if (!defined && tension && state.tensionIn === "nearest" && own.length > 1) {
        const nearest = new Map(own.map(point => [point.stop, Math.min(...own.filter(other => other !== point)
            .map(other => Math.hypot(point.position[0] - other.position[0], point.position[1] - other.position[1])))]));
        for (const point of points) {
            const apart = nearest.get(point.stop);
            if (apart > 0 && Number.isFinite(apart))
                point.tension = state.tension / apart;
        }
        tension = points.reduce((sum, point) => sum + point.tension, 0) / points.length;
    }

    // The linear part: a for one stop, a + b t along the line for stops all on a line, so the spline is the same
    // either side of it, and a + b x + c y otherwise. In tension it's a alone: a skin has no slope to carry far from
    // what holds it, so the weights only have to add up to 0.
    const terms = [[1, 0, 0]];
    if (points.length > 1 && !tension) {
        let xx = 0, xy = 0, yy = 0;
        for (const { position: [x, y] } of points) {
            xx += x * x;
            xy += x * y;
            yy += y * y;
        }
        const halfTrace = (xx + yy) / 2;
        const discriminant = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
        const largerEigenvalue = halfTrace + discriminant;
        const smallerEigenvalue = halfTrace - discriminant;
        if (smallerEigenvalue > 1e-9 * largerEigenvalue) {
            terms.push([0, 1, 0], [0, 0, 1]);
        } else {
            let directionX = xy;
            let directionY = largerEigenvalue - xx;
            if (Math.abs(directionX) + Math.abs(directionY) < 1e-12) {
                directionX = xx >= yy ? 1 : 0;
                directionY = xx >= yy ? 0 : 1;
            }
            const length = Math.hypot(directionX, directionY);
            terms.push([0, directionX / length, directionY / length]);
        }
    }

    //     [ K   Q ] [ w ]   [ v ]
    //     [ Q^T 0 ] [ a ] = [ 0 ]
    let count = points.length;
    const size = count + terms.length;
    const term = (k, [x, y]) => terms[k][0] + terms[k][1] * x + terms[k][2] * y;
    const matrix = new Float64Array(size * size);
    const values = Array.from({ length: size }, () => [0, 0, 0, 0]);
    for (let i = 0; i < count; ++i) {
        for (let j = 0; j < count; ++j) {
            const dx = points[i].position[0] - points[j].position[0], dy = points[i].position[1] - points[j].position[1];
            matrix[i * size + j] = splineBasis(dx * dx + dy * dy, points[j].tension);
        }
        for (let k = 0; k < terms.length; ++k) {
            matrix[i * size + count + k] = term(k, points[i].position);
            matrix[(count + k) * size + i] = term(k, points[i].position);
        }
        values[i] = points[i].color.slice();
    }
    let solution = solveLinear(matrix, values, size);
    // Distinct positions make the system solvable, so this is only reached through rounding: the first color.
    if (!solution)
        return { boxScale: [sx, sy], origin, scale, tension, polynomial: [...points[0].color, 0, 0, 0, 0, 0, 0, 0, 0], centers: [], stops: [], rings: [], tensions: [], line: null };

    // Solved within the stops' colors: points added where the spline would leave them, each held at the end of the
    // range it was past, or for `within` of "hull" at the face of the colors' hull it was past. They come after the stops' own, for no stop, and are marked as a ring's points are.
    let held = null;
    if (within && own.length > 1) {
        held = (within === "hull" ? heldInHull : heldPoints)(points, terms, term, tension, [-origin[0] / scale, -origin[1] / scale, (sx - origin[0]) / scale, (sy - origin[1]) / scale], 1 / (WITHIN_SPLINE_GRID * scale), rounds);
        if (held) {
            for (const position of held.positions)
                points.push({ position, color: null, stop: -1, ring: true, held: true, tension });
            solution = held.solution;
            count = points.length;
        }
    }

    // The coefficients of 1, x and y, four components each.
    const polynomial = Array(12).fill(0);
    for (let k = 0; k < terms.length; ++k) {
        for (let coefficient = 0; coefficient < 3; ++coefficient) {
            for (let component = 0; component < 4; ++component)
                polynomial[coefficient * 4 + component] += terms[k][coefficient] * solution[count + k][component];
        }
    }
    // Each center is its position and its weights; `stops` has the stop each is for, and `line` the direction of the
    // line the stops are all on, if they are.
    return {
        boxScale: [sx, sy], origin, scale, tension, polynomial, centers: points.map((point, i) => [...point.position, ...solution[i]]),
        stops: points.map(point => point.stop), rings: points.map(point => point.ring), tensions: points.map(point => point.tension), line: terms.length === 2 ? terms[1].slice(1) : null,
        held: points.map(point => !!point.held), within: held ? { added: held.positions.length, most: Math.max(...held.each), rounds: held.rounds, finished: held.finished, hull: held.hull ?? null, ...(rounds ? { next: held.next, gone: held.gone } : {}) } : null,
    };
}

// The places a bounded spline is looked at: the centers of a grid's cells over the box, and closing in on each stop,
// rings of 8 places, each ring half as far out as the last and turned, from half a cell. `around` has each ring's.
//
// The rings are for what the bounds ask at a stop. A stop at an end of the range, or a corner of the hull, can't
// have a slope there: either way along it the color would be past. So the bounded sheet is level at such a stop,
// which a point can't be asked for outright and the grid's places bring about only as they close in. Without the
// rings a finer grid moves the whole gradient, at every doubling.
//
// No place is left out for being near a stop, only for being at one: places that came and went as a stop moved made
// a dragged stop's gradient move in steps.
function lookedAt(points, [x0, y0, x1, y1], spacing) {
    const nx = Math.max(2, Math.round((x1 - x0) / spacing)), ny = Math.max(2, Math.round((y1 - y0) / spacing));
    const places = [];
    for (let c = 0; c < nx * ny; ++c)
        places.push([x0 + (Math.floor(c / ny) + 0.5) / nx * (x1 - x0), y0 + (c % ny + 0.5) / ny * (y1 - y0)]);
    const around = [];
    for (let ring = 1; ring <= WITHIN_SPLINE_RINGS; ++ring) {
        const reach = spacing / 2 ** ring;
        for (const point of points) {
            if (point.ring)
                continue;
            const group = [];
            for (let a = 0; a < 8; ++a) {
                const place = [point.position[0] + reach * Math.cos(Math.PI * (a + ring / 2) / 4), point.position[1] + reach * Math.sin(Math.PI * (a + ring / 2) / 4)];
                if (place[0] > x0 && place[0] < x1 && place[1] > y0 && place[1] < y1) {
                    group.push(places.length);
                    places.push(place);
                }
            }
            around.push(group);
        }
    }
    // A place that's at one of the spline's own points is that point's.
    const taken = places.map(place => points.some(point => Math.hypot(point.position[0] - place[0], point.position[1] - place[1]) < 1e-9 * spacing));
    return { places, around, taken, nx, ny };
}

// The points that keep a spline within its stops' colors, component by component: where the sheet would go past the
// range it's as if there were more stops, each holding it at the end of the range and pushing one way only. So the
// bounded sheet is the spline's own sum with centers added, found a few at a time:
//
// 1. Fit the spline through the stops' points and whatever is held so far.
// 2. Drop any held point whose weight pulls the sheet toward its end of the range: it would stay within without it.
// 3. Else look at the sheet at the places of lookedAt(): a grid over the box, and rings closing in on each stop.
//    Where it's more than a tolerance past the range, hold the place that's furthest past among its neighbors, or
//    in its ring.
// 4. Until nothing is dropped or added.
//
// It's the sheet that bends least among those that have the stops' colors and are within their range at the places
// looked at. `points` are the spline's own, in its units; `box` is the gradient box in them and `spacing` the grid's.
// Returns the added places, how many each component holds, and the solution as fitSpline has it: a row for each
// point, each added place, and each term. Null if a solve fails.
const WITHIN_SPLINE_GRID = 32, WITHIN_SPLINE_TOLERANCE = 0.002, WITHIN_SPLINE_ROUNDS = 200, WITHIN_SPLINE_MOST = 240, WITHIN_SPLINE_RINGS = 5;
function heldPoints(points, terms, term, tension, [x0, y0, x1, y1], spacing) {
    const { places, around, taken, nx, ny } = lookedAt(points, [x0, y0, x1, y1], spacing);
    const all = places.length, fixed = points.length;
    const column = (position, itsTension) => Float64Array.from(places, place => splineBasis((place[0] - position[0]) ** 2 + (place[1] - position[1]) ** 2, itsTension));
    const fixedColumns = points.map(point => column(point.position, point.tension));
    const termColumns = terms.map((_, k) => Float64Array.from(places, place => term(k, place)));
    const columns = new Map();
    // An added point's weight where it holds the sheet down from the top of the range has this sign.
    const sign = tension ? 1 : -1;
    const sets = [], weights = [], each = [];
    let rounds = 0, finished = true;
    for (let k = 0; k < 4; ++k) {
        const values = points.map(point => point.color[k]);
        const low = Math.min(...values), high = Math.max(...values), tolerance = WITHIN_SPLINE_TOLERANCE * (high - low);
        const holds = new Map();
        let solved = null, round = 0, done = false;
        for (; round < WITHIN_SPLINE_ROUNDS && !done; ++round) {
            const keys = [...holds.keys()], centers = [...points.map(point => [point.position, point.tension]), ...keys.map(c => [places[c], tension])];
            const size = centers.length + terms.length, matrix = new Float64Array(size * size);
            const right = Array.from({ length: size }, (_, i) => [i < fixed ? values[i] : i < centers.length ? (holds.get(keys[i - fixed]) > 0 ? high : low) : 0, 0, 0, 0]);
            for (let i = 0; i < centers.length; ++i) {
                for (let j = 0; j < centers.length; ++j)
                    matrix[i * size + j] = splineBasis((centers[i][0][0] - centers[j][0][0]) ** 2 + (centers[i][0][1] - centers[j][0][1]) ** 2, centers[j][1]);
                for (let t = 0; t < terms.length; ++t)
                    matrix[i * size + centers.length + t] = matrix[(centers.length + t) * size + i] = term(t, centers[i][0]);
            }
            const answer = solveLinear(matrix, right, size);
            if (!answer)
                return null;
            solved = { keys, answer: answer.map(row => row[0]) };
            if (high - low < 1e-9)
                break;
            // All that pull the wrong way go at first; later only the worst, which can't go round in circles as easily.
            const wrong = keys.map((c, i) => [c, sign * holds.get(c) * solved.answer[fixed + i]]).filter(entry => entry[1] < -1e-10).sort((a, b) => a[1] - b[1]);
            if (wrong.length) {
                for (const [c] of round < WITHIN_SPLINE_ROUNDS / 2 ? wrong : wrong.slice(0, 1))
                    holds.delete(c);
                continue;
            }
            const sheet = new Float64Array(all);
            const add = (weight, values) => {
                for (let c = 0; c < all; ++c)
                    sheet[c] += weight * values[c];
            };
            fixedColumns.forEach((values, i) => add(solved.answer[i], values));
            keys.forEach((c, i) => add(solved.answer[fixed + i], columns.get(c)));
            termColumns.forEach((values, t) => add(solved.answer[centers.length + t], values));
            const past = Float64Array.from(sheet, v => Math.max(v - high, low - v));
            const hold = c => {
                holds.set(c, sheet[c] > high ? 1 : -1);
                if (!columns.has(c))
                    columns.set(c, column(places[c], tension));
            };
            done = true;
            const room = () => holds.size < WITHIN_SPLINE_MOST;
            for (let i = 0; i < nx && room(); ++i) {
                for (let j = 0; j < ny && room(); ++j) {
                    const c = i * ny + j;
                    if (past[c] <= tolerance || taken[c] || holds.has(c))
                        continue;
                    let top = true;
                    for (let a = -1; a <= 1 && top; ++a) {
                        for (let b = -1; b <= 1 && top; ++b) {
                            const other = (i + a) * ny + j + b;
                            if ((a || b) && i + a >= 0 && i + a < nx && j + b >= 0 && j + b < ny && (past[other] > past[c] || (past[other] === past[c] && other < c)))
                                top = false;
                        }
                    }
                    if (top) {
                        hold(c);
                        done = false;
                    }
                }
            }
            for (const group of around) {
                let top = -1;
                for (const c of group) {
                    if (past[c] > tolerance && !taken[c] && !holds.has(c) && (top < 0 || past[c] > past[top]))
                        top = c;
                }
                if (top >= 0 && room()) {
                    hold(top);
                    done = false;
                }
            }
        }
        // Out of rounds: the last set that was solved, which has the stops' colors whatever else.
        if (!done && high - low >= 1e-9)
            finished = false;
        rounds = Math.max(rounds, round);
        sets.push(solved.keys);
        weights.push(solved.answer);
        each.push(solved.keys.length);
    }
    // Every component's points together: a place one component holds has no weight in the others.
    const order = [...new Set(sets.flat())];
    const solution = [
        ...points.map((_, i) => weights.map(answer => answer[i])),
        ...order.map(c => sets.map((keys, k) => keys.includes(c) ? weights[k][fixed + keys.indexOf(c)] : 0)),
        ...terms.map((_, t) => weights.map((answer, k) => answer[fixed + sets[k].length + t])),
    ];
    return { positions: order.map(c => places[c]), solution, each, rounds, finished };
}

// solveLinear() for right sides of any width.
function solveColumns(matrix, values, size) {
    const width = values[0]?.length ?? 0;
    for (let column = 0; column < size; ++column) {
        let pivot = column;
        for (let row = column + 1; row < size; ++row) {
            if (Math.abs(matrix[row * size + column]) > Math.abs(matrix[pivot * size + column]))
                pivot = row;
        }
        if (Math.abs(matrix[pivot * size + column]) < 1e-12)
            return null;
        if (pivot !== column) {
            for (let i = 0; i < size; ++i)
                [matrix[pivot * size + i], matrix[column * size + i]] = [matrix[column * size + i], matrix[pivot * size + i]];
            [values[pivot], values[column]] = [values[column], values[pivot]];
        }
        for (let row = column + 1; row < size; ++row) {
            const factor = matrix[row * size + column] / matrix[column * size + column];
            if (!factor)
                continue;
            for (let i = column; i < size; ++i)
                matrix[row * size + i] -= factor * matrix[column * size + i];
            for (let c = 0; c < width; ++c)
                values[row][c] -= factor * values[column][c];
        }
    }
    for (let row = size; row--;) {
        for (let i = row + 1; i < size; ++i) {
            for (let c = 0; c < width; ++c)
                values[row][c] -= matrix[row * size + i] * values[i][c];
        }
        for (let c = 0; c < width; ++c)
            values[row][c] /= matrix[row * size + row];
    }
    return values;
}

// The convex hull of some colors, of any number of components: its faces as a normal of length one and an offset,
// with normal . color <= offset for every one of the colors. Colors that differ in fewer directions than they have
// components, all on a line or in a plane, have the hull they have there, with normals along those directions: two
// ends, or a polygon's edges. `dimension` is how many directions. Every set of that many colors is tried as a face:
// there are few colors.
function colorHull(colors) {
    const dot = (a, b) => a.reduce((sum, v, k) => sum + v * b[k], 0);
    const from = color => color.map((v, k) => v - colors[0][k]);
    const span = [];
    while (span.length < colors[0].length) {
        let best = null, size = 1e-6;
        for (const color of colors) {
            let rest = from(color);
            for (const direction of span) {
                const along = dot(rest, direction);
                rest = rest.map((v, k) => v - along * direction[k]);
            }
            const length = Math.hypot(...rest);
            if (length > size) {
                size = length;
                best = rest.map(v => v / length);
            }
        }
        if (!best)
            break;
        span.push(best);
    }
    const dimension = span.length;
    // The colors in those directions, each once.
    const all = colors.map(color => span.map(direction => dot(from(color), direction)));
    const own = all.filter((p, i) => all.findIndex(q => q.every((v, k) => Math.abs(v - p[k]) < 1e-9)) === i);
    const faces = [], count = own.length, flat = Float64Array.from(own.flat());
    // The plane across `normal` through color `p`, if every color is on one side of it, or either way round if they're
    // all in it. Most planes have colors on both sides, and are given up at the first that shows it.
    const normal = new Float64Array(4);
    const through = p => {
        let length = 0;
        for (let k = 0; k < dimension; ++k)
            length += normal[k] * normal[k];
        length = Math.sqrt(length);
        if (length < 1e-7)
            return;
        let at = 0, high = 0, low = 0;
        for (let k = 0; k < dimension; ++k) {
            normal[k] /= length;
            at += normal[k] * flat[p * dimension + k];
        }
        for (let q = 0; q < count; ++q) {
            let along = -at;
            for (let k = 0; k < dimension; ++k)
                along += normal[k] * flat[q * dimension + k];
            high = Math.max(high, along);
            low = Math.min(low, along);
            if (high >= 1e-9 && low <= -1e-9)
                return;
        }
        const add = (n, offset) => {
            if (!faces.some(face => dot(face.n, n) > 1 - 1e-6 && Math.abs(face.offset - offset) < 1e-6))
                faces.push({ n, offset });
        };
        const n = Array.from(normal.subarray(0, dimension));
        if (high < 1e-9)
            add(n, at + high);
        if (low > -1e-9)
            add(n.map(v => -v), -(at + low));
    };
    // A face through `dimension` of the colors: its normal is across all the differences between them.
    const edge = (a, b, k) => flat[b * dimension + k] - flat[a * dimension + k];
    for (let a = 0; a < count; ++a) {
        if (dimension === 1) {
            normal[0] = 1;
            through(a);
            continue;
        }
        for (let b = a + 1; b < count; ++b) {
            const b0 = edge(a, b, 0), b1 = edge(a, b, 1);
            if (dimension === 2) {
                normal[0] = b1;
                normal[1] = -b0;
                through(a);
                continue;
            }
            const b2 = edge(a, b, 2);
            for (let c = b + 1; c < count; ++c) {
                const c0 = edge(a, c, 0), c1 = edge(a, c, 1), c2 = edge(a, c, 2);
                const across01 = b0 * c1 - b1 * c0, across02 = b0 * c2 - b2 * c0, across12 = b1 * c2 - b2 * c1;
                if (dimension === 3) {
                    normal[0] = across12;
                    normal[1] = -across02;
                    normal[2] = across01;
                    through(a);
                    continue;
                }
                const b3 = edge(a, b, 3), c3 = edge(a, c, 3);
                const across03 = b0 * c3 - b3 * c0, across13 = b1 * c3 - b3 * c1, across23 = b2 * c3 - b3 * c2;
                for (let d = c + 1; d < count; ++d) {
                    const d0 = edge(a, d, 0), d1 = edge(a, d, 1), d2 = edge(a, d, 2), d3 = edge(a, d, 3);
                    normal[0] = across12 * d3 - across13 * d2 + across23 * d1;
                    normal[1] = -(across02 * d3 - across03 * d2 + across23 * d0);
                    normal[2] = across01 * d3 - across03 * d1 + across13 * d0;
                    normal[3] = -(across01 * d2 - across02 * d1 + across12 * d0);
                    through(a);
                }
            }
        }
    }
    return {
        dimension,
        faces: faces.map(({ n, offset }) => {
            const normal = colors[0].map((_, k) => n.reduce((sum, v, j) => sum + v * span[j][k], 0));
            return { normal, offset: offset + dot(normal, colors[0]) };
        }),
    };
}

// The points that keep a spline within the convex hull of its stops' colors, where every color is a mix of the
// stops': heldPoints() with the bounds the hull's faces and not each component's range. A place is held at a face:
// the color there is on the face, and the added point's weight is some amount of the face's normal, pushing inward.
// So the components are solved together, and a place can be held at several faces, an edge or a corner of the hull.
//
// The spline's own system is the same every round. With it solved once for the stops' colors and once for each
// place held, as if the place were a center with a weight of one, what's left each round is a small system for how
// much each hold pushes.
//
// The components are each divided by their range first, so the tolerance means in each what it does in heldPoints().
// The hull is the same hull either way. Returns what heldPoints() does, and `hull`: its faces, its dimension, and
// how many holds there are. Null if the spline's system can't be solved or the colors are all one.
//
// `most` stops it after that many rounds, to show them: it then also has the places it would hold next, and those it
// would let go.
function heldInHull(points, terms, term, tension, [x0, y0, x1, y1], spacing, most = WITHIN_SPLINE_ROUNDS) {
    const { places, around, taken, nx, ny } = lookedAt(points, [x0, y0, x1, y1], spacing);
    const all = places.length, fixed = points.length, size = fixed + terms.length;
    const ranges = [0, 1, 2, 3].map(k => {
        const values = points.map(point => point.color[k]), range = Math.max(...values) - Math.min(...values);
        return range > 1e-9 ? range : 1;
    });
    const colors = points.map(point => point.color.map((v, k) => v / ranges[k]));
    const { faces, dimension } = colorHull(colors), F = faces.length;
    if (!dimension)
        return null;
    const basis = (a, b, itsTension) => splineBasis((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, itsTension);
    const system = () => {
        const matrix = new Float64Array(size * size);
        for (let i = 0; i < fixed; ++i) {
            for (let j = 0; j < fixed; ++j)
                matrix[i * size + j] = basis(points[i].position, points[j].position, points[j].tension);
            for (let t = 0; t < terms.length; ++t)
                matrix[i * size + fixed + t] = matrix[(fixed + t) * size + i] = term(t, points[i].position);
        }
        return matrix;
    };
    // U from a point to every place. Between two of the grid's places it's one of nx × ny numbers, whichever two.
    const column = (position, itsTension) => {
        const values = new Float64Array(all);
        for (let c = 0; c < all; ++c)
            values[c] = basis(places[c], position, itsTension);
        return values;
    };
    const cells = nx * ny, steps = new Float64Array(cells);
    for (let c = 0; c < cells; ++c)
        steps[c] = basis(places[c], places[0], tension);
    const columnOf = place => {
        let values;
        if (place < cells) {
            const i = Math.floor(place / ny), j = place % ny;
            values = new Float64Array(all);
            for (let a = 0, c = 0; a < nx; ++a) {
                const row = Math.abs(a - i) * ny;
                for (let b = 0; b < ny; ++b, ++c)
                    values[c] = steps[row + Math.abs(b - j)];
            }
            for (let c = cells; c < all; ++c)
                values[c] = basis(places[c], places[place], tension);
        } else
            values = column(places[place], tension);
        return values;
    };
    // The spline's own points' and terms' parts at every place.
    const parts = [...points.map(point => column(point.position, point.tension)), ...terms.map((_, k) => Float64Array.from(places, place => term(k, place)))];
    // Adds each part times its weight to a sheet, four at a time, which is one trip over the sheet for four parts.
    const addUp = (sheet, parts, weights) => {
        let i = 0;
        for (; i + 4 <= parts.length; i += 4) {
            const p0 = parts[i], p1 = parts[i + 1], p2 = parts[i + 2], p3 = parts[i + 3];
            const w0 = weights[i], w1 = weights[i + 1], w2 = weights[i + 2], w3 = weights[i + 3];
            for (let c = 0; c < all; ++c)
                sheet[c] += w0 * p0[c] + w1 * p1[c] + w2 * p2[c] + w3 * p3[c];
        }
        for (; i < parts.length; ++i) {
            const part = parts[i], weight = weights[i];
            for (let c = 0; c < all; ++c)
                sheet[c] += weight * part[c];
        }
        return sheet;
    };
    // The inverse of the spline's own system, since every hold needs an answer from it.
    const inverse = solveColumns(system(), Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => i === j ? 1 : 0)), size);
    if (!inverse)
        return null;
    const free = inverse.map(row => [0, 1, 2, 3].map(k => colors.reduce((sum, color, i) => sum + row[i] * color[k], 0)));
    const freeSheets = [0, 1, 2, 3].map(k => addUp(new Float64Array(all), parts, free.map(row => row[k])));
    // For a place held: the weights the spline's points take against a center there with a weight of one.
    const answers = new Map();
    const answerTo = place => {
        let weights = answers.get(place);
        if (!weights) {
            const pull = Array.from({ length: size }, (_, i) => i < fixed ? basis(points[i].position, places[place], tension) : term(i - fixed, places[place]));
            weights = Float64Array.from(inverse, row => row.reduce((sum, v, i) => sum + v * pull[i], 0));
            answers.set(place, weights);
        }
        return weights;
    };
    // What a center at a place, with the spline's points against it, does at every place.
    const pulls = new Map();
    const pullOf = place => {
        let pull = pulls.get(place);
        if (!pull) {
            pull = addUp(columnOf(place), parts, answerTo(place).map(v => -v));
            pulls.set(place, pull);
        }
        return pull;
    };
    const sign = tension ? 1 : -1;
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    // A hold is a place and a face, as place * F + face.
    const holds = new Set();
    let solved = { keys: [], pushes: [] }, round = 0, done = false, finished = true;
    // With one tension the holds' system is symmetric and, but for its sign, positive definite. So it's taken apart as
    // L Lᵀ, and from round to round L is kept as far as the first hold that has gone: holds are only added at the end.
    // It isn't definite with no tension and stops all on a line, whose spline is missing a slope across it.
    const definite = points.every(point => point.tension === tension) && (tension > 0 || terms.length === 3);
    let lower = [], lowerKeys = [];
    const pushesFor = keys => {
        const count = keys.length, at = keys.map(key => Math.floor(key / F)), normals = keys.map(key => faces[key % F].normal);
        const right = keys.map((key, a) => faces[key % F].offset - freeSheets.reduce((sum, sheet, k) => sum + normals[a][k] * sheet[at[a]], 0));
        const solveOutright = () => {
            const matrix = new Float64Array(count * count);
            for (let a = 0; a < count; ++a) {
                for (let b = 0; b < count; ++b)
                    matrix[a * count + b] = dot(normals[a], normals[b]) * pullOf(at[b])[at[a]];
            }
            return solveColumns(matrix, right.map(v => [v]), count)?.map(row => row[0]);
        };
        if (!definite)
            return solveOutright();
        let kept = 0;
        while (kept < lowerKeys.length && lowerKeys[kept] === keys[kept])
            ++kept;
        lower.length = kept;
        lowerKeys = keys;
        for (let a = kept; a < count; ++a) {
            const row = new Float64Array(a + 1), pull = pullOf(at[a]), [n0, n1, n2, n3] = normals[a];
            for (let b = 0; b <= a; ++b) {
                const other = b < a ? lower[b] : row, normal = normals[b];
                let value = -sign * (n0 * normal[0] + n1 * normal[1] + n2 * normal[2] + n3 * normal[3]) * pull[at[b]];
                for (let i = 0; i < b; ++i)
                    value -= row[i] * other[i];
                if (b < a)
                    row[b] = value / other[b];
                else if (value > 1e-14)
                    row[a] = Math.sqrt(value);
                else {
                    lowerKeys = keys.slice(0, a);
                    return solveOutright();
                }
            }
            lower.push(row);
        }
        const pushes = right.map(v => -sign * v);
        for (let a = 0; a < count; ++a) {
            const row = lower[a];
            let value = pushes[a];
            for (let i = 0; i < a; ++i)
                value -= row[i] * pushes[i];
            pushes[a] = value / row[a];
        }
        for (let a = count; a--;) {
            const row = lower[a], value = pushes[a] /= row[a];
            for (let i = 0; i < a; ++i)
                pushes[i] -= row[i] * value;
        }
        return pushes;
    };
    // The weights of the centers at the held places: their holds' pushes along the faces' normals.
    const weightsAt = ({ keys, pushes }) => {
        const added = new Map();
        keys.forEach((key, a) => {
            const place = Math.floor(key / F), normal = faces[key % F].normal;
            if (!added.has(place))
                added.set(place, [0, 0, 0, 0]);
            const weights = added.get(place);
            for (let k = 0; k < 4; ++k)
                weights[k] += pushes[a] * normal[k];
        });
        return added;
    };
    for (; round < most && !done; ++round) {
        const keys = [...holds], pushes = pushesFor(keys);
        if (!pushes) {
            finished = false;
            break;
        }
        solved = { keys, pushes };
        const wrong = keys.map((key, a) => [key, sign * pushes[a]]).filter(entry => entry[1] < -1e-10).sort((a, b) => a[1] - b[1]);
        if (wrong.length) {
            for (const [key] of round < WITHIN_SPLINE_ROUNDS / 2 ? wrong : wrong.slice(0, 1))
                holds.delete(key);
            continue;
        }
        const held = new Uint8Array(all);
        for (const key of keys)
            ++held[Math.floor(key / F)];
        const added = weightsAt(solved), centers = [...added.keys()].map(pullOf);
        const sheets = freeSheets.map((sheet, k) => faces.some(face => face.normal[k]) ? addUp(sheet.slice(), centers, [...added.values()].map(row => row[k])) : sheet);
        // How far past its furthest face each place is, of the faces it isn't held at.
        const past = new Float64Array(all).fill(-Infinity), which = new Int32Array(all), [s0, s1, s2, s3] = sheets;
        for (let f = 0; f < F; ++f) {
            const { normal: [n0, n1, n2, n3], offset } = faces[f];
            for (let c = 0; c < all; ++c) {
                const v = n0 * s0[c] + n1 * s1[c] + n2 * s2[c] + n3 * s3[c] - offset;
                if (v > past[c] && !(held[c] && holds.has(c * F + f))) {
                    past[c] = v;
                    which[c] = f;
                }
            }
        }
        done = true;
        const room = () => holds.size < WITHIN_SPLINE_MOST;
        const open = c => past[c] > WITHIN_SPLINE_TOLERANCE && held[c] < dimension;
        for (let i = 0; i < nx && room(); ++i) {
            for (let j = 0; j < ny && room(); ++j) {
                const c = i * ny + j;
                if (!open(c) || taken[c])
                    continue;
                let top = true;
                for (let a = -1; a <= 1 && top; ++a) {
                    for (let b = -1; b <= 1 && top; ++b) {
                        const other = (i + a) * ny + j + b;
                        if ((a || b) && i + a >= 0 && i + a < nx && j + b >= 0 && j + b < ny && (past[other] > past[c] || (past[other] === past[c] && other < c)))
                            top = false;
                    }
                }
                if (top) {
                    holds.add(c * F + which[c]);
                    done = false;
                }
            }
        }
        for (const group of around) {
            let top = -1;
            for (const c of group) {
                if (open(c) && !taken[c] && (top < 0 || past[c] > past[top]))
                    top = c;
            }
            if (top >= 0 && room()) {
                holds.add(top * F + which[top]);
                done = false;
            }
        }
    }
    if (!done)
        finished = false;
    // The spline's own weights with every hold's push taken off them, and each added place's weight, in the components
    // as they were given.
    const added = weightsAt(solved), order = [...added.keys()], own = free.map(row => row.slice());
    for (const [place, weights] of added) {
        const against = answerTo(place);
        for (let i = 0; i < size; ++i) {
            for (let k = 0; k < 4; ++k)
                own[i][k] -= weights[k] * against[i];
        }
    }
    const scaled = row => row.map((v, k) => v * ranges[k]);
    const before = new Set(solved.keys), placesOf = keys => [...new Set(keys.map(key => Math.floor(key / F)))].map(c => places[c]);
    return {
        positions: order.map(c => places[c]), solution: [...own.slice(0, fixed), ...added.values(), ...own.slice(fixed)].map(scaled),
        next: placesOf([...holds].filter(key => !before.has(key))), gone: placesOf([...before].filter(key => !holds.has(key))),
        each: [solved.keys.length], rounds: round, finished, hull: { faces: F, dimension, holds: solved.keys.length },
    };
}

// The spline through the stops as they are, for the overlay, the numbers and a new stop's color: fit once for each
// change to the stops, the box or the space.
let fittedSpline = null, fittedDefinition = null;
function currentSpline(model = "spline") {
    if (model === "definition") {
        const key = JSON.stringify([state.stops, state.width, state.height, state.space]);
        if (fittedDefinition?.key !== key)
            fittedDefinition = { key, spline: fitSpline(stopColors(), "hull", true) };
        return fittedDefinition.spline;
    }
    const key = JSON.stringify([state.stops, state.width, state.height, state.space, state.tension, state.tensionIn, state.seriesStops, splineWithin()]);
    if (fittedSpline?.key !== key)
        fittedSpline = { key, spline: fitSpline(stopColors(), splineWithin()) };
    return fittedSpline.spline;
}

// How many rounds the bounded spline's solve takes, and the one Its rounds, one at a time shows. The first is the sheet
// with nothing holding it in.
const definitionRounds = () => currentSpline("definition").within?.rounds ?? 1;
const shownRound = () => Math.min(state.round, definitionRounds());

// The bounded spline as the chosen view has it: solved, before it's held, or after the first few rounds.
let fittedRounds = null;
function viewDefinition() {
    const whole = currentSpline("definition");
    if (state.view === "unheld")
        return fitSpline(stopColors(), false, true);
    if (state.view !== "rounds" || shownRound() >= definitionRounds())
        return whole;
    if (fittedRounds?.whole !== whole)
        fittedRounds = { whole, rounds: new Map() };
    if (!fittedRounds.rounds.has(shownRound()))
        fittedRounds.rounds.set(shownRound(), fitSpline(stopColors(), "hull", true, shownRound()));
    return fittedRounds.rounds.get(shownRound());
}

// How many of the stops' terms Adding up the stops' terms adds.
const shownTerms = () => Math.min(state.terms, state.stops.length);

// The part of a spline the chosen view shows: all of it, its linear part, that and the selected stop's term, or that
// and the first few stops' terms. The points added to hold it come with the last stop's.
function viewSpline(spline) {
    const terms = state.view === "terms";
    if ((state.view !== "plane" && state.view !== "term" && !terms) || (terms && shownTerms() === state.stops.length))
        return spline;
    const own = spline.centers.map((_, i) => i).filter(i => terms ? spline.stops[i] >= 0 && spline.stops[i] < shownTerms() : state.view === "term" && spline.stops[i] === selection);
    return {
        ...spline, centers: own.map(i => spline.centers[i]), stops: own.map(i => spline.stops[i]), rings: own.map(i => spline.rings[i]),
        tensions: own.map(i => spline.tensions[i]), held: own.map(() => false),
    };
}

// U(r) around the selected stop alone, as a gray the influence's colors show: 0 at the stop and at r = 1. In
// tension it's 0 at the stop and scaled to be 1 at r = 1.
function basisSpline(spline) {
    const center = spline.stops.indexOf(selection);
    const height = spline.tension && center >= 0 ? 1 / tenseBasis(spline.tensions[center]) : 1;
    return {
        ...spline, polynomial: [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
        centers: center < 0 ? [] : [[...spline.centers[center].slice(0, 2), height, height, height, 0]], stops: center < 0 ? [] : [selection],
        rings: center < 0 ? [] : [false], tensions: center < 0 ? [] : [spline.tensions[center]],
    };
}

// The spline's color at a point, 0 to 1 across and down the box: premultiplied, in the interpolation space.
function splineColor(spline, p) {
    const [sx, sy] = spline.boxScale;
    const x = (p[0] * sx - spline.origin[0]) / spline.scale, y = (p[1] * sy - spline.origin[1]) / spline.scale;
    const color = [0, 1, 2, 3].map(k => spline.polynomial[k] + spline.polynomial[4 + k] * x + spline.polynomial[8 + k] * y);
    for (const [i, [cx, cy, ...weight]] of spline.centers.entries()) {
        const basis = splineBasis((x - cx) ** 2 + (y - cy) ** 2, spline.tension ? spline.tensions[i] : 0);
        for (let k = 0; k < 4; ++k)
            color[k] += weight[k] * basis;
    }
    return color;
}

// MARK: - Keeping within the stops' colors

// What's done with a color past the stops' colors, in the thin plate spline's box and the biharmonic series': nothing;
// each component clamped to the range of the stops' own; or eased into it.
// Or the gradient is solved within them: each component within its range, or the color within the colors' hull.
const LIMITS = ["none", "clamp", "ease", "within", "hull"];
// How the spline is solved within the stops' colors, if it is: false, true for component by component, or "hull".
const splineWithin = () => state.limit === "hull" ? "hull" : state.limit === "within";

// How much of a component's range easing can bend, at each end of it.
const EASE_SHARE = 0.25;

// The limits for the stops' colors as the renderer takes them: each component's least and greatest among the stops,
// and for easing a knee at each end, the part of the range that's bent so that the component comes to the end level
// and with no crease. A knee stops short of the next stop's component, so every stop keeps its color.
function stopLimits(colors) {
    const limit = { low: [], high: [], lowKnee: [], highKnee: [] };
    for (let k = 0; k < 4; ++k) {
        const values = colors.map(color => color[k]);
        const low = Math.min(...values), high = Math.max(...values);
        const inside = values.filter(v => v > low + 1e-9 && v < high - 1e-9);
        const share = state.limit === "ease" ? EASE_SHARE * (high - low) : 0;
        limit.low.push(low);
        limit.high.push(high);
        limit.lowKnee.push(Math.min(share, Math.min(...inside, high) - low));
        limit.highKnee.push(Math.min(share, high - Math.max(...inside, low)));
    }
    return limit;
}

// A component within its limits, as limited() in LIMIT_SHADER has it.
function limitedComponent(v, { low, high, lowKnee, highKnee }, k) {
    const eased = t => t + t * t - t * t * t;
    if (v > high[k] - highKnee[k])
        return highKnee[k] > 0 ? high[k] - highKnee[k] + highKnee[k] * eased(Math.min(1, (v - (high[k] - highKnee[k])) / highKnee[k])) : high[k];
    if (v < low[k] + lowKnee[k])
        return lowKnee[k] > 0 ? low[k] + lowKnee[k] - lowKnee[k] * eased(Math.min(1, (low[k] + lowKnee[k] - v) / lowKnee[k])) : low[k];
    return v;
}

// A model's color as its box has it: clamped or eased into the stops' colors, if that's what's chosen.
function keptColor(color, model) {
    if ((model !== "spline" && model !== "series") || (state.limit !== "clamp" && state.limit !== "ease"))
        return color;
    const limit = stopLimits(stopColors());
    return color.map((v, k) => limitedComponent(v, limit, k));
}

// A renderer's limit as its shader takes it, or one that's off.
function packedLimit(limit) {
    const data = new ArrayBuffer(80);
    if (limit) {
        new Float32Array(data, 0, 16).set([...limit.low, ...limit.high, ...limit.lowKnee, ...limit.highKnee]);
        new Uint32Array(data, 64, 1)[0] = 1;
    }
    return data;
}

// limited(color): a color with each component kept to its limits. Past an end it's the end. In a knee before it,
// t + t² − t³ takes the component from where the knee starts, going as it was, to the end, level: no crease, and
// what's in the knee is moved toward the end. `binding` is where a shader has the limits.
const limitShader = binding => `
struct Limit {
    low: vec4f,
    high: vec4f,
    lowKnee: vec4f,
    highKnee: vec4f,
    kept: u32,
}
@group(0) @binding(${binding}) var<uniform> limit: Limit;

fn eased(t: vec4f) -> vec4f {
    return t + t * t - t * t * t;
}

fn limited(color: vec4f) -> vec4f {
    if (limit.kept == 0u) {
        return color;
    }
    let top = limit.high - limit.highKnee;
    let above = top + limit.highKnee * eased(saturate((color - top) / max(limit.highKnee, vec4f(1e-20))));
    let bottom = limit.low + limit.lowKnee;
    let below = bottom - limit.lowKnee * eased(saturate((bottom - color) / max(limit.lowKnee, vec4f(1e-20))));
    return select(select(color, above, color > top), below, color < bottom);
}
`;

// Writes the spline's color into each texel of a grid, at the texel's center. The window is the part of the grid
// the box takes up, which is all of it unless the edges are open.
const SPLINE_SHADER = `
struct Spline {
    window: vec4f,
    boxScale: vec2f,
    origin: vec2f,
    scale: f32,
    count: u32,
    tension: f32,
    polynomial: array<vec4f, 3>,
}
struct Center {
    position: vec2f,
    tension: f32,
    weight: vec4f,
}
@group(0) @binding(0) var<uniform> spline: Spline;
@group(0) @binding(1) var<storage, read> centers: array<Center>;
@group(0) @binding(2) var splineOut: texture_storage_2d<rgba32float, write>;
${limitShader(3)}
${shiftShader(4)}
${SPLINE_BASIS_SHADER}
@compute @workgroup_size(8, 8)
fn splineEvaluate(@builtin(global_invocation_id) id: vec3<u32>) {
    let size = textureDimensions(splineOut);
    if (id.x >= size.x || id.y >= size.y) {
        return;
    }
    let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
    let p = (shifted((uv - spline.window.xy) / spline.window.zw * spline.boxScale) - spline.origin) / spline.scale;
    var color = spline.polynomial[0] + spline.polynomial[1] * p.x + spline.polynomial[2] * p.y;
    for (var i = 0u; i < spline.count; i++) {
        let offset = p - centers[i].position;
        color += centers[i].weight * splineBasis(dot(offset, offset), select(0.0, centers[i].tension, spline.tension > 0.0));
    }
    textureStore(splineOut, vec2<i32>(id.xy), limited(color));
}
`;

// Draws the spline itself: each fragment evaluates it at its pixel's center, as WebKit's
// FreeformGradientRendererMetal does, and takes the color to the screen as the renderer's own display does. Appended
// to the renderer's shader, for its vertex stage, toSRGB() and ditherNoise().
const SPLINE_PIXEL_SHADER = `
struct SplinePixel {
    boxScale: vec2f,
    origin: vec2f,
    scale: f32,
    count: u32,
    tension: f32,
    polynomial: array<vec4f, 3>,
}
struct SplinePixelCenter {
    position: vec2f,
    tension: f32,
    weight: vec4f,
}
@group(0) @binding(30) var<uniform> splinePixel: SplinePixel;
@group(0) @binding(31) var<storage, read> splinePixelCenters: array<SplinePixelCenter>;
${limitShader(32)}
${shiftShader(33)}
${SPLINE_BASIS_SHADER}
@fragment
fn splinePixelFragment(input: DisplayVertex) -> @location(0) vec4<f32> {
    let p = (shifted(input.uv * splinePixel.boxScale) - splinePixel.origin) / splinePixel.scale;
    var value = splinePixel.polynomial[0] + splinePixel.polynomial[1] * p.x + splinePixel.polynomial[2] * p.y;
    for (var i = 0u; i < splinePixel.count; i++) {
        let offset = p - splinePixelCenters[i].position;
        value += splinePixelCenters[i].weight * splineBasis(dot(offset, offset), select(0.0, splinePixelCenters[i].tension, splinePixel.tension > 0.0));
    }
    let color = toSRGB(limited(value), display.space);
    let encoded = saturate(color.rgb + (ditherNoise(input.position.xy) - 0.5) / 255.0);
    return vec4<f32>(encoded * color.a, color.a);
}
`;

// How the thin plate spline's gradient is drawn: at every pixel, or from the grid the other models solve on.
const SPLINE_DRAWINGS = ["pixel", "grid"];

// The thin plate spline as a model beside the grid ones. It has nothing to solve on the grid: the spline is fit to
// the stops on the CPU, a small system, and each texel of every level takes the spline's color at its center. From
// there it's visualized and read back as the grid models' solutions are, so the grid only samples it. The gradient
// itself is drawn from the grid too, or with `perPixel`, from the spline at every pixel.
class SplineRenderer extends WebGPUFreeformGradientRenderer {
    constructor(device, options) {
        super(device, options);
        const module = device.createShaderModule({ code: SPLINE_SHADER });
        this.splinePipeline = device.createComputePipeline({ layout: "auto", compute: { module, entryPoint: "splineEvaluate" } });
        this.splineUniforms = device.createBuffer({ size: 96, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.centerBuffer = null;
        const pixelModule = device.createShaderModule({ code: options.shader + SPLINE_PIXEL_SHADER });
        this.pixelPipeline = device.createRenderPipeline({
            layout: "auto",
            vertex: { module: pixelModule, entryPoint: "freeformDisplayVertex" },
            fragment: { module: pixelModule, entryPoint: "splinePixelFragment", targets: [{ format: options.format }] },
            primitive: { topology: "triangle-list" },
        });
        this.pixelUniforms = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.limitUniforms = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    }

    encode(encoder, view, width, height) {
        const { device, gradient } = this;
        // The centers are packed when the grid is filled, so the grid comes first.
        if (!gradient?.perPixel || gradient.isEmpty || !this.centerBuffer || !this.solvedSize)
            return super.encode(encoder, view, width, height);
        const display = new ArrayBuffer(32);
        new Uint32Array(display, 0, 4).set([gradient.space, gradient.outputIsDisplayP3 ?? 0, gradient.gamutMapping ?? 0, 0]);
        new Float32Array(display, 16, 4).set(gradient.window ?? [0, 0, 1, 1]);
        device.queue.writeBuffer(this.displayUniforms, 0, display);
        const { boxScale, origin, scale, polynomial, centers } = gradient.spline;
        const uniforms = new ArrayBuffer(80);
        new Float32Array(uniforms, 0, 5).set([...boxScale, ...origin, scale]);
        new Uint32Array(uniforms, 20, 1)[0] = centers.length;
        new Float32Array(uniforms, 24, 1)[0] = gradient.spline.tension ?? 0;
        new Float32Array(uniforms, 32, 12).set(polynomial);
        device.queue.writeBuffer(this.pixelUniforms, 0, uniforms);
        const pass = encoder.beginRenderPass({
            colorAttachments: [{ view, clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: "clear", storeOp: "store" }],
        });
        pass.setPipeline(this.pixelPipeline);
        pass.setBindGroup(0, this.bindGroup(this.pixelPipeline, [
            { binding: 0, resource: { buffer: this.displayUniforms } },
            { binding: 30, resource: { buffer: this.pixelUniforms } },
            { binding: 31, resource: { buffer: this.centerBuffer } },
            { binding: 32, resource: { buffer: this.limitUniforms } },
            { binding: 33, resource: { buffer: this.shiftBuffer } },
        ]));
        pass.draw(3);
        pass.end();
    }

    encodeSolve(encoder) {
        const { device, gradient, levels } = this;
        this.slots = new Map();
        this.slotData = new ArrayBuffer(uniformSlotBytes * uniformSlots);
        this.packSources();
        device.queue.writeBuffer(this.limitUniforms, 0, packedLimit(gradient.limit));
        this.pass = encoder.beginComputePass();
        const finest = levels[0];
        if (gradient.isEmpty) {
            this.fill(finest, [0, 0, 0, 0]);
        } else {
            // The box's proportions are the gradient's own: the renderer's are of the canvas, in whole pixels.
            const { boxScale, origin, scale, polynomial, centers } = gradient.spline;
            const uniforms = new ArrayBuffer(96);
            new Float32Array(uniforms, 0, 9).set([...(gradient.window ?? [0, 0, 1, 1]), ...boxScale, ...origin, scale]);
            new Uint32Array(uniforms, 36, 1)[0] = centers.length;
            new Float32Array(uniforms, 40, 1)[0] = gradient.spline.tension ?? 0;
            new Float32Array(uniforms, 48, 12).set(polynomial);
            device.queue.writeBuffer(this.splineUniforms, 0, uniforms);
            // A center is its position, then its weights from a multiple of 16 bytes.
            const packed = new Float32Array(Math.max(1, centers.length) * 8);
            centers.forEach(([x, y, ...weight], i) => packed.set([x, y, gradient.spline.tensions?.[i] ?? 0, 0, ...weight], i * 8));
            this.centerBuffer = this.storageBuffer(this.centerBuffer, packed);
            this.shiftBuffer = this.storageBuffer(this.shiftBuffer, packedShift(gradient.shift));
            for (let index = 0; index < levels.length; index++) {
                const level = levels[index];
                // What the stops hold, for the visualizations: the texel each is in.
                this.holdLevel(index);
                level.values.current = 0;
                this.pass.setPipeline(this.splinePipeline);
                this.pass.setBindGroup(0, this.bindGroup(this.splinePipeline, [
                    { binding: 0, resource: { buffer: this.splineUniforms } },
                    { binding: 1, resource: { buffer: this.centerBuffer } },
                    { binding: 2, resource: this.view(level.values.textures[0]) },
                    { binding: 3, resource: { buffer: this.limitUniforms } },
                    { binding: 4, resource: { buffer: this.shiftBuffer } },
                ]));
                this.pass.dispatchWorkgroups(Math.ceil(level.width / 8), Math.ceil(level.height / 8));
            }
        }
        this.pass.end();
        this.pass = null;
        device.queue.writeBuffer(this.uniforms, 0, this.slotData, 0, uniformSlotBytes * Math.max(this.slots.size, 1));
        this.makeEdges();
    }
}
MODEL_RENDERERS.spline = SplineRenderer;
MODEL_RENDERERS.definition = SplineRenderer;

// MARK: - Cosine series

// The biharmonic model in a box with mirrored edges, written down outright: no grid and nothing to iterate. The
// functions such a box allows are sums of cos(m π x / W) cos(n π y / H), each of which meets every side flat, and
// the squared Laplacian multiplies each by λ² = ((m π / W)² + (n π / H)²)². A stop at p pulls on the surface at one
// point, which in cosines is every one of them at once, so its surface is
//
//   G(x, p) = Σ ε(m) ε(n) cos(m π x / W) cos(n π y / H) cos(m π p.x / W) cos(n π p.y / H) / λ²
//
// over every m and n but both 0, where ε(0) is 1 and the others 2. The gradient is c + Σ wᵢ G(x, pᵢ), with the
// weights adding up to 0: they and c are what make it each stop's color at the stop, a small linear solve. With the
// weights known the gradient is itself a table of cosines, which is what's drawn.

// Σ over every n but 0 of cos(n π t) / (n π)⁴, for t from 0 to 2: a quartic.
const seriesQuartic = t => 2 * (1 / 90 - t * t / 12 + t ** 3 / 12 - t ** 4 / 48);

// Σ over every n, negative too, of cos(n π t) / (α² + (n π)²)², for t from 0 to 2 and α over 0: the sum one way
// across the box, in closed form. It's the derivative by α² of Σ cos(n π t) / (α² + (n π)²) =
// cosh(α (1 − t)) / (α sinh α), in falling exponentials so a large α doesn't overflow.
function seriesSummed(alpha, t) {
    const low = Math.exp(-alpha * t), high = Math.exp(-alpha * (2 - t)), under = 1 - Math.exp(-2 * alpha);
    const cosh = (low + high) / under, sinh = (low - high) / under, coth = (2 - under) / under;
    return (cosh * (1 + alpha * coth) - alpha * (1 - t) * sinh) / (2 * alpha ** 3);
}

// Tension: the sheet is also a stretched skin, ∆²u − τ²∆u = 0, which divides each cosine by λ (λ + τ²) in place of
// λ². τ is one over a length, here in the box's shorter side: nearer a stop than that length the sheet is as stiff as
// before, so a stop still holds it at a point, and further away it's the harmonic model's skin, which can't go past
// what holds it. 0 is no tension. Each of these is τ times the box's shorter side.
const SERIES_TENSIONS = [0, 1, 2, 3, 4, 5, 6, 8, 12, 16, 24, 32, 64];

// What the tension's length is measured in: the box's shorter side, or the stops' own scale, which is how far the
// farthest stop is from their center, the length the thin plate spline is fit in. In the stops' scale the same
// stops drawn larger or smaller, or in another box, have the same tension for their size.
//
// Or each stop has a tension of its own, the number over the distance to its nearest stop: stops close together
// are tight, and stops far apart loose. That's the spline's alone, and no longer one sheet's equation: each stop's U
// has its own tension. The series, which has one tension, takes the stops' scale then.
const TENSION_UNITS = ["box", "stops", "nearest"];
function stopsScale() {
    const [sx, sy] = boxScale();
    const places = state.stops.map(stop => [stop.p[0] * sx, stop.p[1] * sy]);
    const center = [0, 1].map(axis => places.reduce((sum, place) => sum + place[axis], 0) / Math.max(places.length, 1));
    const farthest = Math.max(0, ...places.map(place => Math.hypot(place[0] - center[0], place[1] - center[1])));
    return farthest > 0 ? farthest : 1;
}

// The tension as one over a length in the box's shorter side, which is what the fits take.
const boxTension = () => state.tensionIn === "box" ? state.tension : state.tension / stopsScale();

// Σ over every n, negative too, of cos(n π t) / (a² + (n π)²), for t from 0 to 2 and a over 0, in falling
// exponentials: cosh(a (1 − t)) / (a sinh a).
const seriesOnce = (a, t) => (Math.exp(-a * t) + Math.exp(-a * (2 - t))) / (a * (1 - Math.exp(-2 * a)));

// As seriesSummed and seriesQuartic, with tension: 1 / (λ (λ + β²)) is (1 / λ − 1 / (λ + β²)) / β², and each of
// those sums in closed form. β is τ times the length the sum is along, and over 0.
const tenseSummed = (alpha, beta, t) => (seriesOnce(alpha, t) - seriesOnce(Math.hypot(alpha, beta), t)) / (beta * beta);
const tenseQuartic = (beta, t) => (1 / 3 - t + t * t / 2 - seriesOnce(beta, t) + 1 / (beta * beta)) / (beta * beta);

// The most terms of the sum that's left. Unless a stop is very near an edge its terms fall off so fast that a few
// dozen are enough.
const SERIES_TERMS = 4000;

// Σ cos(m θ) / m³ over m from 1, for θ from 0 to 2π. Its second derivative is ln(2 sin(θ / 2)), whose own series,
// taken twice over, is this: with ζ(2k) / (k (2π)²ᵏ (2k + 1) (2k + 2)) for each power of θ from the fourth on.
const CUBES = Array.from({ length: 24 }, (_, i) => {
    const k = i + 1;
    let zeta = k === 1 ? Math.PI ** 2 / 6 : 0;
    for (let n = 40; n && k > 1; --n)
        zeta += k === 2 ? 0 : n ** (-2 * k);
    return (k === 2 ? Math.PI ** 4 / 90 : zeta) / (k * (2 * Math.PI) ** (2 * k) * (2 * k + 1) * (2 * k + 2));
});
function cosineCubes(turn) {
    const angle = Math.min(turn, 2 * Math.PI - turn), square = angle * angle;
    let sum = 0;
    for (let i = CUBES.length; i--;)
        sum = (sum + CUBES[i]) * square;
    return 1.2020569031595942 + (angle > 0 ? square * (Math.log(angle) / 2 - 0.75) : 0) - sum * square;
}

// G between (x, y) and (px, py) in a box `width` by `height`, the sum down the box in closed form and the sum
// across it term by term. cos(a) cos(b) is half the cosines of the difference and of the sum, hence the two of each.
//
// Between a stop and itself the terms fall off only as 1 / (2 α³), so that much is taken off each and added back
// outright, which leaves terms that fall off as fast as any.
function pullAcross(width, height, x, y, px, py, tension) {
    const beta = tension * height;
    const whole = beta ? t => tenseQuartic(beta, t) : seriesQuartic;
    const summed = beta ? (alpha, t) => tenseSummed(alpha, beta, t) : seriesSummed;
    const apart = Math.abs(y - py) / height, together = (y + py) / height;
    // Each term falls off as e to the minus α times this, but for those taken off.
    const distances = [apart, together, 2 - together], nearest = Math.min(...distances.map(v => v > 0 ? v : 2));
    const slow = distances.filter(v => !(v > 0)).length / 2;
    let sum = 0.5 * (whole(apart) + whole(together));
    for (let m = 1; m <= SERIES_TERMS; ++m) {
        const alpha = m * Math.PI * height / width;
        sum += Math.cos(m * Math.PI * x / width) * Math.cos(m * Math.PI * px / width) * (summed(alpha, apart) + summed(alpha, together) - slow / alpha ** 3);
        // With tension what's taken off leaves a fifth power, 3 β² / (8 α⁵), which takes longer to come to nothing.
        if (alpha * nearest > 36 && (!beta || !slow || beta * beta < 1e-12 * alpha ** 4))
            break;
    }
    if (slow)
        sum += slow * (width / (Math.PI * height)) ** 3 * (cosineCubes(Math.abs(x - px) * Math.PI / width) + cosineCubes((x + px) * Math.PI / width)) / 2;
    return sum * height ** 4;
}

// G between two points of the box, exactly: summed in closed form whichever way leaves the fewer terms.
function seriesPull(width, height, [x, y], [px, py], tension = 0) {
    const nearestDown = Math.min(Math.abs(y - py), y + py, 2 * height - y - py);
    const nearestAcross = Math.min(Math.abs(x - px), x + px, 2 * width - x - px);
    const down = nearestDown * height, across = nearestAcross * width;
    return down > across || (down === across && width <= height)
        ? pullAcross(width, height, x, y, px, py, tension) : pullAcross(height, width, y, x, py, px, tension);
}

// A place folded into 0 to `length`, as the box's mirrors show it: the box's edges are mirrors, so the plane is
// tiled with its reflections, and a stop outside the box is in one of them.
function folded(v, length) {
    const turn = ((v % (2 * length)) + 2 * length) % (2 * length);
    return turn > length ? 2 * length - turn : turn;
}

// What the series does with a stop outside its box: takes it where the box's mirrors show it, or grows its box to
// take the stop in where it is.
const SERIES_OUTSIDE = ["mirror", "grow"];

// The box the series is for, in units of the gradient box's shorter side, and where in it the gradient box's corner
// is: the gradient box, or with open edges one twice its size with the gradient box in its middle; and if the box
// grows, the least box that has that and every stop in it. Only the gradient box is drawn. Natural edges have no
// series, so they're as mirrored.
function seriesBox() {
    const [sx, sy] = boxScale();
    const low = openEdges() ? [-0.5 * sx, -0.5 * sy] : [0, 0], high = openEdges() ? [1.5 * sx, 1.5 * sy] : [sx, sy];
    if (state.outside === "grow") {
        for (const stop of state.stops) {
            [stop.p[0] * sx, stop.p[1] * sy].forEach((v, axis) => {
                low[axis] = Math.min(low[axis], v);
                high[axis] = Math.max(high[axis], v);
            });
        }
    }
    return { size: [high[0] - low[0], high[1] - low[1]], origin: [-low[0], -low[1]] };
}

// What a stop holds in the series: its point alone, or a disc out to its spread, as in the grid models. The series
// has only points to hold, so a disc is the stop's point and a ring of points around it, all the stop's color: the
// stiff sheet between them is then all but level. The ring's points are about 1.5% of the box's shorter side apart,
// at least 8 and at most 48. A ring alone holds the color around the disc and not the slope across its rim, and a
// wide disc would tilt inside it; so a disc of 3% or more has a second ring one step in, which holds the slope, and
// a sheet held level all round its rim is level inside. Where discs overlap, each keeps the part nearer its own
// stop: a ring's point that's nearer another stop than its own, or within 3% of being so, is left out, which leaves
// room between two colors for the sheet to get from one to the other.
//
// With each stop's tension its own, its disc is sized from its nearest stop too: 5% of the way there, and with its
// spread up to 40%, where two stops' discs are still a fifth of the way apart, so none overlap and none is left
// out. The ring's points are then 5% of that distance apart, 6 at the least, which is within 0.001 of any more,
// and the second ring is from 10%. Nothing about the gradient is then measured in the box.
const SERIES_STOPS = ["point", "disc"];
const NEAREST_DISC = 0.05, NEAREST_FULL_SPREAD = 0.4, NEAREST_SECOND_RING = 0.1;
// How far a stop is from its nearest other stop, in units of the box's shorter side, leaving out any at its own
// place; Infinity if there's none.
function nearestStop(i) {
    const [sx, sy] = boxScale();
    const stop = state.stops[i];
    let nearest = Infinity;
    state.stops.forEach((other, j) => {
        const apart = Math.hypot((other.p[0] - stop.p[0]) * sx, (other.p[1] - stop.p[1]) * sy);
        if (j !== i && apart > 0)
            nearest = Math.min(nearest, apart);
    });
    return nearest;
}
// The nearest stop's distance if discs are sized from it, and otherwise 0.
const discsFrom = i => state.tensionIn === "nearest" && state.tension > 0 && Number.isFinite(nearestStop(i)) ? nearestStop(i) : 0;
function seriesRadius(stop) {
    if (state.seriesStops !== "disc")
        return 0;
    const from = discsFrom(state.stops.indexOf(stop));
    return from ? from * (NEAREST_DISC + (NEAREST_FULL_SPREAD - NEAREST_DISC) * stop.spread / 100) : STOP_RADIUS + (FULL_SPREAD - STOP_RADIUS) * stop.spread / 100;
}
const ringCount = (radius, apart = 0.015, least = 8) => clamp(Math.round(2 * Math.PI * radius / apart), least, 48);
const SECOND_RING = 0.03;

// The places of a stop's ring, in units of the box's shorter side from the box's corner: none unless stops hold discs.
function ringPlaces(i) {
    const [sx, sy] = boxScale();
    const stop = state.stops[i];
    const center = [stop.p[0] * sx, stop.p[1] * sy];
    const radius = seriesRadius(stop);
    const from = discsFrom(i);
    const count = radius ? ringCount(radius, from ? NEAREST_DISC * from : undefined, from ? 6 : 8) : 0;
    const second = from ? radius >= NEAREST_SECOND_RING * from * (1 - 1e-9) : radius >= SECOND_RING;
    const rings = second ? [[radius, 0], [radius * (1 - 2 * Math.PI / count), 0.5]] : [[radius, 0]];
    const places = [];
    for (const [reach, turn] of rings) {
        for (let k = 0; k < count; ++k) {
            const angle = 2 * Math.PI * (k + turn) / count;
            const raw = [center[0] + reach * Math.cos(angle), center[1] + reach * Math.sin(angle)];
            const nearer = !from && state.stops.some((other, j) => j !== i && Math.hypot(raw[0] - other.p[0] * sx, raw[1] - other.p[1] * sy) < reach + SECOND_RING);
            if (!nearer)
                places.push(raw);
        }
    }
    return places;
}

// Where each stop is in the series' box, folded into it, and whether that moved it; and with discs, after each stop's
// own place, those of its ring. Where stops share a place, the last one is used, or with `every`, all of them.
function seriesPlaces(every = false) {
    const [sx, sy] = boxScale();
    const { size, origin } = seriesBox();
    const places = [];
    const add = (raw, stop, ring) => {
        const position = [folded(raw[0], size[0]), folded(raw[1], size[1])];
        const existing = every ? -1 : places.findIndex(place => place.position[0] === position[0] && place.position[1] === position[1]);
        if (existing >= 0)
            places.splice(existing, 1);
        places.push({ position, stop, ring, moved: Math.hypot(position[0] - raw[0], position[1] - raw[1]) > 1e-9 });
    };
    state.stops.forEach((stop, i) => {
        add([stop.p[0] * sx + origin[0], stop.p[1] * sy + origin[1]], i, false);
        for (const [x, y] of ringPlaces(i))
            add([x + origin[0], y + origin[1]], i, true);
    });
    return { size, origin, places };
}

// G between each two stops: worked out once for each change to where the stops are or to the box.
let seriesPulls = null;
function pullsBetween({ size, places }) {
    const key = JSON.stringify([size, places.map(place => place.position), boxTension()]);
    if (seriesPulls?.key !== key) {
        const count = places.length;
        const pulls = new Float64Array(count * count);
        for (let i = 0; i < count; ++i) {
            for (let j = i; j < count; ++j)
                pulls[i * count + j] = pulls[j * count + i] = seriesPull(...size, places[i].position, places[j].position, boxTension());
        }
        seriesPulls = { key, pulls };
    }
    return seriesPulls.pulls;
}

// The series through the stops: for each component, c plus a weight for each stop times G from it, the weights
// adding up to 0 and such that the series has each stop's color at the stop.
//
// `colors` are the stops' as the renderer takes them. `places` are the stops' in the series' box, `stops` the stop
// each is for, and `moved` whether the box's mirrors moved it.
function fitSeries(colors) {
    const box = seriesPlaces();
    const { size, origin, places } = box;
    const count = places.length;
    const result = {
        size, origin, places: places.map(place => place.position), stops: places.map(place => place.stop),
        moved: places.map(place => place.moved), rings: places.map(place => place.ring), weights: places.map(() => [0, 0, 0, 0]), constant: [0, 0, 0, 0],
        tension: boxTension(),
    };
    if (!count)
        return result;
    //     [ G   1 ] [ w ]   [ v ]
    //     [ 1^T 0 ] [ c ] = [ 0 ]
    const pulls = pullsBetween(box);
    const matrix = new Float64Array((count + 1) * (count + 1));
    const values = Array.from({ length: count + 1 }, () => [0, 0, 0, 0]);
    for (let i = 0; i < count; ++i) {
        for (let j = 0; j < count; ++j)
            matrix[i * (count + 1) + j] = pulls[i * count + j];
        matrix[i * (count + 1) + count] = matrix[count * (count + 1) + i] = 1;
        values[i] = colors[places[i].stop].slice();
    }
    const solution = solveLinear(matrix, values, count + 1);
    // Distinct places make the system solvable, so this is only reached through rounding: the first color.
    if (!solution)
        return { ...result, constant: colors[places[0].stop].slice() };
    return { ...result, weights: solution.slice(0, count), constant: solution[count] };
}

// The series as its table of cosines, `cosines` each way: four components for each m and n, m first, the one for m
// and n being ε(m) ε(n) / (λ (λ + τ²)) Σ wᵢ cos(m π pᵢ.x / W) cos(n π pᵢ.y / H). The first is the constant. A series that is
// `single` is one cosine alone, with an amplitude of 1.
function seriesTable(series, cosines) {
    const table = new Float32Array(cosines * cosines * 4);
    if (series.single) {
        const [m, n] = series.single.map(v => Math.min(v, cosines - 1));
        table[3] = 1;
        table.fill(1, (m * cosines + n) * 4, (m * cosines + n) * 4 + 3);
        return table;
    }
    const [width, height] = series.size, tension = series.tension ?? 0;
    const sums = new Float64Array(cosines * cosines * 4), down = new Float64Array(cosines);
    series.places.forEach(([x, y], i) => {
        const [w0, w1, w2, w3] = series.weights[i];
        for (let n = 0; n < cosines; ++n)
            down[n] = Math.cos(n * Math.PI * y / height);
        for (let m = 0, at = 0; m < cosines; ++m) {
            const across = Math.cos(m * Math.PI * x / width);
            for (let n = 0; n < cosines; ++n, at += 4) {
                const wave = across * down[n];
                sums[at] += wave * w0;
                sums[at + 1] += wave * w1;
                sums[at + 2] += wave * w2;
                sums[at + 3] += wave * w3;
            }
        }
    });
    for (let m = 0; m < cosines; ++m) {
        for (let n = m ? 0 : 1; n < cosines; ++n) {
            const lambda = (m * Math.PI / width) ** 2 + (n * Math.PI / height) ** 2;
            const scale = (m ? 2 : 1) * (n ? 2 : 1) / (lambda * (lambda + tension * tension));
            for (let at = (m * cosines + n) * 4, k = 0; k < 4; ++k)
                table[at + k] = scale * sums[at + k];
        }
    }
    table.set(series.constant);
    return table;
}

// A table's color at a point, 0 to 1 across and down the series' box, from its first `cut` cosines each way.
function tableColor(table, cosines, cut, [u, v]) {
    const color = [0, 0, 0, 0];
    for (let m = 0; m < cut; ++m) {
        const across = Math.cos(m * Math.PI * u);
        for (let n = 0; n < cut; ++n) {
            const wave = across * Math.cos(n * Math.PI * v);
            for (let k = 0; k < 4; ++k)
                color[k] += wave * table[(m * cosines + n) * 4 + k];
        }
    }
    return color;
}

// The series through the stops as they are, and its table, for the overlay, the numbers and a new stop's color: fit
// once for each change to the stops, the box, its edges, the space or the table's size.
let fittedSeries = null;
function currentSeries() {
    const key = JSON.stringify([state.stops, state.width, state.height, state.space, seriesBox(), state.cosines, state.tension, state.tensionIn, state.seriesStops]);
    if (fittedSeries?.key !== key) {
        const series = fitSeries(stopColors());
        fittedSeries = { key, series, table: seriesTable(series, state.cosines) };
    }
    // Solved within the stops' colors, the table is the bounded one, as far as it has got.
    if (!solvesWithin())
        return fittedSeries;
    const { table, kept } = withinSeries(fittedSeries.series, stopColors(), false);
    return { ...fittedSeries, table, kept };
}

// A point of the gradient box, 0 to 1 across and down it, in the series' box, 0 to 1 across and down that.
function seriesFraction(p) {
    const [sx, sy] = boxScale();
    const { size, origin } = seriesBox();
    return [(p[0] * sx + origin[0]) / size[0], (p[1] * sy + origin[1]) / size[1]];
}

// The series' color at a point of the gradient box: premultiplied, in the interpolation space.
function seriesColorAt(p) {
    const { table, kept } = currentSeries(), at = seriesFraction(p);
    return withinColor(tableColor(table, state.cosines, state.cosines, at), kept, at);
}


// MARK: - The series solved within the stops' colors

// The sheet that bends least among those that have each stop's color and, at the table's samples, are nowhere past
// the stops' range in any component: the series' problem with a floor and a ceiling, where Clamped cuts the series
// off after it's solved. It's no longer a sum of pulls at the stops, but in a box with mirrored edges it's still a
// table of cosines, so the series' renderer draws it as it is.
//
// It's found by the alternating direction method of multipliers. One copy of the gradient is a table, free to go
// past the range but pulled toward the other copy; the other is the first cut off to the range; a running
// correction draws the two together. The table's step is a division for each cosine and a small solve for the
// stops, as the series' own fit is, and the other's is a clamp for each sample. It takes hundreds of steps, so it's
// taken a few milliseconds at a time, from where it had got to, and the box is drawn again until it settles.
//
// A table can't go from one color to another in less than its finest wave, and held to that it swings far past both.
// So stops within BOUNDED_NEAR samples of each other are held to a mix of their colors, as the bounded biharmonic's
// shares are, and what that leaves off each stop's color is put back around it, out to its nearest stop. Two in one
// place are an even mix. Between its samples the table can still be a little past the range, and is cut off there.
const solvesWithin = () => (state.limit === "within" || state.limit === "hull") && state.models.includes("series") && state.stops.length > 0;
const WITHIN_PULL = 100, WITHIN_RELAXED = 1.6, WITHIN_SETTLED = 1e-5, WITHIN_MOST_STEPS = 6000, WITHIN_BUDGET = 8, WITHIN_MOST_SAMPLES = 32, WITHIN_GIVE = 1e-9;
let within = null;

// What a bounded table needs to be the gradient: the range it's kept to, and for each stop near another its place, one
// over how far the nearest is, and what's put back there.
function withinKept({ size, places, holds }, colors, limits) {
    const own = places.map((place, i) => ({ ...place, hold: holds[i] })).filter(place => !place.ring), near = [];
    for (const { position, stop, hold } of own) {
        if (hold[stop] === 1)
            continue;
        const apart = Math.min(...own.filter(other => other.stop !== stop).map(other => Math.hypot(position[0] - other.position[0], position[1] - other.position[1])));
        const held = mixed(hold, colors);
        if (apart > 0)
            near.push({ position, over: 1 / apart, by: colors[stop].map((v, k) => v - held[k]) });
    }
    const none = [0, 0, 0, 0];
    return { size, near, limit: { low: limits.map(([low]) => low), high: limits.map(([, high]) => high), lowKnee: none, highKnee: none } };
}

// A bounded table's color, at a point 0 to 1 across and down the series' box, made the gradient's. keptSeries() in
// SERIES_COLOR has to match it.
function withinColor(color, kept, [u, v]) {
    if (!kept)
        return color;
    const x = folded(u * kept.size[0], kept.size[0]), y = folded(v * kept.size[1], kept.size[1]);
    const whole = color.slice();
    for (const { position, over, by } of kept.near) {
        const t = Math.min(1, Math.hypot(x - position[0], y - position[1]) * over), much = 1 - t * t * (3 - 2 * t);
        for (let k = 0; k < 4; ++k)
            whole[k] += much * by[k];
    }
    return whole.map((v, k) => clamp(v, kept.limit.low[k], kept.limit.high[k]));
}

// Samples to a table's cosines and back, for one component: N samples each way at (i + 1/2) / N, N even. A cosine at the
// other end of the box is the same but for its sign, which is + for an even one and − for an odd, so each sum is over
// half the samples.
function withinForward({ N, cos, ee }, samples) {
    const middle = N / 2, half = new Float64Array(N * N), out = new Float64Array(N * N);
    for (let i = 0; i < middle; ++i) {
        const near = i * N, far = (N - 1 - i) * N;
        for (let m = 0; m < N; ++m) {
            const wave = cos[m][i], other = m & 1 ? -wave : wave, row = m * N;
            for (let j = 0; j < N; ++j)
                half[row + j] += wave * samples[near + j] + other * samples[far + j];
        }
    }
    for (let m = 0; m < N; ++m) {
        const row = m * N;
        for (let n = 0; n < N; ++n) {
            const wave = cos[n], sign = n & 1 ? -1 : 1;
            let sum = 0;
            for (let j = 0; j < middle; ++j)
                sum += wave[j] * (half[row + j] + sign * half[row + N - 1 - j]);
            out[row + n] = sum * ee[row + n] / (N * N);
        }
    }
    return out;
}
function withinInverse({ N, cos }, table) {
    const middle = N / 2, half = new Float64Array(N * N), out = new Float64Array(N * N);
    for (let m = 0; m < N; ++m) {
        const row = m * N;
        for (let j = 0; j < middle; ++j) {
            let even = 0, odd = 0;
            for (let n = 0; n < N; n += 2) {
                even += table[row + n] * cos[n][j];
                odd += table[row + n + 1] * cos[n + 1][j];
            }
            half[row + j] = even + odd;
            half[row + N - 1 - j] = even - odd;
        }
    }
    const even = new Float64Array(N), odd = new Float64Array(N);
    for (let i = 0; i < middle; ++i) {
        even.fill(0);
        odd.fill(0);
        for (let m = 0; m < N; ++m) {
            const wave = cos[m][i], into = m & 1 ? odd : even, row = m * N;
            for (let j = 0; j < N; ++j)
                into[j] += wave * half[row + j];
        }
        for (let j = 0; j < N; ++j) {
            out[i * N + j] = even[j] + odd[j];
            out[(N - 1 - i) * N + j] = even[j] - odd[j];
        }
    }
    return out;
}

// What the steps need for the stops as they are: the cosines at the samples, each cosine's stiffness, each place's
// cosines at the place, and the places' small matrix, factored. `strength` is the pull before it's scaled to the box,
// and `give` how far, as a share, each place may miss what it's held to, which keeps places that all but meet apart.
function withinSetUp(series, N, strength = WITHIN_PULL, give = 0) {
    const [width, height] = series.size, tension = series.tension ?? 0, count = series.places.length;
    const cos = Array.from({ length: N }, (_, m) => Float64Array.from({ length: N }, (_, i) => Math.cos(m * Math.PI * (i + 0.5) / N)));
    const ee = new Float64Array(N * N), stiff = new Float64Array(N * N);
    // The pull is a number of its own: it's scaled so that the same number does for any box.
    const pull = strength * N * N * width * height / Math.min(width, height) ** 4;
    for (let m = 0; m < N; ++m) {
        for (let n = 0; n < N; ++n) {
            const lambda = (m * Math.PI / width) ** 2 + (n * Math.PI / height) ** 2;
            ee[m * N + n] = (m ? 2 : 1) * (n ? 2 : 1);
            stiff[m * N + n] = lambda * (lambda + tension * tension) * width * height + pull;
        }
    }
    const at = series.places.map(([x, y]) => {
        const waves = new Float64Array(N * N);
        for (let m = 0; m < N; ++m) {
            const across = Math.cos(m * Math.PI * x / width);
            for (let n = 0; n < N; ++n)
                waves[m * N + n] = across * Math.cos(n * Math.PI * y / height);
        }
        return waves;
    });
    // What a unit of each place's multiplier adds to the table.
    const adds = at.map(waves => waves.map((wave, c) => ee[c] * wave / stiff[c]));
    // Cholesky's factor of the places' matrix, the sum over the cosines of a place's waves times another's adds.
    const factor = new Float64Array(count * count);
    for (let j = 0; j < count; ++j) {
        for (let k = 0; k <= j; ++k) {
            let sum = 0;
            for (let c = 0; c < N * N; ++c)
                sum += at[j][c] * adds[k][c];
            if (j === k)
                sum *= 1 + give;
            for (let i = 0; i < k; ++i)
                sum -= factor[j * count + i] * factor[k * count + i];
            factor[j * count + k] = j === k ? Math.sqrt(Math.max(sum, 1e-300)) : sum / factor[k * count + k];
        }
    }
    return { N, cos, ee, stiff, pull, at, adds, factor, count };
}

// One component's table: the samples it's pulled toward, through the places' values.
function withinTable(setUp, toward, values) {
    const { N, stiff, pull, at, adds, factor, count } = setUp;
    const table = withinForward(setUp, toward);
    for (let c = 0; c < N * N; ++c)
        table[c] *= pull / stiff[c];
    const multipliers = values.map((value, j) => {
        let sum = 0;
        for (let c = 0; c < N * N; ++c)
            sum += table[c] * at[j][c];
        return value - sum;
    });
    for (let j = 0; j < count; ++j) {
        for (let i = 0; i < j; ++i)
            multipliers[j] -= factor[j * count + i] * multipliers[i];
        multipliers[j] /= factor[j * count + j];
    }
    for (let j = count - 1; j >= 0; --j) {
        for (let i = j + 1; i < count; ++i)
            multipliers[j] -= factor[i * count + j] * multipliers[i];
        multipliers[j] /= factor[j * count + j];
    }
    for (let j = 0; j < count; ++j) {
        const add = adds[j], by = multipliers[j];
        for (let c = 0; c < N * N; ++c)
            table[c] += by * add[c];
    }
    return table;
}

// The bounded series for the stops as they are, as far as it has got: its table, how many steps it has taken and
// whether it has settled. With `advance` it first takes steps for a few milliseconds. When the stops change it goes
// on from the two copies it had, which are near the new ones if the change was small.
function withinSeries(series, colors, advance) {
    // At most 32 samples each way, whatever the table's size: a step is a few thousand sums of that many terms for
    // each component, and the table's further cosines stay 0.
    const N = Math.min(state.cosines, WITHIN_MOST_SAMPLES);
    const box = boundedPlaces(), { size, places, holds } = box;
    const key = JSON.stringify([places, size, series.tension, N, state.cosines, colors]);
    if (within?.key !== key) {
        const setUp = withinSetUp({ size, tension: series.tension, places: places.map(place => place.position) }, N, WITHIN_PULL, WITHIN_GIVE);
        const limits = [0, 1, 2, 3].map(k => [Math.min(...colors.map(color => color[k])), Math.max(...colors.map(color => color[k]))]);
        const held = holds.map(hold => mixed(hold, colors)), values = [0, 1, 2, 3].map(k => held.map(color => color[k]));
        // A start: what it had, or the series itself cut off to the range.
        let cut = within?.N === N ? within.cut : null, correction = within?.N === N ? within.correction : null;
        if (!cut) {
            const free = seriesTable(series, N);
            cut = [0, 1, 2, 3].map(k => withinInverse(setUp, Float64Array.from({ length: N * N }, (_, c) => free[c * 4 + k])));
            correction = [0, 1, 2, 3].map(() => new Float64Array(N * N));
        }
        cut.forEach((samples, k) => samples.forEach((v, c) => samples[c] = clamp(v, ...limits[k])));
        within = { key, N, setUp, limits, kept: withinKept(box, colors, limits), values, cut, correction, cosines: state.cosines, table: new Float32Array(state.cosines * state.cosines * 4), steps: 0, settled: false, revision: (within?.revision ?? 0) + 1 };
        withinStep();
    }
    if (advance && !within.settled) {
        const start = performance.now();
        do
            withinStep();
        while (!within.settled && performance.now() - start < WITHIN_BUDGET);
        ++within.revision;
    }
    return within;
}

// One step, for every component: the table from the cut-off copy less the correction, then the cut-off copy from
// the table plus the correction, then the correction by how far the two are apart.
function withinStep() {
    const { N, setUp, limits, values, cut, correction, table, cosines: size } = within;
    let most = 0;
    for (let k = 0; k < 4; ++k) {
        const [low, high] = limits[k], z = cut[k], y = correction[k];
        // A component every stop has alike is that everywhere.
        if (high - low < 1e-12) {
            table[k] = low;
            continue;
        }
        const toward = new Float64Array(N * N);
        for (let c = 0; c < N * N; ++c)
            toward[c] = z[c] - y[c];
        const cosines = withinTable(setUp, toward, values[k]), samples = withinInverse(setUp, cosines);
        for (let c = 0; c < N * N; ++c) {
            const relaxed = WITHIN_RELAXED * samples[c] + (1 - WITHIN_RELAXED) * z[c], next = clamp(relaxed + y[c], low, high);
            most = Math.max(most, Math.abs(next - z[c]), Math.abs(samples[c] - next));
            y[c] += relaxed - next;
            z[c] = next;
            table[((c / N | 0) * size + c % N) * 4 + k] = cosines[c];
        }
    }
    ++within.steps;
    within.apart = most;
    within.settled = most < WITHIN_SETTLED || within.steps >= WITHIN_MOST_STEPS;
}

// How many cosines each way a table can have, and the tables there are to choose from.
const SERIES_MOST = 64;
const SERIES_COSINES = [8, 16, 32, 64];

// The series is summed one way and then the other. Every pixel in a column has the same cosines across, so the sums
// over m are done once for the column, which leaves a pixel one sum over n: 64 products with a 64 by 64 table, and
// not 4096. This sums a grid's columns, and works out the cosines down it for each of its rows. The window is the
// part of the series' box the grid covers, 0 to 1 across and down it and on past it, where the cosines repeat the
// box mirrored.
const SERIES_SUMS_SHADER = `
struct Sums {
    window: vec4f,
    size: vec2u,
    cosines: u32,
    cut: u32,
    balanced: u32,
    groups: u32,
    territory: u32,
}
@group(0) @binding(0) var<uniform> sums: Sums;
@group(0) @binding(1) var<storage, read> seriesTable: array<vec4f>;
@group(0) @binding(2) var<storage, read_write> columns: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> rows: array<f32>;
@compute @workgroup_size(64)
fn seriesColumns(@builtin(global_invocation_id) id: vec3u) {
    if (id.x >= sums.size.x || id.y >= sums.cut || id.z >= sums.groups) {
        return;
    }
    let u = sums.window.x + (f32(id.x) + 0.5) / f32(sums.size.x) * sums.window.z;
    var column = vec4f(0.0);
    for (var m = 0u; m < sums.cut; m++) {
        column += seriesTable[(id.z * sums.cosines + m) * sums.cosines + id.y] * cos(f32(m) * 3.14159265358979 * u);
    }
    columns[(id.z * sums.size.x + id.x) * sums.cut + id.y] = column;
}
@compute @workgroup_size(64)
fn seriesRows(@builtin(global_invocation_id) id: vec3u) {
    if (id.x >= sums.size.y || id.y >= sums.cut) {
        return;
    }
    let v = sums.window.y + (f32(id.x) + 0.5) / f32(sums.size.y) * sums.window.w;
    rows[id.x * sums.cut + id.y] = cos(f32(id.y) * 3.14159265358979 * v);
}
`;

// The series' color at a grid's texel or a view's pixel, from those sums. The bounded biharmonic weights have several
// tables, one after another, each for four stops: `group` is which.
const seriesShader = binding => `
struct Sums {
    window: vec4f,
    size: vec2u,
    cosines: u32,
    cut: u32,
    balanced: u32,
    groups: u32,
    territory: u32,
}
@group(0) @binding(${binding}) var<uniform> sums: Sums;
@group(0) @binding(${binding + 1}) var<storage, read> columns: array<vec4f>;
@group(0) @binding(${binding + 2}) var<storage, read> rows: array<f32>;
fn seriesGroup(at: vec2u, group: u32) -> vec4f {
    var color = vec4f(0.0);
    for (var n = 0u; n < sums.cut; n++) {
        color += columns[(group * sums.size.x + at.x) * sums.cut + n] * rows[at.y * sums.cut + n];
    }
    return color;
}
fn seriesColor(at: vec2u) -> vec4f {
    return seriesGroup(at, 0u);
}
`;

// Writes the series' color into each texel of a grid. A number shown as the influence is has what's below 0
// quartered, so that -1 is as blue as 1 is orange.
const seriesGridShader = ({ head, color }) => `
@group(0) @binding(3) var seriesOut: texture_storage_2d<rgba32float, write>;
${head(4)}${seriesShader(0)}
@compute @workgroup_size(8, 8)
fn seriesEvaluate(@builtin(global_invocation_id) id: vec3<u32>) {
    if (id.x >= sums.size.x || id.y >= sums.size.y) {
        return;
    }
    var color = ${color("id.xy")};
    if (sums.balanced == 1u && color.r < 0.0) {
        color = vec4f(color.rgb * 0.25, color.a);
    }
    textureStore(seriesOut, vec2<i32>(id.xy), color);
}
`;

// Draws the series itself, at each pixel's center, and takes the color to the screen as the renderer's own display
// does. Appended to the renderer's shader, for its vertex stage, toSRGB() and ditherNoise().
const seriesPixelShader = ({ head, color }) => `
${head(33)}${seriesShader(30)}
@fragment
fn seriesPixelFragment(input: DisplayVertex) -> @location(0) vec4<f32> {
    let color = toSRGB(${color("min(vec2u(input.uv * vec2f(sums.size)), sums.size - 1u)")}, display.space);
    let encoded = saturate(color.rgb + (ditherNoise(input.position.xy) - 0.5) / 255.0);
    return vec4<f32>(encoded * color.a, color.a);
}
`;

// The cosine series as a model beside the others. Like the thin plate spline it has nothing to solve on the grid:
// the stops' weights are a small system solved on the CPU, the table of cosines is made from them, and each texel of
// every level takes the table's color at its center, to be visualized and read back as the grid models' solutions
// are. The gradient itself is drawn from the grid too, or with `perPixel`, from the table at every pixel.
//
// For a table that's solved within the stops' colors, `near` has what's put back around stops that are close together.
const SERIES_COLOR = {
    head: binding => `${limitShader(binding)}
struct SeriesNear {
    place: vec2f,
    over: f32,
    by: vec4f,
}
struct SeriesKept {
    size: vec2f,
    count: u32,
    near: array<SeriesNear>,
}
@group(0) @binding(${binding + 1}) var<storage, read> seriesKept: SeriesKept;
fn keptSeries(at: vec2u) -> vec4f {
    var color = seriesColor(at);
    if (seriesKept.count > 0u) {
        let u = sums.window.xy + (vec2f(at) + 0.5) / vec2f(sums.size) * sums.window.zw;
        let place = (1.0 - abs(1.0 - (u - 2.0 * floor(0.5 * u)))) * seriesKept.size;
        for (var i = 0u; i < seriesKept.count; i++) {
            let near = seriesKept.near[i];
            color += near.by * (1.0 - smoothstep(0.0, 1.0, distance(place, near.place) * near.over));
        }
    }
    return limited(color);
}
`,
    color: at => `keptSeries(${at})`,
};
class SeriesRenderer extends WebGPUFreeformGradientRenderer {
    // `color` is how a pixel's color is had from the sums, and what else that reads, whose buffers packExtra()
    // returns.
    constructor(device, options, color = SERIES_COLOR) {
        super(device, options);
        const module = device.createShaderModule({ code: seriesGridShader(color) });
        this.seriesPipeline = device.createComputePipeline({ layout: "auto", compute: { module, entryPoint: "seriesEvaluate" } });
        const sums = device.createShaderModule({ code: SERIES_SUMS_SHADER });
        this.sumPipelines = ["seriesColumns", "seriesRows"].map(entryPoint => device.createComputePipeline({ layout: "auto", compute: { module: sums, entryPoint } }));
        // The sums for each level of the grid, and for the view, which is last.
        this.sums = new Map();
        this.tableBuffer = null;
        const pixelModule = device.createShaderModule({ code: options.shader + seriesPixelShader(color) });
        this.pixelPipeline = device.createRenderPipeline({
            layout: "auto",
            vertex: { module: pixelModule, entryPoint: "freeformDisplayVertex" },
            fragment: { module: pixelModule, entryPoint: "seriesPixelFragment", targets: [{ format: options.format }] },
            primitive: { topology: "triangle-list" },
        });
        this.limitUniforms = device.createBuffer({ size: 80, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.nearBuffer = null;
        this.extra = [];
    }

    packExtra() {
        const { limit, series: { kept } } = this.gradient, near = kept?.near ?? [];
        this.device.queue.writeBuffer(this.limitUniforms, 0, packedLimit(kept?.limit ?? limit));
        const packed = new Float32Array(4 + 8 * Math.max(1, near.length));
        packed.set(kept?.size ?? [1, 1]);
        new Uint32Array(packed.buffer, 8, 1)[0] = near.length;
        near.forEach(({ position, over, by }, i) => packed.set([...position, over, 0, ...by], 4 + 8 * i));
        this.nearBuffer = this.storageBuffer(this.nearBuffer, packed);
        return [this.limitUniforms, this.nearBuffer];
    }

    // Sums the series one way for a grid `width` by `height` over the part `shown` of its box, into buffers kept for
    // `name`, and returns the bindings that read them, from `binding` on.
    encodeSums(pass, name, shown, width, height, binding) {
        const { device } = this, { cosines, cut, balanced, groups = 1, territory = 0 } = this.gradient.series;
        let kept = this.sums.get(name);
        const room = (buffer, size) => buffer && buffer.size >= size;
        if (!kept || !room(kept.columns, width * cut * groups * 16) || !room(kept.rows, height * cut * 4)) {
            kept?.columns.destroy();
            kept?.rows.destroy();
            kept?.uniforms.destroy();
            this.bindGroups.clear();
            const storage = size => device.createBuffer({ size, usage: GPUBufferUsage.STORAGE });
            kept = {
                columns: storage(width * cut * groups * 16), rows: storage(height * cut * 4),
                uniforms: device.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }),
            };
            this.sums.set(name, kept);
        }
        const uniforms = new ArrayBuffer(48);
        new Float32Array(uniforms, 0, 4).set(shown);
        new Uint32Array(uniforms, 16, 7).set([width, height, cosines, cut, balanced ? 1 : 0, groups, territory]);
        device.queue.writeBuffer(kept.uniforms, 0, uniforms);
        this.sumPipelines.forEach((pipeline, i) => {
            pass.setPipeline(pipeline);
            pass.setBindGroup(0, this.bindGroup(pipeline, [
                { binding: 0, resource: { buffer: kept.uniforms } },
                ...(i ? [{ binding: 3, resource: { buffer: kept.rows } }] : [{ binding: 1, resource: { buffer: this.tableBuffer } }, { binding: 2, resource: { buffer: kept.columns } }]),
            ]));
            pass.dispatchWorkgroups(Math.ceil((i ? height : width) / 64), cut, i ? 1 : groups);
        });
        return [kept.uniforms, kept.columns, kept.rows].map((buffer, i) => ({ binding: binding + i, resource: { buffer } }));
    }

    encode(encoder, view, width, height) {
        const { device, gradient } = this;
        // The table is packed when the grid is filled, so the grid comes first.
        if (!gradient?.perPixel || gradient.isEmpty || !this.tableBuffer || !this.solvedSize)
            return super.encode(encoder, view, width, height);
        const display = new ArrayBuffer(32);
        new Uint32Array(display, 0, 4).set([gradient.space, gradient.outputIsDisplayP3 ?? 0, gradient.gamutMapping ?? 0, 0]);
        new Float32Array(display, 16, 4).set(gradient.window ?? [0, 0, 1, 1]);
        device.queue.writeBuffer(this.displayUniforms, 0, display);
        // With open edges the renderer's box is larger than the view, which shows a window of it.
        const [, , across, down] = gradient.window ?? [0, 0, 1, 1];
        const summing = encoder.beginComputePass();
        const sums = this.encodeSums(summing, "view", gradient.shown, Math.max(1, Math.round(width * across)), Math.max(1, Math.round(height * down)), 30);
        summing.end();
        const pass = encoder.beginRenderPass({
            colorAttachments: [{ view, clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: "clear", storeOp: "store" }],
        });
        pass.setPipeline(this.pixelPipeline);
        pass.setBindGroup(0, this.bindGroup(this.pixelPipeline, [
            { binding: 0, resource: { buffer: this.displayUniforms } },
            ...sums,
            ...this.extra.map((buffer, i) => ({ binding: 33 + i, resource: { buffer } })),
        ]));
        pass.draw(3);
        pass.end();
    }

    encodeSolve(encoder) {
        const { device, gradient, levels } = this;
        this.slots = new Map();
        this.slotData = new ArrayBuffer(uniformSlotBytes * uniformSlots);
        this.packSources();
        this.pass = encoder.beginComputePass();
        if (gradient.isEmpty) {
            this.fill(levels[0], [0, 0, 0, 0]);
        } else {
            this.extra = this.packExtra();
            this.tableBuffer = this.storageBuffer(this.tableBuffer, gradient.series.table ?? seriesTable(gradient.series, gradient.series.cosines));
            for (let index = 0; index < levels.length; index++) {
                const level = levels[index];
                // What the stops hold, for the visualizations: the texel each is in.
                this.holdLevel(index);
                level.values.current = 0;
                const sums = this.encodeSums(this.pass, index, gradient.seriesGrid, level.width, level.height, 0);
                this.pass.setPipeline(this.seriesPipeline);
                this.pass.setBindGroup(0, this.bindGroup(this.seriesPipeline, [
                    ...sums,
                    { binding: 3, resource: this.view(level.values.textures[0]) },
                    ...this.extra.map((buffer, i) => ({ binding: 4 + i, resource: { buffer } })),
                ]));
                this.pass.dispatchWorkgroups(Math.ceil(level.width / 8), Math.ceil(level.height / 8));
            }
        }
        this.pass.end();
        this.pass = null;
        device.queue.writeBuffer(this.uniforms, 0, this.slotData, 0, uniformSlotBytes * Math.max(this.slots.size, 1));
        this.makeEdges();
        encodeShift(this, encoder);
    }
}
MODEL_RENDERERS.series = SeriesRenderer;

// MARK: - Bounded biharmonic weights

// A share of every pixel for each stop, after Jacobson, Baran, Popović and Sorkine's weights for deforming shapes: 1
// at its own stop and 0 at the others, nowhere under 0, adding up to 1, and bending as little as they can together.
// The color is the stops' colors mixed by their shares, so it can't leave them. The shares don't know the colors: a
// new color or weight is another mix of the same shares, and only moving a stop is a solve.
//
// It's the bounded series' problem with a sheet for each stop where that has one for each component, and "nowhere
// under 0 and adding up to 1" where that has a range, so it's solved the same way, a few milliseconds at a time. The
// shares are tables of cosines over the series' box, and take the series' settings: its table's size, up to 32 each
// way, its tension, what a stop holds, and what's done with a stop outside the box.
//
// A table can't go from 1 to 0 in less than its finest wave: held to that, it swings far past both, and the shares
// never settle. So as two stops come within BOUNDED_NEAR samples of each other, what they're held to goes from all of
// a stop's own share to half of each one's, which is what's left at every other point when two stops become one. The
// way from one to the other, which is only as wide as they're apart, is put back as the shares are read: a stop's
// share is brought to 0 at each stop near it. Each stop has its own color at its point however near another is, and
// two in one place are an even mix, or as their weights have it. BOUNDED_GIVE is how far what's held may be missed,
// which keeps the places' matrix sound when two are the same.
//
// The pull between the two copies starts weak, at BOUNDED_FIRST_PULL for BOUNDED_FIRST_STEPS steps, which finds the
// shares' broad shape several times sooner, and ends strong, which is what brings the copies together. A strong pull all
// along creeps, and can look settled well short of the answer.
const BOUNDED_FIRST_PULL = 30, BOUNDED_FIRST_STEPS = 200, BOUNDED_PULL = 300, BOUNDED_SETTLED = 2e-4, BOUNDED_MOST_STEPS = 3000, BOUNDED_GIVE = 1e-6, BOUNDED_NEAR = 2.5;
let boundedSolve = null, boundedSlowly = false;

// The shares `v` at one sample to the nearest that are 0 or more and add up to 1.
function toShares(v, order) {
    const count = v.length;
    for (let i = 0; i < count; ++i) {
        let j = i;
        for (; j && order[j - 1] < v[i]; --j)
            order[j] = order[j - 1];
        order[j] = v[i];
    }
    let sum = 0, less = 0;
    for (let i = 0; i < count; ++i) {
        sum += order[i];
        if (order[i] > (sum - 1) / (i + 1))
            less = (sum - 1) / (i + 1);
    }
    for (let i = 0; i < count; ++i)
        v[i] = Math.max(0, v[i] - less);
}

// One step for every share, as withinStep() takes for every component.
function boundedStep(solve) {
    if (solve.steps === BOUNDED_FIRST_STEPS) {
        // The corrections are in units of one over the pull.
        solve.setUp = solve.setUpFor(BOUNDED_PULL);
        solve.correction.forEach(values => values.forEach((v, c) => values[c] = v * BOUNDED_FIRST_PULL / BOUNDED_PULL));
    }
    const { N, setUp, cut, correction, tables, count, holds } = solve, all = N * N;
    const samples = [], values = new Float64Array(count), order = new Float64Array(count);
    for (let k = 0; k < count; ++k) {
        const toward = new Float64Array(all);
        for (let c = 0; c < all; ++c)
            toward[c] = cut[k][c] - correction[k][c];
        const table = withinTable(setUp, toward, holds.map(hold => hold[k]));
        samples.push(withinInverse(setUp, table));
        for (let c = 0; c < all; ++c)
            tables[((k >> 2) * all + c) * 4 + (k & 3)] = table[c];
    }
    let most = 0;
    for (let c = 0; c < all; ++c) {
        for (let k = 0; k < count; ++k)
            values[k] = correction[k][c] += WITHIN_RELAXED * samples[k][c] + (1 - WITHIN_RELAXED) * cut[k][c];
        toShares(values, order);
        for (let k = 0; k < count; ++k) {
            most = Math.max(most, Math.abs(values[k] - cut[k][c]), Math.abs(samples[k][c] - values[k]));
            correction[k][c] -= values[k];
            cut[k][c] = values[k];
        }
    }
    ++solve.steps;
    solve.apart = most;
    solve.settled = (most < BOUNDED_SETTLED && solve.steps > BOUNDED_FIRST_STEPS) || solve.steps >= BOUNDED_MOST_STEPS;
}

// Where the shares are held, and what each stop's is held to there: the series' places, but of a disc's rings only as
// many as its table can tell apart, and none that it can't from another stop.
function boundedPlaces() {
    const { size, origin, places } = seriesPlaces(true), sample = Math.max(...size) / Math.min(state.cosines, WITHIN_MOST_SAMPLES), near = BOUNDED_NEAR * sample;
    const between = (a, b) => Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1]);
    const kept = [];
    for (const place of places) {
        if (!place.ring || (!kept.some(other => other.stop === place.stop && between(other, place) < sample) && !places.some(other => !other.ring && other.stop !== place.stop && between(other, place) < near)))
            kept.push(place);
    }
    // 0 for places too far apart to matter to each other, to 1 for the same place, and level there: two places all but
    // together, held to values any further apart, would hold the shares to a slope.
    const nearness = apart => Math.max(0, 1 - (apart / near) ** 2) ** 2;
    const holds = kept.map(place => {
        const hold = state.stops.map((_, i) => i === place.stop ? 1 : 0);
        for (const other of kept) {
            if (other.stop !== place.stop && (place.ring || !other.ring))
                hold[other.stop] = Math.max(hold[other.stop], nearness(between(place, other)));
        }
        const total = hold.reduce((a, b) => a + b, 0);
        return hold.map(v => v / total);
    });
    // For each stop, the ones near it: where, how far, and how much of its share is brought to 0 there. That's all of
    // it but for the last of the way out, so that nothing jumps as a stop goes.
    const points = kept.filter(place => !place.ring);
    const nearby = state.stops.map((_, i) => points.filter(place => place.stop !== i).map(({ position }) => {
        const apart = between(points[i], { position });
        return { position, apart, amount: clamp(20 * (1 - apart / near), 0, 1) };
    }).filter(({ apart, amount }) => apart > 0 && amount > 0));
    return { size, origin, places: kept, holds, nearby, near };
}

// What a stop's share is multiplied by at a place in the series' box, for the stops near it: 0 at each of them, and 1
// from as far off as they are from it.
const nearShare = (nearby, [x, y]) => nearby.reduce((product, { position, apart, amount }) => {
    const t = Math.min(1, Math.hypot(x - position[0], y - position[1]) / apart);
    return product * (1 - amount * (1 - t * t * (3 - 2 * t)));
}, 1);

// The shares for the stops where they are, as far as they've got. With `advance` it first takes steps for a few
// milliseconds. When a stop moves it goes on from what it had, and starts over if one went far.
function boundedShares(advance = false) {
    const box = boundedPlaces(), N = Math.min(state.cosines, WITHIN_MOST_SAMPLES), tension = boxTension();
    const key = JSON.stringify([box, N, tension]);
    if (boundedSolve?.key !== key) {
        const { size, places, holds, nearby, near } = box, count = state.stops.length;
        const points = places.filter(place => !place.ring).map(place => place.position);
        const between = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        const last = boundedSolve?.count === count && boundedSolve.N === N && points.every((point, i) => between(point, boundedSolve.points[i]) < near) ? boundedSolve : null;
        // Where two stops are all but one, how their shares differ away from them is the last thing a solve gets
        // right, and it's next to nothing: so what's gone on from has their shares evened out, by how near they are.
        const even = points.map(a => points.map(b => Math.max(0, 1 - (between(a, b) / near) ** 2) ** 8));
        const goOn = shares => {
            const from = even.map(row => row.reduce((a, b) => a + b, 0));
            return shares.map((_, k) => {
                const sum = new Float64Array(N * N);
                shares.forEach((share, j) => {
                    const by = even[j][k] / from[j];
                    if (by)
                        share.forEach((v, c) => sum[c] += by * v);
                });
                return sum;
            });
        };
        const setUpFor = pull => withinSetUp({ size, tension, places: places.map(place => place.position) }, N, pull, BOUNDED_GIVE);
        boundedSolve = {
            key, N, count, size, holds, nearby,
            points, setUpFor, setUp: setUpFor(BOUNDED_FIRST_PULL),
            cut: last ? goOn(last.cut) : points.map(() => new Float64Array(N * N).fill(1 / count)),
            correction: last ? goOn(last.correction) : points.map(() => new Float64Array(N * N)),
            groups: Math.ceil(count / 4), tables: new Float32Array(Math.ceil(count / 4) * N * N * 4),
            steps: 0, settled: false, revision: (boundedSolve?.revision ?? 0) + 1,
        };
        boundedStep(boundedSolve);
    }
    if (advance && !boundedSolve.settled) {
        // Shown slowly, it's a step a frame to begin with, and more as they come to change less.
        const start = performance.now(), last = boundedSolve.steps + 1 + Math.floor(boundedSolve.steps / 20);
        do
            boundedStep(boundedSolve);
        while (!boundedSolve.settled && (boundedSlowly ? boundedSolve.steps < last : performance.now() - start < WITHIN_BUDGET));
        ++boundedSolve.revision;
        boundedSlowly &&= !boundedSolve.settled;
    }
    return boundedSolve;
}

// A share under this is none: it's what the table's waves and the shader's rounding leave where there should be 0,
// which a heavy stop's weight would make something of.
const BOUNDED_NONE = 1e-4;

// Each stop's share at a point, 0 to 1 across and down the gradient box, with the stops' weights.
function boundedSharesAt(p) {
    const { N, count, size, nearby, tables, groups } = boundedShares(), at = seriesFraction(p), place = [at[0] * size[0], at[1] * size[1]];
    const shares = state.stops.map(() => 0);
    for (let group = 0; group < groups; ++group) {
        tableColor(tables.subarray(group * N * N * 4, (group + 1) * N * N * 4), N, N, at).forEach((share, k) => {
            const i = group * 4 + k;
            if (i < count)
                shares[i] = Math.max(0, share - BOUNDED_NONE) * nearShare(nearby[i], place) * stopPull(state.stops[i]);
        });
    }
    const total = shares.reduce((a, b) => a + b, 0);
    return shares.map(share => share / total);
}

const mixed = (shares, colors) => [0, 1, 2, 3].map(k => shares.reduce((sum, share, i) => sum + share * colors[i][k], 0));

// For Each stop's territory: the color of the stop with the most share, fainter the less that is, with a dark line where
// another has nearly as much. `most` is the two largest shares. `kind` is territoryKind(): a hue isn't premultiplied,
// so it isn't made fainter, and black is another color in hwb.
const territoryKind = () => state.space === "hwb" ? 5 : 2 + (HUE_INDEX[state.space] ?? -1);
const TERRITORY_SHADER = `fn territoryColor(color: vec4f, most: vec2f, kind: u32) -> vec4f {
    if (most.x - most.y < 0.02) {
        return vec4f(0.0, 0.0, select(0.0, 100.0, kind == 5u), 1.0);
    }
    var faded = color * (0.3 + 0.7 * most.x);
    if (kind >= 2u) {
        let hue = select(kind - 2u, 0u, kind == 5u);
        faded[hue] = color[hue];
    }
    return faded;
}
`;

const BOUNDED_COLOR = {
    head: binding => `
// A stop, and which of what's after the stops are the ones near it. For those, 'color' is the place, one over how far
// it is and how much to take off there, and 'pull' and 'first' are the series' box's size.
struct BoundedStop {
    color: vec4f,
    pull: f32,
    first: f32,
    end: f32,
}
@group(0) @binding(${binding}) var<storage, read> boundedStops: array<BoundedStop>;
${TERRITORY_SHADER}fn nearShare(stop: u32, at: vec2f) -> f32 {
    var product = 1.0;
    for (var i = u32(boundedStops[stop].first); i < u32(boundedStops[stop].end); i++) {
        let near = boundedStops[i];
        product *= 1.0 - near.color.w * (1.0 - smoothstep(0.0, 1.0, distance(at * vec2f(near.pull, near.first), near.color.xy) * near.color.z));
    }
    return product;
}
fn boundedColor(at: vec2u) -> vec4f {
    let place = sums.window.xy + (vec2f(at) + 0.5) / vec2f(sums.size) * sums.window.zw;
    var color = vec4f(0.0);
    var total = 0.0;
    var most = vec2f(0.0);
    var own = vec4f(0.0);
    for (var group = 0u; group < sums.groups; group++) {
        let shares = max(seriesGroup(at, group) - ${BOUNDED_NONE}, vec4f(0.0));
        for (var k = 0u; k < 4u; k++) {
            let share = shares[k] * boundedStops[group * 4u + k].pull * nearShare(group * 4u + k, place);
            color += boundedStops[group * 4u + k].color * share;
            total += share;
            if (share > most.x) {
                most = vec2f(share, most.x);
                own = boundedStops[group * 4u + k].color;
            } else {
                most.y = max(most.y, share);
            }
        }
    }
    if (sums.territory > 0u) {
        return territoryColor(own, most / total, sums.territory);
    }
    return color / total;
}
`,
    color: at => `boundedColor(${at})`,
};

class BoundedRenderer extends SeriesRenderer {
    constructor(device, options) {
        super(device, options, BOUNDED_COLOR);
    }

    // The stops, their pulls 0 where a table has room for more, and then the ones near each.
    packExtra() {
        const { groups, stops, size, nearby } = this.gradient.series;
        const packed = new Float32Array((groups * 4 + nearby.flat().length) * 8);
        let next = groups * 4;
        stops.forEach(([pull, ...color], i) => {
            packed.set([...color, pull, next, next + nearby[i].length], i * 8);
            for (const { position, apart, amount } of nearby[i])
                packed.set([...position, 1 / apart, amount, ...size], next++ * 8);
        });
        this.stopBuffer = this.storageBuffer(this.stopBuffer ?? null, packed);
        return [this.stopBuffer];
    }
}
MODEL_RENDERERS.bounded = BoundedRenderer;

// The shares a box's renderer takes, a step further each time they're asked for until they settle.
function rendererShares(colors, territory) {
    const { N, size, nearby, groups, tables, revision } = boundedShares(true);
    const series = { cosines: N, cut: N, groups, revision, territory, size, nearby, stops: state.stops.map((stop, i) => [stopPull(stop), ...colors[i]]) };
    Object.defineProperty(series, "table", { value: tables.slice(), enumerable: false });
    return series;
}

// MARK: - Weighted average

// Inverse distance weighting, Shepard's: each point's color is the average of the stops' colors, each weighted by
// one over its distance from the point to a power. The weights are all positive and the color is their average, so
// it can't leave the stops' colors: it's here as the model that can't overshoot and still is a formula.

// The powers the distance can be raised to.
const AVERAGE_POWERS = [1, 2, 3, 4];

// The stops as the average takes them: each its place, in units of the box's shorter side, then its color. Where
// stops share a place, the last one is used.
function averageCenters(colors, model = "average") {
    const [sx, sy] = boxScale();
    const centers = [], pulls = [];
    state.stops.forEach((stop, i) => {
        const position = [stop.p[0] * sx, stop.p[1] * sy];
        const existing = centers.findIndex(center => center[0] === position[0] && center[1] === position[1]);
        if (existing >= 0) {
            centers.splice(existing, 1);
            pulls.splice(existing, 1);
        }
        centers.push([...position, ...colors[i]]);
        pulls.push(stopPull(stop));
    });
    return { model, boxScale: [sx, sy], power: model === "average" ? state.power : 0, options: mixOptions(model), centers, pulls };
}

// The shadowed average, which is the weighted average looking out from each point: in every direction, the nearer
// stops hide the ones behind them. In direction e a stop at distance r, an angle a off it, counts as c = max(cos a, 0)
// / r, times its pull. 1 / (2c) is how far the point's own cell in the Voronoi diagram of the stops would reach that
// way before it met that stop's, so the stop with the most is the one the cell meets. The stops share a direction by
// c^q, and a direction counts for (Σ c^q)^(s / q), by its nearest stop; the color is the average over all of them.
//
// Nothing is solved: it's a sum for each pixel. The shares are all positive, so every color is a mix of the stops'.
// Going into a stop its share goes to 1 as r^s goes to 0, so it has its color exactly and with s over 1 is level
// there. q is how sharply a stop hides what's behind it. The power takes 0 to mean this average. The directions are
// even around the circle, half of them the others' opposites, and 32 are within 0.002 of any more.
const SHADOW_SHARPNESS = 8, SHADOW_FALLOFF = 1.5, SHADOW_DIRECTIONS = 32;

// The balanced average's own numbers: see standInShares(). It's `standin` in links and here, after how it chooses a
// mix: the one that best stands in for a stop at the point.
const STAND_IN_REACH = 1.2, STAND_IN_BLEND = 0.2, STAND_IN_POWER = 4, STAND_IN_ROUNDS = 16;

// The settings of the shadowed and the balanced average: what each can be, and what it is to begin with, which is what
// was found nearest the bounded spline.
const MIX_OPTIONS = {
    shadowSharpness: { values: [2, 4, 8, 16], value: SHADOW_SHARPNESS, model: "shadowed" },
    shadowFalloff: { values: [1, 1.5, 2, 3], value: SHADOW_FALLOFF, model: "shadowed" },
    shadowDirections: { values: [8, 16, 32, 64], value: SHADOW_DIRECTIONS, model: "shadowed" },
    standBlend: { values: [0.05, 0.1, 0.2, 0.5, 1, 3], value: STAND_IN_BLEND, model: "standin" },
    standReach: { values: [0.8, 1, 1.2, 1.5, 1.8], value: STAND_IN_REACH, model: "standin" },
};
const mixOptions = model => Object.fromEntries(Object.entries(MIX_OPTIONS).filter(([, option]) => option.model === model).map(([name]) => [name, state[name]]));

// What a stop's weight multiplies its nearness by, or in the bounded biharmonic its share: each 1 makes the stop count
// as if it were twice as near, or doubles its share, and each −1 halves it. 0 is no weight. Whatever it is, the stop
// has its own color at its point, and far enough under 0 the gradient is the one without the stop.
const stopPull = stop => 2 ** clamp(stop.weight ?? 0, -40, 40);

// The average's color at a point, 0 to 1 across and down the box: premultiplied, in the interpolation space.
function averageColor({ model, boxScale: [sx, sy], power, options, centers, pulls }, p) {
    const offsets = centers.map(([x, y]) => [x - p[0] * sx, y - p[1] * sy]);
    const squares = offsets.map(([x, y]) => Math.max(x * x + y * y, 1e-12));
    // Every nearness is taken over the greatest, which changes no share and keeps the powers in range.
    const nearest = Math.max(...squares.map((square, i) => pulls[i] / Math.sqrt(square)));
    const color = [0, 0, 0, 0];
    let total = 0;
    const add = (shares, by) => shares.forEach((share, i) => {
        for (let k = 0; k < 4; ++k)
            color[k] += by * share * centers[i][2 + k];
        total += by * share;
    });
    if (model === "standin")
        return mixed(standInShares({ boxScale: [sx, sy], options, centers, pulls }, p), centers.map(center => center.slice(2)));
    if (power) {
        add(squares.map((square, i) => (pulls[i] / Math.sqrt(square) / nearest) ** power), 1);
    } else {
        const { shadowSharpness: sharpness, shadowFalloff: falloff, shadowDirections: directions } = options;
        for (let d = 0; d < directions; ++d) {
            const angle = 2 * Math.PI * (d + 0.5) / directions, x = Math.cos(angle), y = Math.sin(angle);
            const shares = offsets.map((offset, i) => Math.max(0, (offset[0] * x + offset[1] * y) / squares[i] * pulls[i] / nearest) ** sharpness);
            const sum = shares.reduce((a, b) => a + b, 0);
            if (sum > 0)
                add(shares, sum ** (falloff / sharpness - 1));
        }
        // At a stop itself no direction points to it.
        const at = squares.findIndex(square => square <= 1e-12);
        if (at >= 0)
            return centers[at].slice(2);
    }
    return total ? color.map(v => v / total) : color;
}

// MARK: - Balanced average

// The mix of the stops that best stands in for the point: of all shares s of 0 or more that add up to 1, those with the
// least
//
//     2 Σ sᵢ |x − pᵢ|^β − ΣΣ sᵢ sⱼ |pᵢ − pⱼ|^β + μ v Σ sᵢ ln(sᵢ / qᵢ)
//
// The first two terms are how badly those stops, in those amounts, stand in for something at x: the energy distance,
// squared. It counts how far the stops are from the point, as the weighted average does, and how far they are from
// each other, so a stop behind another adds little, and two together count as about one. The last is how far the mix
// strays from q, the weighted average's shares with the power 4, where a stop's weight comes in; v is about the
// distance to the nearest stop to the power β. There's one answer, each point is on its own, and there's no length in
// it. prototypes/standing-in has the measurements.
// Drawn at every pixel with up to this many stops. With more it's drawn from the grid.
const STAND_IN_MOST_AT_PIXELS = 16;

// The stops' shares at a point, by Newton's method in the shares' logs, all of them together, in double precision.
function standInShares({ boxScale: [sx, sy], options: { standReach, standBlend }, centers, pulls }, p) {
    const count = centers.length;
    const distances = centers.map(([x, y]) => Math.hypot(x - p[0] * sx, y - p[1] * sy));
    const at = distances.findIndex(distance => distance <= 1e-6);
    if (at >= 0 || count === 1)
        return centers.map((_, i) => i === Math.max(at, 0) ? 1 : 0);
    // Every length is in units of the distance to the nearest stop.
    const near = Math.min(...distances), far = distances.map(distance => distance / near), reach = far.map(v => v ** standReach);
    const apart = centers.map(a => centers.map(b => (Math.hypot(a[0] - b[0], a[1] - b[1]) / near) ** standReach));
    const blend = standBlend * far.reduce((sum, v) => sum + v ** -4, 0) ** (-standReach / 4);
    const logs = values => {
        const top = Math.max(...values), cut = values.map(v => Math.max(v - top, -60)), total = Math.log(cut.reduce((sum, v) => sum + Math.exp(v), 0));
        return cut.map(v => v - total);
    };
    const average = logs(far.map((v, i) => STAND_IN_POWER * (Math.log(pulls[i]) - Math.log(v))));
    // It starts from the average without the weights: with heavy ones that's nearer the answer than the average with.
    let log = logs(far.map(v => -STAND_IN_POWER * Math.log(v))), shares = log.map(Math.exp);
    for (let round = 0; round < 60; ++round) {
        const matrix = new Float64Array(count * count), roots = shares.map(Math.sqrt), values = [];
        for (let i = 0; i < count; ++i) {
            let slope = blend * (log[i] - average[i]);
            for (let j = 0; j < count; ++j) {
                const alike = reach[i] + reach[j] - apart[i][j];
                slope += 2 * alike * shares[j];
                matrix[i * count + j] = 2 * roots[i] * roots[j] * alike + (i === j ? blend : 0);
            }
            values.push([-roots[i] * slope, roots[i], 0, 0]);
        }
        const steps = solveLinear(matrix, values, count);
        if (!steps)
            break;
        const both = steps.reduce((sum, [a, b], i) => [sum[0] + roots[i] * a, sum[1] + roots[i] * b], [0, 0]), level = both[0] / both[1];
        const change = steps.map(([a, b], i) => clamp((a - level * b) / roots[i], -3, 3));
        log = logs(log.map((v, i) => v + change[i]));
        shares = log.map(Math.exp);
        if (Math.max(...change.map((v, i) => Math.abs(v) * roots[i])) < 1e-9)
            break;
    }
    return shares;
}

// The same in a shader, for up to `most` stops. Solving them all together costs the cube of how many there are, so each
// round solves only those with a share over 0.0001 together, and moves the rest one by one; it stops when nothing
// moves. `apart` is a table of how far the stops are from each other, to the power β.
const standInShader = (uniforms, centers, apart, { most, territory, standReach, standBlend }) => {
    const together = Math.min(most, 32);
    return `
const standInReach = ${standReach.toFixed(4)};
fn averageColor(p: vec2f) -> vec4f {
    let count = ${uniforms}.count;
    // The log of each stop's distance, and of the nearest's, which every length is taken over.
    var far: array<f32, ${most}>;
    var near = 1e9;
    for (var i = 0u; i < count; i++) {
        let offset = p - ${centers}[i].position;
        let square = dot(offset, offset);
        if (square <= 1e-12) {
            return ${centers}[i].color;
        }
        far[i] = 0.5 * log(square);
        near = min(near, far[i]);
    }
    let scale = exp(-standInReach * near);
    var close = 0.0;
    for (var i = 0u; i < count; i++) {
        close += exp(4.0 * (near - far[i]));
    }
    let blend = ${standBlend.toFixed(4)} * pow(close, -0.25 * standInReach);
    var reach: array<f32, ${most}>;
    // The average's shares with the weights, which it's drawn to, and without, where it starts: their logs.
    var average: array<f32, ${most}>;
    var logs: array<f32, ${most}>;
    var shares: array<f32, ${most}>;
    var top = vec2f(-1e9);
    for (var i = 0u; i < count; i++) {
        reach[i] = exp(standInReach * (far[i] - near));
        logs[i] = ${STAND_IN_POWER.toFixed(1)} * (near - far[i]);
        average[i] = ${STAND_IN_POWER.toFixed(1)} * log(${centers}[i].pull) + logs[i];
        top = max(top, vec2f(average[i], logs[i]));
    }
    var totals = vec2f(0.0);
    for (var i = 0u; i < count; i++) {
        average[i] = max(average[i] - top.x, -60.0);
        logs[i] = max(logs[i] - top.y, -60.0);
        totals += exp(vec2f(average[i], logs[i]));
    }
    totals = log(totals);
    for (var i = 0u; i < count; i++) {
        average[i] -= totals.x;
        logs[i] -= totals.y;
        shares[i] = exp(logs[i]);
    }
    for (var round = 0u; round < ${STAND_IN_ROUNDS}u; round++) {
        var held = 0.0;
        for (var i = 0u; i < count; i++) {
            held += shares[i] * reach[i];
        }
        // How each stop's log share is pulled, and the stops with the most share, in order.
        var slope: array<f32, ${most}>;
        var who: array<u32, ${together}>;
        var share: array<f32, ${together}>;
        var size = 0u;
        for (var i = 0u; i < count; i++) {
            var between = 0.0;
            for (var j = 0u; j < count; j++) {
                between += ${apart}[i * count + j] * shares[j];
            }
            slope[i] = 2.0 * (reach[i] + held - between * scale) + blend * (logs[i] - average[i]);
            if (shares[i] > 1e-4 && (size < ${together}u || shares[i] > share[${together - 1}])) {
                var k = size;
                if (size < ${together}u) {
                    size++;
                } else {
                    k = ${together - 1}u;
                }
                for (; k > 0u && share[k - 1u] < shares[i]; k--) {
                    who[k] = who[k - 1u];
                    share[k] = share[k - 1u];
                }
                who[k] = i;
                share[k] = shares[i];
            }
        }
        // Those together, by Cholesky's method, for the slopes and for the shares' adding up to 1.
        var factor: array<f32, ${together * (together + 1) / 2}>;
        var steps: array<vec2f, ${together}>;
        var root: array<f32, ${together}>;
        var alone: array<bool, ${most}>;
        for (var i = 0u; i < count; i++) {
            alone[i] = true;
        }
        for (var i = 0u; i < size; i++) {
            let a = who[i];
            alone[a] = false;
            root[i] = sqrt(share[i]);
            let row = i * (i + 1u) / 2u;
            steps[i] = vec2f(-root[i] * slope[a], root[i]);
            for (var j = 0u; j < i; j++) {
                let b = who[j];
                let other = j * (j + 1u) / 2u;
                var value = 2.0 * root[i] * root[j] * (reach[a] + reach[b] - ${apart}[a * count + b] * scale);
                for (var k = 0u; k < j; k++) {
                    value -= factor[row + k] * factor[other + k];
                }
                value /= factor[other + j];
                factor[row + j] = value;
                steps[i] -= value * steps[j];
            }
            var value = 4.0 * share[i] * reach[a] + blend;
            for (var k = 0u; k < i; k++) {
                value -= factor[row + k] * factor[row + k];
            }
            value = sqrt(max(value, blend * 1e-3));
            factor[row + i] = value;
            steps[i] /= value;
        }
        for (var last = size; last > 0u; last--) {
            let i = last - 1u;
            for (var k = i + 1u; k < size; k++) {
                steps[i] -= factor[k * (k + 1u) / 2u + i] * steps[k];
            }
            steps[i] /= factor[i * (i + 1u) / 2u + i];
        }
        var sums = vec2f(0.0);
        for (var i = 0u; i < size; i++) {
            sums += root[i] * steps[i];
        }
        // The rest one by one.
        for (var i = 0u; i < count; i++) {
            if (alone[i]) {
                let by = shares[i] / (blend + 4.0 * shares[i] * reach[i] * f32(count));
                sums += vec2f(-slope[i], 1.0) * by;
            }
        }
        let level = sums.x / sums.y;
        var moved = 0.0;
        for (var i = 0u; i < size; i++) {
            let change = clamp((steps[i].x - level * steps[i].y) / root[i], -3.0, 3.0);
            logs[who[i]] += change;
            moved = max(moved, abs(change) * root[i]);
        }
        for (var i = 0u; i < count; i++) {
            if (alone[i]) {
                let change = clamp(-(slope[i] + level) / (blend + 4.0 * shares[i] * reach[i] * f32(count)), -20.0, 3.0);
                logs[i] += change;
                moved = max(moved, abs(change) * sqrt(shares[i]));
            }
        }
        var highest = -1e9;
        for (var i = 0u; i < count; i++) {
            highest = max(highest, logs[i]);
        }
        var total = 0.0;
        for (var i = 0u; i < count; i++) {
            logs[i] = max(logs[i] - highest, -60.0);
            total += exp(logs[i]);
        }
        total = log(total);
        for (var i = 0u; i < count; i++) {
            logs[i] -= total;
            shares[i] = exp(logs[i]);
        }
        if (moved < 2e-4) {
            break;
        }
    }
    ${territory ? territoryOf(centers, "count", territory) : ""}
    var color = vec4f(0.0);
    for (var i = 0u; i < count; i++) {
        color += ${centers}[i].color * shares[i];
    }
    return color;
}
`;
};

// In place of the mix, the territory a point is in, from `shares`, which don't have to add up to 1.
const territoryOf = (centers, count, kind) => `
    var sum = 0.0;
    var first = 0u;
    var largest = vec2f(0.0);
    for (var i = 0u; i < ${count}; i++) {
        sum += shares[i];
        if (shares[i] > largest.x) {
            largest = vec2f(shares[i], largest.x);
            first = i;
        } else {
            largest.y = max(largest.y, shares[i]);
        }
    }
    return territoryColor(${centers}[first].color, largest / sum, ${kind}u);
`;

// The average's color at a point in units of the box's shorter side. `uniforms` and `centers` name a shader's own.
// Each direction is taken with its opposite: a stop is on one side or the other.
const averageShader = (uniforms, centers, { most, territory, shadowSharpness = SHADOW_SHARPNESS, shadowFalloff = SHADOW_FALLOFF, shadowDirections = SHADOW_DIRECTIONS }) => `
const shadowDirections = array<vec2f, ${shadowDirections / 2}>(${Array.from({ length: shadowDirections / 2 }, (_, d) => 2 * Math.PI * (d + 0.5) / shadowDirections).map(angle => `vec2f(${Math.cos(angle).toFixed(8)}, ${Math.sin(angle).toFixed(8)})`).join(", ")});

fn averageColor(p: vec2f) -> vec4f {
    var nearest = 0.0;
    for (var i = 0u; i < ${uniforms}.count; i++) {
        let offset = ${centers}[i].position - p;
        let square = dot(offset, offset);
        if (square <= 1e-12) {
            return ${centers}[i].color;
        }
        nearest = max(nearest, ${centers}[i].pull * inverseSqrt(square));
    }
    var color = vec4f(0.0);
    var total = 0.0;
    ${territory ? `var shares: array<f32, ${most}>;` : ""}
    if (${uniforms}.power > 0.0) {
        for (var i = 0u; i < ${uniforms}.count; i++) {
            let offset = ${centers}[i].position - p;
            let share = pow(${centers}[i].pull * inverseSqrt(dot(offset, offset)) / nearest, ${uniforms}.power);
            color += ${centers}[i].color * share;
            total += share;
            ${territory ? "shares[i] = share;" : ""}
        }
        ${territory ? territoryOf(centers, `${uniforms}.count`, territory) : "return color / total;"}
    }
    for (var d = 0u; d < ${shadowDirections / 2}u; d++) {
        let direction = shadowDirections[d];
        var ahead = vec4f(0.0);
        var behind = vec4f(0.0);
        var sums = vec2f(0.0);
        ${territory ? `var sides: array<vec2f, ${most}>;` : ""}
        for (var i = 0u; i < ${uniforms}.count; i++) {
            let offset = ${centers}[i].position - p;
            let near = dot(offset, direction) / dot(offset, offset) * (${centers}[i].pull / nearest);
            var share = near;
            ${"share *= share; ".repeat(Math.log2(shadowSharpness))}
            let side = select(vec2f(0.0, share), vec2f(share, 0.0), near > 0.0);
            ahead += ${centers}[i].color * side.x;
            behind += ${centers}[i].color * side.y;
            sums += side;
            ${territory ? "sides[i] = side;" : ""}
        }
        let by = select(vec2f(0.0), pow(max(sums, vec2f(1e-37)), vec2f(${(shadowFalloff / shadowSharpness - 1).toFixed(6)})), sums > vec2f(1e-37));
        color += ahead * by.x + behind * by.y;
        total += dot(sums, by);
        ${territory ? `for (var i = 0u; i < ${uniforms}.count; i++) {
            shares[i] += dot(sides[i], by);
        }` : ""}
    }
    ${territory ? territoryOf(centers, `${uniforms}.count`, territory) : "return color / total;"}
}
`;

// Writes the average's color into each texel of a grid, at the texel's center. The window is the part of the grid
// the box takes up, which is all of it unless the edges are open.
const averageGridShader = kind => `
struct Average {
    window: vec4f,
    boxScale: vec2f,
    power: f32,
    count: u32,
}
struct AverageCenter {
    position: vec2f,
    pull: f32,
    color: vec4f,
}
@group(0) @binding(0) var<uniform> average: Average;
@group(0) @binding(1) var<storage, read> averageCenters: array<AverageCenter>;
@group(0) @binding(2) var averageOut: texture_storage_2d<rgba32float, write>;
${kind.standIn ? "@group(0) @binding(3) var<storage, read> averageApart: array<f32>;" : ""}
${kind.territory ? TERRITORY_SHADER : ""}${kind.standIn ? standInShader("average", "averageCenters", "averageApart", kind) : averageShader("average", "averageCenters", kind)}
@compute @workgroup_size(8, 8)
fn averageEvaluate(@builtin(global_invocation_id) id: vec3<u32>) {
    let size = textureDimensions(averageOut);
    if (id.x >= size.x || id.y >= size.y) {
        return;
    }
    let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
    textureStore(averageOut, vec2<i32>(id.xy), averageColor((uv - average.window.xy) / average.window.zw * average.boxScale));
}
`;

// Draws the average itself, at every pixel. Appended to the renderer's shader, for its vertex stage, toSRGB() and
// ditherNoise().
const averagePixelShader = kind => `
struct AveragePixel {
    boxScale: vec2f,
    power: f32,
    count: u32,
}
struct AveragePixelCenter {
    position: vec2f,
    pull: f32,
    color: vec4f,
}
@group(0) @binding(30) var<uniform> averagePixel: AveragePixel;
@group(0) @binding(31) var<storage, read> averagePixelCenters: array<AveragePixelCenter>;
${kind.standIn ? "@group(0) @binding(32) var<storage, read> averagePixelApart: array<f32>;" : ""}
${kind.territory ? TERRITORY_SHADER : ""}${kind.standIn ? standInShader("averagePixel", "averagePixelCenters", "averagePixelApart", kind) : averageShader("averagePixel", "averagePixelCenters", kind)}
@fragment
fn averagePixelFragment(input: DisplayVertex) -> @location(0) vec4<f32> {
    let color = toSRGB(averageColor(input.uv * averagePixel.boxScale), display.space);
    let encoded = saturate(color.rgb + (ditherNoise(input.position.xy) - 0.5) / 255.0);
    return vec4<f32>(encoded * color.a, color.a);
}
`;

// The weighted average as a model beside the others. It has nothing to solve at all: each texel of every level takes
// the average's color at its center, and the gradient is drawn from the grid, or with `perPixel`, at every pixel.
class AverageRenderer extends WebGPUFreeformGradientRenderer {
    constructor(device, options) {
        super(device, options);
        this.averagePipelines = new Map();
        this.averageUniforms = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.centerBuffer = this.apartBuffer = null;
        this.pixelUniforms = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
        this.shaderOptions = options;
    }

    // The pipelines for the gradient's average and its settings, which are written into its shader. The balanced one's
    // has room for a number of stops, a power of 2, and so has any that shows territories.
    pipelinesFor({ model, options, centers, territory }) {
        const standIn = model === "standin";
        const kind = { standIn, territory, most: standIn || territory ? Math.max(4, 2 ** Math.ceil(Math.log2(Math.max(1, centers.length)))) : 0, ...options };
        const key = JSON.stringify(kind);
        if (!this.averagePipelines.has(key)) {
            const { device, shaderOptions: { shader, format } } = this;
            const module = device.createShaderModule({ code: averageGridShader(kind) }), pixelModule = device.createShaderModule({ code: shader + averagePixelShader(kind) });
            this.averagePipelines.set(key, {
                grid: device.createComputePipeline({ layout: "auto", compute: { module, entryPoint: "averageEvaluate" } }),
                pixel: device.createRenderPipeline({
                    layout: "auto",
                    vertex: { module: pixelModule, entryPoint: "freeformDisplayVertex" },
                    fragment: { module: pixelModule, entryPoint: "averagePixelFragment", targets: [{ format }] },
                    primitive: { topology: "triangle-list" },
                }),
            });
        }
        return this.averagePipelines.get(key);
    }

    encode(encoder, view, width, height) {
        const { device, gradient } = this;
        // The centers are packed when the grid is filled, so the grid comes first.
        if (!gradient?.perPixel || gradient.isEmpty || !this.centerBuffer || !this.solvedSize)
            return super.encode(encoder, view, width, height);
        const display = new ArrayBuffer(32);
        new Uint32Array(display, 0, 4).set([gradient.space, gradient.outputIsDisplayP3 ?? 0, gradient.gamutMapping ?? 0, 0]);
        new Float32Array(display, 16, 4).set(gradient.window ?? [0, 0, 1, 1]);
        device.queue.writeBuffer(this.displayUniforms, 0, display);
        const { boxScale, power, centers } = gradient.average;
        const uniforms = new ArrayBuffer(16);
        new Float32Array(uniforms, 0, 3).set([...boxScale, power]);
        new Uint32Array(uniforms, 12, 1)[0] = centers.length;
        device.queue.writeBuffer(this.pixelUniforms, 0, uniforms);
        const { pixel } = this.pipelinesFor(gradient.average);
        const pass = encoder.beginRenderPass({
            colorAttachments: [{ view, clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: "clear", storeOp: "store" }],
        });
        pass.setPipeline(pixel);
        pass.setBindGroup(0, this.bindGroup(pixel, [
            { binding: 0, resource: { buffer: this.displayUniforms } },
            { binding: 30, resource: { buffer: this.pixelUniforms } },
            { binding: 31, resource: { buffer: this.centerBuffer } },
            ...(gradient.average.model === "standin" ? [{ binding: 32, resource: { buffer: this.apartBuffer } }] : []),
        ]));
        pass.draw(3);
        pass.end();
    }

    encodeSolve(encoder) {
        const { device, gradient, levels } = this;
        this.slots = new Map();
        this.slotData = new ArrayBuffer(uniformSlotBytes * uniformSlots);
        this.packSources();
        this.pass = encoder.beginComputePass();
        if (gradient.isEmpty) {
            this.fill(levels[0], [0, 0, 0, 0]);
        } else {
            const { boxScale, power, centers, pulls } = gradient.average;
            const uniforms = new ArrayBuffer(32);
            new Float32Array(uniforms, 0, 7).set([...(gradient.window ?? [0, 0, 1, 1]), ...boxScale, power]);
            new Uint32Array(uniforms, 28, 1)[0] = centers.length;
            device.queue.writeBuffer(this.averageUniforms, 0, uniforms);
            // A center is its position and its pull, then its color from a multiple of 16 bytes.
            const packed = new Float32Array(Math.max(1, centers.length) * 8);
            centers.forEach(([x, y, ...color], i) => packed.set([x, y, pulls[i], 0, ...color], i * 8));
            this.centerBuffer = this.storageBuffer(this.centerBuffer, packed);
            const standIn = gradient.average.model === "standin";
            if (standIn)
                this.apartBuffer = this.storageBuffer(this.apartBuffer, Float32Array.from(centers.flatMap(a => centers.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]) ** gradient.average.options.standReach))));
            const { grid } = this.pipelinesFor(gradient.average);
            for (let index = 0; index < levels.length; index++) {
                const level = levels[index];
                // What the stops hold, for the visualizations: the texel each is in.
                this.holdLevel(index);
                level.values.current = 0;
                this.pass.setPipeline(grid);
                this.pass.setBindGroup(0, this.bindGroup(grid, [
                    { binding: 0, resource: { buffer: this.averageUniforms } },
                    { binding: 1, resource: { buffer: this.centerBuffer } },
                    { binding: 2, resource: this.view(level.values.textures[0]) },
                    ...(standIn ? [{ binding: 3, resource: { buffer: this.apartBuffer } }] : []),
                ]));
                this.pass.dispatchWorkgroups(Math.ceil(level.width / 8), Math.ceil(level.height / 8));
            }
        }
        this.pass.end();
        this.pass = null;
        device.queue.writeBuffer(this.uniforms, 0, this.slotData, 0, uniformSlotBytes * Math.max(this.slots.size, 1));
        this.makeEdges();
    }
}
MODEL_RENDERERS.average = AverageRenderer;
MODEL_RENDERERS.shadowed = AverageRenderer;
MODEL_RENDERERS.standin = AverageRenderer;

// MARK: - Stops to the renderer

// How far a stop holds its color in the grid models, in units of the box's shorter side, at a spread of 0:
// MeshShader2's default point radius.
const STOP_RADIUS = 0.01;
// How far it holds its color at a spread of 100%.
const FULL_SPREAD = 0.35;

// In the grid models a stop holds a disc, which also holds the surface flat there, or with a spread of 0 just the
// texel it's in, which holds its color and leaves its slope free.
const STOP_SIZES = ["disc", "texel"];
const spreadRadius = stop => {
    const least = state.stopSize === "texel" ? 0 : STOP_RADIUS;
    return least + (FULL_SPREAD - least) * stop.spread / 100;
};

// The stops' colors as the renderer takes them.
const stopColors = () => rendererColors(state.stops.map(stop => interpolationComponents(stop.color)));

// The spline a box's renderer takes: for the gradient, the part of it the view shows; for its second renderer, the
// selected stop's influence, or U(r) around it.
function rendererSpline(colors, scalar, model) {
    // The gradient's own is the one the overlay and the numbers have, solved within the stops' colors if that's
    // chosen; the influence's is fit to its own colors and left as it is.
    if (scalar) {
        const spline = fitSpline(colors, false, model === "definition");
        return state.view === "basis" ? basisSpline(spline) : spline;
    }
    if (model === "definition")
        return viewDefinition();
    return viewSpline(currentSpline());
}

// The part of a series the chosen view shows: all of it, the constant and the selected stop's term, or the first
// few of its cosines.
function viewSeries(series) {
    const cosines = state.cosines;
    if (state.view === "seriesTerm")
        return { ...series, cosines, cut: cosines, weights: series.weights.map((weight, i) => series.stops[i] === selection ? weight : [0, 0, 0, 0]) };
    return { ...series, cosines, cut: state.view === "partial" ? Math.min(state.cut, cosines) : cosines };
}

// G from the selected stop alone, as a gray the influence's colors show: scaled so that where it's furthest from 0
// it's 1 or -1. It's 0 on average. Its broad waves are nearly all of it, so a small table at a few places finds how
// far it goes.
function pullSeries(series) {
    const center = series.stops.indexOf(selection);
    const unit = { ...series, constant: [0, 0, 0, 1], weights: series.weights.map((_, i) => i === center ? [1, 1, 1, 0] : [0, 0, 0, 0]) };
    const table = seriesTable(unit, 16);
    let furthest = 0;
    for (let i = 0; i <= 24; ++i) {
        for (let j = 0; j <= 24; ++j)
            furthest = Math.max(furthest, Math.abs(tableColor(table, 16, 16, [i / 24, j / 24])[0]));
    }
    // With tension it's a peak at the stop, which a small table rounds off: there it's G itself.
    if (center >= 0)
        furthest = Math.max(furthest, Math.abs(seriesPull(...series.size, series.places[center], series.places[center], series.tension)));
    const scale = furthest > 0 ? 1 / furthest : 0;
    return {
        ...unit, cosines: state.cosines, cut: state.cosines, balanced: true,
        weights: unit.weights.map(weight => weight.map(v => v * scale)),
    };
}

// The series a box's renderer takes: for the gradient, the part of it the view shows; for its second renderer, the
// selected stop's influence, G from it, or one cosine.
function rendererSeries(colors, scalar) {
    if (scalar && state.view === "wave")
        return { single: state.wave.slice(), cosines: state.cosines, cut: state.cosines, balanced: true };
    const series = fitSeries(colors);
    if (scalar)
        return state.view === "pull" ? pullSeries(series) : { ...series, cosines: state.cosines, cut: state.cosines };
    const shown = viewSeries(series);
    // Solved within the stops' colors: the bounded table, a step further each time it's asked for until it settles.
    // The table isn't part of what's compared to tell whether the gradient changed; its revision is.
    if (solvesWithin() && state.view !== "seriesTerm") {
        const bounded = withinSeries(series, colors, true);
        shown.revision = bounded.revision;
        // Its first few cosines alone are shown as they are.
        if (shown.cut === shown.cosines)
            shown.kept = bounded.kept;
        Object.defineProperty(shown, "table", { value: bounded.table.slice(), enumerable: false });
    }
    return shown;
}

// Where the series has a stop, 0 to 1 across and down the gradient box: where it is, or if that's outside the
// series' box, where the box's mirrors show it.
function seriesPoint(stop) {
    const [sx, sy] = boxScale();
    const { size, origin } = seriesBox();
    return [(folded(stop.p[0] * sx + origin[0], size[0]) - origin[0]) / sx, (folded(stop.p[1] * sy + origin[1], size[1]) - origin[1]) / sy];
}

// The part of the series' box that a box does or would cover whose part [x, y, width, height] is the gradient box: the
// gradient box itself for [0, 0, 1, 1], and the grid for the view's window.
function seriesPart(x, y, width, height) {
    const corner = seriesFraction([-x / width, -y / height]), opposite = seriesFraction([(1 - x) / width, (1 - y) / height]);
    return [...corner, opposite[0] - corner[0], opposite[1] - corner[1]];
}

// The views that show a part of the spline or of the series in place of the whole gradient, and whose box each is in.
// The other models' boxes show their gradients.
const PART_VIEWS = { plane: "spline", term: "spline", terms: "spline", partial: "series", seriesTerm: "series" };
const showsPart = model => PART_VIEWS[state.view] === model;

// Whether the series' box shows something of its own in place of the gradient: its table, or the box among its
// mirror images. Stops aren't edited there.
const isAverage = model => model === "average" || model === "shadowed" || model === "standin";
// The models that mix the stops' colors by shares over 0 at every point.
const mixesByShares = model => isAverage(model) || model === "bounded";
const seriesShows = view => view.model === "series" && (state.view === "table" || state.view === "mirror") ? state.view : null;

// The gradient as MeshShader2's renderer takes it: each stop a point, held out to its spread. The thin plate
// spline, the cosine series and the averages have the stops' points alone, and what's made from them.
// `part` is true for the box's one number, and "picture" for what's drawn over its gradient: the stops' territories.
function gradientData(model, part = false) {
    const influence = part === true, territory = part === "picture" ? territoryKind() : 0;
    // For the influence, the selected stop is 1 and the others 0, in srgb-linear.
    const colors = influence ? state.stops.map((_, i) => [...Array(3).fill(i === selection ? 1 : 0), 1]) : stopColors();
    const formula = isSpline(model) || model === "series" || mixesByShares(model);
    const points = [];
    state.stops.forEach((stop, i) => points.push(...colors[i], ...(model === "series" || model === "bounded" ? seriesPoint(stop) : stop.p), formula ? 0 : spreadRadius(stop), 0));
    const average = [0, 1, 2, 3].map(k => colors.length ? colors.reduce((sum, c) => sum + c[k], 0) / colors.length : 0);
    // Weights: for the sheets a shift, and for the harmonic grid what each stop's share is multiplied by. The views of
    // one stop's part in a sheet, but for its influence, show it as it is.
    const shift = !influence || state.view === "influence" ? weightShift(model) : null;
    const weighs = model === "harmonic" && state.stops.some(stop => stop.weight);
    // The series is a sum taken along rows and columns, which a shift bends, so with weights it's drawn from the grid.
    const perPixel = !influence && state.splineDrawing === "pixel" && !(shift && model === "series");
    // The whole gradient is kept to the stops' colors, if it's kept at all: not a part of it, nor one number.
    const limit = !influence && (state.limit === "clamp" || state.limit === "ease") && colors.length && !showsPart(model) ? stopLimits(colors) : null;
    return {
        space: influence ? spaceIndex("srgb-linear") : spaceIndex(state.space), resolution: solveResolution(), model,
        isEmpty: !points.length, average, points, segments: [], lines: [], hasTwoSidedLines: false,
        isOpaque: colors.every(c => c[3] >= 1),
        ...(shift ? { shift } : {}),
        ...(weighs ? { pulls: state.stops.map(stop => 2 ** clamp(stop.weight ?? 0, -HARMONIC_MOST, HARMONIC_MOST)) } : {}),
        ...(isSpline(model) ? { spline: rendererSpline(colors, influence, model), perPixel, limit: model === "spline" ? limit : null } : {}),
        ...(isAverage(model) ? { average: { ...averageCenters(colors, model), territory }, perPixel: perPixel && (model !== "standin" || state.stops.length <= STAND_IN_MOST_AT_PIXELS) } : {}),
        ...(model === "bounded" && points.length ? {
            series: rendererShares(colors, territory), perPixel, seriesGrid: seriesPart(...viewWindow()), shown: seriesPart(0, 0, 1, 1),
        } : {}),
        // The parts of the series' box the grid covers and the view shows. Among its mirror images the series' box
        // is the middle third of what's drawn, which only the table draws.
        ...(model === "series" ? {
            series: rendererSeries(colors, influence), limit, perPixel: perPixel || (!influence && state.view === "mirror"),
            seriesGrid: seriesPart(...viewWindow()),
            shown: !influence && state.view === "mirror" ? [-1, -1, 3, 3] : seriesPart(0, 0, 1, 1),
        } : {}),
    };
}

__COMMON_PAGE__
// MARK: - About the models

const MODEL_ABOUT = {
    spline: {
        note: "A stiff sheet laid over thin pegs on an endless plane. It passes exactly through every stop, bends as little as it can between them, and beyond them keeps going in a straight line. It's a formula of the stops, worked out here at every pixel, as WebKit draws it, or at each texel of the grid the other models solve on. Tension, in Settings, makes it the spline in tension (∆²u − τ²∆u = 0, in the whole plane): U becomes K0(τr) + ln(τr/2) + γ, the linear part a constant, and far from the stops the sheet is a skin with no slope to carry on, so it goes far less past the stops' colors. The tension is a length, so unless it's measured in the stops' scale the same stops in a box of another size give another gradient. A stop's weight moves where the sheet is read: each point takes its color from nearer the heavy stops, twice as near for each 1. WebKit reads a weight but doesn't draw with it yet.",
        pros: ["Exact, so every engine can match", "The smoothest possible blend", "Nothing to tune: no grid, no stop size, no edges", "Cheap to draw, and what freeform-gradient() draws in WebKit", "Stops can go anywhere, even outside the box"],
        cons: ["Overshoots, often far", "Runs away in straight lines past the stops", "Every stop affects the whole box", "Needs special cases for one stop, stops on a line, and stops in the same place", "Cost grows with the number of stops", "No room for a spread, or for lines"],
        source: "Made here, from the thin plate spline, the spline in tension and the hull of the stops' colors. docs/freeform.md in this editor's repository argues for each choice.",
        spec: "A spec would define the formula, how positions are normalized, and what happens when stops share a position or sit on a line. Nothing depends on resolution, so engines can match each other apart from rounding.",
    },
    series: {
        note: "The same stiff sheet as the thin plate spline (∆²u = 0), in a box whose edges are mirrors, so the sheet meets each edge flat. Such a sheet is a sum of the cosines that fit the box, and a stop's pull on it has a known amount of each, so the answer can be written down: a small solve for the stops' weights, as the spline has, then a table of cosines, added up here at every pixel. The whole series has no end, but its cosines shrink so fast that a small table is enough. With tension they shrink more slowly, and it takes more of them. Tension, in Settings, makes the sheet a stretched skin as well (∆²u − τ²∆u = 0): near a stop it's still the stiff sheet, and further than 1/τ away it's the harmonic model's skin, so it goes less far past the stops' colors and each stop shows more as a spot. Weights move where the sheet is read, as in the thin plate spline, and with them it's drawn from the grid.",
        pros: ["A formula, so every engine can match, to a stated tolerance", "As smooth as the spline", "Ends at the box's edges, so it stays bounded and overshoots less", "No special cases: one stop, stops on a line and stops outside the box all work", "Drawing cost doesn't grow with the number of stops"],
        cons: ["Still overshoots between and past the stops", "Depends on the box: the same stops in a box of another shape give other colors", "The table is cut off somewhere, which shows most at the stops", "Every stop affects the whole box", "As written here, no lines, no edges but mirrors, and a spread only as a ring of points"],
        source: "The textbook series for a rectangular plate: Navier's double trigonometric series (1820), with cosines for edges that stay flat in place of his sines for edges that are pinned, and one of its two sums in closed form, as in Lévy's single series (1899). It's the model Finch, Snyder and Hoppe solve on a grid, in a box with mirrored edges.",
        spec: "A spec would define the formula, that the box's edges are mirrors, what a stop outside the box does (here it's mirrored in, or the series' box grows to take it in), and how near a drawing has to come to the whole series. Nothing depends on a grid.",
    },
    biharmonic: {
        note: "The same stiff sheet as the thin plate spline (∆²u = 0), cut to the box and solved on a grid, coarse to fine. Each stop holds its color across a disc out to its spread, or with One texel and no spread, at its point alone. With that and Mirrored edges it's the grid's own answer to what the biharmonic series writes down, and settles on it as the grid gets finer. With Natural edges it's as close as it comes to the spline: a sheet held only at the stops, but one that ends at the box where the spline's runs on. Weights move where the sheet is read, as in the thin plate spline.",
        pros: ["As smooth as the spline", "Ends at the box's edges, so it overshoots less", "Single points are enough to hold it", "A stop can have a spread, and there's room for lines and curves", "Drawing cost doesn't grow with the number of stops"],
        cons: ["Still overshoots between and past the stops, most of all near the box's edges", "Needs a solver, so engines would only match approximately", "What happens at the box's edges changes the result", "Solves again whenever a stop moves or the box changes size"],
        source: "Finch, Snyder and Hoppe, <a href=\"https://hhoppe.com/proj/freeform/\" target=\"_blank\" rel=\"noopener\">“Freeform Vector Graphics with Controlled Thin-Plate Splines”</a> (2011, <a href=\"https://doi.org/10.1145/2070781.2024200\" target=\"_blank\" rel=\"noopener\">DOI</a>). They minimize the thin plate's energy on a pixel grid, holding each stop at a single point and leaving the grid's edges free.",
        spec: "On top of the spline's, a spec would define how big a stop is and what its spread does, what happens at the box's edges, and how accurate the solve has to be.",
    },
    average: {
        note: "No sheet and no membrane: each point's color is the average of the stops' colors, each weighted by one over its distance to the point, raised to a power. Near a stop that stop's weight swamps the others, so the average passes through every stop's color, and since it's an average with positive weights it can't leave the colors it's averaging.",
        pros: ["Never overshoots", "A formula, exact, so every engine can match", "Nothing to solve at all, and nothing to tune but the power", "Doesn't depend on the box, and stops can go anywhere", "Each stop's influence stays between 0 and 1"],
        cons: ["Flat at every stop with a power over 1, and creased there with 1, so stops show as spots", "Never carries a slope past the stops: two stops don't make a ramp, and far from the stops everything turns to their average", "Every stop affects the whole box, and a stop's color leaks past the stops beside it", "Cost grows with the number of stops", "No room for a spread, or for lines"],
        source: "Shepard, <a href=\"https://doi.org/10.1145/800186.810616\" target=\"_blank\" rel=\"noopener\">“A two-dimensional interpolation function for irregularly-spaced data”</a> (1968): inverse distance weighting.",
        spec: "A spec would define the formula, the power, how distances are measured in a box that isn't square, and what happens when stops share a position. Nothing depends on resolution.",
    },
    shadowed: {
        note: "The weighted average, looking out from each point. In every direction the nearer stops hide the ones behind them, so a stop colors the ground out to the stops around it and little past them. A direction is shared by the stops in it, each by its distance and how squarely it's faced, and counts for as much as its nearest stop is near. It's a sum over 32 directions at every pixel. How sharply stops hide each other, how fast a color falls away and how many directions there are can be changed in Settings. A stop's weight makes it count as if it were nearer, twice as near for each 1, or further for each −1; under about −12 it's as if the stop weren't there.",
        pros: ["Never overshoots: every color is a mix of the stops'", "Nothing to solve, so it's a short shader and nothing else", "Any weight works, over or under 0", "Doesn't depend on the box, or on how big the stops are drawn", "A stop's color stays near it, where the plain average's leaks across the box"],
        cons: ["Level at every stop, so a stop put on a slope makes a small flat there, or creased there if it falls away by 1 / distance", "A stop added in the color already there changes the gradient around it", "Cost grows with the number of stops", "Two numbers were chosen by measuring: how sharply stops hide each other, and how fast a stop's color falls away"],
        source: "Made here, from Shepard's average (1968) and the Voronoi cell a point would have among the stops, which natural neighbor interpolation shares colors by (Sibson, 1981).",
        spec: "A spec would give the formula, its two numbers, and whether the directions are a count or an integral. Nothing depends on a grid or a solver.",
    },
    definition: {
        note: "What we'd propose a freeform gradient be: of all the sheets through the stops whose every color is a mix of the stops', the one that bends and stretches least. It's the thin plate spline with a tension of 1 in the box's shorter side, solved within the hull of the stops' colors. Where the plain sheet would leave the hull, points are added that push it back in, which Points the solve added shows. It's then a formula, summed at every pixel. The settings, but how it's drawn, are for the other models and don't change it. The sheet before it's held, under Visualize, shows what they're holding in. Weights move where the sheet is read, as in the thin plate spline, always to a place in the box, so its colors stay mixes of the stops'.",
        pros: ["Never overshoots: every color is a mix of the stops'", "Smooth at the stops, with no peaks", "A stop added in the color already there changes next to nothing", "Has no edges to choose, and stops can go outside the box", "Said in one sentence, whatever solves it"],
        cons: ["The most to solve: rounds of finding where the sheet has to be held", "Up to 90 or so terms to sum at a pixel for the presets, and more for more stops, where the thin plate spline has one for each stop", "Held only inside the box, so in a bigger box the same stops' gradient shifts a little", "Held at places on a grid, so it's within the hull to a tolerance", "Weights aren't part of the sentence, but a step after it"],
        source: "Duchon's thin plate splines (1977) and Franke's splines in tension (1985), with the bounds added as in shape-constrained smoothing.",
        spec: "A spec would give the sentence, the tension, and how close to it an engine has to come. How it's solved would be up to the engine.",
    },
    standin: {
        note: "Each point's color is the mix of the stops that best stands in for something at that point. A stop is a poor stand-in if it's far away, and two that are near each other mostly say the same thing, so a stop behind another adds little and two together count as about one. The mix is then drawn part of the way to a weighted average's, which rounds it off. It's a small problem at each pixel, with one answer, that no other pixel has a part in. A stop's weight pulls the mix toward it: a heavy stop spreads until it meets the others, and they keep their places. Settings has how much of the average it takes and how distance counts. With more than 16 stops it's drawn from the grid.",
        pros: ["Never overshoots: every color is a mix of the stops'", "Nothing to solve ahead of drawing, and each pixel is on its own", "Of the averages here, the nearest to the bounded spline", "Any weight works, over or under 0, and gently", "Doesn't depend on the box, or on how big the stops are drawn"],
        cons: ["Creased at a stop on the side that faces another, and level on the side that doesn't, so a stop put on a slope shows", "A stop added in the color already there changes the gradient around it", "The slowest at a pixel: a few rounds of a small solve, more with more stops", "Three numbers were chosen by measuring how near it comes to the bounded spline"],
        source: "Made here, from three known parts: kriging with weights kept from going under 0, maximum-entropy approximants, and the energy distance between a point and a set of samples.",
        spec: "A spec would give what's made least, its three numbers, and how close an engine has to come. Nothing depends on a grid, and engines could solve it as they like.",
    },
    bounded: {
        note: "Each stop has a share of every point: all of its own, none of the other stops', never less than none, and all of them adding up to 1. Of all the shares like that, these bend the least together, as stiff sheets do. The color is the stops' colors mixed by the shares. The shares don't depend on the colors, so changing a color or a weight is only another mix. Moving a stop solves them again, from where they were, a few milliseconds at a time: the gradient settles as you watch. Stops closer together than its waves can tell apart are held to a mix of their colors, and each one's own is put back around it. A stop's weight multiplies its share, twice as much for each 1. It takes the series' settings, its tension and discs too, but at most 32 cosines each way. Solve again, slowly, under Visualize, shows it settling.",
        pros: ["Never overshoots: every color is a mix of the stops'", "The smoothest of those here with a share for each stop", "Colors and weights change without a solve", "Drawing is a sum of small tables"],
        cons: ["A solve over the whole box, with a sheet for each stop, whenever a stop moves", "Level at every stop, so a stop put on a slope makes a small flat there", "Weights past about 4 make hard edges", "Depends on the box, whose edges are mirrors"],
        source: "Jacobson, Baran, Popović and Sorkine, “Bounded Biharmonic Weights for Real-Time Deformation” (2011), whose weights move the parts of a drawing with its handles. Here they mix colors.",
        spec: "A spec would give what the shares have to be, the box's edges, and how close an engine has to come. How they're solved would be up to the engine.",
    },
    harmonic: {
        note: "A stretched membrane (∆u = 0) held at the stops. It forms a tent at each one, and never goes past the stops' colors. It's solved on a grid, coarse to fine. A stop's weight multiplies its share of each point, twice as much for each 1, up to 8 either way. That's a second solve, or a third if a stop isn't opaque.",
        pros: ["Never overshoots", "Each stop's influence stays between 0 and 1", "Simple, with fast solvers that suit the GPU"],
        cons: ["Peaks at every stop", "A stop needs a size: without one, its color shrinks to a dot as the grid gets finer", "Can look flat between stops"],
        source: "Orzan et al., <a href=\"https://inria.hal.science/inria-00274768\" target=\"_blank\" rel=\"noopener\">“Diffusion Curves: A Vector Representation for Smooth-Shaded Images”</a> (2008, <a href=\"https://doi.org/10.1145/1399504.1360691\" target=\"_blank\" rel=\"noopener\">DOI</a>), which spreads colors out from curves the same way.",
        spec: "As for the biharmonic model, and a size for every stop, which it can't do without.",
    },
};

// MARK: - View notes

const VIEW_NOTES = {
    territory: "For the models that mix the stops' colors by shares over 0: each point in the color of the stop with the largest share, fainter the smaller that is, with a dark line where two are nearly even. With no weights the lines are close to half way between stops. Change a stop's weight to see how each model takes it: in the weighted and shadowed averages a heavy stop runs over the others and leaves them as islands, in the balanced average it spreads until it meets them, and in the bounded biharmonic it grows out to where the others' shares begin. The other boxes show their gradients.",
    terms: "The thin plate spline built up a stop at a time: the linear part alone at 0, then each stop's term, wᵢ·U(r), added in the stops' order. Until the last is in, the sum can be far from every stop, since the weights were solved together, for all of them at once. With it each stop has its color. In 3D the pins show how far there is to go. With Solved within, the points the solve added come with the last stop. The other boxes show their gradients.",
    rounds: "How the bounded spline is solved. Round 1 is the sheet through the stops with nothing holding it in. The solve looks for the places where it's furthest past a mix of the stops' colors, adds a point at each that pushes it back, and solves again, until nowhere is past. A black dot is a point holding the sheet in this round, bigger the harder it pushes. An orange dot is a place found past, held from the next round on. A blue dot is a point that would have to pull the sheet outward to hold it, which means it isn't needed, so it's let go. 3D shows the pushes as arrows. The other boxes show their gradients.",
    unheld: "The bounded spline's sheet before anything holds it within the stops' colors: the thin plate spline with a tension of 1. Points the solve added shows where points are then added, each pushing straight back in: they gather where this goes past the stops. Compare it with The gradient. The other boxes show their gradients.",
    gradient: "The gradient each model draws from the same stops.",
    holds: "What each model is held to, in the stops' colors, over the faded gradient. In the grid models a stop holds a disc out to its spread, with a radius of at least 1% of the box's shorter side, or with One texel and no spread, the one texel it's in. The other models have each stop's point alone, marked by the texel it's in: for the series, where the box's mirrors show a stop that's outside the box, and with Stops hold set to A disc, for the spline, the series and the bounded biharmonic, the points of its ring as well, which its box shows as dots. With each stop's tension its own, a disc is 5% of the way to the stop's nearest stop, and with its spread up to 40%. Set Grid to 128 to see the texels.",
    gamut: "Hatching marks where the colors fall outside the chosen gamut, where they're clipped or gamut mapped to draw them. The thin plate spline keeps its slope past the stops, across the whole plane, so it goes furthest. The biharmonic model's goes past them too, but ends at the box, and unless its edges are Natural or Free it has to come level at them, or at a bigger box's, so it goes less far. The harmonic model makes each texel the average of its neighbors, so it can't go past the colors it's held to, and the averages, the bounded spline and the bounded biharmonic are mixes of the stops' colors themselves. In oklab, a mix of two colors inside sRGB can also fall outside it, in any model.",
    isolines: "Lines of equal lightness, every 0.025 of Oklab L. The thin plate spline's and the biharmonic model's bend smoothly through and around the stops, since their slopes are continuous; the spline's run on past the box as they are, and the biharmonic model's turn to meet a mirrored edge squarely. The harmonic model's ring each stop tightly and kink around it. The averages', the bounded spline's and the bounded biharmonic's go nowhere past the lightest or darkest stop. They ring each stop too where the model is level there, as most are: the weighted average is creased with a power of 1, the shadowed average when it falls away by 1 / distance, and the balanced average on the side of a stop that faces another.",
    influence: "Each model mixes the stops' colors in fixed proportions, so each point's color is a weighted sum of them. This shows the selected stop's weight: orange where it adds its color, white where it adds none, blue where it takes color away, and dark red above 1. The harmonic model's, the averages' and the bounded biharmonic's stay between 0 and 1. The bounded spline's is its sheet's before it's held, since how it's held depends on the colors. The biharmonic model's has negative patches and can go above 1, but it ends at the box's edges. The thin plate spline's grows without limit away from the stops, or with tension levels off. With Past the stops set to one of the Solved within choices, the spline's and the series' are the ones before that. 3D shows it as a surface: the shape the sheet or the membrane takes with the selected stop held at 1 and the others at 0.",
    difference: "White where two models agree, purple where they differ, darkest at a difference of 0.15 in Oklab (ΔE OK) or more. The colors compared are the ones that can be shown, clipped to sRGB, so two models that are both far past it can look alike here. Each box shows its difference from the first other box shown. To see how near the grid comes to the series, show only the biharmonic series and the biharmonic grid, with Edges set to Mirrored and Grid stop size to One texel: Numbers says how far apart they are at most.",
    level: "The grid models solve on a pyramid of grids, each half the size of the one above it. The coarsest is solved by itself, outright for the biharmonic and by relaxing it until it settles for the harmonic, and each finer level starts from the one below, scaled up, so it only has to fix the detail. This shows one level's texels as they are, unfiltered, with the texels the stops hold marked. Level 0 is the finest, the one that's drawn. The other models have nothing to solve on a grid, so each of their levels is the formula at that level's texels.",
    plane: "The thin plate spline is f(p) = a + b·x + c·y + Σ wᵢ·U(|p − pᵢ|) for each component. The weights wᵢ and a, b and c are solved together, so f has each stop's color at the stop. This shows only the linear part, a + b·x + c·y: the tilt the stops' terms are added to, which on its own reaches few of the stops' colors. The other boxes show their gradients.",
    term: "The thin plate spline's linear part plus only the selected stop's term, wᵢ·U(r). With no tension, where the weight is positive the term lowers that component near the stop and raises it far away, and where it's negative, the other way. It changes sign at r = 1, the dashed circle, since U(1) = 0. With tension U is never under 0, so a positive weight raises the component everywhere but at the stop. The other boxes show their gradients.",
    basis: "U(r) = r²·log r is the shape a thin plate takes when it's pushed at one point. Every stop's term is this shape, centered on the stop and scaled by its weights. It's 0 at the stop and at r = 1, the dashed circle, dips below 0 in between, in blue, and grows past r = 1, in orange. With tension it's another shape: 0 at the stop and nowhere under it, rising more and more slowly, and scaled here to be 1 at r = 1. r is in the spline's own units, in which the farthest stop is 1 from the stops' center. The other boxes show their gradients.",
    table: "The biharmonic series' gradient is a table of numbers: for each m and n, how much there is of the cosine with m half waves across the box and n down it, cos(m·π·x)·cos(n·π·y), in each of the color's components. This shows the table in place of the gradient, m across and n down from the top left. The darker a cell, the more of its cosine: black is the most there is of any, and each shade lighter is a tenth as much, down to a millionth. The top left cell is the constant, in the color it is: the gradient's average. The rest fall away fast, as one over the fourth power of how many waves they have, which is why a small table is enough. Click a cell to choose its cosine for One cosine. The other boxes show their gradients.",
    partial: "The biharmonic series' gradient from only the first few cosines of its table each way, by the slider. 1 is the constant alone, the gradient's average color, and each one more adds finer waves. The broad shape is there by 4 or 8; the rest only sharpen the bends at the stops, which is where what's cut off shows. Play runs through them. The other boxes show their gradients.",
    wave: "One cosine of the table alone: cos(m·π·x)·cos(n·π·y), with m half waves across the box and n down it, orange where it's above 0 and blue below. Every one of them meets each edge of the box flat, as a mirror there would have it, so any sum of them does too. Choose which with m and n, or by clicking a cell of the table. The other boxes show their gradients.",
    pull: "The shape the sheet takes in the mirrored box when it's pulled at the selected stop and held back evenly everywhere else: the stop's G, scaled so that where it's furthest from 0 it's 1 or −1, orange above 0 and blue below. It's every cosine at once, each as much as it has at the stop, divided by its λ². The broadest waves get by far the most, so it's a broad tilt or bowl across the whole box and not a peak at the stop: the bend at the stop itself, which is the thin plate spline's U(r) = r²·log r, is too slight to see beside it. With tension the broad waves get less, and it draws in toward a peak at the stop. It averages 0 over the box, since the constant is kept apart. The gradient is the constant plus each stop's weights times its G, and it's only together that they come to each stop's color. The other boxes show their gradients.",
    seriesTerm: "The biharmonic series' constant plus only the selected stop's term, its weights times its G. The constant is the gradient's average color; each stop's term pushes the color toward or away from its own around it, and the weights add up to 0, so the terms together leave the average alone. The other boxes show their gradients.",
    mirror: "The box's edges are mirrors, so the series doesn't end at them: past each edge is the box again, reflected, on and on across the plane. This draws the series over three boxes each way, the box itself in the middle. Each stop is a swatch where it is and a ring at each of its reflections. It's why the gradient meets each edge flat, and why a stop outside the box counts as if it were where its reflection is inside. With Stops outside set to The box grows, the series' box is bigger than the box, which is outlined inside it, and the mirrors are at the bigger box's edges. The other boxes show their gradients.",
    relaxation: "The harmonic model's finest grid, started from the stops' average color and relaxed without the pyramid: each step moves every texel toward the average of its four neighbors. A color moves out at most a texel a step, and more slowly the further it's gone: twice as far takes about four times the steps, so a fine grid would take hundreds of thousands to settle. That's why the solve starts coarse. Weights aren't in it: they take a second solve. The other boxes show their gradients.",
};

// MARK: - Overlay

const ACCENT = "#0a84ff";

// A stop can be outside the box, which CSS allows, so each box's overlay reaches this many CSS pixels past it on
// every side: editor.css has the same number.
const REACH = 28;
const boxSize = view => [view.stage.clientWidth, view.stage.clientHeight];

// Whether a stop has been dragged out past what the overlay shows, and goes when it's let go.
function outside(view, [x, y]) {
    const [width, height] = boxSize(view);
    const limit = REACH - 4;
    return x * width < -limit || x * width > width + limit || y * height < -limit || y * height > height + limit;
}

// A line that shows on light and dark colors: white over dark.
function strokeTwice(ctx, path, dash = []) {
    for (const [style, width] of [["rgba(0, 0, 0, 0.55)", 3], ["#fff", 1.5]]) {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.setLineDash(width < 2 ? dash : []);
        ctx.beginPath();
        path();
        ctx.stroke();
    }
    ctx.setLineDash([]);
}

function drawLabel(ctx, text, x, y) {
    ctx.font = "600 10px -apple-system, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.6)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = "#fff";
    ctx.fillText(text, x, y);
}

// What the spline's box shows of the spline itself: how its stops are normalized, and the circle where the selected
// stop's U(r) is 0. And for every box with Numbers on, a ring where its colors go furthest past the stops'.
function drawSplineParts(view, ctx, size) {
    const spline = currentSpline();
    const shorter = Math.min(...size);
    // From the spline's own units to the box's pixels.
    const toPixels = ([x, y]) => [(x * spline.scale + spline.origin[0]) * shorter, (y * spline.scale + spline.origin[1]) * shorter];
    const radius = spline.scale * shorter;
    if (view.model === "spline" && state.normalization && spline.centers.length) {
        const middle = toPixels([0, 0]);
        for (const center of spline.centers.filter((_, i) => !spline.rings[i])) {
            strokeTwice(ctx, () => {
                ctx.moveTo(...middle);
                ctx.lineTo(...toPixels(center));
            }, [2, 3]);
        }
        strokeTwice(ctx, () => ctx.arc(...middle, radius, 0, 2 * Math.PI), [6, 4]);
        if (spline.line) {
            // Stops on a line: the linear part only changes along it.
            const reach = Math.hypot(...size) + 2 * REACH;
            strokeTwice(ctx, () => {
                ctx.moveTo(middle[0] - spline.line[0] * reach, middle[1] - spline.line[1] * reach);
                ctx.lineTo(middle[0] + spline.line[0] * reach, middle[1] + spline.line[1] * reach);
            });
        }
        ctx.beginPath();
        ctx.arc(...middle, 4, 0, 2 * Math.PI);
        ctx.fillStyle = "#000";
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
        drawLabel(ctx, "(0, 0)", middle[0], middle[1] + 16);
        drawLabel(ctx, "distance 1", middle[0], middle[1] - radius);
    }
    // In tension, the distance from each stop at which its plate gives way to a skin: 1 over its tension. With a
    // tension for each stop, a line to the nearest stop, which sets it.
    if (view.model === "spline" && state.reach && spline.tension) {
        const own = spline.centers.map((center, i) => ({ center, i })).filter(({ i }) => !spline.rings[i]);
        for (const { center, i } of own) {
            const at = toPixels(center);
            if (state.tensionIn === "nearest" && own.length > 1) {
                const nearest = own.filter(other => other.i !== i).reduce((best, other) =>
                    Math.hypot(other.center[0] - center[0], other.center[1] - center[1]) < Math.hypot(best.center[0] - center[0], best.center[1] - center[1]) ? other : best);
                strokeTwice(ctx, () => {
                    ctx.moveTo(...at);
                    ctx.lineTo(...toPixels(nearest.center));
                }, [2, 3]);
            }
            strokeTwice(ctx, () => ctx.arc(...at, radius / spline.tensions[i], 0, 2 * Math.PI), [6, 4]);
        }
    }
    const center = spline.centers[spline.stops.indexOf(selection)];
    if (view.model === "spline" && center && (state.view === "term" || state.view === "basis")) {
        const at = toPixels(center);
        strokeTwice(ctx, () => ctx.arc(...at, radius, 0, 2 * Math.PI), [3, 3]);
        drawLabel(ctx, spline.tension ? "r = 1" : "r = 1, where U(r) = 0", at[0], at[1] + radius);
    }
    if (state.numbers && view.worst) {
        const [x, y] = [view.worst[0] * size[0], view.worst[1] * size[1]];
        strokeTwice(ctx, () => {
            ctx.arc(x, y, 7, 0, 2 * Math.PI);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                ctx.moveTo(x + dx * 4, y + dy * 4);
                ctx.lineTo(x + dx * 11, y + dy * 11);
            }
        });
    }
}

// In the series' box, a stop outside the series' box has a ring where the box's mirrors show it, which is where the
// series takes it to be, joined to the stop.
function drawReflections(ctx, toPixels) {
    for (const stop of state.stops) {
        const at = toPixels(stop.p), image = toPixels(seriesPoint(stop));
        if (Math.hypot(at[0] - image[0], at[1] - image[1]) < 0.5)
            continue;
        strokeTwice(ctx, () => {
            ctx.moveTo(...at);
            ctx.lineTo(...image);
        }, [2, 3]);
        ctx.beginPath();
        ctx.arc(...image, 5, 0, 2 * Math.PI);
        ctx.fillStyle = swatchColor(stop.color, 0.5);
        ctx.fill();
        strokeTwice(ctx, () => ctx.arc(...image, 5, 0, 2 * Math.PI));
    }
}

// With discs, the points of each stop's ring, where the series holds the stop's color too: a dot for each.
function drawRings(ctx, toPixels, { origin, places }) {
    const [sx, sy] = boxScale();
    places.forEach(({ position: [x, y], ring }) => {
        if (!ring)
            return;
        const at = toPixels([(x - origin[0]) / sx, (y - origin[1]) / sy]);
        ctx.beginPath();
        ctx.arc(...at, 1.5, 0, 2 * Math.PI);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = "#000";
        ctx.stroke();
    });
}

// One round of the bounded spline's solve: the points holding it, by how hard they push, those it would hold next, in
// orange, and those it would let go, in blue.
function drawRound(ctx, toPixels) {
    const spline = viewDefinition(), [sx, sy] = spline.boxScale;
    const dot = ([x, y], radius, color) => {
        ctx.beginPath();
        ctx.arc(...toPixels([(x * spline.scale + spline.origin[0]) / sx, (y * spline.scale + spline.origin[1]) / sy]), radius, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#fff";
        ctx.stroke();
    };
    const pushOf = ([, , ...weight]) => Math.hypot(...weight) * 2 * Math.PI * spline.tension ** 2 / spline.scale ** 2;
    spline.centers.forEach((center, i) => spline.held?.[i] && dot(center, clamp(1 + 0.35 * Math.log2(1 + pushOf(center)), 1.5, 5), "#000"));
    for (const place of spline.within?.next ?? [])
        dot(place, 3, "#e8710a");
    for (const place of spline.within?.gone ?? [])
        dot(place, 3, "#1a73e8");
}

// The same for the spline, or with `added`, the points added to keep it within the stops' colors.
function drawSplineRings(ctx, toPixels, model, added = false) {
    const spline = currentSpline(model);
    const [sx, sy] = spline.boxScale;
    spline.centers.forEach(([x, y], i) => {
        if (!spline.rings[i] || !!spline.held?.[i] !== added)
            return;
        const at = toPixels([(x * spline.scale + spline.origin[0]) / sx, (y * spline.scale + spline.origin[1]) / sy]);
        // A ring's point is light, and a point added to keep the spline within the stops' colors dark.
        ctx.beginPath();
        ctx.arc(...at, 1.5, 0, 2 * Math.PI);
        ctx.fillStyle = added ? "#000" : "#fff";
        ctx.fill();
        ctx.lineWidth = 0.75;
        ctx.strokeStyle = added ? "#fff" : "#000";
        ctx.stroke();
    });
}

// The series' table in place of its gradient: a cell for each cosine, m across and n down, the darker the more of
// it there is in any of the color's components, each as a part of its usual range. Black is the most of any cosine,
// and white a millionth of that or less. The first cell is the constant, in its color; the chosen cosine's is ringed.
function drawTable(ctx, size) {
    const { table } = currentSeries();
    const cosines = state.cosines;
    const ranges = sheetHeights(state.space).map(height => height.range[1] - height.range[0]);
    const amount = (m, n) => Math.max(...[0, 1, 2, 3].map(k => Math.abs(table[(m * cosines + n) * 4 + k]) / ranges[k]));
    let most = 0;
    for (let m = 0; m < cosines; ++m) {
        for (let n = 0; n < cosines; ++n)
            most = Math.max(most, m || n ? amount(m, n) : 0);
    }
    const [width, height] = [size[0] / cosines, size[1] / cosines];
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, ...size);
    for (let m = 0; m < cosines; ++m) {
        for (let n = 0; n < cosines; ++n) {
            const shade = most > 0 && amount(m, n) > 0 ? clamp(1 + Math.log10(amount(m, n) / most) / 6, 0, 1) : 0;
            const gray = Math.round(255 * (1 - shade));
            ctx.fillStyle = m || n ? `rgb(${gray}, ${gray}, ${gray})` : cssColor(appearance(table.subarray(0, 4), state.space));
            ctx.fillRect(m * width, n * height, width + 0.5, height + 0.5);
        }
    }
    const [m, n] = state.wave.map(v => Math.min(v, cosines - 1));
    ctx.lineWidth = 2;
    ctx.strokeStyle = ACCENT;
    ctx.strokeRect(m * width, n * height, width, height);
    drawLabel(ctx, "m, half waves across →", 62, -9);
    ctx.save();
    ctx.rotate(-Math.PI / 2);
    drawLabel(ctx, "← n, half waves down", -62, -9);
    ctx.restore();
}

// The series' box among its mirror images, three boxes each way: the lines between them, the gradient box, and each
// stop as a swatch where it is and a ring at each of its reflections.
function drawMirrors(ctx, size) {
    // From 0 to 1 across and down the series' box, which is the middle third of what's drawn.
    const toPixels = ([u, v]) => [(u + 1) / 3 * size[0], (v + 1) / 3 * size[1]];
    strokeTwice(ctx, () => {
        for (const edge of [0, 1]) {
            ctx.moveTo(...toPixels([edge, -1]));
            ctx.lineTo(...toPixels([edge, 2]));
            ctx.moveTo(...toPixels([-1, edge]));
            ctx.lineTo(...toPixels([2, edge]));
        }
    }, [3, 4]);
    // The gradient box: the series' box, or with open edges the middle of it.
    const corner = seriesFraction([0, 0]), opposite = seriesFraction([1, 1]);
    const [left, top] = toPixels(corner), [right, bottom] = toPixels(opposite);
    for (const [style, width] of [["rgba(0, 0, 0, 0.55)", 4], ["#fff", 2]]) {
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.strokeRect(left, top, right - left, bottom - top);
    }
    drawLabel(ctx, corner[0] > 1e-9 || corner[1] > 1e-9 || opposite[0] < 1 - 1e-9 || opposite[1] < 1 - 1e-9 ? "the box, inside the series' box" : "the box", (left + right) / 2, bottom + 10);
    if (!state.showStops)
        return;
    // A place 0 to 1 across the series' box, as tile `i`'s mirrors show it.
    const reflected = (u, i) => i + (i % 2 ? 1 - u : u);
    for (const stop of state.stops) {
        const [u, v] = seriesFraction(seriesPoint(stop));
        for (const i of [-1, 0, 1]) {
            for (const j of [-1, 0, 1])
                strokeTwice(ctx, () => ctx.arc(...toPixels([reflected(u, i), reflected(v, j)]), 3, 0, 2 * Math.PI));
        }
    }
    for (const stop of state.stops) {
        const at = toPixels(seriesFraction(stop.p));
        ctx.beginPath();
        ctx.arc(...at, 6, 0, 2 * Math.PI);
        ctx.fillStyle = "#fff";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.55)";
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(...at, 4.5, 0, 2 * Math.PI);
        ctx.fillStyle = swatchColor(stop.color);
        ctx.fill();
    }
}

// Whether a box's model has a use for a stop's spread.
const takesDiscs = model => model === "series" || model === "spline" || model === "bounded";
const hasSpread = view => view.model === "biharmonic" || view.model === "harmonic" || (takesDiscs(view.model) && state.seriesStops === "disc");

// Whether a later stop is in a stop's place, and is the one the averages use there.
const isReplaced = i => state.stops.some((other, j) => j > i && other.p[0] === state.stops[i].p[0] && other.p[1] === state.stops[i].p[1]);

// The point whose mix is shown: the last one the pointer was over in any box. It's the page's own, not the link's.
let mixAt = [0.5, 0.5];

// How the color at one point is mixed: a line to each stop, as thick as its share of the color, orange where it adds its
// color and blue where it takes some away. For the shadowed average, around the point, the cell it looks out over: in
// each direction, half way to the stop it sees there, or nearer or further with weights, in that stop's color.
function drawMix(view, ctx, toPixels) {
    const shares = state.stops.length ? sharesAt(view.model, mixAt) : null;
    if (!shares)
        return;
    const at = toPixels(mixAt);
    if (view.model === "shadowed") {
        const [sx, sy] = boxScale(), turns = 180;
        const seen = Array.from({ length: turns }, (_, d) => {
            const angle = 2 * Math.PI * (d + 0.5) / turns, x = Math.cos(angle), y = Math.sin(angle);
            let nearest = 0, stop = -1;
            state.stops.forEach((other, i) => {
                if (isReplaced(i))
                    return;
                const offset = [(other.p[0] - mixAt[0]) * sx, (other.p[1] - mixAt[1]) * sy];
                const near = (offset[0] * x + offset[1] * y) / Math.max(offset[0] ** 2 + offset[1] ** 2, 1e-12) * stopPull(other);
                if (near > nearest)
                    [nearest, stop] = [near, i];
            });
            const reach = Math.min(nearest > 0 ? 1 / (2 * nearest) : 9, 9);
            return { stop, edge: toPixels([mixAt[0] + x * reach / sx, mixAt[1] + y * reach / sy]) };
        });
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, ...boxSize(view));
        ctx.clip();
        seen.forEach(({ stop, edge }, d) => {
            if (stop < 0)
                return;
            ctx.beginPath();
            ctx.moveTo(...at);
            ctx.lineTo(...edge);
            ctx.lineTo(...seen[(d + 1) % turns].edge);
            ctx.fillStyle = swatchColor(state.stops[stop].color, 0.75);
            ctx.fill();
        });
        strokeTwice(ctx, () => {
            seen.forEach(({ edge }, d) => d ? ctx.lineTo(...edge) : ctx.moveTo(...edge));
            ctx.closePath();
        });
        ctx.restore();
    }
    // In the balanced average stops that are in the mix together push each other apart.
    if (view.model === "standin") {
        shares.forEach((share, i) => shares.slice(0, i).forEach((other, j) => {
            if (share * other >= 0.01) {
                ctx.beginPath();
                ctx.moveTo(...toPixels(state.stops[i].p));
                ctx.lineTo(...toPixels(state.stops[j].p));
                ctx.setLineDash([4, 4]);
                for (const [style, width] of [["rgba(255, 255, 255, 0.85)", 2], ["#1a73e8", 0]]) {
                    ctx.strokeStyle = style;
                    ctx.lineWidth = 1 + 16 * share * other + width;
                    ctx.stroke();
                }
                ctx.setLineDash([]);
            }
        }));
    }
    for (const [outline, extra] of [[true, 2], [false, 0]]) {
        shares.forEach((share, i) => {
            if (Math.abs(share) < 0.005)
                return;
            ctx.beginPath();
            ctx.moveTo(...at);
            ctx.lineTo(...toPixels(state.stops[i].p));
            ctx.lineWidth = Math.min(1 + 11 * Math.abs(share), 24) + extra;
            ctx.strokeStyle = outline ? "rgba(255, 255, 255, 0.85)" : share > 0 ? "#e8710a" : "#1a73e8";
            ctx.stroke();
        });
    }
    ctx.fillStyle = cssColor(appearance(mixed(shares, stopColors()), state.space));
    ctx.fillRect(at[0] - 5, at[1] - 5, 10, 10);
    strokeTwice(ctx, () => ctx.rect(at[0] - 5, at[1] - 5, 10, 10));
}

// Each stop's share there, above the stop. For the balanced average, the shares of the average its mix is drawn to as
// well, in brackets.
function drawMixShares(view, ctx, toPixels) {
    const shares = state.stops.length ? sharesAt(view.model, mixAt) : null, drawn = shares && view.model === "standin" ? drawnTo(mixAt) : null;
    shares?.forEach((share, i) => {
        if (Math.abs(share) < 0.005 && !(drawn?.[i] >= 0.005))
            return;
        const [x, y] = toPixels(state.stops[i].p);
        drawLabel(ctx, `${Math.round(share * 100)}%${drawn ? ` (${Math.round(drawn[i] * 100)})` : ""}`, x, y - 16);
    });
}

// The shares of the average the balanced average's mix is drawn to, at a point.
function drawnTo(p) {
    const [sx, sy] = boxScale();
    const near = state.stops.map((stop, i) => isReplaced(i) ? 0 : stopPull(stop) / Math.max(Math.hypot((stop.p[0] - p[0]) * sx, (stop.p[1] - p[1]) * sy), 1e-6)), most = Math.max(...near);
    const shares = near.map(v => (v / most) ** STAND_IN_POWER), total = shares.reduce((a, b) => a + b, 0);
    return shares.map(v => v / total);
}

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
        const colors = stopColors(), color = mix === "bounded" ? mixed(boundedSharesAt(p), colors) : averageColor(averageCenters(colors, mix), p);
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

function updateControls() {
    updateCommonControls();
    $("showStops").checked = state.showStops;
    $("stopSize").value = state.stopSize;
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
    updateStopList();
    updateAffected();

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
    // The series' tension is made up too: a number after the model.
    const name = ({ series: "biharmonic", definition: "bounded-spline", standin: "balanced" }[model] ?? model) + (takesDiscs(model) && state.tension ? ` tension ${state.tension}${model === "spline" && state.tensionIn === "nearest" ? " nearest" : state.tensionIn !== "box" ? " stops" : ""}` : "")
        // The series is solved within the stops' colors component by component either way.
        + (model === "spline" || model === "series" ? { none: "", clamp: " clamped", ease: " eased", within: " within", hull: model === "spline" ? " within-hull" : " within" }[state.limit] : "")
        + ((model === "series" || model === "bounded") && state.outside === "grow" ? " grow" : "");
    return `background-image: freeform-gradient(${[`${name} in ${state.space}`, ...state.stops.map(stop => stopText(stop, grid, true))].join(",\n    ")});`;
}

// MARK: - More under each box and the pointer

SCALAR_VIEWS.basis = "spline";
SCALAR_VIEWS.pull = "series";
SCALAR_VIEWS.wave = "series";
EXTRA.pictureShown = view => state.view === "territory" && mixesByShares(view.model);
EXTRA.scalarName = () => ({ influence: "share", basis: "U(r)", pull: "pull", wave: "cosine" })[state.view];
// The series' own numbers are stored with what's below 0 quartered: see seriesGridShader.
EXTRA.scalarValue = v => (state.view === "pull" || state.view === "wave") && v < 0 ? 4 * v : v;

// How hard a sheet is pushed at each point that holds it, in one component: the load f in ∆²u − τ²∆u = f, with lengths
// in the box's shorter side. It's up where it's over 0. For the thin plate spline ∆²U is 8π at the stop and 0 around
// it, and in tension ∆²U − τ²∆U is −2πτ², so the load is that times the stop's weight; the series' G is a load of 1 over
// the box's area. A stop's ring counts with it, and the points added to hold a sheet come after, for no stop. Null for
// a sheet with no such list: the grids', and the series' when it's solved within.
function pushesOf(model, component) {
    if (!state.stops.length || (showsPart(model) && state.view !== "terms"))
        return null;
    const each = state.stops.map(({ p }) => ({ p, push: 0, added: false }));
    if (isSpline(model)) {
        const spline = model === "definition" ? viewDefinition() : viewSpline(currentSpline());
        const shift = weightShift(model), [sx, sy] = spline.boxScale;
        spline.centers.forEach(([x, y, ...weight], i) => {
            const push = weight[component] * (spline.tension ? -2 * Math.PI * spline.tensions[i] ** 2 : 8 * Math.PI) / spline.scale ** 2;
            if (spline.stops[i] >= 0)
                each[spline.stops[i]].push += push;
            else
                each.push({ p: unshifted(shift, [(x * spline.scale + spline.origin[0]) / sx, (y * spline.scale + spline.origin[1]) / sy]), push, added: true });
        });
        return each;
    }
    if (model !== "series" || solvesWithin())
        return null;
    const { series } = currentSeries();
    series.weights.forEach((weight, i) => each[series.stops[i]].push += weight[component] * series.size[0] * series.size[1]);
    return each;
}

// In 3D: a pin at each stop up to its own color's height, which the sheet passes through if it holds the stop, and for
// the sheets an arrow for how hard they're pushed there, up or down. Pushes run from about 1 to thousands of the
// component's range, so an arrow is PUSH_DOUBLED pixels longer each time its push doubles.
const PUSH_DOUBLED = 5.5;
EXTRA.sheetMarks = ({ view, ctx, project, scalar, component, range: [low, high], heightAt, ink }) => {
    const items = [], inBox = ([x, y]) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
    // The views of one number that isn't a share have nothing for a stop to be the height of.
    if (scalar && state.view !== "influence")
        return items;
    const colors = stopColors();
    const heightOf = i => scalar ? (i === selection ? 1 : 0) : (straightComponent(colors[i], component, state.space) - low) / (high - low);
    if (state.showStops) {
        state.stops.forEach((stop, i) => {
            if (!inBox(stop.p))
                return;
            const top = heightOf(i), parts = 12;
            for (let k = 0; k < parts; ++k) {
                const [from, to] = [project(...stop.p, top * k / parts), project(...stop.p, top * (k + 1) / parts)];
                items.push({ depth: (from[2] + to[2]) / 2, draw: () => {
                    ctx.beginPath();
                    ctx.moveTo(from[0], from[1]);
                    ctx.lineTo(to[0], to[1]);
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = `rgba(${ink}, 0.7)`;
                    ctx.stroke();
                } });
            }
            const [x, y, depth] = project(...stop.p, top);
            items.push({ depth: depth + 0.03, draw: () => {
                ctx.beginPath();
                ctx.arc(x, y, 4, 0, 2 * Math.PI);
                ctx.fillStyle = swatchColor(stop.color);
                ctx.fill();
                strokeTwice(ctx, () => ctx.arc(x, y, 4, 0, 2 * Math.PI));
            } });
        });
    }
    if (!state.pushes || scalar)
        return items;
    (pushesOf(view.model, component) ?? []).forEach(({ p, push, added }, i) => {
        const size = Math.abs(push) / (high - low), length = PUSH_DOUBLED * Math.log2(1 + size);
        if (!inBox(p) || length < 3 || (added && !state.addedPoints && state.view !== "rounds"))
            return;
        // Pushed up, it starts at the sheet, and pushed down it ends there, so either way it's over the sheet.
        const [x, y, depth] = project(...p, added ? heightAt(p) : heightOf(i)), gap = added ? 1 : 6, head = Math.min(6, length * 0.6);
        const tip = push > 0 ? y - gap - length : y - gap, tail = push > 0 ? y - gap : y - gap - length, back = push > 0 ? head : -head;
        items.push({ depth: depth + 0.05, draw: () => {
            for (const [style, width] of [["rgba(255, 255, 255, 0.85)", added ? 3 : 5], [push > 0 ? "#e8710a" : "#1a73e8", added ? 1.25 : 2.5]]) {
                ctx.strokeStyle = style;
                ctx.lineWidth = width;
                ctx.lineCap = "round";
                ctx.beginPath();
                ctx.moveTo(x, tail);
                ctx.lineTo(x, tip);
                ctx.moveTo(x - head * 0.6, tip + back);
                ctx.lineTo(x, tip);
                ctx.lineTo(x + head * 0.6, tip + back);
                ctx.stroke();
                ctx.lineCap = "butt";
            }
        } });
    });
    return items;
};

// MARK: - Workings at the point under the pointer

// What each grid makes a free texel of the texels around it: how much of each, by how many texels across and down it is.
// For the harmonic, the average of its four neighbors, which is ∆u = 0. For the biharmonic, ∆²u = 0: that average
// taken twice, solved for the texel.
const GRID_RULES = { harmonic: [[[1, 0], 0.25]], biharmonic: [[[1, 0], 0.4], [[1, 1], -0.1], [[2, 0], -0.05]] };
const ruleTexels = model => GRID_RULES[model].flatMap(([[a, b], share]) => (b ? [[a, b], [a, -b], [-a, b], [-a, -b]] : [[a, 0], [-a, 0], [0, a], [0, -a]]).map(([x, y]) => ({ x, y, share })));

// The rule at a point of a grid's box, from what's read back: the texel, each it's made of, and what they come to.
function ruleAt(view, p) {
    const { readout, model } = view;
    const [u, v] = inReadout(readout, p), { width, height, values } = readout;
    const texel = [clamp(Math.floor(u * width), 0, width - 1), clamp(Math.floor(v * height), 0, height - 1)];
    // The grid's edges are mirrors, half a texel out.
    const mirrored = (at, size) => at < 0 ? -1 - at : at >= size ? 2 * size - 1 - at : at;
    const colorOf = (x, y) => {
        const [i, j] = [mirrored(texel[0] + x, width), mirrored(texel[1] + y, height)];
        return Array.from(values.subarray((j * width + i) * 4, (j * width + i) * 4 + 4));
    };
    const around = ruleTexels(model).map(each => ({ ...each, color: colorOf(each.x, each.y), outside: texel[0] + each.x < 0 || texel[0] + each.x >= width || texel[1] + each.y < 0 || texel[1] + each.y >= height }));
    return { texel, color: colorOf(0, 0), around, made: mixed(around.map(each => each.share), around.map(each => each.color)), held: readout.weights[texel[1] * width + texel[0]] };
}

const signed = v => `${v < 0 ? "−" : ""}${Math.abs(v)}`;

function drawRule(view, canvas, note) {
    const readout = view.readout;
    const blocked = state.stops.some(stop => stop.weight) ? "With weights, what's drawn is made from the solve and isn't the solve itself, so the grid's rule can't be read from it."
        : state.view === "level" && readout?.level ? "The rule is shown on the finest grid, level 0." : "";
    canvas.hidden = !!blocked || !readout;
    note.textContent = blocked || (readout ? "" : "Reading the solve…");
    if (canvas.hidden)
        return;
    const { texel, color, around, made, held } = ruleAt(view, mixAt), cell = 30, reach = view.model === "harmonic" ? 1 : 2;
    canvas.style.height = `${(2 * reach + 1) * cell + 2}px`;
    const { ctx } = sizeCanvas(canvas);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const { x, y, share, color: own, outside } of [{ x: 0, y: 0, share: null, color, outside: false }, ...around]) {
        const [left, top] = [(x + reach) * cell + 1, (y + reach) * cell + 1], fill = appearance(own, readout.space);
        ctx.fillStyle = cssColor(fill);
        ctx.fillRect(left, top, cell, cell);
        ctx.setLineDash(outside ? [3, 3] : []);
        ctx.lineWidth = share === null ? 2.5 : 1;
        ctx.strokeStyle = share === null ? ACCENT : "rgba(128, 128, 128, 0.8)";
        ctx.strokeRect(left + 0.5, top + 0.5, cell - 1, cell - 1);
        ctx.setLineDash([]);
        ctx.fillStyle = fill.L > 0.6 || fill.alpha < 0.4 ? "#000" : "#fff";
        ctx.fillText(share === null ? "= ?" : signed(share), left + cell / 2, top + cell / 2);
    }
    const height = sheetHeight(readout.space), k = Number(height.value.slice(1)), number = v => (Math.abs(v) < 0.00005 ? 0 : v).toFixed(4);
    const natural = view.model === "biharmonic" && naturalEdges() && around.some(({ outside }) => outside);
    note.textContent = `Texel ${texel[0]}, ${texel[1]}. ` + (held > 0
        ? `A stop holds it${held < 0.999 ? `, ${Math.round(100 * held)}% firmly` : ""}, so it has the stop's color and not what its neighbors make it. They'd make its ${height.short} ${number(made[k])}, and it's ${number(color[k])}: the difference is what the stop is holding against.`
        : natural ? "Beside a natural edge the rule is another one, without the texels that would be past the edge."
        : `${view.model === "harmonic" ? "It has to be the average of its four neighbors" : "It has to be this much of each of the 12 texels around it, which is where the grid bends least"}. `
            + `They make its ${height.short} ${number(made[k])}, and it's ${number(color[k])}: ${Math.abs(made[k] - color[k]) < 0.00005 ? "nothing" : number(made[k] - color[k])} left over.${around.some(({ outside }) => outside) ? " The dashed ones are past the edge, and mirror the ones inside." : ""} Every free texel has the same rule, and the solve is making them all true at once.`);
}

// What the balanced average weighs for each stop at a point. For the mix it chooses, each stop's three numbers come to
// the same: how far it is, less how far it is from the rest of the mix, and what the average it's drawn to has to say.
// They're the slope of what standInShares() makes least, in its units, the distance to the nearest stop.
function balanceAt(p) {
    const own = state.stops.map((_, i) => i).filter(i => !isReplaced(i));
    const { boxScale: [sx, sy], options, centers, pulls } = averageCenters(stopColors(), "standin");
    const shares = standInShares({ boxScale: [sx, sy], options, centers, pulls }, p);
    const distances = centers.map(([x, y]) => Math.hypot(x - p[0] * sx, y - p[1] * sy)), near = Math.min(...distances);
    if (near <= 1e-6 || centers.length < 2)
        return null;
    const { standReach, standBlend } = options, far = distances.map(v => v / near);
    const blend = standBlend * far.reduce((sum, v) => sum + v ** -4, 0) ** (-standReach / 4);
    const nearness = far.map((v, i) => STAND_IN_POWER * Math.log(pulls[i] / v)), top = Math.max(...nearness);
    const all = Math.log(nearness.reduce((sum, v) => sum + Math.exp(v - top), 0)) + top;
    return centers.map((a, i) => {
        const distance = 2 * far[i] ** standReach;
        const apart = -2 * centers.reduce((sum, b, j) => sum + shares[j] * (Math.hypot(a[0] - b[0], a[1] - b[1]) / near) ** standReach, 0);
        const average = blend * (Math.log(Math.max(shares[i], 1e-300)) - nearness[i] + all);
        return { stop: own[i], share: shares[i], distance, apart, average };
    });
}

function drawBalance(view, canvas, note) {
    const rows = state.stops.length > 1 ? balanceAt(mixAt) : null;
    canvas.hidden = !rows;
    note.textContent = rows ? "What each stop weighs here. Gray: how far it is from the point, which counts against it. Blue: how far it is from the others in the mix, which counts for it, so a stop beside another gets less. Orange: how the average it's drawn to pulls its share. The shares are the ones where every stop comes to the same line: moving any share from one stop to another would only make a worse stand-in." : "";
    if (!rows)
        return;
    const row = 18;
    canvas.style.height = `${rows.length * row + 4}px`;
    const { ctx, width } = sizeCanvas(canvas), ink = isDark() ? "255, 255, 255" : "0, 0, 0";
    // Where each row's three lengths start and end.
    const ends = rows.map(({ distance, apart, average }) => [0, distance, distance + apart, distance + apart + average]);
    const least = Math.min(...ends.flat()), most = Math.max(...ends.flat()), left = 56;
    const x = v => left + (v - least) / (most - least) * (width - left - 6);
    ctx.textBaseline = "middle";
    rows.forEach(({ stop, share }, i) => {
        const y = i * row + 2;
        ctx.fillStyle = swatchColor(state.stops[stop].color);
        ctx.fillRect(1, y + 2, 12, 12);
        ctx.strokeStyle = `rgba(${ink}, 0.4)`;
        ctx.lineWidth = 1;
        ctx.strokeRect(1.5, y + 2.5, 11, 11);
        ctx.fillStyle = `rgba(${ink}, 0.8)`;
        ctx.textAlign = "right";
        ctx.fillText(`${Math.round(100 * share)}%`, left - 8, y + 8.5);
        [`rgba(${ink}, 0.35)`, "#1a73e8", "#e8710a"].forEach((color, k) => {
            const [from, to] = [x(ends[i][k]), x(ends[i][k + 1])];
            ctx.fillStyle = color;
            ctx.fillRect(Math.min(from, to), y + 1 + k * 5, Math.max(Math.abs(to - from), 1), 4);
        });
    });
    // They're equal but for rounding: the stop with the most share has the line.
    const at = x(ends[rows.reduce((best, { share }, i) => share > rows[best].share ? i : best, 0)][3]);
    ctx.strokeStyle = `rgba(${ink}, 0.9)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(at, 0);
    ctx.lineTo(at, rows.length * row + 4);
    ctx.stroke();
}

EXTRA.readsBack = () => state.rule && state.models.some(usesGrid);
EXTRA.drawPanel = view => {
    const draw = state.rule && usesGrid(view.model) && state.stops.length ? drawRule : state.mix && view.model === "standin" ? drawBalance : null;
    view.workings.hidden = !draw;
    draw?.(view, ...view.workings.children);
};

// What drawing a box takes, on the CPU and on the GPU.
function workText(view) {
    const { model, renderer } = view, count = state.stops.length;
    if (!count || !renderer.gradient)
        return "";
    const levels = renderer.levels, texels = levels.reduce((sum, level) => sum + level.width * level.height, 0);
    const some = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
    if (usesGrid(model)) {
        const passes = renderer.dispatches ?? 0;
        return `The CPU solves nothing. The GPU ${state.view === "relaxation" && model === "harmonic" ? "relaxes the finest grid" : `solves ${some(levels.length, "grid")}, ${some(texels, "texel")} in all`}, in ${some(passes, "compute pass", "compute passes")}, each over a whole grid or part of one, whenever a stop or a color changes. A pixel then only looks the color up.`;
    }
    const where = renderer.gradient.perPixel ? "each pixel" : "each texel of the grid, which is scaled up to the box";
    if (isSpline(model)) {
        const spline = currentSpline(model), terms = spline.centers.length;
        const linear = spline.tension || terms < 2 ? 1 : spline.line ? 2 : 3;
        const solve = spline.within?.added
            ? `The CPU solves for the stops, looks for where the sheet has to be held, and solves again, ${some(spline.within.rounds, "round")} of it: ${some(terms + linear, "equation")} at the end`
            : `The CPU solves ${some(terms + linear, "equation")} once, for all the color's components together`;
        return `${solve}, whenever a stop or a color changes. The GPU adds up ${some(terms, "term")}, each with a ${spline.tension ? "Bessel function" : "logarithm"}, and the linear part at ${where}.`;
    }
    if (model === "series") {
        const { series } = currentSeries(), cosines = state.cosines;
        return `The CPU solves ${some(series.places.length + 1, "equation")} for the stops' weights and makes a table of ${cosines} × ${cosines} cosines from them`
            + `${solvesWithin() && within ? `, then takes ${some(within.steps, "step")} over a ${within.N} × ${within.N} grid to keep it within` : ""}, whenever a stop or a color changes. The GPU adds up each column's cosines across first, since every pixel in the column shares them, which leaves ${cosines} products at ${where}, not ${(cosines * cosines).toLocaleString()}.`;
    }
    if (model === "bounded") {
        const { N, steps, groups } = boundedShares();
        return `The CPU solves ${some(count, "sheet")} together, ${some(steps, "step")} so far over a ${N} × ${N} grid, when a stop moves, and nothing when a color or a weight changes. The GPU adds up ${N * groups} products at ${where}, ${N} for every four stops, then mixes the ${some(count, "color")}.`;
    }
    if (model === "standin")
        return `The CPU solves nothing. The GPU solves a problem of its own at ${where}: up to ${STAND_IN_ROUNDS} rounds, each solving for the stops that still have a share there, of ${count}.`;
    if (model === "shadowed")
        return `The CPU solves nothing. The GPU looks in ${state.shadowDirections} directions at ${where}, and weighs up ${some(count, "stop")} in each: ${(state.shadowDirections * count).toLocaleString()} in all.`;
    return `The CPU solves nothing. The GPU weighs up ${some(count, "stop")} by distance at ${where}.`;
}

// The spline's and the series' own views need their boxes, and those of one stop a selected stop.
EXTRA.viewAvailable = name => {
    if (["table", "partial", "wave", "mirror"].includes(name))
        return state.models.includes("series");
    if (name === "pull" || name === "seriesTerm")
        return state.models.includes("series") && influenceAvailable();
    if (name === "territory")
        return state.models.some(mixesByShares) && state.stops.length > 1;
    if (name === "unheld")
        return state.models.includes("definition");
    if (name === "rounds")
        return state.models.includes("definition") && state.stops.length > 1;
    if (name === "plane" || name === "terms")
        return state.models.includes("spline");
    if (name === "term" || name === "basis")
        return state.models.includes("spline") && influenceAvailable();
    return undefined;
};

const oklabOf = linear => fromXYZ("oklab", toXYZ("srgb-linear", linear));

// How far a box's colors go past the stops' colors, in Oklab: lighter than the lightest stop, darker than the
// darkest, or more colorful than the most colorful. Nearly transparent texels, whose colors barely show, are left
// out. Less than 0.005 is too little to see.
function pastStops(view, readout) {
    const stops = stopColors().map(color => appearance(color, state.space)).filter(color => color.alpha > 1e-6).map(color => oklabOf(color.linear));
    if (!stops.length)
        return null;
    const lightest = Math.max(...stops.map(c => c[0])), darkest = Math.min(...stops.map(c => c[0]));
    const mostColorful = Math.max(...stops.map(c => Math.hypot(c[1], c[2])));
    const [x0, y0, x1, y1] = [readout.window[0] * readout.width, readout.window[1] * readout.height,
        (readout.window[0] + readout.window[2]) * readout.width, (readout.window[1] + readout.window[3]) * readout.height].map(Math.round);
    const past = { lighter: 0, darker: 0, moreColorful: 0, worst: 0, at: null };
    for (let y = y0; y < y1; ++y) {
        for (let x = x0; x < x1; ++x) {
            const color = appearance(readout.values.subarray((y * readout.width + x) * 4, (y * readout.width + x) * 4 + 4), readout.space);
            if (color.alpha < 0.05)
                continue;
            const [L, a, b] = oklabOf(color.linear);
            const each = [L - lightest, darkest - L, Math.hypot(a, b) - mostColorful];
            past.lighter = Math.max(past.lighter, each[0]);
            past.darker = Math.max(past.darker, each[1]);
            past.moreColorful = Math.max(past.moreColorful, each[2]);
            if (Math.max(...each) > past.worst) {
                past.worst = Math.max(...each);
                past.at = [(x + 0.5 - x0) / (x1 - x0), (y + 0.5 - y0) / (y1 - y0)];
            }
        }
    }
    return past;
}

// The spline's fitted numbers, a column for each component.
function coefficientsText(spline) {
    const labels = sheetHeights(state.space).map(height => height.short);
    // Three decimals, or fewer for a component that runs to 100 or more.
    const digits = value => Math.abs(value) >= 100 ? 1 : Math.abs(value) >= 10 ? 2 : 3;
    const row = (name, values) => [name, ...values.map(value => (value < 0 ? "−" : "") + Math.abs(value).toFixed(digits(value)))].join("\t");
    const center = spline.origin.map((v, axis) => `${(100 * v / spline.boxScale[axis]).toFixed(1)}%`).join(" ");
    // A stop's weights are its own place's and its ring's together.
    const byStop = new Map();
    spline.stops.forEach((stop, i) => stop >= 0 && byStop.set(stop, (byStop.get(stop) ?? [0, 0, 0, 0]).map((v, k) => v + spline.centers[i][2 + k])));
    const ringed = (spline.rings ?? []).filter((ring, i) => ring && !spline.held?.[i]).length;
    return [
        (spline.tension ? `In tension, ${state.tension}${state.tensionIn === "stops" ? " in the stops' scale" : state.tensionIn === "nearest" ? " over each stop's distance to its nearest stop" : ""}: U is K0(x) + ln(x / 2) + γ with x the tension times the distance, the linear part is a alone, and further from a stop than ${state.tensionIn === "nearest" ? `${(100 / state.tension).toPrecision(2)}% of the way to its nearest stop` : `${(100 / boxTension()).toPrecision(2)}% of the box's shorter side`} it's the harmonic model's skin. ` : "")
            + (ringed ? `Each stop holds a disc: its point and a ring of points around it, ${spline.centers.length - (spline.held ?? []).filter(held => held).length} places in all, and a stop's weights here are those of its places together. ` : "")
            + (spline.within?.added ? "The added points' weights aren't listed. " : "")
            + `The spline's coefficients, with the stops' center at ${center} and the farthest stop ${(100 * spline.scale).toFixed(1)}% of the shorter side from it:`,
        ["", ...labels].join("\t"),
        ...["a", "b", "c"].map((name, i) => row(name, spline.polynomial.slice(i * 4, i * 4 + 4))),
        ...[...byStop].map(([stop, weight]) => row(`w${stop + 1}`, weight)),
    ].join("\n");
}

// What the series is made of: its table's size and how far cutting it off there leaves it from the stops' colors,
// then the constant and each stop's weights, a column for each component.
function seriesText() {
    const { series, table, kept } = currentSeries();
    const cosines = state.cosines, cut = state.view === "partial" ? Math.min(state.cut, cosines) : cosines;
    const colors = stopColors();
    let off = 0;
    series.places.forEach(([x, y], i) => {
        const at = [x / series.size[0], y / series.size[1]], color = withinColor(tableColor(table, cosines, cut, at), cut === cosines ? kept : null, at);
        color.forEach((value, k) => off = Math.max(off, Math.abs(value - colors[series.stops[i]][k])));
    });
    const labels = sheetHeights(state.space).map(height => height.short);
    const digits = value => Math.abs(value) >= 100 ? 1 : Math.abs(value) >= 10 ? 2 : 3;
    const row = (name, values) => [name, ...values.map(value => (value < 0 ? "−" : "") + Math.abs(value).toFixed(digits(value)))].join("\t");
    const outside = series.stops.filter((_, i) => series.moved[i] && !series.rings[i]).map(stop => stop + 1);
    // A stop's weights are its own place's and its ring's together.
    const byStop = new Map();
    series.stops.forEach((stop, i) => byStop.set(stop, (byStop.get(stop) ?? [0, 0, 0, 0]).map((v, k) => v + series.weights[i][k])));
    const ringed = series.rings.filter(ring => ring).length;
    const [sx, sy] = boxScale();
    const least = openEdges() ? 2 : 1;
    const grown = series.size[0] > least * sx + 1e-9 || series.size[1] > least * sy + 1e-9
        ? `${Math.round(100 * series.size[0] / sx)}% × ${Math.round(100 * series.size[1] / sy)}%` : "";
    return [
        `The series, from ${cut} × ${cut} cosines${cut < cosines ? ` of the table's ${cosines} × ${cosines}` : ""}: cut off there, it's off the stops' colors by at most ${off.toPrecision(2)} at the stops, in the color's components.`
            + (outside.length ? ` Stop${outside.length > 1 ? "s" : ""} ${outside.join(" and ")} ${outside.length > 1 ? "are" : "is"} outside the series' box, and taken where its mirrors show ${outside.length > 1 ? "them" : "it"}.` : "")
            + (grown ? ` The series' box has grown to ${grown} of the box, to take in the stops outside it.` : "")
            + (ringed ? ` Each stop holds a disc: its point and a ring of points around it, ${series.places.length} places in all, and a stop's weights here are those of its places together.` : "")
            + (series.tension ? ` With a tension of ${state.tension}${state.tensionIn !== "box" ? " in the stops' scale" : ""}, it's the harmonic model's skin further from a stop than ${(100 / series.tension).toPrecision(2)}% of the box's shorter side.` : "")
            + " Its constant and the stops' weights:",
        ["", ...labels].join("\t"),
        row("c", series.constant),
        ...[...byStop].map(([stop, weight]) => row(`w${stop + 1}`, weight)),
    ].join("\n");
}

// How far the biharmonic grid's box is from the series' box, when both are read back: at each of the grid's texels
// in the box, against the series' box there, filtered as it's drawn, since the two grids can differ by a row.
function fromSeriesText(readout) {
    const other = views.find(view => view.model === "series" && !view.figure.hidden)?.readout;
    if (!other || other.level !== 0 || other.space !== readout.space)
        return "";
    if (readout.seriesReadout !== other) {
        const [x0, y0, x1, y1] = [readout.window[0] * readout.width, readout.window[1] * readout.height,
            (readout.window[0] + readout.window[2]) * readout.width, (readout.window[1] + readout.window[3]) * readout.height].map(Math.round);
        let worst = 0;
        for (let y = y0; y < y1; ++y) {
            for (let x = x0; x < x1; ++x) {
                const color = sampleReadout(other, [(x + 0.5 - x0) / (x1 - x0), (y + 0.5 - y0) / (y1 - y0)]);
                for (let k = 0; k < 4; ++k)
                    worst = Math.max(worst, Math.abs(readout.values[(y * readout.width + x) * 4 + k] - color[k]));
            }
        }
        readout.seriesReadout = other;
        readout.fromSeries = worst;
    }
    return ` At most ${readout.fromSeries.toPrecision(2)} from the biharmonic series, in the color's components.`;
}

EXTRA.numbers = (view, readout) => {
    const work = readout.level === 0 ? workText(view) : "";
    return moreNumbers(view, readout) + (work && `\n\nThe work: ${work}`);
};
function moreNumbers(view, readout) {
    if (readout.level !== 0 || (state.view === "basis" && view.model === "spline") || (SCALAR_VIEWS[state.view] === "series" && view.model === "series"))
        return "";
    if (readout.past === undefined) {
        readout.past = pastStops(view, readout);
        const worst = readout.past && readout.past.worst >= 0.005 ? readout.past.at : null;
        if (JSON.stringify(worst) !== JSON.stringify(view.worst ?? null)) {
            view.worst = worst;
            scheduleRender();
        }
    }
    const past = readout.past;
    let text = "";
    if (past) {
        const parts = [["lighter", past.lighter], ["darker", past.darker], ["more colorful", past.moreColorful]].filter(([, value]) => value >= 0.005);
        text = parts.length
            ? ` Past the stops' colors, in Oklab: ${parts.map(([name, value]) => `${value.toFixed(3)} ${name}`).join(", ")}; the ring marks where it's furthest.`
            : " Within the stops' colors.";
    }
    if (view.renderer.gradient?.limit)
        text += state.limit === "ease" ? " Eased into the stops' colors, component by component." : " Clamped to the stops' colors, component by component.";
    if (view.model === "bounded" && state.stops.length) {
        const { N, count, steps, settled, apart } = boundedShares();
        text += ` ${count} share${count === 1 ? "" : "s"}, each a table of ${N} by ${N} cosines: ${steps} steps since a stop last moved, ${settled ? (steps >= BOUNDED_MOST_STEPS ? "and stopped there" : "and settled") : `still settling, by ${apart.toFixed(4)}`}.`;
    }
    if (view.model === "series" && solvesWithin() && within)
        text += ` Solved within the stops' colors, component by component, at ${within.N} by ${within.N} samples: ${within.steps} steps, ${within.settled ? (within.steps >= WITHIN_MOST_STEPS ? "and stopped there" : "and settled") : `still settling, its two copies ${within.apart.toFixed(4)} apart`}. Between samples the table can be a little past them, and is clamped there.${within.kept.near.length ? " Stops closer together than the table's waves can tell apart are held to a mix of their colors, and each one's own is put back around it." : ""}`;
    if (view.model === "definition" && state.view === "unheld") {
        text += " Before it's held: the added points aren't in it yet.";
    } else if (view.model === "definition" && state.view === "rounds" && shownRound() < definitionRounds()) {
        const { added, next, gone } = viewDefinition().within ?? { added: 0, next: [], gone: [] }, some = (n, name) => `${n} ${name}${n === 1 ? "" : "s"}`;
        text += ` Round ${shownRound()} of ${definitionRounds()}: ${added ? `${some(added, "point")} hold${added === 1 ? "s" : ""} it` : "nothing holds it yet"}. `
            + (gone.length ? `${some(gone.length, "point")} would have to pull it outward, and ${gone.length === 1 ? "is" : "are"} let go.` : `${some(next.length, "place")} ${next.length === 1 ? "is" : "are"} found past the stops' colors, to hold in the next.`);
    } else if (isSpline(view.model) && currentSpline(view.model).within?.hull) {
        const { added, rounds, finished, hull } = currentSpline(view.model).within;
        const shape = hull.dimension === 1 ? "a line between two colors" : hull.dimension === 2 ? `a polygon of ${hull.faces} edges` : `${hull.faces} faces`;
        text += added
            ? ` Solved within the hull of the stops' colors, ${shape}: every color is a mix of the stops'. ${added} added point${added === 1 ? "" : "s"} hold${added === 1 ? "s" : ""} it there${hull.holds > added ? `, ${hull.holds - added} at more than one face` : ""}, each pushing straight in from the face it's at, in all the components at once. Found in ${rounds} round${rounds === 1 ? "" : "s"}${finished ? "" : ", and stopped there"}. It's within to ${WITHIN_SPLINE_TOLERANCE} of each component's range at the places looked at, a grid of ${WITHIN_SPLINE_GRID} to the box's shorter side, and can be a little more outside between them.`
            : ` Solved within the hull of the stops' colors, ${shape}, which it was within already: no point is added.`;
    } else if (view.model === "spline" && splineWithin() && currentSpline().within) {
        const { added, most, rounds, finished } = currentSpline().within;
        text += added
            ? ` Solved within the stops' colors, component by component, by ${added} added point${added === 1 ? "" : "s"}, ${most} at most for one component: each holds the spline at an end of the stops' range where it would have gone past. Found in ${rounds} round${rounds === 1 ? "" : "s"}${finished ? "" : ", and stopped there"}. It's within to ${WITHIN_SPLINE_TOLERANCE} of the range at the places looked at, a grid of ${WITHIN_SPLINE_GRID} to the box's shorter side, and can be a little more past between them.`
            : " Solved within the stops' colors, which it was within already: no point is added.";
    }
    if (view.model === "spline" && state.stops.length)
        text += "\n\n" + coefficientsText(viewSpline(currentSpline()));
    if (view.model === "series" && state.stops.length)
        text += "\n\n" + seriesText();
    const most = (view.model === "spline" || view.model === "series") && state.stops.length >= 2 && !view.renderer.gradient?.limit && !(view.model === "series" && solvesWithin()) && !(view.model === "spline" && splineWithin()) ? mostPast(view.model) : null;
    if (most !== null)
        text += `\n\nWhatever the stops' colors were, it could be at most ${most < 0.0005 ? "0" : most.toFixed(3)} of their range past them in a component, anywhere in the box: half of what the sizes of the stops' shares add up to over 1, where that's most.`;
    if (view.model === "biharmonic")
        text += fromSeriesText(readout);
    return text;
}

// Each stop's share of the spline's color anywhere: the spline fit to 1 at that stop and 0 at the others, four stops
// to a fit. The shares add up to 1.
let fittedShares = null;
function shareSplines() {
    const key = JSON.stringify([state.stops.map(stop => [stop.p, stop.spread]), state.width, state.height, state.tension, state.tensionIn, state.seriesStops]);
    if (fittedShares?.key !== key) {
        const splines = [];
        for (let first = 0; first < state.stops.length; first += 4)
            splines.push(fitSpline(state.stops.map((_, i) => [0, 1, 2, 3].map(k => i === first + k ? 1 : 0))));
        fittedShares = { key, splines };
    }
    return fittedShares.splines;
}

// The furthest past the stops' colors a model can be for any colors they might have, as a share of a component's
// range: half of what the sizes of the stops' shares add up to over 1, at its most over a grid of the box. A stop's
// share is the gradient with that stop 1 and the rest 0, so a color is the stops' colors times their shares, and
// the worst colors are 1 where a share is above 0 and 0 where it's below. It's 0 where the gradient is an average.
let fittedMost = null;
function mostPast(model) {
    const shares = model === "spline" ? shareSplines() : shareTables();
    if (fittedMost?.shares !== shares) {
        const across = model === "spline" ? 48 : 30, down = model === "spline" ? 32 : 20;
        let most = 0;
        for (let i = 0; i < across; ++i) {
            for (let j = 0; j < down; ++j) {
                const p = [(i + 0.5) / across, (j + 0.5) / down];
                const each = model === "spline" ? shares.flatMap(spline => splineColor(spline, p))
                    : shares.flatMap(table => tableColor(table, state.cosines, state.cosines, seriesFraction(p)));
                most = Math.max(most, (each.slice(0, state.stops.length).reduce((sum, share) => sum + Math.abs(share), 0) - 1) / 2);
            }
        }
        fittedMost = { shares, most };
    }
    return fittedMost.most;
}

// Each stop's share of the series' color anywhere, as tables: the series fit to 1 at that stop and 0 at the others,
// four stops to a fit.
let fittedSeriesShares = null;
function shareTables() {
    const key = JSON.stringify([state.stops.map(stop => [stop.p, stop.spread]), state.width, state.height, seriesBox(), state.cosines, state.tension, state.tensionIn, state.seriesStops]);
    if (fittedSeriesShares?.key !== key) {
        const tables = [];
        for (let first = 0; first < state.stops.length; first += 4)
            tables.push(seriesTable(fitSeries(state.stops.map((_, i) => [0, 1, 2, 3].map(k => i === first + k ? 1 : 0))), state.cosines));
        fittedSeriesShares = { key, tables };
    }
    return fittedSeriesShares.tables;
}

// How much of each stop's color a box has at a point, for the models whose color is the stops' colors times shares that
// don't depend on them: null for the bounded spline, whose do, as the spline's and the series' do when they're kept to
// the stops' colors, and for the grids, which aren't formulas.
function sharesAt(model, p) {
    const count = state.stops.length;
    if ((model === "spline" || model === "series") && state.limit !== "none")
        return null;
    if (model === "bounded")
        return boundedSharesAt(p);
    const at = shifted(weightShift(model), p);
    if (model === "series")
        return shareTables().flatMap(table => tableColor(table, state.cosines, state.cosines, seriesFraction(at))).slice(0, count);
    if (model === "spline")
        return shareSplines().flatMap(spline => splineColor(spline, at)).slice(0, count);
    if (!isAverage(model))
        return null;
    // The average of colors that are 1 for one stop and 0 for the others is that stop's share.
    const shares = [];
    for (let first = 0; first < count; first += 4)
        shares.push(...averageColor(averageCenters(state.stops.map((_, i) => [0, 1, 2, 3].map(k => i === first + k ? 1 : 0)), model), p));
    return shares.slice(0, count);
}

EXTRA.sample = (view, p) => {
    if (state.stops.length < 2 || seriesShows(view) || (["plane", "term", "terms", "basis"].includes(state.view) && view.model === "spline")
        || (["partial", "wave", "pull", "seriesTerm"].includes(state.view) && view.model === "series"))
        return [];
    const shares = sharesAt(view.model, p);
    return shares ? [`Each stop's share: ${shares.map((share, i) => `${i + 1}: ${Math.round(share * 100)}%`).join(", ")}`] : [];
};

__COMMON_FRAGMENT__
