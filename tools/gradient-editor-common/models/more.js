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
    const each = heldPlaces().map(({ p }) => ({ p, push: 0, added: false }));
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
    const held = heldColors(), heightOf = i => scalar ? (i === selection ? 1 : 0) : (straightComponent(held[i], component, state.space) - low) / (high - low);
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
        const [x, y, depth] = project(...p, added ? heightAt(p) : heightOf(i)), thin = added || i >= state.stops.length, gap = thin ? 1 : 6, head = Math.min(6, length * 0.6);
        const tip = push > 0 ? y - gap - length : y - gap, tail = push > 0 ? y - gap : y - gap - length, back = push > 0 ? head : -head;
        items.push({ depth: depth + 0.05, draw: () => {
            for (const [style, width] of [["rgba(255, 255, 255, 0.85)", thin ? 3 : 5], [push > 0 ? "#e8710a" : "#1a73e8", thin ? 1.25 : 2.5]]) {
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
    const held = heldPlaces(), { boxScale: [sx, sy], options, centers, pulls, own } = averageCenters(heldColors(), "standin");
    const shares = standInShares({ boxScale: [sx, sy], options, centers, pulls }, p);
    const distances = centers.map(([x, y]) => Math.hypot(x - p[0] * sx, y - p[1] * sy)), near = Math.min(...distances);
    if (near <= 1e-6 || centers.length < 2)
        return null;
    const { standReach, standBlend } = options, far = distances.map(v => v / near);
    const blend = standBlend * far.reduce((sum, v) => sum + v ** -4, 0) ** (-standReach / 4);
    const nearness = far.map((v, i) => STAND_IN_POWER * Math.log(pulls[i] / v)), top = Math.max(...nearness);
    const all = Math.log(nearness.reduce((sum, v) => sum + Math.exp(v - top), 0)) + top;
    const rows = centers.map((a, i) => {
        const distance = 2 * far[i] ** standReach;
        const apart = -2 * centers.reduce((sum, b, j) => sum + shares[j] * (Math.hypot(a[0] - b[0], a[1] - b[1]) / near) ** standReach, 0);
        const average = blend * (Math.log(Math.max(shares[i], 1e-300)) - nearness[i] + all);
        return { stop: own[i], share: shares[i], distance, apart, average };
    });
    if (rows.length <= state.stops.length)
        return rows;
    // A stop on a line has parts of the places along it, and its numbers are theirs, by how much of its share each is.
    return state.stops.map((_, stop) => {
        const parts = rows.map(row => ({ ...row, part: row.share * (mixOf(row.stop, held).find(([own]) => own === stop)?.[1] ?? 0) }));
        const share = parts.reduce((sum, { part }) => sum + part, 0);
        const whole = name => parts.reduce((sum, row) => sum + row.part * row[name], 0) / share;
        return { stop, share, distance: whole("distance"), apart: whole("apart"), average: whole("average") };
    }).filter(({ share }) => share > 1e-12);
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
    const { model, renderer } = view, count = model === "standin" ? fewerPlaces().filter(place => place).length : heldPlaces().length, ones = count > state.stops.length ? "place" : "stop";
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
        return `The CPU solves ${some(state.stops.length, "sheet")} together, ${some(steps, "step")} so far over a ${N} × ${N} grid, when a stop moves, and nothing when a color or a weight changes. The GPU adds up ${N * groups} products at ${where}, ${N} for every four stops, then mixes the ${some(state.stops.length, "color")}.`;
    }
    if (model === "standin")
        return `The CPU solves nothing. The GPU solves a problem of its own at ${where}: up to ${STAND_IN_ROUNDS} rounds, each solving for the ${ones}s that still have a share there, of ${count}.`;
    if (model === "shadowed")
        return `The CPU solves nothing. The GPU looks in ${state.shadowDirections} directions at ${where}, and weighs up ${some(count, ones)} in each: ${(state.shadowDirections * count).toLocaleString()} in all.`;
    return `The CPU solves nothing. The GPU weighs up ${some(count, ones)} by distance at ${where}.`;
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
    spline.stops.map(place => place >= 0 ? stopOf(place) : -1).forEach((stop, i) => stop >= 0 && byStop.set(stop, (byStop.get(stop) ?? [0, 0, 0, 0]).map((v, k) => v + spline.centers[i][2 + k])));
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
    const colors = heldColors();
    let off = 0;
    series.places.forEach(([x, y], i) => {
        const at = [x / series.size[0], y / series.size[1]], color = withinColor(tableColor(table, cosines, cut, at), cut === cosines ? kept : null, at);
        color.forEach((value, k) => off = Math.max(off, Math.abs(value - colors[series.stops[i]][k])));
    });
    const labels = sheetHeights(state.space).map(height => height.short);
    const digits = value => Math.abs(value) >= 100 ? 1 : Math.abs(value) >= 10 ? 2 : 3;
    const row = (name, values) => [name, ...values.map(value => (value < 0 ? "−" : "") + Math.abs(value).toFixed(digits(value)))].join("\t");
    const outside = series.stops.filter((_, i) => series.moved[i] && !series.rings[i] && series.stops[i] < state.stops.length).map(stop => stop + 1);
    // A stop's weights are its own place's and its ring's together.
    const byStop = new Map();
    series.stops.map(stopOf).forEach((stop, i) => byStop.set(stop, (byStop.get(stop) ?? [0, 0, 0, 0]).map((v, k) => v + series.weights[i][k])));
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
    const key = JSON.stringify([heldPlaces().map(place => [place.p, place.spread, place.mix]), state.width, state.height, state.tension, state.tensionIn, state.seriesStops]);
    if (fittedShares?.key !== key) {
        const splines = [];
        for (let first = 0; first < state.stops.length; first += 4)
            splines.push(fitSpline(heldUnits(first)));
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
    const key = JSON.stringify([heldPlaces().map(place => [place.p, place.spread, place.mix]), state.width, state.height, seriesBox(), state.cosines, state.tension, state.tensionIn, state.seriesStops]);
    if (fittedSeriesShares?.key !== key) {
        const tables = [];
        for (let first = 0; first < state.stops.length; first += 4)
            tables.push(seriesTable(fitSeries(heldUnits(first)), state.cosines));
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
        shares.push(...averageColor(averageCenters(heldUnits(first), model), p));
    return shares.slice(0, count);
}

EXTRA.sample = (view, p) => {
    if (state.stops.length < 2 || seriesShows(view) || (["plane", "term", "terms", "basis"].includes(state.view) && view.model === "spline")
        || (["partial", "wave", "pull", "seriesTerm"].includes(state.view) && view.model === "series"))
        return [];
    const shares = sharesAt(view.model, p);
    return shares ? [`Each stop's share: ${shares.map((share, i) => `${i + 1}: ${Math.round(share * 100)}%`).join(", ")}`] : [];
};

// A model's name in made-up CSS, with its settings. The series' tension is made up too: a number after the model.
function modelCSS(model) {
    return ({ series: "biharmonic", definition: "bounded-spline", standin: "balanced" }[model] ?? model) + (takesDiscs(model) && state.tension ? ` tension ${state.tension}${model === "spline" && state.tensionIn === "nearest" ? " nearest" : state.tensionIn !== "box" ? " stops" : ""}` : "")
        // The series is solved within the stops' colors component by component either way.
        + (model === "spline" || model === "series" ? { none: "", clamp: " clamped", ease: " eased", within: " within", hull: model === "spline" ? " within-hull" : " within" }[state.limit] : "")
        + ((model === "series" || model === "bounded") && state.outside === "grow" ? " grow" : "");
}
