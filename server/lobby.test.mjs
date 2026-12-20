// DOM-level integration tests. No real devices, media permissions, PeerJS
// signaling, browser automation or external push service are needed here.
import { JSDOM } from "jsdom";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import vm from "node:vm";
import { api } from "./valleys.mjs";
import { localEnv } from "./local.mjs";

const file = (name) =>
  readFileSync((existsSync("dist/index.html") ? "dist/" : "") + name, "utf8");
const noop = () => {};
const peers = new Map();
class Peer extends EventEmitter {
  constructor(id) {
    super();
    this.id = id;
    peers.set(id, this);
    queueMicrotask(() => this.emit("open"));
  }
  destroy() {
    peers.delete(this.id);
  }
  connect(id) {
    const c = new EventEmitter(),
      h = new EventEmitter();
    Object.assign(c, {
      peer: id,
      open: true,
      send: (d) => queueMicrotask(() => h.emit("data", d)),
      close: noop,
    });
    Object.assign(h, {
      peer: this.id,
      open: true,
      send: (d) => queueMicrotask(() => c.emit("data", d)),
      close: noop,
    });
    queueMicrotask(() => {
      peers.get(id).emit("connection", h);
      h.emit("open");
      c.emit("open");
    });
    return c;
  }
}
async function wait(condition, detail) {
  for (let n = 0; n < 200; n++) {
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  throw new Error("Missing " + detail);
}
function phone(
  t,
  env,
  { url = "https://valley.test/", storage = {}, arrival, hosted = true } = {},
) {
  const dom = new JSDOM(file("index.html"), {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true,
  });
  const w = dom.window;
  const $ = (s) => w.document.querySelector(s);
  if (hosted) w.document.documentElement.setAttribute("data-valleys", "");
  t.after(async () => {
    await new Promise((resolve) => setTimeout(resolve, 35));
    w.close();
  });
  for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
  const errors = [];
  w.addEventListener("error", (event) => errors.push(event.error));
  const model = (mamma) => ({
    mamma,
    root: { rotation: {}, visible: false },
    light: {},
  });
  const cache = {
    match: async () => (arrival ? Response.json(arrival) : undefined),
    delete: async () => {
      arrival = null;
      return true;
    },
  };
  let clipboard,
    media = 0;
  Object.defineProperty(w.navigator, "clipboard", {
    value: {
      writeText: async (value) => {
        clipboard = value;
      },
    },
  });
  Object.assign(w, {
    $,
    AbortController,
    isSecureContext: true,
    matchMedia: () => ({ matches: false }),
    caches: { open: async () => cache },
    fetch: async (path, init) =>
      api(new Request(new URL(path, url), init), env, { waitUntil: noop }),
    me: model(true),
    partner: model(false),
    entrance: $("#entrance"),
    guests: new Map(),
    start: Date.now(),
    Peer,
    view: { distance: 4, pitch: 0.1 },
    resetInput: noop,
    restoreGameOrigin: noop,
    resize: noop,
    showHints: noop,
    setupAudio: noop,
    valleySounds: { enable: noop, chime: noop, reset: noop },
    notify: noop,
    mic: $("#mic"),
    cam: $("#cam"),
    place: noop,
    badge: $("#badge"),
    walker: model,
    presence: () => ({
      partnerName: w.document.createElement("bdi"),
      fitVideo: noop,
      start: noop,
      destroy: noop,
    }),
    lilies: { snapshot: () => [], receive: noop, reset: noop },
    wildlife: { reset: noop },
    resetPresence: noop,
    stopSharing: noop,
    requestMedia: () => media++,
    sharingControls: noop,
    toastTimer: null,
  });
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  for (const script of ["home.js", "valleys.js", "diary.js", "together.js"])
    vm.runInContext(file(script), dom.getInternalVMContext(), {
      filename: script,
    });
  t.after(() => assert.deepEqual(errors, []));
  return {
    $,
    w,
    run: (s) => vm.runInContext(s, dom.getInternalVMContext()),
    media: () => media,
    clipboard: () => clipboard,
    profile(name, role) {
      $("#" + role).click();
      $("#username").value = name;
      $("#enter").click();
    },
  };
}
test("create, copy a private link, paste it in the other installation and enter together", async (t) => {
  const env = localEnv();
  const a = phone(t, env),
    b = phone(t, env);
  a.profile("Moss", "pappa");
  assert(a.$("#entry").hidden);
  a.$("#v-create").click();
  a.$("#v-submit").click();
  await wait(() => a.$(".v-invite") && !a.$("#v-sheet").open, "new valley");
  a.$(".v-invite").click();
  await wait(() => !a.$("#v-submit").disabled, "invite");
  a.$("#v-submit").click();
  await wait(() => a.clipboard(), "copied invitation");
  assert.match(a.clipboard(), /#valley=[a-f0-9]{64}$/);
  b.profile("Lily", "mamma");
  b.$("#v-paste").click();
  b.$("#v-value").value = a.clipboard();
  b.$("#v-submit").click();
  await wait(() => b.$(".v-card") && !b.$("#v-sheet").open, "joined valley");
  assert(b.$(".v-invite").hidden);
  a.$(".v-card .primary").click();
  await wait(() => !a.$("#copy").disabled, "host");
  const storage = Object.fromEntries(Object.entries(b.w.localStorage));
  const guest = phone(t, env, { storage });
  await wait(() => guest.$(".v-active"), "live presence");
  assert.equal(guest.$(".v-card .primary").textContent, "Join @Moss");
  assert(guest.$("#game").hidden);
  guest.$(".v-card .primary").click();
  await wait(
    () => guest.w.guests.size === 1 && a.w.guests.size === 1,
    "two connected devices",
  );
  assert(guest.$("#copy").hidden);
  assert(!a.$("#status").textContent.includes("code"));
  assert.equal(guest.media(), 0);
  // Real diary and membership API, with data cues passing over fake PeerJS.
  for (const client of [a, guest]) client.run("diary.reset(activeValley)");
  await a.run('diary.set("rug",2)');
  await wait(() => guest.run("diary.decor.rug") === 2, "shared rug");
  await guest.run(
    'diary.save("write",{author:"Lily",kind:"letter",text:"Meet at the bridge",room:"",x:2,z:5})',
  );
  await wait(
    () => a.run("diary.unread()") === 1,
    "other phone sees new letter",
  );
  assert.equal(guest.run("diary.unread()"), 0);
  assert.equal(a.run("diary.items[0].text"), "Meet at the bridge");
  a.run("diary.markRead();diary.reset(activeValley)");
  await wait(() => a.run("diary.items.length") === 1, "reloaded letter");
  assert.equal(a.run("diary.unread()"), 0);
  guest.$("#leave").click();
  a.$("#leave").click();
  assert(!a.$("#valley-home").hidden);
  assert(!guest.$("#valley-home").hidden);
});
test("a cold notification tap joins without opening the microphone and an expired tap stays in the lobby", async (t) => {
  const env = localEnv();
  const key = "1".repeat(64),
    other = "2".repeat(64);
  const run = async (action, options) =>
    (
      await api(
        new Request("https://valley.test/api/valley/" + action, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key, ...options }),
        }),
        env,
        { waitUntil: noop },
      )
    ).json();
  const { id } = await run("create", { title: "Hills" });
  const link = await run("invite", { id });
  await run("accept", { key: other, ...link });
  const storage = (k, name, character) => ({
    "moomin-space.valley-key": k,
    "moomin-space.profile": JSON.stringify({
      username: name,
      character,
      media: true,
    }),
  });
  const host = phone(t, env, { storage: storage(key, "Moss", "pappa") });
  await wait(() => host.$(".v-card"), "host card");
  host.$(".v-card .primary").click();
  await wait(() => !host.$("#copy").disabled, "host online");
  const { visit } = env.DB.prepare("SELECT visit FROM valleys WHERE id=?")
    .bind(id)
    .first();
  const options = {
    storage: storage(other, "Lily", "mamma"),
    arrival: { id, visit, time: Date.now() },
  };
  const b = phone(t, env, options);
  await wait(() => b.w.guests.size === 1, "notification join");
  assert.equal(host.media(), 1);
  assert.equal(b.media(), 0);
  b.$("#leave").click();
  host.$("#leave").click();
  await wait(
    () =>
      !env.DB.prepare("SELECT visit FROM valleys WHERE id=?").bind(id).first()
        .visit,
    "release",
  );
  const late = phone(t, env, options);
  await wait(
    () => late.$("#v-message").textContent.includes("ended"),
    "stale alert",
  );
  assert(late.$("#game").hidden);
});
test("quick room links keep their original code and standalone files do not require the service", async (t) => {
  for (const hosted of [true, false]) {
    const p = phone(t, localEnv(), {
      hosted,
      url: "https://valley.test/#room=12345678901234567890",
    });
    assert.equal(p.$("#code").value, "12345678901234567890");
    assert(!p.$("#entry").hidden);
    assert(p.$("#valley-home").hidden);
    p.$("#code").value = "";
    p.profile("Guest", "mamma");
    await wait(() => !p.$("#copy").disabled, "room online");
    assert.match(p.$("#status").textContent, /room code is [a-f0-9]{20}/);
    p.$("#leave").click();
  }
});

