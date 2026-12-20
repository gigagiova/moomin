"""Cross the pond on lilies, swim by tail and steer using a phone thumb."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
with sync_playwright() as pw:
    if os.getenv("WEBKIT"):
        browser = pw.webkit.launch(executable_path=os.environ["WEBKIT"])
    else:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
        )
    page = browser.new_page(
        viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("window.requestAnimationFrame = f => {window.tick = f}")
    page.goto(url, timeout=90000)
    assert not errors, errors
    page.evaluate("""() => {
        document.documentElement.style.cssText="--safe-top:59px;--safe-bottom:34px"
        entrance.hidden=true; game.hidden=false; hosting=true; renderer.render=()=>{}
        window.step = (n=1,hz=40) => {
          for(let i=0;i<n;++i) tick(last+1000/hz)
          return me.root.position.toArray()
        }
        step()
    }""")
    assert page.is_hidden("#hop")
    assert page.evaluate("""squirrelHomes.every(s=>
        bankDistance(s.x,s.z)>.4 && wildlifeGround(s.x,s.z)>0)""")
    page.keyboard.down("d")
    assert page.evaluate("step(103)[0]") > 3.1
    page.keyboard.up("d")
    page.locator("#room").tap()
    page.locator("#visit-pond").tap()
    page.evaluate("step(20)")
    hop = page.locator("#hop").bounding_box()
    stick = page.locator("#stick").bounding_box()
    assert hop and hop["x"] + hop["width"] < 196 < stick["x"]
    assert hop["y"] + hop["height"] < 818
    # Aim a real tap at the first pad. Continue by button or keyboard.
    point = page.evaluate("""()=>{
        camera.updateMatrixWorld()
        const p=pond.pads[0],v=vec(p.x,p.level,p.z).project(camera)
        return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]
    }""")
    page.touchscreen.tap(*point)
    for i in range(6):
        if i == 1:
            page.locator("#hop").tap()
        elif i > 1:
            page.keyboard.press("Space")
        page.evaluate("step(10)")
        assert page.evaluate("me.water.air>.88 && !me.water.swim"), (i, point, errors)
        page.evaluate("step(18)")
        assert page.evaluate(
            """i=>me.water.pad===pond.pads[i] && !me.water.air &&
            pond.pads[i].pressed>0 && abs(me.root.position.y-pond.pads[i].level)<.015""",
            i,
        ), i
    page.keyboard.press("Space")
    page.evaluate("step(30)")
    assert page.evaluate("""!me.water.swim && !me.water.pad && me.root.position.x>18 &&
                              valid(me.root.position.x,me.root.position.z)""")
    print(
        "Both shores, tap targeting, Hop, Space, six landings and phone control spacing passed"
    )

    # Walk off a leaf, then swim into clear water. Test the stroke with both
    # character rigs and verify the tuft changes sides and pushes in pulses.
    for model in ["pappaModel", "mammaModel"]:
        result = page.evaluate(
            """m=>{
            me.root.visible=false; me=m==="pappaModel"?pappaModel:mammaModel; me.root.visible=true; resetInput()
            const pad=pond.pads[1];
            place(pad.x,pad.z);yaw=me.root.rotation.y=PI
            keys.add("KeyW"); step(53); keys.clear()
            const dipped=me.water.swim===1 && !me.water.pad
            step(60)
            const p=me.root.position,drift=p.clone(); step(12)
            if(!dipped || p.distanceTo(drift)>.001)return {dipped,p}
            const start=p.clone()
            yaw=me.root.rotation.y=-PI/2
            keys.add("KeyW")
            const speeds=[],tips=[]
            for(let i=0;i<60;i++){
                step()
                if(i>18){
                    speeds.push(me.water.speed)
                    tips.push(me.tailTip.getWorldPosition(vec()).z-p.z)
                }
            }
            keys.clear()
            const travel=p.x-start.x
            const glideStart=p.clone()
            step(65)
            return {travel,drift:p.distanceTo(glideStart),stopped:me.water.speed===0,
                sweep:max(...tips)-min(...tips),pulse:max(...speeds)-min(...speeds),
                swimming:me.water.swim===1}
        }""",
            model,
        )
        assert result.get("swimming") and result["travel"] > 1.6, result
        assert 0.05 < result["drift"] < 0.65 and result["stopped"], result
        assert result["pulse"] > 0.3 and result["sweep"] > 0.32, result
        print(model, "tail travel, stroke pulses and coasting passed", result)

    # Steer from the water back to the bank with the right thumb.
    page.evaluate("""()=>{
        resetInput(); place(9.7,15.2); yaw=me.root.rotation.y=-PI/2; step(20)
    }""")
    if not os.getenv("WEBKIT"):
        touch = page.context.new_cdp_session(page)
        x, y = stick["x"] + stick["width"] / 2, stick["y"] + stick["height"] / 2

        def finger(kind, x, y):
            touch.send(
                "Input.dispatchTouchEvent",
                {
                    "type": "touch" + kind,
                    "touchPoints": [{"x": x, "y": y, "id": 1}] if kind != "End" else [],
                },
            )

        finger("Start", x, y - 38)
        page.evaluate("step(24)")
        assert page.evaluate("me.root.position.x>10 && me.water.effort>.9"), (
            page.evaluate("[me.root.position,me.water.effort,stickVelocity]")
        )
        finger("Move", x + 44, y)
    else:
        page.keyboard.down("d")
    page.evaluate("step(7)")
    assert page.evaluate("abs(me.water.rudder)>.45")
    page.evaluate("step(270)")
    if os.getenv("WEBKIT"):
        page.keyboard.up("d")
    else:
        finger("End", x, y)
    assert page.evaluate("!me.water.swim && me.root.position.z>24 && !steering")
    assert page.is_hidden("#hop")
    page.evaluate("""()=>{
        place(7.5,14.4);step(3);
        if(!me.water.swim)throw Error("Expected to be afloat")
    }""")
    page.locator("#hop").tap()
    page.evaluate("step(32)")
    assert page.evaluate("me.water.pad===pond.pads[1] && !me.water.swim")
    print("Tail steering, walking ashore and hopping from water onto a leaf passed")
    if not os.getenv("WEBKIT"):
        page.evaluate("yaw=me.root.rotation.y=-PI/2; step(3)")
        finger("Start", x, y - 38)
        touch.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touchStart",
                "touchPoints": [
                    {"x": x, "y": y - 38, "id": 1},
                    {"x": hop["x"] + 28, "y": hop["y"] + 24, "id": 2},
                ],
            },
        )
        page.evaluate("step(6)")
        assert page.evaluate("me.water.air>.5 && !!steering")
        finger("End", x, y)
        page.evaluate("step(30)")
        assert page.evaluate("me.water.pad===pond.pads[2] && !steering")
        print("One thumb can hop while the other aims")

    # Walkers use the decks. Starting in the water we should be able to
    # swim underneath every bridge in both directions without climbing it.
    routes = page.evaluate("""()=>{
        const p=me.root.position
        let passes=0,minGap=Infinity
        function traverse(heading,axis,end,limit){
            resetInput()
            yaw=me.root.rotation.y=heading
            keys.add("KeyW")
            keys.add("ShiftLeft")
            const sign=Math.sign(end-p[axis])
            let below=false
            for(let i=0;i<limit;++i){
                step(1,20)
                if(me.water.swim<.99 || p.y!==0)
                    throw Error("Left water near "+p.toArray())
                const deck=abs(across(p.x,p.z))<1.6
                if(deck && !below)passes++
                below=deck
                const eye=camera.position
                if(abs(across(eye.x,eye.z))<1.98){
                    const gap=span(along(eye.x,eye.z))-.5-eye.y
                    minGap=min(gap,minGap)
                    if(gap<.15 || eye.y<.3)throw Error("Camera hit bridge near "+eye.toArray())
                }
                if(sign*(p[axis]-end)>=0)return
            }
            throw Error("Blocked near "+p.toArray())
        }
        for(const x of [6.64,13.62]){
            place(x,10.76)
            traverse(0,"z",0,125)
            traverse(PI,"z",10.76,125)
        }
        // The entire trip uses the regular game loop, including far
        // beyond the pond's draw distance. Don't reposition at bridges.
        traverse(0,"z",0,125)
        traverse(PI/2,"x",-103,1140)
        traverse(-PI/2,"x",6.64,1140)
        traverse(PI,"z",10.76,125)
        resetInput()
        return {passes,minGap}
    }""")
    assert routes["passes"] == 6 and routes["minGap"] > 0.15, routes
    print("Both channels and a round trip under all three bridges passed", routes)
    assert not errors, errors
    browser.close()
