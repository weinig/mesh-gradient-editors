"""Bounded biharmonic shares against the biharmonic, the stand-in and the shadowed average, 72 cells by 48.

python3 prototypes/bounded-biharmonic/measure.py look|twins|agree|weights|cost|draw      it needs NumPy
"""
import os; os.environ["VECLIB_MAXIMUM_THREADS"]="2"
import sys, numpy as np
from solve import shares, dct
if len(sys.argv)<2: sys.exit(__doc__)
W,H=72,48; A=1.5
ys,xs=np.mgrid[0:H,0:W]; Q=np.stack([(xs+.5)/H,(ys+.5)/H],-1)
cell=lambda P:[(min(W-1,max(0,int(p[0]*H))),min(H-1,max(0,int(p[1]*H)))) for p in P]
snap=lambda P:np.array([((x+.5)/H,(y+.5)/H) for x,y in cell(P)])
def bbw(P,w=None,**k): s,r=shares(W,H,cell(P),**k); bbw.r=r; return s if w is None else (lambda v:v/v.sum(-1,keepdims=True))(np.maximum(s,0)*2.0**np.array(w))
def free(P,w=None): return shares(W,H,cell(P),bounded=False)[0]
def shadowed(P,w=None,q=8,s=1.5,M=32):
    D=P-Q[:,:,None,:]; r2=np.maximum((D**2).sum(-1),1e-12); m=1 if w is None else 2.0**np.array(w); near=(m/np.sqrt(r2)).max(-1,keepdims=True); acc=0
    for d in range(M):
        a=2*np.pi*(d+.5)/M; c=np.maximum(0,(D[...,0]*np.cos(a)+D[...,1]*np.sin(a))/r2*m/near)**q; t=c.sum(-1,keepdims=True); acc=acc+np.where(t>0,np.maximum(t,1e-300)**(s/q-1),0)*c
    out=acc/np.maximum(acc.sum(-1,keepdims=True),1e-300); at=r2<1e-9; return np.where(at.any(-1,keepdims=True),at*1.0,out)
def standin(P,w=None,beta=1.2,mu=.2,p=4,rounds=40):
    n=len(P); d=np.sqrt(np.maximum(((P-Q[:,:,None,:])**2).sum(-1),1e-12)).reshape(-1,n); near=d.min(-1,keepdims=True); d=d/near
    D=(np.sqrt(((P[:,None]-P[None])**2).sum(-1))[None]/near[...,None])**beta; h=(mu*(d**-4.).sum(-1)**(-beta/4))[:,None]; U=d**beta; K=U[:,:,None]+U[:,None,:]-D
    lq=p*((0 if w is None else np.array(w)*np.log(2))-np.log(d)); lq=np.maximum(lq-lq.max(-1,keepdims=True),-60); lq-=np.log(np.exp(lq).sum(-1,keepdims=True)); ls=lq.copy()
    for _ in range(rounds):
        s=np.exp(ls); b=np.sqrt(s); g=2*np.einsum('aij,aj->ai',K,s)+h*(ls-lq); M=2*b[:,:,None]*b[:,None,:]*K+h[...,None]*np.eye(n)
        yz=np.linalg.solve(M,np.stack([-b*g,b],-1)); nu=(b*yz[...,0]).sum(-1)/(b*yz[...,1]).sum(-1); ls=ls+np.clip((yz[...,0]-nu[:,None]*yz[...,1])/np.maximum(b,1e-15),-3,3); ls-=ls.max(-1,keepdims=True); ls-=np.log(np.exp(ls).sum(-1,keepdims=True))
    return np.exp(ls).reshape(H,W,n)
WAYS={"biharmonic, no bounds":free,"bounded biharmonic":bbw,"stand-in":standin,"shadowed":shadowed}
six=snap(np.array([(.1,.08),(.7,.12),(.3,.5),(.8,.6),(.45,.92),(.95,.95)])*[A,1]); C6=np.array([[int(h[i:i+2],16)/255 for i in (0,2,4)] for h in ["1a1446","5b2a86","e0457b","ff8a3d","ffd166","2e1760"]])
def rnd(rng,n):
    P=[]
    while len(P)<n:
        p=rng.random(2)*[A,1]
        if all(np.hypot(*(p-q))>.08 for q in P): P.append(p)
    return snap(np.array(P)),rng.random((n,3))
