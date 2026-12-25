"""Drive the live valley editor with touch gestures and keyboard shortcuts."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
captures = os.environ.get("EDITOR_VIEWS")

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(
        viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True
    )
    page.route_web_socket("**/*", lambda socket: socket.send('{"type":"OPEN"}'))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        window.requestAnimationFrame = () => {};
        const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(name, opts) {
          return get.call(this, name,
            name === "webgl2" ? {...opts, preserveDrawingBuffer: true} : opts);
        }
    """)
    touch = page.context.new_cdp_session(page)
    touch.send("Emulation.setSafeAreaInsetsOverride", {"insets": dict(top=59, bottom=34)})
    page.goto((root / "index.html").as_uri(), timeout=90000)
    js = page.evaluate

    def tap(name):
        sheet = page.locator(".ve-menu")
        parent = sheet if sheet.is_visible() else page
        parent.get_by_role("button", name=name, exact=True).tap(timeout=15000)
        assert not errors, errors

    def capture(name):
        if captures:
            js("frame(last+35)")
            assert js("renderer.getContext().getError()") == 0
            page.screenshot(path=Path(captures) / f"{name}.png", timeout=90000)

    def gesture(kind, *points):
        touch.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touch" + kind,
                "touchPoints": [
                    {"x": x, "y": y, "id": i} for i, (x, y) in enumerate(points)
                ],
            },
        )

    def revision():
        return js("valleyPlots.state().revision")

    def change(name):
        before = revision()
        tap(name)
        assert revision() == before + 1, js("$('.ve-hint').textContent")

    def safe_controls():
        clipped = js("""() => {
            const css = getComputedStyle(document.body);
            const edge = name => parseFloat(css.getPropertyValue("--safe-"+name));
            const canvas = gameCanvas.getBoundingClientRect();
            return [...document.querySelectorAll(".ve-dock button,.ve-top button")]
              .filter(b=>{
                const r=b.getBoundingClientRect();
                return r.width && (r.left < Math.max(edge("left"),canvas.left)
                    || r.right > innerWidth-edge("right")
                    || r.top < Math.max(edge("top"),canvas.top)
                    || r.bottom > innerHeight-edge("bottom"));
              }).map(b=>b.title||b.textContent);
        }""")
        assert not clipped, clipped

    js("""() => {
        $("#pappa").checked=true;
        $("#with-media").checked=false;
        startWalk("Birch","",null);
        // Keep the brush stroke on the open harbour meadow. The new
        // starting path is part of the house's protected front lawn.
        life.goto("harbour");
        document.body.classList.add("walking");
    }""")
    tap("Actions")
    tap("Valley book")
    tap("Shape the valley")
    assert js("valleyEditor.active && !$('#daypack').offsetWidth")
    capture("open")
    tap("Place")
    page.wait_for_selector(".ve-illustrated .ve-model")
    assert js("document.querySelectorAll('.ve-list button').length === Object.keys(gardenArt.kinds).length")
    capture("catalog")
    tap("Garden bench")
    tap("Rotate")
    tap("Find space")
    safe_controls()
    assert revision() == 0
    change("Place here")
    assert js("valleyPlots.extras[0].p.turn === 1")

    # The search moves the camera to the new site. Pick up the bench there.
    x, y = js("""() => {
        const {id} = valleyPlots.extras[0];
        for(let y=340;y<550;y+=6)for(let x=130;x<270;x+=6)
          if(worldEdit.pick(x,y)?.id===id) return [x,y];
        throw Error("Placed bench was not pickable.");
    }""")
    gesture("Start", (x, y))
    gesture("Move", (x + 80, y + 80))
    gesture("End")
    assert revision() == 1
    assert js("!$('#ve-place').disabled || $('.ve-hint').classList.contains('ve-bad')")
    tap("Cancel placement")
    page.touchscreen.tap(x, y)
    tap("Remove")
    change("Remove")
    assert js("!valleyPlots.extras.length")
    change("Undo")
    assert js("valleyPlots.extras.length === 1")
    page.keyboard.press("Control+z")
    assert js("!valleyPlots.extras.length")

    tap("Go to")
    tap("Player")
    tap("Paths")
    tap("Stone")
    before = revision()
    gesture("Start", (62, 382))
    gesture("Move", (320, 480))
    gesture("End")
    assert revision() == before + 1
    assert js("Object.keys(valleyPlots.state().cells).length > 3")
    capture("paint")
    change("Undo")
    assert js("!Object.keys(valleyPlots.state().cells).length")

    # A two-finger pinch and an interrupted stroke must both cancel the brush.
    tap("Land")
    before = revision()
    distance = js("valleyView.frame()")
    gesture("Start", (98, 380), (232, 450))
    gesture("Move", (52, 360), (290, 480))
    gesture("End")
    assert js("valleyView.frame()") < distance
    gesture("Start", (202, 436))
    gesture("Cancel")
    assert revision() == before
    page.touchscreen.tap(188, 469)
    assert js("Object.values(valleyPlots.state().cells).some(([level])=>level===1)")
    change("Undo")

    for name in ("Home", "Lighthouse", "Mailbox", "Garden"):
        tap("Go to")
        tap(name)
        state = js("valleyPlots.state().objects")
        tap("Find space")
        assert js("valleyPlots.state().objects") == state
        capture(name)
        change("Place here")
        change("Undo")
        assert js("valleyPlots.state().objects") == state

    touch.send(
        "Emulation.setSafeAreaInsetsOverride", {"insets": dict(left=59, right=59, bottom=21)}
    )
    page.set_viewport_size({"width": 852, "height": 393})
    tap("Place")
    tap("Daisy pot")
    page.keyboard.press("r")
    page.keyboard.press("ArrowRight")
    assert js("!keys.size")
    safe_controls()
    capture("landscape")
    js("document.body.classList.add('in-call','talking')")
    safe_controls()
    js("document.body.classList.remove('in-call','talking')")
    tap("Done")
    tap("Discard and finish")
    assert js("!valleyEditor.active && !!$('#daypack').offsetWidth")
    assert not errors, errors
    browser.close()
    print("Editor touch, keyboard, terrain, catalog, landmarks and undo passed")
