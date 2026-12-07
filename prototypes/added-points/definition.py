#!/usr/bin/env python3
"""docs/freeform.md, measured as it's written: the spline in tension with its tension in the box's shorter side,
kept within the hull of the stops' colors in all four components. The solve is the freeform editor's own, taken out
of editor.js, so what's measured is what the editor draws.

Takes the presets from ../tension-spline/each.py, and runs in JavaScriptCore's shell:
python3 prototypes/added-points/definition.py
python3 prototypes/added-points/definition.py --room 3    measure 3 alone, with five times the rounds and holds
python3 prototypes/added-points/definition.py --tolerance 0.0005 [--grid 64]
                                                          measures 3 and 4 at a tension of 1, held to that tolerance
                                                          and at that grid, with five times the rounds and holds
"""

import json
import os
import re
import subprocess
import sys
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
each = open(os.path.join(here, "..", "tension-spline", "each.py")).read()
added = open(os.path.join(here, "added.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
fixed = added[added.index('ADDED = r"""') + len('ADDED = r"""'):added.index('"""\n\nMEASURES')]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])


def function(name):
    start = source.index("\nfunction " + name + "(")
    return source[start:source.index("\n}\n", start) + 3]


def constant(name):
    found = re.search(r"^const " + name + r"\b.*$", source, re.M)
    return found.group(0) + "\n"


editor = "".join(constant(name) for name in ["EULER_GAMMA", "radialBasis", "splineBasis", "WITHIN_SPLINE_GRID"]) \
    + "".join(function(name) for name in ["tenseBasis", "solveLinear", "solveColumns", "colorHull", "lookedAt", "heldPoints", "heldInHull"])

MEASURES = r"""
// A gradient: `how` is "free" for the spline as it is, "range" for each component in its range, "hull" for the hull.
// Lengths are in the box's shorter side, as S, W and H are, and so is the tension.
function gradient(S,C,W,H,tau,how,region,n){
  const points=S.map((p,i)=>({position:p,color:C[i],stop:i,ring:false,tension:tau}));
  const terms=tau?[[1,0,0]]:[[1,0,0],[0,1,0],[0,0,1]],term=(k,[x,y])=>terms[k][0]+terms[k][1]*x+terms[k][2]*y;
  let centers=S,solution=null,held=null;
  if(how!=="free"){held=(how==="hull"?heldInHull:heldPoints)(points,terms,term,tau,region||[0,0,W,H],1/(n||32));
    if(held){centers=S.concat(held.positions);solution=held.solution;}}
  if(!solution){const size=S.length+terms.length,matrix=new Float64Array(size*size),values=Array.from({length:size},(_,i)=>i<S.length?C[i].slice():[0,0,0,0]);
    for(let i=0;i<S.length;++i){for(let j=0;j<S.length;++j)matrix[i*size+j]=splineBasis((S[i][0]-S[j][0])**2+(S[i][1]-S[j][1])**2,tau);
      for(let t=0;t<terms.length;++t)matrix[i*size+S.length+t]=matrix[(S.length+t)*size+i]=term(t,S[i]);}
    solution=solveLinear(matrix,values,size);if(!solution)return null;}
  return {held,at:(x,y)=>{const v=[0,0,0,0];
    for(let i=0;i<centers.length;++i){const g=splineBasis((x-centers[i][0])**2+(y-centers[i][1])**2,tau),w=solution[i];for(let k=0;k<4;++k)v[k]+=w[k]*g;}
    for(let t=0;t<terms.length;++t){const g=term(t,[x,y]),w=solution[centers.length+t];for(let k=0;k<4;++k)v[k]+=w[k]*g;}return v;}};}
const far=(a,b)=>{let most=0;for(let i=0;i<a.length;++i)for(let k=0;k<4;++k)most=Math.max(most,Math.abs(a[i][k]-b[i][k]));return most;};
const beyond=(C,vals)=>{const {faces}=colorHull(C);let most=0;for(const c of vals)for(const g of faces)most=Math.max(most,g.normal[0]*c[0]+g.normal[1]*c[1]+g.normal[2]*c[2]+g.normal[3]*c[3]-g.offset);return most;};
const opaque=C=>C.map(c=>[...c,1]);
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
const TAUS=[1,2,3];

// 1. The presets.
print("The presets, the tension in the box's shorter side, within the hull: the hull's directions and faces; then for");
print("a tension of 1, 2 and 3: places held, holds, rounds, how far outside the hull between the places, milliseconds.");
for(const p of PRESETS){const {W,H,S}=box(p),C=opaque(box(p).C),hull=colorHull(C),cells=[p.name,hull.dimension+", "+hull.faces.length];
  for(const tau of TAUS){const t0=Date.now(),g=gradient(S,C,W,H,tau,"hull"),ms=Date.now()-t0;
    cells.push(g&&g.held?g.held.positions.length+", "+g.held.hull.holds+", "+g.held.rounds+(g.held.finished?"":" unfinished")+", "+f(beyond(C,sample(g.at,W,H,Math.round(96*W),Math.round(96*H))))+", "+ms:"none held");}
  print(cells.join(" | "));}
print("");

// 2. The box.
print("The box the hull is held in: how far the gradient in the box is from the one held in a box as much again each");
print("side, with no tension and with 1, 2 and 3.");
for(const p of PRESETS){const {W,H,S}=box(p),C=opaque(box(p).C),cells=[p.name];
  for(const tau of [0,...TAUS]){if(!tau&&line(S)){cells.push("");continue;}
    const a=gradient(S,C,W,H,tau,"hull"),b=gradient(S,C,W,H,tau,"hull",[-W,-H,2*W,2*H]);
    cells.push(a&&b?f(far(sample(a.at,W,H,45,30),sample(b.at,W,H,45,30)))+(b.held&&!b.held.finished?" unfinished":""):"no solve");}
  print(cells.join(" | "));}
print("");

// 3. A stop that agrees, opaque and then with alpha.
print("A stop added where the gradient already has its color: how far the gradient changes, in 1 of 2, 9 of 10 and");
print("at worst over 40 gradients of 3 to 10 scattered stops. Opaque colors, then colors with alpha, premultiplied.");
print("With alpha: how far a component is over its alpha at most, by component and within the hull.");
for(const alpha of [false,true])for(const tau of TAUS){const rows={range:[],hull:[]};let over={range:0,hull:0},holds=0,ms=0,unfinished=0,faces=0;seed=4242;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const colors=alpha?C.map(c=>{const a=rand();return [c[0]*a,c[1]*a,c[2]*a,a];}):opaque(C);
    for(const how of ["range","hull"]){const t0=Date.now(),a=gradient(S,colors,W,H,tau,how);if(!a)continue;
      if(how==="hull"){ms=Math.max(ms,Date.now()-t0);if(a.held){holds=Math.max(holds,a.held.hull.holds);faces=Math.max(faces,a.held.hull.faces);if(!a.held.finished)++unfinished;}}
      const sa=sample(a.at,W,H,30,20);for(const c of sa)for(let k=0;k<3;++k)over[how]=Math.max(over[how],c[k]-c[3]);
      const b=gradient(S.concat([place]),colors.concat([a.at(...place)]),W,H,tau,how);if(b)rows[how].push(far(sa,sample(b.at,W,H,30,20)));}}
  print((alpha?"with alpha":"opaque")+", tension "+tau+": by component "+stats(rows.range)+" | within the hull "+stats(rows.hull)+" | faces at most "+faces+", holds at most "+holds+", milliseconds at most "+ms+", unfinished "+unfinished+(alpha?" | over alpha: by component "+f(over.range)+", within the hull "+f(over.hull):""));}
print("");

// 4. A stop dragged.
{const {W,H,S}=box(PRESETS.find(p=>p.name==="Six stops")),C=opaque(box(PRESETS.find(p=>p.name==="Six stops")).C),center=S[1].slice();
print("A stop dragged: \"Six stops\", its second stop round a circle of 0.08 in 240 steps. How far the gradient moves in");
print("a step, in 1 of 2 and at most; and the most a step moves it over the step before.");
for(const tau of TAUS)for(const how of ["free","range","hull"]){let last=null,before=0,jump=0;const steps=[];
  for(let n=0;n<=240;++n){const a=2*Math.PI*n/240,S2=S.map((q,i)=>i===1?[center[0]+0.08*Math.cos(a),center[1]+0.08*Math.sin(a)]:q),g=gradient(S2,C,W,H,tau,how),now=sample(g.at,W,H,30,20);
    if(last){const step=far(now,last);if(steps.length)jump=Math.max(jump,step-before);before=step;steps.push(step);}last=now;}
  steps.sort((a,b)=>a-b);print("tension "+tau+", "+(how==="free"?"no bounds":how==="range"?"by component":"within the hull")+": "+steps[steps.length>>1].toFixed(4)+", "+steps[steps.length-1].toFixed(4)+" | "+jump.toFixed(4));}}
"""

