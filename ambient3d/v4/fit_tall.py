"""Fit .amb-tall, the shadow of a part narrow for its height, to the `tall` sheet:

    python3 v4/fit_tall.py <dir of .npy> <work dir>

Needs tall-pale-{key0-0,key1-0,key2-0,key2-45,fill}.npy from shapes.py. The CSS
itself is drawn in Chrome and compared as seen (rms, of 255), round the parts and
not on them. Each part gets the ray its own place has, which CSS cannot know, so
that a streak is not marked down for pointing a few degrees off. Prints the law
for wide parts, the one in ambient.css, then the search.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
SRC, S = map(os.path.abspath, sys.argv[1:3])
TALL=eval(re.search(r"TALL = (\[.*?\])\n\n",open(ROOT+"/ambient3d/v4/shapes.py").read(),re.S).group(1))
REF={q:(.935+(.112-.226*d)*d)*np.exp(-.2/(.4+.23*d))+.103+(.276-.092*d)*d for q,d in enumerate((0,.5,1))}
CASES=[("key0-0",0,0,.46,.5),("key1-0",1,0,.6,.35),("key2-0",2,0,.68,.2),("key2-45",2,45,.68,.2)]
fr=[.05,.17,.32,.48,.65,.82,1]
def ray(x,y,d,t):
    a=np.radians(t); lamp=(-np.sin(a),-np.cos(a)); R=1+.8*d; L,z=390*R,215*R-40; F=(.2,.7,1.)[d]
    x,y=x-300,y-224; al=x*-lamp[0]+y*-lamp[1]; ac=x*-lamp[1]-y*-lamp[0]; f,q=(L+al)/z,F*ac/z
    vx,vy=f*-lamp[0]+q*-lamp[1], f*-lamp[1]+q*lamp[0]; n=np.hypot(vx,vy)
    return f"--_amb-x:{-vx/n:.4f};--_amb-y:{-vy/n:.4f};--_amb-cot:{n:.4f};"
def cast(b,s,T,q,g,T0,e,w):
    ink=lambda f:f"rgb(0 0 0 / calc(1 - pow(1 - ({T0} + {T-T0:.3f}*var(--_d)) * var(--_amb-se), .4167 * {(1-w*f)/(1-w*.5):.4f} / clamp(1, {q} * 7 * var(--amb-width) / (var(--amb-thickness) * var(--_amb-cot)), 7))))"
    c=[f"calc(var(--_amb-x)*var(--_amb-cot)*var(--_h)*-{f*e:.4f}) calc(var(--_amb-y)*var(--_amb-cot)*var(--_h)*-{f*e:.4f}) calc(var(--_h)*{f}*var(--_bl)*{b} + .5px) calc(var(--_h)*{f}*var(--_sp)*{s}) {ink(f)}" for f in fr]
    c+=["0 0 calc(var(--_h)*1.15 + .2px) calc(var(--_h)*.23) rgb(0 0 0 / calc(1 - pow(1 - (1 - var(--_amb-share))*.19,.4167)))","0 0 calc(var(--_h)*4.46 + 2.4px) calc(var(--_h)*.5) rgb(0 0 0 / calc(1 - pow(1 - (1 - var(--_amb-share))*.06,.4167)))"]
    G="min(var(--_h), %s * var(--amb-width) * 1px)"%g
    k="(1 + var(--_amb-share) * var(--_on) * (.84 + (.64 * var(--_d) - .88) * var(--_d)) * .8)"
    c.append(f"calc(var(--_amb-x)*{G}*var(--_amb-cot)*.19) calc(var(--_amb-y)*{G}*var(--_amb-cot)*.19) calc({G}*(1.43 + .1*var(--_d)) + .5px) calc({G}*(.18 + (.58 - .44*var(--_d))*var(--_d))) color(from var(--amb-ground) srgb-linear calc((r*(var(--_amb-kd) + var(--_amb-fd)) + var(--_amb-ks) + var(--_amb-fs))*{k}) calc((g*(var(--_amb-kd) + var(--_amb-fd)) + var(--_amb-ks) + var(--_amb-fs))*{k}) calc((b*(var(--_amb-kd) + var(--_amb-fd)) + var(--_amb-ks) + var(--_amb-fs))*{k}))")
    return ",".join(c)
enc=lambda v:np.clip(np.where(v<=.0031308,12.92*v,1.055*np.maximum(v,1e-9)**(1/2.4)-.055),0,1)*255
npy=lambda l:np.load(f"{SRC}/tall-pale-{l}.npy")
fill=npy("fill")
want=[enc(k*npy(l)+f*fill)[::2,::2] for l,_,_,k,f in CASES]
Y,X=np.mgrid[0:448,0:600]+.5
off=np.ones((448,600),bool); near=np.zeros((448,600),bool)
for x,y,d,h in TALL:
    r=np.hypot(X-x,Y-y); off&=r>d/2+1.5; near|=r<d/2+h*2.2+8
M=off&near
def score(params):
    pages=[]
    for c,(l,d,t,k,f) in enumerate(CASES):
        a=np.radians(t)
        pages.append(f"""<!DOCTYPE html><style>{open(ROOT+'/packages/ambient-css/src/ambient.css').read()}</style><style>body{{margin:0}}</style><style id=c></style><div class="amb-scene" style="width:600px;height:448px;--_amb-lead:9999px;--amb-light-saturation:0%;--amb-light-distance:{d/2};--amb-key-light-intensity:{k*REF[d]/.6396};--amb-fill-light-intensity:{f/.5773};--amb-light-x:{-np.sin(a)};--amb-light-y:{-np.cos(a)};--amb-light-span:448px;--amb-albedo:color(srgb-linear .8 .8 .8)">"""+"".join(f'<div class="ambient amb-surface amb-fillet amb-tall" style="position:absolute;left:{x-D/2}px;top:{y-D/2}px;width:{D}px;height:{D}px;border-radius:50%;--amb-thickness:{h};--amb-width:{D};--amb-fillet-width:1.2;{ray(x,y,d,t)}"></div>' for x,y,D,h in TALL)+"</div>")
    css=[f".amb-tall.amb-tall{{box-shadow:{cast(*p)}}}" if p and p!="wide" else (".amb-tall.amb-tall{--amb-bounce:1}" if not p else "") for p in params]
    json.dump(dict(pages=pages,css=css,wide=[p=="wide" for p in params]),open(S+"/tf.json","w"))
    open(S+"/shoot.cjs","w").write(f"""const fs=require("fs");const {{chromium}}=require("module").createRequire("{ROOT}/apps/demo/package.json")("playwright");(async()=>{{const j=JSON.parse(fs.readFileSync("{S}/tf.json"));const b=await chromium.launch({{channel:"chrome"}});
await Promise.all(j.pages.map(async(h,c)=>{{const p=await b.newPage({{viewport:{{width:600,height:448}}}});await p.setContent(h);for(let i=0;i<j.css.length;i++){{await p.evaluate(([t,w])=>{{document.getElementById("c").textContent=t;document.querySelectorAll(".amb-fillet").forEach(e=>e.classList.toggle("amb-tall",!w))}},[j.css[i],j.wide[i]]);await p.screenshot({{path:`{S}/f-${{i}}-${{c}}.png`}})}}}}));await b.close()}})()""")
    subprocess.run(["node", S + "/shoot.cjs"], check=True)
    out=[]
    for i in range(len(params)):
        e=[]
        for c in range(4):
            have=np.asarray(Image.open(f"{S}/f-{i}-{c}.png").convert("L"),float); e.append(np.sqrt(((have-want[c])[M]**2).mean()))
        out.append(e)
    return out
if __name__=="__main__":
    for n,e in zip(("wide law","amb-tall now"),score(["wide",None])): print(n,np.round(e,1))
    best=[1.1,.5,.99,.8,1.3,.87,1.08,-.37]; w=[.1,.15,.03,.12,.15,.07,.03,.15]; hi=[9,9,.995,9,9,.99,1.1,.95]
    for rnd in range(2):
        for ax in (5,6,7,1,0,3,2,4):
            ps=[tuple(best[:ax]+[round(min(hi[ax],best[ax]+w[ax]*k),3)]+best[ax+1:]) for k in (-1.5,-.7,0,.7,1.5)]
            r=score(ps); m=[np.mean(e) for e in r]; i=int(np.argmin(m)); best=list(ps[i])
        print(best,np.round(r[i],1),round(m[i],2),flush=True); w=[v*.5 for v in w]
    r=score([tuple(best)])
    rows=[np.hstack([want[c],np.asarray(Image.open(f"{S}/f-0-{c}.png").convert("L"),float)]) for c in(0,2)]
    Image.fromarray(np.vstack(rows).astype("uint8")).save(S+"/tall.png")
