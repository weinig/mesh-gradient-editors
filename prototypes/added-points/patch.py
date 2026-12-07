#!/usr/bin/env python3
"""Why a dragged stop moves the gradient within the hull in steps, and what holds it more steadily. hull.py's solve,
with its parts switched off one at a time.

python3 prototypes/added-points/patch.py            where the steps come from
python3 prototypes/added-points/patch.py --rest     the grid and a stop that agrees, the same ways
python3 prototypes/added-points/patch.py --where    where in the box a finer grid changes the gradient
python3 prototypes/added-points/patch.py --stops    the slope at the stops, and stops as discs
python3 prototypes/added-points/patch.py --core     rings of places closing in on each stop
python3 prototypes/added-points/patch.py --parts    the same places, component by component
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
hull = open(os.path.join(here, "hull.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
fixed = added[added.index('ADDED = r"""') + len('ADDED = r"""'):added.index('"""\n\nMEASURES')]
within = hull[hull.index('HULL = r"""') + len('HULL = r"""'):hull.index('"""\n\nMEASURES')]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

DRAG = r"""
const six=PRESETS.find(p=>p.name==="Six stops"),{W,H,S,C}=box(six),center=S[1].slice();
// The second stop round a circle of 0.08 in 240 steps: each step's size, and for the largest what changed.
function drag(label,o,which=1,radius=0.08,count=240){
  let last=null;const steps=[];const mid=S[which].slice();
  for(let n=0;n<=count;++n){const a=2*Math.PI*n/count,at=[mid[0]+radius*Math.cos(a),mid[1]+radius*Math.sin(a)],S2=S.map((q,i)=>i===which?at:q),g=fitHull(S2,C,W,H,o);
    if(!g){print(label+": no solve at "+n);return;}
    const now={s:sample(g.at,W,H,45,30),holds:new Map(g.keys.map(k=>[g.places[k/g.F|0].map(v=>v.toFixed(5)).join(",")+":"+k%g.F,[g.places[k/g.F|0],(k/g.F|0)>=g.cells]])),at,done:g.done};
    if(last){let most=0,where=0;for(let i=0;i<now.s.length;++i)for(let k=0;k<3;++k){const d=Math.abs(now.s[i][k]-last.s[i][k]);if(d>most){most=d;where=i;}}
      const changed=[...now.holds].filter(e=>!last.holds.has(e[0])).concat([...last.holds].filter(e=>!now.holds.has(e[0])));
      const spot=[((where/30|0)+.5)/45*W,(where%30+.5)/30*H];
      steps.push({n,most,changed:changed.length,rings:changed.filter(e=>e[1][1]).length,near:changed.length?Math.min(...changed.map(e=>Math.hypot(e[1][0][0]-at[0],e[1][0][1]-at[1]))):-1,spot:Math.hypot(spot[0]-at[0],spot[1]-at[1]),holds:now.holds.size,done:now.done});}
    last=now;}
  const by=steps.slice().sort((a,b)=>b.most-a.most),quiet=steps.filter(s=>!s.changed);
  print(label+": largest step "+by[0].most.toFixed(4)+", in 1 of 2 "+by[by.length>>1].most.toFixed(4)+"; holds "+Math.min(...steps.map(s=>s.holds))+" to "+Math.max(...steps.map(s=>s.holds))+"; steps with no hold changed "+quiet.length+", the largest of them "+(quiet.length?Math.max(...quiet.map(s=>s.most)).toFixed(4):"none")+(steps.every(s=>s.done)?"":"; some unfinished"));
  for(const s of by.slice(0,4))print("    step "+s.n+": "+s.most.toFixed(4)+", "+s.changed+" holds changed, "+s.rings+" of them a ring's, the nearest "+s.near.toFixed(3)+" from the stop; the gradient moved most "+s.spot.toFixed(3)+" from it");
  return by[0].most;}
const base={tau:1,n:32,tol:0.0005,rounds:1000};
print("\"Six stops\", its second stop round a circle of 0.08 in 240 steps, a tension of 1 in the box, within 0.0005.");
drag("no bounds",{...base,tol:1e9,near:false});
drag("as it is: rings, and the grid's places beside a stop left out",{...base,near:true});
drag("no rings",{...base,near:false});
drag("rings, no place left out",{...base,near:true,taken:false});
drag("neither",{...base,near:false,taken:false});
drag("neither, within 0.00005",{...base,near:false,taken:false,tol:0.00005});
drag("neither, a grid of 64",{...base,near:false,taken:false,n:64});
"""

