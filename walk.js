let me = walker(true),
  partner = walker(false),
  other = null,
  offset = 0,
  yaw = 0,
  pitch = 0.115,
  zoom = 5.08;
place(-0.85, 13.8);
partner.root.visible = false;
function place(x, z) {
  me.root.position.set(x, floor(x, z), z);
}
function valid(x, z) {
  return (
    abs(z) < 35 &&
    x > -32 &&
    x < shore(z) - 4 &&
    floor(x, z) > 0.16 &&
    !(
      abs(along(x, z)) < 5.4 &&
      abs(across(x, z)) > 1.19 &&
      abs(across(x, z)) < 1.98
    ) &&
    !obstacles.some(([a, b, r]) => hypot(a - x, b - z) < r)
  );
}
const keys = new Set(),
  entrance = $("#entrance"),
  canvas = renderer.domElement;
let hintsTimer;
function showHints() {
  document.body.classList.remove("walking");
  clearTimeout(hintsTimer);
  hintsTimer = setTimeout(() => {
    document.body.classList.add("walking");
    hintsTimer = null;
  }, 6000);
}
onkeydown = (e) => {
  if (entrance.hidden && !$("dialog").open) {
    keys.add(e.code);
    if (e.code === "KeyH" && !e.repeat) {
      clearTimeout(hintsTimer);
      hintsTimer = null;
      document.body.classList.toggle("walking");
    }
  }
};
onkeyup = (e) => keys.delete(e.code);
onblur = () => keys.clear();
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) {
    yaw -= e.movementX * 0.006;
    pitch = clamp(pitch + e.movementY * 0.005, -0.05, 1.12);
  }
};
canvas.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.005, 2.7, 10));
let toastTimer;
function notify(msg) {
  clearTimeout(toastTimer);
  $("aside").hidden = false;
  $("aside").textContent = msg;
  toastTimer = setTimeout(() => ($("aside").hidden = true), 4200);
}
const start = Date.now(),
  cycle = () => ((Date.now() - start) / 1000 + offset + 370) / 1800;
$("#time").onclick = () => {
  offset += 900;
};
const starMat = new T.PointsMaterial({
    color: 0xffffff,
    size: 0.34,
    transparent: true,
    fog: false,
  }),
  fireMat = new T.PointsMaterial({
    color: 0xffea65,
    size: 0.072,
    transparent: true,
  });
function dots(n, mat, stars) {
  let arr = [];
  for (let i = 0; i < n; i++) {
    let x = rand() * 50 - 25,
      z = rand() * 60 - 30;
    if (stars)
      arr.push(
        ...vec(x, rand() * 25, z)
          .normalize()
          .multiplyScalar(145)
          .toArray(),
      );
    else arr.push(x, ground(x, z) + rand() * 2 + 0.32, z);
  }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(arr, 3));
  let o = new T.Points(g, mat);
  scene.add(o);
  return o;
}
const fl = document.createElement("canvas");
fl.width = fl.height = 64;
const fc = fl.getContext("2d"),
  grad = fc.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, "#fff");
grad.addColorStop(0.14, "#ffffffe0");
grad.addColorStop(0.39, "#ffffff40");
grad.addColorStop(1, "#ffffff00");
fc.fillStyle = grad;
fc.fillRect(0, 0, 64, 64);
fireMat.map = new T.CanvasTexture(fl);
fireMat.depthWrite = false;
fireMat.size = 0.185;
fireMat.onBeforeCompile = (shader) => {
  shader.uniforms.seconds = clockTime;
  shader.vertexShader =
    "uniform float seconds;\n" +
    shader.vertexShader
      .replace(
        "#include <begin_vertex>",
        `
  #include <begin_vertex>
  float a=seconds*.65+position.z*7.8+position.x*11.;
  transformed+=vec3(sin(a),.44*cos(a*1.7),cos(a))*.53;
  `,
      )
      .replace(
        "gl_PointSize = size;",
        "gl_PointSize = size*(.68+.37*sin(2.34*a));",
      );
};
fireMat.blending = T.AdditiveBlending;
starMat.map = new T.CanvasTexture(fl);
starMat.depthWrite = false;
starMat.size = 0.68;
let stars = dots(2700, starMat, true),
  flies = dots(620, fireMat, false);
