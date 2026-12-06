#!/usr/bin/env python3
"""A stop's term at more than one scale. `moves.py` found that a tension from a stop's nearest stop alone takes two
close stops out of the gradient. Here a stop's U is a mix of U at several tensions: from its nearest stop, and from
the stops' scale or from every other stop. Its nearest sets how sharply it can turn; the rest keep its reach.

python3 prototypes/tension-spline/scales.py                 the measures of each.py and moves.py, for each mix
python3 prototypes/tension-spline/scales.py --image out.png  pictures: presets, then two stops brought together

Takes the presets and the sums from each.py, and runs in JavaScriptCore's shell.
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
each = open(os.path.join(here, "each.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

SCALES = r"""
const scaleOf=S=>{const c=[0,1].map(k=>S.reduce((t,q)=>t+q[k],0)/S.length);return Math.max(...S.map(q=>Math.hypot(q[0]-c[0],q[1]-c[1])));};
const others=(S,i)=>S.filter((_,j)=>j!==i).map(q=>Math.hypot(S[i][0]-q[0],S[i][1]-q[1])).filter(d=>d>0);
// Each way gives a stop its mix: pairs of a share and a tension, the shares adding up to 1.
const WAYS=[
  ["its nearest alone, 5",(S,i)=>[[1,5/nearest(S,i,0)]]],
  ["one tension, 4 in the stops' scale",(S,i)=>[[1,4/scaleOf(S)]]],
  ["half its nearest 5, half the stops' scale 4",(S,i)=>[[.5,5/nearest(S,i,0)],[.5,4/scaleOf(S)]]],
  ["a quarter its nearest, the rest the scale",(S,i)=>[[.25,5/nearest(S,i,0)],[.75,4/scaleOf(S)]]],
  ["every other stop alike, 5",(S,i)=>{const d=others(S,i);return d.map(v=>[1/d.length,5/v]);}],
  ["half its nearest, half every other stop",(S,i)=>{const d=others(S,i);return [[.5,5/nearest(S,i,0)],...d.map(v=>[.5/d.length,5/v])];}],
];
// The places: each stop and a ring of 6 at 5% of the way to its nearest. A function for the color at a place, or
// with `unit` for each stop's share there; null if the solve fails.
function fit(S,C,way,unit){
  const P=[],V=[],M=[];
  S.forEach((q,i)=>{const mix=way(S,i),r=0.05*nearest(S,i,0),v=unit?S.map((_,j)=>+(j===i)):C[i];P.push(q);V.push(v);M.push(mix);
    if(r>0&&Number.isFinite(r))for(let a=0;a<6;++a){P.push([q[0]+r*Math.cos(a*Math.PI/3),q[1]+r*Math.sin(a*Math.PI/3)]);V.push(v);M.push(mix);}});
  const n=P.length,m=V[0].length,U=(j,r)=>{let u=0;for(const [share,tau] of M[j])u+=share*tense(tau*r);return u;};
  const A=[];for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(U(j,Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1])));A[i].push(1);}
  A.push(Array(n).fill(1).concat([0]));const B=V.map(c=>c.slice());B.push(Array(m).fill(0));
  if(!solve(A,B,n+1))return null;
  return (x,y)=>{const c=B[n].slice();for(let q=0;q<n;++q){const u=U(q,Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<m;++k)c[k]+=u*B[q][k];}return c;};}
