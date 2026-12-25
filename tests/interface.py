"""Measure the live menu DOM at phone, landscape and desktop sizes without a server."""

import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
# Width, height, portrait top, landscape sides, bottom.
screens = [(320, 568, 0, 0, 0), (393, 852, 59, 0, 34),
           (852, 393, 0, 59, 21), (568, 320, 0, 0, 0),
           (375, 667, 0, 0, 0), (768, 1024, 24, 0, 20), (1330, 820, 0, 0, 0)]


def local_game(route):
    url = urlparse(route.request.url)
    if url.hostname != "space.test":
        return route.abort()
    if url.path.startswith("/api/"):
        return route.fulfill(json={"valleys": [
            dict(id="v1", title="Our little valley", owner=True, active="Pear", members=2)
        ]})
    if url.path == "/":
        html = (root / "index.html").read_text().replace("<html ", "<html data-valleys ", 1)
        return route.fulfill(content_type="text/html", body=html)
    return route.fulfill(path=root / url.path.lstrip("/"))


# Long sheets can scroll vertically. Their titles and last actions must be reachable.
measure = """([selector, top, side, bottom]) => {
  const panel = document.querySelector(selector);
  const rect = el => el.getBoundingClientRect();
  const problems = [];
  if (!panel || !rect(panel).width) return ["missing menu"];
  const buttons = [...panel.querySelectorAll("button,select,.sharing")]
    .filter(b => rect(b).width && !b.closest("[inert], #piano-register"));
  if (!buttons.length) return ["empty menu"];
  for (const b of buttons) {
    const r = rect(b), name = b.id || b.getAttribute("aria-label") || b.textContent;
    if (r.left < side - 1 || r.right > innerWidth - side + 1 ||
        b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1)
      problems.push([name, "clipped"]);
    if (r.height < 43 || r.width < 43) problems.push([name, "small", r.width, r.height]);
    for (const a of buttons) {
      if (a === b) break;
      const s = rect(a);
      if (Math.min(s.right,r.right) > Math.max(s.left,r.left) + 1 &&
          Math.min(s.bottom,r.bottom) > Math.max(s.top,r.top) + 1)
        problems.push([name, "overlaps", a.id || a.textContent]);
    }
  }
  if (panel.matches("dialog, .ve-menu, #arrange, #action-menu")) {
    if (rect(panel).top < top - 1 || rect(panel).bottom > innerHeight - bottom + 1)
      problems.push(["outside safe area"]);
  }
  if (panel.id === "action-menu") {
    const stick = rect(document.querySelector("#stick"));
    const bag = rect(document.querySelector("#actions-toggle"));
    if (stick.width && (rect(panel).right > stick.left || bag.right > stick.left))
      problems.push(["joystick overlap"]);
    if (stick.width) {
      const gap = Math.min(34, Math.max(16, Math.min(innerWidth,innerHeight)*.05));
      if (Math.abs(innerHeight - bag.bottom - gap) > 1 ||
          Math.abs(innerHeight - stick.bottom - gap) > 1 ||
          Math.abs(innerWidth - side - stick.right - gap) > 1)
        problems.push(["uneven corner spacing",bag.bottom,stick.bottom]);
    }
    if (bag.bottom > innerHeight || bag.top < rect(panel).bottom)
      problems.push(["button clipped or obscured"]);
  }
  if (panel.scrollWidth > panel.clientWidth + 1) problems.push(["horizontal scroll"]);
  if (panel.id === "daybook") {
    const body = panel.querySelector("#book-body"), scroller = body.parentElement;
    const sections = [...body.children].filter(e => rect(e).height);
    for (let i=1; i<sections.length; i++) {
      if (rect(sections[i]).top - rect(sections[i-1]).bottom < 7)
        problems.push(["missing gap", sections[i].className]);
    }
    for (const legend of body.querySelectorAll("legend"))
      if (parseFloat(getComputedStyle(legend).fontSize) > 18)
        problems.push(["oversized legend", legend.textContent]);
    const tabs = body.querySelector(".memory-tabs");
    if (tabs && Math.abs(rect(tabs.firstChild).top + rect(tabs.firstChild).bottom -
                         rect(tabs).top - rect(tabs).bottom) > 2)
      problems.push(["misaligned tabs"]);
    const heading = panel.querySelector("header"), y = rect(heading).top;
    scroller.scrollTop = scroller.scrollHeight;
    if (rect(heading).top !== y || rect(sections.at(-1)).bottom > rect(scroller).bottom + 1)
      problems.push(["cannot reach bottom or header"]);
    scroller.scrollTop = 0;
  }
  for (const model of panel.querySelectorAll(".ve-model")) {
    if (Math.abs(rect(model).width - rect(model).height) > 1)
      problems.push(["cropped atlas", model.parentElement.textContent]);
  }
  return problems;
}"""


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(is_mobile=True, has_touch=True, service_workers="block",
                            reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", local_game)
    page.route_web_socket("**/*", lambda ws: ws.send('{"type":"OPEN"}'))
    page.add_init_script("window.requestAnimationFrame = () => {}")
    page.goto("https://space.test/", timeout=90000)
    js = page.evaluate
    js("renderer.render = () => {}; document.fonts.ready")

    # Playwright emulates phone input, but the window is still a browser tab.
    # Activate the installed stylesheet and check WebKit's top-edge cue.
    assert js("""() => {
        const sheet = document.querySelector('link[href="style.css"]').sheet;
        const rule = [...sheet.cssRules].find(r => r.conditionText === "(display-mode: standalone)");
        rule.media.mediaText = "all";
        const edge = document.getElementById("status-edge");
        const box = edge.getBoundingClientRect(), css = getComputedStyle(edge);
        return css.position === "fixed" && box.top === 0 && box.width === innerWidth &&
          box.height > 10 && css.pointerEvents === "none" && !edge.textContent &&
          css.backgroundClip === "text" && css.backgroundColor === "rgb(226, 227, 237)" &&
          document.elementFromPoint(innerWidth / 2, 4) !== edge;
    }""")

    def check(selector, name):
        for w, h, top, side, bottom in screens:
            page.set_viewport_size(dict(width=w, height=h))
            js("""([touch,t,s,b]) => {
                document.body.classList.toggle("touch", touch);
                const style = document.documentElement.style;
                for (const [k,v] of Object.entries({top:t,left:s,right:s,bottom:b}))
                    style.setProperty("--safe-"+k, v+"px");
            }""", [w < 1000, top, side, bottom])
            problems = js(measure, [selector, top, side, bottom])
            if problems:
                errors.append((name, w, h, problems))

    check("#entry", "profile")
    js('$("#install").click()')
    check("#install-guide", "install")
    js('$("#install-guide").close()')
    js('$("#pappa").checked=true;$("#username").value="Moss";$("#with-media").checked=true;$("#enter").click()')
    page.wait_for_selector(".v-card", state="attached")
    check("#valley-home", "valleys")
    js('$("#v-create").click()')
    check("#v-sheet", "new valley")
    js('$("#v-cancel").click();$("#v-room").click()')
    check("#entry", "quick room")
    js('$("#with-media").checked=false;startWalk("Moss","",null);$("#room").click()')
    check("#panel", "room controls")
    js('$("#close").click()')
    check("nav", "camera and room controls")
    js('$("#actions-toggle").click()')
    check("#action-menu", "actions")
    js('document.body.classList.add("talking")')
    check("#action-menu", "actions during a video call")
    js('document.body.classList.remove("talking"); $("#actions-toggle").click()')
    js("""() => {
       life.travel("",-.85,13.8);
       addGuest({name:"Lily in the hills",mamma:true,id:"lily"});
       addGuest({name:"Sunny Sweet Potato",mamma:false,id:"sky"});
       for(const [id,x] of [["lily",-.3],["sky",1]])
         onPacket(id,{x,z:13.8,s:0,time:cycle(),r:0,h:life.packet()});
       frame(last+42);$("#actions-toggle").click();
    }""")
    assert js('!$("#choose-friend").hidden && !$("#friend-actions").hidden')
    check("#action-menu", "choose a friend")
    js('onPacket("lily",{kind:"gesture",to:peer.id,action:"ask",gesture:"kiss"});frame(last+42)')
    assert js('!$("#invitation").hidden')
    check("#action-menu", "respond to an invitation")
    js('$("#decline-invite").click()')
    js('life.goto("ballet")')
    check("#ballet", "ballet steps")
    js('document.body.classList.add("talking")')
    check("#ballet", "ballet during a video call")
    js('document.body.classList.remove("talking");life.travel("",-.85,13.8)')
    js("activities.main()")
    check("#daybook", "valley book")
    for title in ["Adventures", "Mailbox", "Together", "Garden", "Wardrobe", "Scrapbook"]:
        js("activities.main()")
        page.get_by_role("button", name=title, exact=True).evaluate("b=>b.click()")
        check("#daybook", title)
    page.get_by_role("button", name="Arrange pages").evaluate("b=>b.click()")
    check("#scrapbook", "pages")
    js('scrapbook.reset();valleyEditor.open();$("[data-tool=place]").click()')
    check(".ve-menu", "catalog")
    js('$(".ve-heading button").click();$(".ve-go").click()')
    check(".ve-menu", "destinations")
    js('$(".ve-heading button").click();$("[data-tool=paths]").click()')
    check(".ve-dock", "path toolbar")
    js('$("[data-tool=land]").click()')
    check(".ve-dock","coast tools")
    js('$("[data-tool=build]").click()')
    check(".ve-dock","block tools")
    js('$(".ve-layer").click()')
    check(".ve-dock","fixed layer controls")
    js('valleyEditor.close();life.travel("lounge");activities.main()')
    check("#daybook", "home")
    page.get_by_role("button", name="Decorate", exact=True).evaluate("b=>b.click()")
    check("#daybook", "decor")
    js('$("#book-close").click();arranger.open()')
    check("#arrange", "furniture")
    js('arranger.close();life.use({id:"piano"})')
    check("#piano", "piano")
    js('piano.close();life.use({id:"puzzles"})')
    check("#puzzle-table", "puzzle menu")
    browser.close()
    assert not errors, errors
    print("Menu spacing, controls, scroll reach and artwork passed at", len(screens), "sizes")