# The grid and the stop that agrees, with the same parts switched off.
REST = r"""
const WAYS=[["as it is",{near:true}],["no place left out",{near:true,taken:false}],["no place left out, no rings",{near:false,taken:false}]];
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
print("By the grid, a tension of 1 in the box, within 0.0005: how far the gradient at 16 is from the one at 32, at 32");
print("from 64, and at 64 from 128; then how far outside the hull the one at 32 is between its places.");
for(const name of ["Four stops","Six stops","Two stops close together","Stops in one corner","Scattered sunset"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));
  for(const [label,more] of WAYS){const g=[16,32,64,128].map(n=>fitHull(S,C,W,H,{tau:1,n,tol:0.0005,rounds:1000,...more})),s=g.map(x=>x?sample(x.at,W,H,45,30):null);
    print([name,label,...[0,1,2].map(i=>s[i]&&s[i+1]?f(apart(s[i],s[i+1])):"no solve"),g[1]?f(outsideMost(g[1].hull,sample(g[1].at,W,H,Math.round(96*W),Math.round(96*H)))):"",g.map(x=>x?x.holds+(x.done?"":"!"):"-").join(", ")+" holds"].join(" | "));}}
print("");
print("A stop added where the gradient already has its color, a tension of 1 in the box: in 1 of 2, 9 of 10 and at");
print("worst over 40 gradients of 3 to 10 scattered stops, within 0.002 and within 0.0005; and solves that failed.");
for(const [label,more] of WAYS)for(const tol of [0.002,0.0005]){const rows=[];let failed=0,unfinished=0;seed=4242;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const o={tau:1,n:32,tol,rounds:1000,...more},a=fitHull(S,C,W,H,o);if(!a){++failed;continue;}
    const b=fitHull(S.concat([place]),C.concat([a.at(...place)]),W,H,o);if(!b){++failed;continue;}
    if(!a.done||!b.done)++unfinished;rows.push(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)));}
  print(label+", within "+tol+": "+stats(rows)+" | failed "+failed+", unfinished "+unfinished);}
"""

# Where the grid shows: the difference between two grids' gradients, over the box.
WHERE = r"""
print("Where the grid shows, a tension of 1 in the box, within 0.0005, the grid's places alone: between the gradients");
print("at 32 and 64, then 64 and 128, how far apart at most, how far from a stop that is, how far apart at 99 of 100");
print("places, and on average.");
for(const p of PRESETS){const {W,H,S,C}=box(p),GX=Math.round(90*W),GY=Math.round(90*H);
  const g=[32,64,128].map(n=>fitHull(S,C,W,H,{tau:1,n,tol:0.0005,rounds:1000,near:false,taken:false})),s=g.map(x=>x?sample(x.at,W,H,GX,GY):null),cells=[p.name];
  for(const i of [0,1]){if(!s[i]||!s[i+1]){cells.push("no solve");continue;}
    const d=s[i].map((c,j)=>Math.max(...c.map((v,k)=>Math.abs(v-s[i+1][j][k]))));let top=0;d.forEach((v,j)=>{if(v>d[top])top=j;});
    const at=[((top/GY|0)+.5)/GX*W,(top%GY+.5)/GY*H],sorted=d.slice().sort((a,b)=>a-b);
    cells.push(f(d[top])+", "+f(Math.min(...S.map(q=>Math.hypot(q[0]-at[0],q[1]-at[1]))))+", "+sorted[Math.floor(sorted.length*.99)].toFixed(4)+", "+(d.reduce((t,v)=>t+v,0)/d.length).toFixed(4));}
  print(cells.join(" | "));}
"""

