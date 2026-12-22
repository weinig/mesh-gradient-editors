// The mix s of the stops that best stands in for the point x: the least 2 s.U(x) - s'Us + mu v(x) KL(s | prior), over
// s > 0 adding to 1. U is distance^beta, so the first part is the energy distance from the point to the mix, squared.
// The prior is the plain average's shares, 2^weight / d^p, and v is small near a stop. Newton, for the prototype.
function solveSym(A,b){const n=b.length;A=A.map((r,i)=>[...r,b[i]]);for(let c=0;c<n;++c){let p=c;for(let r=c+1;r<n;++r)if(Math.abs(A[r][c])>Math.abs(A[p][c]))p=r;[A[c],A[p]]=[A[p],A[c]];for(let r=c+1;r<n;++r){const m=A[r][c]/A[c][c];if(m)for(let k=c;k<=n;++k)A[r][k]-=m*A[c][k];}}const x=new Array(n);for(let r=n-1;r>=0;--r){let v=A[r][n];for(let k=r+1;k<n;++k)v-=A[r][k]*x[k];x[r]=v/A[r][r];}return x;}
let ROUNDS=0,SOLVES=0;
function standIn(S,{beta=1.2,mu=.2,p=4,weights,v,U}={}){const n=S.length;if(n===1)return ()=>[1];U=U||(d=>d**beta);const D=S.map(a=>S.map(b=>U(Math.hypot(a[0]-b[0],a[1]-b[1]))));
  v=v||((d,near)=>near**beta);
  return (x,y)=>{const d=S.map(a=>Math.hypot(a[0]-x,a[1]-y)),i0=d.findIndex(v=>v<1e-6);if(i0>=0)return d.map((_,i)=>+(i===i0));
    const near=d.reduce((s,r)=>s+r**-4,0)**-.25,h=mu*v(d,near),Ux=d.map(U);let q=d.map((r,i)=>(weights?2**(p*weights[i]):1)*(near/r)**p),t=q.reduce((a,b)=>a+b);q=q.map(v=>Math.max(v/t,1e-250));let s=q.slice();
    const F=s=>{let e=0;for(let i=0;i<n;++i){let r=0;for(let j=0;j<n;++j)r+=D[i][j]*s[j];e+=s[i]*(2*Ux[i]-r+h*Math.log(s[i]/q[i]));}return e;};
    let e=F(s);++SOLVES;for(let it=0;it<60;++it){++ROUNDS;const A=[],b=[];for(let i=0;i<n;++i){let r=0;for(let j=0;j<n;++j)r+=D[i][j]*s[j];const g=2*Ux[i]-2*r+h*(Math.log(s[i]/q[i])+1);
        // in units of s: ds = s z, which keeps the matrix even
        A.push(D[i].map((v,j)=>-2*v*s[j]+(i===j?h:0)).concat([1]));b.push(-g);}
      A.push(s.concat([0]));b.push(0);const z=solveSym(A,b);let step=1,big=0;for(let i=0;i<n;++i)big=Math.max(big,Math.abs(z[i])*Math.sqrt(s[i]));for(let i=0;i<n;++i)if(z[i]<0)step=Math.min(step,-.95/z[i]);
      let next,f;for(let tries=0;tries<30;++tries){next=s.map((v,i)=>Math.max(v*(1+step*z[i]),1e-300));f=F(next);if(f<=e+1e-15)break;step/=2;}
      s=next;e=f;if(big<1e-6)break;}
    const T=s.reduce((a,b)=>a+b);return s.map(v=>v/T);};}
