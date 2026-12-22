// The ways tried on the way to standin.js. README.md says what became of each.
// Lines through the point: ahead and behind each a soft nearest card, 1/distance F and B. `part` is how the two share
// a line given t = F/(F+B), `heft` what the line counts for.
function chords(S,q,part,heft,M,weights){return (x,y)=>{const n=S.length,out=new Array(n).fill(0),f=new Array(n),b=new Array(n);
  for(let i=0;i<n;++i)if(Math.hypot(S[i][0]-x,S[i][1]-y)<1e-9){out[i]=1;return out;}
  let near=0;const V=S.map((p,i)=>{const r2=(p[0]-x)**2+(p[1]-y)**2,m=2**(weights?weights[i]:0);near=Math.max(near,m/Math.sqrt(r2));return [(p[0]-x)/r2*m,(p[1]-y)/r2*m];});
  let total=0;for(let k=0;k<M;++k){const a=Math.PI*(k+.5)/M,ex=Math.cos(a),ey=Math.sin(a);let sf=0,sb=0;
    for(let i=0;i<n;++i){const v=(V[i][0]*ex+V[i][1]*ey)/near;f[i]=v>0?v**q:0;b[i]=v<0?(-v)**q:0;sf+=f[i];sb+=b[i];}
    if(sf+sb<=0)continue;const F=sf**(1/q),B=sb**(1/q),w=heft(F,B),t=part(F/(F+B),F,B);
    for(let i=0;i<n;++i){const s=w*((sf?t*f[i]/sf:0)+(sb?(1-t)*b[i]/sb:0));out[i]+=s;total+=s;}}
  return out.map(v=>v/total);};}
const PART={line:t=>t,ease:t=>t*t*(3-2*t),ease5:t=>t*t*t*(10+t*(6*t-15)),pow15:t=>t**1.5/(t**1.5+(1-t)**1.5),pow2:t=>t*t/(t*t+(1-t)**2),pow3:t=>t**3/(t**3+(1-t)**3)};
const HEFT={};for(const a of [0,.25,.5,1,1.5,2]){HEFT["sum"+a]=(F,B)=>(F+B)**a;HEFT["pow"+a]=(F,B)=>F**a+B**a;}

// The spline's own shares, one sheet for each stop that's 1 at it and 0 at the rest, by one inverse. They add up to 1.
function cardinals(S,tau){const n=S.length,line=tau===0&&S.every(p=>Math.abs((p[0]-S[0][0])*(S[n-1][1]-S[0][1])-(p[1]-S[0][1])*(S[n-1][0]-S[0][0]))<1e-6);const t=tau||(line||n<3?1e-3:0),T=t?1:3,N=n+T,A=Array.from({length:N},()=>new Array(2*N).fill(0));
  const term=(k,p)=>k?p[k-1]:1;for(let i=0;i<n;++i){for(let j=0;j<n;++j)A[i][j]=splineBasis((S[i][0]-S[j][0])**2+(S[i][1]-S[j][1])**2,t);for(let k=0;k<T;++k)A[i][n+k]=A[n+k][i]=term(k,S[i]);}
  for(let i=0;i<N;++i)A[i][N+i]=1;
  for(let c=0;c<N;++c){let p=c;for(let r=c+1;r<N;++r)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];const d=A[c][c];for(let k=c;k<2*N;++k)A[c][k]/=d;for(let r=0;r<N;++r)if(r!==c&&A[r][c]){const m=A[r][c];for(let k=c;k<2*N;++k)A[r][k]-=m*A[c][k];}}
  const inv=A.map(r=>r.slice(N));return (x,y)=>{const out=new Array(n).fill(0);for(let r=0;r<N;++r){const g=r<n?splineBasis((x-S[r][0])**2+(y-S[r][1])**2,t):term(r-n,[x,y]);for(let i=0;i<n;++i)out[i]+=g*inv[r][i];}return out;};}
