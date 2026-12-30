// MARK: - What holds a model

// The models without a grid are held at places, which an editor gives with heldPlaces(): its stops themselves, in
// order, and after them any others, such as those along a line. A place has its position `p`, its `spread` and
// `weight`, and
//
// - `mix`, if its color is a mix of stops' and not its own stop's: the stops and how much of each, adding up to 1.
// - `group`, for places on the same line: how far those are from each other says nothing about how far things are.
// - `count`, how many stops it counts for in an average, if that isn't 1.
//
// - `turns`, `strength`, `without` and `reach`, along a curve with a color on each side: see Jumps.
//
// An editor also gives the stops themselves, with colorStops(), whether one is selected, with isChosen(i), and the curves
// that have a color on each side, with heldJumps(), or null for none, and where those
// cross, with heldCrossings().
//
// The stops' colors, and each place's, as the renderer takes them.
const stopColors = () => rendererColors(colorStops().map(stop => interpolationComponents(stop.color)));
const heldColors = (colors = stopColors()) => heldPlaces().map(({ mix }, i) => mix ? mixed(mix.map(([, share]) => share), mix.map(([stop]) => colors[stop])) : colors[i]);

// Each place's color with four of the stops, from `first`, a component each, and the others none: what a model makes of
// those is those stops' shares.
const unitColors = first => colorStops().map((_, i) => [0, 1, 2, 3].map(k => i === first + k ? 1 : 0));
const heldUnits = (first, model) => modelColors(model, unitColors(first));

// The stops a place's color is from, and the one it has most of.
const mixOf = (place, places = heldPlaces()) => places[place].mix ?? [[place, 1]];
const stopOf = place => mixOf(place).reduce((best, each) => each[1] > best[1] ? each : best)[0];
// Whether two places are on the same line. `places` are passed where many are asked about.
const isAlong = (a, b, places = heldPlaces()) => places[a].group !== undefined && places[a].group === places[b].group;

// How many of the places are stops' own, which come first.
const ownPlaces = () => heldJumps() ? 0 : colorStops().length;

// MARK: - Jumps

// A curve with a color on each side has a jump along it, which no sheet held at places can have: held to one color just
// left of the curve and another just right of it, it swings far past both. So the jump is a term of its own, and the
// sheet is what's left, which goes through the curve smoothly:
//
//     color(x) = sheet(x) + Σ (leftᵢ − rightᵢ) turnᵢ(x)
//
// turnᵢ(x) is the angle the curve takes up as seen from x, as a part of a whole turn, over 0 as seen from its left. It's
// a half more on one side of the curve than right on it and a half less on the other, wherever along it, so it has all
// of the jump. Everywhere else it's smooth, and harmonic: it adds no bending. Around an open curve's end it fades from
// one side to the other, and a closed curve's is 1 inside and 0 outside, or 0 and −1. Each straight piece's is the angle
// between the ways to its two ends.
//
// A blurred curve's is that a little off the curve everywhere, by about half the blur: a piece's is
// h / f (atan(b / f) − atan(a / f)), with h how far x is from its line, a and b how far along its ends are, and
// f = √(h² + blur²), where with no blur f is |h|.
//
// The sheet is held on the curve itself: to the middle of its two colors, less the turns there. The averages and the
// bounded biharmonic have shares over 0, so for them it's a curve that has a share, and how that's divided between its
// two sides is a half and the turn, less what the turn is right on the curve near there.
//
// heldJumps() has each curve as its `flat` pieces, [x0, y0, x1, y1] in units of the box's shorter side, its `blur`, the
// stops that are its `left` and `right`, and its `strength`, 0 to 1. A place on a curve has its `turns`, one for each
// curve, `without`, the mix of the other curves' colors there, which a weak curve's give way to, `reach`, the way along
// the curve to halfway to the next place, `along`, how far along its curve it is, and `crossing`, how far it is to where
// another curve crosses its own. A curve is `closed` or not.
//
// Where curves cross, there's a color between each two of them, and the jumps leave the sheet to be a different one along
// each way out of there. It can't be all of them at one point, and it swings near there trying. So each crossing has a term
// too, that goes around it from what one way asks for to what the next does, and fades out with distance. The sheet is
// then held to the same color along every way. heldCrossings() has each as where it is, `at`, the most `blur` of its
// curves, and its `ways`, by `angle`, each with a place's `mix` and `turns` just along it.
//
// And the sheet is torn along the curves, so its slope can be different on either side, as in the grid. One that isn't
// carries a slope inside a closed curve on outside it. So each place's stretch of its curve has a fold: see Folds.
function curveTurn({ flat, blur }, [x, y], own = -1) {
    let total = 0;
    for (let i = 0; i < flat.length; ++i) {
        if (i === own)
            continue;
        const [x0, y0, x1, y1] = flat[i], ax = x0 - x, ay = y0 - y, bx = x1 - x, by = y1 - y, cross = ax * by - ay * bx;
        if (blur) {
            const length = Math.hypot(x1 - x0, y1 - y0), tx = (x1 - x0) / length, ty = (y1 - y0) / length, h = cross / length, far = Math.hypot(h, blur);
            total += h / far * (Math.atan((bx * tx + by * ty) / far) - Math.atan((ax * tx + ay * ty) / far));
        } else
            total += Math.atan2(cross, ax * bx + ay * by);
    }
    // With y down, a curve goes past counterclockwise as seen from its left.
    return -total / (2 * Math.PI);
}

// How much each curve's turn adds to a color.
const jumpSizes = colors => heldJumps().map(({ left, right, strength }) => colors[left].map((v, k) => strength * (v - colors[right][k])));

const jumpsOf = (sizes, turns) => [0, 1, 2, 3].map(k => sizes.reduce((sum, size, j) => sum + size[k] * turns[j], 0));

// The places' colors as a sheet is held to them.
function sheetColors(colors = stopColors()) {
    const left = unfoldedColors(colors);
    if (!heldJumps())
        return left;
    const folds = foldsFor(colors), [sx, sy] = boxScale();
    return left.map((color, i) => {
        const { p } = heldPlaces()[i], folded = foldsAt(folds, [p[0] * sx, p[1] * sy]);
        return color.map((v, k) => v - folded[k]);
    });
}

// The same before the folds.
function unfoldedColors(colors) {
    const held = heldColors(colors);
    if (!heldJumps())
        return held;
    const sizes = jumpSizes(colors), places = heldPlaces(), crossings = crossingColors(colors), [sx, sy] = boxScale();
    return held.map((color, i) => {
        const { p, turns } = places[i], jumps = jumpsOf(sizes, turns), around = crossingsAt(crossings, [p[0] * sx, p[1] * sy]);
        return color.map((v, k) => v - jumps[k] - around[k]);
    });
}

// How far from a crossing its term is down to half.
const CROSSING_REACH = 0.3;

// Each crossing's ways, with the way around to the next and the color asked for there, less the mean of them all around.
function crossingColors(colors) {
    const sizes = jumpSizes(colors);
    return heldCrossings().map(({ at, blur, ways }) => {
        const asked = ways.map(({ mix, turns }) => {
            const jumps = jumpsOf(sizes, turns);
            return mixed(mix.map(([, share]) => share), mix.map(([stop]) => colors[stop])).map((v, k) => v - jumps[k]);
        });
        const gaps = ways.map(({ angle }, i) => i + 1 < ways.length ? ways[i + 1].angle - angle : ways[0].angle + 2 * Math.PI - angle);
        const mean = [0, 1, 2, 3].map(k => asked.reduce((sum, color, i) => sum + (color[k] + asked[(i + 1) % asked.length][k]) / 2 * gaps[i], 0) / (2 * Math.PI));
        return { at, blur, ways: ways.map(({ angle }, i) => ({ angle, gap: Math.max(gaps[i], 1e-6), color: asked[i].map((v, k) => v - mean[k]) })) };
    });
}

// What the crossings add at a point, in the same units as jumpsAt(). It eases from one way to the next, so that there's no
// crease where a curve ends or bends away from its way.
function crossingsAt(crossings, [x, y]) {
    const total = [0, 0, 0, 0];
    for (const { at, blur, ways } of crossings) {
        const dx = x - at[0], dy = y - at[1], square = dx * dx + dy * dy, angle = Math.atan2(dy, dx);
        const last = ways.findLastIndex(way => way.angle <= angle), i = last < 0 ? ways.length - 1 : last;
        const t = clamp((angle - ways[i].angle + (last < 0 ? 2 * Math.PI : 0)) / ways[i].gap, 0, 1), eased = t * t * (3 - 2 * t);
        const fade = square / ((square + blur * blur + 1e-12) * (1 + square / CROSSING_REACH ** 2));
        for (let k = 0; k < 4; ++k)
            total[k] += fade * (ways[i].color[k] * (1 - eased) + ways[(i + 1) % ways.length].color[k] * eased);
    }
    return total;
}

// What the jumps and the crossings add at a point in units of the box's shorter side.
const jumpsAt = (p, colors = stopColors()) => jumpsFor(colors)(p);

// The same for one set of colors, to ask about many points.
function jumpsFor(colors) {
    const sizes = jumpSizes(colors), curves = heldJumps(), crossings = crossingColors(colors), folds = foldsFor(colors);
    return p => {
        const jumps = jumpsOf(sizes, curves.map(curve => curveTurn(curve, p))), around = crossingsAt(crossings, p), folded = foldsAt(folds, p);
        return jumps.map((v, k) => v + around[k] + folded[k]);
    };
}

