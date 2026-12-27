# The diffusion gradient editor's presets as flat pieces, by running its own code in JavaScriptCore's shell.
import json
import os
import subprocess
import tempfile

root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
JSC = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"


def presets():
    with open(os.path.join(root, "tools/diffusion-gradient-editor/editor.js")) as file:
        source = file.read()
    first, last = source.index("let state = null;"), source.index("// MARK: - Places along the curves")
    script = """const EXTRA = {}, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function boxScale() {
    const shorter = Math.min(state.width, state.height);
    return [state.width / shorter, state.height / shorter];
}
""" + source[first:last] + """
print(JSON.stringify(PRESETS.map(({ name, state: own }) => {
    state = own;
    return { name, width: own.width, height: own.height, curves: own.curves.map(curve => {
        const flat = pieces(curve), [left, right] = sideColors(curve, flat);
        return { flat, left, right, closed: !!curve.closed, blur: curve.blur ?? 0, strength: curve.strength ?? 100 };
    }) };
})));"""
    with tempfile.NamedTemporaryFile("w", suffix=".js") as file:
        file.write(script)
        file.flush()
        return json.loads(subprocess.run([JSC, file.name], capture_output=True, text=True, check=True).stdout)
