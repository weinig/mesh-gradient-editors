#!/usr/bin/env python3
"""How far a gradient drawn small and scaled up, color by color between four texels, is from the gradient itself, for
the definition and the biharmonic series, with the freeform editor's own functions. In script, in double precision.

python3 prototypes/fast/small.py
"""

import os
import subprocess
import sys
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
source = open(os.path.join(here, "solve.py")).read()
exec(source[:source.index("with tempfile")].replace("os.path.abspath(__file__)", repr(os.path.join(here, "solve.py"))))
cases = MEASURE[:MEASURE.index("const time=")]
script = script[:script.index(MEASURE)] + cases + r"""
// Against the box's longer side: 256 across is a texel to 8 pixels of a view 2048 across.
const WIDE=[512,256,128,64], sizes=WIDE.map(()=>[0,0]);
for(const c of cases.filter(c=>c.S.length<=16)){const d=now.gradient(c.S,c.C,c.W,c.H,1,"hull"),table=now.series(c.S,c.C,c.W,c.H),long=Math.max(c.W,c.H);
  const at=[p=>d.at(...p),p=>now.tableColor(table,64,32,[p[0]/c.W,p[1]/c.H])];
  const points=[];for(let i=0;i<500;++i)points.push([rand()*c.W,rand()*c.H]);
  // And close around the stops, where the sheet curves most.
  for(const s of c.S)for(let i=0;i<24;++i){const a=rand()*7,r=.03*rand()**2,p=[s[0]+r*Math.cos(a),s[1]+r*Math.sin(a)];if(p[0]>0&&p[0]<c.W&&p[1]>0&&p[1]<c.H)points.push(p);}
  const line=[c.name];
  for(const color of at){const own=points.map(color);WIDE.forEach((wide,w)=>{const nx=Math.round(wide*c.W/long),ny=Math.max(1,Math.round(wide*c.H/long)),kept=new Map();
    const texel=(i,j)=>{i=Math.min(Math.max(i,0),nx-1);j=Math.min(Math.max(j,0),ny-1);const k=i*ny+j;if(!kept.has(k))kept.set(k,color([(i+.5)/nx*c.W,(j+.5)/ny*c.H]));return kept.get(k);};
    let worst=0;points.forEach((p,q)=>{const x=p[0]/c.W*nx-.5,y=p[1]/c.H*ny-.5,i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=texel(i,j),b=texel(i+1,j),e=texel(i,j+1),f=texel(i+1,j+1);
      for(let k=0;k<4;++k)worst=Math.max(worst,Math.abs((a[k]*(1-u)+b[k]*u)*(1-v)+(e[k]*(1-u)+f[k]*u)*v-own[q][k]));});
    line.push((worst*255).toFixed(2));});}
  print("| "+line.join(" | ")+" |");}
"""
script = script.replace("return {gradient,series,colorHull}", "return {gradient,series,colorHull,tableColor}")
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as file:
    file.write(script)
try:
    print("The furthest any color is off, in steps of 1/255:\n")
    print("| | Definition, 512 across | 256 | 128 | 64 | Series, 512 across | 256 | 128 | 64 |\n|---|---|---|---|---|---|---|---|---|")
    result = subprocess.run([scope["jsc"], file.name], capture_output=True, text=True)
    print(result.stdout, end="")
    if result.returncode:
        sys.exit(result.stderr[-2000:] + result.stdout[-500:])
finally:
    os.unlink(file.name)
