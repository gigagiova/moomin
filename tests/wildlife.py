"""Step encounters on the game clock and listen to the frogs offline."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("window.requestAnimationFrame = f => {window.tick = f}")
    page.goto(url, timeout=60000)
    page.evaluate("""() => {
        entrance.hidden=true
        renderer.render=()=>{}
        let ms=0
        Date.now=()=>start+ms
        // Keepsakes stream in and out as the walker moves. The rest of
        // the scene, including the wildlife pools, must stay bounded.
        const sceneSize=()=>scene.children.filter(m=>!m.name.startsWith("keepsake-")).length
        // A real walk installs the seasonal decorations before its first frame.
        christmas.refresh()
        const initial=sceneSize()
        const animals=scene.children.filter(m=>m.name.startsWith("wildlife-"))
        const wings=scene.getObjectByName("wildlife-wings")
        const bow=scene.getObjectByName("wildlife-rainbow")
        window.step=(seconds)=>{
          let perched=false, rainbow=false
          for(let i=0;i<seconds*25;i++){
            ms+=40
            tick(last+40)
            if(sceneSize()!==initial)throw Error("Scene grew during play")
            for(const m of animals){
              if(!m.isInstancedMesh)continue
              const b=m.instanceMatrix
              if(m.count>b.count || b.updateRanges.length>1 ||
                 !b.array.subarray(0,m.count*16).every(Number.isFinite))
                throw Error("Invalid instance buffer for "+m.name)
            }
            const crown=me.crownAnchor.getWorldPosition(vec())
            for(let j=0;j<wings.count;j++){
              const p=vec().fromArray(wings.instanceMatrix.array,16*j+12)
              if(p.distanceTo(crown)<.15)perched=true
            }
            rainbow ||= bow.visible
          }
          return {rainbow,perched,wings:wings.count}
        }
    }""")
    visit = page.evaluate("place(1,11); step(8)")
    assert visit["perched"] and visit["rainbow"], visit
    assert not page.evaluate("step(2).rainbow")
    assert page.evaluate("offset=900; step(1).wings") == 0
    # Even on the lowest drawing setting a second visit keeps the interactions.
    again = page.evaluate("offset=0; drawScale=.68; wildlife.reset(); step(6)")
    assert again["wings"] and again["perched"] and again["rainbow"], again
    print("Butterfly and rainbow appeared at both detail levels, wings rested at night")

    # Check the tail base on the rendered model, not just the animation timer.
    # Its attachment point sits a paw's height above the perch in this pose.
    landed = page.evaluate("""() => {
        const home=squirrelHomes.find(h => Math.hypot(h.x+2.47,h.z-12)<.2)
        place(home.x+.6,home.z+.2)
        wildlife.reset()
        step(1.7)
        const tails=scene.getObjectByName("wildlife-plumes")
        for(let i=0;i<tails.count;i++){
          const p=vec().fromArray(tails.instanceMatrix.array,16*i+12)
          if(Math.hypot(p.x-home.tx,p.z-home.tz)<.12 && Math.abs(p.y-home.ty-.11)<.03)
            return true
        }
        return false
    }""")
    assert landed, "The squirrel missed the birch branch"
    print("Squirrel landed on the branch")

    # One player sounds a note. With a friend across the river the round
    # continues even after the initial notes from both arrivals have decayed.
    duet = page.evaluate("""async () => {
        const startTime=Date.now()
        const rate=24000
        context=new OfflineAudioContext(2,rate*7,rate)
        Object.defineProperties(context,{
          state:{value:"running"},
          currentTime:{get:()=>(Date.now()-startTime)/1000}
        })
        const bank=bridgeEnd+.65
        place(bridgeX(bank),bank)
        step(3)
        const state={x:bridgeX(-bank),z:-bank,r:0,s:0}
        guests.set("friend",{model:partner,state,id:"friend"})
        step(4)
        const sound=await context.startRendering()
        const audible=(a,b)=>[0,1].some(c=>sound.getChannelData(c)
          .subarray(rate*a,rate*b).some(x=>Math.abs(x)>.001))
        return {entry:audible(0,1), quiet:!audible(1,3), round:audible(4,7)}
    }""")
    assert all(duet.values()), duet
    assert not errors, errors
    print("Solo note and duet on opposite banks passed with bounded instance buffers")
    browser.close()
