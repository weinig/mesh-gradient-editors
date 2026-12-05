#!/usr/bin/env python3
"""The least tension that keeps the biharmonic series within 0.01 of the stops' colors, for each preset.

Takes the series' sums and the presets from the freeform editor's source and runs them in JavaScriptCore's shell,
so it needs no browser: python3 prototypes/overshoot/least_tension.py
"""

import json
import os
import re
import subprocess
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"

# The series' sums, as the editor has them.
sums = source[source.index("const seriesQuartic"):source.index("// A place folded")]

# The presets whose stops are all opaque sRGB colors, which is all but those about alpha and missing components.
presets = []
body = source[source.index("const PRESETS"):]
body = body[:body.index("\nfunction ")]
for match in re.finditer(r'name: "([^"]+)",.*?state: \{(.*?)\n        \},', body, re.S):
    name, state = match.groups()
    size = re.search(r"width: (\d+), height: (\d+)", state)
    stops = re.findall(r'stop\(([-\d.]+), ([-\d.]+), "#([0-9a-fA-F]{6})"(?:, (\d+))?\)', state)
    if not size or len(stops) < 2 or len(stops) != state.count("stop("):
        continue
    presets.append({"name": name, "w": int(size.group(1)), "h": int(size.group(2)),
                    "stops": [[float(x), float(y), [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]] for x, y, c, _ in stops]})

