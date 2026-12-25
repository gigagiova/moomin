"""Replant a whole native tree, edit its soil, then restore the authored meadow."""

import os
from pathlib import Path

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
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
    result = page.evaluate("""async () => {
      const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
      const apply=(objects,cells={})=>{
        softGround.apply(cells);
        if(nativeGrove.apply(objects,cells))indexValley();
      };
      const trees=Object.keys(nativeGrove.defaults), id=trees.find(k=>!nativeGrove.pine(k)&&obstacles.some(o=>o.treeId===k));
      const origin=nativeGrove.defaults[id];
      const obstacle=obstacles.find(o=>o.treeId===id);
      const pin={...obstacle.pin};
      const dry=trees.filter(k=>{const p=nativeGrove.defaults[k];return nativeGrove.onLand(p.x,p.z)});
      check(dry.length>100 && dry.length<trees.length && obstacles.filter(o=>o.treeId).length===dry.length,"only visible trees block the sea");
      check(!obstacles.find(o=>o[0]===-5.22&&o[1]===10.45)?.treeId,"protect the squirrel perch");
      const original=new Set(scene.children), count=nearby.length;
      const shade=shadeData.slice();
      const different=()=>scene.children.filter(m=>!original.has(m)&&m.isInstancedMesh);
      const close=(a,b)=>Math.abs(a-b)<.00001;
      let target;
      // Find a dry meadow far enough to require a different render batch.
      const plants=[];
      for(const obj of nearby){
        if(obj.full!==grass)continue;
        const m=obj.instanceMatrix.array;
        for(let i=0;i<m.length;i+=16){
          const x=m[i+12],z=m[i+14],a=Math.round(x),b=Math.round(z);
          if(!target && ground(x,z)>.65 && softGround.editable(a,b) && valid(a,b) &&
             Math.hypot(origin.x-a,origin.z-b)>28 && Math.abs(x-a)+Math.abs(z-b)<.27)
            target={x:a,z:b};
          if(target && a===target.x && b===target.z)plants.push({m,j:i+13,x,z,y:m[i+13]});
        }
      }
      check(plants.length,"no grass site");
      const {x,z}=target,key=x+","+z;
      const tree={[id]:{kind:"tree",x,z,turn:1}};
      apply(tree);
      check(!valid(x,z)&&tallAt(x,z).includes(obstacle),"new obstacle");
      check(!tallAt(origin.x,origin.z).includes(obstacle),"old obstacle");
      check(close(obstacle.pin.x-x,pin.z-origin.z)&&close(obstacle.pin.z-z,origin.x-pin.x),"rotated note pin");
      const trunk=()=>different().some(obj=>{
        const m=obj.instanceMatrix.array;
        for(let i=0;i<m.length;i+=16)
          if(close(m[i+12],x)&&close(m[i+14],z)&&close(m[i+13],ground(x,z)))return true;
        return false;
      });
      check(trunk(),"missing trunk");
      const parts=different().reduce((n,obj)=>n+obj.count,0);
      check(parts>20,"branch or crown missing");
      check(shade.some((n,i)=>n!==shadeData[i]),"missing shadow");
      apply(tree,{[key]:[3,0]});
      check(ground(x,z)>softGround.base(x,z)&&trunk()&&close(obstacle.pin.y,ground(x,z)+.82),"raised tree");
      apply({[id]:{kind:"stump",x,z,turn:0}});
      check(valid(x,z)&&!obstacles.includes(obstacle)&&!different().length,"removed tree");
      apply({}, {[key]:[0,3]});
      check(plants.every(p=>p.m[p.j]<0),"grass sprouted through path");
      apply({p0000000000000000:{kind:"picnic",x,z,turn:1}});
      check(plants.every(p=>p.m[p.j]<0),"grass sprouted through picnic quilt");
      apply({}, {[key]:[3,1]});
      check(plants.every(p=>close(p.m[p.j]-p.y,ground(p.x,p.z)-softGround.base(p.x,p.z))),"floating grass");
      const many=Object.fromEntries(trees.slice(0,20).map((id,i)=>
        [id,{kind:"tree",x:-30-i*3,z:18,turn:i%4}]));
      apply(many);
      const before=different();
      apply({...many,[trees[0]]:{kind:"tree",x:-12,z:25,turn:1}});
      check(different().some(mesh=>before.includes(mesh)),"rebuilt unrelated patches");
      apply({});
      check(nearby.length===count&&!different().length,"leftover meshes");
      check(shade.every((n,i)=>n===shadeData[i]),"leftover shade");
      check(plants.every(p=>p.m[p.j]===p.y),"changed anchors after undo");
      check(obstacle[0]===origin.x && obstacle[1]===origin.z && obstacles.filter(o=>o===obstacle).length===1,"restored collision");
      // The first birch originally grows by the crossing, where placing
      // a *new* tree would fail. Undo must still restore the authored spot.
      $("#pappa").checked=true;
      $("#with-media").checked=false;
      startWalk("Birch","",null);
      await worldEdit.commit({tool:"raise",cells:[[-5,18]]});
      await worldEdit.commit({id,kind:"tree",x:-5,z:18,turn:1});
      await worldEdit.commit({id,kind:"tree",remove:true});
      check(!worldEdit.get(id)&&!obstacles.includes(obstacle),"removal from editor");
      await worldEdit.undo();
      check(worldEdit.get(id).turn===1&&tallAt(-5,18).includes(obstacle),"restore edited location");
      await worldEdit.undo();
      await worldEdit.undo();
      check(worldEdit.get(id)===origin&&tallAt(origin.x,origin.z).includes(obstacle),"restore authored location");
      check(shade.every((n,i)=>n===shadeData[i]),"undo from editor left a shadow");
      return {trees:trees.length,parts,tufts:plants.length};
    }""")
    assert not errors, errors
    print("Grove transplant, ground edits, removal and reset passed", result)
    browser.close()
