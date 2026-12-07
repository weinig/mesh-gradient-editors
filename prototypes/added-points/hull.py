#!/usr/bin/env python3
"""The added points, with the bounds the stops' hull. added.py keeps each of a color's components within the stops'
range of it: a box in the space, with corners no stop has. Here the gradient is kept within the convex hull of the
stops' colors: every color in it is a mix of the stops'. A held point then pushes along the normal of the face it's
held at, in all the components at once, so the three are one solve.

Takes the sums from added.py and ../tension-spline/each.py, and runs in JavaScriptCore's shell:
python3 prototypes/added-points/hull.py                  the measures
python3 prototypes/added-points/hull.py --image out.png  pictures: see LOOKS below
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
added = open(os.path.join(here, "added.py")).read()
helpers = each[each.index('MEASURE = r"""') + len('MEASURE = r"""'):each.index("// 1. The presets")]
fixed = added[added.index('ADDED = r"""') + len('ADDED = r"""'):added.index('"""\n\nMEASURES')]
source = open(os.path.join(here, "..", "..", "tools", "freeform-gradient-editor", "editor.js")).read()
jsc = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
exec(each[each.index("# The presets whose stops"):each.index("MEASURE = r")])

HULL = r"""
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// The convex hull of the colors: its faces as unit normals n and offsets d, with n.c <= d for every color. Colors
// all in a plane have a polygon's edges for faces, normals in the plane; all on a line, the two ends. `span` is
// the directions the colors differ in. Every pair or three of the colors is tried: there are few.
function hullOf(C){
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s],len=a=>Math.sqrt(dot3(a,a));
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const span=[];
  for(;span.length<3;){let best=null,size=1e-6;for(const c of C){let r=sub(c,C[0]);for(const b of span)r=sub(r,mul(b,dot3(r,b)));const l=len(r);if(l>size){size=l;best=mul(r,1/l);}}if(!best)break;span.push(best);}
  const faces=[],face=(n,d)=>{if(!faces.some(g=>dot3(g.n,n)>1-1e-6&&Math.abs(g.d-d)<1e-6))faces.push({n,d});};
  const through=(n,i)=>{const l=len(n);if(l<1e-6)return;n=mul(n,1/l);const ds=C.map(c=>dot3(n,c)),hi=Math.max(...ds),lo=Math.min(...ds);
    if(hi-ds[i]<1e-9)face(n,hi);if(ds[i]-lo<1e-9)face(mul(n,-1),-lo);};
  if(span.length===1)through(span[0],C.reduce((b,c,i)=>dot3(span[0],c)>dot3(span[0],C[b])?i:b,0)),through(span[0],C.reduce((b,c,i)=>dot3(span[0],c)<dot3(span[0],C[b])?i:b,0));
  if(span.length===2)for(let i=0;i<C.length;++i)for(let j=i+1;j<C.length;++j){const e=sub(C[j],C[i]),a=-dot3(e,span[1]),b=dot3(e,span[0]);through([0,1,2].map(k=>a*span[0][k]+b*span[1][k]),i);}
  if(span.length===3)for(let i=0;i<C.length;++i)for(let j=i+1;j<C.length;++j)for(let k=j+1;k<C.length;++k)through(cross(sub(C[j],C[i]),sub(C[k],C[i])),i);
  return {faces,span,origin:C[0]};}
// How far a color is outside the hull: past a face, or off the line or plane the colors are in.
function outside(hull,c){let most=-Infinity;for(const g of hull.faces)most=Math.max(most,dot3(g.n,c)-g.d);
  let r=[0,1,2].map(k=>c[k]-hull.origin[k]);for(const b of hull.span){const t=dot3(r,b);r=r.map((v,k)=>v-t*b[k]);}
  return Math.max(most,Math.sqrt(dot3(r,r)));}
const outsideMost=(hull,vals)=>vals.reduce((t,c)=>Math.max(t,outside(hull,c)),0);
// The spline through the stops' colors that's within their hull at the places bounded() in added.py looks at. A
// place is held at a face: the color there is on the face, and the added point's weight is some amount of the
// face's normal. One solve for the three components, with a row and an unknown amount for each place held at a
// face. A place may be held at several faces at once: an edge or a corner of the hull.
function hullBounded(S,C,region,o){
  const K=kernelOf(o.tau),hull=hullOf(C),faces=hull.faces,F=faces.length,dim=hull.span.length;
  const [x0,y0,x1,y1]=region,nx=Math.max(2,Math.round(o.n*(x1-x0))),ny=Math.max(2,Math.round(o.n*(y1-y0)));
  const h=(x1-x0)/nx,places=[];for(let c=0;c<nx*ny;++c)places.push([x0+((c/ny|0)+.5)/nx*(x1-x0),y0+(c%ny+.5)/ny*(y1-y0)]);
  const around=[];
  if(o.near)S.forEach((s,i)=>{const d=nearest(S,i,0),group=[];for(let reach=d/4,turn=0;reach<2*h;reach*=2,turn+=0.5)for(let a=0;a<8;++a){const q=[s[0]+reach*Math.cos(Math.PI*(a+turn)/4),s[1]+reach*Math.sin(Math.PI*(a+turn)/4)];
    if(q[0]>x0&&q[0]<x1&&q[1]>y0&&q[1]<y1&&S.every(t=>Math.hypot(t[0]-q[0],t[1]-q[1])>reach/2)&&places.every(t=>Math.hypot(t[0]-q[0],t[1]-q[1])>reach/8)){group.push(places.length);places.push(q);}}around.push(group);});
  // And closing in on each stop, `o.core` rings of 8 places, each half as far out as the last, from half of a 32nd.
  // They don't depend on the grid, and each ring is looked at by itself.
  for(let j=1;j<=(o.core||0);++j)S.forEach(s=>{const reach=1/32/2**j,group=[];for(let a=0;a<8;++a){const q=[s[0]+reach*Math.cos(Math.PI*(a+j/2)/4),s[1]+reach*Math.sin(Math.PI*(a+j/2)/4)];
    if(q[0]>x0&&q[0]<x1&&q[1]>y0&&q[1]<y1){group.push(places.length);places.push(q);}}around.push(group);});
  const all=places.length,n=S.length,m=K.poly,R=3*(n+m);
  const between=(p,q)=>K.at(Math.hypot(p[0]-q[0],p[1]-q[1]));
  const column=p=>{const col=new Float64Array(all);for(let c=0;c<all;++c)col[c]=between(places[c],p);return col;};
  const fixed=S.map(column),columns=new Map(),held=new Set();
  const taken=new Uint8Array(all),beside=o.taken===false?1e-9:h/2;for(let c=0;c<nx*ny;++c){const q=places[c];if(S.some(s=>Math.hypot(s[0]-q[0],s[1]-q[1])<beside))taken[c]=1;}
  const result=(sol,keys,rounds,done)=>{const P=S.concat(keys.map(key=>places[key/F|0])),V=S.map((_,i)=>[0,1,2].map(k=>sol[k*(n+m)+i])).concat(keys.map((key,a)=>faces[key%F].n.map(v=>v*sol[R+a])));
    return {hull,dim,P,V,keys:keys.slice(),F,cells:nx*ny,places,added:[...new Set(keys.map(key=>key/F|0))].map(c=>places[c]),holds:keys.length,rounds,done,
      at:(x,y)=>{const b=basis(K,x,y),v=[0,0,0];for(let k=0;k<3;++k)for(let q=0;q<m;++q)v[k]+=sol[k*(n+m)+n+q]*b[q];
        for(let i=0;i<P.length;++i){const g=K.at(Math.hypot(x-P[i][0],y-P[i][1])),w=V[i];v[0]+=w[0]*g;v[1]+=w[1]*g;v[2]+=w[2]*g;}return v;}};};
  if(!dim)return {hull,dim,P:S,V:[],added:[],holds:0,rounds:0,done:true,at:()=>C[0].slice()};
  let sol=null,keys=[],rounds=0;
  for(;rounds<o.rounds;++rounds){
    keys=[...held];const A=keys.length,N=R+A,M=[],B=[];for(let r=0;r<N;++r){M.push(new Array(N).fill(0));B.push([0]);}
    for(let k=0;k<3;++k){const at=k*(n+m);
      for(let i=0;i<n;++i){for(let j=0;j<n;++j)M[at+i][at+j]=between(S[i],S[j]);const b=basis(K,S[i][0],S[i][1]);for(let q=0;q<m;++q)M[at+i][at+n+q]=M[at+n+q][at+i]=b[q];B[at+i][0]=C[i][k];}
      for(let a=0;a<A;++a){const p=places[keys[a]/F|0],nk=faces[keys[a]%F].n[k],b=basis(K,p[0],p[1]);
        for(let i=0;i<n;++i)M[at+i][R+a]=M[R+a][at+i]=nk*between(S[i],p);
        for(let q=0;q<m;++q)M[at+n+q][R+a]=M[R+a][at+n+q]=nk*b[q];}}
    for(let a=0;a<A;++a){const fa=faces[keys[a]%F],p=places[keys[a]/F|0];B[R+a][0]=fa.d;
      for(let b=0;b<A;++b)M[R+a][R+b]=dot3(fa.n,faces[keys[b]%F].n)*between(p,places[keys[b]/F|0]);}
    if(!solve(M,B,N))return {...result(B.map(b=>b[0]),keys,rounds,false),failed:true};
    sol=B.map(b=>b[0]);
    const wrong=keys.map((key,a)=>[key,K.sign*sol[R+a]]).filter(e=>e[1]<-1e-9).sort((a,b)=>a[1]-b[1]);
    if(wrong.length){for(const [key] of rounds<o.rounds/2?wrong:wrong.slice(0,1))held.delete(key);continue;}
    const u=[0,1,2].map(()=>new Float64Array(all)),past=new Float64Array(all),which=new Int32Array(all),count=new Uint8Array(all);
    for(const key of keys)++count[key/F|0];
    for(let k=0;k<3;++k){const uk=u[k],at=k*(n+m);
      for(let c=0;c<all;++c){const b=basis(K,places[c][0],places[c][1]);let v=0;for(let q=0;q<m;++q)v+=sol[at+n+q]*b[q];uk[c]=v;}
      for(let i=0;i<n;++i){const col=fixed[i],w=sol[at+i];for(let c=0;c<all;++c)uk[c]+=w*col[c];}
      keys.forEach((key,a)=>{const col=columns.get(key/F|0),w=sol[R+a]*faces[key%F].n[k];for(let c=0;c<all;++c)uk[c]+=w*col[c];});}
    for(let c=0;c<all;++c){let most=-Infinity,f=0;for(let g=0;g<F;++g){if(held.has(c*F+g))continue;const v=faces[g].n[0]*u[0][c]+faces[g].n[1]*u[1][c]+faces[g].n[2]*u[2][c]-faces[g].d;if(v>most){most=v;f=g;}}past[c]=most;which[c]=f;}
    const hold=c=>{held.add(c*F+which[c]);if(!columns.has(c))columns.set(c,column(places[c]));};
    let any=false;
    for(let i=0;i<nx;++i)for(let j=0;j<ny;++j){const c=i*ny+j;if(past[c]<=o.tol||taken[c]||count[c]>=dim)continue;
      let top=true;for(let a=-1;a<=1&&top;++a)for(let b=-1;b<=1;++b){const ii=i+a,jj=j+b;if((a||b)&&ii>=0&&ii<nx&&jj>=0&&jj<ny&&(past[ii*ny+jj]>past[c]||(past[ii*ny+jj]===past[c]&&ii*ny+jj<c))){top=false;break;}}
      if(top){hold(c);any=true;}}
    for(const group of around){let top=-1;for(const c of group)if(past[c]>o.tol&&count[c]<dim&&(top<0||past[c]>past[top]))top=c;
      if(top>=0){hold(top);any=true;}}
    if(!any)return result(sol,keys,rounds+1,true);}
  return result(sol,keys,rounds,false);}
function fitHull(S,C,W,H,o,region){const g=hullBounded(S,C,region||[0,0,W,H],o);return g.failed?null:{...g,points:g.added.length};}
// The colors in other axes: grey, red against green, and blue against yellow, each of length one.
const AXES=[[1,1,1].map(v=>v/Math.sqrt(3)),[1,-1,0].map(v=>v/Math.sqrt(2)),[1,1,-2].map(v=>v/Math.sqrt(6))];
const turned=c=>AXES.map(a=>dot3(a,c)),back=c=>[0,1,2].map(k=>AXES[0][k]*c[0]+AXES[1][k]*c[1]+AXES[2][k]*c[2]);
"""

