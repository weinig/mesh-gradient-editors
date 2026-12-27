// The models without a grid, for which a curve is a row of places and a jump.

const boxOf = model => MODELS.indexOf(model);
const FREE = ["spline", "series", "average", "shadowed", "definition", "standin", "bounded"];

// A curve's places just to its left and right, and the colors there, away from its ends and from the other curves.
function besideCurves(off) {
    const [sx, sy] = boxScale(), colors = stopColors(), beside = [];
    heldJumps().forEach(({ flat, left, right }, c) => {
        for (let i = 2; i < flat.length - 2 || (flat.length < 5 && i < 9); ++i) {
            const [x0, y0, x1, y1] = flat[flat.length < 5 ? 0 : i], t = flat.length < 5 ? i / 10 : 0.5, length = Math.hypot(x1 - x0, y1 - y0);
            const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, nx = (y1 - y0) / length, ny = -(x1 - x0) / length;
            if (heldPlaces().some(place => place.group !== c && Math.hypot(place.p[0] * sx - x, place.p[1] * sy - y) < 0.1))
                continue;
            beside.push({ p: [(x + nx * off) / sx, (y + ny * off) / sy], color: colors[left] }, { p: [(x - nx * off) / sx, (y - ny * off) / sy], color: colors[right] });
        }
    });
    return beside.filter(({ p }) => p.every(v => v > 0.01 && v < 0.99));
}

async function settle() {
    for (let tries = 0; tries < 5000 && !boundedShares(true).settled; ++tries)
        await sleep(0);
}

test("a curve's turn is a half more on its left than on it, and a half less on its right", async t => {
    await preset("A line between two colors");
    const [curve] = heldJumps(), [x0, y0, x1, y1] = curve.flat[0], length = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / length, ny = -(x1 - x0) / length;
    const middle = [(x0 + x1) / 2, (y0 + y1) / 2], at = off => curveTurn(curve, [middle[0] + nx * off, middle[1] + ny * off]);
    t.below(Math.abs(at(1e-6) - 0.5), 1e-4, "on its left");
    t.below(Math.abs(at(-1e-6) + 0.5), 1e-4, "on its right");
    t.below(Math.abs(curveTurn({ ...curve, blur: 0.05 }, middle)), 1e-9, "a blurred one's is 0 on it");
    await preset("A circle");
    const [circle] = heldJumps(), [sx, sy] = boxScale(), { center } = state.curves[0];
    const inside = curveTurn(circle, [center[0] * sx, center[1] * sy]), outside = curveTurn(circle, [-5, -5]);
    t.below(Math.abs(Math.abs(inside) - 1), 1e-9, "a closed curve's is all the way around inside");
    t.below(Math.abs(outside), 1e-9, "and nothing outside");
});