// MARK: - Folds

// A fold lets a sheet's slope change across a stretch of a curve. With n the way across it, the surface a fold of 1
// makes is
//
//     fold(x) = ∫ ∂²U/∂n² (x − y) dy,    U(r) = r² log r
//
// along the stretch. It has no jump, only a crease, and pushes nowhere. The sheet and its folds bend least, all told,
// when there's no moment along any curve: the edge there is as free as a loose sheet of paper's. So the places' weights w
// and the folds g are from
//
//     [ U   F   Q ] [ w ]   [ v ]
//     [ Fᵀ  M   0 ] [ g ] = [ 0 ]
//     [ Qᵀ  0   0 ] [ a ]   [ 0 ]
//
// where F has each fold at each place, and M the moment each makes across the middle of each other's stretch, times that
// one's length. Only the folds are used: they're added as the jumps are, and each model fits its own sheet to what's
// left, which for the thin plate spline is this same w and a.
//
// A straight piece's part has a formula. With a and b how far along it the point is from its ends, q and r how far from
// them, h how far from its line, and θ the angle it takes up, it's a log q² − b log r² − (a − b) + 4 h θ.
//
// A weak curve's folds are less by its strength, and a blurred one has none, as it's not torn in the grid either.
function foldAt([x0, y0, x1, y1], [x, y]) {
    const length = Math.hypot(x1 - x0, y1 - y0), ax = x0 - x, ay = y0 - y, bx = x1 - x, by = y1 - y, cross = ax * by - ay * bx;
    const a = -(ax * (x1 - x0) + ay * (y1 - y0)) / length, b = a - length;
    return a * Math.log(ax * ax + ay * ay + 1e-30) - b * Math.log(bx * bx + by * by + 1e-30) - length + 4 * cross / length * Math.atan2(cross, ax * bx + ay * by);
}

// The moment a straight piece's fold makes at a point, across a way `n`.
function foldMoment([x0, y0, x1, y1], [x, y], n) {
    const length = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / length, uy = (y1 - y0) / length;
    const s = n[0] * ux + n[1] * uy, c = n[1] * ux - n[0] * uy, h = (y - y0) * ux - (x - x0) * uy;
    const end = a => {
        const square = a * a + h * h, across = a * h * h / (square * square);
        const along = 2 * a / square - 4 * across, over = 6 * h / square - 4 * h ** 3 / (square * square), way = 6 * a / square - 4 * a ** 3 / (square * square);
        return s * s * along + 2 * s * c * over - c * c * (2 * along + way);
    };
    const a = (x - x0) * ux + (y - y0) * uy;
    return end(a) - end(a - length);
}

// Each fold's stretch, halfway to the places on either side of its own: its straight pieces, its length, and its middle,
// where its moment is held to 0, and the way across the curve there. It's right in the middle, but for a joint there: the
// moments nearby are large and nearly cancel, and anywhere else they'd cancel less the closer together the places are.
// For the curves as they are, until they change.
const FOLD_SHORTEST = 1e-3;
let foldStretches = null;
function stretchesOf(curves, places) {
    if (foldStretches?.curves === curves)
        return foldStretches.stretches;
    const stretches = [];
    curves.forEach(({ flat, blur, strength, closed }, group) => {
        const at = places.filter(place => place.group === group).map(({ along }) => along).sort((a, b) => a - b).filter((v, i, all) => !i || v - all[i - 1] > FOLD_SHORTEST);
        if (blur || !at.length)
            return;
        const ends = [0];
        for (const [x0, y0, x1, y1] of flat)
            ends.push(ends.at(-1) + Math.hypot(x1 - x0, y1 - y0));
        const whole = ends.at(-1), seam = (at.at(-1) + at[0] + whole) / 2, between = at.slice(1).map((v, i) => (v + at[i]) / 2);
        const cuts = closed ? [seam - whole, ...between, seam] : [0, ...between, whole];
        for (let i = 0; i + 1 < cuts.length; ++i) {
            const [first, last] = [cuts[i], cuts[i + 1]], middle = (first + last) / 2, own = [];
            let nearest = null;
            for (const round of closed ? [-whole, 0, whole] : [0]) {
                flat.forEach(([x0, y0, x1, y1], k) => {
                    const from = Math.max(first, ends[k] + round), to = Math.min(last, ends[k + 1] + round), length = ends[k + 1] - ends[k];
                    if (to - from < 1e-7)
                        return;
                    const point = d => [x0 + (x1 - x0) * (d - round - ends[k]) / length, y0 + (y1 - y0) * (d - round - ends[k]) / length], away = Math.max(from - middle, middle - to);
                    own.push([...point(from), ...point(to)]);
                    if (!nearest || away < nearest.away)
                        nearest = { away, at: point(clamp(middle, from + 0.05 * (to - from), to - 0.05 * (to - from))), across: [-(y1 - y0) / length, (x1 - x0) / length] };
                });
            }
            if (nearest)
                stretches.push({ pieces: own, length: last - first, at: nearest.at, across: nearest.across, strength });
        }
    });
    foldStretches = { curves, stretches, colors: new Map() };
    return stretches;
}

// The folds for some colors: straight pieces, each with how much fold it has of each component.
function foldsFor(colors) {
    const stretches = stretchesOf(heldJumps(), heldPlaces()), known = foldStretches.colors, key = JSON.stringify(colors);
    if (!known.has(key)) {
        if (known.size > 40)
            known.clear();
        known.set(key, solveFolds(stretches, unfoldedColors(colors)));
    }
    return known.get(key);
}