MEASURES = r"""
// 1. The presets.
print("The presets, a grid of 32 to the box's shorter side, to within 0.002. For each: the hull's faces (2 for");
print("colors on a line, edges for colors in a plane); how far outside the hull the gradient is when each component");
print("is kept in its range; then within the hull: places held, holds (a place at two faces is two), rounds, how");
print("far outside at three times as many places each way, how far from the component-by-component gradient, and");
print("the milliseconds for each of the two solves.");
for(const [label,t] of TENSIONS){print("");print(label+", in the stops' scale:");
  for(const p of PRESETS){const {W,H,S,C}=box(p);if(!t&&line(S)){print([p.name,"none: its stops are on a line"].join(" | "));continue;}
    const o=way(S,t,{tol:0.002});let t0=Date.now();const a=fit(S,C,W,H,o),ta=Date.now()-t0;t0=Date.now();const g=fitHull(S,C,W,H,o),tg=Date.now()-t0;
    if(!a||!g){print([p.name,"no solve"].join(" | "));continue;}
    const GX=Math.round(96*W),GY=Math.round(96*H),sa=sample(a.at,W,H,GX,GY),sg=sample(g.at,W,H,GX,GY);
    print([p.name,g.hull.faces.length+(g.dim<3?g.dim===2?" edges":" ends":" faces"),f(outsideMost(g.hull,sa)),g.points+", "+g.holds+", "+g.rounds+(g.done?"":" unfinished"),f(outsideMost(g.hull,sg)),f(apart(sa,sg)),ta+", "+tg].join(" | "));}}
print("");

const stats=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?[a[a.length>>1],a[Math.floor(a.length*.9)],a[a.length-1]].map(v=>v.toFixed(4)).join(", ")+" of "+a.length:"none";};
// 2. A stop added where the gradient already has its color.
print("A stop added where the gradient already has its color: how far the gradient changes, in 1 of 2, 9 of 10 and");
print("at worst over 40 gradients of 3 to 10 scattered stops, the tension in the box's scale, within 0.002.");
for(const [label,t] of TENSIONS){const rows={part:[],hull:[],points:[],ms:[]};seed=4242;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const S2=S.concat([place]),o={tau:t,n:32,tol:0.002,rounds:400,near:true};
    const pair=fn=>{const a=fn(S,C,W,H,o);if(!a)return;const b=fn(S2,C.concat([a.at(...place)]),W,H,o);if(!b)return;return [sample(a.at,W,H,30,20),sample(b.at,W,H,30,20),a,b];};
    let r=pair(fit);if(r)rows.part.push(apart(r[0],r[1]));
    const t0=Date.now();r=pair(fitHull);if(r){rows.hull.push(apart(r[0],r[1]));rows.points.push(r[2].holds);rows.ms.push((Date.now()-t0)/2);if(!r[2].done||!r[3].done)print("  unfinished");}}
  print(label+": component by component "+stats(rows.part)+" | within the hull "+stats(rows.hull)+" | holds "+Math.min(...rows.points)+" to "+Math.max(...rows.points)+" | milliseconds, at most "+Math.max(...rows.ms).toFixed(0));}
print("");

// 3. Two stops brought together.
{const six=PRESETS.find(p=>p.name==="Six stops"),{W,H,S,C}=box(six);
print("Two stops brought together: \"Six stops\", its second stop moved toward its first and given its color. How far");
print("the gradient within the hull is from the one without it; then with its own color, how far from the share before.");
print(["share of the way apart",...TENSIONS.map(t=>t[0]),...TENSIONS.map(t=>t[0]+", its own color")].join(" | "));
let last=null;
for(const s of [1,0.5,0.2,0.1,0.05,0.02,0.01,0.001]){const S2=S.map((q,i)=>i===1?[S[0][0]+(S[1][0]-S[0][0])*s,S[0][1]+(S[1][1]-S[0][1])*s]:q),C2=C.map((c,i)=>i===1?C[0]:c);
  const cell=t=>{const o={tau:t,n:32,tol:0.002,rounds:400,near:true},a=fitHull(S2,C2,W,H,o),b=fitHull(S.filter((_,i)=>i!==1),C.filter((_,i)=>i!==1),W,H,o);return a&&b?f(apart(sample(a.at,W,H,30,20),sample(b.at,W,H,30,20)))+(a.done?"":" unfinished"):"no solve";};
  const now=TENSIONS.map(t=>{const g=fitHull(S2,C,W,H,{tau:t[1],n:32,tol:0.002,rounds:400,near:true});return g?sample(g.at,W,H,30,20):null;});
  print([s,...TENSIONS.map(t=>cell(t[1])),...now.map((g,i)=>last&&g&&last[i]?f(apart(g,last[i])):"")].join(" | "));last=now;}}
print("");

// 4. The color's axes. The same colors given as grey, red against green and blue against yellow: a turn of the
// space. The spline with no bounds is the same gradient. Component by component the ranges are along other axes.
print("The colors' axes turned (grey, red against green, blue against yellow), tension 1 in the stops' scale: how");
print("far the gradient is from the one in red, green and blue, component by component and within the hull.");
for(const p of PRESETS){const {W,H,S,C}=box(p),o=way(S,1,{tol:0.002}),T=C.map(turned);
  const a=fit(S,C,W,H,o),b=fit(S,T,W,H,o),g=fitHull(S,C,W,H,o),k=fitHull(S,T,W,H,o);
  print([p.name,a&&b?f(apart(sample(a.at,W,H,45,30),sample(b.at,W,H,45,30).map(back))):"no solve",g&&k?apart(sample(g.at,W,H,45,30),sample(k.at,W,H,45,30).map(back)).toFixed(6):"no solve"].join(" | "));}
print("");

// 5. The grid.
print("By the grid, within the hull to within 0.002, at tension 1: places held, and how far from the gradient at 64.");
for(const name of ["Four stops","Six stops","Two stops close together","Stops in one corner"]){const {W,H,S,C}=box(PRESETS.find(p=>p.name===name));
  const fine=fitHull(S,C,W,H,way(S,1,{tol:0.002,n:64})),ref=sample(fine.at,W,H,45,30);
  print([name,...[16,32,64].map(n=>{const g=n===64?fine:fitHull(S,C,W,H,way(S,1,{tol:0.002,n}));return n+": "+g.points+(g.done?"":" unfinished")+", "+f(apart(sample(g.at,W,H,45,30),ref));})].join(" | "));}
print("");

// 6. The stop that agrees again, by the tolerance, and with its color moved onto the hull if it's outside.
print("A stop that agrees, tension 1 in the box's scale, by the tolerance: 1 of 2, 9 of 10 and at worst. Then with");
print("the new stop's color brought onto the hull where it was outside, and how far outside it was at most.");
const onto=(hull,c)=>{c=c.slice();for(let n=0;n<20;++n)for(const g of hull.faces){const v=dot3(g.n,c)-g.d;if(v>0)for(let k=0;k<3;++k)c[k]-=v*g.n[k];}return c;};
for(const tol of [0.002,0.0002]){const rows={as:[],onto:[]};let out=0;seed=4242;
  for(let n=0;n<40;++n){const count=3+Math.floor(rand()*8),W=1+rand(),H=1,S=[],C=[];
    for(let i=0;i<count;++i){S.push([rand()*W,rand()*H]);C.push([rand(),rand(),rand()]);}
    let place;do place=[rand()*W,rand()*H];while(S.some(q=>Math.hypot(q[0]-place[0],q[1]-place[1])<0.05));
    const o={tau:1,n:32,tol,rounds:400,near:true},a=fitHull(S,C,W,H,o);if(!a)continue;const c=a.at(...place),sa=sample(a.at,W,H,30,20);out=Math.max(out,outside(a.hull,c));
    let b=fitHull(S.concat([place]),C.concat([c]),W,H,o);if(b)rows.as.push(apart(sa,sample(b.at,W,H,30,20)));
    b=fitHull(S.concat([place]),C.concat([onto(a.hull,c)]),W,H,o);if(b)rows.onto.push(apart(sa,sample(b.at,W,H,30,20)));}
  print("within "+tol+": "+stats(rows.as)+" | onto the hull "+stats(rows.onto)+" | outside by "+out.toFixed(4));}
"""

