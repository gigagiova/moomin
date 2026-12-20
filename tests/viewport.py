"""Reproduce the missing status-bar height in an installed iPhone game."""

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

    assert page.evaluate("[screen.height,document.documentElement.clientHeight]") == [
        852,
        793,
    ]
    assert page.locator("#entrance").bounding_box()["height"] == 852
    page.evaluate("entrance.hidden=true; game.hidden=false")
    check(393, 852)
    pad = page.locator("#stick").bounding_box()
    assert abs(pad["y"] + pad["height"] - (852 - 34 - 393 * 0.05)) < 1, pad
    assert page.locator("nav").bounding_box()["y"] == 69
    # A partner projected onto the centre of the screen must be labelled
    # at half the full height, even when innerHeight is still 793.
    bottom = page.evaluate("""() => {
        partnerName.textContent="Fern"
        const model = {root:{visible:true},crownAnchor:{
            getWorldPosition: p => p.set(0,0,0).unproject(camera)
        }}
        const guest = presence("fern",model,badge)
        guest.update()
        const bottom = badge.getBoundingClientRect().bottom
        guest.destroy()
        return bottom
    }""")
    assert abs(bottom - (852 / 2 - 5)) < 1, bottom
    print("Short iPhone layout filled the screen, including controls and partner label")

    # A regular browser tab with the same dimensions must fit its own window.
    page.evaluate(
        "navigator.standalone=false; visualViewport.dispatchEvent(new Event('resize'))"
    )
    check(393, 793)
    page.evaluate(
        "navigator.standalone=true; document.dispatchEvent(new Event('visibilitychange'))"
    )
    check(393, 852)

    # The CSS viewport can recover before the JavaScript height does.
    page.evaluate("""() => {
        Object.defineProperty(window,'innerHeight',{
            get:() => document.documentElement.clientWidth === 393 ? 793 : document.documentElement.clientHeight
        })
    }""")
    page.set_viewport_size({"width": 393, "height": 852})
    page.evaluate("drawScale=.68; resize()")
    check(393, 852)
    page.evaluate(
        "document.documentElement.style.cssText='--safe-top:0px;--safe-bottom:21px'"
    )
    page.set_viewport_size({"width": 852, "height": 393})
    page.wait_for_function("camera.aspect > 2", polling=50, timeout=5000)
    check(852, 393)
    assert not errors, errors
    print(
        "Browser tab, foreground, stale innerHeight, adaptive resolution and rotation passed"
    )
    browser.close()
