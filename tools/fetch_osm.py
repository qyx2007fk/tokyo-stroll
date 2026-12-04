import urllib.request, time, sys, os
D={"shibuya":(35.65950,139.70055),"shinjuku":(35.6925,139.7025),"akihabara":(35.6995,139.7715),"asakusa":(35.7125,139.7965),"ueno":(35.7120,139.7740),"harajuku":(35.6700,139.7050),"ginza":(35.6715,139.7650)}
for name in sys.argv[1:]:
    la,lo=D[name]; W,S,E,N=lo-0.0045,la-0.004,lo+0.0045,la+0.004
    os.makedirs(name,exist_ok=True)
    nx=ny=3
    for i in range(nx):
        for j in range(ny):
            w=W+(E-W)*i/nx; e=W+(E-W)*(i+1)/nx; s=S+(N-S)*j/ny; n=S+(N-S)*(j+1)/ny
            url=f"https://api.openstreetmap.org/api/0.6/map?bbox={w:.5f},{s:.5f},{e:.5f},{n:.5f}"
            for t in range(5):
                try:
                    req=urllib.request.Request(url,headers={"User-Agent":"tokyo-stroll-game/1.0"})
                    d=urllib.request.urlopen(req,timeout=120).read()
                    open(f"{name}/c_{i}_{j}.osm","wb").write(d); print(name,i,j,len(d),flush=True); break
                except Exception as ex:
                    print("err",i,j,ex,flush=True); time.sleep(8)
            time.sleep(1)