# With --room, the editor's limits on rounds and holds are five times what they are, and only the measure named runs.
tolerance = sys.argv[sys.argv.index("--tolerance") + 1] if "--tolerance" in sys.argv else None
grid = sys.argv[sys.argv.index("--grid") + 1] if "--grid" in sys.argv else "32"
if tolerance:
    for limit, more in [("WITHIN_SPLINE_ROUNDS = 200", "WITHIN_SPLINE_ROUNDS = 1000"), ("WITHIN_SPLINE_MOST = 240", "WITHIN_SPLINE_MOST = 1200"),
                        ("WITHIN_SPLINE_TOLERANCE = 0.002", "WITHIN_SPLINE_TOLERANCE = " + tolerance), ("const TAUS=[1,2,3];", "const TAUS=[1];"), ("1/(n||32)", "1/(n||" + grid + ")")]:
        assert (editor + MEASURES).count(limit) == 1, limit
        editor, MEASURES = editor.replace(limit, more), MEASURES.replace(limit, more)
    parts = re.split(r"(?m)^(?=// \d\. )", MEASURES)
    MEASURES = parts[0] + "".join(part for part in parts[1:] if part[3] in "34")
    print("Held to within " + tolerance + ", at a grid of " + grid + ":")
elif "--room" in sys.argv:
    for limit, more in [("WITHIN_SPLINE_ROUNDS = 200", "WITHIN_SPLINE_ROUNDS = 1000"), ("WITHIN_SPLINE_MOST = 240", "WITHIN_SPLINE_MOST = 1200")]:
        assert editor.count(limit) == 1
        editor = editor.replace(limit, more)
    parts = re.split(r"(?m)^(?=// \d\. )", MEASURES)
    MEASURES = parts[0] + "".join(part for part in parts[1:] if part.startswith("// " + sys.argv[sys.argv.index("--room") + 1] + ". "))

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const PRESETS = " + json.dumps(presets) + ";\n" + helpers + fixed + editor + MEASURES)
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    print(result.stdout[-20000:] if result.returncode else result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)