function solveFolds(stretches, colors) {
    const [sx, sy] = boxScale(), points = [], values = [];
    heldPlaces().forEach(({ p }, i) => {
        const point = [p[0] * sx, p[1] * sy];
        if (points.some(other => Math.hypot(other[0] - point[0], other[1] - point[1]) < FOLD_SHORTEST))
            return;
        points.push(point);
        values.push(colors[i].slice());
    });
    if (!stretches.length || !points.length)
        return [];
    // Around their middle, for the places on one line.
    const middle = [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
    const terms = linearTerms(points.map(point => point.map((v, axis) => v - middle[axis])));
    const n = points.length, m = stretches.length, size = n + m + terms.length, matrix = new Float64Array(size * size);
    const put = (row, column, value) => matrix[row * size + column] = matrix[column * size + row] = value;
    for (let i = 0; i < n; ++i) {
        const [x, y] = points[i];
        for (let j = 0; j < i; ++j)
            put(i, j, splineBasis((x - points[j][0]) ** 2 + (y - points[j][1]) ** 2, 0));
        stretches.forEach(({ pieces, strength }, j) => put(i, n + j, strength * pieces.reduce((sum, piece) => sum + foldAt(piece, points[i]), 0)));
        terms.forEach((term, k) => put(i, n + m + k, term[0] + term[1] * (x - middle[0]) + term[2] * (y - middle[1])));
    }
    const moment = (i, j) => stretches[i].length * stretches[j].pieces.reduce((sum, piece) => sum + foldMoment(piece, stretches[i].at, stretches[i].across), 0);
    for (let i = 0; i < m; ++i) {
        for (let j = 0; j <= i; ++j)
            put(n + i, n + j, (moment(i, j) + moment(j, i)) / 2);
    }
    while (values.length < size)
        values.push([0, 0, 0, 0]);
    const solution = solveLinear(matrix, values, size);
    return solution ? stretches.flatMap(({ pieces, strength }, j) => pieces.map(piece => ({ piece, color: solution[n + j].map(v => strength * v) }))) : [];
}

function foldsAt(folds, p) {
    const total = [0, 0, 0, 0];
    for (const { piece, color } of folds) {
        const fold = foldAt(piece, p);
        for (let k = 0; k < 4; ++k)
            total[k] += fold * color[k];
    }
    return total;
}

// MARK: - Jumps for the shaders

// The jumps as their shader takes them, four numbers at a time: where the places and the centers start and how many
// places there are; the series' box; four for each curve; the curves' pieces; each crossing, one and then two for each way
// out of it; the folds, one with how many and then two for each; for the averages, each place with its
// curve's own turn there and which curve it is, and what each of the average's centers is besides its color.
function packedJumps(colors, centers = []) {
    const curves = heldJumps(), sizes = jumpSizes(colors), { size, origin } = seriesBox(), places = heldPlaces(), [sx, sy] = boxScale();
    let next = 2 + 4 * curves.length;
    const heads = curves.map((curve, c) => {
        const first = next;
        next += curve.flat.length;
        return [first, next, curve.blur, curve.strength, ...sizes[c], ...colors[curve.left], ...colors[curve.right]];
    });
    const crossings = crossingColors(colors).flatMap(({ at, blur, ways }) => [...at, blur, ways.length, ...ways.flatMap(({ angle, gap, color }) => [angle, gap, 0, 0, ...color])]);
    // The averages have no sheet to fold. The folds start as a crossing with no ways would.
    const folds = centers.length ? [] : foldsFor(colors), folded = folds.length ? [folds.length, 0, 0, 0, ...folds.flatMap(({ piece, color }) => [...piece, ...color])] : [];
    next += (crossings.length + folded.length) / 4;
    return [
        curves.length, next, places.length, next + places.length, ...size, ...origin, ...heads.flat(), ...curves.flatMap(({ flat }) => flat.flat()), ...crossings, ...folded,
        ...places.flatMap(({ p, group, turns }) => [p[0] * sx, p[1] * sy, turns[group], group]),
        ...centers.flatMap(({ group, strength, reach }) => [group, strength, ...reach]),
    ];
}

const jumpShader = binding => TWO_SIDED_LINES ? `
struct Jumps {
    curves: f32,
    firstPlace: f32,
    places: f32,
    firstCenter: f32,
    size: vec2f,
    origin: vec2f,
    items: array<vec4f>,
}
@group(0) @binding(${binding}) var<storage, read> jumps: Jumps;

fn jumpItem(i: u32) -> vec4f {
    return jumps.items[i - 2u];
}
fn curveTurn(curve: u32, p: vec2f) -> f32 {
    let head = jumpItem(2u + 4u * curve);
    var total = 0.0;
    for (var i = u32(head.x); i < u32(head.y); i++) {
        let piece = jumpItem(i);
        let a = piece.xy - p;
        let b = piece.zw - p;
        let across = a.x * b.y - a.y * b.x;
        if (head.z > 0.0) {
            let along = normalize(piece.zw - piece.xy);
            let h = across / distance(piece.zw, piece.xy);
            let far = sqrt(h * h + head.z * head.z);
            total += h / far * (atan(dot(b, along) / far) - atan(dot(a, along) / far));
        } else {
            total += atan2(across, dot(a, b));
        }
    }
    return total * -0.15915494309;
}
fn jumpsAt(p: vec2f) -> vec4f {
    var color = vec4f(0.0);
    for (var curve = 0u; curve < u32(jumps.curves); curve++) {
        color += jumpItem(3u + 4u * curve) * curveTurn(curve, p);
    }
    if (jumps.curves < 1.0) {
        return color;
    }
    // As crossingsAt().
    var next = u32(jumpItem(4u * u32(jumps.curves) - 2u).y);
    while (next < u32(jumps.firstPlace)) {
        let crossing = jumpItem(next);
        let ways = u32(crossing.w);
        if (ways == 0u) {
            // As foldsAt().
            for (var fold = 0u; fold < u32(crossing.x); fold++) {
                let piece = jumpItem(next + 1u + 2u * fold);
                let start = piece.xy - p;
                let end = piece.zw - p;
                let whole = distance(piece.xy, piece.zw);
                let a = -dot(start, piece.zw - piece.xy) / whole;
                let across = start.x * end.y - start.y * end.x;
                let size = a * log(dot(start, start) + 1e-30) - (a - whole) * log(dot(end, end) + 1e-30) - whole + 4.0 * across / whole * atan2(across, dot(start, end));
                color += size * jumpItem(next + 2u + 2u * fold);
            }
            next += 1u + 2u * u32(crossing.x);
            continue;
        }
        let off = p - crossing.xy;
        let square = dot(off, off);
        let angle = atan2(off.y, select(off.x, 1e-9, square == 0.0));
        var i = ways - 1u;
        var turned = angle + 6.28318530718;
        for (var way = 0u; way < ways; way++) {
            if (jumpItem(next + 1u + 2u * way).x <= angle) {
                i = way;
                turned = angle;
            }
        }
        let start = jumpItem(next + 1u + 2u * i);
        let between = smoothstep(0.0, 1.0, (turned - start.x) / start.y);
        let fade = square / ((square + crossing.z * crossing.z + 1e-12) * (1.0 + square / ${CROSSING_REACH ** 2}));
        color += fade * mix(jumpItem(next + 2u + 2u * i), jumpItem(next + 2u + 2u * ((i + 1u) % ways)), between);
        next += 1u + 2u * ways;
    }
    return color;
}
` : "";
// What a shader adds to a sheet's color at a point.
const jumpTerm = at => TWO_SIDED_LINES ? ` + jumpsAt(${at})` : "";

// A renderer's jumps, in a buffer of its own, and its binding, or none.
function bindJumps(renderer, binding) {
    if (!TWO_SIDED_LINES)
        return [];
    if (renderer.packedJumps !== renderer.gradient.jumps) {
        renderer.packedJumps = renderer.gradient.jumps;
        renderer.jumpBuffer = renderer.storageBuffer(renderer.jumpBuffer ?? null, Float32Array.from(renderer.gradient.jumps));
    }
    return [{ binding, resource: { buffer: renderer.jumpBuffer } }];
}

// MARK: - Weights for the sheets

// The models that mix the stops' colors by shares over 0 take a stop's weight as a number to multiply its share or its
// nearness by. The sheets have no such shares, so weights change how a sheet is held and where it's read. Weights count
// from the middle one of them, so that stops with the same weight are as they'd be with none.
//
// A stop with less than the middle weight is light: it holds the sheet by a spring and not a pin, which gives by more
// the lighter it is, so the sheet goes toward what it would be without the stop. See easedColors(). The stop has its own
// color put back around it, in a dot that's smaller the lighter it is.
//
// A stop with more is heavy: each point takes the sheet's color from a place that's shifted toward it. Near the stop, each 1
// of weight reads from half as far away, as if the stop were twice as near. A stop's own point stays where it is, so it
// keeps its color, and as only places on the sheet are read, the colors go nowhere new. Light stops can't be the same
// thing the other way: shifted away from a stop, the points around it take their colors from a ring around it, and
// the gradient fans out from the stop.
//
// One long shift can carry two points past each other, which shows a part of the gradient twice. So it's taken in
// steps of at most SHIFT_STEP of weight, each too short to. With q the stops' shares of the plain average with the
// power 2, a step is
//
//   x′ = (x + Σ qᵢ (mᵢ − 1) pᵢ) / Σ qᵢ mᵢ,    mᵢ = 2^(wᵢ / steps)
//
// A shift toward an edge of the box slows over the last SHIFT_RIM of the way, so nothing outside the box is read.
// This has to match shifted() in shiftShader().
const SHIFT_STEP = 0.5, SHIFT_MOST = 10, SHIFT_RIM = 0.15;
const SHIFTED_MODELS = ["spline", "definition", "series", "biharmonic"];

// The shift for a model with the weights as they are, in units of the box's shorter side, or null if there's none.
// The views that show a part of a sheet show it as it is.
function weightShift(model) {
    if (!SHIFTED_MODELS.includes(model) || showsPart(model) || (model === "series" && state.view === "mirror") || heldPlaces().length < 2)
        return null;
    const weights = heldPlaces().map(stop => clamp(stop.weight ?? 0, -SHIFT_MOST, SHIFT_MOST)), order = weights.slice().sort((a, b) => a - b);
    const middle = (order[(order.length - 1) >> 1] + order[order.length >> 1]) / 2, most = Math.max(...weights.map(weight => Math.abs(weight - middle)));
    if (!most)
        return null;
    const box = boxScale(), over = weights.map(weight => Math.max(weight - middle, 0)), steps = Math.ceil(Math.max(...over) / SHIFT_STEP);
    const places = heldPlaces().map(stop => (model === "series" ? seriesPoint(stop) : stop.p).map((v, axis) => v * box[axis]));
    // A light stop's hold is halved by each 1 it's under. Its dot is widest where it has given a half, and there's none at
    // no weight or with no hold left.
    const holds = weights.map(weight => 2 ** Math.min(weight - middle, 0)), dots = [];
    holds.forEach((hold, i) => {
        const nearest = Math.min(...places.filter((_, j) => j !== i).map(([x, y]) => Math.hypot(x - places[i][0], y - places[i][1])).filter(apart => apart > 0));
        if (hold < 1 && Number.isFinite(nearest))
            dots.push({ place: i, at: places[i], radius: LIGHT_DOT * 4 * hold * (1 - hold) * nearest });
    });
    return { box, steps, stops: places.map((place, i) => [...place, steps ? 2 ** (over[i] / steps) : 1]), holds, dots };
}

// How far out a light stop's dot is at its widest, over how far it is to the nearest stop.
const LIGHT_DOT = 0.35;

// What a model's sheet is held to at each place, for the stops' `colors`.
const modelColors = (model, colors = stopColors()) => easedColors(model, sheetColors(colors));

// The places' colors on a sheet whose light stops hold it by springs. With K the shapes the sheet has for a push at
// each place, P its linear part, c the colors and S the springs' give, the pushes w are
//
//     [ K + S   P ] [ w ]   [ c ]
//     [ P^T     0 ] [ a ] = [ 0 ]
//
// and the sheet is at c - S w. A pinned sheet has the stop's color as a mix of what it would be without the stop and
// what it is; a spring with a hold of h gives s = (1/h - 1) / (K^-1)ii, which is the one that leaves it h of the way from
// there to its color. The same sheet pinned to these colors is the one on the springs, so nothing else has to know.
//
// It's worked out as how much of each stop's color each light one has. A sheet that's kept to the stops' colors has what
// of that is under 0 taken as none, so that what it's held to is a mix of them.
let easing = null;
function easedColors(model, colors) {
    const shift = weightShift(model);
    if (!shift?.dots.length)
        return colors;
    const kept = model === "definition" || (state.limit !== "none" && (model === "spline" || model === "series"));
    const series = model === "series" || (model === "biharmonic" && !naturalEdges());
    const tension = model === "definition" ? DEFINITION_TENSION : model === "biharmonic" ? 0 : boxTension();
    const box = series ? seriesBox() : null, places = shift.stops.map(([x, y]) => series ? [x + box.origin[0], y + box.origin[1]] : [x, y]);
    const key = JSON.stringify([places, box, shift.holds, tension, kept]);
    if (easing?.key !== key)
        easing = { key, shares: easedShares(places, shift.holds, box?.size, tension, kept) };
    return colors.map((color, i) => easing.shares[i] ? mixed(easing.shares[i], colors) : color);
}

function easedShares(places, holds, size, tension, kept) {
    // Where stops share a place, the last one is held.
    const own = places.map((_, i) => i).filter(i => !places.some(([x, y], j) => j > i && x === places[i][0] && y === places[i][1]));
    const light = own.filter(i => holds[i] < 1), count = own.length, shares = places.map(() => null);
    if (!light.length || count < 2)
        return shares;
    const middle = [0, 1].map(axis => own.reduce((sum, i) => sum + places[i][axis], 0) / count), points = own.map(i => places[i].map((v, axis) => v - middle[axis]));
    // Too few stops left to say how a plane tilts, or all on a line: a slight tension settles it.
    if (!size && !tension && linearTerms(points.filter((_, i) => holds[own[i]] === 1)).length < 3)
        tension = DEFINITION_TENSION;
    const terms = size || tension ? [[1, 0, 0]] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]], all = count + terms.length;
    // The pushes for each light stop at 1 and the others at 0.
    const pushes = give => {
        const matrix = new Float64Array(all * all);
        for (let i = 0; i < count; ++i) {
            for (let j = 0; j <= i; ++j) {
                matrix[i * all + j] = matrix[j * all + i] = size ? seriesPull(...size, places[own[i]], places[own[j]], tension)
                    : splineBasis((points[i][0] - points[j][0]) ** 2 + (points[i][1] - points[j][1]) ** 2, tension);
            }
            matrix[i * all + i] += give[i];
            terms.forEach(([a, b, c], k) => matrix[i * all + count + k] = matrix[(count + k) * all + i] = a + b * points[i][0] + c * points[i][1]);
        }
        return solveColumns(matrix, Array.from({ length: all }, (_, row) => light.map(i => own[row] === i ? 1 : 0)), all);
    };
    const pinned = pushes(own.map(() => 0));
    if (!pinned)
        return shares;
    const give = own.map((i, at) => holds[i] < 1 ? (1 / holds[i] - 1) / pinned[at][light.indexOf(i)] : 0), eased = pushes(give);
    if (!eased)
        return shares;
    light.forEach((i, column) => {
        const at = own.indexOf(i), share = places.map(() => 0);
        own.forEach((j, row) => share[j] = (i === j ? 1 : 0) - give[at] * eased[row][column]);
        if (kept) {
            const over = share.map(v => Math.max(v, 0)), total = over.reduce((a, b) => a + b, 0);
            shares[i] = over.map(v => v / total);
        } else {
            shares[i] = share;
        }
    });
    return shares;
}

