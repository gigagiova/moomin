"""Exercise building and cutting back through a stack with real touch events."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
captures = os.environ.get("VOXEL_VIEWS")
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

    def place(height=0):
        before = js('valleyPlots.state().revision')
        x, y = js("""h=>{
          const p=vec(28,h,27).project(camera);
          return [(1+p.x)*innerWidth/2,(1-p.y)*innerHeight/2];
        }""", height)
        page.touchscreen.tap(x,y)
        assert not errors, errors
        assert js('valleyPlots.state().revision') == before+1, js("$('.ve-hint').textContent")

    js("""() => {
        $("#pappa").checked=true;
        $("#with-media").checked=false;
        startWalk("Birch","",null);
        document.body.classList.add("walking");
        valleyEditor.open();
    }""")
    tap("Go to")
    tap("Coast")
    capture("coast")
    place()
    assert js("Object.keys(valleyPlots.state().cells).length===9 && ground(28,27)>0")
    tap("Water")
    place()
    assert js("ground(28,27)<0")
    tap("Undo")
    assert js("ground(28,27)>0")
    tap("3 × 3")
    tap("5 × 5")
    tap("Build")
    tap("Cedar")
    place(.22)
    tap("Moss")
    place(.5)
    tap("Pebble")
    place(1)
    tap("Rose")
    place(1.5)
    capture("stack")
    assert js('voxels.stack(28,27)') == "1234", js('valleyPlots.state()')
    tap("Layer down")
    tap("Layer down")
    tap("Erase")
    place(1.5)
    assert js('voxels.stack(28,27)') == "1204"
    capture("cutaway")
    tap("Undo")
    assert js('voxels.stack(28,27)') == "1234"
    tap("Layer up")
    tap("Layer 4")
    tap("Erase")
    place(2)
    assert js('voxels.stack(28,27)') == "123"
    tap("Done")
    capture("restored")
    assert js("!valleyEditor.active && voxels.count===3 && floor(28,27)===1.5")
    print("Touch fill, dig, undo, brush size, stack, slice and erase passed.")
    crossing = js("""async () => {
        for(let layer=0;layer<=4;layer++){
            const cells=[];
            for(let x=58;x<=70;x++)if(min(4,x-58,70-x)===layer)cells.push([x,32]);
            await worldEdit.commit({tool:"block",paint:1,cells,layer});
        }
        const p=me.root.position, heights=new Set();
        place(57,32,true);
        me.root.rotation.y=-PI/2;
        for(let i=0;i<600&&p.x<71;i++){
            swimming.position(vec(3,0,0),1/60);
            heights.add(p.y);
        }
        const end=p.x;
        place(64,34,true);
        me.root.rotation.y=0;
        let under=false;
        for(let i=0;i<300&&p.z>=30;i++){
            swimming.position(vec(0,0,-3),1/60);
            if(abs(p.z-32)<.4){
                under=true;
                yaw=0;
                follow(p,1/60);
                if(camera.position.y>=2)throw Error("Camera above the deck");
            }
            if(p.y!==0)throw Error("Swimmer jumped to the deck");
        }
        return {end,heights:[...heights],swimmer:p.z,under};
    }""")
    assert crossing["end"] >= 71 and crossing["heights"] == [0,.5,1,1.5,2,2.5], crossing
    assert crossing["under"] and crossing["swimmer"] < 30, crossing
    print("Climbed both ramps and swam under the deck with the camera.")

    # A full 32 × 16 × 16 prism straddles the boundary at x=64.
    # Removing a buried block at that boundary exposes six neighbours.
    js("""() => {
        const check=(ok,message)=>{if(!ok)throw Error(message)};
        const cells={};
        for(let i=48;i<80;i++)for(let j=16;j<32;j++)cells[i+","+j]=[0,0,null,"1".repeat(16)];
        const sample=worldPlan.unpack(worldPlan.pack({revision:420,objects:{},cells}));
        voxels.apply(sample.cells);
        voxels.focus(54,24);
        const all=()=>scene.children.filter(m=>m.name==="Building blocks");
        const count=()=>all().reduce((n,m)=>n+m.count,0);
        const batches=all(), visible=8192-30*14*14;
        check(count()===visible && batches.length===2,"interior blocks hidden");
        for(let i=0;i<400;i++)voxels.focus(54+.1*i%4,24);
        check(batches.every(m=>all().includes(m)),"no rebuild within one chunk");
        const patch=worldPlan.merge(sample,{cells:{"63,23":[0,0,null,"1111111101111111"]}});
        voxels.apply(patch.cells);
        voxels.focus(64,24);
        check(count()===visible+6,"seam update");
        voxels.focus(-112,24);
        check(count()===0,"distant mesh released");
        voxels.focus(64,24);
        check(count()===visible+6,"mesh restored");
    }""")
    assert not errors, errors
    print("8,192 blocks, hidden interiors, seam edits and mesh reuse passed.")
    browser.close()
