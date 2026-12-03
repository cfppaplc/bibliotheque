# Activité 5.20 (Lecture de plans de bâtiments) : objets en cubes -> isométrie + 3 vues (corrigé calculé, lignes visibles seulement)
import math
CEL = 11
OBJ = {
 1: [(0,0,0,5,2,5), (0,2,0,2,2,3)],                                   # L : partie arrière haute, avant gauche basse
 2: [(0,0,4,4,3,1), (0,0,0,1,3,4), (3,0,0,1,3,4), (1,0,1,2,1,3)],     # table : dessus, 2 pattes, panneau arrière
 3: [(0,0,0,6,3,2), (0,0,2,3,2,3)],                                   # marche : base, bloc haut arrière gauche
 4: [(0,0,0,3,3,1), (1,1,1,1,1,4), (0,0,5,3,3,1)],                    # bobine : base, colonne, dessus
}
def vox(B):
    S=set()
    for i,j,k,w,d,hh in B:
        for x in range(i,i+w):
            for y in range(j,j+d):
                for z in range(k,k+hh): S.add((x,y,z))
    return S
def dims(S): return [max(p[n] for p in S)+1 for n in range(3)]
# ---- isométrie : axes i -> (cos30,sin30), j -> (-cos30,sin30), k -> (0,-1); on voit le dessus, la face (+j) et le côté droit (+i)
C,Sn=math.cos(math.pi/6),0.5
def P(i,j,k,u): return ((i-j)*C*u, (i+j)*Sn*u - k*u)
def iso(S,u=13.33):
    out=[]; X=[];Y=[]
    faces={'top':((0,0,1),'#f1dcb8',lambda i,j,k:[(i,j,k+1),(i+1,j,k+1),(i+1,j+1,k+1),(i,j+1,k+1)]),
           'face':((0,1,0),'#c99a5f',lambda i,j,k:[(i,j+1,k),(i+1,j+1,k),(i+1,j+1,k+1),(i,j+1,k+1)]),
           'droit':((1,0,0),'#e2c191',lambda i,j,k:[(i+1,j,k),(i+1,j+1,k),(i+1,j+1,k+1),(i+1,j,k+1)])}
    for (i,j,k) in sorted(S,key=lambda p:(p[0]+p[1]+p[2],p[2],p[0])):
        for nom,(n,col,f) in faces.items():
            if (i+n[0],j+n[1],k+n[2]) in S: continue
            pts=f(i,j,k); xy=[P(*q,u) for q in pts]; X+= [p[0] for p in xy]; Y+=[p[1] for p in xy]
            out.append('<polygon fill="%s" stroke="%s" stroke-width="0.7" stroke-linejoin="round" points="%s"></polygon>'%(col,col," ".join("%.1f,%.1f"%p for p in xy)))
            # arêtes : seulement là où la face voisine (même plan) n'existe pas
            for e in range(4):
                a,b=pts[e],pts[(e+1)%4]
                # voisin à travers l'arête : cube voisin dans la direction de l'arête vers l'extérieur
                mid=[(a[t]+b[t])/2 for t in range(3)]; ctr=[sum(q[t] for q in pts)/4 for t in range(3)]
                dv=[round(2*(mid[t]-ctr[t])) for t in range(3)]  # direction unité dans le plan
                nb=(i+dv[0],j+dv[1],k+dv[2])
                same = nb in S and (nb[0]+n[0],nb[1]+n[1],nb[2]+n[2]) not in S
                # coin concave : le voisin diagonal couvre
                diag=(nb[0]+n[0],nb[1]+n[1],nb[2]+n[2])
                if same: continue
                p1,p2=P(*a,u),P(*b,u)
                out.append('<line stroke="#5a4128" stroke-width="0.9" stroke-linecap="round" x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f"></line>'%(p1[0],p1[1],p2[0],p2[1]))
    m=6; x0,y0,x1,y1=min(X)-m,min(Y)-m,max(X)+m,max(Y)+m
    return '<svg font-family="Inter" font-size="11" style="max-height: 109.4px;" viewbox="%.1f %.1f %.1f %.1f" width="100%%">%s</svg>'%(x0,y0,x1-x0,y1-y0,"".join(out))
