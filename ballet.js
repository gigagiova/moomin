// One deliberate movement per tap. A dancer can line up one next step,
// including repeating a turn. Only the current step is sent to friends.
const ballet = (() => {
  const panel = $("#ballet"),
    strip = $("#ballet-steps"),
    status = $("#ballet-status");
  const steps = [
    [
      "Plié",
      1.85,
      "M20 11V21 M6 13Q13 19 20 13Q27 19 34 13 M18 22L10 26L16 34L12 35 M22 22L30 26L24 34L28 35",
      20,
      7,
    ],
    [
      "Pirouette",
      2.08,
      "M20 12V21 L20 34L23 35 M20 14Q6 10 17 2 M20 14Q34 10 23 2 M21 22L29 25L21 29 M10 19Q1 23 12 26 M30 19Q38 22 32 24",
      20,
      8,
    ],
    [
      "Arabesque",
      2.55,
      "M24 13L16 22L15 34L12 35 M24 13L34 7L37 7 M22 15L13 12L9 13 M17 22L5 17L2 17",
      27,
      10,
    ],
    [
      "Little jump",
      1.52,
      "M20 11V20 M20 14Q10 14 7 4 M20 14Q30 14 33 4 M18 21L8 29L4 29 M22 21L32 29L36 29",
      20,
      7,
    ],
    [
      "Révérence",
      2.38,
      "M16 14L21 22L19 34L16 35 M18 16L10 21L5 19 M18 16L27 17L33 13 M22 22L25 29L32 34",
      13,
      11,
    ],
  ];
  let current = null,
    next = -1,
    serial = 0;
  const buttons = [];
  const now = () => performance.now() * 0.001;
  function paint() {
    for (let i = 0; i < steps.length; i++) {
      buttons[i].setAttribute(
        "aria-pressed",
        current?.id === i ? "true" : "false",
      );
      buttons[i].classList.toggle("next", next === i);
    }
    status.textContent = current
      ? steps[current.id][0] + (next >= 0 ? ", then " + steps[next][0] : "")
      : "Choose a ballet move";
  }
  function controls() {
    for (const [i, [name, , path, x, y]] of steps.entries()) {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-keyshortcuts", String(i + 1));
      b.innerHTML =
        '<svg viewBox="0 0 40 38" aria-hidden="true"><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="3.3" /><path d="' +
        path +
        '"/><path class="tutu" d="M' +
        (i === 2 ? 14 : 18) +
        ' 17 l-6 6 q8 3 16 0 l-6 -6 z"/></svg><span>' +
        name +
        "</span>";
      b.onclick = () => life.danceStep(i);
      strip.append(b);
      buttons.push(b);
    }
    const done = document.createElement("button");
    done.type = "button";
    done.setAttribute("aria-keyshortcuts", "Escape");
    done.innerHTML =
      '<svg viewBox="0 0 40 38" aria-hidden="true"><path d="M9 19L17 27L32 10"/></svg>Done';
    done.onclick = () => life.stop();
    strip.append(done);
  }
  function mark() {
    // Prefer opposite sides even if both players jump here simultaneously.
    const { x, z } = balletSite,
      side = hosting ? -1 : 1;
    for (const [u, v] of [
      [0.64, 0],
      [-0.64, 0],
      [0, -1.03],
      [1.73, -0.39],
      [-1.73, -0.39],
      [0, 1.02],
      [1.68, 0.78],
      [-1.68, 0.78],
    ]) {
      const px = x + u * side,
        pz = z + v;
      if (
        valid(px, pz) &&
        ![...guests.values()].some(
          ({ state: s }) => s && !s.h?.room && hypot(s.x - px, s.z - pz) < 0.86,
        )
      )
        return { x: px, z: pz };
    }
    return { x, z };
  }
  let lamp;
  function onStage(p) {
    return !life.room && balletSite.covers(p.x, p.z);
  }
  function open() {
    resetInput();
    if (!buttons.length) controls();
    if (onStage(me.root.position)) {
      yaw = 0;
      pitch = view.pitch;
      zoom = view.distance;
      // Use the handheld lantern's light as the stage wash. The rig puts
      // the lantern away during a dance, leaving its light available.
      lamp = {
        object: me.light,
        parent: me.light.parent,
        distance: me.light.distance,
      };
      scene.add(me.light);
      me.light.position.set(
        balletSite.x,
        balletSite.y + 2.35,
        balletSite.z + 1.23,
      );
      me.light.distance = 5.9;
    }
    me.root.rotation.y = (life.room ? 0 : yaw) + PI;
    panel.hidden = false;
    document.body.classList.add("dancing");
    paint();
  }
  function close() {
    if (lamp) {
      lamp.parent.add(lamp.object);
      lamp.object.position.set(0, 0, 0);
      lamp.object.distance = lamp.distance;
      lamp.object.intensity = 0;
      lamp = null;
    }
    current = null;
    next = -1;
    panel.hidden = true;
    document.body.classList.remove("dancing");
  }
  function begin(id, t) {
    current = { id, serial: ++serial, start: t, duration: steps[id][1] };
    next = -1;
    paint();
    return true;
  }
  function choose(id) {
    if (!Number.isInteger(id) || !steps[id]) return false;
    const t = now();
    if (!current || t >= current.start + current.duration) return begin(id, t);
    next = next === id ? -1 : id;
    paint();
    return false;
  }
  function tick(t) {
    if (!current || t < current.start + current.duration) return false;
    if (next >= 0) return begin(next, t);
    current = null;
    paint();
    return true;
  }
  // An age, not a wall clock, lets a newly arrived friend join mid-step.
  // Hold the original estimate through idle heartbeats so a turn never
  // rewinds because a later packet took a little longer.
  function packet() {
    if (!current) return {};
    const age = clamp(Math.round(1000 * (now() - current.start)), 0, 3000);
    return { ballet: [current.id, current.serial, age] };
  }
  function validStep(d) {
    return (
      Array.isArray(d) &&
      d.length === 3 &&
      Number.isInteger(d[0]) &&
      d[0] >= 0 &&
      d[0] < steps.length &&
      Number.isSafeInteger(d[1]) &&
      d[1] > 0 &&
      Number.isInteger(d[2]) &&
      d[2] >= 0 &&
      d[2] <= 3000
    );
  }
  function receive(old, d) {
    if (!d) return null;
    const [id, serial, age] = d;
    if (old?.serial === serial && old.id === id) return old;
    return { id, serial, start: now() - age * 0.001, duration: steps[id][1] };
  }
  function frame(p) {
    const { x, y, z } = balletSite;
    const portrait = smooth((1.22 - camera.aspect) / 0.71);
    const reach = zoom * (1.24 - 0.08 * portrait);
    const a = clamp(pitch + 0.082, 0.04, 0.96);
    // Keep both centre marks in view. Follow a dancer who approaches from
    // the path, and retain orbit and pinch for close-ups.
    const side = p.x - x;
    const low =
      viewport.height < 440 ||
      (document.body.classList.contains("talking") && viewport.height < 530);
    target.set(
      x + Math.sign(side) * max(0, abs(side) - 0.66),
      y + (low ? 0.39 : 0.72) - 0.22 * portrait,
      z + (p.z - z) * 0.72,
    );
    camera.position.set(
      target.x + reach * sin(yaw) * cos(a),
      target.y + reach * sin(a),
      target.z + reach * cos(yaw) * cos(a),
    );
    camera.lookAt(target);
    return camera.position.distanceTo(p);
  }
  // Reuse the valley's soft star texture. All the fireflies and sparks
  // share one small dynamic buffer, asleep during the day or across town.
  let motes;
  const capacity = 160;
  function makeMotes() {
    const g = new T.BufferGeometry();
    for (const name of ["position", "color"])
      g.setAttribute(
        name,
        new T.BufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
          T.DynamicDrawUsage,
        ),
      );
    const m = new T.PointsMaterial({
      map: starMat.map,
      size: 0.124,
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    const points = new T.Points(g, m);
    points.frustumCulled = false;
    scene.add(points);
    return points;
  }
  function lights(t, night) {
    if (lamp) lamp.object.intensity = night * 3.4;
    const { x, y, z } = balletSite;
    if (
      life.room ||
      night < 0.08 ||
      !balletSite.covers(me.root.position.x, me.root.position.z, 16)
    ) {
      if (motes) motes.visible = false;
      return;
    }
    motes ??= makeMotes();
    motes.visible = true;
    const { position, color } = motes.geometry.attributes;
    let k = 0;
    function glow(u, h, v, l) {
      // The forward rim can pass between the camera and a dancer on a
      // phone. Fade nearby specks before perspective turns them into discs.
      const eye = camera.position;
      const d2 = (u - eye.x) ** 2 + (h - eye.y) ** 2 + (v - eye.z) ** 2;
      l *= smooth((d2 - 1.42) / 4.5);
      position.setXYZ(k, u, h, v);
      color.setXYZ(k++, l * night * 2.15, l * night * 1.17, l * night * 0.31);
    }
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4 + 0.22 * sin(t * 0.71 + i),
        r = 2.82 + 0.44 * cos(t * 0.62 + i);
      glow(
        x + r * cos(a),
        y + 0.79 + 0.59 * sin(5 * i + t * 0.82),
        z + r * sin(a),
        0.54 + 0.43 * sin(t * 2.04 + 4 * i),
      );
    }
    function shimmer(player, step) {
      if (!step || !player.root.visible || k + 16 > capacity) return;
      const p = player.root.position;
      if (!balletSite.covers(p.x, p.z)) return;
      const u = clamp((t - step.start) / step.duration, 0, 1);
      if (u === 1) return;
      for (let i = 0; i < 16; i++) {
        const toe = player.soles[i % 2];
        const f = (2.8 * u + 0.381966 * i) % 1,
          a = 13.7 * u + 2.4 * i;
        const r = 0.068 + f * 0.41;
        glow(
          toe.x + r * cos(a),
          toe.y + f * f * 0.38,
          toe.z + r * sin(a),
          sin(PI * f) * sin(PI * u) * 1.57,
        );
      }
    }
    shimmer(me, current);
    for (const g of guests.values()) shimmer(g.model, g.dance);
    motes.geometry.setDrawRange(0, k);
    position.needsUpdate = color.needsUpdate = true;
  }
  return {
    open,
    close,
    choose,
    frame,
    lights,
    mark,
    tick,
    packet,
    receive,
    valid: validStep,
    get current() {
      return current;
    },
  };
})();
