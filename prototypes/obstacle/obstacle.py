#!/usr/bin/env python3
"""The thin plate held within the stops' colors as it's solved, not after: the sheet that bends least among those
that have each stop's color and nowhere go past the stops' range. An obstacle problem.

`../tension-spline/moves.py` ends with three things to want and nothing with all three. This has them on paper:
the bounds keep it within the colors, the energy doesn't depend on the stops so a stop that agrees changes
nothing, and nothing is in it but the stops and their range. This solves it on a small grid over the box, with
natural edges, to see whether that holds and how it looks.

python3 prototypes/obstacle/obstacle.py                  no browser: it runs in JavaScriptCore's shell
python3 prototypes/obstacle/obstacle.py --image out.png  presets, then two stops brought together. Across: the
                                                         plate; the plate clamped after; the plate solved within
                                                         the range; the spline in tension with each stop's own
"""

import json
import os
import re
import struct
import subprocess
import sys
import tempfile
import zlib

here = os.path.dirname(os.path.abspath(__file__))
image = sys.argv[sys.argv.index("--image") + 1] if "--image" in sys.argv else None
each = open(os.path.join(here, "..", "tension-spline", "each.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

OBSTACLE = r"""
// The plate's energy on a grid of nx by ny nodes, h apart, a term at a time: the second difference along x and
// along y at every node that has both neighbors, and twice the mixed one in every cell. Nothing is asked at the
// sides, which is natural edges. A faint membrane decides what fewer than three stops leave free.
function energy(nx,ny){
  const n=nx*ny,K=Array.from({length:n},()=>new Float64Array(n)),at=(i,j)=>i*ny+j;
  const term=(nodes,weights,scale)=>{for(let a=0;a<nodes.length;++a)for(let b=0;b<nodes.length;++b)K[nodes[a]][nodes[b]]+=scale*weights[a]*weights[b];};
  for(let i=0;i<nx;++i)for(let j=0;j<ny;++j){
    if(i>0&&i<nx-1)term([at(i-1,j),at(i,j),at(i+1,j)],[1,-2,1],1);
    if(j>0&&j<ny-1)term([at(i,j-1),at(i,j),at(i,j+1)],[1,-2,1],1);
    if(i<nx-1&&j<ny-1)term([at(i,j),at(i+1,j),at(i,j+1),at(i+1,j+1)],[1,-1,-1,1],2);
    if(i<nx-1)term([at(i,j),at(i+1,j)],[1,-1],1e-4);
    if(j<ny-1)term([at(i,j),at(i,j+1)],[1,-1],1e-4);}
  return K;}
// Solves K[free,free] x = b for a symmetric positive definite part of K.
function solveFree(K,free,b){
  const m=free.length,A=new Float64Array(m*m),x=Float64Array.from(b);
  for(let a=0;a<m;++a){const row=K[free[a]];for(let c=0;c<m;++c)A[a*m+c]=row[free[c]];}
  for(let c=0;c<m;++c){const d=Math.sqrt(A[c*m+c]);A[c*m+c]=d;
    for(let r=c+1;r<m;++r)A[r*m+c]/=d;
    for(let r=c+1;r<m;++r){const f=A[r*m+c];if(f)for(let k=c+1;k<=r;++k)A[r*m+k]-=f*A[k*m+c];}}
  for(let r=0;r<m;++r){let v=x[r];for(let k=0;k<r;++k)v-=A[r*m+k]*x[k];x[r]=v/A[r*m+r];}
  for(let r=m-1;r>=0;--r){let v=x[r];for(let k=r+1;k<m;++k)v-=A[k*m+r]*x[k];x[r]=v/A[r*m+r];}
  return x;}
// One component: `held` maps a node to its value. With bounds, the least energy within them, by a primal-dual
// active set: nodes at a bound are held there, the rest solved, and a node joins or leaves a bound by which way
// the energy pushes it. Returns the values and how many rounds it took, or -1 if the sets never settled.
function plate(K,n,held,lo,hi){
  const u=new Float64Array(n),state=new Int8Array(n);   // 0 free, 1 held, 2 at lo, 3 at hi
  for(const [node,value] of held){u[node]=value;state[node]=1;}
  for(let round=1;round<=60;++round){
    const free=[];for(let i=0;i<n;++i)if(!state[i])free.push(i);else if(state[i]===2)u[i]=lo;else if(state[i]===3)u[i]=hi;
    const b=free.map(i=>{let v=0;const row=K[i];for(let j=0;j<n;++j)if(state[j])v-=row[j]*u[j];return v;});
    const x=solveFree(K,free,b);free.forEach((i,a)=>u[i]=x[a]);
    if(lo===undefined)return {u,round};
    let changed=0;
    for(let i=0;i<n;++i){if(state[i]===1)continue;
      let g=0;const row=K[i];for(let j=0;j<n;++j)g+=row[j]*u[j];
      const next=g-(u[i]-lo)>1e-12?2:-g-(hi-u[i])>1e-12?3:0;
      if(next!==state[i]){++changed;state[i]=next;}}
    if(!changed)return {u,round};}
  // The sets went round in circles, as they can for a plate. Finish by relaxing a node at a time within the
  // bounds, which can't: each step lowers the energy.
  const rows=K.sparse||(K.sparse=K.map(row=>{const at=[];for(let j=0;j<n;++j)if(row[j])at.push(j);return {at:Int32Array.from(at),by:Float64Array.from(at,j=>row[j])};}));
  for(let i=0;i<n;++i)if(state[i]!==1)u[i]=Math.max(lo,Math.min(hi,u[i]));
  for(let sweep=1;sweep<=40000;++sweep){let most=0;
    for(let i=0;i<n;++i){if(state[i]===1)continue;const {at,by}=rows[i];let g=0;for(let a=0;a<at.length;++a)g+=by[a]*u[at[a]];
      const next=Math.max(lo,Math.min(hi,u[i]-1.7*g/K[i][i]));most=Math.max(most,Math.abs(next-u[i]));u[i]=next;}
    if(most<1e-11)return {u,round:60+sweep};}
  return {u,round:-1};}
// A gradient: stops moved to their nearest nodes; the last at a node is used. `how` is "plate", "clamped" or
// "within".
function grid(W,H,nx){const ny=Math.round((nx-1)*H/W)+1;return {nx,ny,K:energy(nx,ny)};}
function nodes(S,W,H,g){return S.map(q=>Math.max(0,Math.min(g.nx-1,Math.round(q[0]/W*(g.nx-1))))*g.ny+Math.max(0,Math.min(g.ny-1,Math.round(q[1]/H*(g.ny-1)))));}
function gradient(g,at,C,how){
  const n=g.nx*g.ny,out=Array.from({length:n},()=>[0,0,0]);let rounds=0;
  for(let k=0;k<3;++k){const values=C.map(c=>c[k]),lo=Math.min(...values),hi=Math.max(...values),held=new Map(at.map((node,i)=>[node,values[i]]));
    const r=how==="within"?plate(g.K,n,held,lo,hi):plate(g.K,n,held);
    if(r.round<0)return null;rounds=Math.max(rounds,r.round);
    for(let i=0;i<n;++i)out[i][k]=how==="clamped"?Math.max(lo,Math.min(hi,r.u[i])):r.u[i];}
  out.rounds=rounds;return out;}
function tension(S,C,g,W,H){const {P,V,T}=setUp(S,C,{k:5,share:0.05,count:6}),n=P.length,A=matrix(P,T),B=V.map(c=>c.slice());B.push([0,0,0]);
  if(!solve(A,B,n+1))return null;const out=[];
  for(let i=0;i<g.nx;++i)for(let j=0;j<g.ny;++j){const x=i/(g.nx-1)*W,y=j/(g.ny-1)*H,c=B[n].slice();
    for(let q=0;q<n;++q){const u=tense(T[q]*Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<3;++k)c[k]+=u*B[q][k];}out.push(c);}
  return out;}
const snapped=(at,g,W,H)=>at.map(node=>[Math.floor(node/g.ny)/(g.nx-1)*W,node%g.ny/(g.ny-1)*H]);
function apart(a,b){let most=0;for(let i=0;i<a.length;++i)for(let k=0;k<3;++k)most=Math.max(most,Math.abs(a[i][k]-b[i][k]));return most;}
let seed=777;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const moved=(S,s)=>S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q);
if(IMAGE){
  const rows=[],scale=5;
  function row(S,C,W,H){const g=grid(W,H,37),at=nodes(S,W,H,g),out=[];
    for(const how of ["plate","clamped","within","tension"]){const v=how==="tension"?tension(snapped(at,g,W,H),C,g,W,H):gradient(g,at,C,how),w=(g.nx-1)*scale,h=(g.ny-1)*scale,px=[];
      for(let y=0;y<h;++y)for(let x=0;x<w;++x){const i=Math.floor(x/scale),j=Math.floor(y/scale),fx=x/scale-i,fy=y/scale-j;
        for(let k=0;k<3;++k){const c=v?(v[i*g.ny+j][k]*(1-fx)+v[(i+1)*g.ny+j][k]*fx)*(1-fy)+(v[i*g.ny+j+1][k]*(1-fx)+v[(i+1)*g.ny+j+1][k]*fx)*fy:1;px.push(Math.max(0,Math.min(255,Math.round(255*c))));}}
      for(const node of at){const cx=Math.floor(node/g.ny)*scale,cy=node%g.ny*scale;for(let a=0;a<24;++a){const x=cx+Math.round(3*Math.cos(a*Math.PI/12)),y=cy+Math.round(3*Math.sin(a*Math.PI/12));if(x>=0&&x<w&&y>=0&&y<h){const t=(a%2)*255;px[(y*w+x)*3]=px[(y*w+x)*3+1]=px[(y*w+x)*3+2]=t;}}}
      out.push({w,h,px});}
    rows.push(out);}
  for(const name of ["Four stops","Six stops","Scattered sunset","Black and white stops","Two stops close together","Stops in one corner"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));row(S,C,W,H);}
  const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops"));
  for(const same of [true,false])for(const s of [0.3,0.1])row(moved(S,s),C.map((c,i)=>i===1&&same?C[0]:c),W,H);
  print(JSON.stringify(rows));
}else{
print("1. The presets on a grid of 31 nodes across: how far past the stops' components the plate goes; how far the");
print("plate solved within the range is from the plate clamped after, and the share of the box where they're 0.02 or");
print("more apart; the share of the box at a bound in some component, clamped and within; the rounds it took.");
for(const p of PRESETS){const {W,H,S,C}=box(p),g=grid(W,H,31),at=nodes(S,W,H,g),raw=gradient(g,at,C,"plate"),cl=gradient(g,at,C,"clamped"),wi=gradient(g,at,C,"within");
  if(!wi){print(p.name+" | didn't settle");continue;}
  const lo=[0,1,2].map(k=>Math.min(...C.map(c=>c[k]))),hi=[0,1,2].map(k=>Math.max(...C.map(c=>c[k])));
  const share=v=>v.filter(c=>c.some((x,k)=>hi[k]>lo[k]&&(x<=lo[k]+1e-9||x>=hi[k]-1e-9))).length/v.length;
  let far=0;for(let i=0;i<wi.length;++i)if(wi[i].some((x,k)=>Math.abs(x-cl[i][k])>=0.02))++far;
  print([p.name,f(past(C,raw)),f(apart(wi,cl)),Math.round(100*far/wi.length)+"%",Math.round(100*share(cl))+"%",Math.round(100*share(wi))+"%",wi.rounds].join(" | "));}
print("");

print("2. A stop added where the gradient already has its color: how far the gradient changes, at worst over 40");
print("gradients of 3 to 10 scattered stops on a grid of 25 across, for the plate, clamped, and within the range.");
{seed=4242;const worst={plate:0,clamped:0,within:0};let unsettled=0;
  for(let t=0;t<40;++t){const n=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];for(let i=0;i<n;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    const g=grid(W,H,25),at=nodes(S,W,H,g);let node;do node=Math.floor(rand()*g.nx*g.ny);while(at.includes(node));
    for(const how of ["plate","clamped","within"]){const before=gradient(g,at,C,how);if(!before){++unsettled;continue;}
      const after=gradient(g,at.concat([node]),C.concat([before[node].slice()]),how);if(!after){++unsettled;continue;}
      worst[how]=Math.max(worst[how],apart(before,after));}}
  print(["plate "+worst.plate.toExponential(1),"clamped "+worst.clamped.toExponential(1),"within "+worst.within.toExponential(1),unsettled+" didn't settle"].join(" | "));}
print("");

print("3. Two stops brought together: \"Six stops\" on a grid of 37 across, its second stop moved toward its first.");
print("With the first's color, how far the gradient is from the one without it; then with its own color, how far it");
print("moved from the row above. For the plate, clamped, and within the range.");
{const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops")),g=grid(W,H,37),last={};
  const one=Object.fromEntries(["plate","clamped","within"].map(how=>[how,gradient(g,nodes(S.filter((_,i)=>i!==1),W,H,g),C.filter((_,i)=>i!==1),how)]));
  for(const s of [1,0.5,0.25,0.12,0.06,0.03]){const at=nodes(moved(S,s),W,H,g),cells=[s+" ("+Math.round(Math.hypot(Math.floor(at[0]/g.ny)-Math.floor(at[1]/g.ny),at[0]%g.ny-at[1]%g.ny)*10)/10+" cells)"];
    for(const how of ["plate","clamped","within"]){const same=gradient(g,at,C.map((c,i)=>i===1?C[0]:c),how),own=gradient(g,at,C,how);
      cells.push(same&&own?f(apart(same,one[how]))+", "+(last[how]?f(apart(own,last[how])):"")+(how==="plate"?"":""):"didn't settle");last[how]=own;}
    print(cells.join(" | "));}}
}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(f"const IMAGE = {json.dumps(bool(image))};\nconst PRESETS = " + json.dumps(presets) + ";\n" + helpers + OBSTACLE)
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    if result.returncode:
        print(result.stdout[-2000:], result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)

if not image:
    print(result.stdout, end="")
    sys.exit(0)

rows = json.loads(result.stdout)
gap = 6
width = max(sum(p["w"] for p in row) + gap * (len(row) - 1) for row in rows)
height = sum(row[0]["h"] for row in rows) + gap * (len(rows) - 1)
pixels = bytearray(b"\xff" * (width * height * 3))
top = 0
for row in rows:
    left = 0
    for panel in row:
        for y in range(panel["h"]):
            start = ((top + y) * width + left) * 3
            pixels[start:start + panel["w"] * 3] = bytes(panel["px"][y * panel["w"] * 3:(y + 1) * panel["w"] * 3])
        left += panel["w"] + gap
    top += row[0]["h"] + gap
raw = b"".join(b"\x00" + bytes(pixels[y * width * 3:(y + 1) * width * 3]) for y in range(height))
chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
with open(image, "wb") as out:
    out.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))
print("wrote", image)
