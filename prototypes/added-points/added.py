#!/usr/bin/env python3
"""The plate within the stops' colors as a spline with added points. Where the bounded sheet lies against its floor
or ceiling it's as if there were more stops there, each allowed to push one way only. So the bounded gradient may
be the ordinary spline's sum with some added centers, found by an active set over a small dense solve: no grid to
solve on, and a sum per pixel to draw.

Takes the presets and the sums from ../tension-spline/each.py, and runs in JavaScriptCore's shell:
python3 prototypes/added-points/added.py                  the measures
python3 prototypes/added-points/added.py --image out.png  pictures: see LOOKS below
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

ADDED = r"""
const scaleOf=S=>{const c=[0,1].map(k=>S.reduce((t,q)=>t+q[k],0)/S.length);return Math.max(...S.map(q=>Math.hypot(q[0]-c[0],q[1]-c[1])));};
// The kernel for a tension: the spline in tension's with a constant, or with none the thin plate's with a plane.
// `sign` is the sign of an added point's weight where it holds the sheet down from the ceiling.
const kernelOf=tau=>tau?{at:r=>tense(tau*r),poly:1,sign:1}:{at:r=>r?r*r*Math.log(r):0,poly:3,sign:-1};
const basis=(K,x,y)=>K.poly===1?[1]:[1,x,y];
// The weights of the spline through `vals` at the places P, then the polynomial's; null if the solve fails.
function weights(P,vals,K){
  const n=P.length,m=K.poly,A=[],B=vals.map(v=>[v]);
  for(let i=0;i<n;++i){A.push([]);for(let j=0;j<n;++j)A[i].push(K.at(Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1])));A[i].push(...basis(K,P[i][0],P[i][1]));}
  for(let k=0;k<m;++k){A.push(P.map(q=>basis(K,q[0],q[1])[k]).concat(Array(m).fill(0)));B.push([0]);}
  if(!solve(A,B,n+m))return null;
  return B.map(b=>b[0]);}
