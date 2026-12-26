// MARK: - The models' settings

// What a link says of the models' settings, made sound.
function acceptsModels(data) {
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
}

// The models' settings as they are, or as they start.
const modelsState = () => ({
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
});