# ---- vues : carte de profondeur, lignes entre cellules qui diffèrent
def vue(S,nom):
    W,D,H=dims(S)
    if nom=='dessus':   # colonnes = i, rangées = j (arrière en haut), valeur = hauteur max
        cols,rows=W,D; val=lambda c,r: max([k+1 for k in range(H) if (c,r,k) in S],default=None)
    elif nom=='face':   # colonnes = i, rangées = k (haut en haut), valeur = j max (plus près = plus grand)
        cols,rows=W,H; val=lambda c,r: max([j+1 for j in range(D) if (c,j,H-1-r) in S],default=None)
    else:               # côté droit : colonnes = j (avant à gauche), rangées = k ; valeur = i max
        cols,rows=D,H; val=lambda c,r: max([i+1 for i in range(W) if (i,D-1-c,H-1-r) in S],default=None)
    V=[[val(c,r) for c in range(cols)] for r in range(rows)]
    seg=[]
    for r in range(rows):
        for c in range(cols+1):
            a=V[r][c-1] if c>0 else None; b=V[r][c] if c<cols else None
            if a!=b: seg.append(((c,r),(c,r+1)))
    for r in range(rows+1):
        for c in range(cols):
            a=V[r-1][c] if r>0 else None; b=V[r][c] if r<rows else None
            if a!=b: seg.append(((c,r),(c+1,r)))
    return cols,rows,seg
def grille(x,y,cols,rows):
    L=['<line x1="%.1f" x2="%.1f" y1="%.1f" y2="%.1f"></line>'%(x+c*CEL,x+c*CEL,y,y+rows*CEL) for c in range(cols+1)]
    L+=['<line x1="%.1f" x2="%.1f" y1="%.1f" y2="%.1f"></line>'%(x,x+cols*CEL,y+r*CEL,y+r*CEL) for r in range(rows+1)]
    return '<g stroke="#dfe5ea" stroke-width=".7">'+"".join(L)+'</g>'
def traits(x,y,seg,classe):
    # fusionne les segments colinéaires pour des traits propres
    hz={};vt={}
    for (a,b) in seg:
        if a[1]==b[1]: hz.setdefault(a[1],[]).append(a[0])
        else: vt.setdefault(a[0],[]).append(a[1])
    L=[]
    for yy,xs in hz.items():
        xs=sorted(xs); s=xs[0]; p=xs[0]
        for q in xs[1:]+[None]:
            if q is not None and q==p+1: p=q; continue
            L.append((s,yy,p+1,yy)); 
            if q is not None: s=p=q
    for xx,ys in vt.items():
        ys=sorted(ys); s=ys[0]; p=ys[0]
        for q in ys[1:]+[None]:
            if q is not None and q==p+1: p=q; continue
            L.append((xx,s,xx,p+1))
            if q is not None: s=p=q
    col="#2f6aa3" if "exs" in classe else "#d63a2f"
    return '<g class="%s">'%classe+"".join('<line stroke="%s" stroke-width="1.8" stroke-linecap="round" x1="%.1f" y1="%.1f" x2="%.1f" y2="%.1f"></line>'%(col,x+a*CEL,y+b*CEL,x+c*CEL,y+d*CEL) for a,b,c,d in L)+'</g>'
def vues(S,ex):
    cd,rd,sd=vue(S,'dessus'); cf,rf,sf=vue(S,'face'); cc,rc,sc=vue(S,'droit')
    xd,yd=6,16; yf=yd+rd*CEL+28; xc=6+cf*CEL+14
    t=lambda x,y,s:'<text fill="#5c646b" font-size="9" font-weight="800" x="%d" y="%d">%s</text>'%(x,y,s)
    out=[grille(xd,yd,cd,rd),t(xd,yd-5,"DESSUS"),traits(xd,yd,sd,"anss exs" if ex else "anss reponse"),
         grille(6,yf,cf,rf),t(6,yf-5,"FACE"),traits(6,yf,sf,"anss reponse"),
         grille(xc,yf,cc,rc),t(xc,yf-5,"CÔTÉ DROIT"),traits(xc,yf,sc,"anss reponse")]
    W=max(xc+max(cc*CEL,52), xd+cd*CEL)+6; Hh=yf+max(rf,rc)*CEL+6
    return '<svg font-family="Inter" font-size="11" style="max-height:1.9in" viewbox="0 0 %d %d" width="100%%">%s</svg>'%(W,Hh,"".join(out))
CELL='<div style="border:1pt solid #c9ced2;background:#fff;padding:4pt;display:grid;grid-template-columns:1fr 1.3fr;gap:4pt;align-items:center"><div><b>%d</b>%s</div>%s</div>'
def bloc():
    return '<div style="display:grid;grid-template-columns:1fr 1fr;gap:7pt">'+"".join(CELL%(n,iso(vox(B)),vues(vox(B),n==1)) for n,B in OBJ.items())+'</div>'
if __name__=="__main__":
    import sys
    p=sys.argv[1]; h=open(p,encoding="utf-8").read()
    i=h.find("Dessine les trois vues de chaque objet"); a=h.find('<div style="display:grid;grid-template-columns:1fr 1fr;gap:7pt">',i)
    import re; d=0
    for m in re.finditer(r'<(/?)div\b',h[a:]):
        d+= -1 if m.group(1) else 1
        if d==0: k=h.find('>',a+m.end())+1; break
    h=h[:a]+bloc()+h[k:]; open(p,"w",encoding="utf-8").write(h); print("remplacé",k-a)
