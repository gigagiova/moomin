"""Drive the game loop at known frame rates and check auto and manual turns."""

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
    page.add_init_script("window.requestAnimationFrame = f => {window.tick = f}")
    page.goto(url, timeout=60000)
    page.evaluate("""() => {
        entrance.hidden=true
        renderer.render=()=>{}
        window.begin=(angle=0)=>{
          resetInput()
          yaw=me.root.rotation.y=angle
          place(-.85,13.8)
        }
        window.advanceFrames=(n,hz=60)=>{
          for(let i=0;i<n;++i) tick(last+1000/hz)
          const {x,z}=me.root.position
          return {x,z,yaw,heading:me.root.rotation.y}
        }
    }""")
    keys = page.keyboard
    for hz in [15, 60, 120]:
        page.evaluate("begin()")
        keys.down("d")
        assert page.evaluate(f"advanceFrames(1,{hz}).yaw") == 0
        during = page.evaluate(f"advanceFrames({hz // 2},{hz})")
        assert -1.35 < during["yaw"] < -0.3, during
        after = page.evaluate(f"advanceFrames({hz},{hz})")
        assert abs(after["z"] - 13.8) < 0.001 and after["x"] > 1.5, after
        assert abs(after["yaw"] - after["heading"]) < 0.04, after
        keys.up("d")
        assert page.evaluate("advanceFrames(60).yaw") == after["yaw"]
        keys.down("w")
        assert page.evaluate("advanceFrames(12).x") > after["x"] + 0.3
        keys.up("w")
    print(
        "Held lateral movement stays straight, settles and stops at 15, 60 and 120 fps"
    )

    page.evaluate("begin(Math.PI-.08)")
    keys.down("w")
    keys.down("a")
    diagonal = page.evaluate("advanceFrames(75)")
    assert 3.78 < diagonal["yaw"] < 3.86, diagonal
    keys.up("a")
    keys.up("w")
    page.evaluate("begin()")
    keys.down("s")
    reverse = page.evaluate("advanceFrames(135)")
    assert abs(abs(reverse["yaw"]) - 3.14159) < 0.04, reverse
    keys.up("s")
    print(
        "Diagonal movement takes the short arc across the angle seam and reverse turns once"
    )

    # Leave enough open trail for a full turn before reaching the hedge.
    page.evaluate("begin();place(-2.2,13.8)")
    keys.down("d")
    page.evaluate("advanceFrames(15)")
    page.mouse.move(640, 300)
    page.mouse.down()
    page.mouse.move(690, 320)
    angle = page.evaluate("yaw")
    assert page.evaluate("advanceFrames(12).yaw") == angle
    page.mouse.up()
    assert page.evaluate("advanceFrames(30).yaw") == angle
    assert page.evaluate("advanceFrames(52).yaw") < angle - 0.22
    keys.up("d")
    page.evaluate("begin()")
    keys.down("a")
    keys.down("ArrowRight")
    assert abs(page.evaluate("advanceFrames(30).yaw") + 1) < 0.001
    keys.up("ArrowRight")
    keys.up("a")
    print("Drag and turn keys override auto-follow, with a pause after release")

    page.evaluate("begin();place(bridgeX(3)-1.11*Math.sqrt(1.09),3)")
    keys.down("w")
    bridge = page.evaluate("advanceFrames(80)")
    assert -0.31 < bridge["yaw"] < -0.26, bridge
    keys.up("w")
    print("Camera follows actual travel along an angled rail")
    browser.close()