// The color at a point for a sheet that has the color `colorOf(p)` at each place, both 0 to 1 across and down the box:
// read where the heavy stops shift it, with the light stops' own of the places' `colors` around them. A dot counts
// for 1 / (e^(r²/radius²) - 1) of its color to the sheet's 1, so it's all of it at the stop, and level there.
function weighedColor(shift, p, colorOf, colors) {
    const at = shifted(shift, p), color = colorOf(at);
    if (!shift?.dots.length)
        return color;
    const place = at.map((v, axis) => v * shift.box[axis]);
    let total = 1;
    const sum = color.slice();
    for (const { place: i, at: [x, y], radius } of shift.dots) {
        const share = 1 / Math.max(Math.expm1(Math.min(((x - place[0]) ** 2 + (y - place[1]) ** 2) / radius ** 2, 60)), 1e-7);
        total += share;
        colors[i].forEach((v, k) => sum[k] += share * v);
    }
    return sum.map(v => v / total);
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

// The shift as its shader takes it, with the part of what's drawn that the box takes up. After the stops are the light
// ones' dots, two to each: where it is and one over its radius squared, then its color.
function packedShift(shift, window = [0, 0, 1, 1]) {
    const { box, steps, stops, dots, colors } = shift ?? { box: [1, 1], steps: 0, stops: [], dots: [] };
    return Float32Array.from([...window, ...box, steps, stops.length, dots.length, 0, 0, 0, ...stops.flatMap(stop => [...stop, 0]),
        ...dots.flatMap(({ place, at, radius }) => [...at, 1 / Math.max(radius, 1e-6) ** 2, 0, ...colors[place]]), 0, 0, 0, 0]);
}

const shiftShader = binding => `
struct Shift {
    window: vec4f,
    box: vec2f,
    steps: f32,
    count: f32,
    dots: vec4f,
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

// The sheet's color at a shifted point with the light stops' own around them, as weighedColor() has it.
fn dotted(at: vec2f, color: vec4f) -> vec4f {
    var sum = color;
    var total = 1.0;
    for (var i = u32(shift.count); i < u32(shift.count) + 2u * u32(shift.dots.x); i += 2u) {
        let offset = at - shift.stops[i].xy;
        let out = min(dot(offset, offset) * shift.stops[i].z, 60.0);
        // e^x - 1 loses its digits near 0.
        let share = 1.0 / max(select(exp(out) - 1.0, out * (1.0 + out * (0.5 + out / 6.0)), out < 0.05), 1e-7);
        sum += share * shift.stops[i + 1u];
        total += share;
    }
    return sum / total;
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
    let place = shifted(point);
    let at = (place / shift.box * shift.window.zw + shift.window.xy) * vec2f(size) - 0.5;
    let corner = vec2i(floor(at));
    let across = cubic(at.x - floor(at.x));
    let down = cubic(at.y - floor(at.y));
    var color = vec4f(0.0);
    for (var y = 0; y < 4; y++) {
        for (var x = 0; x < 4; x++) {
            color += across[x] * down[y] * textureLoad(shiftIn, clamp(corner + vec2i(x - 1, y - 1), vec2i(0), vec2i(size) - 1), 0);
        }
    }
    textureStore(shiftOut, vec2<i32>(id.xy), dotted(place, color));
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

// The linear part a sheet through some points around 0 can have: the coefficients of 1, x and y of each of its terms.
function linearTerms(points) {
    if (points.length < 2)
        return [[1, 0, 0]];
    let xx = 0, xy = 0, yy = 0;
    for (const [x, y] of points) {
        xx += x * x;
        xy += x * y;
        yy += y * y;
    }
    const halfTrace = (xx + yy) / 2;
    const discriminant = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy);
    const largerEigenvalue = halfTrace + discriminant;
    const smallerEigenvalue = halfTrace - discriminant;
    if (smallerEigenvalue > 1e-9 * largerEigenvalue)
        return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    let directionX = xy;
    let directionY = largerEigenvalue - xx;
    if (Math.abs(directionX) + Math.abs(directionY) < 1e-12) {
        directionX = xx >= yy ? 1 : 0;
        directionY = xx >= yy ? 0 : 1;
    }
    const length = Math.hypot(directionX, directionY);
    return [[1, 0, 0], [0, directionX / length, directionY / length]];
}

// The thin plate spline through the stops, as WebKit's FreeformGradient fits it:
// for each component, a + b x + c y plus a weight for each stop times U of the distance to it, the weights such that
// the spline has each stop's color at the stop and bends as little as it can.
//
// `colors` are the stops' as the renderer takes them: premultiplied, a polar space's hues moved to within half a turn
// of their mean. Positions are in units of the box's shorter side, then moved by -origin and divided by scale, so
// the stops' centroid is at 0 and the farthest stop at a distance of 1.
//
// `bounds` are the places' colors that a sheet solved within is kept to, if they aren't those it's held to.
function fitSpline(colors, within = false, defined = false, rounds = undefined, bounds = colors) {
    const [sx, sy] = boxScale();
    // Where stops share a position, the last one is used.
    const points = [];
    const add = (position, i, ring) => {
        const existing = points.findIndex(point => point.position[0] === position[0] && point.position[1] === position[1]);
        if (existing >= 0)
            points.splice(existing, 1);
        points.push({ position, color: colors[i], bound: bounds[i], stop: i, ring, along: i >= ownPlaces() });
    };
    // With discs, after each stop's own place, those of its ring, as the series has them.
    heldPlaces().forEach((stop, i) => {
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
        const places = heldPlaces(), nearest = new Map(own.map(point => [point.stop, Math.min(...own.filter(other => other !== point && !isAlong(other.stop, point.stop, places))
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
    const terms = tension ? [[1, 0, 0]] : linearTerms(points.map(({ position }) => position));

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
        const colors = heldJumps() && stopColors(), added = colors && jumpsFor(colors);
        const jumps = colors ? { colors, at: ([x, y]) => added([x * scale + origin[0], y * scale + origin[1]]) } : null;
        held = (within === "hull" ? heldInHull : heldPoints)(points, terms, term, tension, [-origin[0] / scale, -origin[1] / scale, (sx - origin[0]) / scale, (sy - origin[1]) / scale], 1 / (WITHIN_SPLINE_GRID * scale), rounds, jumps);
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
// A place along a line has only the first ring: the places beside it do what the closer ones would, and more would take
// most of the solve.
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
            if (point.ring || (point.along && ring > WITHIN_SPLINE_LINE_RINGS))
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
const WITHIN_SPLINE_GRID = 32, WITHIN_SPLINE_TOLERANCE = 0.002, WITHIN_SPLINE_ROUNDS = 200, WITHIN_SPLINE_MOST = 600, WITHIN_SPLINE_RINGS = 5, WITHIN_SPLINE_LINE_RINGS = 1;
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
        const values = points.map(point => point.color[k]), bounds = points.map(point => point.bound[k]);
        const low = Math.min(...bounds), high = Math.max(...bounds), tolerance = WITHIN_SPLINE_TOLERANCE * (high - low);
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
            // Nothing more to hold, or no room for it.
            if (done && !room() && past.some((v, c) => v > tolerance && !taken[c] && !holds.has(c)))
                finished = false;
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
// would let go. With `jumps` it's the sheet and what they add that's kept within the hull, of their `colors`.
function heldInHull(points, terms, term, tension, [x0, y0, x1, y1], spacing, most = WITHIN_SPLINE_ROUNDS, jumps = null) {
    const { places, around, taken, nx, ny } = lookedAt(points, [x0, y0, x1, y1], spacing);
    const all = places.length, fixed = points.length, size = fixed + terms.length;
    const ranges = [0, 1, 2, 3].map(k => {
        const values = (jumps?.colors ?? points.map(point => point.bound)).map(color => color[k]), range = Math.max(...values) - Math.min(...values);
        return range > 1e-9 ? range : 1;
    });
    const colors = points.map(point => point.color.map((v, k) => v / ranges[k]));
    // The places along lines have mixes of the stops' colors, so the stops' hull is theirs too, unless a stop isn't here,
    // being under another.
    const bounds = points.map(point => point.bound.map((v, k) => v / ranges[k])), ofStops = bounds.filter((_, i) => !points[i].along && !points[i].ring);
    const hull = colorHull(jumps ? jumps.colors.map(color => color.map((v, k) => v / ranges[k])) : ofStops.length < colorStops().length ? bounds : ofStops);
    const { faces, dimension } = hull, F = faces.length;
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
    if (jumps)
        places.forEach((place, c) => jumps.at(place).forEach((v, k) => freeSheets[k][c] += v / ranges[k]));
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
        // Nothing more to hold, or no room for it.
        if (done && !room() && past.some((_, c) => open(c) && !taken[c]))
            finished = false;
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
        const key = JSON.stringify([colorStops(), heldPlaces(), state.width, state.height, state.space]);
        if (fittedDefinition?.key !== key)
            fittedDefinition = { key, spline: fitSpline(modelColors(model), "hull", true, undefined, sheetColors()) };
        return fittedDefinition.spline;
    }
    const key = JSON.stringify([colorStops(), heldPlaces(), state.width, state.height, state.space, state.tension, state.tensionIn, state.seriesStops, splineWithin(), state.limit, !!weightShift(model)]);
    if (fittedSpline?.key !== key)
        fittedSpline = { key, spline: fitSpline(modelColors(model), splineWithin(), false, undefined, sheetColors()) };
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
        return fitSpline(modelColors("definition"), false, true);
    if (state.view !== "rounds" || shownRound() >= definitionRounds())
        return whole;
    if (fittedRounds?.whole !== whole)
        fittedRounds = { whole, rounds: new Map() };
    if (!fittedRounds.rounds.has(shownRound()))
        fittedRounds.rounds.set(shownRound(), fitSpline(modelColors("definition"), "hull", true, shownRound(), sheetColors()));
    return fittedRounds.rounds.get(shownRound());
}

// How many of the stops' terms Adding up the stops' terms adds.
const shownTerms = () => Math.min(state.terms, state.stops.length);

// The part of a spline the chosen view shows: all of it, its linear part, that and the selected stop's term, or that
// and the first few stops' terms. The points added to hold it come with the last stop's, and a place along a line with
// the later of its stops, or for one stop's term with the nearer.
function viewSpline(spline) {
    const terms = state.view === "terms";
    if ((state.view !== "plane" && state.view !== "term" && !terms) || (terms && shownTerms() === state.stops.length))
        return spline;
    const own = spline.centers.map((_, i) => i).filter(i => spline.stops[i] >= 0 && (terms ? mixOf(spline.stops[i]).every(([stop]) => stop < shownTerms()) : state.view === "term" && stopOf(spline.stops[i]) === selection));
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
    return heldJumps() ? jumpsAt([p[0] * sx, p[1] * sy]).map((v, k) => v + color[k]) : color;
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
${jumpShader(5)}
${SPLINE_BASIS_SHADER}
@compute @workgroup_size(8, 8)
fn splineEvaluate(@builtin(global_invocation_id) id: vec3<u32>) {
    let size = textureDimensions(splineOut);
    if (id.x >= size.x || id.y >= size.y) {
        return;
    }
    let uv = (vec2f(id.xy) + 0.5) / vec2f(size);
    let at = shifted((uv - spline.window.xy) / spline.window.zw * spline.boxScale);
    let p = (at - spline.origin) / spline.scale;
    var color = spline.polynomial[0] + spline.polynomial[1] * p.x + spline.polynomial[2] * p.y;
    for (var i = 0u; i < spline.count; i++) {
        let offset = p - centers[i].position;
        color += centers[i].weight * splineBasis(dot(offset, offset), select(0.0, centers[i].tension, spline.tension > 0.0));
    }
    textureStore(splineOut, vec2<i32>(id.xy), limited(dotted(at, color)${jumpTerm("(uv - spline.window.xy) / spline.window.zw * spline.boxScale")}));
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
${jumpShader(34)}
${SPLINE_BASIS_SHADER}
@fragment
fn splinePixelFragment(input: DisplayVertex) -> @location(0) vec4<f32> {
    let at = shifted(input.uv * splinePixel.boxScale);
    let p = (at - splinePixel.origin) / splinePixel.scale;
    var value = splinePixel.polynomial[0] + splinePixel.polynomial[1] * p.x + splinePixel.polynomial[2] * p.y;
    for (var i = 0u; i < splinePixel.count; i++) {
        let offset = p - splinePixelCenters[i].position;
        value += splinePixelCenters[i].weight * splineBasis(dot(offset, offset), select(0.0, splinePixelCenters[i].tension, splinePixel.tension > 0.0));
    }
    let color = toSRGB(limited(dotted(at, value)${jumpTerm("input.uv * splinePixel.boxScale")}), display.space);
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
            ...bindJumps(this, 34),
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
                    ...bindJumps(this, 5),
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
    const places = heldPlaces().map(({ p }) => [p[0] * sx, p[1] * sy]);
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
        for (const stop of heldPlaces()) {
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
// place or on its line; Infinity if there's none.
function nearestStop(i) {
    const [sx, sy] = boxScale();
    const held = heldPlaces(), stop = held[i];
    let nearest = Infinity;
    held.forEach((other, j) => {
        const apart = Math.hypot((other.p[0] - stop.p[0]) * sx, (other.p[1] - stop.p[1]) * sy);
        if (j !== i && apart > 0 && !isAlong(i, j, held))
            nearest = Math.min(nearest, apart);
    });
    return nearest;
}
// The nearest stop's distance if discs are sized from it, and otherwise 0.
const discsFrom = i => state.tensionIn === "nearest" && state.tension > 0 && Number.isFinite(nearestStop(i)) ? nearestStop(i) : 0;
function seriesRadius(stop) {
    // A place on a line has no disc: the ones beside it hold it as they are.
    if (state.seriesStops !== "disc" || stop.group !== undefined)
        return 0;
    const from = discsFrom(heldPlaces().indexOf(stop));
    return from ? from * (NEAREST_DISC + (NEAREST_FULL_SPREAD - NEAREST_DISC) * stop.spread / 100) : STOP_RADIUS + (FULL_SPREAD - STOP_RADIUS) * stop.spread / 100;
}
const ringCount = (radius, apart = 0.015, least = 8) => clamp(Math.round(2 * Math.PI * radius / apart), least, 48);
const SECOND_RING = 0.03;

// The places of a stop's ring, in units of the box's shorter side from the box's corner: none unless stops hold discs.
function ringPlaces(i) {
    const [sx, sy] = boxScale();
    const stop = heldPlaces()[i];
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
            const nearer = !from && heldPlaces().some((other, j) => j !== i && Math.hypot(raw[0] - other.p[0] * sx, raw[1] - other.p[1] * sy) < reach + SECOND_RING);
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
    heldPlaces().forEach((stop, i) => {
        // A curve goes on past the box, and isn't mirrored in.
        if (heldJumps() && [stop.p[0] * sx + origin[0], stop.p[1] * sy + origin[1]].some((v, axis) => v < 0 || v > size[axis]))
            return;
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
    const key = JSON.stringify([colorStops(), heldPlaces(), state.width, state.height, state.space, seriesBox(), state.cosines, state.tension, state.tensionIn, state.seriesStops, state.limit, !!weightShift("series")]);
    if (fittedSeries?.key !== key) {
        const series = fitSeries(modelColors("series"));
        fittedSeries = { key, series, table: seriesTable(series, state.cosines) };
    }
    // Solved within the stops' colors, the table is the bounded one, as far as it has got.
    if (!solvesWithin())
        return fittedSeries;
    const { table, kept } = withinSeries(fittedSeries.series, stopColors(), modelColors("series"), false);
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
    const { table, kept } = currentSeries(), at = seriesFraction(p), color = withinColor(tableColor(table, state.cosines, state.cosines, at), kept, at);
    return heldJumps() ? jumpsAt(p.map((v, axis) => v * boxScale()[axis])).map((v, k) => v + color[k]) : color;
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
const solvesWithin = () => (state.limit === "within" || state.limit === "hull") && state.models.includes("series") && !heldJumps() && colorStops().length > 0;
const WITHIN_PULL = 100, WITHIN_RELAXED = 1.6, WITHIN_SETTLED = 1e-5, WITHIN_MOST_STEPS = 6000, WITHIN_BUDGET = 8, WITHIN_MOST_SAMPLES = 32, WITHIN_GIVE = 1e-9;
let within = null;

// What a bounded table needs to be the gradient: the range it's kept to, and for each stop near another its place, one
// over how far the nearest is, and what's put back there.
function withinKept({ size, places, holds }, colors, limits) {
    const own = places.map((place, i) => ({ ...place, hold: holds[i] })).filter(place => !place.ring && place.stop < state.stops.length), near = [];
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
function withinSeries(series, colors, eased, advance) {
    // At most 32 samples each way, whatever the table's size: a step is a few thousand sums of that many terms for
    // each component, and the table's further cosines stay 0.
    const N = Math.min(state.cosines, WITHIN_MOST_SAMPLES);
    const box = boundedPlaces(), { size, places, holds } = box;
    const key = JSON.stringify([places, size, series.tension, N, state.cosines, colors, eased]);
    if (within?.key !== key) {
        const setUp = withinSetUp({ size, tension: series.tension, places: places.map(place => place.position) }, N, WITHIN_PULL, WITHIN_GIVE);
        const limits = [0, 1, 2, 3].map(k => [Math.min(...colors.map(color => color[k])), Math.max(...colors.map(color => color[k]))]);
        const held = holds.map(hold => mixed(hold, eased)), values = [0, 1, 2, 3].map(k => held.map(color => color[k]));
        // A start: what it had, or the series itself cut off to the range.
        let cut = within?.N === N ? within.cut : null, correction = within?.N === N ? within.correction : null;
        if (!cut) {
            const free = seriesTable(series, N);
            cut = [0, 1, 2, 3].map(k => withinInverse(setUp, Float64Array.from({ length: N * N }, (_, c) => free[c * 4 + k])));
            correction = [0, 1, 2, 3].map(() => new Float64Array(N * N));
        }
        cut.forEach((samples, k) => samples.forEach((v, c) => samples[c] = clamp(v, ...limits[k])));
        within = { key, N, setUp, limits, kept: withinKept(box, eased, limits), values, cut, correction, cosines: state.cosines, table: new Float32Array(state.cosines * state.cosines * 4), steps: 0, settled: false, revision: (within?.revision ?? 0) + 1 };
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
${jumpShader(40)}${TWO_SIDED_LINES ? `fn seriesPoint(at: vec2u) -> vec2f {
    return (sums.window.xy + (vec2f(at) + 0.5) / vec2f(sums.size) * sums.window.zw) * jumps.size - jumps.origin;
}
` : ""}`;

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
    return limited(color${jumpTerm("seriesPoint(at)")});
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
            ...bindJumps(this, 40),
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
                    ...bindJumps(this, 40),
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
const BOUNDED_FIRST_PULL = 30, BOUNDED_FIRST_STEPS = 200, BOUNDED_PULL = 300, BOUNDED_SETTLED = 2e-4, BOUNDED_MOST_STEPS = 3000, BOUNDED_GIVE = 1e-6, BOUNDED_CURVE_GIVE = 1e-5, BOUNDED_NEAR = 2.5;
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
    const { N, setUp, cut, correction, tables, count, holds, jumps } = solve, all = N * N;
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
        // With jumps the shares are what's bounded, and the tables what's left of them.
        if (jumps) {
            for (let k = 0; k < count; ++k)
                values[k] += jumps[k][c];
        }
        toShares(values, order);
        for (let k = 0; k < count; ++k) {
            if (jumps)
                values[k] -= jumps[k][c];
            most = Math.max(most, Math.abs(values[k] - cut[k][c]), Math.abs(samples[k][c] - values[k]));
            correction[k][c] -= values[k];
            cut[k][c] = values[k];
        }
    }
    ++solve.steps;
    solve.apart = most;
    solve.settled = (most < BOUNDED_SETTLED && solve.steps > BOUNDED_FIRST_STEPS) || solve.steps >= BOUNDED_MOST_STEPS;
}

