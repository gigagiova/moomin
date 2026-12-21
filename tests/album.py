"""Exercise the attic pinboard with a synthetic, rotated camera image. No server needed."""

import base64
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
shots = os.getenv("ALBUM_SHOTS")


def click(text):
    page.get_by_role("button", name=text, exact=True).evaluate("button => button.click()")


def wait(condition):
    page.wait_for_function(condition, polling=40, timeout=8000)


def choose(data):
    with page.expect_file_chooser(timeout=3000) as chooser:
        page.eval_on_selector("#book-body .choose-photo", "button => button.click()")
    chooser.value.set_files({"name": "private-label.jpg", "mimeType": "image/jpeg", "buffer": data})


def shot(name):
    if shots:
        (root / "build").mkdir(exist_ok=True)
        page.screenshot(path=root / "build" / f"album-{name}.png")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route_web_socket("**/*", lambda s: s.send('{"type":"OPEN"}'))
    page.add_init_script("window.requestAnimationFrame = f => { window.tick = f }")
    # Enable the optional shared-valley module in the same way as the hosted build.
    url = (root / "index.html").as_uri()
    html = (root / "index.html").read_text().replace("<html ", "<html data-valleys ", 1)
    page.route(url, lambda route: route.fulfill(content_type="text/html", body=html))
    page.goto(url, timeout=90000)
    if not shots:
        page.evaluate("renderer.render=()=>{}")
    page.evaluate('''() => {
      $("#pappa").checked=true; $("#with-media").checked=false;
      startWalk("Birch","",null); life.travel("attic");
      const desk=life.model.pieces.album;
      me.root.position.x=desk.getWorldPosition(new T.Vector3()).x;
      me.root.position.z=-.66;
      life.cameraPosition(1); frame(last+50);
    }''')
    shot("attic")
    x, y = page.evaluate('''() => {
      const desk=life.model.pieces.album;
      desk.updateWorldMatrix(true,true);camera.updateMatrixWorld();
      const p=desk.localToWorld(new T.Vector3(0,1.54,-.3)).project(camera);
      const rect=canvas.getBoundingClientRect();
      return [rect.left+(p.x+1)*rect.width/2,rect.top+(1-p.y)*rect.height/2];
    }''')
    page.touchscreen.tap(x, y)
    assert page.is_visible(".keepsake-blank")
    assert "this device until you leave" in page.inner_text("#book-body")
    shot("empty")

    # A portrait photo with a real orientation flag. The file stays local until Save.
    raw = base64.b64decode(page.evaluate('''() => {
      const c=document.createElement("canvas"); c.width=2600; c.height=1700;
      const ctx=c.getContext("2d"); ctx.rotate(-Math.PI/2); ctx.translate(-1700,0);
      const grad=ctx.createLinearGradient(0,0,0,2600);
      grad.addColorStop(0,"#5cb2d1"); grad.addColorStop(.58,"#ffefd2");
      grad.addColorStop(1,"#fba689"); ctx.fillStyle=grad;ctx.fillRect(0,0,1700,2600);
      for(const [x,y,r,color] of [[1150,860,240,"#fffce1"],[100,2470,1300,"#90b283"],[1650,2400,1060,"#537d63"],[650,3000,1190,"#266456"]]){
        ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,r,0,2*Math.PI); ctx.fill();
      }
      return c.toDataURL("image/jpeg",.9).split(",")[1];
    }'''))
    exif = bytes.fromhex("ffe1002245786966000049492a0008000000010012010300010000000600000000000000")
    raw = raw[:2] + exif + raw[2:]
    choose(b"invalid jpeg")
    wait('!$("#book-error").hidden')
    assert "JPEG or PNG" in page.inner_text("#book-error")
    choose(raw)
    wait('$("#daybook img.developed")?.naturalWidth > 0')
    assert page.evaluate('$(".developed").naturalHeight===2200 && $(".developed").naturalWidth<2200')
    photo = page.evaluate('$(".developed").src')
    assert len(photo) <= 1160000 and b"Exif\0\0" not in base64.b64decode(photo.split(",")[1])
    page.evaluate('$("#book-back").click()')
    assert not page.evaluate("diary.items.length")
    choose(raw)
    wait('$("#daybook img.developed")?.naturalWidth > 0')
    page.fill(".memory-caption", "Our first picnic")
    page.fill(".memory-date input", "2025-03-08")
    choose(raw)
    wait('!$("#book-body .primary").disabled')
    shot("preview")
    click("Save to scrapbook")
    wait('$(".keepsake-print img")?.naturalWidth > 0')
    assert page.evaluate('diary.items[0].memoryDate==="2025-03-08" && diary.items[0].text==="Our first picnic"')
    shot("board")
    wait('life.model.pieces.album.getObjectByName("Memory print")?.material.map?.image.width>0')
    page.evaluate('$("#book-close").click(); frame(last+50)')
    shot("pin")
    page.evaluate('activities.spot("album")')
    click("Arrange pages")
    click("Choose a photo")
    click("Our first picnic")
    click("Save")
    wait('diary.decor.scrapbook?.pages[0]?.pieces[0]?.caption==="Our first picnic"')
    click("Back to photos")
    click("Photo board")
    click("Open photo · Our first picnic")
    wait('$(".keepsake-picture img")?.naturalWidth > 0')
    assert "2025" in page.inner_text(".keepsake-signed")
    click("Hang photo")
    wait("diary.decor.frame===diary.items[0].id")
    shot("detail")
    click("Remove")
    click("Cancel")
    assert page.evaluate("diary.items.length===1")
    click("Remove")
    click("Remove from album and all pages?")
    wait('$(".keepsake-blank") && !diary.items.length && !diary.decor.frame')
    assert not page.evaluate("diary.decor.scrapbook.pages[0].pieces.length")

    # Simulate another walker sharing a valley. Only visible pins need bytes.
    page.evaluate('''url => {
      window.calls=[];
      const items=Array.from({length:6},(_,i)=>({id:String(i),text:`Walk ${6-i}`,kind:"photo",author:"Hill",created:Date.now()}));
      valleyHome.inside=async (action,data)=>{
        calls.push({action,data});
        if(action==="home")return {items,strokes:[],decor:{}};
        if(action==="photo")return {image:url};
        if(action==="write"){
          const {image,...item}=data; items.unshift({...item,id:"new",mine:true});
        }
      };
      diary.reset({id:"test"},activities.mail); activities.spot("album");
    }''', photo)
    wait('document.querySelectorAll(".keepsake-print img").length===4')
    assert page.evaluate('calls.filter(c=>c.action==="photo").length===4')
    shot("many")
    click("Older")
    wait('document.querySelectorAll(".keepsake-print img").length===2')
    click("Open photo · Walk 1")
    assert not page.is_visible(".keepsake-remove")
    page.evaluate('$("#book-back").click()')
    assert "Walk 1" in page.inner_text(".keepsake-board")
    click("Open photo · Walk 1")
    page.evaluate("diary.items.pop(); activities.mail()")
    assert "Walk 2" in page.inner_text(".keepsake-writing")
    page.evaluate('$("#book-back").click()')
    choose(raw)
    wait('$("#daybook img.developed")?.naturalWidth > 0')
    assert "everyone in this valley" in page.inner_text("#book-body")
    assert not page.evaluate('calls.some(c=>c.action==="write")')
    click("Save to scrapbook")
    wait('diary.items[0].id==="new"')
    assert page.evaluate('calls.filter(c=>c.action==="write").length===1 && !JSON.stringify(calls).includes("private-label")')
    assert not errors, errors
    browser.close()
    print("Attic board, local preview, orientation, caption, memory date, frame, lazy loading, sharing and deletion passed")
