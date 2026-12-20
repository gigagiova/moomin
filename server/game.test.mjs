// Load the same classic scripts as the app and step real game frames. The
// DOM, canvas drawing, WebGL output and signaling are isolated test doubles.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import { JSDOM } from "jsdom";
import { EventEmitter } from "node:events";
const file = (name) =>
  readFileSync((existsSync("dist/index.html") ? "dist/" : "") + name, "utf8");
const noop = () => {};
function game(t) {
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
  for (const [, name] of file("start.js").matchAll(/^\s+"([a-z-]+)",$/gm))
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
  assert.equal($("#interact").textContent, "Accept hug");
  $("#interact").click();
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