// One component, bounded: the spline through the stops' values that's within lo and hi at the nodes of a grid over
// the box `region` = [x0, y0, x1, y1], `n` nodes to a unit, by adding nodes as centers held at a bound. A node is
// added where it's the furthest past of its neighbors and more than `tol` past; one is dropped when its weight
// pulls the sheet toward its bound, not away. Returns the centers, their weights, and how it went.
function bounded(S,vals,lo,hi,region,o){
  const K=kernelOf(o.tau),[x0,y0,x1,y1]=region,nx=Math.max(2,Math.round(o.n*(x1-x0))),ny=Math.max(2,Math.round(o.n*(y1-y0)));
  const h=(x1-x0)/nx,places=[];for(let c=0;c<nx*ny;++c)places.push([x0+((c/ny|0)+.5)/nx*(x1-x0),y0+(c%ny+.5)/ny*(y1-y0)]);
  // And around each stop, places at shares of the way to its nearest stop, for what's narrower than the grid.
  const around=[];
  if(o.near)S.forEach((s,i)=>{const d=nearest(S,i,0),group=[];for(let reach=d/4,turn=0;reach<2*h;reach*=2,turn+=0.5)for(let a=0;a<8;++a){const q=[s[0]+reach*Math.cos(Math.PI*(a+turn)/4),s[1]+reach*Math.sin(Math.PI*(a+turn)/4)];
    if(q[0]>x0&&q[0]<x1&&q[1]>y0&&q[1]<y1&&S.every(t=>Math.hypot(t[0]-q[0],t[1]-q[1])>reach/2)&&places.every(t=>Math.hypot(t[0]-q[0],t[1]-q[1])>reach/8)){group.push(places.length);places.push(q);}}around.push(group);});
  // Or closing in on each stop, `o.core` rings of 8, each half as far out as the last, from half of a 32nd.
  for(let j=1;j<=(o.core||0);++j)S.forEach(s=>{const reach=1/32/2**j,group=[];for(let a=0;a<8;++a){const q=[s[0]+reach*Math.cos(Math.PI*(a+j/2)/4),s[1]+reach*Math.sin(Math.PI*(a+j/2)/4)];
    if(q[0]>x0&&q[0]<x1&&q[1]>y0&&q[1]<y1){group.push(places.length);places.push(q);}}around.push(group);});
  const all=places.length,node=c=>places[c];
  const column=p=>{const col=new Float64Array(all);for(let c=0;c<all;++c){const q=places[c];col[c]=K.at(Math.hypot(q[0]-p[0],q[1]-p[1]));}return col;};
  const fixed=S.map(column),held=new Map(),columns=new Map();
  // Nodes too near a stop to be centers of their own: the stop holds the sheet there.
  const taken=new Uint8Array(all),beside=o.taken===false?1e-9:h/2;for(let c=0;c<nx*ny;++c){const q=node(c);if(S.some(s=>Math.hypot(s[0]-q[0],s[1]-q[1])<beside))taken[c]=1;}
  const result=(w,rounds,done)=>{const added=[...held.keys()].map(node),P=S.concat(added);
    return {P,w,K,added,rounds,done,at:(x,y)=>{const b=basis(K,x,y);let v=0;for(let k=0;k<K.poly;++k)v+=w[P.length+k]*b[k];for(let i=0;i<P.length;++i)v+=w[i]*K.at(Math.hypot(x-P[i][0],y-P[i][1]));return v;}};};
  if(hi-lo<1e-12)return {P:S,w:null,K,added:[],rounds:0,done:true,at:()=>lo};
  let w=null,rounds=0;
  for(;rounds<o.rounds;++rounds){
    const keys=[...held.keys()],P=S.concat(keys.map(node));
    w=weights(P,vals.concat(keys.map(c=>held.get(c)>0?hi:lo)),K);
    if(!w)return {...result(null,rounds,false),failed:true};
    // Drop the centers that pull the wrong way: all of them at first, and later only the worst, which can't go
    // round in circles as easily.
    const wrong=keys.map((c,i)=>[c,K.sign*held.get(c)*w[S.length+i]]).filter(e=>e[1]<-1e-9).sort((a,b)=>a[1]-b[1]);
    if(wrong.length){for(const [c] of rounds<o.rounds/2?wrong:wrong.slice(0,1))held.delete(c);continue;}
    const u=new Float64Array(all),past=new Float64Array(all);
    for(let c=0;c<all;++c){const q=node(c),b=basis(K,q[0],q[1]);let v=0;for(let k=0;k<K.poly;++k)v+=w[P.length+k]*b[k];u[c]=v;}
    S.forEach((_,i)=>{const col=fixed[i],wi=w[i];for(let c=0;c<all;++c)u[c]+=wi*col[c];});
    keys.forEach((key,i)=>{const col=columns.get(key),wi=w[S.length+i];for(let c=0;c<all;++c)u[c]+=wi*col[c];});
    for(let c=0;c<all;++c)past[c]=Math.max(u[c]-hi,lo-u[c]);
    let any=false;
    for(let i=0;i<nx;++i)for(let j=0;j<ny;++j){const c=i*ny+j;if(past[c]<=o.tol||taken[c]||held.has(c))continue;
      let top=true;for(let a=-1;a<=1&&top;++a)for(let b=-1;b<=1;++b){const ii=i+a,jj=j+b;if((a||b)&&ii>=0&&ii<nx&&jj>=0&&jj<ny&&(past[ii*ny+jj]>past[c]||(past[ii*ny+jj]===past[c]&&ii*ny+jj<c))){top=false;break;}}
      if(top){held.set(c,u[c]>hi?1:-1);columns.set(c,column(node(c)));any=true;}}
    for(const group of around){let top=-1;for(const c of group)if(past[c]>o.tol&&!held.has(c)&&(top<0||past[c]>past[top]))top=c;
      if(top>=0){held.set(top,u[top]>hi?1:-1);columns.set(top,column(node(top)));any=true;}}
    if(!any)return result(w,rounds+1,true);}
  return result(w,rounds,false);}
