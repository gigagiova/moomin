"""Exercise the actual landing, walking, rowing and crossing on a phone viewport."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
captures = os.environ.get("ISLE_VIEWS")
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width":390, "height":844}, is_mobile=True, has_touch=True)
    page.route_web_socket("**/*", lambda socket: socket.send('{"type":"OPEN"}'))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if "Shader Error" in m.text or "VALIDATE_STATUS" in m.text else None)
    page.add_init_script("""
        window.requestAnimationFrame = () => {};
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(name, opts) {
          return get.call(this, name,
            name === "webgl2" ? {...opts, preserveDrawingBuffer: true} : opts);
        }
    """)
    page.context.new_cdp_session(page).send("Emulation.setSafeAreaInsetsOverride", {"insets": dict(top=59, bottom=34)})
    page.goto((root / "index.html").as_uri(), timeout=90000)
    js = page.evaluate

    def tap(name):
        sheet = page.locator(".ve-menu")
        parent = sheet if sheet.is_visible() else page
        parent.get_by_role("button", name=name, exact=True).tap(timeout=5000)
        assert not errors, errors

    def capture(name):
        js("frame(last+35)")
        assert not errors, errors
        assert js("renderer.getContext().getError()") == 0
        if captures:
            page.screenshot(path=Path(captures) / f"{name}.png", timeout=90000)

    js("""() => {
        $("#pappa").checked=true;
        $("#with-media").checked=false;
        startWalk("Birch","",null);
        document.body.classList.add("walking");
        frame(last+71);
    }""")
    capture('arrival')
    assert js('valid(me.root.position.x,me.root.position.z) && me.root.position.y > .1 && me.root.position.distanceTo(vec(landmarks.porch.x,0,landmarks.porch.z)) < 8')
    js("life.goto('harbour');frame(last+60)")
    capture('harbour')
    assert js('coast.piers.every(p=>valid(p.x,p.z) && life.openWater(p.boat.x,p.boat.z))')
    tap("Actions")
    tap("Island chart")
    assert page.locator('.island-chart').is_visible()
    capture('chart')
    tap("Row a boat")
    assert js('life.mode')=='row'
    js('keys.add("KeyW")')
    capture('rowing')
    js('keys.clear()')
    js("""() => {
        for(let i=0;i<80;i++)life.step(vec(0,0,-3.5),.05,i*.05);
        frame(last+60);
    }""")
    capture('crossing')
    assert js('me.root.position.z')<-14
    js("""() => {
        // Make landfall on the lighthouse beach without any travel command.
        for(let i=0;i<165;i++)life.step(vec(-.4,0,-3.2),.04,i*.04);
        frame(last+60);
        frame(last+60);
    }""")
    capture('beacon')
    tap("Actions")
    tap("Leave boat")
    assert js('!life.mode && me.root.position.y>0 && me.root.position.z < -45'), js('me.root.position.toArray()')
    capture('ashore')
    print("Rowed from the harbour to the lighthouse, opened the chart and walked ashore.")
    tap("Actions")
    tap("Row a boat")
    assert js("life.mode==='row'")
    # Approach the home island from the east and check the whole waterfront.
    js("""() => {
        life.goto("harbour");
        life.row();
        for(let i=0;i<80;i++)life.step(vec(-2.2,0,-1),.05,i*.05);
        yaw=.68;
        frame(last+60);
    }""")
    capture("west")
    assert not errors, errors
    browser.close()
