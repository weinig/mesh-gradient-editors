#!/usr/bin/env python3
"""A tension for each stop, looked at harder: whether the solve can fail, a disc sized from the nearest stop too,
and a nearest distance that changes smoothly.

Takes the presets from the freeform editor's source and runs in JavaScriptCore's shell, so it needs no browser:
python3 prototypes/tension-spline/each.py
"""

import json
import os
import re
import subprocess
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"

# The presets whose stops are all opaque sRGB colors, as plane.py takes them.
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

MEASURE = r"""
const GAMMA=0.5772156649015329;
function tense(x){
  if(x<=2){const t=x*x/4,l=Math.log(x/2)+GAMMA;let term=1,h=0,sum=0;if(!x)return 0;
    for(let k=1;k<=16;++k){term*=t/(k*k);h+=1/k;sum+=term*(h-l);}return sum;}
  const u=2/x;
  return Math.exp(-x)/Math.sqrt(x)*(1.25331414+u*(-0.07832358+u*(0.02189568+u*(-0.01062446+u*(0.00587872+u*(-0.00251540+u*0.00053208))))))+Math.log(x/2)+GAMMA;}
// Solves A X = B in place, with partial pivoting; B has any number of columns. Returns the smallest pivot over the
// largest, which is 0 when the solve fails.
function solve(A,B,n){
  const m=B[0].length;let least=Infinity,most=0;
  for(let i=0;i<n;++i){let p=i;for(let r=i+1;r<n;++r)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[B[i],B[p]]=[B[p],B[i]];
    const pv=Math.abs(A[i][i]);least=Math.min(least,pv);most=Math.max(most,pv);if(!pv)return 0;
    for(let r=i+1;r<n;++r){const f=A[r][i]/A[i][i];if(!f)continue;for(let c=i;c<n;++c)A[r][c]-=f*A[i][c];for(let k=0;k<m;++k)B[r][k]-=f*B[i][k];}}
  for(let i=n-1;i>=0;--i){for(let k=0;k<m;++k){let v=B[i][k];for(let c=i+1;c<n;++c)v-=A[i][c]*B[c][k];B[i][k]=v/A[i][i];}}
  return least/most;}
// A stop's distance to its nearest: the least, or with a power p the smooth least, (sum of d^-p)^(-1/p), which is
// under the least and changes smoothly as the stops move.
function nearest(S,i,p){
  const d=S.filter((_,j)=>j!==i).map(o=>Math.hypot(S[i][0]-o[0],S[i][1]-o[1]));
  if(!p)return Math.min(...d);
  const least=Math.min(...d);if(!least)return 0;
  return least*Math.pow(d.reduce((s,v)=>s+Math.pow(least/v,p),0),-1/p);}
// The places and tensions: each stop's tension k over its nearest distance, and a ring of 8 around it, either
// `ring` of the box's shorter side out or, with `share`, that share of its nearest distance.
function setUp(S,C,o){
  const P=[],V=[],T=[];
  S.forEach((q,i)=>{const d=nearest(S,i,o.power),tau=o.k/d,r=o.share?o.share*d:o.ring;
    P.push(q);V.push(C[i]);T.push(tau);
    // A disc that's a share of the nearest distance has its ring's points about 5% of that distance apart, 8 to 48
    // of them, and from 10% a second ring one step in, which holds the slope across the rim.
    const count=o.share?Math.min(48,Math.max(8,Math.round(2*Math.PI*o.share/0.05))):8;
    const rings=o.share>=0.1&&!o.single?[[r,0],[r*(1-2*Math.PI/count),0.5]]:[[r,0]];
    if(r)for(const [reach,turn] of rings)for(let a=0;a<count;++a){const angle=2*Math.PI*(a+turn)/count;P.push([q[0]+reach*Math.cos(angle),q[1]+reach*Math.sin(angle)]);V.push(C[i]);T.push(tau);}});
  return {P,V,T};}
function matrix(P,T){const n=P.length,A=[];
  for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(tense(T[j]*Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1])));A[i].push(1);}
  A.push(Array(n).fill(1).concat([0]));return A;}
// The gradient on a grid over a box W by H; null if the solve fails.
function gradient(S,C,W,H,o,GX,GY){
  const {P,V,T}=setUp(S,C,o),n=P.length,A=matrix(P,T),B=V.map(c=>c.slice());B.push([0,0,0]);
  const pivots=solve(A,B,n+1);if(!pivots)return null;
  const out=[];
  for(let i=0;i<GX;++i)for(let j=0;j<GY;++j){const x=(i+.5)/GX*W,y=(j+.5)/GY*H,c=B[n].slice();
    for(let q=0;q<n;++q){const u=tense(T[q]*Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<3;++k)c[k]+=u*B[q][k];}
    out.push(c);}
  return {out,pivots,weights:B};}
// The matrix's condition number in the 1-norm, from its inverse.
function condition(P,T){
  const n=P.length+1,A=matrix(P,T),norm=M=>{let most=0;for(let c=0;c<n;++c){let s=0;for(let r=0;r<n;++r)s+=Math.abs(M[r][c]);most=Math.max(most,s);}return most;};
  const a=norm(A),I=A.map((_,i)=>Array.from({length:n},(_,j)=>+(i===j)));
  if(!solve(A,I,n))return Infinity;return a*norm(I);}
function past(C,vals){const lo=[0,1,2].map(k=>Math.min(...C.map(c=>c[k]))),hi=[0,1,2].map(k=>Math.max(...C.map(c=>c[k])));
  let most=0;for(const c of vals)for(let k=0;k<3;++k)most=Math.max(most,lo[k]-c[k],c[k]-hi[k]);return most;}
function spread(vals){const mean=[0,0,0];for(const c of vals)for(let k=0;k<3;++k)mean[k]+=c[k]/vals.length;
  let sum=0;for(const c of vals)for(let k=0;k<3;++k)sum+=(c[k]-mean[k])**2;return Math.sqrt(sum/vals.length);}
const f=v=>v.toFixed(3);
const box=p=>{const sh=Math.min(p.w,p.h),W=p.w/sh,H=p.h/sh;return {W,H,S:p.stops.map(s=>[s[0]*W,s[1]*H]),C:p.stops.map(s=>s[2])};};

// 1. The presets, with the disc and the nearest distance each way.
const WAYS=[
  ["3, disc 1% of the box",{k:3,ring:0.01}],["4, disc 1% of the box",{k:4,ring:0.01}],
  ["3, disc 2% of nearest",{k:3,share:0.02}],["3, disc 5% of nearest",{k:3,share:0.05}],["3, disc 10% of nearest",{k:3,share:0.1}],
  ["4, disc 5% of nearest",{k:4,share:0.05}],
  ["3, smooth 8, disc 5%",{k:3,share:0.05,power:8}],["3, smooth 4, disc 5%",{k:3,share:0.05,power:4}],
];
print("Past the stops' components, and the colors kept against the first column:");
print(["preset",...WAYS.map(w=>w[0])].join(" | "));
for(const p of PRESETS){const {W,H,S,C}=box(p);let base;
  const cells=WAYS.map(([,o])=>{const g=gradient(S,C,W,H,o,45,30);if(!g)return "failed";base=base||spread(g.out);return f(past(C,g.out))+", "+Math.round(100*spread(g.out)/base)+"%";});
  print([p.name,...cells].join(" | "));}
print("");
// Wider discs, up to 40% of the nearest distance, where two stops' discs are still a fifth of the way apart.
const WIDE=[["3, 10%, one ring",{k:3,share:0.1,single:true}],["3, 10%",{k:3,share:0.1}],["3, 20%",{k:3,share:0.2}],["3, 40%",{k:3,share:0.4}],["4, 40%",{k:4,share:0.4}],["6, 40%",{k:6,share:0.4}]];
print("Wider discs: past the stops' components, and the colors kept against a disc of 5% at 3:");
print(["preset",...WIDE.map(w=>w[0])].join(" | "));
for(const p of PRESETS){const {W,H,S,C}=box(p),base=spread(gradient(S,C,W,H,{k:3,share:0.05},45,30).out);
  print([p.name,...WIDE.map(([,o])=>{const g=gradient(S,C,W,H,o,45,30);return g?f(past(C,g.out))+", "+Math.round(100*spread(g.out)/base)+"%":"failed";})].join(" | "));}
print("");

// 2. Random stops: whether the solve fails, how badly conditioned it gets, and how far past the stops it goes.
let seed=12345;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
function trial(kind,n){
  const W=1+rand(),H=1,S=[],C=[];
  for(let i=0;i<n;++i){
    if(kind==="scattered")S.push([rand()*W,rand()*H]);
    else if(kind==="clustered"){const c=i%3?S[i-1]:[rand()*W,rand()*H];S.push(i%3?[c[0]+0.03*(rand()-.5),c[1]+0.03*(rand()-.5)]:c);}
    else if(kind==="on a line"){const t=rand();S.push([t*W,0.2+0.6*t]);}
    else if(kind==="nearly on a line"){const t=rand();S.push([t*W,0.2+0.6*t+1e-4*(rand()-.5)]);}
    else if(kind==="on a grid")S.push([(i%5+.5)/5*W,(Math.floor(i/5)+.5)/5*H]);
    else if(kind==="pairs 0.001 apart"){if(i%2)S.push([S[i-1][0]+0.001,S[i-1][1]]);else S.push([rand()*W,rand()*H]);}
    C.push([rand(),rand(),rand()]);}
  return {W,H,S,C};}
print("Random stops, 200 of each kind with 2 to 24 stops, or for the 40% discs 60 with 2 to 6:");
print("kind | tension, disc | solves failed | worst condition | worst smallest pivot over largest | off the stops | past the stops: median, 9 in 10, worst");
for(const kind of ["scattered","clustered","on a line","nearly on a line","on a grid","pairs 0.001 apart"])
  for(const [label,o] of [["3, 1% of the box",{k:3,ring:0.01}],["3, 5% of nearest",{k:3,share:0.05}],["4, 5% of nearest",{k:4,share:0.05}],["3, 40% of nearest",{k:3,share:0.4}],["3, points",{k:3}]]){
    seed=12345;let failed=0,cond=0,piv=Infinity,off=0;const pasts=[];
    // The wide discs have up to 96 places a stop, so fewer of them: 60, with 2 to 6 stops.
    const wide=o.share>0.1;
    for(let t=0;t<(wide?60:200);++t){const n=2+Math.floor(rand()*(wide?5:23)),{W,H,S,C}=trial(kind,n);
      const g=gradient(S,C,W,H,o,24,16);if(!g){++failed;continue;}
      piv=Math.min(piv,g.pivots);pasts.push(past(C,g.out));
      // How far the solved gradient is from each stop's color at the stop.
      const {P,T}=setUp(S,C,o);
      S.forEach((q,i)=>{const c=g.weights[P.length].slice();for(let j=0;j<P.length;++j){const u=tense(T[j]*Math.hypot(q[0]-P[j][0],q[1]-P[j][1]));for(let k=0;k<3;++k)c[k]+=u*g.weights[j][k];}
        for(let k=0;k<3;++k)off=Math.max(off,Math.abs(c[k]-C[i][k]));});
      if(t<(wide?6:40))cond=Math.max(cond,condition(P,T));}
    pasts.sort((a,b)=>a-b);
    print([kind,label,failed,cond.toExponential(1),piv.toExponential(1),off.toExponential(1),[pasts[pasts.length>>1],pasts[Math.floor(pasts.length*.9)],pasts[pasts.length-1]].map(f).join(", ")].join(" | "));}
print("");

// 3. A stop dragged across the box past the others: how much the gradient changes for a step of 0.002, with the
// nearest distance as it is and smooth.
print("A stop dragged across \"Six stops\" in 400 steps: the most the gradient changes in a step, and the most that change changes from one step to the next");
{const p=PRESETS.find(q=>q.name==="Six stops"),{W,H,S,C}=box(p);
  for(const [label,o] of [["nearest, 3, disc 5%",{k:3,share:0.05}],["smooth 8",{k:3,share:0.05,power:8}],["smooth 4",{k:3,share:0.05,power:4}],["stops' scale 4, disc 1% of the box",null]]){
    let before=null,stepBefore=null,most=0,jerk=0;
    for(let t=0;t<=400;++t){const S2=S.map(q=>q.slice());S2[0]=[0.05*W+0.9*W*t/400,0.1*H+0.8*H*t/400];
      let g;
      if(o)g=gradient(S2,C,W,H,o,24,16).out;
      else{const c=[0,1].map(k=>S2.reduce((s,q)=>s+q[k],0)/S2.length),sc=Math.max(...S2.map(q=>Math.hypot(q[0]-c[0],q[1]-c[1])));
        // One tension for all: the same set-up with every stop's nearest distance replaced by the scale over 4 × 3.
        const P=[],V=[],T=[];S2.forEach((q,i)=>{P.push(q);V.push(C[i]);T.push(4/sc);for(let a=0;a<8;++a){P.push([q[0]+0.01*Math.cos(a*Math.PI/4),q[1]+0.01*Math.sin(a*Math.PI/4)]);V.push(C[i]);T.push(4/sc);}});
        const n=P.length,A=matrix(P,T),B=V.map(v=>v.slice());B.push([0,0,0]);solve(A,B,n+1);g=[];
        for(let i=0;i<24;++i)for(let j=0;j<16;++j){const x=(i+.5)/24*W,y=(j+.5)/16*H,v=B[n].slice();for(let q=0;q<n;++q){const u=tense(T[q]*Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<3;++k)v[k]+=u*B[q][k];}g.push(v);}}
      if(before){const step=g.map((c,i)=>c.map((v,k)=>v-before[i][k]));let m=0;for(const c of step)for(const v of c)m=Math.max(m,Math.abs(v));most=Math.max(most,m);
        if(stepBefore){let j=0;step.forEach((c,i)=>c.forEach((v,k)=>{j=Math.max(j,Math.abs(v-stepBefore[i][k]));}));jerk=Math.max(jerk,j);}
        stepBefore=step;}
      before=g;}
    print([label,most.toFixed(4),jerk.toFixed(4)].join(" | "));}}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const PRESETS = " + json.dumps(presets) + ";\n" + MEASURE)
try:
    print(subprocess.run([jsc, script.name], capture_output=True, text=True, check=True).stdout, end="")
finally:
    os.unlink(script.name)