// All three components. `region` defaults to the box.
function fit(S,C,W,H,o,region){
  const parts=[0,1,2].map(k=>{const vals=C.map(c=>c[k]);return o.free?bounded(S,vals,-1e9,1e9,region||[0,0,W,H],o):bounded(S,vals,Math.min(...vals),Math.max(...vals),region||[0,0,W,H],o);});
  if(parts.some(p=>p.failed))return null;
  const all=new Set();for(const p of parts)for(const q of p.added)all.add(q[0].toFixed(6)+","+q[1].toFixed(6));
  return {parts,at:(x,y)=>parts.map(p=>p.at(x,y)),points:all.size,each:parts.map(p=>p.added.length),rounds:Math.max(...parts.map(p=>p.rounds)),done:parts.every(p=>p.done)};}
function sample(at,W,H,GX,GY){const out=[];for(let i=0;i<GX;++i)for(let j=0;j<GY;++j)out.push(at((i+.5)/GX*W,(j+.5)/GY*H));return out;}
function apart(a,b){let most=0;for(let i=0;i<a.length;++i)for(let k=0;k<3;++k)most=Math.max(most,Math.abs(a[i][k]-b[i][k]));return most;}
const clamped=(C,vals)=>{const lo=[0,1,2].map(k=>Math.min(...C.map(c=>c[k]))),hi=[0,1,2].map(k=>Math.max(...C.map(c=>c[k])));return vals.map(c=>c.map((v,k)=>Math.max(lo[k],Math.min(hi[k],v))));};
const line=S=>{if(S.length<3)return true;const [a,b]=S;return S.every(q=>Math.abs((b[0]-a[0])*(q[1]-a[1])-(b[1]-a[1])*(q[0]-a[0]))<1e-9);};
let seed=777;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const TENSIONS=[["thin plate",0],["tension 1",1],["tension 3",3]];
const way=(S,t,more)=>({tau:t/scaleOf(S),n:32,tol:0.01,rounds:400,near:true,...more});
"""

MEASURES = r"""
// 1. The presets: how many points it takes, and how far past the stops it's left between the grid's nodes.
print("The presets, bounds held at a grid of 32 to the box's shorter side, to within 0.01, then to within 0.002.");
print("For each: how far the spline is past the stops with no bounds; then points added in all, the most for one");
print("component, rounds, and how far past it still is at three times as many places each way.");
for(const [label,t] of TENSIONS){print("");print(label+", in the stops' scale:");
  for(const p of PRESETS){const {W,H,S,C}=box(p);if(!t&&line(S)){print([p.name,"none: its stops are on a line"].join(" | "));continue;}
    const free=fit(S,C,W,H,way(S,t,{free:true})),cells=[f(past(C,sample(free.at,W,H,Math.round(96*W),Math.round(96*H))))];
    for(const tol of [0.01,0.002]){const g=fit(S,C,W,H,way(S,t,{tol}));
      cells.push(g?g.points+", "+Math.max(...g.each)+", "+g.rounds+(g.done?"":" unfinished")+", "+f(past(C,sample(g.at,W,H,Math.round(96*W),Math.round(96*H)))):"no solve");}
    print([p.name,...cells].join(" | "));}}
print("");

