"""Exercise both the standard and the older translucent iPhone status bar."""

import base64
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
        viewport={"width": 393, "height": 793},
        screen={"width": 393, "height": 852},
        is_mobile=True,
        has_touch=True,
        user_agent=pw.devices["iPhone 13"]["user_agent"],
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
        Object.defineProperty(navigator,'standalone',{value:true,writable:true})
        window.requestAnimationFrame = f => {window.tick = f}
    """)
    page.goto(url, timeout=90000)
    page.evaluate("""() => {
        document.documentElement.style.cssText = "--safe-top:59px;--safe-bottom:34px"
        window.dispatchEvent(new Event("pageshow"))
    }""")

    def check(width, height):
        sizes = page.evaluate("""() => {
            const box = canvas.getBoundingClientRect()
            const pixels = renderer.getPixelRatio()
            return [box.x,box.y,box.width,box.height,camera.aspect,
                    canvas.width, canvas.height,pixels]
        }""")
        x, y, w, h, aspect, buffer_w, buffer_h, ratio = sizes
        assert (x, y, w, h) == (0, 0, width, height), sizes
        assert abs(aspect - width / height) < 1e-6, sizes
        assert (buffer_w, buffer_h) == (int(width * ratio), int(height * ratio)), sizes
        # A tall fixed canvas can extend beyond a shorter document. Check
        # that the page itself includes the last row of the game.
        assert page.evaluate("document.scrollingElement.scrollHeight") == height

    def check_controls(visible, inset):
        pad = page.locator("#stick").bounding_box()
        bag = page.locator("#actions-toggle").bounding_box()
        width = page.viewport_size["width"]
        gap = 393 * 0.05
        bottom = pad["y"] + pad["height"]
        assert abs(width - pad["x"] - pad["width"] - gap) < 1, pad
        assert abs(bag["x"] - gap) < 1, bag
        assert abs(visible - bottom - gap) < 1, pad
        assert abs(visible - bag["y"] - bag["height"] - gap) < 1, bag
        # Tap the south edge using viewport coordinates. A locator click
        # could scroll an offscreen control into view and hide a regression.
        page.evaluate("""() => {
            window.south = false
            stick.addEventListener("pointerdown", () => {
                window.south = stickVelocity.z > 0
            }, {once:true})
        }""")
        page.touchscreen.tap(round(pad["x"] + pad["width"] / 2), int(bottom - 2))
        assert page.evaluate("window.south && !window.scrollY"), pad
        page.locator("#actions-toggle").tap()
        hop = page.locator("#hop").bounding_box()
        assert hop["y"] + hop["height"] <= visible - inset, hop
        page.locator("#actions-toggle").tap()
        # Release the pressed-state transform before measuring the next layout.
        page.wait_for_function('!document.querySelector("#actions-toggle:active")', polling=30)

    assert page.evaluate("[screen.height,document.documentElement.clientHeight]") == [
        852,
        793,
    ]
    assert page.locator("#entrance").bounding_box()["height"] == 852
    # Simulate the root scroll left by the iOS keyboard when joining.
    page.evaluate("""() => {
        openRoom = () => {}
        entry.elements.character.value = 'pappa'
        $("#username").focus()
        $("#username").value = "Moss"
        $("#with-media").checked = false
        window.scrollTo(0,59)
    }""")
    assert page.evaluate("""() => window.scrollY === 59 &&
        document.elementFromPoint(10,792).closest('#entrance') !== null""")
    page.evaluate('startWalk("Moss","",null); $("#hop").hidden=false')
    check(393, 852)
    check_controls(793, 34)
    assert page.locator("nav").bounding_box()["y"] == 69
    # A partner projected onto the centre of the screen must be labelled
    # at half the full height, even when innerHeight is still 793.
    centre, bottom = page.evaluate("""() => {
        partnerName.textContent="Fern"
        let y = 0
        const model = {root:{visible:true},crownAnchor:{
            getWorldPosition: p => p.set(0,y,0).unproject(camera)
        }}
        const guest = presence("fern",model,badge)
        guest.update()
        const centre = badge.getBoundingClientRect().bottom
        y = -.99
        guest.update()
        const bottom = badge.getBoundingClientRect().bottom
        guest.destroy()
        return [centre,bottom]
    }""")
    assert abs(centre - (852 / 2 - 5)) < 1, centre
    assert abs(bottom - (793 - 34)) < 1, bottom
    print(
        "Full document, keyboard dismissal, joystick edge tap, hop and partner label passed"
    )

    # A standard Home Screen status bar already occupies its own space. Even
    # a gap smaller than the bottom inset must not stretch the game past it.
    page.evaluate("""() => {
        document.documentElement.style.setProperty("--safe-top","0px")
        resize()
    }""")
    check(393, 793)
    check_controls(793, 34)
    assert page.locator("nav").bounding_box()["y"] == 10
    page.evaluate("""() => {
        Object.defineProperty(screen, "height", {value: innerHeight + 24, configurable: true})
        resize()
    }""")
    check(393, 793)
    check_controls(793, 34)
    page.evaluate("""() => {
        delete screen.height
        document.documentElement.style.setProperty("--safe-top","59px")
        resize()
    }""")
    check(393, 852)
    print("Standard status bar leaves the canvas and joystick inside the viewport")

    # A regular browser tab with the same dimensions must fit its own window.
    page.evaluate(
        "navigator.standalone=false; visualViewport.dispatchEvent(new Event('resize'))"
    )
    check(393, 793)
    check_controls(793, 34)
    page.evaluate(
        "navigator.standalone=true; document.dispatchEvent(new Event('visibilitychange'))"
    )
    check(393, 852)
    check_controls(793, 34)

    # WebKit can restore the physical window while leaving the layout
    # viewport 59 points short. Check the actual screenshot, since a
    # full-page capture can expand the viewport and hide the blank strip.
    page.set_viewport_size({"width": 393, "height": 852})
    page.wait_for_function("innerHeight === 852", polling=50)
    page.evaluate("canvas.style.background = '#e4c365'")
    capture = base64.b64encode(page.screenshot()).decode()
    # Neither a status-bar tint nor a gap at the bottom should change
    # the colour of the canvas at the two screen edges.
    edges = page.evaluate(
        """async png => {
        const image = new Image()
        image.src = 'data:image/png;base64,' + png
        await image.decode()
        const ctx = document.createElement('canvas').getContext('2d')
        const pixel = y => {
            ctx.drawImage(image, 0, -y)
            // Sample between the two controls, clear of the Actions shadow.
            return Array.from(ctx.getImageData(227, 0, 1, 1).data)
        }
        return [image.width, image.height, pixel(0), pixel(image.height - 1)]
    }""",
        capture,
    )
    gold = [228, 195, 101, 255]
    assert edges == [393, 852, gold, gold], edges
    check_controls(852, 34)
    print("Canvas colour reaches the first and last screen rows unchanged")

    # Rotate both ways so WebKit also refreshes the layout viewport.
    page.evaluate(
        "document.documentElement.style.cssText='--safe-top:0px;--safe-bottom:21px'"
    )
    page.set_viewport_size({"width": 852, "height": 393})
    page.wait_for_function("camera.aspect > 2", polling=50, timeout=5000)
    check(852, 393)
    check_controls(393, 21)

    # The CSS viewport can recover before the JavaScript height does.
    page.evaluate("""() => {
        document.documentElement.style.cssText='--safe-top:59px;--safe-bottom:34px'
        window.originalHeight = Object.getOwnPropertyDescriptor(window, 'innerHeight')
        Object.defineProperty(window,'innerHeight',{
            value:793, configurable:true
        })
    }""")
    page.set_viewport_size({"width": 393, "height": 852})
    page.wait_for_function(
        "document.documentElement.clientHeight===852", polling=50, timeout=5000
    )
    page.evaluate("drawScale=.68; resize()")
    check(393, 852)
    check_controls(852, 34)
    # Even if all three height readings are stale, the painted last row
    # can still be hit. This matches the installed app after the keyboard.
    page.evaluate("""() => {
        Object.defineProperty(document.documentElement,'clientHeight',{value:793,configurable:true})
        Object.defineProperty(visualViewport,'height',{value:793,configurable:true})
        resize()
    }""")
    check_controls(852, 34)
    page.evaluate("""() => {
        delete document.documentElement.clientHeight
        if (window.originalHeight) Object.defineProperty(window,'innerHeight',originalHeight)
        else delete window.innerHeight
        visualViewport.dispatchEvent(new Event('resize'))
    }""")
    check(393, 852)
    check_controls(852, 34)
    page.evaluate(
        "delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize'))"
    )
    check_controls(852, 34)
    assert not errors, errors
    print(
        "Browser tab, foreground, stale innerHeight, adaptive resolution and rotation passed"
    )
    browser.close()
