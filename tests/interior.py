"""Walk between both wings and up and down the stairs with touch-like input."""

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
    page.goto(os.getenv("GAME_URL") or (root / "index.html").as_uri(), timeout=90000)
    page.evaluate(
        """() => {
          $("#pappa").checked = true;
          $("#with-media").checked = false;
          startWalk("Birch", "", null);
          const p = me.root.position;
          function walk(dx, dz, ticks) {
            for(let i=0; i<ticks; i++) life.step(vec(dx,0,dz), .05, i*.05);
          }
          function check(room, y, condition) {
            if(life.room !== room || Math.abs(p.y-y) > .01 || !condition)
              throw Error("Expected " + room + ", reached " + life.room + " at " + p.toArray());
          }

          // Cross at the middle of the house, away from the front runner.
          for(const [floor, [left, right]] of roomPlan.floors.entries()) {
            const y = floor*3.8+.033;
            life.travel(right);
            p.set(-3,y,.08);
            walk(-2,0,76);
            check(left,y,p.x < -10.59);
            walk(2,0,76);
            check(right,y,p.x > -3.01);
          }

          // A slightly diagonal thumb should lead through each open end.
          for(const [x, lower, upper, y] of [
            [-8.4,"kitchen","library",.033], [-5.2,"bedroom","balcony",3.833]
          ]) {
            life.travel(lower);
            p.set(x+.29,y,.23);
            walk(.23,-2,48);
            check(upper,y+3.8,p.z < -4.5);
            walk(-.23,2,48);
            check(lower,y,p.z > .2);
            // The same route from the upper floor is visibly guarded.
            life.travel(upper);
            p.set(x,y+3.8,.23);
            walk(0,-2,20);
            check(upper,y+3.8,p.z >= -.36 && p.z < -.25);
          }

          // A walking partner crossing the middle of the hall stays linked.
          life.travel("lounge");
          p.set(-6.3,.033,.26);
          const partner = addGuest({id:"thyme",name:"Thyme",mamma:true});
          partner.state = {x:-6.3,z:1.03,h:{room:"lounge",seat:-1},s:2};
          partner.model.root.visible = true;
          partner.model.root.rotation.y = Math.PI/2;
          life.use({id:"pair",subject:{id:"thyme",kind:"hold"}});
          for(let i=0;i<15;i++) {
            const state = partner.state;
            state.x -= .1;
            if(state.x < -6.8) state.h.room = "kitchen";
            partner.model.root.position.set(state.x,.033,state.z);
            walk(0,0,1);
          }
          check("kitchen",.033,life.pose === "hold" && p.x < -7.7);
        }"""
    )
    assert not errors, errors
    print("All three halls, staircases, end guards, touch input and holding hands passed")
    browser.close()