// What each stop's share has of the jumps, at a point or place where the curves' turns are `turns`.
const jumpShares = turns => {
    const shares = colorStops().map(() => 0);
    heldJumps().forEach(({ left, right, strength }, i) => {
        shares[left] += strength * turns[i];
        shares[right] -= strength * turns[i];
    });
    return shares;
};

// Where the shares are held, and what each stop's is held to there: the series' places, but of a disc's rings only as
// many as its table can tell apart, and none that it can't from another stop.
function boundedPlaces() {
    const { size, origin, places } = seriesPlaces(true), sample = Math.max(...size) / Math.min(state.cosines, WITHIN_MOST_SAMPLES), near = BOUNDED_NEAR * sample;
    const between = (a, b) => Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1]);
    const kept = [], held = heldPlaces();
    for (const place of places) {
        // Where two curves cross, each has shares there that the other doesn't, and a table held to both would ring.
        if (held[place.stop].crossing < 2 * sample)
            continue;
        // Along a line, only as many places as the table can tell apart.
        if (place.stop >= ownPlaces() && kept.some(other => isAlong(other.stop, place.stop, held) && between(other, place) < 0.7 * sample))
            continue;
        if (!place.ring || (!kept.some(other => other.stop === place.stop && between(other, place) < sample) && !places.some(other => !other.ring && other.stop !== place.stop && between(other, place) < near)))
            kept.push(place);
    }
    if (heldJumps()) {
        // Curves have no places of their stops' own. Those that come close are held as they are, and missed a little.
        const holds = kept.map(({ stop }) => {
            const hold = jumpShares(held[stop].turns).map(v => -v);
            for (const [stopOfMix, share] of mixOf(stop, held))
                hold[stopOfMix] += share;
            return hold;
        });
        return { size, origin, places: kept, holds, nearby: colorStops().map(() => []), near };
    }
    // 0 for places too far apart to matter to each other, to 1 for the same place, and level there: two places all but
    // together, held to values any further apart, would hold the shares to a slope.
    const nearness = apart => Math.max(0, 1 - (apart / near) ** 2) ** 2;
    const holds = kept.map(place => {
        const hold = colorStops().map(() => 0);
        for (const [stop, share] of mixOf(place.stop, held))
            hold[stop] = share;
        // Places on one line go from each stop's share to the next's as they are.
        for (const other of kept) {
            if (other.stop === place.stop || isAlong(other.stop, place.stop, held) || (!place.ring && other.ring))
                continue;
            for (const [stop, share] of mixOf(other.stop, held))
                hold[stop] = Math.max(hold[stop], share * nearness(between(place, other)));
        }
        const total = hold.reduce((a, b) => a + b, 0);
        return hold.map(v => v / total);
    });
    // For each stop, the ones near it: where, how far, and how much of its share is brought to 0 there. That's all of
    // it but for the last of the way out, so that nothing jumps as a stop goes.
    const points = kept.filter(place => !place.ring && place.stop < colorStops().length);
    const nearby = colorStops().map((_, i) => points.filter(place => place.stop !== i).map(({ position }) => {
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
        const { size, places, holds, nearby, near } = box, count = colorStops().length;
        const curves = heldJumps(), points = curves ? colorStops().map(stop => stop.p) : places.filter(place => !place.ring && place.stop < count).map(place => place.position);
        const between = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        const last = boundedSolve?.count === count && boundedSolve.N === N && points.every((point, i) => between(point, boundedSolve.points[i]) < near) ? boundedSolve : null;
        // Where two stops are all but one, how their shares differ away from them is the last thing a solve gets
        // right, and it's next to nothing: so what's gone on from has their shares evened out, by how near they are.
        const even = points.map((a, i) => points.map((b, j) => curves ? Number(i === j) : Math.max(0, 1 - (between(a, b) / near) ** 2) ** 8));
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
        const setUpFor = pull => withinSetUp({ size, tension, places: places.map(place => place.position) }, N, pull, curves ? BOUNDED_CURVE_GIVE : BOUNDED_GIVE);
        // What the jumps add to each share at the table's samples.
        let jumps = null;
        if (curves) {
            jumps = points.map(() => new Float64Array(N * N));
            for (let c = 0; c < N * N; ++c) {
                const at = [(Math.floor(c / N) + 0.5) / N * size[0] - box.origin[0], (c % N + 0.5) / N * size[1] - box.origin[1]];
                jumpShares(curves.map(curve => curveTurn(curve, at))).forEach((v, k) => jumps[k][c] = v);
            }
        }
        boundedSolve = {
            key, N, count, size, holds, nearby, jumps,
            points, setUpFor, setUp: setUpFor(BOUNDED_FIRST_PULL),
            cut: last ? goOn(last.cut) : points.map((_, k) => jumps ? jumps[k].map(v => 1 / count - v) : new Float64Array(N * N).fill(1 / count)),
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
    const curves = heldJumps(), turns = curves && jumpShares(curves.map(curve => curveTurn(curve, p.map((v, axis) => v * boxScale()[axis]))));
    const shares = colorStops().map(() => 0);
    for (let group = 0; group < groups; ++group) {
        tableColor(tables.subarray(group * N * N * 4, (group + 1) * N * N * 4), N, N, at).forEach((share, k) => {
            const i = group * 4 + k;
            if (i < count)
                shares[i] = Math.max(0, share + (turns ? turns[i] : 0) - BOUNDED_NONE) * nearShare(nearby[i], place) * stopPull(colorStops()[i]);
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
        ${TWO_SIDED_LINES ? `var held = seriesGroup(at, group);
        for (var side = 0u; side < 2u; side++) {
            let curve = group * 2u + side;
            if (curve < u32(jumps.curves)) {
                let turn = curveTurn(curve, seriesPoint(at)) * jumpItem(2u + 4u * curve).w;
                held[side * 2u] += turn;
                held[side * 2u + 1u] -= turn;
            }
        }` : "let held = seriesGroup(at, group);"}
        let shares = max(held - ${BOUNDED_NONE}, vec4f(0.0));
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
    const series = { cosines: N, cut: N, groups, revision, territory, size, nearby, stops: colorStops().map((stop, i) => [stopPull(stop), ...colors[i]]) };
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
function averageCenters(colors, model = "average", stops = null) {
    const [sx, sy] = boxScale();
    const centers = [], pulls = [], own = [], ends = [], jumps = heldJumps();
    (model === "standin" ? fewerPlaces() : heldPlaces()).forEach((stop, i) => {
        if (!stop)
            return;
        const position = [stop.p[0] * sx, stop.p[1] * sy];
        const existing = centers.findIndex(center => center[0] === position[0] && center[1] === position[1]);
        if (existing >= 0) {
            for (const list of [centers, pulls, own, ends])
                list.splice(existing, 1);
        }
        // A curve's sides are mixed where they're seen from, so its places' colors are what a weak one gives way to.
        centers.push([...position, ...(jumps ? [0, 1, 2, 3].map(k => (stop.without ?? []).reduce((sum, [from, share]) => sum + share * stops[from][k], 0)) : colors[i])]);
        pulls.push(placePull(stop, model));
        own.push(i);
        ends.push(stop);
    });
    return { ...(jumps ? { jumps: packedJumps(stops, ends), curves: jumps.length } : {}), model, boxScale: [sx, sy], power: model === "average" ? state.power : 0, options: mixOptions(model), centers, pulls, own };
}

// The places the balanced average takes, null for those it leaves out. Its work at a pixel goes up faster than the square
// of how many there are, and places near each other count as about one, so along lines it makes do with fewer: about
// STAND_IN_PLACES in all, or at least 8 between stops, spread evenly. What a place left out counts for goes to the
// nearest on its line.
const STAND_IN_PLACES = 24;
function fewerPlaces() {
    if (heldJumps())
        return fewerOnCurves();
    const all = heldPlaces(), [sx, sy] = boxScale(), stops = colorStops().length, between = all.length - stops, room = Math.max(STAND_IN_PLACES - stops, 8);
    if (between <= room)
        return all;
    const kept = new Set(Array.from({ length: room }, (_, k) => stops + Math.floor((k + 0.5) * between / room)));
    const places = all.map((place, i) => i < stops || kept.has(i) ? { ...place } : null);
    all.forEach((place, i) => {
        if (places[i])
            return;
        const apart = other => Math.hypot((other.p[0] - place.p[0]) * sx, (other.p[1] - place.p[1]) * sy);
        places.filter(other => other && other.group === place.group).reduce((best, other) => apart(other) < apart(best) ? other : best).count += place.count;
    });
    return places;
}

// The same for curves with two sides: about STAND_IN_ON_CURVES in all, and at least 4 on each curve, spread evenly along it.
// With 40, the colors beside a curve were muddy between its places.
const STAND_IN_ON_CURVES = 72;

function fewerOnCurves() {
    const all = heldPlaces(), places = all.map(() => null);
    heldJumps().forEach((_, curve) => {
        const own = all.map((_, i) => i).filter(i => all[i].group === curve);
        const room = Math.min(own.length, Math.max(4, Math.round(own.length * STAND_IN_ON_CURVES / all.length)));
        for (let k = 0; k < room; ++k) {
            const some = own.slice(Math.round(k * own.length / room), Math.round((k + 1) * own.length / room)), kept = some[some.length >> 1];
            const { from } = all[some[0]], { to } = all[some.at(-1)];
            places[kept] = { ...all[kept], count: some.reduce((sum, i) => sum + all[i].count, 0), reach: [(to[0] - from[0]) / 2, (to[1] - from[1]) / 2] };
        }
    });
    return places;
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

// What a stop's weight is times in the balanced average. A stop is stopped by the others around it there, so at 1 a weight
// did little: at -4 a stop in the middle of four kept 13% of the box, and at 4 it had 43%.
const STAND_IN_WEIGHT = 3;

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
const stopPull = (stop, scale = 1) => 2 ** clamp(scale * (stop.weight ?? 0), -40, 40);

// What multiplies a place's nearness: its stop's pull, and for one that counts for more or less than a stop, that taken
// to one over the power the nearness is taken to, so that it's what multiplies the place's share. How finely a line is
// cut into places then doesn't change how much the line counts for.
const placePull = (place, model) => stopPull(place, model === "standin" ? STAND_IN_WEIGHT : 1)
    * (place.count ?? 1) ** (1 / (model === "average" ? state.power : model === "shadowed" ? state.shadowSharpness : STAND_IN_POWER));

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
const standInShader = (uniforms, centers, apart, { most, territory, stops, curves, standReach, standBlend }) => {
    const together = Math.min(most, 32);
    return `
const standInReach = ${standReach.toFixed(4)};
fn averageColor(p: vec2f) -> vec4f {
    setSides(p);
    let count = ${uniforms}.count;
    // The log of each stop's distance, and of the nearest's, which every length is taken over.
    var far: array<f32, ${most}>;
    var near = 1e9;
    for (var i = 0u; i < count; i++) {
        let offset = p - ${centers}[i].position;
        let square = dot(offset, offset);
        if (square <= 1e-12) {
            return centerColor(i);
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
    ${territory ? territoryOf(centers, "count", territory, stops, curves) : ""}
    var color = vec4f(0.0);
    for (var i = 0u; i < count; i++) {
        color += centerColor(i) * shares[i];
    }
    return color;
}
`;
};

// In place of the mix, the territory a point is in, from the centers' `shares`, which don't have to add up to 1. Those
// are made the stops' first, of which there are `stops`, by the stops each center's color is from: packedMix(). The
// stops' own colors are after the centers.
const territoryOf = (centers, count, kind, stops, curves) => `
    var each: array<f32, ${stops}>;
    var sum = 0.0;
    for (var i = 0u; i < ${count}; i++) {
        ${curves ? `let curve = u32(jumpItem(u32(jumps.firstCenter) + i).x);
        each[2u * curve] += shares[i] * sides[curve];
        each[2u * curve + 1u] += shares[i] * (1.0 - sides[curve]);` : `let stops = ${centers}[i].stops;
        let second = f32(stops >> 24u) / 255.0;
        each[stops & 0xfffu] += shares[i] * (1.0 - second);
        each[(stops >> 12u) & 0xfffu] += shares[i] * second;`}
        sum += shares[i];
    }
    var first = 0u;
    var largest = vec2f(0.0);
    for (var i = 0u; i < ${stops}u; i++) {
        if (each[i] > largest.x) {
            largest = vec2f(each[i], largest.x);
            first = i;
        } else {
            largest.y = max(largest.y, each[i]);
        }
    }
    return territoryColor(${centers}[${count} + first].color, largest / sum, ${kind}u);
`;

// With jumps, an average's centers are places on curves with a color on each side. setSides() works out how much of each
// curve is its left color as seen from a point: a half and its turn, less what the turn is on the curve itself, averaged
// over its places by how near they are. centerColor() is then a center's color, and centerOffset() the way to the
// nearest of its stretch of the curve, so that a row of places is a line and not dots. standIn's lengths are between
// places, so it goes by those.
const centerShader = (centers, { curves }) => curves ? `
var<private> sides: array<f32, ${curves}>;
fn setSides(p: vec2f) {
    var off: array<vec2f, ${curves}>;
    for (var i = 0u; i < u32(jumps.places); i++) {
        let place = jumpItem(u32(jumps.firstPlace) + i);
        let square = max(dot(place.xy - p, place.xy - p), 1e-10);
        let near = 1.0 / (square * sqrt(square));
        off[u32(place.w)] += near * vec2f(place.z, 1.0);
    }
    for (var curve = 0u; curve < ${curves}u; curve++) {
        sides[curve] = saturate(0.5 + curveTurn(curve, p) - off[curve].x / max(off[curve].y, 1e-20));
    }
}
fn centerColor(i: u32) -> vec4f {
    let extra = jumpItem(u32(jumps.firstCenter) + i);
    let head = 2u + 4u * u32(extra.x);
    return ${centers}[i].color + extra.y * mix(jumpItem(head + 3u), jumpItem(head + 2u), sides[u32(extra.x)]);
}
fn centerOffset(i: u32, p: vec2f) -> vec2f {
    let reach = jumpItem(u32(jumps.firstCenter) + i).zw;
    let offset = ${centers}[i].position - p;
    return offset - reach * clamp(dot(offset, reach) / max(dot(reach, reach), 1e-20), -1.0, 1.0);
}
` : `
fn setSides(p: vec2f) {}
fn centerColor(i: u32) -> vec4f {
    return ${centers}[i].color;
}
fn centerOffset(i: u32, p: vec2f) -> vec2f {
    return ${centers}[i].position - p;
}
`;

// The one or two stops a place's color is from, 12 bits each, and how much of the second, in 8.
function packedMix(place) {
    const [[first], [second, share] = [first, 0]] = mixOf(place);
    return (first | second << 12 | Math.round(share * 255) << 24) >>> 0;
}

// The average's color at a point in units of the box's shorter side. `uniforms` and `centers` name a shader's own.
// Each direction is taken with its opposite: a stop is on one side or the other.
const averageShader = (uniforms, centers, { most, territory, stops, curves, shadowSharpness = SHADOW_SHARPNESS, shadowFalloff = SHADOW_FALLOFF, shadowDirections = SHADOW_DIRECTIONS }) => `
const shadowDirections = array<vec2f, ${shadowDirections / 2}>(${Array.from({ length: shadowDirections / 2 }, (_, d) => 2 * Math.PI * (d + 0.5) / shadowDirections).map(angle => `vec2f(${Math.cos(angle).toFixed(8)}, ${Math.sin(angle).toFixed(8)})`).join(", ")});

fn averageColor(p: vec2f) -> vec4f {
    setSides(p);
    var nearest = 0.0;
    for (var i = 0u; i < ${uniforms}.count; i++) {
        let offset = centerOffset(i, p);
        let square = dot(offset, offset);
        if (square <= 1e-12) {
            return centerColor(i);
        }
        nearest = max(nearest, ${centers}[i].pull * inverseSqrt(square));
    }
    var color = vec4f(0.0);
    var total = 0.0;
    ${territory ? `var shares: array<f32, ${most}>;` : ""}
    if (${uniforms}.power > 0.0) {
        for (var i = 0u; i < ${uniforms}.count; i++) {
            let offset = centerOffset(i, p);
            let share = pow(${centers}[i].pull * inverseSqrt(dot(offset, offset)) / nearest, ${uniforms}.power);
            color += centerColor(i) * share;
            total += share;
            ${territory ? "shares[i] = share;" : ""}
        }
        ${territory ? territoryOf(centers, `${uniforms}.count`, territory, stops, curves) : "return color / total;"}
    }
    for (var d = 0u; d < ${shadowDirections / 2}u; d++) {
        let direction = shadowDirections[d];
        var ahead = vec4f(0.0);
        var behind = vec4f(0.0);
        var sums = vec2f(0.0);
        ${territory ? `var sides: array<vec2f, ${most}>;` : ""}
        for (var i = 0u; i < ${uniforms}.count; i++) {
            let offset = centerOffset(i, p);
            let near = dot(offset, direction) / dot(offset, offset) * (${centers}[i].pull / nearest);
            var share = near;
            ${"share *= share; ".repeat(Math.log2(shadowSharpness))}
            let side = select(vec2f(0.0, share), vec2f(share, 0.0), near > 0.0);
            ahead += centerColor(i) * side.x;
            behind += centerColor(i) * side.y;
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
    ${territory ? territoryOf(centers, `${uniforms}.count`, territory, stops, curves) : "return color / total;"}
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
    stops: u32,
    color: vec4f,
}
@group(0) @binding(0) var<uniform> average: Average;
@group(0) @binding(1) var<storage, read> averageCenters: array<AverageCenter>;
@group(0) @binding(2) var averageOut: texture_storage_2d<rgba32float, write>;
${kind.standIn ? "@group(0) @binding(3) var<storage, read> averageApart: array<f32>;" : ""}
${jumpShader(4)}${centerShader("averageCenters", kind)}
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
    stops: u32,
    color: vec4f,
}
@group(0) @binding(30) var<uniform> averagePixel: AveragePixel;
@group(0) @binding(31) var<storage, read> averagePixelCenters: array<AveragePixelCenter>;
${kind.standIn ? "@group(0) @binding(32) var<storage, read> averagePixelApart: array<f32>;" : ""}
${jumpShader(33)}${centerShader("averagePixelCenters", kind)}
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
    pipelinesFor({ model, options, centers, territory, stops, curves = 0 }) {
        const standIn = model === "standin";
        const kind = { standIn, territory, curves, stops: territory ? stops.length : 0, most: standIn || territory ? Math.max(4, 2 ** Math.ceil(Math.log2(Math.max(1, centers.length)))) : 0, ...options };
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
            ...bindJumps(this, 33),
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
            // A center is its position, its pull and its stops, then its color. For territories the stops' follow.
            const { stops = [], own } = gradient.average;
            const packed = new Float32Array(Math.max(1, centers.length + stops.length) * 8), packedStops = new Uint32Array(packed.buffer);
            centers.forEach(([x, y, ...color], i) => packed.set([x, y, pulls[i], 0, ...color], i * 8));
            own.forEach((place, i) => packedStops[i * 8 + 3] = packedMix(place));
            stops.forEach((color, i) => packed.set(color, (centers.length + i) * 8 + 4));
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
                    ...bindJumps(this, 4),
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
        return { ...series, cosines, cut: cosines, weights: series.weights.map((weight, i) => stopOf(series.stops[i]) === selection ? weight : [0, 0, 0, 0]) };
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
        const bounded = withinSeries(series, stopColors(), modelColors("series"), true);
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
function pointGradient(model, part = false) {
    const influence = part === true, territory = part === "picture" ? territoryKind() : 0;
    // For the influence, the selected stop is 1 and the others 0, in srgb-linear.
    const own = influence ? colorStops().map((_, i) => [...Array(3).fill(isChosen(i) ? 1 : 0), 1]) : stopColors(), colors = mixesByShares(model) ? heldColors(own) : modelColors(model, own);
    const average = isAverage(model) ? averageCenters(colors, model, own) : null;
    const formula = isSpline(model) || model === "series" || mixesByShares(model);
    const points = [];
    heldPlaces().forEach((stop, i) => points.push(...colors[i], ...(model === "series" || model === "bounded" ? seriesPoint(stop) : stop.p), formula ? 0 : spreadRadius(stop), 0));
    const middle = [0, 1, 2, 3].map(k => colors.length ? colors.reduce((sum, c) => sum + c[k], 0) / colors.length : 0);
    // Weights: for the sheets a shift, and for the harmonic grid what each stop's share is multiplied by. The views of
    // one stop's part in a sheet, but for its influence, show it as it is.
    const shift = !influence || state.view === "influence" ? weightShift(model) : null;
    const weighs = model === "harmonic" && heldPlaces().some(stop => stop.weight);
    // The series is a sum taken along rows and columns, which a shift bends, so with weights it's drawn from the grid.
    const perPixel = !influence && state.splineDrawing === "pixel" && !(shift && model === "series");
    // The whole gradient is kept to the stops' colors, if it's kept at all: not a part of it, nor one number.
    const limit = !influence && (state.limit === "clamp" || state.limit === "ease") && colors.length && !showsPart(model) ? stopLimits(heldJumps() ? own : colors) : null;
    return {
        space: influence ? spaceIndex("srgb-linear") : spaceIndex(state.space), resolution: solveResolution(), model,
        isEmpty: !points.length, average: middle, points, segments: [], lines: [], hasTwoSidedLines: false,
        isOpaque: own.every(c => c[3] >= 1),
        ...(heldJumps() ? { jumps: average?.jumps ?? packedJumps(own) } : {}),
        ...(shift ? { shift: { ...shift, colors: heldColors(own) } } : {}),
        ...(weighs ? { pulls: heldPlaces().map(stop => 2 ** clamp(stop.weight ?? 0, -HARMONIC_MOST, HARMONIC_MOST)) } : {}),
        ...(isSpline(model) ? { spline: rendererSpline(colors, influence, model), perPixel, limit: model === "spline" ? limit : null } : {}),
        ...(isAverage(model) ? { average: { ...average, territory, ...(territory ? { stops: own } : {}) }, perPixel: perPixel && (model !== "standin" || fewerPlaces().filter(place => place).length <= STAND_IN_MOST_AT_PIXELS) } : {}),
        ...(model === "bounded" && points.length ? {
            series: rendererShares(own, territory), perPixel, seriesGrid: seriesPart(...viewWindow()), shown: seriesPart(0, 0, 1, 1),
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

// A model's name in made-up CSS, with its settings. The series' tension is made up too: a number after the model.
function modelCSS(model) {
    return ({ series: "biharmonic", definition: "bounded-spline", standin: "balanced" }[model] ?? model) + (takesDiscs(model) && state.tension ? ` tension ${state.tension}${model === "spline" && state.tensionIn === "nearest" ? " nearest" : state.tensionIn !== "box" ? " stops" : ""}` : "")
        // The series is solved within the stops' colors component by component either way.
        + (model === "spline" || model === "series" ? { none: "", clamp: " clamped", ease: " eased", within: " within", hull: model === "spline" ? " within-hull" : " within" }[state.limit] : "")
        + ((model === "series" || model === "bounded") && state.outside === "grow" ? " grow" : "");
}

// The models in which a stop can hold a disc, as points around it.
const takesDiscs = model => model === "series" || model === "spline" || model === "bounded";

// The models solved on the grid.
const usesGrid = model => model === "biharmonic" || model === "harmonic";
