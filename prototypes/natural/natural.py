#!/usr/bin/env python3
"""Natural neighbor interpolation (Sibson 1981) as a gradient from stops: whether it has what the splines don't.

A place's color is an average of the stops' colors. Each stop's share is how much of its own cell, the part of the
plane nearer it than any other stop, would be nearer the place than any stop were the place a stop too. This works
it out on a raster of cells, as Park et al.'s discrete Sibson interpolation (2006) does, over the box or over the
box and as much again on every side.

Takes the presets and the spline in tension from ../tension-spline/each.py, and runs in JavaScriptCore's shell:
python3 prototypes/natural/natural.py
python3 prototypes/natural/natural.py --image out.png     three presets, natural neighbors beside the spline in tension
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

NATURAL = r"""
// Natural neighbors on a raster over the box grown by `grow` of its size on every side, `step` between cells.
// Gives a function for the color at a place.
function natural(S,C,W,H,grow,step){
  const x0=-grow*W,y0=-grow*H,nx=Math.round((1+2*grow)*W/step),ny=Math.round((1+2*grow)*H/step),hx=(1+2*grow)*W/nx,hy=(1+2*grow)*H/ny;
  const who=new Int32Array(nx*ny),far=new Float64Array(nx*ny);
  for(let i=0;i<nx;++i)for(let j=0;j<ny;++j){const x=x0+(i+.5)*hx,y=y0+(j+.5)*hy;let best=0,least=Infinity;
    for(let q=0;q<S.length;++q){const d=(x-S[q][0])**2+(y-S[q][1])**2;if(d<=least){least=d;best=q;}}who[i*ny+j]=best;far[i*ny+j]=least;}
  return (px,py)=>{const share=new Float64Array(S.length);let all=0;
    for(let i=0;i<nx;++i){const dx=(x0+(i+.5)*hx-px)**2;for(let j=0;j<ny;++j){const c=i*ny+j;if(dx+(y0+(j+.5)*hy-py)**2<far[c]){++share[who[c]];++all;}}}
    if(!all){let best=0;for(let q=1;q<S.length;++q)if((px-S[q][0])**2+(py-S[q][1])**2<=(px-S[best][0])**2+(py-S[best][1])**2)best=q;return C[best].slice();}
    const out=[0,0,0];for(let q=0;q<S.length;++q)if(share[q])for(let k=0;k<3;++k)out[k]+=share[q]/all*C[q][k];return out;};}
function tension(S,C,o){const {P,V,T}=setUp(S,C,o),n=P.length,A=matrix(P,T),B=V.map(c=>c.slice());B.push([0,0,0]);
  if(!solve(A,B,n+1))return null;
  return (x,y)=>{const c=B[n].slice();for(let q=0;q<n;++q){const u=tense(T[q]*Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<3;++k)c[k]+=u*B[q][k];}return c;};}
const WAYS=[
  ["natural neighbors, in the box",(S,C,W,H)=>natural(S,C,W,H,0,1/80)],
  ["the same, cells half the size",(S,C,W,H)=>natural(S,C,W,H,0,1/160)],
  ["natural neighbors, the box and as much again each side",(S,C,W,H)=>natural(S,C,W,H,1,1/50)],
  ["spline in tension, each stop's own, 5, disc 5%",(S,C,W,H)=>tension(S,C,{k:5,share:0.05,count:6})],
];
if(IMAGE){
  const out=[];
  for(const name of ["Six stops","Black and white stops","Two stops close together"]){const p=PRESETS.find(p=>p.name===name),{W,H,S,C}=box(p),w=Math.round(150*W),h=150;
    for(const way of [WAYS[1],WAYS[2],WAYS[3]]){const at=way[1](S,C,W,H),px=[];
      for(let j=0;j<h;++j)for(let i=0;i<w;++i)px.push(...at((i+.5)/w*W,(j+.5)/h*H).map(v=>Math.max(0,Math.min(255,Math.round(255*v)))));
      out.push({w,h,px});}}
  print(JSON.stringify(out));
}else{
const GX=30,GY=20;
function sample(at,W,H){const out=[];for(let i=0;i<GX;++i)for(let j=0;j<GY;++j)out.push(at((i+.5)/GX*W,(j+.5)/GY*H));return out;}
function apart(a,b){let most=0;for(let i=0;i<a.length;++i)for(let k=0;k<3;++k)most=Math.max(most,Math.abs(a[i][k]-b[i][k]));return most;}
let seed=777;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(f).join(", "):"none";};
function free(S,W,H,least){for(;;){const p=[rand()*W,rand()*H];if(S.every(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>=least))return p;}}