// How long the solves take here, all three components, to within 0.002 at tension 1.
{const times=PRESETS.map(p=>{const {W,H,S,C}=box(p),t=Date.now();for(let n=0;n<5;++n)fit(S,C,W,H,way(S,1,{tol:0.002}));return (Date.now()-t)/5;}).sort((a,b)=>a-b);
print("Milliseconds for a preset's solve, tension 1, within 0.002: "+times[0].toFixed(0)+" to "+times[times.length-1].toFixed(0)+", "+times[times.length>>1].toFixed(0)+" for the middle one.");print("");}
// 2. A finer grid: the points, and how far the gradient is from the one at 64.
print("By the grid, to within 0.002, at tension 1: points added, and how far from the gradient at 64 to the side.");
for(const name of ["Four stops","Six stops","Two stops close together","Stops in one corner"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));
  const fine=fit(S,C,W,H,way(S,1,{tol:0.002,n:64})),ref=sample(fine.at,W,H,45,30);
  print([name,...[16,32,64].map(n=>{const g=n===64?fine:fit(S,C,W,H,way(S,1,{tol:0.002,n}));return n+": "+g.points+(g.done?"":" unfinished")+", "+f(apart(sample(g.at,W,H,45,30),ref));})].join(" | "));}
print("");

// 3. The box: bounds held over the box, and over one as much again each side. How far apart in the box.
print("The box the bounds are held in: how far the gradient in the box is from the one held in a box as much again");
print("each side, to within 0.002; and the points that one adds.");
for(const [label,t] of TENSIONS){print(label+":");
  for(const p of PRESETS){const {W,H,S,C}=box(p);if(!t&&line(S))continue;
    const a=fit(S,C,W,H,way(S,t,{tol:0.002})),b=fit(S,C,W,H,way(S,t,{tol:0.002}),[-W,-H,2*W,2*H]);
    print("  "+[p.name,a&&b?f(apart(sample(a.at,W,H,45,30),sample(b.at,W,H,45,30)))+", "+b.points+(b.done?"":" unfinished"):"no solve"].join(" | "));}}
print("");

// 4. A stop added where the gradient already has its color.
print("A stop added where the gradient already has its color: how far the gradient changes, in 1 of 2, 9 of 10 and");
print("at worst over 40 gradients of 3 to 10 scattered stops. The tension is in the box's scale, which a stop can't");
print("change. Then the same with the tension in the stops' scale, which it can.");
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
for(const [label,t] of TENSIONS){const rows={free:[],clamp:[],"0.01":[],"0.002":[],scale:[]};seed=4242;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const S2=S.concat([place]);
    const pair=(o,o2,then)=>{const a=fit(S,C,W,H,o);if(!a)return;const b=fit(S2,C.concat([then?then(a.at(...place)):a.at(...place)]),W,H,o2);if(!b)return;return [sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)];};
    const fixed=more=>({tau:t,n:32,tol:0.01,rounds:400,near:true,...more});
    let r=pair(fixed({free:true}),fixed({free:true}));if(r)rows.free.push(apart(...r));
    // Cut off after: the stop is added at the cut-off color, and both are cut off to the first stops' range.
    r=pair(fixed({free:true}),fixed({free:true}),c=>clamped(C,[c])[0]);if(r)rows.clamp.push(apart(clamped(C,r[0]),clamped(C,r[1])));
    for(const tol of [0.01,0.002]){r=pair(fixed({tol}),fixed({tol}));if(r){const v=apart(...r);rows[tol].push(v);if(v>0.03&&tol<0.01)print("  far: "+v.toFixed(3)+" with "+count+" stops, the nearest two "+Math.min(...S.map((_,i)=>nearest(S,i,0))).toFixed(3)+" apart, the new one "+Math.min(...S.map(q=>Math.hypot(q[0]-place[0],q[1]-place[1]))).toFixed(3)+" from a stop, past "+f(past(C,r[0]))+" then "+f(past(C,r[1])));}}
    r=pair(way(S,t,{tol:0.002}),way(S2,t,{tol:0.002}));if(r)rows.scale.push(apart(...r));}
  print(label+": no bounds "+stats(rows.free)+" | cut off after "+stats(rows.clamp)+" | within 0.01 "+stats(rows["0.01"])+" | within 0.002 "+stats(rows["0.002"])+" | in the stops' scale, 0.002: "+stats(rows.scale));}
print("");

