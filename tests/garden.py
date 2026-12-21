"""Use the new outdoor pieces and check the phone draw budget in a dense garden."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright


root = Path(__file__).resolve().parents[1]
captures = os.getenv("GARDEN_VIEWS")
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 1000, "height": 700}, has_touch=True)
    page.add_init_script("""
        window.requestAnimationFrame = () => {};
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(name,opts){
          return get.call(this,name,name==="webgl2"?{...opts,preserveDrawingBuffer:true}:opts)
        };
    """)
    page.route_web_socket("**/*", lambda ws: ws.send('{"type":"OPEN"}'))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if "Shader Error" in m.text else None)
    page.goto((root / "index.html").as_uri(), timeout=90000)
    js = page.evaluate
    js("""async () => {
      $("#pappa").checked=true;
      $("#with-media").checked=false;
      startWalk("Moss","",null);
      window.check=(ok,why)=>{ if(!ok) throw Error(why) };
      const draw=renderer.render;
      renderer.render=()=>{};
      window.renderGarden=(paint,night)=>{
        offset=night?900:0;
        for(let i=0;i<20;i++)frame(last+50);
        if(paint){
          renderer.render=draw;frame(last+35);renderer.render=()=>{};
          check(!renderer.getContext().getError(),"WebGL");
        }
      };
      for(const [kind,pose] of [["fountain","wave"],["apple","eat"],["picnic","picnic"]]){
        const dest=worldEdit.findSpace({kind,x:0,z:0});
        check(dest,kind);
        await worldEdit.commit({kind,...dest});
        place(dest.x,dest.z+1.14);
        const choice=life.nearest();
        check(choice?.id==="outdoor","approach "+kind);
        life.use(choice);
        frame(last+30);
        check(life.pose===pose && life.validPacket(life.packet()),"use "+kind);
        life.stop();
        await worldEdit.undo();
      }
      const garden=[["bench",0,0],["arbor",0,-1],["lantern",2,0],
        ["daisies",-1,1],["tulips",1,1],["mushroom",-2,0],["hydrangea",3,-1],
        ["apple",-3,-2],["birdhouse",2,-2],["fir",4,-3],["fence",2,-3]];
      const fits=(x,z)=>garden.every(([kind,i,j])=>
        !valleyPlots.change({kind,x:x+i,z:z+j}).reason);
      let target;
      const openView=(x,z)=>tallAt(x,z).every(t=>
         (t[0]-x)**2+(t[1]-z-3)**2 > (t[2]+3.4)**2);
      for(let z=-68;z<76&&!target;z++)
        for(let x=-93;x<22;x++)if(openView(x,z)&&fits(x,z)&&valid(x,z+3)&&valid(x,z+4)){
          target={x,z};break;
        }
      check(target,"No clearing");
      const {x,z}=target;
      for(const [kind,i,j] of garden)
        await worldEdit.commit({kind,x:x+i,z:z+j});
      await worldEdit.commit({tool:"paint",paint:4,cells:[[x,z+1],[x,z+2],[x,z+3]]});
      place(x+.5,z+1.05);
      life.use(life.nearest());
      check(life.pose==="sit","bench");
      const g=addGuest({name:"Pear",id:"pear",mamma:true});
      const h={...life.packet(),seat:1};
      onPacket(g.id,{x:x+.9,z:z+.09,r:Math.PI,s:0,time:cycle(),h});
      yaw=-.09;pitch=.18;zoom=3.82;framing=undefined;
      window.patchCentre=target;
    }""")
    for night in (False, True):
        js("args=>renderGarden(...args)", [bool(captures), night])
        assert js("Math.abs(me.root.position.y-partner.root.position.y)<.01")
        if captures:
            filename = "garden-night.png" if night else "garden-day.png"
            page.screenshot(
                path=Path(captures) / filename,
                style="body > :not(canvas){visibility:hidden!important}",
                timeout=120000,
            )
    print("Wish, apple, picnic, paired bench and matching seat heights passed")
    result = js("""() => {
      // Deliberately overcrowd the camera. This test exercises renderer
      // batching independently of the editor's spacing requirements.
      const objects={};
      const {x,z}=patchCentre;
      for(let i=0;i<worldPlan.limits.objects;i++){
        objects["p"+i.toString(16).padStart(16,"0")]={
          kind:worldPlan.kinds[i%worldPlan.kinds.length],
          x:x-7+i%15,z:z+2-Math.floor(i/15),turn:i%4
        };
      }
      gardenArt.apply(objects);
      const labels=Object.values(gardenArt.kinds).map(o=>o.label);
      const art=()=>scene.children.filter(m=>m.isInstancedMesh&&labels.includes(m.name));
      const meshes=art();
      const near=meshes.filter(m=>m.castShadow&&m.visible).reduce((a,m)=>a+m.count,0);
      check(phoneGraphics&&near>0&&near<=18,"detail budget");
      check(meshes.length<=2*labels.length,"batch budget");
      const versions=meshes.map(m=>m.instanceMatrix.version);
      for(let i=0;i<100;i++)gardenArt.tick(i/30,1);
      check(art().every((m,i)=>m.instanceMatrix.version===versions[i]),"idle matrix uploads");
      gardenArt.apply({});
      check(!art().length,"removed meshes");
      return {pieces:Object.keys(objects).length,batches:meshes.length,detailed:near};
    }""")
    print("Phone detail, idle updates and clean removal passed", result)
    assert not errors, errors
    browser.close()
