"""Measure both walkers, camera clearance and the moving dress on the game rigs."""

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
    browser.close()