// 1. A stop added where the gradient already has its color, as ../tension-spline/moves.py has it.
print("A stop added where the gradient already has its color: how far the gradient changes, anywhere in the box.");
print("150 gradients of 3 to 12 scattered stops, a place each: in 1 of 2, 9 of 10 and at worst, apart by whether the");
print("new stop is then some stop's nearest: yes, then no.");
for(const [label,way] of WAYS){seed=4242;const yes=[],no=[];
  for(let t=0;t<150;++t){const n=3+Math.floor(rand()*10),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<n;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    const place=free(S,W,H,0.03),before=way(S,C,W,H),S2=S.concat([place]),C2=C.concat([before(place[0],place[1])]),after=way(S2,C2,W,H);
    const nearer=S.some((q,i)=>Math.hypot(q[0]-place[0],q[1]-place[1])<nearest(S,i,0));
    (nearer?yes:no).push(apart(sample(before,W,H),sample(after,W,H)));}
  print([label,stats(yes)+" of "+yes.length,stats(no)+" of "+no.length].join(" | "));}
print("");

// 2. Two stops brought together.
const six=PRESETS.find(p=>p.name==="Six stops"),{W,H,S,C}=box(six);
const without=(S,i)=>S.filter((_,j)=>j!==i);
const SHARES=[1,0.5,0.2,0.1,0.05,0.02,0.01];
const moved=s=>S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q);
print("Two stops brought together: \"Six stops\", its second stop moved toward its first, to a share of the way apart.");
print("With the first's color, how far the gradient is from the one without it; then with its own color, how far it is");
print("from the one with the two as one stop midway, in the mean of their colors.");
print(["share",...WAYS.map(w=>w[0])].join(" | "));
for(const s of SHARES){const S2=moved(s),C2=C.map((c,i)=>i===1?C[0]:c),mid=[(S2[0][0]+S2[1][0])/2,(S2[0][1]+S2[1][1])/2],S3=[mid,...S.slice(2)],C3=[[0,1,2].map(k=>(C[0][k]+C[1][k])/2),...C.slice(2)];
  print([s,...WAYS.map(([,way])=>f(apart(sample(way(S2,C2,W,H),W,H),sample(way(without(S,1),without(C,1),W,H),W,H)))+", "+f(apart(sample(way(S2,C,W,H),W,H),sample(way(S3,C3,W,H),W,H))))].join(" | "));}
print("");

// 3. What the raster and what's around the box do to it, and how far it is from the spline in tension.
print("For each preset, how far natural neighbors in the box is from: the same with cells half the size; the box and");
print("as much again each side; the spline in tension. Then how far past the stops' components it goes.");
for(const p of PRESETS){const {W,H,S,C}=box(p),base=sample(WAYS[0][1](S,C,W,H),W,H);
  print([p.name,...WAYS.slice(1).map(([,way])=>f(apart(base,sample(way(S,C,W,H),W,H)))),f(past(C,base))].join(" | "));}
print("");

// 4. How level it is at a stop, and how sharp. Along a line through each stop, the color a step either side: were
// the gradient smooth there, the two sides' changes would cancel as the step shrinks, and it's level if both go.
print("At each stop, a step of 2% and of 1% of the way to its nearest stop either side: the change across it that");
print("doesn't cancel, as a share of the step's own change, the most over the stops and four directions. Near 1 is");
print("a point like a cone's; near 0 is smooth. The spline in tension's stops hold a disc, which is level.");
for(const p of PRESETS.slice(0,4)){const {W,H,S,C}=box(p);
  print([p.name,...[WAYS[1]].map(([label,way])=>{const at=way(S,C,W,H);
    return label+": "+[0.02,0.01].map(share=>{let most=0;
      S.forEach((q,i)=>{const h=share*nearest(S,i,0);for(let a=0;a<4;++a){const dx=h*Math.cos(a*Math.PI/4),dy=h*Math.sin(a*Math.PI/4),l=at(q[0]-dx,q[1]-dy),r=at(q[0]+dx,q[1]+dy);
        for(let k=0;k<3;++k){const up=r[k]-C[i][k],down=C[i][k]-l[k],size=Math.abs(up)+Math.abs(down);if(size>0.002)most=Math.max(most,Math.abs(up-down)/size);}}});
      return f(most);}).join(", ");})].join(" | "));}
}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(f"const IMAGE = {json.dumps(bool(image))};\nconst PRESETS = " + json.dumps(presets) + ";\n" + helpers + NATURAL)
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

# The picture: a row for each preset, and across it natural neighbors in the box, in the box and as much again each
# side, and the spline in tension.
panels = json.loads(result.stdout)
gap = 6
rows = [panels[i:i + 3] for i in range(0, len(panels), 3)]
width = max(sum(p["w"] for p in row) + gap * 2 for row in rows)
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
