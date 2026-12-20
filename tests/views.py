"""Render the README views with the game's camera, shaders and puppet rigs."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
# Player, partner, camera (yaw, pitch, distance) or default, clock offset, time.
VIEWS = {
    "day": ((-1.16, 14.4, -0.26), (-0.01, 11.92, -0.14), None, 0, 3.48),
    "sunshine": (
        (-4.1, 13.2, -0.28),
        (-3.04, 10.48, -0.35),
        (-0.35, -0.11, 3.55),
        0,
        3.7,
    ),
    "dusk": ((-1.16, 14.4, -0.26), (-0.01, 11.92, -0.14), None, 512, 3.48),
    "night": ((-0.97, 13.95, -0.26), (0.26, 11.41, -0.15), None, 900, 3.48),
    "coast": (
        (16.94, -24.67, -0.32),
        (18.4, -26.98, -0.08),
        (-0.19, 0.042, 3.56),
        900,
        6.7,
    ),
    "bridge": ((0.02, 6.74, -0.14), (1.2, 4.35, -0.23), (-0.19, 0.068, 3.32), 0, 3.23),
    "cottage": (
        (9.67, -14.73, -0.22),
        (10.74, -15.52, -0.17),
        (-0.08, -0.13, 3.67),
        0,
        3.51,
    ),
    "river": ((1.62, 0, 1.31), (1.94, -1.08, 1.56), (1.49, 0.068, 3.32), 0, 1.8),
    "pond": ((6.28, 14.94, -1.22), (7.49, 12.71, 2.71), (-1.22, 0.024, 3.54), 0, 1.8),
    "channels": ((10.57, 17.22, 0.06), None, (0.06, 0.37, 8.82), 0, 1.88),
    "underpass": ((6.72, 0.35, 1.57), (-0.5, 0, -1.58), (1.57, 0.068, 3.32), 0, 1.8),
    "front": (
        (-0.85, 13.8, -0.03),
        (-0.02, 13.8, 0.04),
        (3.14159, 0.085, 2.08),
        0,
        2.1,
    ),
    "west": ((-48.53, 8.4, -0.23), (-47.64, 5.86, -0.18), (-0.17, 0.06, 3.8), 0, 3.8),
    "windmill": (
        (-44.6, 66.1, 0.65),
        (-45.2, 64.4, 0.81),
        (0.77, -0.1, 4.2),
        900,
        3.81,
    ),
    "squirrel": ((-2.47, 11.86, 0.34), None, (0.34, -0.065, 2.25), 0, 1.42),
    "rainbow": ((1.3, 10.6, 0), None, (0, 0.06, 3.64), 0, 4.65),
}

# Stand by each object for long enough to show its response.
DISCOVERIES = {
    "camp": ((-3.25, 7.68, 0.46), None, (0.46, 0.17, 2.75), 900, 2.7),
    "hat": ((4.02, -7.89, 0.95), None, (0.96, 0.005, 2.85), 0, 2.54),
    "tea": ((7.37, -13.43, 0.19), None, (0.19, 0.116, 2.4), 0, 2.4),
    "sea": ((16.95, -12.9, -1.673), None, (-1.673, 0.21, 2.75), 0, 2.1),
    "comet": ((-47.48, -9.6, 0.245), None, (0.245, -0.34, 4.2), 900, 0.53),
    "theatre": ((-92.55, 14.2, -0.12), None, (-0.12, -0.061, 2.52), 0, 2.3),
    "herbarium": ((-50, 55.25, 1.35), None, (1.35, 0.116, 2.31), 0, 2.23),
}

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    page = browser.new_page(viewport={"width": 1440, "height": 810})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    # Step one rendered frame at a time, keeping it for the screenshot.
    page.add_init_script("""
        window.requestAnimationFrame = f => { window.renderFrame = f }
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(name, opts) {
            return original.call(this, name, name === "webgl2"
                ? {...opts, preserveDrawingBuffer: true} : opts)
        }
    """)
    page.goto(
        os.environ.get("GAME_URL") or (ROOT / "index.html").as_uri(), timeout=60000
    )
    selected = os.getenv("VIEWS", "").split()
    if not selected or "entry" in selected:
        page.screenshot(path=ROOT / "views" / "entry.png", animations="disabled")
        print("Rendered entry")
    # A local test card keeps faces out of the documentation. It reaches
    # the video element as a MediaStream, only for the daytime screenshot.
    page.evaluate("""async () => {
        entrance.hidden = true
        game.hidden = false
        copy.hidden=true
        cam.hidden=mic.hidden=false
        sharingControls()
        window.demo=Object.assign(presence("demo",partner,badge),{model:partner});
        guests.set("demo",demo)
        partnerName.textContent="Alex"
        const card=document.createElement("canvas")
        card.width=card.height=320
        const g=card.getContext('2d')
        const sky=g.createLinearGradient(0,0,50,320)
        sky.addColorStop(0,"#ffcca1")
        sky.addColorStop(1,"#e36978")
        g.fillStyle=sky
        g.fillRect(0,0,320,320)
        g.fillStyle="#fff6d8"
        g.font="94px Caprasimo"
        g.textAlign="center"
        g.shadowColor="#b44354"
        g.shadowOffsetY=6
        g.fillText("Hi!",160,180)
        for(const [x,y] of [[56,133],[255,182],[200,61],[113,226]]) {
          g.save()
          g.translate(x,y)
          g.fill(new Path2D($("#star").getAttribute("d")))
          g.restore()
        }
        theirs.srcObject=card.captureStream(1)
        demo.remoteSharing({audio:true, video:true})
        await theirs.play()
    }""")
    page.evaluate('document.body.classList.add("walking")')
    for name, view in (VIEWS | DISCOVERIES).items():
        if selected and name not in selected:
            continue
        page.evaluate(
            "hidden => game.hidden=hidden",
            name not in ("day", "night", "bridge", "cottage"),
        )
        error = page.evaluate(
            """
          ([walking, [player, guest, cameraPose, clockOffset, t]]) => {
            Date.now = () => start
            offset = clockOffset
            ;[yaw, pitch, zoom] = cameraPose ?? [0, view.pitch, view.distance]
            previousDistance = zoom
            framing = undefined
            lift = 0
            place(player[0],player[1])
            me.root.rotation.y = player[2]
            resetInput()
            wildlife.reset()
            if (!guest) {
              // Let the local encounter play out before drawing the photo.
              // A scripted clock shouldn't trigger the slow-device fallback.
              frameTime=frames=0
              drawScale=1
              resize()
              guests.clear()
              other = null
              partner.root.visible = false
              const draw = renderer.render
              renderer.render = () => {}
              for (let i=0; i<Math.floor(t*60); i++) {
                const now=i*1000/60
                Date.now = () => start + now
                last = now-1000/60
                renderFrame(now)
              }
              renderer.render = draw
              Date.now = () => start + t*1000
              last = t*1000-1000/60
              renderFrame(t*1000)
              return renderer.getContext().getError()
            }
            const [x,z,r] = guest
            const s = walking ? walkSpeed : 0
            partner.root.position.set(x,floor(x,z),z)
            swimming.reset(partner)
            other = demo.state = {x,z,r,s,...swimming.packet(partner.water)}
            partner.root.rotation.y = r
            partner.root.visible = true
            const dt = 1/16
            if(walking) keys.add("KeyW")
            const night = daylight(t)
            if(me.water.swim) {
              const draw=renderer.render
              renderer.render=()=>{}
              last=t*1000-615
              for(let i=0;i<16;i++)renderFrame(last+35)
              renderer.render=draw
            }
            for (let i=6; i>0; --i) {
              me.move(s,dt,night,t-i*dt,partner.root.position)
              partner.move(s,dt,night,t-i*dt,me.root.position)
            }
            last = (t-dt)*1000
            renderFrame(t*1000)
            if (pollen.visible !== (night < 1) || flies.visible !== (night > 0))
              throw new Error("Daylight and fireflies are out of sync")
            return renderer.getContext().getError()
          }
        """,
            [name not in ("front", "river"), view],
        )
        assert error == 0 and not errors, (error, errors)
        if name in DISCOVERIES or name in ("pond", "channels", "underpass"):
            page.screenshot(
                path=ROOT / "views" / f"{name}.jpg", quality=94, timeout=120000
            )
        else:
            page.screenshot(path=ROOT / "views" / f"{name}.png", timeout=120000)
        if name == "day":
            assert page.is_visible("#theirs")
            page.evaluate(
                "theirs.srcObject.getTracks()[0].stop(); theirs.srcObject=null;demo.remoteSharing({})"
            )
        print(f"Rendered {name}")
    browser.close()