# What the hull asks at a stop. A stop whose color is a corner of the hull can't have a slope: either way along
# it the color would leave the hull. So held everywhere the gradient is level at such a stop, and the grid's places
# only bring it there as they close in.
STOPS = r"""
const slope=(g,q)=>{const e=1e-4,a=g.at(q[0]+e,q[1]),b=g.at(q[0]-e,q[1]),c=g.at(q[0],q[1]+e),d=g.at(q[0],q[1]-e);return Math.sqrt([0,1,2].reduce((t,k)=>t+((a[k]-b[k])/(2*e))**2+((c[k]-d[k])/(2*e))**2,0));};
const heldAt=(n,more)=>({tau:1,n,tol:0.0005,rounds:1000,near:false,taken:false,...more});
print("The slope at the stops, a tension of 1 in the box, within 0.0005, the grid's places alone: the largest and the");
print("smallest of the stops' slopes with no bounds, then at grids of 16, 32, 64 and 128.");
for(const name of ["Four stops","Three stops","Six stops","Stops in one corner"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));
  const cells=[name];for(const n of [0,16,32,64,128]){const g=fitHull(S,C,W,H,heldAt(n||32,n?{}:{tol:1e9})),v=S.map(q=>slope(g,q));cells.push(f(Math.max(...v))+", "+f(Math.min(...v)));}
  print(cells.join(" | "));}
print("");
// A stop as a disc: its color at 8 places round it as well.
const discs=(S,C,r)=>{const P=[],Q=[];S.forEach((q,i)=>{P.push(q);Q.push(C[i]);for(let a=0;a<8;++a){P.push([q[0]+r*Math.cos(a*Math.PI/4),q[1]+r*Math.sin(a*Math.PI/4)]);Q.push(C[i]);}});return [P,Q];};
print("Stops as discs, their color at 8 places round them as well: how far the gradient at 32 is from the one at 64,");
print("and at 64 from 128, on average and at most, for points and for discs of 0.01, 0.02 and 0.04.");
for(const name of ["Four stops","Six stops","Stops in one corner","Scattered sunset"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name)),cells=[name];
  for(const r of [0,0.01,0.02,0.04]){const [P,Q]=r?discs(S,C,r):[S,C],s=[32,64,128].map(n=>{const g=fitHull(P,Q,W,H,heldAt(n));return g?sample(g.at,W,H,45,30):null;});
    cells.push([0,1].map(i=>{if(!s[i]||!s[i+1])return "no solve";let sum=0,most=0;s[i].forEach((c,j)=>{const d=Math.max(...c.map((v,k)=>Math.abs(v-s[i+1][j][k])));sum+=d;most=Math.max(most,d);});return (sum/s[i].length).toFixed(4)+", "+f(most);}).join("; "));}
  print(cells.join(" | "));}
"""