function kept(S,tau,p,weights){const at=cardinals(S,tau);return (x,y)=>{const w=at(x,y).map((l,i)=>(weights?2**weights[i]:1)*Math.max(l,0)**p),t=w.reduce((a,b)=>a+b);return w.map(v=>v/t);};}

// The spline's color u, reached for from the safe mix a: a + (u - a) / (1 + sum over the hull's faces of (the share
// of the room to it that u - a takes)^q)^(1/q).
function reaching(S,C,{tau,p,q,weights}){const at=cardinals(S,tau),{faces}=colorHull(C),m=S.map((_,i)=>2**(weights?weights[i]:0));
  return (x,y)=>{const l=at(x,y),n=l.length;let A=0,P=0,D=0;const a=[0,0,0,0],c=[0,0,0,0];
    for(let i=0;i<n;++i){const v=Math.max(l[i],0),w=m[i]*v**p;A+=w;D+=v;P+=m[i]*v;for(let k=0;k<4;++k){a[k]+=w*C[i][k];c[k]+=m[i]*v*C[i][k];}}
    for(let k=0;k<4;++k){a[k]/=A;c[k]/=P;}const u=c.slice(),M=P/D;for(let i=0;i<n;++i)if(l[i]<0)for(let k=0;k<4;++k)u[k]+=m[i]/M*l[i]*(C[i][k]-c[k]);
    let sum=1;for(const g of faces){let to=0,room=g.offset;for(let k=0;k<4;++k){to+=g.normal[k]*(u[k]-a[k]);room-=g.normal[k]*a[k];}if(to>1e-12)sum+=(to/Math.max(room,1e-9))**q;}
    const s=sum**(-1/q);return a.map((v,k)=>v+s*(u[k]-v));};}

// kept() with any way of making a share positive.
function keptBy(S,tau,phi,weights){const at=cardinals(S,tau);return (x,y)=>{const w=at(x,y).map((l,i)=>l>0?(weights?2**weights[i]:1)*phi(l):0),t=w.reduce((a,b)=>a+b);return w.map(v=>v/t);};}
const PHI={"p1.25":l=>l**1.25,"k.05":l=>l*l/(l+.05),"k.1":l=>l*l/(l+.1),"k.2":l=>l*l/(l+.2),"k.4":l=>l*l/(l+.4)};

function inverse(A){const N=A.length;A=A.map((r,i)=>r.concat(r.map((_,j)=>+(i===j))));for(let c=0;c<N;++c){let p=c;for(let r=c+1;r<N;++r)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];const d=A[c][c];for(let k=c;k<2*N;++k)A[c][k]/=d;for(let r=0;r<N;++r)if(r!==c&&A[r][c]){const m=A[r][c];for(let k=c;k<2*N;++k)A[r][k]-=m*A[c][k];}}return A.map(r=>r.slice(N));}
// Each stop a bump (d^2 + (c gap)^2)^-k, its gap the distance to its nearest neighbor; their shares unmixed so each is
// 1 at its own stop and 0 at the rest, cut to positive by phi, times 2^weight, and shared out again.
function bumps(S,{c,k,phi,weights}){const n=S.length;if(n===1)return ()=>[1];
  const r2=S.map((p,i)=>c*c*Math.min(...S.map((q,j)=>i===j?Infinity:(p[0]-q[0])**2+(p[1]-q[1])**2)));
  const base=(x,y)=>{const g=S.map((p,i)=>((p[0]-x)**2+(p[1]-y)**2+r2[i])**-k),t=g.reduce((a,b)=>a+b);return g.map(v=>v/t);};
  const inv=inverse(S.map(p=>base(...p)));
  const f=(x,y)=>{const b=base(x,y),l=new Array(n).fill(0);for(let j=0;j<n;++j)for(let i=0;i<n;++i)l[i]+=b[j]*inv[j][i];const w=l.map((v,i)=>v>0?(weights?2**weights[i]:1)*phi(v):0),t=w.reduce((a,b)=>a+b);return w.map(v=>v/t);};f.inv=inv;return f;}
