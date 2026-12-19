// Smooth asymmetric cross sections form the pear-shaped torso and long muzzle.
// Each control point is height, width, depth and forward displacement.
function sculpt(parent, mat, rows) {
  const curve = new T.CatmullRomCurve3(rows.map(([y, w, d]) => vec(w, y, d)));
  const spine = new T.CatmullRomCurve3(
    rows.map(([y, , , f = 0]) => vec(0, y, -f)),
  );
  const verts = [],
    indices = [],
    uv = [],
    N = 52,
    M = rows.length > 10 ? 94 : 26;
  for (let i = 0; i <= M; i++) {
    const t = i / M,
      { x: w, y, z: d } = curve.getPoint(t),
      z = spine.getPoint(t).z;
    for (let j = 0; j <= N; j++) {
      let a = (tau * j) / N;
      verts.push(sin(a) * w, y, cos(a) * d + z);
      uv.push(j / N, t);
      const k = i * (N + 1) + j;
      if (i < M && j < N)
        indices.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const normals = geo.attributes.normal;
  for (let i = 0; i <= M; i++) {
    let k = i * (N + 1),
      n = vec()
        .fromBufferAttribute(normals, k)
        .add(vec().fromBufferAttribute(normals, k + N))
        .normalize();
    normals.setXYZ(k, ...n.toArray());
    normals.setXYZ(k + N, ...n.toArray());
  }
  return mesh(parent, geo, mat, 0, 0, 0);
}
function walker(mamma) {
  const root = group(),
    body = group(root),
    head = group(body);
  const fur = new T.MeshPhysicalMaterial({
      color: 0xfff9ed,
      roughness: 0.9,
      sheen: 1,
      sheenColor: 0xffedce,
      sheenRoughness: 0.65,
    }),
    red = 0xc52c24,
    ink = 0x251e22;
  head.position.set(0, 1.31, -0.04);
  // One continuous surface from belly to crown, including the throat behind
  // the muzzle. Shift the upper vertices gradually as the character looks around.
  const skin = sculpt(body, fur, [
    [0.31, 0.002, 0.003],
    [0.34, 0.27, 0.25],
    [0.47, 0.405, 0.38],
    [0.73, 0.46, 0.445, 0.024],
    [0.99, 0.422, 0.39, 0.021],
    [1.21, 0.34, 0.306],
    [1.31, 0.26, 0.25],
    [1.39, 0.214, 0.22, 0.02],
    [1.435, 0.235, 0.355, 0.182],
    [1.51, 0.278, 0.427, 0.265],
    [1.63, 0.297, 0.449, 0.282],
    [1.755, 0.284, 0.414, 0.25],
    [1.862, 0.25, 0.334, 0.164],
    [1.955, 0.228, 0.273, 0.113],
    [2.068, 0.209, 0.211, 0.085],
    [2.157, 0.13, 0.144, 0.072],
    [2.196, 0.001, 0.001, 0.067],
  ]);
  // Soft contact shading under the chin, brim and apron.
  const occlusion = [];
  const profile = skin.geometry.attributes.position;
  for (let i = 0; i < profile.count; i++) {
    let y = profile.getY(i),
      z = profile.getZ(i);
    const fade = (a, b) => Math.exp(-(((y - a) / b) ** 2));
    const v =
      1 -
      0.29 * fade(1.34, 0.12) * smooth(-z * 5) -
      0.26 * fade(0.33, 0.17) -
      (mamma ? 0.14 * fade(0.8, 0.082) : 0.25 * fade(2.16, 0.11));
    occlusion.push(v, v * v ** 0.24, v * v ** 0.42);
  }
  skin.material = fur.clone();
  skin.material.vertexColors = true;
  skin.geometry.setAttribute(
    "color",
    new T.Float32BufferAttribute(occlusion, 3),
  );
  skin.geometry.computeBoundingSphere();
  const neck = skin.geometry.attributes.position;
  const neutral = neck.array.slice();
  function look(a) {
    head.rotation.y = a;
    for (let i = 0; i < neck.count; i++) {
      let k = i * 3,
        turn = a * smooth((neutral[k + 1] - 1.22) / 0.4);
      if (!turn) continue;
      let x = neutral[k],
        z = neutral[k + 2] + 0.04;
      neck.setX(i, x * cos(turn) + z * sin(turn));
      neck.setZ(i, z * cos(turn) - x * sin(turn) - 0.04);
    }
    neck.needsUpdate = true;
  }
  const legs = [],
    arms = [];
  for (let s of [-1, 1]) {
    const ear = group(head);
    ear.position.set(s * 0.135, 0.784, -0.01);
    ear.rotation.z = -s * 0.32;
    sculpt(ear, fur, [
      [0, 0.079, 0.053],
      [0.073, 0.078, 0.052],
      [0.165, 0.048, 0.03],
      [0.227, 0.002, 0.002],
    ]);
    sculpt(ear, 0xecd2be, [
      [0.048, 0.001, 0.001, 0.05],
      [0.093, 0.049, 0.015, 0.047],
      [0.159, 0.027, 0.014, 0.028],
      [0.196, 0.001, 0.001, 0.015],
    ]);
    const eye = ball(
      head,
      0xfffcf4,
      s * 0.111,
      0.634,
      -0.319,
      0.061,
      0.079,
      0.035,
    );
    eye.rotation.set(-0.42, -0.45 * s, 0);
    ball(
      head,
      mamma ? 0x345943 : 0x523a27,
      s * 0.113,
      0.638,
      -0.349,
      0.032,
      0.048,
      0.018,
    );
    ball(head, 0xffffff, s * 0.113 + 0.007, 0.658, -0.366, 0.008, 0.008, 0.005);
    ball(
      head,
      0x44332f,
      s * 0.109,
      0.735,
      -0.241,
      0.056,
      0.01,
      0.014,
    ).rotation.z = -s * 0.075;
    let leg = group(root);
    leg.position.set(s * 0.226, 0.48, 0);
    legs.push(leg);
    sculpt(leg, fur, [
      [-0.466, 0.087, 0.11, 0.016],
      [-0.387, 0.088, 0.09],
      [-0.2, 0.116, 0.118],
      [0, 0.164, 0.153],
      [0.12, 0.01, 0.01],
    ]);
    ball(leg, fur, 0, -0.441, -0.038, 0.106, 0.056, 0.148);
    let arm = group(body);
    arm.position.set(s * 0.31, 1.195, 0);
    arms.push(arm);
    arm.rotation.z = s * 0.48;
    sculpt(arm, fur, [
      [-0.459, 0.034, 0.045, 0.02],
      [-0.377, 0.08, 0.095, 0.01],
      [-0.236, 0.091, 0.101, -0.016],
      [-0.095, 0.109, 0.115],
      [0.033, 0.112, 0.115],
      [0.11, 0.001, 0.001],
    ]);
    ball(arm, fur, 0, -0.423, -0.025, 0.084, 0.126, 0.095);
    for (let i = -1; i <= 1; i++)
      ball(arm, fur, i * 0.041, -0.49, -0.035, 0.035, 0.064, 0.057);
    ball(arm, fur, -s * 0.047, -0.405, -0.091, 0.045, 0.069, 0.046);
  }
  if (mamma) {
    const cloth = document.createElement("canvas");
    cloth.width = 512;
    cloth.height = 4;
    const ctx = cloth.getContext("2d");
    ctx.fillStyle = "#ffedcd";
    ctx.fillRect(0, 0, 512, 4);
    ctx.fillStyle = "#c63020";
    for (let i = 0; i < 16; i++) ctx.fillRect(i * 32, 0, 15, 4);
    let map = new T.CanvasTexture(cloth);
    map.colorSpace = T.SRGBColorSpace;
    const skirt = sculpt(
      body,
      new T.MeshStandardMaterial({ map, side: T.DoubleSide }),
      [
        [0.198, 0.455, 0.453, 0.02],
        [0.51, 0.461, 0.46, 0.02],
        [0.72, 0.47, 0.461, 0.023],
        [0.838, 0.465, 0.445, 0.023],
      ],
    );
    const folds = skirt.geometry.attributes.position;
    for (let i = 0; i < folds.count; i++) {
      let x = folds.getX(i),
        z = folds.getZ(i),
        a = Math.atan2(x, z);
      let scale = 1 + 0.026 * (0.86 - folds.getY(i)) * cos(12 * a);
      folds.setXYZ(i, x * scale, folds.getY(i) + 0.004 * cos(a * 8), z * scale);
    }
    skirt.geometry.computeVertexNormals();
    for (let s of [-1, 1]) {
      ball(body, red, s * 0.078, 0.821, 0.444, 0.092, 0.054, 0.034).rotation.z =
        0.34 * s;
      box(body, red, s * 0.06, 0.737, 0.452, 0.044, 0.18, 0.022).rotation.z =
        0.44 * s;
    }
    ball(body, red, 0, 0.82, 0.473, 0.05, 0.05, 0.035);
  } else {
    const hat = group(head);
    hat.position.set(0, 0.847, -0.035);
    hat.rotation.x = 0.062;
    sculpt(hat, ink, [
      [-0.027, 0.001, 0.001],
      [-0.024, 0.306, 0.306],
      [0, 0.362, 0.362],
      [0.022, 0.345, 0.345],
      [0.027, 0.001, 0.001],
    ]);
    mesh(
      hat,
      new T.CylinderGeometry(0.266, 0.244, 0.382, 48),
      ink,
      0,
      0.198,
      0,
    );
    tube(hat, 0x41343d, 0, 0.068, 0, 0.255, 0.08);
  }
  const tail = group(body);
  tail.position.set(0, 0.48, mamma ? 0.465 : 0.323);
  mesh(
    tail,
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        vec(),
        vec(0.04, -0.083, 0.17),
        vec(0.122, -0.126, 0.31),
        vec(0.235, -0.115, 0.42),
      ]),
      16,
      0.018,
      8,
    ),
    fur,
    0,
    0,
    0,
  );
  ball(tail, fur, 0.257, -0.11, 0.447, 0.05, 0.05, 0.097).rotation.y = 0.8;
  const lamp = group(arms[1]);
  lamp.position.set(0.03, -0.657, -0.067);
  mesh(lamp, new T.TorusGeometry(0.081, 0.012, 8, 24), ink, 0, 0.162, 0);
  tube(lamp, glow, 0, 0, 0, 0.094, 0.21);
  for (let s of [-1, 1]) tube(lamp, ink, 0, 0.119 * s, 0, 0.115, 0.041);
  let light = new T.PointLight(0xffad48, 0, 4);
  lamp.add(light);
  let phase = 0;
  return {
    root,
    move(speed, dt, night, t) {
      phase += dt * speed * 3.2;
      let stride = sin(phase) * min(1, speed * 0.35);
      body.position.y = 0.008 * sin(t * 3) + 0.052 * abs(stride);
      body.rotation.z = 0.04 * stride;
      look(0.074 * sin(t * 1.6) + 0.032 * stride);
      tail.rotation.y = 0.35 * sin(t * 2.5) + stride * 0.38;
      legs.forEach((l, i) => {
        l.rotation.x = (i ? 1 : -1) * stride * 0.58;
        arms[i].rotation.x = -l.rotation.x * 0.74;
      });
      lamp.rotation.z = -0.48;
      lamp.rotation.x = -arms[1].rotation.x;
      lamp.visible = night > 0.28;
      light.intensity = night * 2.7;
    },
  };
}
let me = walker(true),
  partner = walker(false),
  other = null,
  offset = 0,
  yaw = 0,
  pitch = 0.208,
  zoom = 6.6;
