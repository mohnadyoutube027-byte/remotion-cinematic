"""Adapter for the original user-supplied mk-tabasheer-motion package.
Usage: python3 scripts/nova-chalk.py timeline.json visual.mp4
Set NOVA_TABASHEER_DIR to the unpacked original skill directory.
"""
import json, os, sys, math
from pathlib import Path
from bisect import bisect_right
root = Path(os.environ["NOVA_TABASHEER_DIR"]).resolve()
if not (root / "scripts" / "tabasheer.py").is_file():
    raise RuntimeError("Missing original Tabasheer engine")
sys.path.insert(0, str(root / "scripts"))
import tabasheer as T
scenes = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
if not scenes:
    raise ValueError("Empty timeline")
T.setup("9:16", os.getenv("NOVA_CHALK_PALETTE","navy"))
W,H,U,P=T.W,T.H,T.U,T.P
starts=[s["start"] for s in scenes]
def wrap(text,size,max_width):
    lines=[];line=""
    for word in text.split():
        candidate=(line+" "+word).strip()
        if line and T.text_size(candidate,size)[0]>max_width:
            lines.append(line);line=word
        else: line=candidate
    if line: lines.append(line)
    return lines
def shot(i,t):
    s=scenes[i];p=T.ease(t/max(.5,s["end"]-s["start"]));L=T.layer();d=T.draw(L)
    size=52*U
    lines=wrap(s["caption"],size,W*.81)
    while len(lines)>4 and size>22*U:
        size-=4*U;lines=wrap(s["caption"],size,W*.81)
    for j,line in enumerate(lines):
        T.text(L,line,size,P["chalk"],H*.13+j*size*1.35,T.eout((t-j*.18)/.7))
    # Reusable visual metaphor: progressive stepping stones and a reaching character.
    n=5; y=H*.78
    for k in range(n):
        x=W*(.2+.15*k); top=y-k*H*.044
        pts=[(x-W*.055,top),(x+W*.055,top),(x+W*.055,y+H*.035),(x-W*.055,y+H*.035),(x-W*.055,top)]
        T.sketch(d,T.partial(pts,T.eout((t-k*.19)/.45)),P["key"] if k==n-1 else P["cool"],4,seed=200+k)
    xx=W*(.22+.49*p); yy=y-H*.044*(4*p)-H*.075
    T.stickman(d,xx,yy,1.05,color=P["chalk"],seed=8)
    T.sparks(d,W*.8,y-H*.22,(t-.9)/1.0,P["key"],n=12,seed=9)
    T.text(L,"NOVA CHALK",24*U,P["chalk"],H*.94,alpha=.45)
    return T.compose([L])
def frame(t):
    i=max(0,min(len(scenes)-1,bisect_right(starts,t)-1));local=t-starts[i]
    image=shot(i,local)
    if i and local<.35:
        prev=shot(i-1,scenes[i-1]["end"]-starts[i-1]-.001)
        image=T.eraser_wipe(prev,image,local/.35,i)
    return image
T.render(frame,scenes[-1]["end"],sys.argv[2],fps=30)
