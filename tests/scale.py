"""Measure both walkers, camera clearance and moving clothes on the game rigs."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.add_init_script("window.requestAnimationFrame = () => {}")
    page.goto(url, timeout=60000)
    sizes = page.evaluate("""() => {
        follow(me.root.position, 1/60)
        camera.updateMatrixWorld()
        return [me,partner].map(m=>{
          m.root.position.copy(me.root.position)
          m.move(0,1/60,0,1.8)
          const feet=m.root.position.clone(), hat=m.crownAnchor.getWorldPosition(vec())
          const height=hat.y-feet.y
          const screen=(hat.project(camera).y-feet.project(camera).y)*.5
          return {height,screen}
        })
    }""")
    for size in sizes:
        # The cottage's arched door is 2.77 units high. Include headwear.
        assert 1.0 < size["height"] < 1.22, size
        assert 0.30 < size["screen"] < 0.39, size
    print(
        "Both walkers fit below half the door and fill about a third of the frame",
        sizes,
    )

    clearance = page.evaluate("""()=>{
        let minClearance=Infinity, footError=0
        for(const offset of bridgeOffsets) {
          for (const direction of [-1,1]) {
            place(offset+bridgeX(0),0)
            yaw=direction*PI/2
            framing=undefined
            lift=0
            const p=me.root.position
            follow(p,1/60)
            const f=1.7/abs(across(camera.position.x,camera.position.z))
            const rail=p.clone().add(vec(0,.45,0)).lerp(camera.position,f)
            minClearance=min(minClearance,rail.y-span(along(rail.x,rail.z))-1.11)
          }
          place(offset+bridgeX(3.2),3.2)
          me.move(0,1/60,0,2.1)
          for(const {x,y,z} of me.soles)
            footError=max(footError,abs(y-floor(x,z)))
        }
        return {minClearance, footError}
    }""")
    assert clearance["minClearance"] > 0.05, clearance
    assert clearance["footError"] < 0.01, clearance
    print("Sightlines over both rails and planted feet on all three bridges", clearance)

    dress = page.evaluate("""()=>{
        const skirt=me.root.getObjectByName("skirt-satin")
        const collar=me.root.getObjectByName("collar")
        const sleeves=me.root.getObjectsByProperty("name","sleeve")
        const vertex=i=>skirt.getVertexPosition(i,vec())
        const bottom=skirt.geometry.attributes.position.count-1
        const base=new T.Box3()
        let minGap=Infinity, edgeTravel=0, waistTravel=0
        let first, hem, time=0
        for(let i=0;i<120;i++){
          const dt=i%4===0 ? .08 : 1/60
          time+=dt
          const walking=i>0 && i<65
          if(i>20 && i<41) me.root.rotation.y+=dt*4
          me.move(walking?walkSpeed:0,dt,0,time)
          me.root.updateMatrixWorld(true)
          const top=base.setFromObject(collar,true).max.y
          for(const sleeve of sleeves)
            minGap=min(minGap,top-base.setFromObject(sleeve,true).max.y)
          if(!i){ first=vertex(0); hem=vertex(bottom) }
          waistTravel=max(waistTravel,first.distanceTo(vertex(0)))
          edgeTravel=max(edgeTravel,hem.distanceTo(vertex(bottom)))
        }
        return {minGap,waistTravel,edgeTravel,rest:hem.distanceTo(vertex(bottom))}
    }""")
    assert 0.018 < dress["minGap"] < 0.12, dress
    assert dress["waistTravel"] < 0.001, dress
    assert 0.08 < dress["edgeTravel"] < 0.48 and dress["rest"] < 0.05, dress
    print("Raised collar, anchored waist, trailing and settling hem", dress)
    jackets = page.evaluate("""() => {
        const m = pappaModel;
        const body = m.root.children.find(o => o.isSkinnedMesh);
        const [chest,,left,right] = body.skeleton.bones;
        const ray = new T.Raycaster();
        let time = 0, gap = Infinity, cover = Infinity, drift = 0;
        for (const [outfit,name] of [[1,"mint"], [2,"blueberry"]]) {
          function pose(gesture, speed=0) {
            time += 1/30;
            m.move(speed,1/30,0,time);
            m.style({outfit,accessory:1,hat:1}, gesture, time);
            m.root.updateMatrixWorld(true);
          }
          pose("");
          const coat = m.root.getObjectByName(name);
          const scarf = m.root.getObjectByName("scarf").geometry.attributes.position;
          if (!coat.visible || coat.skeleton !== body.skeleton)
            throw Error("Jacket not fitted to this walker");
          // The knot hangs down the front. Measure the bottom of the
          // wrap at the sides, where it used to encircle both upper arms.
          for(let i=0;i<scarf.count;i++) {
            if (Math.abs(scarf.getZ(i)) < .1)
              gap = Math.min(gap, scarf.getY(i) - left.position.y);
          }
          const {position,skinIndex} = coat.geometry.attributes;
          const cuffs = [];
          for (const [side,arm] of [[-1,left],[1,right]]) {
            // From either side of the shoulder, fabric must be the first
            // surface reached. A bare crescent used to show above the arm.
            const origin = chest.localToWorld(vec(side,arm.position.y+.07,0));
            const centre = chest.localToWorld(vec(0,arm.position.y+.07,0));
            ray.set(origin,centre.sub(origin).normalize());
            const hit = mesh => ray.intersectObject(mesh,false)[0].distance;
            cover = Math.min(cover, hit(body)-hit(coat));
            // Track the outer edge of each sleeve in the arm's own frame.
            let tip = -1;
            for(let i=0;i<position.count;i++)
              if (coat.skeleton.bones[skinIndex.getX(i)] === arm &&
                (tip < 0 || side*position.getX(i) > side*position.getX(tip))) tip = i;
            if(tip < 0) throw Error("Missing sleeve");
            const sample = () => arm.worldToLocal(coat.localToWorld(coat.getVertexPosition(tip,vec())));
            cuffs.push({sample, start:sample()});
          }
          for(let i=0;i<60;i++) {
            pose(i>=20 && i<42 ? "wave" : "", i<20 ? walkSpeed : 0);
            for(const {sample,start} of cuffs) drift = Math.max(drift,start.distanceTo(sample()));
          }
          m.style({}, "", time);
          if(coat.visible || m.root.getObjectByName("scarf").visible)
            throw Error("Classic outfit kept previous clothes");
        }
        return {gap,cover,drift};
    }""")
    assert 0.1 < jackets["gap"] < 0.22, jackets
    assert jackets["cover"] > 0.004, jackets
    assert jackets["drift"] < 1e-5, jackets
    print("Both jackets cover the shoulders and follow the arms under the scarf", jackets)
    browser.close()
