#!/usr/bin/env python3
"""The plate within the stops' colors as a table of cosines, for a box with mirrored edges: the biharmonic series'
gradient, bounded. Asks how many steps a simple method needs, to see whether an editor could draw it.

The method is the alternating direction method of multipliers. One copy of the gradient is the series' table, free
to go past the range but paying for it; the other is the same gradient cut off to the range; a running correction
pulls the two together. The table's step is a division per cosine and a small solve for the stops, as the series'
own is; the cut-off copy's is a clamp per sample.

python3 prototypes/obstacle/cosines.py        no browser: it runs in JavaScriptCore's shell
"""

import json
import os
import re
import subprocess
import sys
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
each = open(os.path.join(here, "..", "tension-spline", "each.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

COSINES = r"""
// A box `aspect` by 1 with N samples each way at (i + 1/2) / N, and cosines m, n < N.
function setUp(N,aspect,S){
  const cos=Array.from({length:N},(_,m)=>Float64Array.from({length:N},(_,i)=>Math.cos(m*Math.PI*(i+.5)/N)));
  const eps=m=>m?2:1,lambda=new Float64Array(N*N);
  for(let m=0;m<N;++m)for(let n=0;n<N;++n)lambda[m*N+n]=((m*Math.PI/aspect)**2+(n*Math.PI)**2)**2*aspect;
  // Each stop's cosines at its own place, times eps eps.
  const stops=S.map(q=>{const b=new Float64Array(N*N);for(let m=0;m<N;++m)for(let n=0;n<N;++n)b[m*N+n]=Math.cos(m*Math.PI*q[0]/aspect)*Math.cos(n*Math.PI*q[1]);return b;});
  const ee=new Float64Array(N*N);for(let m=0;m<N;++m)for(let n=0;n<N;++n)ee[m*N+n]=eps(m)*eps(n);
  return {N,aspect,cos,lambda,stops,ee};}
// Samples to cosines and back.
function forward(g,v){const {N,cos,ee}=g,t=new Float64Array(N*N),out=new Float64Array(N*N);
  for(let m=0;m<N;++m){const c=cos[m];for(let j=0;j<N;++j){let s=0;for(let i=0;i<N;++i)s+=c[i]*v[i*N+j];t[m*N+j]=s;}}
  for(let m=0;m<N;++m)for(let n=0;n<N;++n){const c=cos[n];let s=0;for(let j=0;j<N;++j)s+=c[j]*t[m*N+j];out[m*N+n]=s*ee[m*N+n]/(N*N);}
  return out;}
function inverse(g,a){const {N,cos}=g,t=new Float64Array(N*N),out=new Float64Array(N*N);
  for(let m=0;m<N;++m)for(let j=0;j<N;++j){let s=0;for(let n=0;n<N;++n)s+=a[m*N+n]*cos[n][j];t[m*N+j]=s;}
  for(let i=0;i<N;++i)for(let j=0;j<N;++j){let s=0;for(let m=0;m<N;++m)s+=t[m*N+j]*cos[m][i];out[i*N+j]=s;}
  return out;}
// The stops' small matrix for a penalty rho, inverted: sum of ee b_j b_k / (lambda + rho).
function stopsInverse(g,rho){const n=g.stops.length,M=[],I=[];
  for(let j=0;j<n;++j){M.push([]);I.push(Array.from({length:n},(_,k)=>+(j===k)));for(let k=0;k<n;++k){let s=0;const a=g.stops[j],b=g.stops[k];for(let c=0;c<g.N*g.N;++c)s+=g.ee[c]*a[c]*b[c]/(g.lambda[c]+rho);M[j].push(s);}}
  solve(M,I,n);return I;}
// One component's table for the samples v it's pulled toward with weight rho, through the stops' values.
function table(g,rho,Minv,v,values){
  const N2=g.N*g.N,a=forward(g,v),n=g.stops.length;
  for(let c=0;c<N2;++c)a[c]*=rho/(g.lambda[c]+rho);
  const miss=values.map((value,j)=>{let s=0;const b=g.stops[j];for(let c=0;c<N2;++c)s+=a[c]*b[c];return value-s;});
  for(let k=0;k<n;++k){let mu=0;for(let j=0;j<n;++j)mu+=Minv[k][j]*miss[j];const b=g.stops[k];for(let c=0;c<N2;++c)a[c]+=mu*g.ee[c]*b[c]/(g.lambda[c]+rho);}
  return a;}
// The bounded gradient, one component: steps of the method from a start, until `steps` or the two copies and their
// change are within `enough`. Returns the cut-off copy's samples, the table, and the steps taken.
function within(g,rho,Minv,values,lo,hi,steps,enough,start){
  const N2=g.N*g.N;let z=start?start.z:new Float64Array(N2).fill((lo+hi)/2),y=start?start.y:new Float64Array(N2),a,u,taken=0;
  for(;taken<steps;++taken){
    const v=new Float64Array(N2);for(let c=0;c<N2;++c)v[c]=z[c]-y[c];
    a=table(g,rho*g.N*g.N,Minv,v,values);u=inverse(g,a);
    let most=0;
    for(let c=0;c<N2;++c){const relaxed=1.6*u[c]+(1-1.6)*z[c],next=Math.max(lo,Math.min(hi,relaxed+y[c]));most=Math.max(most,Math.abs(next-z[c]),Math.abs(u[c]-next));y[c]+=relaxed-next;z[c]=next;}
    if(most<enough){++taken;break;}}
  return {z,y,a,u,taken};}
// The same with a penalty that's changed as it goes: every 10 steps, doubled if the two copies are further apart
// than the cut-off copy is still moving by ten times, and halved if it's the other way. Starts from the series
// cut off. `truth`, if given, stops it when it's within 0.002 of that. Returns the steps taken and where it got to.
function adaptive(g,values,lo,hi,most,truth){
  const N2=g.N*g.N;let rho=100,Minv=stopsInverse(g,rho*N2);
  const free=inverse(g,table(g,1e-9,stopsInverse(g,1e-9),new Float64Array(N2),values));
  let z=Float64Array.from(free,v=>Math.max(lo,Math.min(hi,v))),y=new Float64Array(N2),a,steps=0;
  while(steps<most){let primal=0,dual=0;
    for(let t=0;t<10;++t,++steps){const v=new Float64Array(N2);for(let c=0;c<N2;++c)v[c]=z[c]-y[c];
      a=table(g,rho*N2,Minv,v,values);const u=inverse(g,a);primal=0;dual=0;
      for(let c=0;c<N2;++c){const relaxed=1.6*u[c]+(1-1.6)*z[c],next=Math.max(lo,Math.min(hi,relaxed+y[c]));primal=Math.max(primal,Math.abs(u[c]-next));dual=Math.max(dual,Math.abs(next-z[c]));y[c]+=relaxed-next;z[c]=next;}}
    if(truth){let far=0;for(let c=0;c<N2;++c)far=Math.max(far,Math.abs(z[c]-truth[c]));if(far<0.002)break;}
    const scale=primal>10*dual?2:dual>10*primal?0.5:1;
    if(scale!==1){rho*=scale;for(let c=0;c<N2;++c)y[c]/=scale;Minv=stopsInverse(g,rho*N2);}}
  return {steps,z,a,rho};}
const f4=v=>v.toFixed(4);
const N=+ARGS[0]||32;
print("Cosines and samples each way: "+N+". For each preset, in the first component that the series takes past the stops:");
print("how far past the series goes; then for each penalty, the steps until the gradient is within 0.002 of where it");
print("ends, and how far past the range the table still is between samples.");
const RHOS=[30,300];
print(["preset","series past",...RHOS.map(r=>"penalty "+r),"a penalty that changes: steps"].join(" | "));
for(const p of PRESETS){const {W,H,S,C}=box(p),g=setUp(N,W,S);
  let k=0,best=-1,free;
  for(let c=0;c<3;++c){const values=C.map(q=>q[c]),lo=Math.min(...values),hi=Math.max(...values);
    // The series itself: no pull toward anything.
    const a=table(g,1e-9,stopsInverse(g,1e-9),new Float64Array(N*N),values),u=inverse(g,a);let over=0;for(const v of u)over=Math.max(over,lo-v,v-hi);
    if(over>best){best=over;k=c;free=u;}}
  const values=C.map(q=>q[k]),lo=Math.min(...values),hi=Math.max(...values),cells=[];
  for(const rho of RHOS){const Minv=stopsInverse(g,rho*N*N);
    const end=within(g,rho,Minv,values,lo,hi,6000,1e-9).z;
    let state=null,steps=0,done=false;
    while(steps<6000&&!done){state=within(g,rho,Minv,values,lo,hi,10,0,state);steps+=10;let far=0;for(let c=0;c<N*N;++c)far=Math.max(far,Math.abs(state.z[c]-end[c]));done=far<0.002;}
    // Between samples: the table at the samples of a grid twice as fine, from its own cosines.
    const fine=setUp(2*N,W,S),padded=new Float64Array(4*N*N);for(let m=0;m<N;++m)for(let n=0;n<N;++n)padded[m*2*N+n]=state.a[m*N+n];
    let over=0;for(const v of inverse(fine,padded))over=Math.max(over,lo-v,v-hi);
    let miss=0;values.forEach((value,j)=>{let s=0;for(let c=0;c<N*N;++c)s+=state.a[c]*g.stops[j][c];miss=Math.max(miss,Math.abs(s-value));});
    cells.push((done?steps:"over 6000")+", "+f4(over)+(miss>1e-6?" (stops off "+f4(miss)+")":""));}
  const truth=adaptive(g,values,lo,hi,20000).z,got=adaptive(g,values,lo,hi,20000,truth);
  cells.push(got.steps+" (penalty ends "+got.rho+")");
  print([p.name,f4(best),...cells].join(" | "));}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const ARGS = " + json.dumps(sys.argv[1:]) + ";\nconst PRESETS = " + json.dumps(presets) + ";\n" + helpers + COSINES)
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    print(result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)
