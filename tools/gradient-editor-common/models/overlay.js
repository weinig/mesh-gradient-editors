// MARK: - The models' parts of the overlay

const boxSize = view => [view.stage.clientWidth, view.stage.clientHeight];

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
        for (const center of spline.centers.filter((_, i) => !spline.rings[i] && spline.stops[i] < state.stops.length)) {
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
        const own = spline.centers.map((center, i) => ({ center, i })).filter(({ i }) => !spline.rings[i] && spline.stops[i] < state.stops.length);
        for (const { center, i } of own) {
            const at = toPixels(center);
            const others = spline.centers.map((center, i) => ({ center, i })).filter(other => other.i !== i && !spline.rings[other.i] && !isAlong(spline.stops[other.i], spline.stops[i]));
            if (state.tensionIn === "nearest" && others.length) {
                const nearest = others.reduce((best, other) =>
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
const isReplaced = (i, places = heldPlaces()) => places.some((other, j) => j > i && other.p[0] === places[i].p[0] && other.p[1] === places[i].p[1]);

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
        const held = heldPlaces(), places = held.map((place, i) => ({ ...place, i, pull: placePull(place, view.model) })).filter(({ i }) => !isReplaced(i, held)), colors = heldColors();
        const seen = Array.from({ length: turns }, (_, d) => {
            const angle = 2 * Math.PI * (d + 0.5) / turns, x = Math.cos(angle), y = Math.sin(angle);
            let nearest = 0, stop = -1;
            places.forEach(({ i, ...other }) => {
                const offset = [(other.p[0] - mixAt[0]) * sx, (other.p[1] - mixAt[1]) * sy];
                const near = (offset[0] * x + offset[1] * y) / Math.max(offset[0] ** 2 + offset[1] ** 2, 1e-12) * other.pull;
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
            ctx.globalAlpha = 0.75;
            ctx.fillStyle = heldPlaces()[stop].mix ? cssColor(appearance(colors[stop], state.space)) : swatchColor(state.stops[stop].color);
            ctx.fill();
            ctx.globalAlpha = 1;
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

// Shares of the places as shares of the stops their colors are from.
function toStops(shares) {
    const each = state.stops.map(() => 0), held = heldPlaces();
    shares.forEach((share, i) => mixOf(i, held).forEach(([stop, part]) => each[stop] += share * part));
    return each;
}

// The shares of the average the balanced average's mix is drawn to, at a point.
function drawnTo(p) {
    const [sx, sy] = boxScale();
    const near = heldPlaces().map((stop, i, held) => isReplaced(i, held) ? 0 : placePull(stop, "standin") / Math.max(Math.hypot((stop.p[0] - p[0]) * sx, (stop.p[1] - p[1]) * sy), 1e-6)), most = Math.max(...near);
    const shares = near.map(v => (v / most) ** STAND_IN_POWER), total = shares.reduce((a, b) => a + b, 0);
    return toStops(shares.map(v => v / total));
}
