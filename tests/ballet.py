"""Dance by touch on the south bank, by a piano or with an invited partner."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 393, "height": 852}, is_mobile=True,has_touch=True)
    page.add_init_script("window.requestAnimationFrame = () => {}")
    page.route_web_socket("**/*", lambda socket: socket.send('{"type":"OPEN"}'))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto((root / "index.html").as_uri(), timeout=100000)
    js = page.evaluate
    js("""() => {
      renderer.render=()=>{};
      $("#mamma").checked=true;
      $("#with-media").checked=false;
      startWalk("Birch","",null);
      window.originalLamp=me.light.parent;
      window.stepFrame=()=>frame(performance.now());
      stepFrame();
    }""")
    def tap(name):
        page.get_by_role("button", name=name, exact=True).tap(timeout=6000)

    tap("Actions")
    page.locator("#open-book").tap()
    tap("Adventures")
    tap("Ballet pavilion")
    assert js('life.pose==="dance" && !ballet.current && !$("#ballet").hidden')
    assert js('me.light.parent===scene && life.validPacket(life.packet())')
    assert js('!$("#daybook").open && !$("#stick").getBoundingClientRect().width')
    js("""() => {
      const {x,z,y}=balletSite;
      for(let j=0;j<64;j++){
        const a=j*PI/32, p=x+3.33*cos(a),q=z+3.33*sin(a);
        if(Math.abs(floor(p,q)-y)>.067) throw Error("Raised edge "+j);
      }
      if (!valleyPlots.check({cells:{"12,28":[1,0]}}) ||
          !valleyPlots.check({objects:{p1234567890123456:{x:12,z:28,turn:0,kind:"bench"}}}))
        throw Error("Can place scenery on stage");
      for(const d of [4,[],[5,2,20],[1,1,-1],[2,1.1,10],[3,1,1e9],[0,2,4,0]])
        if(life.validPacket({...life.packet(),ballet:d}))throw Error("Invalid move accepted");
      offset=900;
    }""")
    signatures = set()
    for i, step in enumerate(["Plié", "Pirouette", "Arabesque", "Little jump", "Révérence"]):
        tap(step)
        assert js("(id)=>life.packet().ballet[0]===id && life.validPacket(life.packet())", i)
        signature = js("""() => {
           const action=ballet.current;
           const skin=me.root.children.find(o=>o.isSkinnedMesh);
           action.start=performance.now()/1000-action.duration*(action.id===1?.4:.52);
           stepFrame();
           const sample=[skin.rotation.y,skin.position.y,me.head.rotation.x,
             ...skin.skeleton.bones.slice(-2).map(b=>b.rotation.x)];
           if(sample.some(n=>!Number.isFinite(n)))throw Error("Broken rig");
           action.start-=4;
           stepFrame();
           if(ballet.current || life.pose!=="dance")throw Error("Unexpected automatic step");
           return sample.map(n=>Math.round(n*10)).join(",");
        }""")
        signatures.add(signature)
    assert len(signatures) == 5, signatures
    tap("Pirouette")
    tap("Little jump")
    assert js('$("#ballet .next").textContent==="Little jump" && ballet.current.id===1')
    js("ballet.current.start-=3; stepFrame()")
    assert js("ballet.current.id===3")
    tap("Plié")
    tap("Plié")
    assert not js('!!$("#ballet .next")')
    tap("Done")
    assert js('me.light.parent===originalLamp && !life.pose && $("#ballet").hidden')
    js("""() => {
      life.travel("",12,32.45);
      for(let i=0;i<34;i++) life.step(vec(0,0,-2),.05,i*.05);
      if (life.nearest()?.id!=="ballet") throw Error("Cannot walk onto the stage");
      life.use(life.nearest());
    }""")
    page.keyboard.press("5")
    assert js("ballet.current.id===4")
    page.keyboard.press("Escape")
    assert js('!life.pose && !ballet.current')
    js('life.travel("lounge");activities.main()')
    tap("Together")
    tap("Dance")
    tap("Arabesque")
    assert js('life.room==="lounge" && ballet.current.id===2')
    js("life.step(vec(1,0,0),.04,performance.now()/1000)")
    assert js('!life.pose && $("#ballet").hidden && me.light.parent===originalLamp')
    js('life.goto("ballet");life.reset()')
    assert js('!document.body.classList.contains("dancing") && me.light.parent===originalLamp')
    assert not errors, errors
    browser.close()
    print("Ballet entry, touch, five distinct poses, timing, stage, piano room and cleanup passed")
