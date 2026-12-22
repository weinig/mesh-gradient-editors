#!/usr/bin/env python3
"""The mix of the stops that best stands in for each point, measured against the shadowed average, the plain weighted
average and docs/freeform.md's definition, and with --tried the ways that were given up. See README.md.

Takes its helpers from ../looking-out/measure.py, and runs in JavaScriptCore's shell, in under a minute:
python3 prototypes/standing-in/measure.py
"""

import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

here = os.path.dirname(os.path.abspath(__file__))
path = os.path.join(here, "..", "looking-out", "measure.py")
source = open(path).read()
scope = {"__file__": path}
exec(source[:source.index("# Each table is a script")], scope)
scope["setUp"] = scope["MEASURES"].partition('print("How far each')[0]
base = scope["scope"]
read = lambda name: open(os.path.join(here, name)).read()

SET_UP = r"""
// Bending and stretching over the box, by differences at a grid of n to the shorter side.
function energy(at,W,H,n){const h=Math.min(W,H)/n,nx=Math.round(W/h),ny=Math.round(H/h),g=[];for(let j=0;j<ny;++j){g.push([]);for(let i=0;i<nx;++i)g[j].push(at((i+.5)*h,(j+.5)*h));}
  let e=0;for(let j=1;j<ny-1;++j)for(let i=1;i<nx-1;++i)for(let k=0;k<4;++k){const c=g[j][i][k],xx=(g[j][i-1][k]+g[j][i+1][k]-2*c)/h/h,yy=(g[j-1][i][k]+g[j+1][i][k]-2*c)/h/h,xy=(g[j+1][i+1][k]+g[j-1][i-1][k]-g[j+1][i-1][k]-g[j-1][i+1][k])/4/h/h,gx=(g[j][i+1][k]-g[j][i-1][k])/2/h,gy=(g[j+1][i][k]-g[j-1][i][k])/2/h;e+=(xx*xx+yy*yy+2*xy*xy+gx*gx+gy*gy)*h*h;}return e;}
const PRESET_CASES=PRESETS.map(p=>{const {W,H,S}=box(p);return {name:p.name,W,H,S,C:opaque(box(p).C)};}),SIX=PRESET_CASES.find(g=>g.name==="Six stops");
// 24 gradients of 3 to 14 stops anywhere in the box but within 0.04 of each other. The constants weren't chosen on these.
function atRandom(from){seed=from;const cases=[];for(let n=0;n<24;++n){const count=3+n%12,W=1+rand()*.8,S=[],C=[];while(S.length<count){const p=[rand()*W,rand()];const c=[rand(),rand(),rand(),1];if(S.every(q=>Math.hypot(p[0]-q[0],p[1]-q[1])>=.04)){S.push(p);C.push(c);}}cases.push({name:"random "+count,W,H:1,S,C});}return cases;}
const WAYS=[["stand-in",S=>standIn(S)],["shadowed",S=>lookOut(S,8,1.5,32)],["average, 1/r^2",S=>plain(S,2)]];
function compare(cases,ways){for(const g of cases){const u=at(null,g.S,g.C,g.W,g.H);g.d=sample(u,g.W,g.H,30,20);g.e=energy(u,g.W,g.H,32);}
  for(const [name,how,color] of ways){let m=0,e=0;for(const g of cases){const u=color?color(g):mixed(how(g.S),g.C);m+=mean(sample(u,g.W,g.H,30,20),g.d)/cases.length;e+=Math.log(energy(u,g.W,g.H,32)/g.e)/cases.length;}print("| "+name+" | "+m.toFixed(3)+" | "+Math.exp(e).toFixed(2)+" |");}}
"""

