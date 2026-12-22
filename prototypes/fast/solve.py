#!/usr/bin/env python3
"""How long the definition's solve and the biharmonic series' fit take in script, with the freeform editor's own
functions, and how far their gradients are from those of the editor at another commit. See README.md.

python3 prototypes/fast/solve.py                 times alone
python3 prototypes/fast/solve.py --against REV   and the same for the editor.js at REV, and how far apart they are
"""

import json
import os
import re
import subprocess
import sys
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..", "..")
path = os.path.join(root, "prototypes", "added-points", "definition.py")
scope = {"__file__": path}
definition = open(path).read()
exec(definition[:definition.index("# With --room")], scope)
EDITOR = "tools/freeform-gradient-editor/editor.js"


def functions(source):
    """Everything in an editor.js the solves need, as a script: whole functions and single-line constants."""
    names = ["tenseBasis", "solveLinear", "solveColumns", "colorHull", "lookedAt", "heldPoints", "heldInHull",
             "seriesSummed", "seriesOnce", "cosineCubes", "pullAcross", "seriesPull", "seriesTable", "tableColor"]
    constants = ["EULER_GAMMA", "radialBasis", "splineBasis", "WITHIN_SPLINE_GRID", "SERIES_TERMS", "seriesQuartic",
                 "seriesOnce", "tenseSummed", "tenseQuartic"]
    script = ""
    for name in constants:
        found = re.search(r"^const " + name + r"\b.*;$", source, re.M)
        script += found.group(0) + "\n" if found else ""
    script += source[source.index("const CUBES"):source.index("\n});\n", source.index("const CUBES")) + 5] if "const CUBES" in source else ""
    for name in names:
        start = source.find("\nfunction " + name + "(")
        if start >= 0:
            script += source[start:source.index("\n}\n", start) + 3]
    return script


shared = scope["MEASURES"][:scope["MEASURES"].index("// 1. The presets.")]
MAKE = r"""
function series(S,C,W,H){const n=S.length,M=new Float64Array((n+1)**2),v=C.map(c=>c.slice()).concat([[0,0,0,0]]);
  for(let i=0;i<n;++i){for(let j=i;j<n;++j)M[i*(n+1)+j]=M[j*(n+1)+i]=seriesPull(W,H,S[i],S[j]);M[i*(n+1)+n]=M[n*(n+1)+i]=1;}
  const s=solveLinear(M,v,n+1);return seriesTable({size:[W,H],places:S,weights:s.slice(0,n),constant:s[n],tension:0},64);}
"""

MEASURE = r"""
const cases=PRESETS.map(p=>{const {W,H,S}=box(p);return {name:p.name,W,H,S:S.map(p=>[Math.min(Math.max(p[0],0),W),Math.min(Math.max(p[1],0),H)]),C:opaque(box(p).C)};});
seed=77;for(const n of [8,16,32]){const W=1.5,H=1,S=[],C=[];while(S.length<n){const p=[rand()*W,rand()];if(S.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>.04))S.push(p);}
  for(let i=0;i<n;++i){const a=n===8?1:rand()<.5?1:rand();C.push([rand()*a,rand()*a,rand()*a,a]);}cases.push({name:n+" at random"+(n>8?", with alpha":""),W,H,S,C});}
const time=(run,most)=>{const first=preciseTime(),result=run(),cold=(preciseTime()-first)*1e3,each=[],start=preciseTime();do{const t=preciseTime();run();each.push((preciseTime()-t)*1e3);}while((preciseTime()-start)*1e3<most);return [cold,Math.min(...each),result];};
const sets=[["now",now]].concat(typeof before==="undefined"?[]:[["before",before]]),kept={};
for(const [label,run] of sets)for(const c of cases){const [cold,warm,g]=time(()=>run.gradient(c.S,c.C,c.W,c.H,1,"hull"),250),[seriesCold,seriesWarm,table]=time(()=>run.series(c.S,c.C,c.W,c.H),60);
  const view=[];for(let i=0;i<30;++i)for(let j=0;j<20;++j)view.push(g.at((i+.5)/30*c.W,(j+.5)/20*c.H));
  kept[label+c.name]=[view,table];const other=kept["now"+c.name];let off=0,tableOff=0;if(label!=="now"){off=far(view,other[0]);for(let i=0;i<table.length;++i)tableOff=Math.max(tableOff,Math.abs(table[i]-other[1][i]));}
  print("| "+[label,c.name,g.held?g.held.hull.holds:0,g.held?g.held.rounds:0,g.held&&!g.held.finished?"no":"yes",cold.toFixed(1),warm.toFixed(2),seriesCold.toFixed(1),seriesWarm.toFixed(2),label==="now"?"":off.toExponential(1),label==="now"?"":tableOff.toExponential(1)].join(" | ")+" |");}
"""

makers = shared[shared.index("function gradient("):shared.index("const far=")]
rest = shared[:shared.index("function gradient(")] + shared[shared.index("const far="):]
sources = {"now": open(os.path.join(root, EDITOR)).read()}
if "--against" in sys.argv:
    revision = sys.argv[sys.argv.index("--against") + 1]
    sources["before"] = subprocess.run(["git", "-C", root, "show", f"{revision}:{EDITOR}"], capture_output=True, text=True, check=True).stdout
script = "const PRESETS = " + json.dumps(scope["presets"]) + ";\n" + scope["helpers"] + scope["fixed"]
hull = "const {colorHull}=now;\n"
for label, source in sources.items():
    script += f"const {label}=(()=>{{{functions(source)}{makers}{MAKE}return {{gradient,series,colorHull}};}})();\n"
script += hull + rest + MEASURE
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as file:
    file.write(script)
try:
    print("| | Stops | Holds | Rounds | Finished | Definition, first ms | at best | Series, first ms | at best | Apart | Series apart |")
    print("|---|---|---|---|---|---|---|---|---|---|---|")
    result = subprocess.run([scope["jsc"], file.name], capture_output=True, text=True)
    print(result.stdout, end="")
    if result.returncode:
        sys.exit(result.stderr[-2000:] + result.stdout[-500:])
finally:
    os.unlink(file.name)
