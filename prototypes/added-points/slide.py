#!/usr/bin/env python3
"""The added points, put where the sheet peaks and not at a grid's places. added.py holds the sheet at whichever of
the places it looks at is furthest past the range, so its answer is the grid's as much as the stops'. Here a place
that's past is walked uphill to where the sheet is furthest past, a held point is walked again whenever the sheet
around it has moved, and the grid is only where the walks start. This asks whether the answer then stops depending
on the grid.

Takes the sums from added.py and ../tension-spline/each.py, and runs in JavaScriptCore's shell:
python3 prototypes/added-points/slide.py           the two ways side by side
python3 prototypes/added-points/slide.py --rate    how fast each closes on its own answer
"""

import json
import os
import re
import subprocess
import sys
import tempfile

here = os.path.dirname(os.path.abspath(__file__))
each = open(os.path.join(here, "..", "tension-spline", "each.py")).read()
added = open(os.path.join(here, "added.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
fixed = added[added.index('ADDED = r"""') + len('ADDED = r"""'):added.index('"""\n\nMEASURES')]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

SLIDE = r"""
// Walks uphill on f from p: a step each way along x and y, taken if it's higher, and halved when none is, from
// `step` down to a 256th of it. Stays in the region.
function climb(f,p,step,[x0,y0,x1,y1]){
  let q=p.slice(),best=f(q[0],q[1]);
  for(let s=step;s>step/256;){let moved=false;
    for(const [dx,dy] of [[s,0],[-s,0],[0,s],[0,-s]]){const x=Math.max(x0,Math.min(x1,q[0]+dx)),y=Math.max(y0,Math.min(y1,q[1]+dy)),v=f(x,y);if(v>best){best=v;q=[x,y];moved=true;}}
    if(!moved)s/=2;}
  return {q,best};}
// One component, bounded, with points where the sheet peaks. As bounded() in added.py, but a place of the grid's
// that's past the range is walked uphill before it's held, so a point is held where the sheet was furthest past
// and not at the grid's nearest place. A held point stays where it is: moved to the peak beside it, it lets go of
// the peak it was holding, which comes back. No point is held within SEPARATE of another or of a stop, in the
// box's shorter side. With `levels`, once nothing is past at the grid it looks again at one twice as fine, that
// many times.
const SEPARATE=0.001;
function sliding(S,vals,lo,hi,region,o){
  const K=kernelOf(o.tau),[x0,y0,x1,y1]=region;
  if(hi-lo<1e-12)return {P:S,added:[],rounds:0,done:true,at:()=>lo};
  let held=[],w=null,rounds=0,level=0,P=S;
  const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const result=done=>{const Q=P,ww=w;return {P:Q,w:ww,K,added:held.map(e=>e.p),rounds,done,at:(x,y)=>{const b=basis(K,x,y);let v=0;for(let k=0;k<K.poly;++k)v+=ww[Q.length+k]*b[k];for(let i=0;i<Q.length;++i)v+=ww[i]*K.at(Math.hypot(x-Q[i][0],y-Q[i][1]));return v;}};};
  for(;rounds<o.rounds;++rounds){
    P=S.concat(held.map(e=>e.p));
    w=weights(P,vals.concat(held.map(e=>e.side>0?hi:lo)),K);
    if(!w)return {...result(false),failed:true};
    const Q=P,ww=w,at=(x,y)=>{const b=basis(K,x,y);let v=0;for(let k=0;k<K.poly;++k)v+=ww[Q.length+k]*b[k];for(let i=0;i<Q.length;++i)v+=ww[i]*K.at(Math.hypot(x-Q[i][0],y-Q[i][1]));return v;};
    const wrong=held.map((e,i)=>[e,K.sign*e.side*w[S.length+i]]).filter(e=>e[1]<-1e-9).sort((a,b)=>a[1]-b[1]);
    if(wrong.length){const gone=new Set((rounds<o.rounds/2?wrong:wrong.slice(0,1)).map(e=>e[0]));held=held.filter(e=>!gone.has(e));continue;}
    const n=o.n*2**level,nx=Math.max(2,Math.round(n*(x1-x0))),ny=Math.max(2,Math.round(n*(y1-y0))),h=(x1-x0)/nx;
    let changed=false;
    // New ones: the grid's places that are the furthest past of their neighbors, and the rings' around close stops.
    const past=new Float64Array(nx*ny),place=c=>[x0+((c/ny|0)+.5)/nx*(x1-x0),y0+(c%ny+.5)/ny*(y1-y0)];
    for(let c=0;c<nx*ny;++c){const q=place(c),v=at(q[0],q[1]);past[c]=Math.max(v-hi,lo-v);}
    const starts=[];
    for(let i=0;i<nx;++i)for(let j=0;j<ny;++j){const c=i*ny+j;if(past[c]<=o.tol)continue;
      let top=true;for(let a=-1;a<=1&&top;++a)for(let b=-1;b<=1;++b){const ii=i+a,jj=j+b;if((a||b)&&ii>=0&&ii<nx&&jj>=0&&jj<ny&&(past[ii*ny+jj]>past[c]||(past[ii*ny+jj]===past[c]&&ii*ny+jj<c))){top=false;break;}}
      if(top)starts.push(place(c));}
    S.forEach((s,i)=>{const d=nearest(S,i,0);let top=null,most=o.tol;
      for(let reach=d/4,turn=0;reach<2*h;reach*=2,turn+=0.5)for(let a=0;a<8;++a){const q=[s[0]+reach*Math.cos(Math.PI*(a+turn)/4),s[1]+reach*Math.sin(Math.PI*(a+turn)/4)];
        if(q[0]>x0&&q[0]<x1&&q[1]>y0&&q[1]<y1){const v=at(q[0],q[1]),p=Math.max(v-hi,lo-v);if(p>most){most=p;top=q;}}}
      if(top)starts.push(top);});
    for(const start of starts){const side=at(start[0],start[1])>hi?1:-1,{q}=climb((x,y)=>side*(at(x,y)-(side>0?hi:lo)),start,h/2,region);
      if(side*(at(q[0],q[1])-(side>0?hi:lo))>o.tol&&held.every(e=>near(e.p,q)>=SEPARATE)&&S.every(s=>near(s,q)>=SEPARATE)){held.push({p:q,side});changed=true;}}
    if(!changed){if(level<(o.levels||0)){++level;continue;}++rounds;return result(true);}}
  return result(false);}
function fitSliding(S,C,W,H,o,region){
  const parts=[0,1,2].map(k=>{const vals=C.map(c=>c[k]);return sliding(S,vals,Math.min(...vals),Math.max(...vals),region||[0,0,W,H],o);});
  if(parts.some(p=>p.failed))return null;
  return {parts,at:(x,y)=>parts.map(p=>p.at(x,y)),points:parts.reduce((t,p)=>t+p.added.length,0),rounds:Math.max(...parts.map(p=>p.rounds)),done:parts.every(p=>p.done)};}
const WAYS=[["at the grid's places",fit],["where the sheet peaks",fitSliding]];
const fine=(g,W,H)=>sample(g.at,W,H,Math.round(192*W),Math.round(192*H));

if(!RATE){
// 1. By the grid.
print("By the grid it starts from, within 0.002. For each way: points, rounds and how far past the stops between");
print("places, at 16, 32 and 64 to the side; then how far the gradient at 16 and at 32 is from the one at 64.");
for(const [label,t] of TENSIONS.slice(0,2)){print("");print(label+":");
  for(const p of PRESETS){const {W,H,S,C}=box(p);if(!t&&line(S))continue;
    const cells=WAYS.map(([,way_])=>{const g=[16,32,64].map(n=>way_(S,C,W,H,way(S,t,{tol:0.002,n})));if(g.some(x=>!x))return "no solve";
      const ref=sample(g[2].at,W,H,45,30);
      return g.map(x=>x.points+", "+x.rounds+(x.done?"":" unfinished")+", "+f(past(C,fine(x,W,H)))).join("; ")+" | "+f(apart(sample(g[0].at,W,H,45,30),ref))+", "+f(apart(sample(g[1].at,W,H,45,30),ref));});
    print([p.name,...cells].join(" | "));}}
print("");

// 2. By the tolerance, and with a finer look after.
print("Where the sheet peaks, from 32: within 0.002, 0.0005 and 0.0005 looked at again at 64 and 128. Points, rounds,");
print("past between places; and how far each of the first two is from the last.");
for(const [label,t] of TENSIONS.slice(0,2)){print(label+":");
  for(const p of PRESETS){const {W,H,S,C}=box(p);if(!t&&line(S))continue;
    const g=[{tol:0.002},{tol:0.0005},{tol:0.0005,levels:2}].map(more=>fitSliding(S,C,W,H,way(S,t,more)));if(g.some(x=>!x)){print("  "+p.name+" | no solve");continue;}
    const ref=sample(g[2].at,W,H,45,30);
    print("  "+[p.name,...g.map(x=>x.points+", "+x.rounds+(x.done?"":" unfinished")+", "+past(C,fine(x,W,H)).toFixed(4)),f(apart(sample(g[0].at,W,H,45,30),ref))+", "+f(apart(sample(g[1].at,W,H,45,30),ref))].join(" | "));}}
print("");

// 3. A stop added where the gradient already has its color.
print("A stop added where the gradient already has its color: how far the gradient changes, in 1 of 2, 9 of 10 and");
print("at worst over 40 gradients of 3 to 10 scattered stops, tension in the box's scale.");
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
for(const [label,t] of TENSIONS){const cells=[];
  for(const [name,way_] of WAYS)for(const tol of [0.002,0.0005]){seed=4242;const all=[];
    for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
      for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
      let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
      const o={tau:t,n:32,tol,rounds:400,near:true},a=way_(S,C,W,H,o);if(!a)continue;
      const b=way_(S.concat([place]),C.concat([a.at(...place)]),W,H,o);if(!b)continue;
      all.push(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)));}
    cells.push(name+", "+tol+": "+stats(all));}
  print(label+" | "+cells.join(" | "));}
print("");

// 4. A stop dragged: "Six stops", its second stop moved round a small circle in 240 steps. The furthest the gradient
// moves in one step, against the spline with no bounds; then the furthest a step moves it beyond twice what the
// steps either side of it do, which is a jump.
print("A stop dragged, \"Six stops\", its second round a circle 0.08 across in 240 steps: the furthest the gradient moves in a step,");
print("and the furthest a step moves it beyond what the steps before and after do together.");
{const {W,H,S,C}=box(PRESETS.find(p=>p.name==="Six stops"));
  for(const [label,t] of TENSIONS.slice(0,2)){const o={tau:t&&t/scaleOf(S),n:32,tol:0.002,rounds:400,near:true};
    const runs=[["no bounds",(S2)=>fit(S2,C,W,H,{...o,free:true})],...WAYS.map(([name,way_])=>[name,S2=>way_(S2,C,W,H,o)])];
    print(label+": "+runs.map(([name,run])=>{let last=null;const steps=[];
      for(let n=0;n<=240;++n){const a=2*Math.PI*n/240,S2=S.map((q,i)=>i===1?[q[0]+0.08*Math.cos(a),q[1]+0.08*Math.sin(a)]:q),g=run(S2);if(!g){last=null;continue;}const now=sample(g.at,W,H,30,20);if(last)steps.push(apart(now,last));last=now;}
      let jump=0;for(let i=1;i+1<steps.length;++i)jump=Math.max(jump,steps[i]-steps[i-1]-steps[i+1]);
      return name+" "+Math.max(...steps).toFixed(4)+", "+jump.toFixed(4);}).join(" | "));}}
print("");

// 5. How long.
for(const [name,way_] of WAYS){const times=PRESETS.map(p=>{const {W,H,S,C}=box(p),t=Date.now();for(let n=0;n<3;++n)way_(S,C,W,H,way(S,1,{tol:0.002}));return (Date.now()-t)/3;}).sort((a,b)=>a-b);
  print("Milliseconds for a preset's solve, tension 1, within 0.002, "+name+": "+times[0].toFixed(0)+" to "+times[times.length-1].toFixed(0)+", "+times[times.length>>1].toFixed(0)+" for the middle one.");}
}else{
// How fast each way closes on its own answer. At the grid's places, to a tenth of the tolerance: the gradient at
// each grid against the one twice as fine. Where the sheet peaks, looked at again at 64 and 128: at each tolerance
// against one a quarter of it.
print("At the grid's places, within 0.0002: points at 16, 32, 64 and 128 to the side, how far past between places, and");
print("how far each gradient is from the next.");
const some=["Four stops","Six stops","Two stops close together","Stops in one corner","Black and white stops"];
for(const name of some){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));
  const g=[16,32,64,128].map(n=>fit(S,C,W,H,way(S,1,{tol:0.0002,n}))),at=g.map(x=>sample(x.at,W,H,45,30));
  print([name,g.map(x=>x.points+(x.done?"":" unfinished")).join(", "),g.map(x=>past(C,fine(x,W,H)).toFixed(4)).join(", "),[0,1,2].map(i=>apart(at[i],at[i+1]).toFixed(4)).join(", ")].join(" | "));}
print("");
print("Where the sheet peaks, from 32 and looked at again at 64 and 128: points within 0.002, 0.0005 and 0.000125, and");
print("how far each gradient is from the next.");
for(const name of some.slice(0,4)){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));
  const g=[0.002,0.0005,0.000125].map(tol=>fitSliding(S,C,W,H,way(S,1,{tol,levels:2}))),at=g.map(x=>sample(x.at,W,H,45,30));
  print([name,g.map(x=>x.points+(x.done?"":" unfinished")).join(", "),[0,1].map(i=>apart(at[i],at[i+1]).toFixed(4)).join(", ")].join(" | "));}
print("");
print("A stop added where the gradient already has its color, at the grid's places, tension 1 in the box's scale: in 1 of");
print("2, 9 of 10 and at worst over 40 gradients. By the tolerance, with the rings around close stops and without.");
const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
for(const near_ of [true,false])for(const tol of [0.002,0.0002,0.00002]){seed=4242;const all=[],clamps=[];
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const o={tau:1,n:32,tol,rounds:400,near:near_},a=fit(S,C,W,H,o);if(!a)continue;
    // The new stop has the color that's drawn there: the sheet's, cut off to the range if it's past between places.
    const b=fit(S.concat([place]),C.concat(clamped(C,[a.at(...place)])),W,H,o);if(!b)continue;
    all.push(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)));}
  print((near_?"with rings":"no rings")+", within "+tol+": "+stats(all));}
}
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write(f"const RATE = {json.dumps('--rate' in sys.argv)};\nconst PRESETS = " + json.dumps(presets) + ";\n" + helpers + fixed + SLIDE)
try:
    result = subprocess.run([jsc, script.name], capture_output=True, text=True)
    print(result.stdout, end="")
    if result.returncode:
        print(result.stderr[-2000:])
        sys.exit(1)
finally:
    os.unlink(script.name)