test("service worker shows an arrival, wakes an existing window or launches with a single-use intent", async () => {
  const events = {},
    notifications = [],
    cache = new Map(),
    scope = "https://valley.test/";
  let opened, message;
  const self = {
    registration: {
      scope,
      showNotification: (title, params) =>
        notifications.push({ title, ...params }),
    },
    clients: {
      matchAll: async () => [],
      openWindow: async (url) => {
        opened = url;
      },
    },
    addEventListener: (name, fn) => {
      events[name] = fn;
    },
  };
  vm.runInNewContext(file("service-worker.js"), {
    self,
    Response,
    URL,
    caches: {
      open: async () => ({ put: async (k, v) => cache.set(k.href, v) }),
    },
  });
  let pending;
  const waitUntil = (p) => (pending = p);
  const arrival = {
    id: "a".repeat(32),
    visit: "1".repeat(32),
    title: "Our valley",
    username: "Moss",
  };
  events.push({ data: { json: () => arrival }, waitUntil });
  await pending;
  assert.equal(notifications[0].body, "@Moss is in Our valley. Tap to join!");
  assert.equal(cache.size, 0);
  const notification = { ...notifications[0], close: noop };
  events.notificationclick({ notification, waitUntil });
  await pending;
  assert.equal(opened, scope);
  const tap = await cache.get(scope + "arrival").json();
  assert.equal(tap.visit, arrival.visit);
  assert.equal(tap.id, arrival.id);
  assert(!("username" in tap));
  opened = null;
  self.clients.matchAll = async () => [
    { url: scope, focus: async () => {}, postMessage: (s) => (message = s) },
  ];
  events.notificationclick({ notification, waitUntil });
  await pending;
  assert.equal(opened, null);
  assert.equal(message, "valley-arrival");
  const testId = "c".repeat(32);
  events.push({ data: { json: () => ({ test: true, testId }) }, waitUntil });
  await pending;
  assert.equal(notifications[1].tag, "device-test");
  assert.equal(notifications[1].data, null);
  assert.equal(message.kind, "test-received");
  assert.equal(message.testId, testId);
  opened = null;
  events.notificationclick({
    notification: { ...notifications[1], close: noop },
    waitUntil,
  });
  await pending;
  assert.equal(opened, null);
});

