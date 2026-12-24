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
    assert not page.locator("#visit-pond").count()
    assert page.evaluate("abs(me.root.position.z-13.8)<.01 && abs(yaw+PI/2)<.01")
    page.evaluate("step(20)")
    page.locator("#actions-toggle").tap()
    hop = page.locator("#hop").bounding_box()
    stick = page.locator("#stick").bounding_box()
    assert hop and hop["x"] + hop["width"] < stick["x"]
    assert hop["y"] + hop["height"] < 818
    page.locator("#actions-toggle").tap()
    # Aim a real tap at the first pad. Continue by button or keyboard.
    point = page.evaluate("""()=>{
        camera.updateMatrixWorld()
        const p=pond.pads[0],v=vec(p.x,p.level,p.z).project(camera)
        return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]
    }""")
    page.touchscreen.tap(*point)
    for i in range(6):
        if i == 1:
            page.locator("#actions-toggle").tap()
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
    assert page.evaluate("""() => {
        for(let z=14.6;z<25.5;z+=.1) {
            const x=lilyTrail(z)
            if (!valid(x,z) || ground(x,z)<=0 || trailWidth(x,z)>1.1) return false
        }
        return true
    }"""), "Far landing must meet the coastal path on foot"
    print(
        "Both shores, tap targeting, Hop, Space, six landings and phone control spacing passed"
    )
    page.keyboard.press("Escape")

    # Hop off a leaf, then swim into clear water. Test the stroke with both
    # character rigs and verify the tuft changes sides and pushes in pulses.
    for model in ["pappaModel", "mammaModel"]:
        result = page.evaluate(
            """m=>{
            me.root.visible=false; me=m==="pappaModel"?pappaModel:mammaModel; me.root.visible=true; resetInput()
            const pad=pond.pads[1];
            place(pad.x,pad.z);yaw=me.root.rotation.y=PI
            keys.add("KeyW"); swimming.jump(); step(53); keys.clear()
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
    page.locator("#actions-toggle").tap()
    page.locator("#hop").tap()
    page.evaluate("step(32)")
    assert page.evaluate("me.water.pad===pond.pads[1] && !me.water.swim")
    print("Tail steering, walking ashore and hopping from water onto a leaf passed")
    if not os.getenv("WEBKIT"):
        page.evaluate("yaw=me.root.rotation.y=-PI/2; step(3)")
        hop = page.locator("#hop").bounding_box()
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

    # A sustained movement after landing now sends the whole leaf along.
    # Use the actual joystick on Chromium and the keyboard on WebKit.
    page.evaluate("""() => {
        resetInput(); place(5.52,13.7); yaw=me.root.rotation.y=PI; step(3)
    }""")
    if not os.getenv("WEBKIT"):
        finger("Start", x, y - 38)
    else:
        page.keyboard.down("w")
    page.evaluate("step(43)")
    z = page.evaluate("pond.pads[0].z")
    assert z > 15 and page.evaluate("""() => {
        const pad=pond.pads[0], p=me.root.position
        const halo=waterMat.uniforms.pads.value[0]
        return me.water.pad===pad && !me.water.swim &&
            pad.node.position.z===p.z && p.y===pad.level &&
            halo.y===p.z && pad.node.rotation.x<-.01 && !$('#hop').hidden
    }""")
    if not os.getenv("WEBKIT"):
        finger("End", x, y)
    else:
        page.keyboard.up("w")
    page.evaluate("step(62)")
    assert 0.1 < page.evaluate("pond.pads[0].z") - z < 0.6
    assert page.evaluate("!pond.pads[0].speed && !steering")
    # A tap beyond the leading lip returns to tail swimming.
    point = page.evaluate("""()=>{
        camera.updateMatrixWorld()
        const p=pond.pads[0],v=vec(p.x,.1,p.z+2).project(camera)
        return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]
    }""")
    page.touchscreen.tap(*point)
    page.evaluate("step(45)")
    assert page.evaluate("me.water.swim===1 && !me.water.pad && !me.water.ride")
    print(
        "Rider, leaf and water shader moved together, coasted to rest and separated by tap"
    )

    ride = page.evaluate("""() => {
        const p=me.root.position
        function board(i){
            resetInput();lilies.reset()
            const pad=pond.pads[i]
            place(pad.x,pad.z);yaw=me.root.rotation.y=0
            keys.add("KeyW"); keys.add("ShiftLeft")
            return pad
        }
        let passes=0, limit=0
        for(const i of [1,4]) {
            const pad=board(i)
            for(let j=0;j<175 && p.z>.56;j++)step(1,20)
            if(p.z>.56 || me.water.pad!==pad)throw Error('Channel blocked '+p.toArray())
            keys.clear();step(32,20)
            if (i===1) continue
            yaw=me.root.rotation.y=PI/2
            keys.add('KeyW');keys.add("ShiftLeft")
            let under=false
            for(let j=0;j<965 && p.x>-103;j++){
                step(1,20)
                const deck=abs(across(p.x,p.z))<1.6
                if(deck && !under)passes++
                under=deck
                if(me.water.pad!==pad || !pad.node.visible ||
                    !pad.node.parent.visible || abs(p.y-pad.level)>.001 ||
                    !valid(p.x,p.z,true) || floor(p.x,p.z,true)!==0)
                    throw Error("Lost leaf near "+p.toArray())
                const eye=camera.position
                if(abs(across(eye.x,eye.z))<1.98 &&
                   (eye.y<.3 || eye.y>span(along(eye.x,eye.z))-.55))
                    throw Error("Camera hit the bridge "+eye.toArray())
            }
            limit=p.x
        }
        const first=board(0)
        yaw=me.root.rotation.y=-PI/2
        for(let i=0;i<220;i++){
            step(1,20)
            for(const q of pond.pads)if(q!==first && hypot(q.x-p.x,q.z-p.z)<q.r+first.r)
                throw Error("Leaves intersected")
            if(floor(p.x+first.r,p.z,true)>0) throw Error("Ran aground")
        }
        const bank=p.x
        resetInput();lilies.reset()
        return {passes,limit,bank}
    }""")
    assert ride["passes"] == 3 and ride["limit"] < -103 and 15 < ride["bank"] < 18, ride
    print("Rode through both channels, under three arches and up to the far bank", ride)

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
