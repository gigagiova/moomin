"""Verify one local handle, safe relaunch, and the hosted web app's install metadata."""

import json
import os
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = os.getenv("GAME_URL") or (root / "index.html").as_uri()
hosted = url.startswith("https:")


def check_iphone_metadata(page):
    def content(name):
        return page.locator(f'meta[name="{name}"]').get_attribute("content")

    assert "viewport-fit=cover" in content("viewport")
    assert content("apple-mobile-web-app-capable") == "yes"
    assert not page.locator('meta[name="apple-mobile-web-app-status-bar-style"]').count()


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    ctx = browser.new_context(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
    )
    ctx.route_web_socket("**/*", lambda sock: sock.send('{"type":"OPEN"}'))
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("window.requestAnimationFrame = f => { window.tick = f }")
    page.goto(url, timeout=60000)
    check_iphone_metadata(page)
    saved = "JSON.parse(localStorage.getItem('moomin-space.profile'))"
    assert page.locator('#entry input[type="text"]').count() == 2
    assert not page.locator("#name").count() and not page.is_visible("#forget")
    assert page.is_visible("#install") == hosted
    if hosted:
        page.wait_for_function(
            "navigator.serviceWorker.ready.then(r=>!!r.active)",
            polling=100,
            timeout=15000,
        )
        client = ctx.new_cdp_session(page)
        meta = client.send("Page.getAppManifest")
        assert not meta["errors"], meta["errors"]
        manifest = json.loads(meta["data"])
        assert manifest["display"] == "standalone" and manifest["start_url"] == "./"
        assert manifest["id"] == "./" and manifest["scope"] == "./"
        icons = {
            urljoin(meta["url"], icon["src"]): int(icon["sizes"].split("x")[0])
            for icon in manifest["icons"]
        }
        assert set(icons.values()) == {192, 512}
        icons[page.eval_on_selector('link[rel="apple-touch-icon"]', "el=>el.href")] = (
            180
        )
        for href, size in icons.items():
            dim = page.evaluate(
                """async url=>{const img=new Image()
                img.src=url; await img.decode(); return [img.naturalWidth,img.naturalHeight]}""",
                href,
            )
            assert dim == [size, size]
        print(
            "Service worker active, manifest and icons verified",
            client.send("Page.getInstallabilityErrors"),
        )
        page.evaluate("window.dispatchEvent(new Event('appinstalled'))")
        assert not page.is_visible("#install")
    page.locator(".choice").last.tap()
    page.fill("#username", "@")
    page.locator("#enter").tap()
    assert page.is_visible("#issue") and not page.evaluate(saved)
    page.fill("#username", "@Moss")
    page.locator("#with-media").uncheck()
    page.locator("#enter").tap()
    valleys = page.locator("html[data-valleys]").count() > 0
    if valleys:
        assert page.is_visible("#valley-home")
        assert not page.locator("#valley-home [role=switch]").count()
        page.locator("#v-room").tap()
        page.locator("#enter").tap()
    page.wait_for_function("!copy.disabled", polling=50)
    assert page.evaluate("nickname==='Moss' && me===mammaModel && !stream")
    expected = {"username": "Moss", "character": "mamma", "media": False}
    assert page.evaluate(saved) == expected
    page.locator("#room").tap()
    assert page.is_checked("#effects")
    page.locator("#effects").tap()
    assert not page.is_checked("#effects") and page.evaluate(saved) == expected
    page.reload(timeout=60000)
    assert not page.is_checked("#effects")
    if valleys:
        assert page.is_visible("#v-profile")
        page.locator("#v-profile").tap()
    assert page.is_visible("#forget")
    assert page.input_value("#username") == "Moss" and page.is_checked("#mamma")
    assert not page.input_value("#code") and not page.is_checked("#with-media")
    assert page.evaluate("!peer && !stream && !entrance.hidden")
    if hosted:
        invite = "0123456789abcdef0123"
        page.goto(url + "#room=" + invite)
        page.wait_for_function('document.querySelector("#code").value!==""', polling=50)
        assert page.input_value("#code") == invite and page.is_checked("#mamma")
        assert page.evaluate(saved) == expected and page.evaluate(
            "!peer && !stream && !location.hash"
        )
    page.locator("#forget").tap()
    assert (
        not page.input_value("#username")
        and not page.locator(".choice :checked").count()
    )
    assert not page.is_visible("#forget") and page.evaluate(saved) is None
    if hosted:
        ctx.set_offline(True)
        page.reload()
        assert page.get_by_role("link", name="Try again").is_visible()
        check_iphone_metadata(page)
        print("iPhone full viewport metadata verified online and offline")
    assert not errors, errors
    print(
        "Username-only entry, media opt-out, relaunch and forgetting the profile passed"
    )
    browser.close()
