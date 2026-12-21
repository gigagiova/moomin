"""Arrange two pictures in the attic on a phone. Runs locally, with no uploads."""

import base64
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


def tap(name):
    page.get_by_role("button", name=name, exact=True).tap(timeout=5000)


def wait(condition):
    page.wait_for_function(condition, polling=40, timeout=8000)


def shot(name):
    if os.getenv("SCRAPBOOK_SHOTS"):
        (root / "build").mkdir(exist_ok=True)
        page.screenshot(path=root / "build" / f"scrapbook-{name}.png")


def state():
    return page.evaluate("diary.decor.scrapbook")


def fits():
    assert page.evaluate("""() => {
      const d=document.querySelector("#scrapbook");
      const b=d.getBoundingClientRect();
      const p=d.querySelector("canvas").getBoundingClientRect();
      return b.left>=0 && b.top>=0 && b.right<=innerWidth && b.bottom<=innerHeight &&
        d.scrollWidth<=d.clientWidth && d.scrollHeight<=d.clientHeight &&
        p.width>=145 && Math.abs(p.width/p.height-.8)<.001;
    }""")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route_web_socket("**/*", lambda s: s.send('{"type":"OPEN"}'))
    page.add_init_script("window.requestAnimationFrame = f => { window.tick = f }")
    page.goto((root / "index.html").as_uri(), timeout=90000)
    page.evaluate("""async () => {
      renderer.render=()=>{};
      $("#pappa").checked=true; $("#with-media").checked=false;
      startWalk("Birch","",null); life.travel("attic");
      for(const [w,h,color,name] of [[420,290,"#fbd678","Garden"],[290,370,"#8ac4c6","River"]]){
        const c=document.createElement("canvas"); c.width=w; c.height=h;
        const ctx=c.getContext("2d"); ctx.fillStyle=color; ctx.fillRect(0,0,w,h);
        ctx.fillStyle="#fffbe1"; ctx.beginPath(); ctx.arc(.7*w,.27*h,.12*w,0,Math.PI*2); ctx.fill();
        ctx.fillStyle="#76a178"; ctx.beginPath(); ctx.arc(.1*w,1.3*h,.8*h,0,Math.PI*2); ctx.fill();
        ctx.fillStyle="#39785d"; ctx.beginPath(); ctx.arc(.88*w,1.35*h,.75*h,0,Math.PI*2); ctx.fill();
        await diary.write("photo",name,"",c.toDataURL("image/jpeg"));
      }
      activities.spot("album");
    }""")
    tap("Arrange pages")
    fits()
    shot("blank")
    tap("Edit page")
    page.fill(".sb-field input", "A day together")
    tap("Fern")
    tap("Done")
    tap("Add photo")
    tap("Garden")
    wait('!document.querySelector(".sb-sliders").hidden')
    page.get_by_label("Size", exact=True).fill("53")
    page.get_by_label("Rotate", exact=True).fill("-8")
    tap("Caption")
    page.fill(".sb-field textarea", "Daisies in the garden")
    tap("Done")
    # Real touch events preserve pointer capture and move only the selected print.
    rect = page.locator("#scrapbook canvas").bounding_box()
    dev = page.context.new_cdp_session(page)
    for event, fx, fy in [("touchStart", .5, .46), ("touchMove", .38, .32), ("touchEnd", 0, 0)]:
        points = [] if event == "touchEnd" else [
            {"x": rect["x"]+rect["width"]*fx, "y": rect["y"]+rect["height"]*fy}
        ]
        dev.send("Input.dispatchTouchEvent", {"type": event, "touchPoints": points})
    tap("Done")
    tap("Add photo")
    tap("River")
    fits()
    shot("selected")
    tap("Done")
    tap("Layers")
    tap("Daisies in the garden")
    page.keyboard.press("ArrowRight")
    tap("To front")
    tap("Done")
    tap("Save")
    wait("diary.decor.scrapbook?.revision===1")
    book = state()
    p = book["pages"][0]
    assert p["paper"] == 1 and p["title"] == "A day together"
    river, garden = p["pieces"]
    assert garden["angle"] == -8 and garden["w"] == .53 and river["caption"] == "River"
    assert garden["caption"] == "Daisies in the garden"
    assert .382 < garden["x"] < .4 and .31 < garden["y"] < .33, garden
    shot("saved")

    tap("Back to photos")
    tap("Arrange pages")
    tap("New page")
    tap("Edit page")
    page.fill(".sb-field input", "Another day")
    tap("Move earlier")
    tap("Save")
    wait("diary.decor.scrapbook.revision===2")
    assert state()["pages"][1] == p and state()["pages"][0]["title"] == "Another day"
    tap("Edit page")
    tap("Remove page")
    tap("Remove page")
    assert page.inner_text(".sb-counter") == "1 / 1"
    tap("Undo")
    assert page.inner_text(".sb-counter") == "1 / 2"
    tap("Next page")
    tap("Layers")
    tap("River")
    tap("Remove")
    tap("Back to photos")
    tap("Keep editing")
    # A rejected revision cannot silently replace or drop local changes.
    page.evaluate('''() => {
      window.originalSave=diary.saveBook;
      diary.saveBook=async()=>{throw new Error("Someone edited the book")};
    }''')
    tap("Save")
    wait('document.querySelector(".sb-error").innerText.includes("Someone edited")')
    assert state()["pages"][1] == p
    page.evaluate("() => { diary.saveBook=window.originalSave; }")
    tap("Back to photos")
    tap("Save and return")
    wait("!document.querySelector('#scrapbook')")
    assert state()["pages"][1]["pieces"] == [garden]
    tap("Arrange pages")
    tap("Next page")
    # A peer's revision can refresh an idle page but cannot overwrite an edit.
    page.evaluate("""() => {
      const current=diary.decor.scrapbook;
      current.pages[1].title="Our spring";
      current.revision++;
      scrapbook.sync();
    }""")
    wait('document.querySelector("#scrapbook canvas").ariaLabel.includes("Our spring")')
    assert page.inner_text(".sb-counter") == "2 / 2"
    tap("Edit page")
    page.fill(".sb-field input", "Our summer")
    tap("Done")
    page.evaluate("""() => {
      const current=diary.decor.scrapbook;
      current.pages[1].title="Another season";
      current.revision++;
      scrapbook.sync();
    }""")
    wait('document.querySelector(".sb-error").innerText.includes("book changed")')
    assert "Our summer" in page.locator("#scrapbook canvas").get_attribute("aria-label")
    tap("Undo")
    wait('document.querySelector("#scrapbook canvas").ariaLabel.includes("Another season")')
    assert page.get_by_role("button", name="Undo", exact=True).is_disabled()
    for w,h in [(320,568),(844,390)]:
        page.set_viewport_size({"width":w,"height":h})
        fits()
        shot(f"phone-{w}")
    # A phone picture can go straight onto a new page without losing the draft.
    page.set_viewport_size({"width":393,"height":852})
    tap("New page")
    tap("Add photo")
    data = base64.b64decode(page.evaluate('diary.items[0].image.split(",")[1]'))
    with page.expect_file_chooser(timeout=3000) as chooser:
        tap("From this device")
    chooser.value.set_files({"name":"my.jpg","mimeType":"image/jpeg","buffer":data})
    wait('document.querySelector("#scrapbook .developed")?.naturalWidth > 0')
    page.fill("#scrapbook .memory-caption","The first light")
    assert page.evaluate("diary.items.length") == 2
    shot("from-phone")
    tap("Add to page")
    tap("Done")
    tap("Save")
    wait('diary.decor.scrapbook.pages.length===3')
    assert state()["pages"][-1]["pieces"][0]["caption"] == "The first light"
    assert page.evaluate("diary.items.length") == 3
    assert not errors, errors
    browser.close()
    print("Scrapbook touch, keyboard, editing, stacking, reordering, undo, save, reopen, sync and error recovery passed")
