"""Walk and Talk on a phone using local MediaStreams and an isolated roster."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
captures = os.getenv("CALL_VIEWS")
portrait = dict(top=59, right=0, bottom=34, left=0)
landscape = dict(top=0, right=59, bottom=21, left=59)

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM"),
        args=[
            "--enable-unsafe-swiftshader",
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
        ],
    )
    ctx = browser.new_context(
        viewport={"width": 393, "height": 852},
        screen={"width": 393, "height": 852},
        has_touch=True, is_mobile=True,
    )
    page = ctx.new_page()
    touch = ctx.new_cdp_session(page)
    touch.send("Emulation.setSafeAreaInsetsOverride", {"insets": portrait})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        Object.defineProperty(navigator, "standalone", {value: true})
        window.requestAnimationFrame = f => { window.renderFrame = f }
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(name, opts) {
            return original.call(this, name, name === "webgl2"
                ? {...opts, preserveDrawingBuffer: true} : opts)
        }
    """)
    page.goto(url, timeout=90000)
    page.wait_for_function('typeof openRoom==="function"', polling=100, timeout=60000)
    page.evaluate("""() => {
        openRoom = () => { peer = {id:"local", destroy() {}} }
        entry.elements.character.value = 'pappa'
        $("#with-media").checked = false
        startWalk("Moss","",null)
        const draw = renderer.render.bind(renderer)
        renderer.render = () => {}
        window.step = (paint=false) => {
          if(paint) renderer.render = draw
          renderFrame(last+35)
          renderer.render = () => {}
        }
        // Keep real playback, mic controls, touch and rendering. Isolate
        // signaling and use a camera test card in place of another person.
        window.caller = async (id, name) => {
            const g=addGuest({name, id, mamma:true})
            const image=document.createElement("canvas")
            image.width=image.height=420
            const c=image.getContext("2d")
            const tint=c.createLinearGradient(0,0,35,420)
            tint.addColorStop(0,"#ffc5a0")
            tint.addColorStop(1,"#e36978")
            c.fillStyle=tint
            c.fillRect(0,0,420,420)
            c.fillStyle="#fff6d8"
            c.font="96px Caprasimo"
            c.textAlign="center"
            c.fillText("Hi!",210,235)
            for(const [x,y] of [[78,147],[328,215],[245,89],[162,295]]) {
              c.save()
              c.translate(x,y)
              c.fill(new Path2D($("#star").getAttribute("d")))
              c.restore()
            }
            const feed=image.captureStream(5)
            const events={}
            g.receive({on:(e,f)=>events[e]=f,answer:()=>events.stream(feed),close(){}})
            g.remoteSharing({video:true,audio:true})
            return g.theirs.play()
        }
        window.showFriends = () => {
          onPacket("lily",{x:.17,z:13.8,r:0,s:0,time:cycle(),h:life.packet()})
          for(let n=0;n<12;n++)step()
          document.body.classList.add("walking")
        }
        sharingControls()
    }""")
    page.evaluate('caller("lily","Lily")')
    page.evaluate("showFriends()")

    def capture(name):
        if not captures:
            return
        page.evaluate("step(true)")
        page.screenshot(path=Path(captures) / f"{name}.png", timeout=90000)

    def verify(talk, wide=False):
        result = page.evaluate("""() => {
            const box=s=>$(s).getBoundingClientRect().toJSON()
            const hit=s=>{
                const b=box(s)
                return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest(s)=== $(s)
            }
            return {
              frame:box('.featured'), game:box('body>canvas'), names:box('#nameplates'),
              aspect:camera.aspect, mode:document.body.classList.contains('talking'),
              blocked:['.featured','#room','#mic','#cam','#actions-toggle','#stick','#join-video']
                .filter(s=>!$(s).hidden&&!hit(s))
            }
        }""")
        f, g = result["frame"], result["game"]
        width, height = page.viewport_size.values()
        assert result["blocked"] == [], result
        assert result["mode"] == talk, result
        assert abs(g["bottom"] - height) < 1 and abs(g["right"] - width) < 1, g
        assert abs(result["aspect"] - g["width"] / g["height"]) < 0.01
        assert result["names"] == g, result
        if not talk:
            assert g["x"] == g["y"] == 0
            assert f["width"] >= 100 and f["height"] >= 110, f
            assert f["x"] >= (landscape if wide else portrait)["left"]
            assert f["y"] >= (landscape if wide else portrait)["top"]
            assert f["right"] < page.locator("nav").bounding_box()["x"]
        elif wide:
            assert abs(f["right"] - g["x"]) < 1 and g["y"] == 0, result
        else:
            assert 0.4 < f["height"] / height < 0.46
            assert abs(f["bottom"] - g["y"]) < 1 and g["x"] == 0, result

    def verify_actions():
        page.locator("#actions-toggle").tap()
        assert page.is_visible("#kiss")
        assert page.evaluate("""() => {
            const menu=$("#action-menu").getBoundingClientRect()
            return [$(".featured"),stick,$("#actions-toggle")].every(el=>{
              const b=el.getBoundingClientRect()
              return menu.left>=b.right || menu.right<=b.left ||
                     menu.bottom<=b.top || menu.top>=b.bottom
            })
        }"""), "The menu should leave video, joystick and toggle accessible"
        page.locator("#actions-toggle").tap()

    verify(False)
    verify_actions()
    assert page.evaluate("!stream && !requesting && !joinVideo.hidden")
    capture("join")
    # A notification opens this exact walk without granting capture.
    page.evaluate("callView.reset(true)")
    verify(True)
    assert page.evaluate("!stream && !requesting && !joinVideo.hidden")
    capture("arrival")
    page.locator("#join-video").tap()
    page.wait_for_function("!!stream && !requesting", polling=100, timeout=8000)
    assert page.evaluate("""() => {
        window.incoming = theirs.srcObject
        window.outgoing = stream
        return theirs.muted && incoming!==stream && stream.getTracks().length===2 &&
          joinVideo.hidden && document.querySelectorAll("video").length===1
    }""")
    verify(True)
    page.locator(".featured").tap()
    verify(False)
    capture("walk")
    page.locator(".featured").tap()
    verify(True)
    page.evaluate("showFriends()")
    verify_actions()
    capture("talk")
    assert page.evaluate("""() => {
        const top=stick.getBoundingClientRect().top
        const game=canvas.getBoundingClientRect()
        return [me,partner].every(w=>{
          const feet=w.root.position.clone().project(camera)
          return game.y+(1-feet.y)*game.height/2 < top
        })
    }"""), "Both walkers should be framed above the joystick"
    pad = page.locator("#stick").bounding_box()
    x = pad["x"] + pad["width"] / 2
    y = pad["y"] + pad["height"] / 4
    before = page.evaluate("me.root.position.z")
    touch.send("Input.dispatchTouchEvent", {
        "type":"touchStart", "touchPoints":[{"x":x, "y":y, "id":1}]
    })
    page.evaluate("for(let i=0;i<5;i++)step()")
    touch.send("Input.dispatchTouchEvent", {"type":"touchEnd", "touchPoints":[]})
    assert page.evaluate("me.root.position.z") < before - 0.1
    assert page.evaluate("incoming===theirs.srcObject && outgoing===stream")
    page.evaluate('life.travel("kitchen");step();step()')
    assert page.evaluate("badge.hidden && !locket.hidden && !$('#floor-label').hidden")
    verify(True)
    page.evaluate("life.travel();step()")
    print("Join with video, Walk, Talk and different rooms passed")
    touch.send("Emulation.setSafeAreaInsetsOverride", {"insets": landscape})
    page.set_viewport_size({"width": 852, "height": 393})
    page.evaluate("resize(); life.travel('',-.85,13.8); showFriends()")
    verify(True, True)
    verify_actions()
    capture("landscape")
    page.locator(".featured").tap()
    verify(False, True)
    verify_actions()
    page.locator(".featured").tap()
    assert page.evaluate("incoming===theirs.srcObject && outgoing===stream")
    page.evaluate('caller("fern","Fern")')
    assert page.inner_text(".featured bdi") == "Lily"
    page.locator("#next-caller").tap()
    assert page.inner_text(".featured bdi") == "Fern"
    page.evaluate('removeGuest("fern")')
    assert page.inner_text(".featured bdi") == "Lily"
    assert not page.is_visible("#next-caller")
    page.evaluate('guests.get("lily").remoteSharing({video:false,audio:true})')
    assert page.evaluate("locket.hidden && canvas.clientWidth===innerWidth")
    page.evaluate('guests.get("lily").remoteSharing({video:true,audio:false})')
    verify(True, True)
    assert page.is_visible(".featured .silenced")
    page.locator("#room").tap()
    page.locator("#leave").tap()
    assert page.evaluate("""!stream && !theirs.srcObject && !guests.size &&
        !document.body.classList.contains('talking') &&
        outgoing.getTracks().every(t=>t.readyState==="ended")""")
    assert not errors, errors
    print("Rotation, group switching, camera/mic changes and media cleanup passed")
    browser.close()