function daylight(t) {
  let a = sin(cycle() * tau),
    night = 1 - smooth((a + 0.28) / 0.56),
    dusk = max(0, 1 - abs(a) * 3);
  clockTime.value = t;
  darkness.value = night;
  twilight.value = dusk;
  scene.fog.color
    .set(0x9ec5fa)
    .lerp(rgb(0x34407c), night)
    .lerp(rgb(0xffaa87), dusk);
  sun.color.set(0xffebc3).lerp(rgb(0xb2caff), night).lerp(rgb(0xff9b54), dusk);
  ambient.color.set(0xd4e8ff).lerp(rgb(0x7d93da), night);
  ambient.groundColor.set(0xffc49d).lerp(rgb(0x694e89), night);
  sun.intensity = 3.55 - night * 2.19;
  ambient.intensity = 1.13 - night * 0.58;
  bounce.intensity = 0.63 - night * 0.34;
  bounce.color.set(0xfff9f1).lerp(rgb(0x96bdff), night);
  starMat.opacity = night;
  fireMat.opacity = night * (0.82 + 0.18 * sin(3 * t));
  flies.position.set(0.54 * sin(t * 0.4), 0.23 * sin(t), 0.4 * cos(t * 0.57));
  glow.color.set(0xffefba).lerp(rgb(0xffb83d), night);
  windows.color
    .set(0xa6c6d6)
    .lerp(rgb(0xff9a41), night)
    .multiplyScalar(0.69 + night * 1.18);
  glow.color.multiplyScalar(1 + night * 2);
  beacon.color.set(0xffe093).multiplyScalar(1 + night * 6);
  sweepLight.rotation.y = 0.5 + 0.76 * sin(t * 0.4);
  document.body.classList.toggle("evening", night > 0.5);
  return night;
}

// Keep the shadow map lined up with the ground as the camera travels.
// The light rolls around behind the trees at dusk to give a moonlit rim.
const rays = vec(),
  lightRight = vec(),
  lightUp = vec(),
  up = vec(0, 1, 0);
function trackSun(p, night) {
  rays.set(
    34 - 23 * night,
    30 - 8 * night - 10 * twilight.value,
    -12 - 24 * night,
  );
  lightRight.crossVectors(up, rays).normalize();
  lightUp.crossVectors(rays, lightRight).normalize();
  const cell = (2 * sun.shadow.camera.right) / sun.shadow.mapSize.x;
  sun.target.position.copy(p);
  for (const axis of [lightRight, lightUp]) {
    const alongAxis = p.dot(axis);
    sun.target.position.addScaledVector(
      axis,
      Math.round(alongAxis / cell) * cell - alongAxis,
    );
  }
  sun.position.copy(sun.target.position).add(rays);
}
// Slide along the angled rail when walking straight across the bridge.
// Projecting the step onto the deck also keeps both feet at plank height.
function advance(p, step) {
  let x = p.x,
    z = p.z;
  const next = p.clone().add(step);
  if (abs(along(next.x, next.z)) < 5.4 && abs(across(x, z)) < 1.38) {
    const shift =
      clamp(across(next.x, next.z), -1.11, 1.11) - across(next.x, next.z);
    next.x += shift / Math.sqrt(1.09);
    next.z += (0.3 * shift) / Math.sqrt(1.09);
  }
  if (valid(next.x, next.z)) return next;
  if (valid(next.x, z)) x = next.x;
  if (valid(x, next.z)) z = next.z;
  return vec(x, p.y, z);
}
let previousDistance = zoom,
  framing,
  lift = 0;
