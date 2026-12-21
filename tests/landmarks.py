"""Move a valley's original buildings and preserve their working entrances."""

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
    page.goto((root / "index.html").as_uri(), timeout=90000)
    page.evaluate(
        """async () => {
          $("#pappa").checked=true;
          $("#with-media").checked=false;
          startWalk("Birch","",null);
          const original = {...landmarks.porch};
          const p=me.root.position;
          function check(ok,msg){
            if(!ok) throw Error(msg+" at "+p.toArray());
          }
          const move=item=>worldEdit.commit({id:item.kind,...item});
          function walk(speed,n) {
            for(let i=0;i<n;++i)life.step(vec(0,0,speed),.05,i*.05);
          }
          const near=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)<.01;
          const house={kind:"house",x:-76,z:-58,turn:1};
          const tower={kind:"lighthouse",x:-2,z:-58,turn:3};
          const post={kind:"post",x:-66,z:-58,turn:2};
          const garden={kind:"garden",x:-46,z:11,turn:1};
          for(const [id,d] of Object.entries(landmarks.defaults)){
            const ghost=landmarks.preview(id);
            check(!ghost.parent&&ghost.children.length,"Preview "+id);
            check(new T.Box3().setFromObject(ghost).max.y>0,"Upright "+id);
            check(landmarks.footprint(id,d.x,d.z,d.turn).length>0,"Bounds "+id);
          }
          check(!valid(11,-22)&&!valid(40,-59),"Initial colliders");
          await move(house);
          await move(tower);
          check(valid(11,-22)&&valid(40,-59),"Old colliders removed");
          check(!valid(house.x,house.z)&&!valid(tower.x,tower.z),"Moving colliders");
          check(waterMat.uniforms.toLamp.value.x===tower.x,"Light reflection");
          check(buildingShade.value[0].x===house.x&&buildingShade.value[2].x===tower.x,"Contact shadows");
          life.travel();
          check(near(p,landmarks.porch)&&life.nearest()?.id==="home","Rotated porch");
          life.use(life.nearest());
          check(life.room==="lounge","Living room");
          life.travel("balcony");
          life.fly();
          check(life.mode==="fly"&&p.x>house.x+6&&p.z===house.z,"Balcony launch");
          life.goto("lighthouse");
          check(life.nearest()?.id==="tower","Tower approach");
          life.use(life.nearest());
          walk(-2,87);
          life.cameraPosition(.05);
          check(life.mode==="tower"&&!beaconShell.walls.visible,"Stair cutaway");
          const stair=life.packet().stair;
          // A remote save can rotate or move the building under us.
          await move({...tower,x:-97,z:-34,turn:1});
          life.cameraPosition(.05);
          check(p.distanceTo(lighthouse.point(stair))<.001,"Walker follows tower");
          const lining=scene.getObjectByName("Keeper's stair");
          check(near(lining.position,beaconSite)&&lining.rotation.y===beaconSite.yaw,"Lining follows tower");
          for(let a=0;a<2*Math.PI;a+=.1){
            const edge=ground(beaconSite.x+2*Math.cos(a),beaconSite.z+2*Math.sin(a));
            check(lining.position.y+.01>=edge,"Clear floor on a slope");
          }
          walk(-2,300);
          life.cameraPosition(.05);
          check(life.nearest()?.id==="launch"&&beaconShell.rail.visible,"Gallery");
          life.use(life.nearest());
          check(life.mode==="fly"&&p.y>beaconSite.deck,"Tower launch");
          life.goto("lighthouse");
          life.use(life.nearest());
          life.use(life.nearest());
          check(!life.mode&&life.nearest()?.id==="tower","Tower exit");
          await move(post);
          await move(garden);
          check(!valid(post.x,post.z),"Post blocking");
          life.goto("post");
          check(life.nearest()?.id==="post","Mailbox interaction");
          life.goto("garden");
          check(life.nearest()?.id==="patch","Garden interaction");
          for(const x of [-.95,.95])for(const z of [-.55,.55]){
            const corner=vec(x,0,z).applyQuaternion(landmarks.gardenRotation);
            const y=ground(garden.x+corner.x,garden.z+corner.z);
            check(Math.abs(y-ground(garden.x,garden.z)-corner.y)<.06,"Bed rests on soil");
          }
          for(let i=0;i<5;i++) await worldEdit.undo();
          check(near(landmarks.porch,original)&&beaconSite.x===40,"Restore");
          life.travel();
          check(near(p,original)&&life.nearest()?.id==="home","Original entrance");
        }"""
    )
    assert not errors, errors
    print("Moving buildings, stairway, balcony, lighting, mailbox and garden passed")
    browser.close()
