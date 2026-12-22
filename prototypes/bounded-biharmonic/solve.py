"""Bounded biharmonic shares (Jacobson et al. 2011) for stops, on a grid with mirrored edges. Each stop's share is 1 at
its own cell and 0 at the others', all are 0 or more and add to 1, and together they bend the least they can.

The method is the alternating direction method of multipliers, as in ../obstacle/cosines.py: one copy of the shares is a
table of cosines through the stops, the other is cut off to shares, and a running correction pulls the two together."""
import numpy as np
def dct(n):
    i=np.arange(n); T=np.sqrt(2/n)*np.cos(np.pi*np.outer(i,i+.5)/n); T[0]/=np.sqrt(2); return T, 2-2*np.cos(np.pi*i/n)
def simplex(v):  # each row onto shares: 0 or more, adding to 1
    n=v.shape[-1]; s=-np.sort(-v,-1); c=np.cumsum(s,-1)-1; k=np.arange(1,n+1); r=(s-c/k>0).sum(-1); return np.maximum(v-(np.take_along_axis(c,(r-1)[...,None],-1)/r[...,None]),0)
def shares(W,H,cells,order=2,rho=None,rounds=3000,bounded=True,tol=2e-5,start=None):
    TX,lx=dct(W); TY,ly=dct(H); lam=(lx[None,:]+ly[:,None])**order; n=len(cells); F=lambda a:np.einsum('ya,abk,xb->yxk',TY,a,TX,optimize=True); B=lambda a:np.einsum('ay,abk,bx->yxk',TY,a,TX,optimize=True)
    ys=[c[1] for c in cells]; xs=[c[0] for c in cells]; E=np.stack([np.outer(TY[:,y],TX[:,x]) for x,y in cells],-1)
    I=np.eye(n)
    def through(rho,target):  # least lam energy + rho/2 |w - target|^2 through the stops
        a=F(target)*(rho/(lam+rho))[...,None]; G=np.einsum('abj,abk->jk',E,E/(lam+rho)[...,None]); at=np.einsum('abj,abk->jk',E,a); return B(a+np.einsum('abj,jk->abk',E/(lam+rho)[...,None],np.linalg.solve(G,I-at)))
    if not bounded: return through(1e-10,np.full((H,W,n),1/n)),0
    rho=rho or 1e-3; z=np.full((H,W,n),1/n) if start is None else start; u=np.zeros_like(z); Ginv=None
    for r in range(rounds):
        if Ginv is None: E2=E/(lam+rho)[...,None]; Ginv=np.linalg.inv(np.einsum('abj,abk->jk',E,E2)); g=(rho/(lam+rho))[...,None]
        a=F(z-u)*g; at=np.einsum('abj,abk->jk',E,a); w=B(a+np.einsum('abj,jk->abk',E2,Ginv@(I-at)))
        old=z; z=simplex(w+u); u=u+w-z
        if r%20==19:
            p,d=np.abs(w-z).max(),np.abs(z-old).max()*1
            if p<tol*50 and d<tol: break
            P,D=np.linalg.norm(w-z),np.linalg.norm(z-old)
            if P>8*D: rho*=2;u/=2;Ginv=None
            elif D>8*P: rho/=2;u*=2;Ginv=None
    return z,r+1