# Rings closing in on each stop: places for the hull to be held at, not more of the stop.
CORE = r"""
const slope=(g,q)=>{const e=1e-5,a=g.at(q[0]+e,q[1]),b=g.at(q[0]-e,q[1]),c=g.at(q[0],q[1]+e),d=g.at(q[0],q[1]-e);return Math.sqrt([0,1,2].reduce((t,k)=>t+((a[k]-b[k])/(2*e))**2+((c[k]-d[k])/(2*e))**2,0));};
const heldAt=(n,more)=>({tau:1,n,tol:0.0005,rounds:2000,near:false,taken:false,...more});
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
const differ=(a,b)=>{let sum=0,most=0;a.forEach((c,j)=>{const d=Math.max(...c.map((v,k)=>Math.abs(v-b[j][k])));sum+=d;most=Math.max(most,d);});return (sum/a.length).toFixed(4)+", "+f(most);};
print("Rings closing in on each stop, 0, 3, 5 and 7 of them: how far the gradient at a grid of 32 is from the one at");
print("64, and at 64 from 128, on average and at most; the stops' largest slope at 64; the holds at 64; and how far");
print("the gradient at 64 is from the one with two rings fewer.");
for(const name of ["Four stops","Six stops","Stops in one corner","Scattered sunset","Three stops"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));let before=null;
  for(const core of [0,3,5,7]){const g=[32,64,128].map(n=>fitHull(S,C,W,H,heldAt(n,{core}))),s=g.map(x=>x?sample(x.at,W,H,45,30):null);
    print([name,core+" rings",s[0]&&s[1]?differ(s[0],s[1]):"no solve",s[1]&&s[2]?differ(s[1],s[2]):"no solve",g[1]?f(Math.max(...S.map(q=>slope(g[1],q)))):"",g[1]?g[1].holds+(g.every(x=>x&&x.done)?"":" unfinished"):"",before&&s[1]?differ(before,s[1]):""].join(" | "));before=s[1];}}
print("");
print("A stop added where the gradient already has its color, in 1 of 2, 9 of 10 and at worst over 40 gradients, within");
print("0.0005 at a grid of 32.");
for(const core of [0,5]){const rows=[];let failed=0,unfinished=0;seed=4242;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const o=heldAt(32,{core}),a=fitHull(S,C,W,H,o);if(!a){++failed;continue;}
    const b=fitHull(S.concat([place]),C.concat([a.at(...place)]),W,H,o);if(!b){++failed;continue;}
    if(!a.done||!b.done)++unfinished;rows.push(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)));}
  print(core+" rings: "+stats(rows)+" | failed "+failed+", unfinished "+unfinished);}
print("");
print("\"Six stops\", its second stop round a circle of 0.08 in 240 steps:");
drag("no rings",heldAt(32,{}));
drag("5 rings",heldAt(32,{core:5}));
"""

# The same places component by component, where the first rings were needed.
PARTS = r"""
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
const WAYS=[["as it was",{near:true}],["no place left out, no rings",{near:false,taken:false}],["no place left out, 5 rings closing in",{near:false,taken:false,core:5}]];
print("Component by component, a tension of 1 in the box. A stop added where the gradient already has its color, in");
print("1 of 2, 9 of 10 and at worst over 40 gradients, within 0.002 and 0.0005; then how far past the range between");
print("the places at most, and the dragged stop's largest step.");
for(const [label,more] of WAYS){const cells=[label];
  for(const tol of [0.002,0.0005]){const rows=[];let failed=0,unfinished=0,over=0;seed=4242;
    for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
      for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
      let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
      const o={tau:1,n:32,tol,rounds:1000,...more},a=fit(S,C,W,H,o);if(!a){++failed;continue;}
      const b=fit(S.concat([place]),C.concat([a.at(...place)]),W,H,o);if(!b){++failed;continue;}
      if(!a.done||!b.done)++unfinished;over=Math.max(over,past(C,sample(a.at,W,H,Math.round(96*W),96)));rows.push(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)));}
    cells.push(stats(rows)+(failed||unfinished?", failed "+failed+", unfinished "+unfinished:"")+"; past "+f(over));}
  const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops"));let last=null,most=0;
  for(let n=0;n<=240;++n){const a=2*Math.PI*n/240,S2=S.map((q,i)=>i===1?[S[1][0]+0.08*Math.cos(a),S[1][1]+0.08*Math.sin(a)]:q),g=fit(S2,C,W,H,{tau:1,n:32,tol:0.0005,rounds:1000,...more}),now=sample(g.at,W,H,45,30);if(last)most=Math.max(most,apart(now,last));last=now;}
  cells.push(most.toFixed(4));print(cells.join(" | "));}
"""
rest = "--rest" in sys.argv

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const PRESETS = " + json.dumps(presets) + ";\n" + helpers + fixed + within + (PARTS if "--parts" in sys.argv else DRAG[:DRAG.index("const base=")] + CORE if "--core" in sys.argv else STOPS if "--stops" in sys.argv else WHERE if "--where" in sys.argv else REST if rest else DRAG))
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    print(result.stdout[-20000:] if result.returncode else result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)
