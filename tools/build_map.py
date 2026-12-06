"""把 OpenStreetMap 原始数据(.osm)转换成游戏用的精简 JSON。
用法: python3 tools/build_map.py <osm目录> <区域名> <输出json>
数据 (c) OpenStreetMap contributors, ODbL."""
import xml.etree.ElementTree as ET, glob, math, json, collections, sys
D={"shibuya":(35.65950,139.70055),"shinjuku":(35.6925,139.7025),"akihabara":(35.6995,139.7715),"asakusa":(35.7125,139.7965),"ueno":(35.7120,139.7740),"harajuku":(35.6700,139.7050),"ginza":(35.6715,139.7650)}
SRC,NAME,OUT=sys.argv[1:4]
LAT0,LON0=D[NAME]
MX=111320*math.cos(math.radians(LAT0)); MZ=110940
def xz(lat,lon): return (round((lon-LON0)*MX,1), round(-(lat-LAT0)*MZ,1))
nodes={};ways={};rels={};ntags={}
for f in glob.glob(SRC+"/c_*.osm"):
    r=ET.parse(f).getroot()
    for n in r.findall("node"):
        i=n.get("id"); nodes[i]=(float(n.get("lat")),float(n.get("lon")))
        t={x.get("k"):x.get("v") for x in n.findall("tag")}
        if t: ntags[i]=t
    for w in r.findall("way"):
        ways[w.get("id")]=([x.get("ref") for x in w.findall("nd")],{x.get("k"):x.get("v") for x in w.findall("tag")})
    for w in r.findall("relation"):
        rels[w.get("id")]=([(m.get("type"),m.get("ref"),m.get("role")) for m in w.findall("member")],{x.get("k"):x.get("v") for x in w.findall("tag")})
def pts(nd): return [xz(*nodes[i]) for i in nd if i in nodes]
def runs(p):
    cur=[];res=[]
    for q in p:
        if abs(q[0])<470 and abs(q[1])<500: cur.append(q)
        else:
            if len(cur)>1: res.append(cur)
            cur=[]
    if len(cur)>1: res.append(cur)
    return res
def nm(t): return t.get("name") or t.get("name:ja") or t.get("name:en") or ""
def en(t): return t.get("name:en") or ""
def tagh(t):
    try:
        if "height" in t: return round(float(t["height"].split()[0].replace("m","")),1)
    except: pass
    try:
        if "building:levels" in t: return round(float(t["building:levels"])*3.6+(float(t.get("roof:levels",0))*2.5)+2,1)
    except: pass
    return None
def height(t,area,wid):
    h=tagh(t)
    if h: return h
    if t.get("building") in("hut","shed","kiosk","garage","toilets"): return 3.2
    if t.get("building") in("house","detached","terrace"): return 7.5+int(wid)%3
    h=int(wid)%5
    if t.get("building") in("shrine","temple") or t.get("amenity")=="place_of_worship": return 9+h*1.5
    return round(6+h*3+min(18,math.sqrt(area)*0.5),1)
def area(p):
    a=0
    for i in range(len(p)):
        x1,z1=p[i];x2,z2=p[(i+1)%len(p)]; a+=x1*z2-x2*z1
    return abs(a)/2
out=collections.defaultdict(list)
cnt=collections.Counter()
def addb(p,t,wid):
    if len(p)<4: return
    if p[0]==p[-1]: p=p[:-1]
    a=area(p)
    if a<12: return
    cx=sum(q[0] for q in p)/len(p); cz=sum(q[1] for q in p)/len(p)
    if abs(cx)>420 or abs(cz)>450: return
    if t.get("building") in("roof",) or t.get("location")=="underground" : return
    try:
        if float(t.get("building:levels","1"))<=0 or t.get("layer","0").startswith("-"): return
    except: pass
    b={"p":p,"h":height(t,a,wid),"_t":tagh(t) is not None,"_a":a,"_c":(cx,cz),"_w":int(wid) if str(wid).isdigit() else hash(wid)}
    try: b["m"]=round(float(t.get("min_height",0)),1) or (round(float(t["building:min_level"])*3.6,1) if "building:min_level" in t else None)
    except: b["m"]=None
    if "building:part" in t: b["_part"]=1
    for tk,key in (("building:colour","c"),("roof:colour","rc")):
        if t.get(tk): b[key]=t[tk].strip().lower()
    if t.get("roof:shape") in("gabled","hipped","pyramidal","dome","onion","skillion","round","half-hipped","gambrel","mansard"): b["rs"]=t["roof:shape"]
    try:
        if t.get("roof:height"): b["rh"]=round(float(t["roof:height"].split()[0]),1)
    except: pass
    if t.get("building:material") in("glass",) or t.get("building:facade:material")=="glass": b["g"]=1
    if not b["m"]: del b["m"]
    if nm(t): b["n"]=nm(t)
    if en(t): b["e"]=en(t)
    k=t.get("shop") or t.get("amenity") or t.get("tourism") or t.get("building")
    if k and k!="yes": b["k"]=k
    out["b"].append(b)
used=set()
for rid,(mem,t) in rels.items():
    if ("building" in t or "building:part" in t) and t.get("type")=="multipolygon":
        for ty,ref,role in mem:
            if ty=="way" and role in("outer","") and ref in ways:
                addb(pts(ways[ref][0]),t,ref); used.add(ref)
