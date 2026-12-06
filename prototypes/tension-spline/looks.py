#!/usr/bin/env python3
"""Pictures of the ways side by side, to look at what the numbers stand in for.

python3 prototypes/tension-spline/looks.py out.png            the presets, a row each
python3 prototypes/tension-spline/looks.py --meet out.png     two stops brought together, a row for each distance

Across: the thin plate spline; one tension, 4 in the stops' scale; each stop's own tension of 3, 5 and 8 with a
disc of 5%. Colors past 0 or 1 are clipped. Takes the sums from each.py and moves.py; needs no browser.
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
meet = "--meet" in sys.argv
image = [a for a in sys.argv[1:] if not a.startswith("--")][0]
each = open(os.path.join(here, "each.py")).read()
moves = open(os.path.join(here, "moves.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
fit = moves[moves.index('MOVES = r"""') + len('MOVES = r"""'):moves.index("const GX=")]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

LOOKS = r"""
const WAYS=[S=>({thin:true}),S=>({tau:4/scaleOf(S)}),S=>({k:3,share:0.05,count:6}),S=>({k:5,share:0.05,count:6}),S=>({k:8,share:0.05,count:6})];
const rows=[];
function row(S,C,W,H){const w=Math.round(120*W),h=120,out=[];
  for(const o of WAYS){const at=S.length<3&&o(S).thin?null:fit(S,C,o(S)),px=[];
    for(let j=0;j<h;++j)for(let i=0;i<w;++i){const c=at?at((i+.5)/w*W,(j+.5)/h*H):[1,1,1];for(let k=0;k<3;++k)px.push(Math.max(0,Math.min(255,Math.round(255*c[k]))));}
    // The stops, as small rings.
    for(const q of S){const cx=Math.round(q[0]/W*w),cy=Math.round(q[1]/H*h);for(let a=0;a<24;++a){const x=cx+Math.round(3*Math.cos(a*Math.PI/12)),y=cy+Math.round(3*Math.sin(a*Math.PI/12));if(x>=0&&x<w&&y>=0&&y<h){const v=(a%2)*255;px[(y*w+x)*3]=px[(y*w+x)*3+1]=px[(y*w+x)*3+2]=v;}}}
    out.push({w,h,px});}
  rows.push(out);}
if(MEET){const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops"));
  for(const same of [true,false])for(const s of [1,0.3,0.1,0.02])
    row(S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),C.map((c,i)=>i===1&&same?C[0]:c),W,H);
}else for(const name of ["Four stops","Six stops","Scattered sunset","Black and white stops","Two stops close together","Stops in one corner","Stops on a line"]){
  const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));row(S,C,W,H);}
print(JSON.stringify(rows));
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(f"const MEET = {json.dumps(meet)};\nconst PRESETS = " + json.dumps(presets) + ";\n" + helpers + fit + LOOKS)
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    if result.returncode:
        print(result.stdout[-2000:], result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)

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