# Pictures. A row for each preset; across: the thin plate component by component and within the hull, tension 1
# the same two, and tension 1 within the hull again with its added points marked. Within 0.002.
LOOKS = r"""
const rows=[];
for(const name of ["Four stops","Three stops","Six stops","Scattered sunset","Black and white stops","Two stops close together","Stops in one corner","Stops on a line"]){
  const {W,H,S,C}=box(PRESETS.find(p=>p.name===name)),w=Math.round(120*W),h=120,out=[];
  for(const [t,hull,mark] of [[0,false],[0,true],[1,false],[1,true],[1,true,true]]){const g=!t&&line(S)?null:(hull?fitHull:fit)(S,C,W,H,way(S,t,{tol:0.002})),px=[];
    for(let j=0;j<h;++j)for(let i=0;i<w;++i){const c=g?g.at((i+.5)/w*W,(j+.5)/h*H):[1,1,1];for(let k=0;k<3;++k)px.push(Math.max(0,Math.min(255,Math.round(255*c[k]))));}
    const dot=(x,y,v)=>{if(x>=0&&x<w&&y>=0&&y<h)px[(y*w+x)*3]=px[(y*w+x)*3+1]=px[(y*w+x)*3+2]=v;};
    if(mark&&g)for(const q of g.added){const x=Math.floor(q[0]/W*w),y=Math.floor(q[1]/H*h);dot(x,y,255);dot(x+1,y,0);}
    for(const q of S){const cx=Math.round(q[0]/W*w),cy=Math.round(q[1]/H*h);for(let a=0;a<24;++a)dot(cx+Math.round(3*Math.cos(a*Math.PI/12)),cy+Math.round(3*Math.sin(a*Math.PI/12)),(a%2)*255);}
    out.push({w,h,px});}
  rows.push(out);}
print(JSON.stringify(rows));
"""

with tempfile.NamedTemporaryFile("w", suffix=".js", delete=False) as script:
    script.write("const PRESETS = " + json.dumps(presets) + ";\n" + helpers + fixed + HULL + (LOOKS if image else MEASURES))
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
