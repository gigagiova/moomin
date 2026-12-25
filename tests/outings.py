"""Use the phone UI to collect, craft, display and put away island finds."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
captures = os.environ.get("OUTING_VIEWS")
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
        parent.get_by_role("button", name=name, exact=True).tap(timeout=20000)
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
    def book(text):
        page.locator("#book-body button").filter(has_text=text).first.tap(timeout=20000)
        assert not errors, errors
        assert page.locator("#book-error").is_hidden(), page.locator("#book-error").text_content()

    def visit(name):
        tap("Actions")
        tap("Backpack")
        book("Explore")
        book(name)
        book("Visit ")
        js("frame(last+99)")
        assert js("outings.near()?.name")==name
        tap("Actions")
        tap(name)

    tap("Actions")
    tap("Backpack")
    book("Explore")
    book("Apple press")
    book("Pin on chart")
    js("()=>{frame(last+320);activities.show(life.nearest())}")
    assert page.locator("#action-hint").inner_text().endswith(" m")
    tap("Actions")
    tap("Island chart")
    capture("chart")
    book("Remove pin")
    tap("Close book")
    visit("Apple press")
    book("Pick apples")
    book("Pick apples")
    capture("press")
    tap("Close book")
    visit("Honey garden")
    book("Gather honey")
    book("Honey apple pie")
    capture("recipe")
    book("Make honey apple pie")
    assert js("diary.decor.world.bag.items.pie===1")
    book("Kitchen table")
    capture("table")
    assert js("life.room==='kitchen'&&diary.decor.world.bag.home.table==='pie'")
    tap("Actions")
    tap("Backpack")
    book("Pack up")
    assert js("!diary.decor.world.bag.home.table&&diary.decor.world.bag.items.pie===1")
    tap("Close book")
    visit("Potter’s cottage")
    book("Dig clay")
    book("Dig clay")
    tap("Close book")
    visit("Windmill garden")
    book("Pick blooms")
    book("Open backpack")
    capture("backpack")
    book("Make")
    capture("recipes")
    book("Bluebell vase")
    book("Make bluebell vase")
    book("Place outside")
    assert js("valleyEditor.active")
    tap("Place here")
    assert js("!diary.decor.world.bag.items.bluepot && valleyPlots.extras.some(p=>p.p.kind==='bluepot')")
    tap("Undo")
    assert js("diary.decor.world.bag.items.bluepot===1")
    tap("Done")
    visit("Cloud meadow")
    book("Ride a balloon")
    js("()=>{for(let i=0;i<80;i++)life.step(vec(0,0,-1.7),.05,i*.05);frame(last+88)}")
    capture("balloon")
    assert js("life.packet().balloon&&life.mode==='fly'&&me.root.position.y>5")
    js("life.travel()")
    visit("The kite makers")
    book("Wind ribbon")
    book("Wind ribbon")
    book("Gather wood")
    book("Swallowtail kite")
    book("Make swallowtail kite")
    book("Fly the kite")
    capture("kite")
    assert js("life.packet().kite")
    js("life.travel()")
    visit("Sardine quay")
    book("Cast a line")
    assert js("life.pose==='fish'")
    js("life.use({id:'reel'})")
    assert js("life.pose!=='fish'")
    assert not errors, errors
    print("Chart pin, harvest, shared recipes, home display, outdoor placement and undo, balloon, kite and fishing passed")
    browser.close()
