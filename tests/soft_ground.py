"""Edit the shared soil under both the renderer and the walker's feet."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM"), args=["--enable-unsafe-swiftshader"]
    )
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.add_init_script("window.requestAnimationFrame = () => {}")
    page.route_web_socket("**/*", lambda socket: socket.send('{"type":"OPEN"}'))
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if "Shader Error" in m.text else None)
    page.goto((root / "index.html").as_uri(), timeout=90000)
    result = page.evaluate("""() => {
      const {apply,preview,editable,base,paint}=softGround;
      const check=(ok,message)=>{if(!ok)throw Error(message);};
      const near=(a,b)=>abs(a-b)<.00001;
      const tiles=scene.children.filter(m=>m.name==="Valley ground");
      check(tiles.length>1,"shared terrain patches");
      const {position,normal}=tiles[0].geometry.attributes;
      const version=position.version;
      const x=-32,z=-32; // four render patches meet here
      const start=ground(x,z);
      const stride=Math.sqrt(position.count);
      const rim=position.getY(120+28*stride);
      check(editable(x,z)&&!editable(0,0)&&!editable(1,7)&&!editable(12,15),"dry ground only");
      apply({"-32,-32":[0,3],"0,0":[5,1],"1,7":[-3,2],"12,15":[5,4]});
      check(paint(x,z)===3&&position.version===version,"paint leaves heights alone");
      check([paint(0,0),paint(1,7),paint(12,15)].every(n=>!n),"fixed water and decks");
      const area={};
      for(let u=x-6;u<=x+6;u++)for(let v=z-6;v<=z+6;v++)
        area[u+","+v]=[3,1+((u-x+6)%4)];
      const target=preview(area)(x,z);
      check(ground(x,z)===start&&target>start+.4,"preview without side effects");
      apply(area);
      check(ground(x,z)===target&&base(x,z)===start,"preview matches commit");
      check(position.version===version+1,"one height update");
      const drawn=(a,b)=>position.getY((a+160)*2+(b+160)*2*stride);
      check(near(drawn(x,z),target)&&near(ground(x+.25,z+.25),
        .5*(drawn(x+.5,z)+drawn(x,z+.5))),"same rendered triangle");
      apply(area);
      check(position.version===version+1,"stationary terrain");
      check(!softGround.changed.length,"unchanged map should not move vegetation");
      let worst=0;
      function grade(){
        for(let u=x-12;u<=x+12;u+=.5)for(let v=z-12;v<=z+12;v+=.5){
          const a=ground(u,v),b=ground(u+.5,v),c=ground(u,v+.5),d=ground(u+.5,v+.5);
          worst=max(worst,2*hypot(a-b,a-c),2*hypot(d-b,d-c));
        }
      }
      grade();
      const mixed={};
      for(let u=x-6;u<=x+6;u++)for(let v=z-6;v<=z+6;v++)
        mixed[u+","+v]=[u>x?-3:5,1];
      apply(mixed);
      grade();
      check(ground(x+4,z)<base(x+4,z),"lower a patch");
      check(worst<Math.tan(12*PI/180),"slope "+worst);
      // Apply an overlapping stroke after several abandoned previews.
      for(let i=0;i<10;i++){
        area[x+","+z]=[i%2 ? 3 : 4,2];
        preview(area);
        if(i%3===0)apply(area);
      }
      const far={...area,"-104,52":[3,1],"2,-117":[2,4]};
      apply(far);
      check(rim===position.getY(120+28*stride),"do not disturb the outer backdrop");
      const samples=[];
      for(let u=x-8;u<=x+8;u+=.5)for(let v=z-8;v<=z+8;v+=.5)
        samples.push([u,v,ground(u,v)]);
      apply({});
      apply(far);
      for(const [u,v,y] of samples)check(near(ground(u,v),y),"same hills after rejoining");
      apply({});
      for(let u=x-12;u<=x+12;u+=.5)for(let v=z-12;v<=z+12;v+=.5){
        check(ground(u,v)===base(u,v)&&!paint(u,v),"restored "+u+","+v);
        check(normal.getY((u+160)*2+(v+160)*2*stride)>.96,"normals restored");
      }
      const soil={...area};
      for (let u=-43;u<=-29;u++){
        soil[u+",-33"]=[0,0,-1];
        soil[u+",-34"]=[0,0,1];
      }
      apply(soil);
      const fresh=position.array.slice();
      apply(area);
      for (const [k,v] of Object.entries(soil).reverse()) {
        area[k]=v;
        preview({...area,"-31,-31":[0,0,-1]});
        apply(area);
      }
      check(position.array.every((v,k)=>v===fresh[k]),"seams and dry soil depend only on final layout");
      apply({});
      const faces=()=>scene.children.filter(m=>m.name==="Valley ground")
        .reduce((n,m)=>n+m.geometry.drawRange.count/3,0);
      const homeTriangles=faces();
      check(homeTriangles<160000,"distant tiles are coarse");
      // Start inside a completely submerged 16x16 patch off the south coast.
      // The former test tile at 88,88 now contains part of the honey coast.
      const sx=40,sz=136;
      softGround.focus(sx,sz);
      const empty=faces();
      for(let u=sx-8;u<=sx+8;u+=.5)for(let v=sz-8;v<=sz+8;v+=.5)
        check(ground(u,v)<0,"submerged patch");
      // A new shoreline and its undo update the same map the shaders use.
      prepareTide();
      const shore=waterMat.uniforms.shoreMap.value, {width,data}=shore.image;
      const texel=k=>Math.floor((160+k)*width/320);
      const pixel=texel(sx)+texel(sz)*width;
      const offshore=data[pixel], revision=shore.version;
      apply({[sx+","+sz]:[0,3,1]});
      check(near(ground(sx,sz),.22)&&faces()>empty,"newly visible ocean tiles");
      check(data[pixel]>255*.71 && shore.version>revision,"new land reaches the tide map");
      apply({});
      check(data[pixel]===offshore,"undo removes the new shoreline");
      check(faces()===empty,"empty tiles return to water");
      softGround.focus(88,88);
      const coast=faces(),prior=ground(88,88);
      check(prior<0,"swimmable cove");
      apply({"88,88":[0,3,1]});
      check(near(ground(88,88),.22),"fill near a headland");
      apply({});
      check(ground(88,88)===prior&&faces()===coast,"restore the cove");
      softGround.focus(0,0);
      check(homeTriangles===faces(),"return home");
      return {rise:target-start,maxAngle:Math.atan(worst)*180/PI,homeTriangles};
    }""")
    print(result)
    if os.getenv("SOIL_SHOTS"):
        page.evaluate("""() => {
          $("#pappa").checked=true;
          $("#with-media").checked=false;
          startWalk("Birch","",null);
          document.body.classList.add("walking");
          game.hidden=true;
          me.root.visible=false;
          const cells={};
          for(let x=-7;x<3;x++)for(let z=11;z<=16;z++)
            cells[x+","+z]=[2,x===-2||z===13?4:1];
          softGround.apply(cells);
          nativeGrove.apply({},cells);
          const center=vec(-2,ground(-2,13),13);
          camera.position.copy(center).add(vec(-1,5,4));
          camera.lookAt(center);
          const night=daylight(3961);
          sky.position.copy(camera.position);
          stars.position.copy(camera.position);
          trackSun(center,night);
          cullMeadow(camera.position);
          shoot(scene,6,night);
          if(renderer.getContext().getError())throw Error("Soil rendering");
        }""")
        (root / "build").mkdir(exist_ok=True)
        page.screenshot(path=root / "build" / "soft-ground.png")
    assert not errors, errors
    browser.close()
