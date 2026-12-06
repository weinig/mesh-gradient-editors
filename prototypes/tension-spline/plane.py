#!/usr/bin/env python3
"""The spline in tension in the whole plane, beside the biharmonic series with tension in its box.

Takes the series' sums and the presets from the freeform editor's source and runs them in JavaScriptCore's shell,
so it needs no browser: python3 prototypes/tension-spline/plane.py
"""

import json
import os
import re
import subprocess
import sys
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

# The measurement.
MEASURE = r"""
function solve(A,B,n){
  for(let i=0;i<n;++i){let p=i;for(let r=i+1;r<n;++r)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[B[i],B[p]]=[B[p],B[i]];
    for(let r=i+1;r<n;++r){const f=A[r][i]/A[i][i];if(!f)continue;for(let c=i;c<n;++c)A[r][c]-=f*A[i][c];for(let k=0;k<3;++k)B[r][k]-=f*B[i][k];}}
  for(let i=n-1;i>=0;--i){for(let k=0;k<3;++k){let v=B[i][k];for(let c=i+1;c<n;++c)v-=A[i][c]*B[c][k];B[i][k]=v/A[i][i];}}
  return B;}
const fold=(v,l)=>{const t=((v%(2*l))+2*l)%(2*l);return t>l?2*l-t:t;};
const GAMMA=0.5772156649015329;
// What a stop does to the spline in tension, at a distance: K0(x) + ln(x / 2) + γ, with x the tension times the
// distance. It's 0 at the stop and (x / 2)² (1 − γ − ln(x / 2)) near it, the thin plate spline's r² log r, and
// ln(x / 2) + γ far away. From K0's series up to 2, and its asymptotic form past that (Abramowitz and Stegun 9.8.6).
function tense(x){
  if(x<=2){const t=x*x/4,l=Math.log(x/2)+GAMMA;let term=1,h=0,sum=0;if(!x)return 0;
    for(let k=1;k<=16;++k){term*=t/(k*k);h+=1/k;sum+=term*(h-l);}return sum;}
  const u=2/x;
  return Math.exp(-x)/Math.sqrt(x)*(1.25331414+u*(-0.07832358+u*(0.02189568+u*(-0.01062446+u*(0.00587872+u*(-0.00251540+u*0.00053208))))))+Math.log(x/2)+GAMMA;}
// The places a preset's stops hold: their points, and with discs a ring of 8 around each, 1% out.
function places(p,disc,folded){
  const sh=Math.min(p.w,p.h),W=p.w/sh,H=p.h/sh,P=[],C=[];
  const at=(x,y)=>folded?[fold(x,W),fold(y,H)]:[x,y];
  for(const [x,y,c] of p.stops){P.push(at(x*W,y*H));C.push(c);if(disc)for(let k=0;k<8;++k){P.push(at(x*W+0.01*Math.cos(k*Math.PI/4),y*H+0.01*Math.sin(k*Math.PI/4)));C.push(c);}}
  return {W,H,P,C};}
const GX=IMAGE?150:45,GY=IMAGE?100:30;
// The series in its box, on a grid of the box: from a table of 48 cosines.
function series(p,tau,disc){
  const {W,H,P,C}=places(p,disc,true),n=P.length,A=[],B=[];
  for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(seriesPull(W,H,P[i],P[j],tau));A[i].push(1);B.push(C[i].slice());}
  A.push(Array(n).fill(1).concat([0]));B.push([0,0,0]);
  const sol=solve(A,B,n+1),N=48,T=new Float64Array(N*N*3);
  const cx=P.map(([x])=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*x/W))),cy=P.map(([,y])=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*y/H)));
  for(let m=0;m<N;++m)for(let q=0;q<N;++q){if(!m&&!q)continue;const l=(m*Math.PI/W)**2+(q*Math.PI/H)**2,sc=(m?2:1)*(q?2:1)/(l*(l+tau*tau));
    for(let i=0;i<n;++i){const wv=sc*cx[i][m]*cy[i][q];for(let k=0;k<3;++k)T[(m*N+q)*3+k]+=wv*sol[i][k];}}
  for(let k=0;k<3;++k)T[k]=sol[n][k];
  const X=Array.from({length:GX},(_,i)=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*(i+.5)/GX))),Y=Array.from({length:GY},(_,j)=>Array.from({length:N},(_,m)=>Math.cos(m*Math.PI*(j+.5)/GY)));
  const out=[];
  for(let i=0;i<GX;++i)for(let j=0;j<GY;++j){const c=[0,0,0];for(let m=0;m<N;++m){const xa=X[i][m];for(let q=0;q<N;++q){const wv=xa*Y[j][q];c[0]+=wv*T[(m*N+q)*3];c[1]+=wv*T[(m*N+q)*3+1];c[2]+=wv*T[(m*N+q)*3+2];}}out.push(c);}
  return out;}
// The spline in the whole plane, on the same grid: with tension a constant and a weight for each place, the
// weights adding up to 0; with none the thin plate spline, r² log r and a plane.
function plane(p,tau,disc){
  const {W,H,P,C}=places(p,disc,false),n=P.length,A=[],B=[];
  const U=r=>tau?tense(tau*r):(r?r*r*Math.log(r):0);
  const extra=tau?1:3;
  for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(U(Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1])));A[i].push(1);if(!tau)A[i].push(P[i][0],P[i][1]);B.push(C[i].slice());}
  for(let e=0;e<extra;++e){A.push(P.map(q=>e?q[e-1]:1).concat(Array(extra).fill(0)));B.push([0,0,0]);}
  const sol=solve(A,B,n+extra),out=[];
  for(let i=0;i<GX;++i)for(let j=0;j<GY;++j){const x=(i+.5)/GX*W,y=(j+.5)/GY*H,c=sol[n].slice();
    if(!tau)for(let k=0;k<3;++k)c[k]+=sol[n+1][k]*x+sol[n+2][k]*y;
    for(let q=0;q<n;++q){const u=U(Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<3;++k)c[k]+=u*sol[q][k];}
    out.push(c);}
  return out;}
function past(p,vals){const lo=[0,1,2].map(k=>Math.min(...p.stops.map(s=>s[2][k]))),hi=[0,1,2].map(k=>Math.max(...p.stops.map(s=>s[2][k])));
  let most=0;for(const c of vals)for(let k=0;k<3;++k)most=Math.max(most,lo[k]-c[k],c[k]-hi[k]);return most;}
function apart(a,b){let most=0;a.forEach((c,i)=>{for(let k=0;k<3;++k)most=Math.max(most,Math.abs(c[k]-b[i][k]));});return most;}
const f=v=>v.toFixed(3);
// How far a grid's colors are from their average, root mean square.
function spread(vals){const mean=[0,0,0];for(const c of vals)for(let k=0;k<3;++k)mean[k]+=c[k]/vals.length;
  let sum=0;for(const c of vals)for(let k=0;k<3;++k)sum+=(c[k]-mean[k])**2;return Math.sqrt(sum/vals.length);}
if(IMAGE){
  // For a picture: each of three presets as the series with no tension, the series at 12, the thin plate spline,
  // and the spline in tension at 4, 8 and 12, all but the thin plate spline with discs.
  const out=[];
  for(const name of ["Six stops","Scattered sunset","Two stops close together","Stops in one corner"]){const p=PRESETS.find(q=>q.name===name);
    out.push([series(p,0,true),series(p,12,true),plane(p,0,false),plane(p,4,true),plane(p,8,true),plane(p,12,true)]);}
  print(JSON.stringify({GX,GY,rows:out}));
} else {
// The least tension that keeps the plane's gradient within 0.01, in the box's shorter side, and the same times
// the stops' own scale, which is how far the farthest is from their center: for each preset, and for three with
// their stops drawn in toward a corner or the middle.
const TAUS=[1,1.5,2,3,4,6,8,12,16,24,32,48,64,96];
function scaleOf(p){const sh=Math.min(p.w,p.h),P=p.stops.map(s=>[s[0]*p.w/sh,s[1]*p.h/sh]);
  const c=[0,1].map(k=>P.reduce((sum,q)=>sum+q[k],0)/P.length);return Math.max(...P.map(q=>Math.hypot(q[0]-c[0],q[1]-c[1])));}
function leastPlane(p,disc){for(const tau of TAUS)if(past(p,plane(p,tau,disc))<0.01)return tau;return NaN;}
print("The plane's least tension for under 0.01: preset | scale | points: tension, times scale | discs: tension, times scale");
for(const p of PRESETS){const sc=scaleOf(p),a=leastPlane(p,false),b=leastPlane(p,true);
  print([p.name,sc.toFixed(2),a+", "+(a*sc).toFixed(1),b+", "+(b*sc).toFixed(1)].join(" | "));}
print("");
print("The same, discs, with the stops drawn in: preset | toward | share | scale | tension | times scale");
for(const name of ["Six stops","Four stops","Scattered sunset"]){const p=PRESETS.find(q=>q.name===name);
  for(const [toward,at] of [["corner",[0.04,0.04]],["middle",[0.5,0.5]]])for(const share of [1,0.75,0.5,0.35,0.25]){
    if(share===1&&toward==="middle")continue;
    const q={...p,stops:p.stops.map(([x,y,c])=>[at[0]+(x-at[0])*share,at[1]+(y-at[1])*share,c])};
    const sc=scaleOf(q),tau=leastPlane(q,true);
    print([name,share===1?"as it is":toward,share,sc.toFixed(2),tau,(tau*sc).toFixed(1)].join(" | "));}}
print("");
// Each stop with a tension of its own: k over the distance to its nearest stop, which its ring has too. It's no
// longer one sheet's equation, and the solve's matrix isn't symmetric.
function own(p,k,disc){
  const sh=Math.min(p.w,p.h),W=p.w/sh,H=p.h/sh,P=[],C=[],T=[];
  const S0=p.stops.map(s=>[s[0]*W,s[1]*H]);
  S0.forEach((q,i)=>{const d=Math.min(...S0.filter((_,j)=>j!==i).map(o=>Math.hypot(q[0]-o[0],q[1]-o[1]))),tau=k/d;
    P.push(q);C.push(p.stops[i][2]);T.push(tau);
    if(disc)for(let a=0;a<8;++a){P.push([q[0]+0.01*Math.cos(a*Math.PI/4),q[1]+0.01*Math.sin(a*Math.PI/4)]);C.push(p.stops[i][2]);T.push(tau);}});
  const n=P.length,A=[],B=[];
  for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(tense(T[j]*Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1])));A[i].push(1);B.push(C[i].slice());}
  A.push(Array(n).fill(1).concat([0]));B.push([0,0,0]);
  const sol=solve(A,B,n+1),out=[];
  for(let i=0;i<GX;++i)for(let j=0;j<GY;++j){const x=(i+.5)/GX*W,y=(j+.5)/GY*H,c=sol[n].slice();
    for(let q=0;q<n;++q){const u=tense(T[q]*Math.hypot(x-P[q][0],y-P[q][1]));for(let k2=0;k2<3;++k2)c[k2]+=u*sol[q][k2];}
    out.push(c);}
  return out;}
print("Discs: past the stops' components, and the colors kept against a tension of 4 in the stops' scale: 4 and 6 in the stops' scale, and 2, 3, 4 and 6 over each stop's distance to its nearest");
for(const p of PRESETS){const sc=scaleOf(p),base=spread(plane(p,4/sc,true));
  const cell=v=>f(past(p,v))+", "+Math.round(100*spread(v)/base)+"%";
  print([p.name,cell(plane(p,4/sc,true)),cell(plane(p,6/sc,true)),cell(own(p,2,true)),cell(own(p,3,true)),cell(own(p,4,true)),cell(own(p,6,true))].join(" | "));}
print("");
print("Discs: the colors kept, against the series with no tension: the series at 12, and the plane at 4, 8 and 12");
for(const p of PRESETS){const base=spread(series(p,0,true)),pc=v=>Math.round(100*spread(v)/base)+"%";
  print([p.name,pc(series(p,12,true)),pc(plane(p,4,true)),pc(plane(p,8,true)),pc(plane(p,12,true))].join(" | "));}
print("");
for(const disc of [false,true]){
  print((disc?"Discs":"Points")+": past the stops' components in the plane, in the box, and how far apart the two are");
  print(["preset",...[0,4,8,12,16,24].map(t=>"tension "+t)].join(" | "));
  for(const p of PRESETS){const cells=[];
    for(const tau of [0,4,8,12,16,24]){const a=plane(p,tau,disc),b=series(p,tau,disc);cells.push(f(past(p,a))+", "+f(past(p,b))+", "+f(apart(a,b)));}
    print([p.name,...cells].join(" | "));}
  print("");}
// The same stops in another box: the box twice as wide, the stops where they were in its left half.
print("Discs: how far the gradient over the first box changes when the box is made twice as wide, in the plane and in the box");
print(["preset",...[0,4,8,12,16,24].map(t=>"tension "+t)].join(" | "));
for(const p of PRESETS){const wide={...p,w:2*p.w,stops:p.stops.map(([x,y,c])=>[x/2,y,c])},cells=[];
  const left=vals=>vals.filter((_,i)=>Math.floor(i/GY)<GX/2-0.5);
  const half=vals=>{const out=[];for(let i=0;i<Math.floor(GX/2);++i)for(let j=0;j<GY;++j)out.push(vals[i*GY+j]);return out;};
  // The wide box's grid has half as many columns over the first box, so compare at every second column of the first.
  const every=vals=>{const out=[];for(let i=0;i<Math.floor(GX/2);++i)for(let j=0;j<GY;++j){const a=vals[(2*i)*GY+j],b=vals[(2*i+1)*GY+j];out.push([0,1,2].map(k=>0.5*(a[k]+b[k])));}return out;};
  for(const tau of [0,4,8,12,16,24]){
    cells.push(f(apart(every(plane(p,tau,true)),half(plane(wide,tau,true))))+", "+f(apart(every(series(p,tau,true)),half(series(wide,tau,true)))));}
  print([p.name,...cells].join(" | "));}
}
"""

image = sys.argv[sys.argv.index("--image") + 1] if "--image" in sys.argv else None
with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(f"const IMAGE = {json.dumps(bool(image))};\n" + sums + "\nconst PRESETS = " + json.dumps(presets) + ";\n" + MEASURE)
try:
    output = subprocess.run([jsc, script.name], capture_output=True, text=True, check=True).stdout
    if image:
        # Needs Pillow. A row for each preset, clipped to sRGB.
        from PIL import Image
        data = json.loads(output)
        width, height, rows = data["GX"], data["GY"], data["rows"]
        sheet = Image.new("RGB", (len(rows[0]) * (width + 4), len(rows) * (height + 4)), "white")
        for y, row in enumerate(rows):
            for x, grid in enumerate(row):
                tile = Image.new("RGB", (width, height))
                tile.putdata([tuple(round(255 * min(max(grid[i * height + j][k], 0), 1)) for k in range(3))
                              for j in range(height) for i in range(width)])
                sheet.paste(tile, (x * (width + 4), y * (height + 4)))
        sheet.resize((sheet.width * 2, sheet.height * 2)).save(image)
    else:
        print(output, end="")
finally:
    os.unlink(script.name)