// 5. Two stops brought together.
const six=PRESETS.find(p=>p.name==="Six stops"),{W,H,S,C}=box(six);
print("Two stops brought together: \"Six stops\", its second stop moved toward its first and given its color. How far");
print("the gradient is from the one without it, within 0.002, tension in the box's scale.");
print(["share of the way apart",...TENSIONS.map(t=>t[0]+", no bounds"),...TENSIONS.map(t=>t[0]+", within")].join(" | "));
for(const s of [1,0.5,0.2,0.1,0.05,0.02,0.01,0.001]){const S2=S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),C2=C.map((c,i)=>i===1?C[0]:c);
  const cell=(t,free)=>{const o={tau:t,n:32,tol:0.002,rounds:400,near:true,free},a=fit(S2,C2,W,H,o),b=fit(S.filter((_,i)=>i!==1),C.filter((_,i)=>i!==1),W,H,o);return a&&b?f(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)))+(a.done?"":" unfinished"):"no solve";};
  print([s,...TENSIONS.map(t=>cell(t[1],true)),...TENSIONS.map(t=>cell(t[1],false))].join(" | "));}
print("With its own color: how far the gradient moves from one share to the next.");
print(["to a share of",...TENSIONS.flatMap(t=>[t[0]+", no bounds",t[0]+", within"])].join(" | "));
let last=null;
for(const s of [1,0.5,0.2,0.1,0.05,0.02,0.01,0.001]){const S2=S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q);
  const now=TENSIONS.flatMap(t=>[true,false].map(free=>{const g=fit(S2,C,W,H,{tau:t[1],n:32,tol:0.002,rounds:400,near:true,free});return g?sample(g.at,W,H,30,20):null;}));
  if(last)print([s,...now.map((g,i)=>g&&last[i]?f(apart(g,last[i])):"no solve")].join(" | "));last=now;}
"""

# Pictures. A row for each preset; across: the thin plate cut off, the thin plate within, tension 1 cut off,
# tension 1 within, and tension 1 within again with its added points marked. Within 0.002.
LOOKS = r"""
const rows=[];
for(const name of ["Four stops","Six stops","Scattered sunset","Black and white stops","Two stops close together","Stops in one corner","Stops on a line"]){
  const {W,H,S,C}=box(PRESETS.find(p=>p.name===name)),w=Math.round(120*W),h=120,out=[];
  const panels=[[0,true],[0,false],[1,true],[1,false],[1,false,true]];
  for(const [t,free,mark] of panels){const g=!t&&line(S)?null:fit(S,C,W,H,way(S,t,{tol:0.002,free})),px=[];
    for(let j=0;j<h;++j)for(let i=0;i<w;++i){const c=g?clamped(C,[g.at((i+.5)/w*W,(j+.5)/h*H)])[0]:[1,1,1];for(let k=0;k<3;++k)px.push(Math.max(0,Math.min(255,Math.round(255*c[k]))));}
    const dot=(x,y,v)=>{if(x>=0&&x<w&&y>=0&&y<h)px[(y*w+x)*3]=px[(y*w+x)*3+1]=px[(y*w+x)*3+2]=v;};
    if(mark&&g)g.parts.forEach(p=>{for(const q of p.added){const x=Math.floor(q[0]/W*w),y=Math.floor(q[1]/H*h);dot(x,y,255);dot(x+1,y,0);}});
    for(const q of S){const cx=Math.round(q[0]/W*w),cy=Math.round(q[1]/H*h);for(let a=0;a<24;++a)dot(cx+Math.round(3*Math.cos(a*Math.PI/12)),cy+Math.round(3*Math.sin(a*Math.PI/12)),(a%2)*255);}
    out.push({w,h,px});}
  rows.push(out);}
print(JSON.stringify(rows));
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const PRESETS = " + json.dumps(presets) + ";\n" + helpers + ADDED + (LOOKS if image else MEASURES))
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    if result.returncode or not image:
        print(result.stdout[-20000:] if result.returncode else result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)

if image:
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
