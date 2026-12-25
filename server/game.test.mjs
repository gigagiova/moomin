// Load the same classic scripts as the app and step real game frames. The
// DOM, canvas drawing, WebGL output and signaling are isolated test doubles.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { EventEmitter } from "node:events";
const file = (name) =>
  readFileSync(
    (!name.startsWith("server/") && existsSync("dist/index.html")
      ? "dist/"
      : "") + name,
    "utf8",
  );
const noop = () => {};
function game(t, { hosted = false } = {}) {
  const dom = new JSDOM(file("index.html"), {
    url: "https://valley.test/",
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  t.after(() => w.close());
  const run = (source, filename) =>
    vm.runInContext(source, dom.getInternalVMContext(), { filename });
  const $ = (s) => w.document.querySelector(s);
  Object.assign(w, {
    ResizeObserver: class {
      observe() {}
    },
    requestAnimationFrame: noop,
    matchMedia: () => ({ matches: false }),
    Peer: class extends EventEmitter {
      constructor(id) {
        super();
        this.id = id;
      }
      destroy() {}
    },
    isSecureContext: true,
    TextDecoder,
    TextEncoder,
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  w.HTMLCanvasElement.prototype.getContext = function () {
    const gradient = () => ({ addColorStop: noop });
    return new Proxy(
      {
        canvas: this,
        createRadialGradient: gradient,
        createLinearGradient: gradient,
      },
      { get: (t, k) => t[k] ?? noop },
    );
  };
  w.HTMLCanvasElement.prototype.toDataURL = () =>
    "data:image/jpeg;base64,/9j/AAAA";
  if (hosted) w.document.documentElement.setAttribute("data-valleys", "");
  for (const name of ["home", "valleys", "vendor/three"])
    run(file(name + ".js"), name);
  w.THREE = { ...w.THREE };
  w.THREE.WebGLRenderer = class {
    constructor({ canvas }) {
      this.domElement = canvas;
      this.shadowMap = {};
      this.capabilities = { maxSamples: 2 };
      this.extensions = { has: () => false };
    }
    getDrawingBufferSize(v) {
      return v.set(420, 820);
    }
    setRenderTarget() {}
    render(s, c) {
      c.updateMatrixWorld();
      s.updateMatrixWorld();
    }
  };
  run('const gameCanvas=document.createElement("canvas");');
  for (const [, name] of file("start.js").matchAll(
    /^\s+"(server\/(?:world-)?plan|[a-z-]+)",$/gm,
  ))
    run(file(name + ".js"), name + ".js");
  const errors = [];
  w.addEventListener("error", (event) => errors.push(event.error));
  run(
    '$("#pappa").checked=true;$("#with-media").checked=false;startWalk("Birch","",null);',
  );
  const step = (s = "") => run(s + ";frame(last+50);");
  const click = (label) => {
    const btn = [...$("#book-body").querySelectorAll("button")].find(
      (b) =>
        b.lastElementChild?.textContent === label || b.textContent === label,
    );
    assert.ok(btn, "Missing control " + label);
    btn.click();
    assert.deepEqual(errors, []);
  };
  return { run, $, step, click };
}
test("the valley and bridges stay under 12 degrees and meet without steps", (t) => {
  const { run } = game(t);
  const { slope, deck, gap, closed } = run(`(() => {
    let slope = 0, deck = 0, gap = 0, closed = 0;
    // Measure both triangle gradients in each half-unit cell. Include
    // cells straddling the coast and outer walking boundary.
    const r = valleyRadius + 1;
    for (let z = -r; z < r; z += .5) {
      const limit = r;
      for (let x = -r; x < limit; x += .5) {
        if (x*x + z*z > r*r) continue;
        const a = ground(x,z), b = ground(x+.5,z);
        const c = ground(x,z+.5), d = ground(x+.5,z+.5);
        slope = max(slope, 2*hypot(a-b,a-c), 2*hypot(d-b,d-c));
      }
    }
    for (const offset of bridgeOffsets) {
      for (let z = -bridgeEnd; z < bridgeEnd; z += .05) {
        const x = offset + bridgeX(z), nextX = offset + bridgeX(z+.05);
        deck = max(deck, abs(floor(x,z) - floor(nextX,z+.05)) / hypot(nextX-x,.05));
        if (!valid(x,z)) closed++;
      }
      for (const z of [-bridgeEnd, bridgeEnd]) {
        for (let side = -1.75; side <= 1.75; side += .25) {
          const y = ground(offset + bridgeX(z) + side, z + .3*side);
          gap = max(gap, abs(y - span(z)));
        }
      }
    }
    return {slope, deck, gap, closed};
  })()`);
  const limit = Math.tan((12 * Math.PI) / 180);
  assert.ok(slope < limit, `Maximum terrain grade was ${slope}`);
  assert.ok(deck < limit, `Maximum bridge grade was ${deck}`);
  assert.ok(gap < 0.001, `Bridge landing step was ${gap}`);
  assert.equal(closed, 0, "All three crossings should remain clear");
});
test("walks start facing the porch and follow a saved house only on arrival", async (t) => {
  const { run, step } = game(t, { hosted: true });
  step();
  const nearHome = `(() => {
    const p = me.root.position, door = landmarks.porch;
    const dx = p.x - door.x, dz = p.z - door.z;
    return valid(p.x,p.z) && p.y > .1 && !voxels.stack(p.x,p.z) &&
      hypot(dx,dz) < 8 && cos(yaw)*dz+sin(yaw)*dx >= .99*hypot(dx,dz);
  })()`;
  assert.ok(run(nearHome));
  assert.ok(
    run(`(() => {
    const p = me.root.position;
    for (let d=0; d<5.2; d+=.1)
      if(!valid(p.x-d*sin(yaw), p.z-d*cos(yaw))) return false;
    return true;
  })()`),
    "the path from the garden gate should be clear",
  );

  run(`
    const savedHouse = { kind:"house", x:-31, z:46, turn:2 };
    const saved = () => ({
      decor:{world:{cells:{},revision:1,objects:{house:savedHouse}}},
      foundations:[128-31+(128+46)*256+10*65536],
      items:[], strokes:[]
    });
    let deliver;
    valleyHome.inside = () => new Promise(resolve => {deliver=resolve});
    life.startTrip({id:"test"});
  `);
  await run("deliver(saved()); Promise.resolve()");
  step();
  assert.equal(run("landmarks.porch.turn"), 2);
  assert.ok(run(nearHome));

  // If the server was slow, never pull a walker away from their destination.
  step(`life.startTrip({id:"test"}); life.goto("harbour")`);
  await run("deliver(saved()); Promise.resolve()");
  step();
  assert.equal(run("landmarks.porch.turn"), 2);
  assert.equal(run("life.nearest()?.id"), "water");
});

test("the five landings, all three bridges, tower and outlying shores share a navigable sea", (t) => {
  const { run, step } = game(t);
  step("life.goto('harbour')");
  assert.equal(run("life.nearest()?.id"), "water");
  step("life.use(life.nearest())");
  assert.equal(run("life.mode"), "row");
  const { count, ports, isolated } = run(`(()=>{
    // Use real rowing collisions. Flooding the height map alone would miss
    // stranded tree trunks, skerries or an impassable pier.
    const round=n=>Math.round(n*2)/2, key=(x,z)=>2*x+1024*z;
    const p=me.root.position, queue=[[round(p.x),round(p.z)]];
    const visited=new Set([key(...queue[0])]);
    for (const [x,z] of queue) {
      for (const [a,b] of [[x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]]) {
        const k=key(a,b);
        if(!visited.has(k) && life.openWater(a,b)){
          visited.add(k);queue.push([a,b]);
        }
      }
    }
    const ports=coast.piers.filter(({boat})=>visited.has(key(round(boat.x),round(boat.z))));
    const stops=[[40,-59,11],[1,-93,21],[-2,104,25],[-46,57,16],[-89,49,10],
      [-4,55,10],[80,-40,17],[49,-85,11],[76,59,11],[48,88,10],
      ...bridgeOffsets.map(dx=>[dx+bridgeX(0),0,1.5])];
    const isolated=stops.filter(([x,z,r])=>!queue.some(([a,b])=>(x-a)**2+(z-b)**2<r*r));
    return {count:visited.size,ports:ports.length,isolated};
  })()`);
  assert.ok(count > 80000);
  assert.equal(ports, 5);
  assert.equal(isolated.length, 0, JSON.stringify(isolated));
  for (let i = 0; i < 5; i++) {
    step(`life.travel("",coast.piers[${i}].x,coast.piers[${i}].z);life.row()`);
    assert.ok(
      run(
        `life.mode==="row" && life.openWater(me.root.position.x,me.root.position.z)`,
      ),
    );
    step('life.use({id:"beach"})');
    assert.ok(run("!life.mode && !me.water.swim && me.root.position.y>0"));
  }
});

test("deep-water margin, safe roots, walkable trails and island gardens survive a chart change", (t) => {
  const { run, step } = game(t);
  step();
  const checks = run(`(()=>{
    const radius=worldPlan.radius;
    const ring=[];for(let i=0;i<720;i++)ring.push(ground((radius-1)*cos(i*PI/360),(radius-1)*sin(i*PI/360)));
    const trees=obstacles.filter(o=>o.pin);
    const dry=trees.every(([x,z])=>ground(x,z)>.13 && hypot(x,z)<radius);
    let land=0,old=0,prior=0;
    for(let x=-radius;x<=radius;x++)for(let z=-radius;z<=radius;z++){
      if(ground(x,z)>.1)land++;
      if(softGround.former(x,z)>.1)old++;
      if(softGround.prior(x,z)>.1)prior++;
    }
    const trails=atlas.trails.map(line=>{
      let n=0,shore=0;
      atlas.trace(line,false,.5,(x,z)=>{
        n++;if(ground(x,z)>.06)shore++;
      });
      return shore/n;
    });
    const good=Object.values(atlas.lots).every(plot=>plot===atlas.lots.pier || ground(plot[0],plot[1])>.1);
    // A previous board with paint and a path on the site of a new shop.
    const code=(x,z,r)=>128+x+(128+z)*256+r*65536;
    const sites=[code(-35,40,4),worldPlan.isleFlag+code(79,5,5)];
    const cell={"79,5":[0,3]};
    softGround.apply(cell,sites);
    const press=atlas.lots.press;
    const restored=softGround.base(79,5)===softGround.former(79,5)&&
      softGround.base(-35,40)===softGround.heritage(-35,40)&&
      softGround.paint(79,5)===3 && !press.active&&
      press.blocks.every(o=>!lowObstacles.includes(o));
    softGround.apply({"132,0":[0,3,1],"-124,1":[0,2,1]});
    const extended=softGround.paint(132,0)===3&&softGround.paint(-124,1)===2;
    softGround.apply({});
    const fresh=press.active&&press.blocks.every(o=>lowObstacles.filter(t=>o===t).length===1);
    return {dry,trees:trees.length,land,old,prior,maxRim:max(...ring),trails,good,restored,fresh,extended};
  })()`);
  assert.ok(checks.dry && checks.trees > 560);
  assert.ok(checks.land > 1.55 * checks.old);
  assert.ok(checks.land > checks.prior + 2800);
  assert.ok(checks.maxRim < -0.28);
  assert.ok(
    checks.trails.every((n) => n > 0.88),
    JSON.stringify(checks.trails),
  );
  for (const key of ["good", "restored", "fresh", "extended"])
    assert.ok(checks[key], key);
  assert.ok(
    run(`(()=>{
    const spots=outings.spots.filter(s=>s.active);
    return spots.length>130&&spots.every(s=>s.dressing.every(([,x,z])=>ground(x,z)>.1));
  })()`),
  );
  assert.equal(run("outings.stops.length"), 15);
  assert.equal(
    run(`outings.stops.filter(s=>{
    outings.visit(s);
    return !s.active||outings.near()!==s;
  }).map(s=>s.name).join()`),
    "",
  );
});

test("an older valley keeps its dry path, moved home, water and voxel stack when the new map loads", (t) => {
  const { run, step } = game(t);
  step();
  assert.ok(run("ground(-35,40)<0 && ground(-31,46)<0 && ground(75,6)>0"));
  const restored = run(`(()=>{
    const site=(x,z,r)=>128+x+(128+z)*256+r*65536;
    const pads=[site(-31,46,10),site(-35,40,4),site(75,6,4),site(42,8,4)];
    const cells={"-35,40":[0,3],"42,8":[0,0,1,"010102"],"75,6":[0,0,-1]};
    const house={kind:"house",x:-31,z:46,turn:2};
    softGround.apply(cells,pads);
    voxels.apply(cells);
    landmarks.apply({house});
    life.worldChanged();
    const home=landmarks.porch;
    const ok=softGround.paint(-35,40)===3 &&
      ground(-35,40)===softGround.heritage(-35,40) &&
      ground(-31,46)===softGround.heritage(-31,46) &&
      ground(home.x,home.z)>.1 && ground(75,6)<0 &&
      !coast.piers[0].active && floor(42,8)===3 && voxels.stack(42,8)==="010102" &&
      me.root.position.x!==42 && me.root.position.y>0;
    const first=ground(-35,40);
    softGround.apply({...cells,"80,32":[0,1,1]},pads);
    const stable=ground(-35,40)===first;
    softGround.apply({});
    voxels.apply({});
    landmarks.apply({});
    return {ok,stable};
  })()`);
  assert.ok(restored.ok && restored.stable);
  assert.ok(run("coast.piers[0].active && ground(-35,40)<0 && ground(75,6)>0"));
});

test("walk, open the book, visit each room, use furniture, return and take flight", async (t) => {
  const { run, $, step, click } = game(t);
  step();
  $("#open-book").click();
  click("Visit home");
  step();
  assert.equal(run("life.room"), "lounge");
  step('life.use({id:"sofa"})');
  assert.equal(run("life.pose"), "sit");
  step('keys.add("KeyW")');
  assert.equal(run("life.pose"), "");
  step("keys.clear()");
  for (const name of [
    "kitchen",
    "bedroom",
    "library",
    "attic",
    "balcony",
    "lounge",
  ]) {
    step('life.travel("' + name + '")');
    assert.ok(run("life.model.spots.length"));
    assert.equal(run("me.root.parent===life.stage"), true);
    assert.equal(run("life.validPacket(life.packet())"), true);
    assert.equal(run("camera.position.toArray().every(Number.isFinite)"), true);
  }
  step('life.travel("kitchen");life.use({id:"table"})');
  click("Brew tea");
  await new Promise((resolve) => setImmediate(resolve));
  step();
  assert.equal(run("diary.decor.meal"), "tea");
  step('life.travel("bedroom");life.use({id:"bedside"})');
  $(".stationery").value = "A note for tomorrow";
  click("Pin note");
  await new Promise((resolve) => setImmediate(resolve));
  step();
  assert.equal(run("diary.items[0].kind"), "note");
  step('life.travel("library");life.use({id:"easel"})');
  assert.ok($("#daybook canvas"));
  $("#book-close").click();
  step("life.travel();life.fly()");
  assert.equal(run("life.mode"), "fly");
  assert.equal(run("me.root.parent===scene"), true);
  step('life.use({id:"land"})');
  step();
  assert.equal(run("life.mode"), "");
  step('life.goto("water")');
  assert.ok(
    run("life.nearWater()"),
    run("me.root.position.toArray().join(',')"),
  );
  step("life.row()");
  assert.equal(run("life.mode"), "row");
  step('life.act("wave",2)');
  assert.equal(run("life.pose"), "row");
  step('life.use({id:"beach"})');
  assert.equal(run("life.mode"), "");
  step('life.goto("garden")');
  await run('diary.save("plant",{crop:"flowers"})');
  await run('diary.save("plant",{crop:"water"})');
  step();
  assert.equal(run("life.growth()"), 1);
  step('life.goto("animal")');
  assert.ok(run("wildlife.nearby()"));
  step('life.use({id:"feed",subject:wildlife.nearby()})');
  assert.equal(run("life.pose"), "feed");
  step('life.travel("attic");end()');
  assert.equal(run("life.room"), "");
});
test("Actions keeps the chosen partner when friends cross and never redirects a kiss", (t) => {
  const { run, step, $ } = game(t);
  step(`life.travel("",-.85,13.8);
    addGuest({name:"Lily",mamma:true,id:"lily"});
    addGuest({name:"Sky",mamma:false,id:"sky"});
    const visit = (id,x) => onPacket(id,{x,z:13.8,s:0,time:cycle(),r:0,h:life.packet()});
    visit("lily",-.3);visit("sky",1);`);
  const toggle = $("#actions-toggle");
  toggle.click();
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal($("#choose-friend").value, "lily");
  assert.equal($("#kiss").hidden, false);
  step('visit("lily",1.5);visit("sky",-.25);activities.show(life.nearest())');
  assert.equal($("#choose-friend").value, "lily");
  step('visit("lily",10);activities.show(life.nearest())');
  assert.equal($("#action-menu").hidden, true);
  $("#kiss").click();
  assert.ok(!run("life.invitation"));
  toggle.click();
  assert.equal($("#friend-name").textContent, "@Sky");
  assert.ok($("#choose-friend").hidden);
  run('document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))');
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  step(
    'onPacket("sky",{kind:"gesture",to:peer.id,action:"ask",gesture:"kiss"})',
  );
  assert.equal($("#action-count").textContent, "♥");
  toggle.click();
  assert.ok($("#friend-actions").hidden);
  assert.equal($("#accept-invite").textContent, "Accept kiss");
  $("#decline-invite").click();
  step();
  assert.ok(!run("life.invitation || scene.getObjectByName('kiss-heart')"));
  assert.ok($("#action-count").hidden);
  assert.ok($("#action-menu").hidden);
});
test("blueberries are a targeted, one-tap gift that lasts for this walk", (t) => {
  const { run, step, $, click } = game(t);
  step(`life.travel("lounge");
    addGuest({name:"Lily",mamma:true,id:"friend"});
    const lilyState={x:.8,z:1.88,s:0,time:cycle(),r:0,h:life.packet()};
    onPacket("friend",lilyState);
    const berryOffer={kind:"gesture",to:peer.id,gesture:"blueberries",action:"ask"};
    onPacket("friend",{...berryOffer,to:"another-player"})`);
  assert.ok($("#invitation").hidden);
  step('onPacket("friend",berryOffer)');
  assert.equal($("#accept-invite").textContent, "Take blueberries");
  assert.equal(run("life.blueberries"), 0);
  run("const berryInvite=life.nearest()");
  $("#actions-toggle").click();
  $("#accept-invite").click();
  assert.equal(run("life.pose"), "takeBerries");
  assert.equal(run("life.packet().berryGiver"), "friend");
  assert.equal(run("life.validPacket(life.packet())"), true);
  assert.equal(
    run("life.validPacket({...life.packet(),berryGiver:null})"),
    false,
  );
  step("life.use(berryInvite);life.stop();life.travel()");
  assert.equal(run("life.blueberries"), 1);
  assert.equal(run("life.packet().berryGiver"), undefined);
  run("activities.together()");
  click("Eat blueberries");
  assert.equal(run("life.pose"), "eatBerries");
  assert.equal(run("life.blueberries"), 0);
  step("life.stop();life.eatBlueberries()");
  assert.equal(run("life.pose"), "");
  step(
    'life.travel("lounge");onPacket("friend",lilyState);onPacket("friend",berryOffer)',
  );
  step('const staleOffer=life.nearest();onPacket("friend",{...lilyState,x:9})');
  step('onPacket("friend",lilyState);life.use(staleOffer)');
  assert.equal(run("life.blueberries"), 0);
  step('onPacket("friend",berryOffer);life.use(life.nearest())');
  assert.equal(run("life.blueberries"), 1);
  step("end()");
  assert.equal(run("life.blueberries"), 0);
});
test("the other walker can steer a lily while the host is inside, visit together and accept a gesture", (t) => {
  const { run, step, $, click } = game(t);
  step(
    'life.travel("lounge");const friend=addGuest({name:"Lily",mamma:true,id:"friend"});const pad=pond.pads[1],beforeX=pad.x;const packet={x:pad.x,z:pad.z,r:0,s:1,time:cycle(),ride:{id:pad.id,x:0,z:0,u:.7,v:0},h:{...life.packet(),room:""}};onPacket("friend",packet)',
  );
  assert.equal(run("partner.root.visible"), false);
  assert.equal(run("friend.badge.hidden"), true);
  assert.notEqual(run("pad.x"), run("beforeX"));
  step(
    'const indoors={x:.8,z:1.88,s:0,time:cycle(),r:0,h:life.packet()};onPacket("friend",indoors)',
  );
  assert.equal(run("partner.root.visible"), true);
  assert.equal(run("partner.root.parent===life.stage"), true);
  step(
    'onPacket("friend",{kind:"gesture",to:peer.id,gesture:"hug",action:"ask"})',
  );
  assert.equal(run("life.pose"), "");
  assert.equal($("#accept-invite").textContent, "Accept hug");
  $("#actions-toggle").click();
  $("#accept-invite").click();
  assert.equal(run("life.pose"), "hug");
  step(
    'onPacket("friend",{kind:"gesture",to:peer.id,gesture:"hug",action:"stop"})',
  );
  assert.equal(run("life.pose"), "");
  step(
    'onPacket("friend",{...indoors,h:{...indoors.h,seat:0,pose:"sit"}});life.use({id:"sofa"})',
  );
  assert.equal(run("life.packet().seat"), 1);
  step("life.travel();regroup()");
  assert.equal(run("life.room"), "lounge");
  step("life.travel();activities.main()");
  click("Take a photo");
  step();
  assert.ok($("#daybook img.developed"));
  $("#book-close").click();
  step("end()");
});

test("arrange, undo, sit, preview another walker’s move and walk both flights", async (t) => {
  const { run, $, step, click } = game(t);
  step('life.travel("lounge");activities.main()');
  click("Arrange furniture");
  step();
  assert.ok(run("arranger.active"));
  const value = (expr) => JSON.parse(run("JSON.stringify(" + expr + ")"));
  const pose = () => value("roomPlan.layout(life.room,diary.decor).sofa");
  const pin = () =>
    value('life.model.spots.find(s=>s.id==="sofa").pin.toArray()');
  const old = pin();
  $("#turn-piece").click();
  step();
  assert.deepEqual(pose(), [3, 0, 1]);
  assert.notDeepEqual(pin(), old);
  $("#undo-piece").click();
  step();
  assert.deepEqual(pose(), [2, 1, 0]);
  assert.deepEqual(pin(), old);
  $("#turn-piece").click();
  $("#finish-arrange").click();
  step('life.use({id:"sofa"})');
  assert.equal(run("me.root.rotation.y"), Math.PI / 2);
  assert.deepEqual(
    value("me.root.position.toArray()"),
    value("life.model.seats[0]"),
  );
  step(
    'life.stop();addGuest({name:"Lily",id:"lily",mamma:true});const draft={kind:"arrange",action:"hold",area:"lounge",item:"lamp",at:[6,3,0]};onPacket("lily",draft)',
  );
  assert.equal(run("life.model.pieces.lamp.position.x"), 2.5);
  step('onPacket("lily",{...draft,action:"release"})');
  assert.equal(run("life.model.pieces.lamp.position.x"), 3.5);
  step('onPacket("lily",{...draft,action:"drop",before:[7,4,0]})');
  assert.deepEqual(value("arranger.snapshot().lounge.lamp"), [6, 3, 0]);
  step('life.travel("lounge");me.root.position.set(0,.033,2.4)');
  const walk = (x, z, n) =>
    run(
      "for(let i=0;i<" +
        n +
        ";i++)life.step(vec(" +
        x +
        ",0," +
        z +
        "),.05,i*.05);",
    );
  walk(-2, 0, 82);
  assert.equal(run("life.room"), "kitchen");
  walk(0, -2, 69);
  assert.equal(run("life.room"), "library");
  assert.ok(run("Math.abs(me.root.position.y-3.833)<.01"));
  walk(2, 0, 14);
  walk(0, 2, 67);
  walk(2, 0, 16);
  walk(0, -2, 67);
  assert.equal(run("life.room"), "balcony");
  assert.ok(run("Math.abs(me.root.position.y-7.633)<.01"));
  walk(0, 2, 67);
  walk(-2, 0, 16);
  walk(0, -2, 67);
  walk(-2, 0, 14);
  walk(0, 2, 67);
  assert.equal(run("life.room"), "kitchen");
  assert.ok(run("Math.abs(me.root.position.y-.033)<.01"));
  step("life.travel();activities.main()");
  click("Arrange garden");
  step();
  assert.ok(run("arranger.active"));
  $("#turn-piece").click();
  step();
  assert.equal(run("arranger.snapshot().yard.bench[2]"), 1);
  step("end()");
});

test("play the piano from the book, accept room notes and release all keys on leaving", (t) => {
  const { run, step, $, click } = game(t);
  step('life.travel("lounge");activities.main()');
  click("Play piano");
  step();
  assert.ok($("#piano").open);
  assert.equal(run("life.pose"), "piano");
  assert.equal(run("life.nearest().id"), "piano");
  assert.equal(
    run("life.model.pieces.piano.getObjectByName('daisy-keys').count"),
    88,
  );
  const key = (kind, code) =>
    run(
      'window.dispatchEvent(new KeyboardEvent("' +
        kind +
        '",{code:"Key' +
        code +
        '",bubbles:true}))',
    );
  key("keydown", "A");
  key("keydown", "W");
  assert.ok(run("piano.key(0)===1 && piano.key(1)===1 && !keys.size"));
  key("keyup", "W");
  $("#piano-higher").click();
  assert.ok(run("!piano.key(0) && !piano.key(1)"));
  assert.equal($("#piano-octave").textContent, "C5");
  key("keydown", "D");
  assert.equal(run("piano.key(16)"), 1);
  run(
    'const player=addGuest({name:"Lily",id:"lily",mamma:true});const note={kind:"piano",note:68,down:true};onPacket("lily",note)',
  );
  assert.equal(run("piano.key(8)"), 0);
  run(
    'player.state={h:{room:"lounge"}};onPacket("lily",note);onPacket("lily",{...note,note:109});onPacket("lily",{...note,down:"no",note:69})',
  );
  assert.ok(run("piano.key(8)===2 && !piano.key(9)"));
  run('life.travel("kitchen");onPacket("lily",note)');
  assert.ok(!$("#piano").open);
  assert.ok(run("!piano.playing&&!piano.key(8)&&!piano.key(16)"));
  run("end()");
});

test("living room table opens four puzzles in the foreground and returns to a walk", (t) => {
  const { run, step, $, click } = game(t);
  step('life.travel("lounge");activities.main()');
  click("Table puzzles");
  assert.ok($("#puzzle-table").open);
  assert.equal(run("document.querySelectorAll('.game-box').length"), 4);
  $(".game-levels button:last-child").click();
  for (let game = 0; game < 4; game++) {
    $(".game-box.box-" + game).click();
    $(".game-secondary").click();
    assert.equal(run("tableGames.board.kind"), game);
    assert.equal(run("tableGames.board.level"), 2);
    assert.equal(run("tableGames.role"), 2);
    $(".game-tools button").click();
    assert.ok($(".game-help"));
    $(".game-help button").click();
    $(".game-tools button:nth-child(2)").click();
    assert.ok($(".game-tip"));
    $("#puzzle-back").click();
  }
  $(".game-box.box-2").click();
  assert.ok($(".game-invites .game-copy"));
  run('addGuest({name:"Moss",id:"moss",mamma:true})');
  assert.equal($(".game-invites button").textContent, "Invite @Moss");
  run('removeGuest("moss")');
  assert.ok($(".game-invites .game-copy"));
  $(".game-secondary").click();
  $(".quilt-tile").click();
  assert.equal(run("tableGames.board.cells[0]"), 1);
  $(".game-tools button:nth-child(3)").click();
  assert.equal(run("tableGames.board.cells[0]"), 0);
  step('life.travel("")');
  assert.ok(!$("#puzzle-table").open);
  assert.equal(run("tableGames.board"), null);
  assert.ok(run("!document.body.classList.contains('at-table')"));
});

test("Christmas changes at local midnight without resetting the walk or a moved plant", (t) => {
  const { run, step, $ } = game(t);
  run(`
   const local=(y,m,d,h=0,n=0,s=0,ms=0)=>new Date(y,m-1,d,h,n,s,ms).getTime();
   let wallClock=local(2030,12,14,23,59,59,999);
   Date.now=()=>wallClock;
   const trimmings=()=>scene.getObjectByName("Christmas in the valley");
 `);
  step(
    'life.travel("lounge");arranger.restore({lounge:{...arranger.snapshot().lounge,plant:[1,3,2]}});arranger.open()',
  );
  assert.ok(run("!christmas.active && !trimmings()"));
  const plan = run("JSON.stringify(arranger.snapshot())");
  const plantOption = () => $('#piece option[value="plant"]').textContent;
  assert.match(plantOption(), /Potted daisies/);
  step("wallClock++");
  assert.ok(
    run(
      "christmas.active && trimmings().children.length===bridgeOffsets.length+1",
    ),
  );
  assert.match(plantOption(), /Christmas tree/);
  assert.equal(run("life.model.pieces.plant.name"), "Christmas tree");
  assert.equal(run("life.model.pieces.plant.position.x"), -2.5);
  assert.equal(run("life.model.pieces.plant.rotation.y"), -Math.PI);
  assert.equal(run("JSON.stringify(arranger.snapshot())"), plan);
  assert.ok(
    run(`
   const root=trimmings(),suite=life.model;
   const shared=root.children[0].children[0].geometry;
   let released=0;
   shared.addEventListener("dispose",()=>released++);
   root.children.slice(0,bridgeOffsets.length).every(node=>node.children[0].geometry===shared)
 `),
  );
  step("offset+=900;wallClock=local(2031,1,1)");
  assert.ok(run("trimmings()===root && life.model===suite"));
  step("wallClock=local(2031,1,5,23,59,59,999)");
  assert.ok(run("trimmings()===root && life.model===suite"));
  step("wallClock++");
  assert.ok(run("!trimmings() && !christmas.active && released===1"));
  assert.equal(run("JSON.stringify(arranger.snapshot())"), plan);
  assert.match(plantOption(), /Potted daisies/);
  assert.equal(run("life.model.pieces.plant.position.x"), -2.5);
  step('arranger.close();life.travel(""); wallClock=local(2031,7,5)');
  assert.ok(run("!trimmings()"));
  step("wallClock=local(2031,12,15)");
  assert.ok(run("christmas.active && trimmings()!==root"));
  step("wallClock=local(2032,1,6)");
  assert.ok(run("!trimmings()"));
});

test("the sauna has a walk-through entrance, temporary felt hats and shared steam", (t) => {
  const { run, step, $, click } = game(t);
  step("life.putOn('hat',1)");
  $("#open-book").click();
  click("Adventures");
  click("Sauna house");
  step();
  assert.equal($("#interact").textContent, "Enter sauna");
  const mist = "scene.getObjectByName('Sauna mist')";
  assert.equal(run(mist), undefined);
  assert.ok(run("me.root.getObjectByName('beret').visible"));
  assert.ok(
    run(`(() => {
    const {x,z}=saunaSite;
    for(let d=0;d<6.4;d+=0.08)if(!valid(x,z-d))return false;
    return !valid(x+1.6,z-1.92) && !valid(x+2.51,z) && !valid(x,z+1.92)
        && !softGround.editable(x,z)
        && !!valleyPlots.check({objects:{p1234567890123456:{x:-2,z:119,turn:0,kind:"bench"}}});
  })()`),
  );
  $("#interact").click();
  step();
  assert.equal($("#interact").textContent, "Sit down");
  const haze = run(mist);
  assert.ok(
    haze.visible && haze.material.depthTest && !haze.material.depthWrite,
  );
  assert.equal(haze.material.uniforms.humidity.value, 0);
  assert.ok(
    run("saunaSite.inside(me.root.position) && !life.room && !life.mode"),
  );
  assert.ok(
    run(
      "me.root.getObjectByName('sauna-spruce').visible && !me.root.getObjectByName('beret').visible",
    ),
  );
  assert.equal(run("life.packet().costume.hat"), 1);
  assert.equal(
    run("JSON.parse(localStorage.getItem('moomin-space.wardrobe')).hat"),
    1,
  );
  const before = run("me.root.position.clone()");
  $("#interact").click();
  step();
  assert.ok(run("life.pose==='sit' && life.validPacket(life.packet())"));
  assert.equal($("#steam").hidden, false);
  assert.ok(!run("sauna.receive({state:{x:1,z:0,h:life.packet()}})"));
  assert.ok(
    !run(
      "sauna.receive({state:{x:saunaSite.x,z:saunaSite.z,h:{...life.packet(),room:'lounge'}}})",
    ),
  );
  $("#steam").click();
  for (let i = 0; i < 20; i++) step();
  assert.equal($("#steam").disabled, true);
  assert.ok(
    run(`story.sites.find(s=>s.name==='Birch sauna').root.children
    .some(c=>c.isPoints && c.visible && c.material.uniforms.pulse.value>0.95)`),
  );
  assert.equal(run("life.pose"), "sit");
  for (let i = 0; i < 26; i++) step();
  assert.equal($("#steam").disabled, false);
  // The steam lingers after the ladle returns. Another pour reuses the same
  // batch and keeps the room misty until it gradually settles.
  assert.ok(haze.material.uniforms.humidity.value > 0.9);
  $("#steam").click();
  step();
  assert.ok(haze.material.uniforms.humidity.value > 0.9);
  for (let i = 0; i < 174; i++) step();
  assert.equal(haze.material.uniforms.humidity.value, 0);
  assert.ok(haze.visible);
  $("#interact").click();
  assert.ok(before.equals(run("me.root.position")));
  step("keys.add('KeyS')");
  for (let i = 0; i < 28; i++) step();
  step("keys.clear()");
  assert.ok(
    run(
      "!saunaSite.inside(me.root.position) && me.root.getObjectByName('beret').visible && !me.root.getObjectByName('sauna-spruce').visible",
    ),
  );
  assert.ok($("#steam").hidden);
  assert.equal(haze.visible, false);
  step("yaw=PI;keys.add('KeyW')");
  for (let i = 0; i < 20; i++) step();
  assert.equal(run(mist), haze);
  assert.ok(haze.visible);
  assert.ok(
    run(
      "saunaSite.inside(me.root.position) && me.root.getObjectByName('sauna-spruce').visible",
    ),
  );
  step("life.goto('skating')");
  assert.ok(
    run(
      "me.skating && me.root.getObjectByName('beret').visible && !me.root.getObjectByName('sauna-spruce').visible",
    ),
  );
  assert.ok($("#steam").hidden);
});

test("the skating pond is level, open, and protected, with gradual gliding and walk-off", (t) => {
  const { run, step, $, click } = game(t);
  step();
  $("#open-book").click();
  click("Adventures");
  click("Ice skating");
  step();
  assert.ok(run("me.skating && icePond.onIce(me.root.position)"));
  assert.ok(run("!softGround.editable(icePond.x,icePond.z)"));
  assert.match(
    run(
      'valleyPlots.change({tool:"raise",cells:[[icePond.x,icePond.z]]}).reason',
    ),
    /skating/,
  );
  assert.ok(
    run(`(() => {
    const {x,y,z,aspect}=icePond;
    for(let i=0;i<240;i++){
      const a=i/240*tau, r=icePond.radius(a);
      for(let j=0;j<=26;j++){
        const u=x+r*cos(a)*j/26,v=z+r*sin(a)*aspect*j/26;
        if(!valid(u,v) || abs(floor(u,v)-y)>0.001) return false;
      }
    }
    return true;
  })()`),
  );
  assert.equal($("#interact").textContent, "Twirl");
  run("last=performance.now()");
  $("#interact").click();
  assert.ok(run("life.pose==='spin' && life.validPacket(life.packet())"));
  step('keys.add("KeyW")');
  step();
  assert.equal(run("life.pose"), "spin");
  for (let i = 0; i < 9; i++) step();
  assert.ok(run('scene.getObjectByName("Blade tracings").visible'));
  step("keys.clear()");
  for (let i = 0; i < 37; i++) step();
  assert.ok(run("!life.pose && me.water.glide.length()===0"));
  // Coasting should cover about the same distance at phone and desktop rates.
  const distances = run(`[20,30,60,120].map(fps=>{
    const {x,z}=icePond;
    place(x,z);
    const push=(u,v)=>life.step(vec(u,0,v),1/fps,performance.now()/1000);
    const first=push(walkSpeed,0);
    for(let i=1;i<fps;i++)push(walkSpeed,0);
    const vx=me.water.glide.x;
    push(0,-walkSpeed);
    const turn=me.water.glide.clone();
    const start=me.root.position.clone();
    for(let i=0;i<fps*2;i++)push(0,0);
    return [first,vx,turn.x,turn.z,start.distanceTo(me.root.position),me.water.glide.length()];
  })`);
  for (const [first, vx, dx, dz, coast, rest] of distances) {
    assert.ok(first > 0 && first < 1 && vx > 3 && vx < 3.5);
    assert.ok(dx > 0 && dx < vx && dz < 0);
    assert.ok(coast > 0.95 && coast < 1.38);
    assert.equal(rest, 0);
  }
  step("place(icePond.x,icePond.z+8);yaw=0;keys.add('KeyS')");
  for (let i = 0; i < 18; i++) step();
  assert.ok(
    run(
      "!me.skating && !me.water.glide && !me.root.getObjectByName('pine-skate').visible",
    ),
  );
  const stopped = run("me.root.position.z");
  step("keys.clear()");
  assert.equal(run("me.root.position.z"), stopped);
  // Return facing north. The follow camera turned south on the way out.
  step("yaw=0;keys.add('KeyW')");
  for (let i = 0; i < 23; i++) step();
  assert.ok(run("me.skating"));
  step("life.goto('water')");
  assert.ok(run("!me.skating && !me.water.glide"));
});

test("ballet keeps the supporting foot planted and recovers after complete or interrupted steps", (t) => {
  const { run } = game(t);
  const { dancers, steps } = run(`(() => {
    life.goto("ballet");
    const dancers = [mammaModel, pappaModel];
    for (const player of dancers) player.root.position.copy(me.root.position);
    const steps = [0,1,2,3,4].map(id => ballet.receive(null, [id, 1, 0]));
    return { dancers, steps };
  })()`);
  // Run every intervening frame. Sampling one pose misses accumulated
  // offsets that leave the torso stretched even after the step ends.
  for (const dancer of dancers) {
    const skin = dancer.root.children.find((o) => o.isSkinnedMesh);
    const [hips, , , , standing, free] = skin.skeleton.bones;
    const foot = (leg) =>
      leg.localToWorld(leg.position.clone().set(0, -0.339, -0.062));
    let time = 10;
    for (const fps of [20, 30, 60, 120]) {
      function frame(at, step = null, pose = "dance") {
        time = at;
        dancer.move(0, 1 / fps, 0, time);
        dancer.style({}, pose, time, step);
        assert.ok(Math.abs(hips.position.z) < 0.1, "torso drift");
      }
      function settled() {
        assert.equal(hips.position.z, 0);
        assert.ok(skin.position.length() < 1e-6);
        assert.ok(Math.abs(skin.rotation.y) < 1e-6);
      }
      frame(time);
      frame(time + 0.3);
      const anchor = foot(standing),
        other = foot(free);
      for (const id of [2, 1, 0, 3, 4, 2]) {
        const step = { ...steps[id], start: time };
        let depth = 0,
          height = 0;
        for (let i = 0; i < fps * step.duration; i++) {
          frame(step.start + i / fps, step);
          depth = Math.max(depth, -hips.position.z);
          height = Math.max(height, skin.position.y);
          if (id !== 3)
            assert.ok(
              foot(standing).distanceTo(anchor) < 1e-5,
              "support slipped",
            );
          if (id === 0)
            assert.ok(foot(free).distanceTo(other) < 1e-5, "plié slipped");
        }
        if (id === 2) assert.ok(depth > 0.08, "missing arabesque lean");
        if (id === 3) assert.ok(height > 0.7, "missing jump");
        frame(step.start + step.duration);
        settled();
      }
      for (const id of [1, 2, 3]) {
        const step = { ...steps[id], start: time };
        frame(step.start + 0.52 * step.duration, step);
        const before = foot(free),
          rotation = skin.quaternion.clone();
        frame(time + 1 / fps, null, "");
        assert.ok(
          rotation.angleTo(skin.quaternion) < 1e-5,
          "turn snapped on exit",
        );
        assert.ok(before.distanceTo(foot(free)) < 1e-5, "foot snapped on exit");
        frame(time + 0.3, null, "");
        settled();
        frame(time + 0.1);
        frame(time + 0.3);
      }
    }
  }
});

test("swim to the island, climb together, descend or launch from the lighthouse", (t) => {
  const { run, step, click } = game(t);
  step("activities.main()");
  click("Adventures");
  click("Lighthouse beach");
  step();
  run(`const stride=(x,z,n=1)=>{for(let i=0;i<n;++i)life.step(vec(x,0,z),.05,i*.05)};
  keys.add('KeyW');
  let deep=false, dry=false;
  for(let i=0;i<950;i++){
    life.step(walkingVelocity(),.05,i*.05);
    if(me.water.swim>.8) deep=true;
    if(deep && !me.water.swim)dry=true;
  }
  keys.clear();`);
  assert.ok(run("deep && dry"));
  assert.equal(run("life.nearest()?.id"), "tower");
  step("life.use(life.nearest())");
  assert.equal(run("life.mode"), "tower");
  assert.ok(
    run("!life.room && me.root.parent===scene && !beaconShell.walls.visible"),
  );
  assert.equal(run("life.nearest().id"), "outside");
  step(
    "keys.add('KeyW'); for(let i=0;i<44;i++)life.step(walkingVelocity(),.05,i*.05); keys.clear()",
  );
  assert.ok(
    run("me.root.position.y>1.3 && me.root.position.y<beaconSite.deck"),
  );
  assert.ok(
    run(
      "life.validPacket(life.packet()) && !life.validPacket({...life.packet(),stair:NaN})",
    ),
  );
  step("life.use(life.nearest()); stride(0,0,320)");
  assert.equal(run("life.nearest().id"), "launch");
  assert.ok(
    run("me.root.position.y>beaconSite.deck && beaconShell.rail.visible"),
  );
  step("stride(-2,0,29)");
  assert.ok(run("life.packet().stair>lighthouse.top+lighthouse.lap/2"));
  step(
    "const onDeck={state:{h:life.packet(),x:me.root.position.x,z:me.root.position.z}};for(let i=0;i<350 && life.mode==='tower';i++)stride(0,2)",
  );
  assert.equal(run("life.mode"), "");
  assert.ok(run("beaconShell.walls.visible && life.nearest().id==='tower'"));
  step("life.meet(onDeck)");
  assert.equal(run("life.nearest().id"), "launch");
  step("life.use(life.nearest()); stride(0,-2,8)");
  assert.equal(run("life.mode"), "fly");
  assert.ok(run("beaconShell.walls.visible && me.root.position.y>10"));
  step("stride(0,-2,50)");
  assert.ok(run("beaconShell.lantern.visible && sweepLight.visible"));
  step("life.goto('lighthouse')");
  assert.equal(run("life.mode"), "");
});
test("coastal soil and multi-level walkways work across chunks, including a cutaway and undo", async (t) => {
  const { run, step } = game(t);
  step();
  run(`const testStroke=(tool,cells,paint=1,layer=null)=>worldEdit.commit({tool,cells,paint,layer}),
       testShore=[[63,32],[64,32],[65,32]], testChannel=[[64,32]];`);
  assert.ok(run("ground(64,32)<0"));
  await run('testStroke("fill",testShore)');
  assert.ok(run("testShore.every(([x,z])=>ground(x,z)>.21)"));
  await run('testStroke("water",testChannel)');
  assert.ok(run("ground(64,32)<0 && ground(63,32)>0"));
  step("place(63,32)");
  assert.ok(run("life.nearWater()"), "a hand-dug channel can be fished");
  await run('testStroke("block",testShore,1,5)');
  assert.ok(
    run("voxels.count===3 && floor(64,32,true,0)===0 && valid(64,32,true,0)"),
  );
  assert.equal(run("floor(64,32,false,3)"), 3);
  await assert.rejects(
    run('worldEdit.commit({kind:"bench",x:65,z:32,turn:0})'),
    /platform/,
  );
  await run('worldEdit.commit({kind:"bench",x:63,z:32,turn:0})');
  assert.ok(run("valid(63,32,true,0) && !valid(63,32,false,3)"));
  await assert.rejects(run('testStroke("block",testChannel,0,5)'), /piece/);
  step("place(65,32);life.use(life.nearest())");
  assert.equal(run("life.pose"), "sit");
  assert.ok(run("me.root.position.y>3.5 && me.root.position.y<3.6"));
  step("life.stop();place(64,32,true)");
  assert.ok(run("!valleyPlots.nearby()"));
  await run("worldEdit.undo()");
  await run('testStroke("block",testChannel,4,0)');
  assert.ok(run("floor(64,32,false,0)===.5 && voxels.stack(64,32)==='400001'"));
  assert.ok(run("!valid(64,32,true,-1)"), "a boat cannot pass through a post");
  await run('testStroke("block",testChannel,2,1)');
  assert.ok(run("!valid(64,32,false,0) && floor(64,32)===3"));
  await run('testStroke("block",testChannel,0,0)');
  assert.equal(run("voxels.stack(64,32)"), "020001");
  await run("worldEdit.undo()");
  assert.equal(run("voxels.stack(64,32)"), "420001");
  await run("worldEdit.undo()");
  await run("worldEdit.undo()");
  assert.ok(run("voxels.count===3 && valid(64,32,true,-1)"));
  await assert.rejects(run('testStroke("fill",testChannel)'), /blocks/);
  await assert.rejects(run('testStroke("water",[[0,0]])'), /bridges/);
  assert.equal(
    run(`(()=>{
    const instances=()=>scene.children.filter(m=>m.name==="Building blocks").reduce((n,m)=>n+m.count,0);
    voxels.focus(64,32);
    const before=instances();
    voxels.slice(3);voxels.focus(64,32);
    const cut=instances();
    voxels.slice(null);voxels.focus(-96,32);
    const away=instances();
    voxels.focus(64,32);
    return [before,cut,away,instances()].join();
  })()`),
    "3,0,0,3",
  );
  for (let i = 0; i < 3; i++) await run("worldEdit.undo()");
  assert.ok(
    run(
      "voxels.count===0 && ground(64,32)<0 && !Object.keys(valleyPlots.state().cells).length",
    ),
  );
});

test("landscape edits, landmark clearings, interactions and reversible native trees", async (t) => {
  const { run, step, click } = game(t);
  step("activities.main()");
  click("Shape the valley");
  step();
  assert.ok(run("valleyEditor.active"));
  assert.ok(run("worldPlan.kinds.every(k=>worldEdit.kinds[k]?.placeable)"));
  assert.ok(
    run(`worldPlan.kinds.every(kind=>[0,1,2,3].every(turn=>{
    const tiles=valleyPlots.footprint("new",{kind,x:2,z:-3,turn});
    const {w,d}=worldEdit.kinds[kind];
    return tiles.length===w*d && tiles.every(t=>Number.isInteger(t.x)&&Number.isInteger(t.z));
  }))`),
    "Every rotation occupies whole squares",
  );

  run(
    "const editPiece=(id,p)=>worldEdit.commit({...valleyPlots.get(id),id,...p})",
  );
  for (const id of ["house", "lighthouse", "post", "garden"]) {
    run('worldEdit.jump("' + id + '")');
    const before = run("valleyPlots.state().revision");
    const draft = run(
      'worldEdit.findSpace({...valleyPlots.get("' +
        id +
        '"),id:"' +
        id +
        '",turn:1})',
    );
    assert.ok(draft, "missing clearing for " + id);
    assert.equal(run("valleyPlots.state().revision"), before);
    await run(
      'editPiece("' + id + '",{...' + JSON.stringify(draft) + ",turn:1})",
    );
    step();
    assert.equal(run('valleyPlots.get("' + id + '").turn'), 1);
    await run("worldEdit.undo()");
    assert.ok(run('landmarks.isOriginal("' + id + '")'));
  }
  await run('worldEdit.commit({tool:"raise",cells:[[-5,18]]})');
  await run('editPiece("tree330713489",{x:-5,z:18,turn:1})');
  await run('worldEdit.commit({kind:"picnic",x:-3,z:19,turn:0})');
  step("valleyEditor.close();place(-3,19)");
  assert.equal(run("life.nearest()?.id"), "outdoor");
  step("life.use(life.nearest())");
  assert.equal(run("life.pose"), "picnic");
  await run("worldEdit.undo()");
  assert.equal(run("life.pose"), "");
  await run("worldEdit.undo()");
  await run("worldEdit.undo()");
  assert.ok(
    run(
      "!Object.keys(valleyPlots.state().objects).length && !Object.keys(valleyPlots.state().cells).length",
    ),
  );
  await assert.rejects(
    run('editPiece("house",{remove:true})'),
    /Keep this piece/,
  );
  await assert.rejects(
    run('worldEdit.commit({tool:"raise",cells:[[0,0]]})'),
    /bridge|water/i,
  );
  await run('worldEdit.commit({kind:"bench",x:-76,z:-58})');
  assert.equal(run("valid(-76,-58)"), false);
  step("life.reset()");
  assert.ok(
    run(
      "!worldEdit.canUndo && !valleyPlots.extras.length && !valleyPlots.state().revision",
    ),
  );
  assert.ok(run("valid(-76,-58)"));
});