function follow(p, dt) {
  // Place the path in the open part of the frame. Ease toward a portrait
  // composition when the two get close, on either side of one another.
  const room = clamp((zoom - 3) * 0.55, 0, 1.14) * min(1, camera.aspect * 0.72);
  const dx = sin(yaw) * cos(pitch),
    dz = cos(yaw) * cos(pitch);
  const rightX = cos(yaw),
    rightZ = -sin(yaw);
  let bias = room,
    blend = 0,
    watchBoth = false;
  if (other) {
    const buddy = partner.root.position;
    const x = buddy.x - p.x,
      z = buddy.z - p.z;
    blend = smooth((3.72 - hypot(x, z)) / 1.76);
    watchBoth = blend > 0.6;
    bias +=
      blend * (clamp((x * rightX + z * rightZ) * 0.5, -1.23, 1.23) - bias);
  }
  // Check the whole sight line to each nearby face against tree trunks
  // and walls. First try moving to the other shoulder, then pull in.
  function probe(origin, offset) {
    const u = p.x + zoom * dx + rightX * offset - origin.x;
    const v = p.z + zoom * dz + rightZ * offset - origin.z;
    const lengthSq = u * u + v * v;
    if (lengthSq < 0.0001) return zoom;
    let limit = 1;
    for (const [a, b, r] of obstacles) {
      const x = a - origin.x,
        z = b - origin.z;
      const t = (x * u + z * v) / lengthSq;
      if (t < 0) continue;
      const radius = r - 0.055;
      const disc = radius * radius - ((x - u * t) ** 2 + (z - v * t) ** 2);
      if (disc > 0) limit = min(limit, t - Math.sqrt(disc / lengthSq));
    }
    return max(0.72, limit * zoom);
  }
  let best = bias,
    score = -Infinity;
  for (const candidate of [bias, 0, -0.8, 0.8, -1.34, 1.34]) {
    const distance = probe(p, candidate);
    const partnerLoss = watchBoth
      ? zoom - probe(partner.root.position, candidate)
      : 0;
    const value = distance - 0.51 * partnerLoss - 0.39 * abs(candidate - bias);
    if (value > score) {
      best = candidate;
      score = value;
    }
    if (value === zoom) break;
  }
  if (framing === undefined) framing = best;
  framing += (best - framing) * (1 - Math.exp(-dt * 5.8));
  const distance = min(probe(p, framing), previousDistance + dt * 6.4);
  // Keep the frame clear of the ears when zooming in on a nearby partner.
  const focusY = p.y + 1.51 + blend * clamp(1.34 - zoom * 0.24, 0, 0.68);
  previousDistance = distance;
  const side = framing * smooth((distance - 1.48) / 3.18);
  target.set(p.x + rightX * side, focusY, p.z + rightZ * side);
  // Lift the lens over the uphill side of a riverbank or a meadow full of
  // tall flowers. Relax back down once past the crest, without a sudden zoom.
  let clearance = max(0, 2.4 - distance);
  for (let i = 3; i <= 10; i++) {
    const f = i * 0.1;
    const x = p.x + (rightX * side + dx * distance) * f;
    const z = p.z + (rightZ * side + dz * distance) * f;
    const height = ground(x, z) + 0.94 + 0.5 * smooth(f);
    clearance = max(clearance, (height - focusY) / f - sin(pitch) * distance);
  }
  lift = max(clearance, lift - dt * 3.1);
  camera.position.set(
    target.x + dx * distance,
    focusY + sin(pitch) * distance + lift,
    target.z + dz * distance,
  );
  camera.lookAt(target);
  return camera.position.distanceTo(target);
}

let last = performance.now(),
  sendState = () => {},
  target = vec();
function frame(now) {
  if (!entrance.hidden) {
    last = now;
    requestAnimationFrame(frame);
    return;
  }
  adaptResolution(now - last);
  const dt = min(0.08, (now - last) / 1000),
    t = now * 0.001;
  last = now;
  let night = daylight(t);
  const down = (k) => (keys.has(k) ? 1 : 0);
  yaw += (down("ArrowLeft") - down("ArrowRight")) * dt * 2;
  let move = vec(
    down("KeyD") - down("KeyA"),
    0,
    down("KeyS") - down("KeyW") + down("ArrowDown") - down("ArrowUp"),
  )
    .normalize()
    .applyAxisAngle(vec(0, 1, 0), yaw);
  let p = me.root.position,
    v = move.length() * (down("ShiftLeft") ? 6 : 3);
  if (v) {
    const next = advance(p, move.clone().multiplyScalar(v * dt));
    const dx = next.x - p.x,
      dz = next.z - p.z;
    if (hypot(dx, dz) < 1e-5) v = 0;
    place(next.x, next.z);
    let a =
      (v ? Math.atan2(-dx, -dz) : me.root.rotation.y) - me.root.rotation.y;
    if (hintsTimer) {
      document.body.classList.add("walking");
      clearTimeout(hintsTimer);
      hintsTimer = null;
    }
    me.root.rotation.y += Math.atan2(sin(a), cos(a)) * min(1, dt * 14);
  }
  sendState(now, p, me.root.rotation.y, v);
  if (other) {
    let { x, z, r } = other,
      k = 1 - Math.exp(-dt * 13),
      a = r - partner.root.rotation.y;
    partner.root.position.lerp(vec(x, floor(x, z), z), k);
    partner.root.rotation.y += k * Math.atan2(sin(a), cos(a));
  }
  const distance = follow(p, dt);
  if (other) partner.move(other.s, dt, night, t, p);
  me.move(v, dt, night, t, other && partner.root.position);
  contact[0].value.copy(p);
  contact[1].value.copy(partner.root.position);
  if (!other) contact[1].value.set(300, 300, 300);
  for (let i = 0; i < 2; i++) {
    footfalls.value[i].copy(me.soles[i]);
    footfalls.value[i + 2].copy(other ? partner.soles[i] : contact[1].value);
  }
  sky.position.copy(camera.position);
  stars.position.copy(camera.position);
  trackSun(p, night);
  cullMeadow(camera.position);
  pollinate(t, night, camera.position);
  shoot(scene, distance, night);
  if (other) updatePresence();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