TX,lx=dct(W);TY,ly=dct(H);lam=(lx[None,:]+ly[:,None])**2
bend=lambda u:sum((lam*(TY@u[...,k]@TX.T)**2).sum() for k in range(3))
part=sys.argv[1]
if part=="look":
    rng=np.random.default_rng(3); cases=[rnd(rng,n) for n in (4,5,6,7,8,9,10,12)]
    r={k:[[],[]] for k in WAYS}; rr=[]
    for P,C in cases:
        ref=free(P)@C; e=bend(ref)
        for k,f in WAYS.items():
            u=f(P)@C; r[k][0].append(np.linalg.norm(u-np.clip(ref,0,1),axis=-1).mean()); r[k][1].append(np.log(bend(u)/e))
        rr.append(bbw.r)
    for k in WAYS: print("%-22s from the clamped biharmonic %.3f, bending x%.2f"%(k,np.mean(r[k][0]),np.exp(np.mean(r[k][1]))))
    print("rounds",rr)
if part=="twins":
    for k,f in WAYS.items():
        one=f(six)@C6; out=[]
        for d in (6,3,1):
            q=six[0]+[d/H,0]; out.append("%.4f"%np.linalg.norm(f(np.vstack([six,q]))@np.vstack([C6,C6[0]])-one,axis=-1).mean())
        print("%-22s twin at .125 .063 .021: "%k+" ".join(out))
if part=="agree":
    rng=np.random.default_rng(8); r={k:[] for k in WAYS}
    for t in range(10):
        P,C=rnd(rng,4+t%6)
        while True:
            q=snap(rng.random((1,2))*[A,1])[0]
            if min(np.hypot(*(P-q).T))>.08: break
        x,y=cell([q])[0]
        for k,f in WAYS.items(): u=f(P)@C; r[k].append(np.abs(f(np.vstack([P,q]))@np.vstack([C,u[y,x]])-u).max())
    for k in WAYS: print("%-22s a stop that agrees: %.3f in 1 of 2, %.3f at worst of 10"%(k,np.median(r[k]),max(r[k])))
if part=="weights":
    for k in ("bounded biharmonic","stand-in","shadowed"): print("%-22s share of the second at -12 -4 -2 -1 0 1 2 4 12: "%k+" ".join("%.1f"%(100*WAYS[k](six,[0,w,0,0,0,0])[...,1].mean()) for w in (-12,-4,-2,-1,0,1,2,4,12)))
if part=="cost":
    best=shares(W,H,cell(six),tol=1e-6)[0]
    for tol in (3e-3,1e-3,3e-4,1e-4,2e-5): v,r=shares(W,H,cell(six),tol=tol); print("%d rounds: off at most %.4f"%(r,np.abs((v-best)@C6).max()))
if part=="draw":
    import struct,zlib
    rng=np.random.default_rng(3); cases=[(six,C6,None)]+[(*rnd(rng,n),None) for n in (5,8,12)]+[(np.vstack([six,six[0]+[1/H,0]]),np.vstack([C6,[1,1,1]]),None)]+[(six,C6,[0,w,0,0,0,0]) for w in (-4,4,12)]
    Z=3; X=(np.arange(W*Z)+.5)/Z-.5; Y=(np.arange(H*Z)+.5)/Z-.5
    def up(v): t=np.stack([np.stack([np.interp(Y,np.arange(H),v[:,c,k]) for c in range(W)],1) for k in range(3)],-1); return np.stack([np.stack([np.interp(X,np.arange(W),t[r,:,k]) for r in range(H*Z)]) for k in range(3)],-1)
    rows=[]
    for k in WAYS: rows.append(np.hstack([np.pad(up(np.clip((WAYS[k](P,w) if k!="biharmonic, no bounds" else free(P))@C,0,1)),((0,6),(0,6),(0,0)),constant_values=1) for P,C,w in cases]))
    o=(np.vstack(rows)*255).round().astype(np.uint8); ch=lambda t,d: struct.pack(">I",len(d))+t+d+struct.pack(">I",zlib.crc32(t+d))
    open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"compare.png"),"wb").write(b"\x89PNG\r\n\x1a\n"+ch(b"IHDR",struct.pack(">IIBBBBB",o.shape[1],o.shape[0],8,2,0,0,0))+ch(b"IDAT",zlib.compress(b"".join(b"\0"+l.tobytes() for l in o)))+ch(b"IEND",b""))