test("the native prompt only fires on a membership gesture, no in-app switch, denial never blocks play", async (t) => {
  for (const answer of ["granted", "denied", "default"]) {
    const env = localEnv();
    const p = phone(t, env);
    let prompts = 0,
      subscriptions = 0;
    p.w.Notification = {
      permission: "default",
      requestPermission: async () => {
        prompts++;
        p.w.Notification.permission = answer;
        return answer;
      },
    };
    p.w.PushManager = class {};
    Object.defineProperty(p.w.navigator, "serviceWorker", {
      value: {
        ready: Promise.resolve({
          pushManager: {
            getSubscription: async () => null,
            subscribe: async (options) => {
              assert.equal(options.userVisibleOnly, true);
              assert.equal(options.applicationServerKey.byteLength, 65);
              subscriptions++;
              return {
                toJSON: () => ({
                  endpoint: "https://web.push.apple.com/unit-test",
                  keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
                }),
              };
            },
          },
        }),
      },
    });
    p.profile("Moss", "pappa");
    await wait(() => p.$(".v-new"), "empty list");
    assert.equal(p.$("#valley-home [role=switch]"), null);
    p.$("#v-create").click();
    assert.equal(prompts, 0);
    p.$("#v-submit").click();
    assert.equal(prompts, 1);
    await wait(
      () => p.$(".v-card") && !p.$("#v-sheet").open,
      "valley after prompt",
    );
    if (answer === "granted")
      await wait(
        () =>
          env.DB.prepare("SELECT device FROM subscriptions WHERE 1=?")
            .bind(1)
            .first(),
        "push subscription",
      );
    p.$(".v-card .primary").click();
    await wait(
      () => !p.$("#copy").disabled,
      "walk without notification requirement",
    );
    assert.equal(prompts, 1);
    assert.equal(subscriptions, answer === "granted" ? 1 : 0);
    p.$("#leave").click();
  }
});
