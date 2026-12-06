#!/usr/bin/env python3
"""What a gradient does as its stops are edited: a stop added where the gradient already has its color, and two
stops brought together. A tension from each stop's nearest stop changes when a stop arrives, which one tension
doesn't; this measures how much that shows.

Takes the presets and the sums from each.py, and runs in JavaScriptCore's shell, so it needs no browser:
python3 prototypes/tension-spline/moves.py
"""

import json
import os
import subprocess
import sys
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
sys.argv = sys.argv[:1]
each = open(os.path.join(here, "each.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
presets_code = each[each.index("# The presets whose stops"):each.index("MEASURE = r")]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
import re
exec(presets_code)

MOVES = r"""
const scaleOf=S=>{const c=[0,1].map(k=>S.reduce((t,q)=>t+q[k],0)/S.length);return Math.max(...S.map(q=>Math.hypot(q[0]-c[0],q[1]-c[1])));};
// Fits one way's gradient to the stops, and gives a function for its color at a place; null if the solve fails.
function fit(S,C,o){
  if(o.thin){
    const n=S.length,A=[],B=C.map(c=>c.slice());
    for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j){const r=Math.hypot(S[i][0]-S[j][0],S[i][1]-S[j][1]);A[i].push(r?r*r*Math.log(r):0);}A[i].push(1,S[i][0],S[i][1]);}
    for(let k=0;k<3;++k){A.push(S.map(q=>k?q[k-1]:1).concat([0,0,0]));B.push([0,0,0]);}
    if(!solve(A,B,n+3))return null;
    return (x,y)=>{const c=[0,1,2].map(k=>B[n][k]+B[n+1][k]*x+B[n+2][k]*y);
      for(let q=0;q<n;++q){const r=Math.hypot(x-S[q][0],y-S[q][1]);if(r)for(let k=0;k<3;++k)c[k]+=r*r*Math.log(r)*B[q][k];}return c;};}
  const {P,V,T}=setUp(S,C,o),n=P.length,A=matrix(P,T),B=V.map(c=>c.slice());B.push([0,0,0]);
  if(!solve(A,B,n+1))return null;
  return (x,y)=>{const c=B[n].slice();for(let q=0;q<n;++q){const u=tense(T[q]*Math.hypot(x-P[q][0],y-P[q][1]));for(let k=0;k<3;++k)c[k]+=u*B[q][k];}return c;};}
const GX=30,GY=20;
function sample(at,W,H){const out=[];for(let i=0;i<GX;++i)for(let j=0;j<GY;++j)out.push(at((i+.5)/GX*W,(j+.5)/GY*H));return out;}
function apart(a,b){let most=0;for(let i=0;i<a.length;++i)for(let k=0;k<3;++k)most=Math.max(most,Math.abs(a[i][k]-b[i][k]));return most;}
const WAYS=[
  ["thin plate spline",S=>({thin:true})],
  ["one tension, 4 in the stops' scale, points",S=>({tau:4/scaleOf(S)})],
  ["one tension, 4, disc 1% of the box",S=>({tau:4/scaleOf(S),ring:0.01})],
  ["each stop's own, 5, points",S=>({k:5})],
  ["each stop's own, 5, disc 5%",S=>({k:5,share:0.05,count:6})],
  ["its own from a smooth nearest, power 2",S=>({k:5,share:0.05,count:6,power:2})],
  ["its own, from no nearer than 0.1 of the stops' scale",S=>({k:5,share:0.05,count:6,floor:0.1*scaleOf(S)})],
  ["from no nearer than 0.3",S=>({k:5,share:0.05,count:6,floor:0.3*scaleOf(S)})],
  ["one tension, 8 in the box, points",S=>({tau:8})],
];
let seed=777;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(f).join(", "):"none";};

// 1. A stop added where the gradient already has its color. How far the gradient changes, anywhere in the box.
function added(S,C,W,H,o,place){
  const before=fit(S,C,o(S));if(!before)return null;
  const S2=S.concat([place]),C2=C.concat([before(place[0],place[1])]),after=fit(S2,C2,o(S2));if(!after)return null;
  return apart(sample(before,W,H),sample(after,W,H));}
// A place at least `least` from every stop, so that the new stop's disc and theirs can't meet.
function free(S,W,H,least){for(;;){const p=[rand()*W,rand()*H];if(S.every(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>=least))return p;}}
print("A stop added where the gradient already has its color: how far the gradient changes, anywhere in the box.");
print("For each preset, over 40 places: in 1 of 2, 9 of 10 and at worst.");
print(["preset",...WAYS.map(w=>w[0])].join(" | "));
for(const p of PRESETS){const {W,H,S,C}=box(p);
  print([p.name,...WAYS.map(([,o])=>{seed=777;const all=[];if(o(S).thin&&S.length<3)return "none";
    for(let t=0;t<40;++t){const v=added(S,C,W,H,o,free(S,W,H,0.03));if(v!==null)all.push(v);}return stats(all);})].join(" | "));}
print("");
print("The same for 300 gradients of 3 to 12 scattered stops, a place each, apart by whether the new stop is then");
print("some stop's nearest: yes, then no.");
for(const [label,o] of WAYS){seed=4242;const yes=[],no=[];
  for(let t=0;t<300;++t){const n=3+Math.floor(rand()*10),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<n;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    const place=free(S,W,H,0.03),v=added(S,C,W,H,o,place);if(v===null)continue;
    const nearer=S.some((q,i)=>Math.hypot(q[0]-place[0],q[1]-place[1])<nearest(S,i,0));
    (nearer?yes:no).push(v);}
  print([label,stats(yes)+" of "+yes.length,stats(no)+" of "+no.length].join(" | "));}
print("");

// 2. By how near the new stop is: its distance to the stop it's nearest, as a share of that stop's own nearest
// distance before.
print("By how near the new stop is to the stop it's nearest, as a share of that stop's nearest distance before:");
print("in 1 of 2 and at worst. 400 gradients of 3 to 12 scattered stops.");
const BANDS=[[0,0.25],[0.25,0.5],[0.5,1],[1,2],[2,Infinity]];
print(["way",...BANDS.map(b=>b[1]===Infinity?"over "+b[0]:b[0]+" to "+b[1])].join(" | "));
for(const [label,o] of WAYS.slice(3)){seed=99;const bands=BANDS.map(()=>[]);
  for(let t=0;t<400;++t){const n=3+Math.floor(rand()*10),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<n;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    // Places near a stop as often as far: a random stop, and a distance from it over a wide range.
    const i=Math.floor(rand()*n),d=nearest(S,i,0)*Math.pow(2,-3+5*rand()),a=2*Math.PI*rand(),place=[S[i][0]+d*Math.cos(a),S[i][1]+d*Math.sin(a)];
    if(place[0]<0||place[0]>W||place[1]<0||place[1]>H)continue;
    let near=0;for(let j=1;j<n;++j)if(Math.hypot(S[j][0]-place[0],S[j][1]-place[1])<Math.hypot(S[near][0]-place[0],S[near][1]-place[1]))near=j;
    const share=Math.hypot(S[near][0]-place[0],S[near][1]-place[1])/nearest(S,near,0),v=added(S,C,W,H,o,place);if(v===null)continue;
    bands[BANDS.findIndex(b=>share>=b[0]&&share<b[1])].push(v);}
  print([label,...bands.map(b=>{const s=b.slice().sort((x,y)=>x-y);return s.length?f(s[s.length>>1])+", "+f(s[s.length-1])+" of "+s.length:"none";})].join(" | "));}
print("");

// 3. Two stops brought together. "Six stops", its second stop moved toward its first.
const six=PRESETS.find(p=>p.name==="Six stops"),{W,H,S,C}=box(six),whole=Math.hypot(S[1][0]-S[0][0],S[1][1]-S[0][1]);
const without=(S,i)=>S.filter((_,j)=>j!==i);
print("Two stops brought together: \"Six stops\", its second stop moved toward its first, to a share of the way apart.");
print("With the second stop given the first's color: how far the gradient is from the one without it.");
print(["share",...WAYS.map(w=>w[0])].join(" | "));
const SHARES=[1,0.5,0.2,0.1,0.05,0.02,0.01,0.001];
for(const s of SHARES){const S2=S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),C2=C.map((c,i)=>i===1?C[0]:c);
  print([s,...WAYS.map(([,o])=>{if(o(S2).ring&&s*whole<0.03)return "discs meet";const a=fit(S2,C2,o(S2)),b=fit(without(S,1),without(C,1),o(without(S,1)));return a&&b?f(apart(sample(a,W,H),sample(b,W,H))):"no solve";})].join(" | "));}
print("");
print("With its own color: how far past the stops' components, then how far the gradient is from the one with the two");
print("as one stop midway, in the mean of their colors.");
print(["share",...WAYS.map(w=>w[0])].join(" | "));
for(const s of SHARES){const S2=S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q);
  const mid=[(S2[0][0]+S2[1][0])/2,(S2[0][1]+S2[1][1])/2],S3=[mid,...S.slice(2)],C3=[[0,1,2].map(k=>(C[0][k]+C[1][k])/2),...C.slice(2)];
  print([s,...WAYS.map(([,o])=>{if(o(S2).ring&&s*whole<0.03)return "discs meet";const a=fit(S2,C,o(S2)),b=fit(S3,C3,o(S3));if(!a||!b)return "no solve";const g=sample(a,W,H);return f(past(C,g))+", "+f(apart(g,sample(b,W,H)));})].join(" | "));}
print("");
print("And how far the gradient moves between one share and the next, with its own color:");
print(["shares",...WAYS.map(w=>w[0])].join(" | "));
for(let n=1;n<SHARES.length;++n){const at=s=>S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),A2=at(SHARES[n-1]),B2=at(SHARES[n]);
  print([SHARES[n-1]+" to "+SHARES[n],...WAYS.map(([,o])=>{if(o(B2).ring&&SHARES[n]*whole<0.03)return "discs meet";const a=fit(A2,C,o(A2)),b=fit(B2,C,o(B2));return a&&b?f(apart(sample(a,W,H),sample(b,W,H))):"no solve";})].join(" | "));}
print("");

// 4. What each way gives up for it: how far past the stops, for 200 gradients of 3 to 24 scattered stops, each
// black or white, and for 200 of pairs of stops 0.02 apart.
print("How far past the stops' components, in 9 of 10 and at worst: scattered stops each black or white, then pairs 0.02 apart.");
for(const [label,o] of WAYS){const cells=[];
  for(const pairs of [false,true]){seed=31337;const all=[];
    for(let t=0;t<200;++t){const n=3+Math.floor(rand()*22),W=1+rand(),H=1,S=[],C=[];
      for(let i=0;i<n;++i){if(pairs&&i%2){const a=2*Math.PI*rand();S.push([S[i-1][0]+0.02*Math.cos(a),S[i-1][1]+0.02*Math.sin(a)]);}else S.push([rand()*W,rand()*H]);const v=+(rand()<0.5);C.push([v,v,v]);}
      if(o(S).ring&&S.some((q,i)=>nearest(S,i,0)<0.03))continue;
      const at=fit(S,C,o(S));if(at)all.push(past(C,sample(at,W,H)));}
    all.sort((a,b)=>a-b);cells.push(all.length?f(all[Math.floor(all.length*.9)])+", "+f(all[all.length-1])+" of "+all.length:"none");}
  print([label,...cells].join(" | "));}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const PRESETS = " + json.dumps(presets) + ";\n" + helpers + MOVES)
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    print(result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)