test("every model has the curves' colors beside them, and those that promise to stay within them do", async t => {
    set("numbers", true);
    for (const name of ["A line between two colors", "A circle", "Two jumps close together"]) {
        await preset(name);
        state.models = FREE.slice();
        changed();
        await settle();
        await sleep(300);
        for (const model of FREE) {
            const { width, height, values } = await grab(boxOf(model)), beside = besideCurves(1.5 / Math.min(width, height)), colors = stopColors();
            let miss = 0, past = 0;
            for (const { p: [x, y], color } of beside) {
                const at = 4 * (Math.floor(y * height) * width + Math.floor(x * width));
                color.forEach((v, k) => miss = Math.max(miss, Math.abs(v - values[at + k])));
            }
            t.ok(beside.length, `${name}: there's somewhere to look`);
            t.below(miss, 0.08, `${name}, ${model}: the worst miss beside the curves`);
            if (model === "spline" || model === "series")
                continue;
            for (let i = 0; i < values.length; ++i)
                past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - values[i], values[i] - Math.max(...colors.map(c => c[i % 4])));
            t.below(past, model === "definition" ? 0.02 : 1e-5, `${name}, ${model}: past the curves' colors`);
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the sheets have all the colors around where curves cross, and don't swing past them", async t => {
    set("numbers", true);
    const line = (from, to, left, right) => ({ kind: "line", closed: false, from, to, left, right });
    const across = line([0.1, 0.5], [0.9, 0.5], "#e63326", "#1a4de6"), scenes = {
        "a cross": [across, line([0.5, 0.1], [0.5, 0.9], "#f2d91a", "#1a994d")],
        "one that ends on another": [across, line([0.5, 0.5], [0.5, 0.95], "#f2d91a", "#1a994d")],
        "three through a point": [across, line([0.3, 0.1], [0.7, 0.9], "#f2d91a", "#1a994d"), line([0.3, 0.9], [0.7, 0.1], "#ffffff", "#1a1a1a")],
    };
    await preset("A line between two colors");
    for (const [name, curves] of Object.entries(scenes)) {
        state.curves = curves;
        state.models = ["spline", "series", "definition"];
        changed();
        await sleep(300);
        const [{ at, ways }] = heldCrossings(), [sx, sy] = boxScale(), jumps = heldJumps(), colors = stopColors();
        t.equal(heldCrossings().length, 1, `${name}: one crossing`);
        t.equal(ways.length, 2 * curves.length - (name === "one that ends on another" ? 1 : 0), `${name}: the ways out of it`);
        t.ok(heldPlaces().every(({ crossing }) => crossing >= ON_CURVE), `${name}: no place on it`);
        for (const [model, colorAt] of [["spline", p => splineColor(currentSpline(), p)], ["series", seriesColorAt], ["definition", p => splineColor(currentSpline("definition"), p)]]) {
            let miss = 0;
            for (const { flat: [[x0, y0, x1, y1]], left, right } of jumps) {
                const length = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / length, uy = (y1 - y0) / length;
                for (const along of [-0.05, -0.03, 0.03, 0.05]) {
                    const x = at[0] + ux * along, y = at[1] + uy * along;
                    if ((x - x0) * ux + (y - y0) * uy < 0)
                        continue;
                    for (const [side, stop] of [[1, left], [-1, right]])
                        colorAt([(x + side * uy * 1e-4) / sx, (y - side * ux * 1e-4) / sy]).forEach((v, k) => miss = Math.max(miss, Math.abs(v - colors[stop][k])));
                }
            }
            t.below(miss, 0.03, `${name}, ${model}: the worst miss beside the curves near it`);
            const { width, height, values } = await grab(boxOf(model));
            let past = 0, apart = 0;
            for (let i = 0; i < values.length; ++i)
                past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - values[i], values[i] - Math.max(...colors.map(c => c[i % 4])));
            // Torn along the curves, the sheet tilts a little more where one ends on another: 0.08, where it was 0.05.
            t.below(past, name === "one that ends on another" ? 0.1 : 0.08, `${name}, ${model}: past the curves' colors`);
            // Away from the curves themselves, where the page and the shader can be on either side.
            for (const [dx, dy] of [[0.06, 0.03], [-0.06, 0.03], [0.06, -0.03], [-0.06, -0.03], [0.03, 0.2], [-0.2, 0.05]]) {
                const x = Math.floor((at[0] / sx + dx) * width), y = Math.floor((at[1] / sy + dy) * height);
                colorAt([(x + 0.5) / width, (y + 0.5) / height]).forEach((v, k) => apart = Math.max(apart, Math.abs(v - values[4 * (y * width + x) + k])));
            }
            t.below(apart, 0.005, `${name}, ${model}: the page's color and the shader's`);
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("a fold is a crease with the moment it's said to have, and a page's is the shader's", async t => {
    const piece = [0.2, 0.3, 0.5, 0.45], length = Math.hypot(0.3, 0.15), across = [-0.15 / length, 0.3 / length], middle = [0.35, 0.375], step = 1e-3;
    const along = (off, p = middle) => foldAt(piece, [p[0] + across[0] * off, p[1] + across[1] * off]);
    t.below(Math.abs(along(1e-9) - along(-1e-9)), 1e-6, "no jump across it");
    // The slope across it changes by 8π, which is what U is short of a unit push.
    t.below(Math.abs((along(1e-5) - along(0)) / 1e-5 + (along(-1e-5) - along(0)) / 1e-5 - 8 * Math.PI) , 0.05, "the slope changes by as much as it should");
    for (const p of [[0.6, 0.7], [0.1, 0.9], [0.4, 0.1]]) {
        const n = [0.6, 0.8], at = off => foldAt(piece, [p[0] + n[0] * off, p[1] + n[1] * off]);
        t.below(Math.abs((at(step) + at(-step) - 2 * at(0)) / step ** 2 - foldMoment(piece, p, n)), 1e-3, `its moment at ${p}`);
    }
});

test("a closed curve keeps what's inside from bending what's outside", async t => {
    set("numbers", true);
    for (const [name, most] of [["A leaf", 0.03], ["Rings", 0.03], ["Flat and smooth", 0.1]]) {
        await preset(name);
        state.models = ["spline", "series", "definition"];
        changed();
        await sleep(300);
        t.ok(currentSpline("definition").within?.finished ?? true, `${name}: the bounded spline's solve finishes`);
        const colors = stopColors();
        for (const [model, colorAt] of [["spline", p => splineColor(currentSpline(), p)], ["series", seriesColorAt], ["definition", p => splineColor(currentSpline("definition"), p)]]) {
            const { width, height, values } = await grab(boxOf(model));
            let past = 0, apart = 0;
            for (let i = 0; i < values.length; ++i)
                past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - values[i], values[i] - Math.max(...colors.map(c => c[i % 4])));
            t.below(past, most, `${name}, ${model}: past the curves' colors`);
            for (const [px, py] of [[0.03, 0.04], [0.97, 0.06], [0.05, 0.95], [0.5, 0.03], [0.96, 0.5]]) {
                const x = Math.floor(px * width), y = Math.floor(py * height);
                colorAt([(x + 0.5) / width, (y + 0.5) / height]).forEach((v, k) => apart = Math.max(apart, Math.abs(v - values[4 * (y * width + x) + k])));
            }
            t.below(apart, 0.005, `${name}, ${model}: the page's color and the shader's`);
        }
    }
    await preset("Blur");
    const blurred = new Set(heldJumps().flatMap(({ blur, flat }) => blur ? flat.map(piece => piece.join()) : []));
    t.ok(blurred.size && foldsFor(stopColors()).every(({ piece }) => !blurred.has(piece.join())), "a blurred curve has no folds");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("every preset draws with every model, and the averages stay within the curves' colors", async t => {
    set("numbers", true);
    for (const { value, text } of [...$("preset").options].filter(option => option.value !== "")) {
        await preset(text);
        state.models = FREE.slice();
        changed();
        await sleep(400);
        const colors = stopColors();
        for (const model of FREE) {
            const { values } = await grab(boxOf(model));
            t.ok(values.every(Number.isFinite), `${text}, ${model}: every color is a number`);
            if (!["average", "shadowed", "standin", "bounded"].includes(model))
                continue;
            let past = 0;
            for (let i = 0; i < values.length; ++i)
                past = Math.max(past, Math.min(...colors.map(c => c[i % 4])) - values[i], values[i] - Math.max(...colors.map(c => c[i % 4])));
            t.below(past, 1e-5, `${text}, ${model}: past the curves' colors`);
        }
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("a curve of no strength is as good as gone, and none at all draws nothing", async t => {
    await preset("Two jumps close together");
    const count = heldJumps().length;
    state.curves[0].strength = 0;
    changed();
    t.equal(heldJumps().length, count - 1, "one curve fewer");
    t.ok(heldPlaces().every(place => place.turns.length === count - 1), "and a turn fewer at each place");
    state.curves[1].strength = 50;
    state.models = FREE.slice();
    changed();
    await sleep(300);
    t.ok(heldPlaces().every(place => Math.abs(place.mix.reduce((sum, [, share]) => sum + share, 0) - 1) < 1e-9), "a weak curve's places are still whole mixes");
    state.curves = [];
    changed();
    await sleep(300);
    t.equal(heldPlaces().length, 0, "no curves, no places");
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});

test("the settings, views and CSS of the models without a grid", async t => {
    await preset("A circle");
    state.models = ["biharmonic", "harmonic"];
    changed();
    await sleep(100);
    t.ok($("lineSpacingRow").hidden && $("tensionRow").hidden && $("splineHeading").hidden, "the grids don't have theirs");
    t.ok(!cssText().includes("biharmonic"), "the biharmonic grid isn't named in the CSS");
    state.models = ["shadowed", "definition"];
    changed();
    await sleep(100);
    t.ok(!$("lineSpacingRow").hidden && !$("shadowFalloffRow").hidden && $("powerRow").hidden, "the shadowed average has its own");
    t.ok(cssText().includes("shadowed"), "and its name in the CSS");
    const places = heldPlaces().length;
    set("lineSpacing", "8");
    t.below(heldPlaces().length, places, "places further apart are fewer");
    set("linePlaces", true);
    const again = decodeState(encodeState());
    t.equal(`${again.lineSpacing} ${again.linePlaces} ${again.models}`, "8 true shadowed,definition", "a link keeps them");
    for (const view of ["territory", "unheld", "influence", "holds", "difference"]) {
        if (view === "influence")
            selection = { curve: 0, node: null };
        set("view", view);
        await sleep(300);
        t.equal(state.view, view, `the ${view} view`);
    }
    t.ok(!gpuError, `a WebGPU error: ${gpuError}`);
});
