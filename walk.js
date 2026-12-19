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
  canvas = renderer.domElement;
let showHintsOnStart = true;
onkeydown = (e) => {
  if (!$("dialog").open) {
    keys.add(e.code);
    if (e.code === "KeyH" && !e.repeat) {
      showHintsOnStart = false;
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
  sun.color.set(0xffedc9).lerp(rgb(0x99bfff), night).lerp(rgb(0xff9f58), dusk);
  ambient.color.set(0xd3e6ff).lerp(rgb(0x829ee8), night);
  ambient.groundColor.set(0xffd5a5).lerp(rgb(0x61518f), night);
  sun.intensity = 3.47 - night * 2.43;
  ambient.intensity = 1.05 - night * 0.57;
  bounce.intensity = 0.56 - night * 0.26;
  bounce.color.set(0xfffaf0).lerp(rgb(0x89b3ff), night);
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
  const toggle = $("#time"),
    label = night > 0.5 ? "☀︎" : "☾";
  if (toggle.textContent !== label) toggle.textContent = label;
  return night;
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
let previousDistance = zoom;
function follow(p, dt) {
  // Ease sideways to frame the trail, pulling back to center in tight spaces.
  const bias = clamp((zoom - 3) * 0.55, 0, 1.14) * min(1, camera.aspect * 0.72);
  const dx = sin(yaw) * cos(pitch),
    dz = cos(yaw) * cos(pitch);
  const rightX = cos(yaw),
    rightZ = -sin(yaw);
  const focusY = p.y + 1.51;
  let distance = zoom,
    side = bias;
  function probe(offset) {
    for (let d = 0.46; d < zoom; d += 0.22) {
      const x = p.x + d * dx + rightX * offset * min(1, d / zoom);
      const z = p.z + d * dz + rightZ * offset * min(1, d / zoom);
      if (
        ground(x, z) + 0.32 > focusY + d * sin(pitch) ||
        obstacles.some(
          ([a, b, r]) =>
            abs(a - x) < r &&
            abs(b - z) < r &&
            (a - x) ** 2 + (b - z) ** 2 < (r - 0.09) ** 2,
        )
      )
        return max(0.72, d - 0.24);
    }
    return zoom;
  }
  distance = probe(side);
  if (distance < zoom) {
    const center = probe(0);
    if (center > distance + 0.5) {
      side = 0;
      distance = center;
    }
  }
  distance = min(distance, previousDistance + dt * 6.4);
  previousDistance = distance;
  side *= smooth((distance - 1.48) / 3.18);
  target.set(p.x + rightX * side, focusY, p.z + rightZ * side);
  camera.position.set(
    target.x + dx * distance,
    focusY + sin(pitch) * distance,
    target.z + dz * distance,
  );
  camera.lookAt(target);
  return distance;
}

let last = performance.now(),
  sendState = () => {},
  target = vec();
function frame(now) {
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
    if (showHintsOnStart) {
      document.body.classList.add("walking");
      showHintsOnStart = false;
    }
    me.root.rotation.y += Math.atan2(sin(a), cos(a)) * min(1, dt * 14);
  }
  sendState(now, p, me.root.rotation.y, v);
  if (other) {
    let { x, z, r, s } = other,
      k = 1 - Math.exp(-dt * 13),
      a = r - partner.root.rotation.y;
    partner.root.position.lerp(vec(x, floor(x, z), z), k);
    partner.root.rotation.y += k * Math.atan2(sin(a), cos(a));
    partner.move(s, dt, night, t, p);
  }
  me.move(v, dt, night, t, other && partner.root.position);
  const distance = follow(p, dt);
  contact[0].value.copy(p);
  contact[1].value.copy(partner.root.position);
  if (!other) contact[1].value.set(300, 300, 300);
  sky.position.copy(camera.position);
  stars.position.copy(camera.position);
  sun.position.copy(p).add(vec(36, 24, 6));
  sun.target.position.copy(p);
  cullMeadow(camera.position);
  shoot(scene, distance, night);
  requestAnimationFrame(frame);
}
$("#loading").remove();
requestAnimationFrame(frame);
