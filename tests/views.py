"""Render the README views with the game's camera, shaders and puppet rigs."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
# Player, partner, camera (yaw, pitch, distance), time offset, animation time.
VIEWS = {
    "day": ((-1.16, 14.4, -.26), (.22, 10.42, -.14), (0, .115, 5.08), 0, 3.48),
    "night": ((-.97, 13.95, -.26), (.49, 10.6, -.15), (0, .115, 5.08), 900, 3.48),
    "coast": ((16.94, -24.67, -.32), (18.71, -27.6, -.08), (-.19, .092, 5.08), 900, 6.7),
    "bridge": ((.02, 6.74, -.14), (1.3, 3.15, -.23), (-.093, .128, 5.15), 0, 3.23),
    "cottage": ((8.54, -10.19, -.26), (10.13, -13.49, -.17), (-.05, -.042, 5.61), 0, 3.51),
    "river": ((8, 4.7, -.16), (9, 4.76, .13), (0, .22, 5.08), 0, 1.8),
    "front": ((-.18, 13.8, .03), (-1.61, 14.22, -.04), (3.14159, .092, 4.42), 0, 1.8),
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
    page.goto((ROOT / "index.html").as_uri())
    page.keyboard.press("h")
    for name, view in VIEWS.items():
        error = page.evaluate("""
          ([walking, [player, guest, cameraPose, clockOffset, t]]) => {
            Date.now = () => start
            offset = clockOffset
            ;[yaw, pitch, zoom] = cameraPose
            previousDistance = zoom
            framing = undefined
            lift = 0
            place(player[0],player[1])
            me.root.rotation.y = player[2]
            const [x,z,r] = guest
            const s = walking ? 3 : 0
            other = {x,z,r,s}
            partner.root.position.set(x,floor(x,z),z)
            partner.root.rotation.y = r
            partner.root.visible = true
            const dt = 1/16
            keys.clear()
            if(walking) keys.add("KeyW")
            for (let i=6; i>0; --i) {
              me.move(s,dt,clockOffset/900,t-i*dt,partner.root.position)
              partner.move(s,dt,clockOffset/900,t-i*dt,me.root.position)
            }
            last = (t-dt)*1000
            renderFrame(t*1000)
            return renderer.getContext().getError()
          }
        """, [name not in ("front", "river"), view])
        assert error == 0 and not errors, (error, errors)
        page.screenshot(path=ROOT / "views" / f"{name}.png", timeout=120000)
        print(f"Rendered {name}")
    browser.close()