let seed=777;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
if(IMAGE){
  const rows=[];
  function row(S,C,W,H){const w=Math.round(120*W),h=120,out=[];
    for(const [,way] of WAYS){const at=fit(S,C,way),px=[];
      for(let j=0;j<h;++j)for(let i=0;i<w;++i){const c=at?at((i+.5)/w*W,(j+.5)/h*H):[1,1,1];for(let k=0;k<3;++k)px.push(Math.max(0,Math.min(255,Math.round(255*c[k]))));}
      for(const q of S){const cx=Math.round(q[0]/W*w),cy=Math.round(q[1]/H*h);for(let a=0;a<24;++a){const x=cx+Math.round(3*Math.cos(a*Math.PI/12)),y=cy+Math.round(3*Math.sin(a*Math.PI/12));if(x>=0&&x<w&&y>=0&&y<h){const v=(a%2)*255;px[(y*w+x)*3]=px[(y*w+x)*3+1]=px[(y*w+x)*3+2]=v;}}}
      out.push({w,h,px});}
    rows.push(out);}
  for(const name of ["Six stops","Scattered sunset","Black and white stops","Two stops close together","Stops in one corner"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));row(S,C,W,H);}
  const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops"));
  for(const same of [true,false])for(const s of [0.3,0.1,0.02])
    row(S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),C.map((c,i)=>i===1&&same?C[0]:c),W,H);
  print(JSON.stringify(rows));
}else{
const GX=30,GY=20;
function sample(at,W,H){const out=[];for(let i=0;i<GX;++i)for(let j=0;j<GY;++j)out.push(at((i+.5)/GX*W,(j+.5)/GY*H));return out;}
function apart(a,b){let most=0;for(let i=0;i<a.length;++i)for(let k=0;k<3;++k)most=Math.max(most,Math.abs(a[i][k]-b[i][k]));return most;}
const three=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(f).join(", "):"none";};
function scattered(n,blackOrWhite,pairs){const W=1+rand(),H=1,S=[],C=[];
  for(let i=0;i<n;++i){if(pairs&&i%2){const a=2*Math.PI*rand();S.push([S[i-1][0]+0.02*Math.cos(a),S[i-1][1]+0.02*Math.sin(a)]);}else S.push([rand()*W,rand()*H]);
    const v=+(rand()<0.5);C.push(blackOrWhite?[v,v,v]:[rand(),rand(),rand()]);}
  return {W,H,S,C};}

print("1. The most any colors from 0 to 1 could be past the stops, anywhere in the box: 150 gradients of 3 to 24");
print("scattered stops, then 150 of pairs of stops 0.02 apart; in 1 of 2, 9 of 10 and at worst, and how many solved.");
for(const [label,way] of WAYS){const cells=[];
  for(const pairs of [false,true]){seed=4242;const all=[];
    for(let t=0;t<150;++t){const n=3+Math.floor(rand()*22),{W,H,S,C}=scattered(n,true,pairs),at=fit(S,C,way,true);if(!at)continue;
      let most=0;for(let i=0;i<24;++i)for(let j=0;j<16;++j)most=Math.max(most,(at((i+.5)/24*W,(j+.5)/16*H).reduce((t,v)=>t+Math.abs(v),0)-1)/2);all.push(most);}
    cells.push(three(all)+" of "+all.length);}
  print([label,...cells].join(" | "));}
print("");

print("2. A stop added where the gradient already has its color: how far the gradient changes. 200 gradients of 3 to 12");
print("scattered stops, a place each; in 1 of 2, 9 of 10 and at worst.");
for(const [label,way] of WAYS){seed=4242;const all=[];
  for(let t=0;t<200;++t){const {W,H,S,C}=scattered(3+Math.floor(rand()*10),false,false);let place;
    do place=[rand()*W,rand()*H];while(!S.every(q=>Math.hypot(q[0]-place[0],q[1]-place[1])>=0.03));
    const before=fit(S,C,way);if(!before)continue;const S2=S.concat([place]),after=fit(S2,C.concat([before(place[0],place[1])]),way);if(!after)continue;
    all.push(apart(sample(before,W,H),sample(after,W,H)));}
  print([label,three(all)+" of "+all.length].join(" | "));}
print("");

const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops")),without=(S,i)=>S.filter((_,j)=>j!==i);
print("3. Two stops brought together: \"Six stops\", its second stop moved toward its first. With the first's color, how");
print("far the gradient is from the one without it; then with its own color, how far past the stops' components.");
print(["share of the way apart",...WAYS.map(w=>w[0])].join(" | "));
for(const s of [1,0.5,0.2,0.1,0.05,0.02,0.01,0.001]){const S2=S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),C2=C.map((c,i)=>i===1?C[0]:c);
  print([s,...WAYS.map(([,way])=>{const a=fit(S2,C2,way),b=fit(without(S,1),without(C,1),way),c=fit(S2,C,way);return a&&b&&c?f(apart(sample(a,W,H),sample(b,W,H)))+", "+f(past(C,sample(c,W,H))):"no solve";})].join(" | "));}
print("");

print("4. The presets: how far past the stops' components, and the colors kept against the first way.");
print(["preset",...WAYS.map(w=>w[0])].join(" | "));
for(const p of PRESETS){const {W,H,S,C}=box(p);let base;
  print([p.name,...WAYS.map(([,way])=>{const at=fit(S,C,way);if(!at)return "no solve";const g=sample(at,W,H);base=base||spread(g);return f(past(C,g))+", "+Math.round(100*spread(g)/base)+"%";})].join(" | "));}
}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(f"const IMAGE = {json.dumps(bool(image))};\nconst PRESETS = " + json.dumps(presets) + ";\n" + helpers + SCALES)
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