for wid,(nd,t) in ways.items():
    p=pts(nd)
    if len(p)<2: continue
    if ("building" in t or "building:part" in t) and wid not in used and nd[0]==nd[-1]:
        addb(p,t,wid)
    elif "highway" in t:
        h=t["highway"]; cnt[h]+=1
        if t.get("tunnel") in("yes","building_passage") and h not in("footway",): 
            if t.get("layer","0").startswith("-"): continue
        if t.get("indoor")=="yes" or t.get("level","0").startswith("-") or t.get("layer","0").startswith("-"): continue
        if h in("proposed","construction","corridor","elevator","platform"): continue
        r={"t":h}
        if t.get("footway")=="crossing": r["x"]=1
        if nm(t): r["n"]=nm(t)
        if t.get("bridge"): r["br"]=1
        if t.get("lanes"): 
            try:r["l"]=int(t["lanes"])
            except:pass
        if t.get("area")=="yes": r["a"]=1
        for q in runs(p): out["r"].append(dict(r,p=q))
    elif t.get("railway") in("rail","light_rail","subway","narrow_gauge"):
        tn=t.get("tunnel"); 
        try: lay=int(t.get("layer","0").split(";")[0])
        except: lay=0
        if (tn and tn!="building_passage") or lay<0: continue
        if t["railway"]=="subway" and not (t.get("bridge") or tn or lay>0): continue
        e={"br":1 if t.get("bridge") else 0,"n":nm(t)}
        if lay>0: e["l"]=lay
        if t.get("embankment")=="yes": e["e"]=1
        if tn: e["bp"]=1
        if t["railway"]=="subway": e["s"]=1
        for q in runs(p): out["rail"].append(dict(e,p=q))
    elif (t.get("natural")=="water" or t.get("waterway")=="riverbank") and nd[0]==nd[-1]:
        out["w"].append({"p":p[:-1]})
    elif t.get("waterway") in("river","canal"):
        for q in runs(p): out["wl"].append({"p":q,"n":nm(t)})
    elif t.get("leisure") in("park","garden","playground") or t.get("landuse") in("grass",) or t.get("natural") in("wood",):
        if nd[0]==nd[-1]: out["g"].append({"p":p[:-1],"n":nm(t)})
for i,t in ntags.items():
    if i not in nodes: continue
    x,z=xz(*nodes[i])
    if abs(x)>400 or abs(z)>430: continue
    k=t.get("shop") or t.get("amenity") or t.get("tourism") or (t.get("railway") if t.get("railway") in("station","subway_entrance") else None) or (t.get("highway") if t.get("highway") in("traffic_signals","crossing") else None) or (t.get("natural") if t.get("natural")=="tree" else None)
    if not k: continue
    if k in("tree","traffic_signals","crossing"):
        out[k].append([x,z]); continue
    if k=="vending_machine": out["vend"].append([x,z]); continue
    if not t.get("name") and k!="subway_entrance": continue
    if t.get("level","0").startswith("-"): continue
    d={"x":x,"z":z,"k":k,"n":nm(t)}
    if en(t): d["e"]=en(t)
    if t.get("cuisine"): d["c"]=t["cuisine"]
    if t.get("ref"): d["ref"]=t["ref"]
    out["poi"].append(d)
# 带 building:part 的建筑外轮廓只保留碰撞；无高度标签的建筑按周边已标注建筑推算高度
def inpoly(p,x,z):
    c=False;j=len(p)-1
    for i in range(len(p)):
        xi,zi=p[i];xj,zj=p[j]
        if (zi>z)!=(zj>z) and x<(xj-xi)*(z-zi)/(zj-zi+1e-9)+xi: c=not c
        j=i
    return c
parts=[b for b in out["b"] if b.get("_part")]
for b in out["b"]:
    if b.get("_part"): continue
    if any(inpoly(b["p"],*q["_c"]) for q in parts if abs(q["_c"][0]-b["_c"][0])<200 and abs(q["_c"][1]-b["_c"][1])<200): b["o"]=1
grid=collections.defaultdict(list)
for b in out["b"]:
    if b["_t"] and not b.get("_part"): grid[(int(b["_c"][0]//60),int(b["_c"][1]//60))].append(b)
for b in out["b"]:
    if b["_t"] or b.get("k") in("shrine","temple","house","detached","hut","shed"): continue
    gx,gz=int(b["_c"][0]//60),int(b["_c"][1]//60); near=[q for i in(-1,0,1) for j in(-1,0,1) for q in grid.get((gx+i,gz+j),[]) if math.hypot(q["_c"][0]-b["_c"][0],q["_c"][1]-b["_c"][1])<90 and q["h"]<120]
    if len(near)>=3:
        hs=sorted(q["h"] for q in near); ar=sorted(q["_a"] for q in near); mh=hs[len(hs)//2]; ma=ar[len(ar)//2]
        k=max(0.55,min(1.45,(b["_a"]/ma)**0.3)); j=0.85+(b["_w"]%7)*0.05
        b["h"]=round(max(4,min(mh*1.6,mh*k*j)),1)
for b in out["b"]:
    for k in [k for k in b if k.startswith("_")]: del b[k]
print({k:len(v) for k,v in out.items()}); print([ (b["n"],b["h"]) for b in out["b"] if b.get("n") and b["h"]>60])
json.dump(out,open(OUT,"w"),ensure_ascii=False,separators=(",",":"))