SECTIONS = [r"""print("From the definition on average, and bending and stretching as a multiple of the definition's.\nThe presets but the two stops close together:");
compare(PRESET_CASES.filter(g=>g.name!=="Two stops close together"),WAYS);""",
r"""print("\nThe two stops close together:");compare(PRESET_CASES.filter(g=>g.name==="Two stops close together"),WAYS);"""] + [
r"""print("\nAt random, from %d:");compare(atRandom(%d),WAYS);""" % (n, n) for n in (11, 222, 3333)] + [
r"""print("\nA second stop of the first's color put beside it in Six stops: how far the gradient moves on average, at 0.1, 0.02 and 0.002 apart.");
for(const [name,how] of [["the definition",null],...WAYS])print(name+": "+[.1,.02,.002].map(d=>{const g=SIX,one=sample(at(how,g.S,g.C,g.W,g.H),g.W,g.H,30,20);return mean(one,sample(at(how,g.S.concat([[g.S[0][0]+d,g.S[0][1]]]),g.C.concat([g.C[0]]),g.W,g.H),g.W,g.H,30,20)).toFixed(4);}).join(", "));""",
r"""print("\nA stop that agrees: the change, in 1 of 2, 9 of 10 and at worst of 40. Then a stop round a circle of 0.08 in 240 steps, the median and most a step moves the gradient.");
for(const [name,how] of WAYS){seed=4242;const rows=[];for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));const O=opaque(C),a=mixed(how(S),O);rows.push(far(sample(a,W,H,30,20),sample(mixed(how(S.concat([place])),O.concat([a(...place)])),W,H,30,20)));}
  let last=null;const steps=[],g=SIX;for(let n=0;n<=240;++n){const a=2*Math.PI*n/240,now=sample(mixed(how(g.S.map((q,i)=>i===1?[g.S[1][0]+.08*Math.cos(a),g.S[1][1]+.08*Math.sin(a)]:q)),g.C),g.W,g.H,30,20);if(last)steps.push(far(now,last));last=now;}steps.sort((a,b)=>a-b);
  print(name+": "+stats(rows)+" | "+steps[120].toFixed(4)+", "+steps[239].toFixed(4));}""",
r"""print("\nA weight on the second of Six stops: its share of the box, in percent.");const AMOUNTS=[-40,-12,-4,-2,-1,0,1,2,4,8,12,40];print("weight: "+AMOUNTS.join(", "));
for(const [name,how] of [["stand-in",w=>standIn(SIX.S,{weights:w})],["shadowed",w=>lookOut(SIX.S,8,1.5,32,w)]])print(name+": "+AMOUNTS.map(w=>{const v=sample(how(SIX.S.map((_,i)=>i===1?w:0)),SIX.W,SIX.H,30,20);return (100*v.reduce((s,q)=>s+q[1],0)/v.length).toFixed(1);}).join(", "));""",
r"""print("\nDrawn small and scaled up, for a box 1366 to its shorter side: the most a color is off over the presets, half the places looked at being by a stop. Bilinear, then cubic.");
const cubic=t=>[-t+2*t*t-t**3,2-5*t*t+3*t**3,t+4*t*t-3*t**3,t**3-t*t].map(v=>v/2),straight=t=>[0,1-t,t,0];
for(const by of [4,8,16])print("1/"+by+": "+[straight,cubic].map(kind=>{let most=0;for(const {W,H,S,C} of PRESET_CASES){const g=mixed(standIn(S),C),h=by/1366;seed=99;for(let n=0;n<240;++n){const q=S[n%S.length],x=n%2?q[0]+(rand()-.5)*4*h:rand()*W,y=n%2?q[1]+(rand()-.5)*4*h:rand()*H,X=x/h-.5,Y=y/h-.5,i=Math.floor(X),j=Math.floor(Y),cx=kind(X-i),cy=kind(Y-j),v=[0,0,0,0];
  for(let b=0;b<4;++b)for(let a=0;a<4;++a)if(cx[a]*cy[b]){const c=g((i+a-.5)*h,(j+b-.5)*h);for(let k=0;k<4;++k)v[k]+=cx[a]*cy[b]*c[k];}most=Math.max(most,far([g(x,y)],[v]));}}return most.toFixed(4);}).join(", "));"""]

TRIED = [r"""print("The ways given up, on the presets but the two stops close together:");
compare(PRESET_CASES.filter(g=>g.name!=="Two stops close together"),[...WAYS.slice(0,2),["ahead and behind on a line",S=>chords(S,8,PART.pow15,HEFT.sum2,16)],["the spline's shares, kept positive",S=>kept(S,4,1.25)],["reaching for the spline",null,g=>reaching(g.S,g.C,{tau:4,p:1.25,q:2})],["bumps by the gap",S=>bumps(S,{c:.7,k:.5,phi:PHI["k.1"]})]]);""",
r"""print("\nA second stop of the first's color put beside it in Six stops, at 0.1, 0.02 and 0.002 apart.");
for(const [name,how] of [["the spline's shares, kept positive",S=>kept(S,4,1.25)],["bumps by the gap",S=>bumps(S,{c:.7,k:.5,phi:PHI["k.1"]})]])print(name+": "+[.1,.02,.002].map(d=>{const g=SIX,one=sample(mixed(how(g.S),g.C),g.W,g.H,30,20);return mean(one,sample(mixed(how(g.S.concat([[g.S[0][0]+d,g.S[0][1]]])),g.C.concat([g.C[0]])),g.W,g.H,30,20)).toFixed(4);}).join(", "));"""]


def measure(section):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
        script.write("const PRESETS = " + json.dumps(base["presets"]) + ";\n" + base["helpers"] + base["fixed"] + base["editor"] + scope["shared"]
            + scope["setUp"] + read("standin.js") + read("tried.js") + SET_UP + section)
    try:
        return subprocess.run([base["jsc"], script.name], capture_output=True, text=True)
    finally:
        os.unlink(script.name)


with ThreadPoolExecutor(6) as pool:
    results = list(pool.map(measure, TRIED if "--tried" in sys.argv else SECTIONS))
for result in results:
    print(result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
if any(result.returncode for result in results):
    sys.exit(1)
