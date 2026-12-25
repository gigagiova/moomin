"""Drive the game with Chromium touchscreen input in both orientations."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.environ.get("GAME_URL") or (root / "index.html").as_uri()
captures = os.environ.get("TOUCH_VIEWS")

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"),
        args=["--enable-unsafe-swiftshader"],
    )
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
    )
    ctx.route_web_socket("**/*", lambda sock: sock.send('{"type":"OPEN"}'))
    page = ctx.new_page()
    touch = ctx.new_cdp_session(page)
    portrait = dict(top=59, right=0, bottom=34, left=0)
    landscape = dict(top=0, right=59, bottom=21, left=59)
    touch.send("Emulation.setSafeAreaInsetsOverride", {"insets": portrait})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    # Advance the real movement loop deterministically and only draw for captures.
    page.add_init_script("""
        Object.defineProperty(navigator, "standalone", {value: true})
        window.requestAnimationFrame = f => { window.renderFrame = f }
        const original = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function(name, opts) {
            return original.call(this, name, name === "webgl2"
                ? {...opts, preserveDrawingBuffer: true} : opts)
        }
    """)
    page.goto(url, timeout=60000)
    page.evaluate("""() => {
        const render=renderer.render.bind(renderer)
        renderer.render=()=>{}
        window.step = (n=1, draw=false) => {
          if(draw)renderer.render=render
          for(let i=0;i<n;++i) renderFrame(last+35)
          renderer.render=()=>{}
          return me.root.position.toArray()
        }
    }""")

    def screen(insets, lobby=False):
        w, h = page.viewport_size["width"], page.viewport_size["height"]
        art = page.locator(".postcard" if lobby else "canvas").bounding_box()
        assert art["x"] == art["y"] == 0, art
        assert art["width"] == w and art["height"] >= h, art
        for el in ["#entry", "#enter"] if lobby else ["nav", "#stick", "#actions-toggle"]:
            rect = page.locator(el).bounding_box()
            assert rect, el
            assert insets["left"] <= rect["x"] <= w - insets["right"] - rect["width"], (
                el,
                rect,
            )
            if el in ("#stick", "#actions-toggle"):
                edge = min(34, max(16, 0.05 * min(w, h)))
                assert abs(h - rect["y"] - rect["height"] - edge) < 1, (el, rect)
                gap = (w - rect["x"] - rect["width"] - insets["right"]
                       if el == "#stick" else rect["x"] - insets["left"])
                assert abs(gap - edge) < 1, (el, rect)
            else:
                assert (
                    insets["top"] <= rect["y"] <= h - insets["bottom"] - rect["height"]
                ), (el, rect)

    def label_edges(insets):
        # Pin the partner's hat near each edge, including behind the camera cutout.
        bounds = page.evaluate("""() => {
            const anchor = partner.crownAnchor, saved = anchor.getWorldPosition
            const friend = guests.get("demo")
            const frames = [[0,.98],[-1,0],[1,0],[0,-.99]].map(([x,y]) => {
                anchor.getWorldPosition = v => v.set(x, y, 0).unproject(camera)
                friend.update()
                return badge.getBoundingClientRect().toJSON()
            })
            anchor.getWorldPosition = saved
            friend.update()
            return frames
        }""")
        w, h = page.viewport_size["width"], page.viewport_size["height"]
        for frame in bounds:
            assert frame["height"] > 17 and frame["top"] >= insets["top"], frame
            assert frame["bottom"] <= h - insets["bottom"], frame
            assert (
                frame["left"] >= insets["left"]
                and frame["right"] <= w - insets["right"]
            ), frame

    def gesture(kind, *points):
        touch.send(
            "Input.dispatchTouchEvent",
            {
                "type": "touch" + kind,
                "touchPoints": [
                    {"x": x, "y": y, "id": i + 1} for i, (x, y) in enumerate(points)
                ],
            },
        )

    def capture(name):
        if not captures:
            return
        if not name.startswith("entry"):
            page.evaluate("step(1,true)")
            assert page.evaluate("renderer.getContext().getError()") == 0
        page.screenshot(path=Path(captures) / f"{name}.png", timeout=120000)

    def actions():
        assert page.is_hidden("#action-menu")
        page.get_by_role("button", name="Actions", exact=True).tap()
        assert page.is_visible("#action-menu")

    def centre():
        rect = page.locator("#stick").bounding_box()
        x, y, r = rect["x"], rect["y"], rect["width"] / 2
        width, height = page.viewport_size["width"], page.viewport_size["height"]
        assert width / 2 < x < x + 2 * r < width
        assert height / 2 < y < y + 2 * r < height
        hints = page.locator("footer.touch-only").bounding_box()
        # With the valley book on the left, the hints sit above the pad.
        assert 0 < hints["x"] < hints["x"] + hints["width"] <= width
        assert hints["y"] + hints["height"] < y
        return round(x + r), round(y + r)

    screen(portrait, lobby=True)
    capture("entry")
    page.locator(".choice").last.tap()
    page.fill("#username", "Fern")
    if page.locator("html[data-valleys]").count():
        page.locator("#enter").tap()
        page.locator("#v-room").tap()
    page.locator("#with-media").uncheck()
    page.locator("#enter").tap()
    page.wait_for_function("!copy.disabled", polling=50)
    assert page.is_visible("#stick") and page.is_visible("footer.touch-only")
    assert not page.is_visible("footer.key-hints")
    screen(portrait)
    x, y = centre()
    capture("portrait")
    initial = page.evaluate("step()")
    gesture("Start", (x, y))
    assert page.evaluate("stickVelocity.length()") == 0
    gesture("Move", (x, y - 35))
    assert page.evaluate("Math.abs(stickVelocity.length()-walkSpeed)<.03")
    assert page.evaluate("step(5)")[2] < initial[2] - 0.26
    gesture("Move", (x, y - 100))
    assert page.evaluate("Math.abs(stickVelocity.length()-runSpeed)<.03")
    gesture("Start", (x, y - 100), (135, 485))
    gesture("Move", (x, y - 100), (80, 519))
    assert page.evaluate("yaw>.4 && pitch>.2 && stickVelocity.length()>runSpeed-.1")
    assert page.evaluate("step(3)")[0] < initial[0] - 0.2
    gesture("End")
    stopped = page.evaluate("step()")
    assert stopped == page.evaluate("step(4)") and page.evaluate(
        "!steering && !pointers.size"
    )
    print("portrait walk, run, simultaneous steering and look, release passed")
    actions()
    page.locator("#open-book").tap()
    page.locator("#book-body").get_by_role("button", name="Adventures", exact=True).tap()
    page.locator("#book-body").get_by_role("button", name="Ice skating", exact=True).tap()
    start = page.evaluate("step(4)")
    assert page.evaluate("me.skating && life.nearest().id==='spin'")
    capture("frozen-pond")
    gesture("Start", (x, y))
    gesture("Move", (x, y - 35))
    pushed = page.evaluate("step(15)")
    assert pushed[2] < start[2] - 0.8
    gesture("End")
    assert page.evaluate("step(4)")[2] < pushed[2] - 0.2
    actions()
    page.get_by_role("button", name="Twirl", exact=True).tap()
    assert page.evaluate("life.pose==='spin'")
    assert page.evaluate("step(50)") == page.evaluate("step(4)")
    page.evaluate("life.travel('',-.85,13.8);step(2)")
    assert not page.evaluate("me.skating")
    print("portrait skating, joystick glide, twirl and walk-off passed")
    actions()
    page.locator("#open-book").tap()
    page.locator("#book-body").get_by_role("button", name="Adventures", exact=True).tap()
    page.locator("#book-body").get_by_role("button", name="Sauna house", exact=True).tap()
    page.evaluate("step(6)")
    actions()
    page.get_by_role("button", name="Enter sauna", exact=True).tap()
    page.evaluate("step(6)")
    actions()
    page.get_by_role("button", name="Sit down", exact=True).tap()
    page.evaluate("step(26)")
    assert page.evaluate("me.root.getObjectByName('sauna-rose').visible")
    assert page.locator("#daypack button:visible").count() == 1
    actions()
    # Measure after the button's 2px pressed state has cleared.
    page.wait_for_function('!document.querySelector("#actions-toggle:active")', polling=30)
    boxes = [page.locator(s).bounding_box() for s in ("#actions-toggle","#open-book","#steam","#interact")]
    assert abs(boxes[0]["y"] + boxes[0]["height"] - (844 - 390 * .05)) < 1, boxes
    assert all(b["y"] > portrait["top"] and b["y"] + b["height"] <= 844-portrait["bottom"] for b in boxes[1:])
    assert all(b["x"] + b["width"] < page.locator("#stick").bounding_box()["x"] for b in boxes)
    assert all(b["y"] + b["height"] < a["y"] for a,b in zip(boxes, boxes[1:]))
    capture("sauna")
    page.get_by_role("button", name="Pour water", exact=True).tap()
    page.evaluate("step(28)")
    capture("sauna-steam")
    actions()
    page.get_by_role("button", name="Get up", exact=True).tap()
    gesture("Start", (x, y))
    gesture("Move", (x, y + 35))
    page.evaluate("step(38)")
    gesture("End")
    assert page.evaluate("!me.root.getObjectByName('sauna-rose').visible && $('#steam').hidden")
    page.evaluate("life.travel('',-.85,13.8);step(2)")
    print("portrait sauna, felt hat, water and walk-out passed")
    old_yaw = page.evaluate("yaw")
    gesture("Start", (150, 370), (250, 370))
    gesture("Move", (90, 370), (310, 370))
    assert page.evaluate("zoom") < 3
    gesture("Move", (181, 370), (219, 370))
    assert page.evaluate("zoom") > 8
    gesture("End")
    assert abs(page.evaluate("yaw") - old_yaw) < 0.001
    gesture("Start", (x, y))
    gesture("Move", (x - 80, y))
    gesture("Cancel")
    assert page.evaluate("stickVelocity.length()===0 && !steering")
    print("pinching in both directions and cancelling touches passed")
    page.evaluate("""() => {
        yaw=0;pitch=view.pitch;zoom=previousDistance=view.distance;framing=undefined
        place(-.85,13.8);me.root.rotation.y=0
        other={x:.19,z:13.8,s:0,r:0}
        partner.root.visible=true;partner.root.position.set(other.x,floor(other.x,other.z),other.z)
        guests.set("demo",Object.assign(presence("demo",partner,badge),{model:partner,state:other}))
        partnerName.textContent="Alex";roomLabel();sharingControls()
        $("#meet").hidden=false;statusLine.textContent="Walking with Alex"
        step(12)
    }""")
    capture("together")
    assert page.evaluate(
        """[me,partner].every(w=>Math.abs(w.crownAnchor.getWorldPosition(vec()).project(camera).x)<.65)"""
    )
    label_edges(portrait)
    gesture("Start", (x, y - 36))
    touch.send("Emulation.setSafeAreaInsetsOverride", {"insets": landscape})
    page.set_viewport_size({"width": 844, "height": 390})
    page.wait_for_function("!steering && camera.aspect>2", polling=50, timeout=3000)
    screen(landscape)
    label_edges(landscape)
    x, y = centre()
    capture("landscape")
    gesture("End")
    gesture("Start", (x, y))
    gesture("Move", (x + 43, y))
    assert page.evaluate("step(4)")[0] > -0.64
    # The touch coordinates round to pixels while the stick center is fractional.
    assert page.evaluate("Math.abs(step(35)[2]-13.8)<.01 && Math.abs(yaw+PI/2)<.08")
    gesture("Move", (x + 72, y))
    assert page.evaluate("Math.abs(step(5)[2]-13.8)<.01")
    print("holding the stick right turns the view once, even when accelerating")
    page.evaluate('$("#room").click()')
    gesture("End")
    assert page.evaluate("panel.open && stickVelocity.length()===0 && !steering")
    assert page.is_visible("dialog .touch-only") and not page.is_visible(
        "dialog .key-hints"
    )
    page.locator("#leave").tap()
    page.locator("#stick").wait_for(state="hidden", timeout=2500)
    if page.is_visible("#v-room"):
        page.locator("#v-room").tap()
    screen(landscape, lobby=True)
    capture("entry-wide")
    assert not errors, errors
    print("side-by-side framing, orientation change, landscape walk and menu passed")
    ctx.close()
    browser.close()