me.root.position.set(0, 1.05, 15);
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
    !(abs(z) < 5.4 && abs(x) > 1.29 && abs(x) < 1.9) &&
    !obstacles.some(([a, b, r]) => hypot(a - x, b - z) < r)
  );
}
const keys = new Set(),
  canvas = renderer.domElement;
onkeydown = (e) => {
  if (!$("dialog").open) keys.add(e.code);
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
fireMat.size = 0.21;
fireMat.blending = T.AdditiveBlending;
let stars = dots(1700, starMat, true),
  flies = dots(800, fireMat, false);
function daylight(t) {
  let a = sin(cycle() * tau),
    night = 1 - smooth((a + 0.28) / 0.56),
    dusk = max(0, 1 - abs(a) * 3);
  const u = sky.material.uniforms;
  u.night.value = night;
  u.topColor.value.set(0x2989e4).lerp(rgb(0x091032), night);
  scene.fog.color
    .set(0xceefff)
    .lerp(rgb(0x394780), night)
    .lerp(rgb(0xffaa87), dusk);
  sun.color.set(0xfff1dc).lerp(rgb(0x99bfff), night).lerp(rgb(0xff9f58), dusk);
  ambient.color.set(0xfffaff).lerp(rgb(0x829ee8), night);
  ambient.groundColor.set(0xffe6d1).lerp(rgb(0x61518f), night);
  sun.intensity = 2.29 - night * 1.41;
  ambient.intensity = 1.19 - night * 0.6;
  bounce.intensity = 0.78 - night * 0.47;
  bounce.color.set(0xfffaf0).lerp(rgb(0x89b3ff), night);
  starMat.opacity = night;
  fireMat.opacity = night * (0.82 + 0.18 * sin(3 * t));
  flies.position.set(0.54 * sin(t * 0.4), 0.23 * sin(t), 0.4 * cos(t * 0.57));
  glow.color.set(0xffefba).lerp(rgb(0xffb83d), night);
  $("#time").textContent = night > 0.5 ? "☀" : "☾";
  return night;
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
    let { x, z } = p;
    if (valid(x + move.x * dt * v, z)) x += move.x * dt * v;
    if (valid(x, z + move.z * dt * v)) z += move.z * dt * v;
    place(x, z);
    let a = Math.atan2(-move.x, -move.z) - me.root.rotation.y;
    me.root.rotation.y += Math.atan2(sin(a), cos(a)) * min(1, dt * 14);
  }
  me.move(v, dt, night, t);
  sendState(now, p, me.root.rotation.y, v);
  if (other) {
    let { x, z, r, s } = other,
      k = 1 - Math.exp(-dt * 13),
      a = r - partner.root.rotation.y;
    partner.root.position.lerp(vec(x, floor(x, z), z), k);
    partner.root.rotation.y += k * Math.atan2(sin(a), cos(a));
    partner.move(s, dt, night, t);
  }
  target.copy(p);
  target.y += 1.29;
  let distance = zoom;
  for (let d = 0.4; d < zoom; d += 0.22) {
    let x = p.x + d * sin(yaw) * cos(pitch),
      z = p.z + d * cos(yaw) * cos(pitch);
    if (
      ground(x, z) + 0.3 > target.y + d * sin(pitch) ||
      obstacles.some(([a, b, r]) => hypot(a - x, b - z) < r - 0.12)
    ) {
      distance = max(0.6, d - 0.25);
      break;
    }
  }
  camera.position.set(
    p.x + sin(yaw) * distance * cos(pitch),
    target.y + distance * sin(pitch),
    p.z + cos(yaw) * distance * cos(pitch),
  );
  camera.lookAt(target);
  sky.position.copy(camera.position);
  stars.position.copy(camera.position);
  sun.position.copy(p).add(vec(22, 35, -17));
  sun.target.position.copy(p);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
$("#loading").remove();
requestAnimationFrame(frame);
