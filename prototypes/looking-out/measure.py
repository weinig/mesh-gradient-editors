#!/usr/bin/env python3
"""An average that looks out from each point: in every direction, the nearer stops hide the ones behind them. Measured
against the plain weighted average and docs/freeform.md's definition. See README.md.

Takes the definition's own solve and helpers from ../added-points/definition.py, and runs in JavaScriptCore's shell:
python3 prototypes/looking-out/measure.py
"""

import json
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

here = os.path.dirname(os.path.abspath(__file__))
path = os.path.join(here, "..", "added-points", "definition.py")
definition = open(path).read()
scope = {"__file__": path}
exec(definition[:definition.index("# With --room")], scope)
shared = scope["MEASURES"][:scope["MEASURES"].index("// 1. The presets.")]

MEASURES = r"""
// Each stop's share of a point's color. In direction e a stop at distance r, an angle a off, counts as c = 2^weight
// max(cos a, 0) / r: one over how far along e the point's own cell of the stops' Voronoi diagram would reach before
// that stop, halved. There the stops share by c^q, and a direction counts by its nearest, (sum c^q)^(s / q).
function lookOut(S,q,s,M,weights){return (x,y)=>{const n=S.length,out=new Array(n).fill(0),c=new Array(n);
  for(let i=0;i<n;++i)if(Math.hypot(S[i][0]-x,S[i][1]-y)<1e-9){out[i]=1;return out;}
  let nearest=0;const V=S.map((p,i)=>{const r2=(p[0]-x)**2+(p[1]-y)**2,m=2**(weights?weights[i]:0);nearest=Math.max(nearest,m/Math.sqrt(r2));return [(p[0]-x)/r2*m,(p[1]-y)/r2*m];});
  let total=0;for(let k=0;k<M;++k){const a=2*Math.PI*(k+.5)/M,ex=Math.cos(a),ey=Math.sin(a);let sum=0;
    for(let i=0;i<n;++i){const v=Math.max(0,(V[i][0]*ex+V[i][1]*ey)/nearest);sum+=c[i]=v**q;}
    if(sum<=0)continue;const by=sum**(s/q-1);for(let i=0;i<n;++i){out[i]+=by*c[i];total+=by*c[i];}}
  return out.map(v=>v/total);};}
function plain(S,p,weights){return (x,y)=>{const w=S.map((q,i)=>(2**(weights?weights[i]:0)/Math.max(Math.hypot(q[0]-x,q[1]-y),1e-9))**p),t=w.reduce((a,b)=>a+b);return w.map(v=>v/t);};}
const mixed=(share,C)=>(x,y)=>{const w=share(x,y);return [0,1,2,3].map(k=>w.reduce((sum,v,i)=>sum+v*C[i][k],0));};
const HOW=[["the definition",null],["average, 1/r^2",S=>plain(S,2)],["average, 1/r^3",S=>plain(S,3)]];
for(const [q,s] of [[4,2],[6,2],[8,2],[12,2],[8,1.5],[8,3]])HOW.push(["looking out, q "+q+", s "+s,S=>lookOut(S,q,s,64)]);
const at=(how,S,C,W,H)=>how?mixed(how(S),C):gradient(S,C,W,H,1,"hull").at;
const mean=(a,b)=>a.reduce((sum,v,i)=>sum+Math.hypot(...v.map((x,k)=>x-b[i][k])),0)/a.length;
const varied=a=>{const m=[0,1,2,3].map(k=>a.reduce((s,v)=>s+v[k],0)/a.length);return Math.sqrt(a.reduce((s,v)=>s+v.reduce((t,x,k)=>t+(x-m[k])**2,0),0)/a.length);};

print("How far each is from the definition on average, and how much its colors vary, for each preset.");
print("| | "+PRESETS.map(p=>p.name).join(" | ")+" |");
for(const [name,how] of HOW)print("| "+name+" | "+PRESETS.map(p=>{const {W,H,S}=box(p),C=opaque(box(p).C),d=sample(at(null,S,C,W,H),W,H,45,30),v=sample(at(how,S,C,W,H),W,H,45,30);return mean(v,d).toFixed(3)+", "+varied(v).toFixed(3);}).join(" | ")+" |");

print("\nA stop that agrees: the change, in 1 of 2, 9 of 10 and at worst of 40; then the share of the box it moves by over 0.01, on average.");
for(const [name,how] of HOW){seed=4242;const rows=[];let moved=0;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const O=opaque(C),a=at(how,S,O,W,H),sa=sample(a,W,H,30,20),sb=sample(at(how,S.concat([place]),O.concat([a(...place)]),W,H),W,H,30,20);rows.push(far(sa,sb));moved+=sa.filter((v,i)=>far([v],[sb[i]])>0.01).length/sa.length/40;}
  print(name+": "+stats(rows)+" | "+(100*moved).toFixed(0)+"%");}

print("\nTwo stops of one color a thousandth apart, against one; and a stop round a circle of 0.08 in 240 steps, the median and most a step moves the gradient.");
{const p=PRESETS.find(p=>p.name==="Six stops"),{W,H,S}=box(p),C=opaque(box(p).C),center=S[1].slice();
for(const [name,how] of HOW){const one=sample(at(how,S,C,W,H),W,H,45,30),two=sample(at(how,S.concat([[S[0][0]+.001,S[0][1]]]),C.concat([C[0]]),W,H),W,H,45,30);let last=null;const steps=[];
  for(let n=0;n<=240;++n){const a=2*Math.PI*n/240,now=sample(at(how,S.map((q,i)=>i===1?[center[0]+.08*Math.cos(a),center[1]+.08*Math.sin(a)]:q),C,W,H),W,H,30,20);if(last)steps.push(far(now,last));last=now;}
  steps.sort((a,b)=>a-b);print(name+": "+far(one,two).toFixed(4)+" | "+steps[120].toFixed(4)+", "+steps[239].toFixed(4));}}

print("\nHow many directions: the worst and the average difference from 1024, over the presets.");
for(const q of [4,6,8,12])print("q "+q+": "+[8,12,16,24,32,48].map(M=>{let worst=0,sum=0,count=0;for(const p of PRESETS){const {W,H,S}=box(p),C=opaque(box(p).C),a=sample(mixed(lookOut(S,q,1.5,M),C),W,H,24,16),b=sample(mixed(lookOut(S,q,1.5,1024),C),W,H,24,16);worst=Math.max(worst,far(a,b));sum+=mean(a,b);++count;}return M+": "+worst.toFixed(4)+", "+(sum/count).toFixed(5);}).join(" | "));

print("\nA weight on the second of \"Six stops\": its share of the box, how far the gradient is from the one without the stop, and how far its color at the stop is off.");
{const p=PRESETS.find(p=>p.name==="Six stops"),{W,H,S}=box(p),C=opaque(box(p).C),rest=sample(mixed(lookOut(S.filter((_,i)=>i!==1),8,1.5,32),C.filter((_,i)=>i!==1)),W,H,45,30);
for(const w of [-12,-8,-4,-2,-1,0,1,2,4,8]){const g=lookOut(S,8,1.5,32,S.map((_,i)=>i===1?w:0)),shares=sample(g,W,H,45,30),v=sample(mixed(g,C),W,H,45,30);
  print(w+": "+(100*shares.reduce((s,v)=>s+v[1],0)/shares.length).toFixed(1)+"%, "+far(v,rest).toFixed(4)+" at most and "+mean(v,rest).toFixed(4)+" on average, "+far([mixed(g,C)(S[1][0]+1e-7,S[1][1])],[C[1]]).toExponential(1));}}

print("\nDrawn small and scaled up, bilinear: the most a color is off, and the share of pixels off by over 1/255, at 3000 pixels of a box 1366 to its shorter side.");
for(const by of [2,4,8])print("1/"+by+" the size: "+PRESETS.map(p=>{const {W,H,S}=box(p),C=opaque(box(p).C),g=mixed(lookOut(S,8,1.5,32),C),h=by/1366;seed=99;let most=0,over=0;
  for(let n=0;n<3000;++n){const x=rand()*W,y=rand()*H,X=x/h-.5,Y=y/h-.5,i=Math.floor(X),j=Math.floor(Y),fx=X-i,fy=Y-j,c=(a,b)=>g((a+.5)*h,(b+.5)*h),t=[c(i,j),c(i+1,j),c(i,j+1),c(i+1,j+1)];
    const off=far([g(x,y)],[[0,1,2,3].map(k=>(t[0][k]*(1-fx)+t[1][k]*fx)*(1-fy)+(t[2][k]*(1-fx)+t[3][k]*fx)*fy)]);most=Math.max(most,off);over+=off>1/255;}
  return most.toFixed(4)+", "+(100*over/3000).toFixed(1)+"%";}).join(" | "));
"""

# Each table is a script of its own, and they run at once.
setUp, first, rest = MEASURES.partition('print("How far each')
sections = (first + rest).split('\nprint("\\n')
sections = sections[:1] + ['print("\\n' + section for section in sections[1:]]


def measure(section):
    with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
        script.write("const PRESETS = " + json.dumps(scope["presets"]) + ";\n" + scope["helpers"] + scope["fixed"] + scope["editor"] + shared + setUp + section)
    try:
        return subprocess.run([scope["jsc"], script.name], capture_output=True, text=True)
    finally:
        os.unlink(script.name)


with ThreadPoolExecutor(4) as pool:
    results = list(pool.map(measure, sections))
for result in results:
    print(result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
if any(result.returncode for result in results):
    sys.exit(1)