# Fits the series to a preset's stops, as points or as discs of 1%, in sRGB's components, and from a table of 48
# cosines finds how far past the stops' components it goes and how far its colors are from their average.
MEASURE = r"""
function solve(A,B,n){ // A n*n, B n rows of 3
  for(let i=0;i<n;++i){let p=i;for(let r=i+1;r<n;++r)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[B[i],B[p]]=[B[p],B[i]];
    for(let r=i+1;r<n;++r){const f=A[r][i]/A[i][i];if(!f)continue;for(let c=i;c<n;++c)A[r][c]-=f*A[i][c];for(let k=0;k<3;++k)B[r][k]-=f*B[i][k];}}
  for(let i=n-1;i>=0;--i){for(let k=0;k<3;++k){let v=B[i][k];for(let c=i+1;c<n;++c)v-=A[i][c]*B[c][k];B[i][k]=v/A[i][i];}}
  return B;}
const fold=(v,l)=>{const t=((v%(2*l))+2*l)%(2*l);return t>l?2*l-t:t;};
function measure(p,tau,disc){
  const sh=Math.min(p.w,p.h),W=p.w/sh,H=p.h/sh;
  const P=[],C=[];
  for(const [x,y,c] of p.stops){P.push([fold(x*W,W),fold(y*H,H)]);C.push(c);if(disc)for(let k=0;k<8;++k){P.push([fold(x*W+0.01*Math.cos(k*Math.PI/4),W),fold(y*H+0.01*Math.sin(k*Math.PI/4),H)]);C.push(c);}}
  const n=P.length,A=[],B=[];
  for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(seriesPull(W,H,P[i],P[j],tau));A[i].push(1);B.push(C[i].slice());}
  A.push(Array(n).fill(1).concat([0]));B.push([0,0,0]);
  const sol=solve(A,B,n+1);
  // table of 48 cosines
  const N=48,T=new Float64Array(N*N*3);
  const cx=P.map(([x])=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*x/W))),cy=P.map(([,y])=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*y/H)));
  for(let m=0;m<N;++m)for(let q=0;q<N;++q){if(!m&&!q)continue;const l=(m*Math.PI/W)**2+(q*Math.PI/H)**2,sc=(m?2:1)*(q?2:1)/(l*(l+tau*tau));
    for(let i=0;i<n;++i){const wv=sc*cx[i][m]*cy[i][q];for(let k=0;k<3;++k)T[(m*N+q)*3+k]+=wv*sol[i][k];}}
  for(let k=0;k<3;++k)T[k]=sol[n][k];
  const lo=[0,1,2].map(k=>Math.min(...p.stops.map(s=>s[2][k]))),hi=[0,1,2].map(k=>Math.max(...p.stops.map(s=>s[2][k])));
  let past=0,sum=0,mean=[0,0,0];const vals=[];
  const GX=45,GY=30;
  const X=Array.from({length:GX},(_,i)=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*(i+.5)/GX))),Y=Array.from({length:GY},(_,j)=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*(j+.5)/GY)));
  for(let i=0;i<GX;++i)for(let j=0;j<GY;++j){const c=[0,0,0];for(let m=0;m<N;++m){const xa=X[i][m];for(let q=0;q<N;++q){const wv=xa*Y[j][q];c[0]+=wv*T[(m*N+q)*3];c[1]+=wv*T[(m*N+q)*3+1];c[2]+=wv*T[(m*N+q)*3+2];}}
    for(let k=0;k<3;++k){past=Math.max(past,lo[k]-c[k],c[k]-hi[k]);mean[k]+=c[k]/(GX*GY);}vals.push(c);}
  for(const c of vals)for(let k=0;k<3;++k)sum+=(c[k]-mean[k])**2;
  return {past,spread:Math.sqrt(sum/vals.length)};
}
const TAUS=[0,2,3,4,6,8,12,16,24,32,48,64,96];
// The least tension that keeps a preset within 0.01, and how much of the colors' spread it keeps.
function least(p,disc){const base=measure(p,0,disc);
  for(const tau of TAUS){const r=measure(p,tau,disc);if(r.past<0.01)return {tau,kept:Math.round(100*r.spread/base.spread)+"%"};}
  return {tau:NaN,kept:""};}
// How far the stops reach: the longer side of the box around them, in the gradient box's shorter side.
function reach(p){const sh=Math.min(p.w,p.h),xs=p.stops.map(s=>s[0]*p.w/sh),ys=p.stops.map(s=>s[1]*p.h/sh);
  return Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys));}
print("preset | stops | nearest apart: mean, least | reach | least tension for under 0.01, points; discs | times mean nearest, discs | times reach, discs | spread kept, discs");
for(const p of PRESETS){const sh=Math.min(p.w,p.h);
  const d=p.stops.map((a,i)=>Math.min(...p.stops.filter((_,j)=>j!==i).map(b=>Math.hypot((a[0]-b[0])*p.w/sh,(a[1]-b[1])*p.h/sh))));
  const dm=d.reduce((x,y)=>x+y)/d.length,dl=Math.min(...d);
  const points=least(p,false),discs=least(p,true),r=reach(p);
  print([p.name,p.stops.length,dm.toFixed(2)+", "+dl.toFixed(2),r.toFixed(2),points.tau+"; "+discs.tau,(discs.tau*dm).toFixed(1),(discs.tau*r).toFixed(1),discs.kept].join(" | "));}
// The same stops drawn in toward a corner of the box, or toward its middle, to a share of where they were.
print("");
print("preset | toward | share | reach | least tension, discs | times reach | spread kept");
for(const name of ["Six stops","Four stops","Scattered sunset"]){const p=PRESETS.find(q=>q.name===name);
  for(const [toward,at] of [["corner",[0.04,0.04]],["middle",[0.5,0.5]]])for(const share of [1,0.75,0.5,0.35,0.25]){
    if(share===1&&toward==="middle")continue;
    const q={...p,stops:p.stops.map(([x,y,c])=>[at[0]+(x-at[0])*share,at[1]+(y-at[1])*share,c])};
    const found=least(q,true),r=reach(q);
    print([name,share===1?"as it is":toward,share,r.toFixed(2),found.tau,(found.tau*r).toFixed(1),found.kept].join(" | "));}}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(sums + "\nconst PRESETS = " + json.dumps(presets) + ";\n" + MEASURE)
try:
    print(subprocess.run([jsc, script.name], capture_output=True, text=True, check=True).stdout, end="")
finally:
    os.unlink(script.name)
