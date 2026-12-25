let me = walker(true),
  partner = walker(false),
  other = null,
  offset = 0,
  yaw = 0,
  pitch = view.pitch,
  zoom = view.distance;
place(-0.85, 13.8);
partner.root.visible = false;
function place(x, z, afloat = false) {
  me.root.position.set(x, floor(x, z, afloat, afloat ? 0 : Infinity), z);
  swimming.reset(me);
}
// Re-index only after edits to static obstacles. Each cell has the
// same margin used by the longest camera probe, including at a cell edge.
function obstacleIndex(list) {
  const size = 16,
    cells = new Map(),
    empty = [];
  for (const entry of list) {
    const [x, z, r] = entry,
      reach = max(16, r + 0.12);
    for (
      let i = Math.floor((x - reach) / size);
      i <= Math.floor((x + reach) / size);
      i++
    )
      for (
        let j = Math.floor((z - reach) / size);
        j <= Math.floor((z + reach) / size);
        j++
      ) {
        const key = i + 1024 * j;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(entry);
      }
  }
  return (x, z) =>
    cells.get(Math.floor(x / size) + 1024 * Math.floor(z / size)) || empty;
}
let tallAt, lowAt;
nativeGrove.apply({}, {});
valleyPlots.rebuild({});
function indexValley() {
  tallAt = obstacleIndex(obstacles);
  lowAt = obstacleIndex(lowObstacles);
}
function valid(x, z, afloat = false, from = afloat ? 0 : me.root.position.y) {
  const a = abs(across(x, z)),
    t = abs(along(x, z));
  // Below the deck, leave clearance round the piers. Above it the rails
  // guide walkers across the planks in either direction.
  if (
    t < bridgeEnd - 0.07 &&
    (afloat ? a < 2.17 && t > 2.35 : a > 1.19 && a < 1.98)
  )
    return false;
  return (
    !life.modelFor("yard")?.blocked(x, z) &&
    inValley(x, z) &&
    (!voxels.count ||
      voxels.footing(x, z, terrainFloor(x, z, afloat), from) !== null) &&
    !tallAt(x, z).some(
      (o) =>
        !(o.deck > from + 1.6) &&
        (o[0] - x) ** 2 + (o[1] - z) ** 2 < o[2] * o[2],
    ) &&
    !lowAt(x, z).some(
      (o) =>
        !(o.deck > from + 1.6) &&
        (o[0] - x) ** 2 + (o[1] - z) ** 2 < (o[2] + 0.12) ** 2,
    )
  );
}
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
    if (!stars && i >= 620) {
      x = rand() * 143 - 123;
      z = rand() * 244 - 122;
    }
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
  flies = dots(2950, fireMat, false);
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
  bounce.intensity = 0.76 - night * 0.47;
  bounce.color.set(0xfff9f1).lerp(rgb(0x96bdff), night);
  starMat.opacity = night;
  pollen.visible = night < 1;
  stars.visible = flies.visible = night > 0;
  fireMat.opacity = night * (0.82 + 0.18 * sin(3 * t));
  flies.position.set(0.54 * sin(t * 0.4), 0.23 * sin(t), 0.4 * cos(t * 0.57));
  glow.color.set(0xffefba).lerp(rgb(0xffb83d), night);
  windows.color
    .set(0xa6c6d6)
    .lerp(rgb(0xff9a41), night)
    .multiplyScalar(0.69 + night * 1.18);
  glow.color.multiplyScalar(1 + night * 2);
  beacon.color.set(0xffe093).multiplyScalar(1 + night * 6);
  rotors.forEach(
    (hub, i) => (hub.rotation.z = cycle() * tau * (44 + i * 4) + i),
  );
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
    27 - 16 * night,
    17.5 + 4.5 * night - 7 * twilight.value,
    -38 + 2 * night,
  );
  sunDirection.value.copy(rays).normalize();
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
  if (
    abs(along(next.x, next.z)) < bridgeEnd - 0.07 &&
    abs(across(x, z)) < 1.38
  ) {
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
// Automatic turns rotate only the camera, following the walker's
// actual path around obstacles.
function followHeading(heading, speed, dt) {
  // Give a drag, pinch or arrow-key turn time to settle. Stay put at rest,
  // and ease in on a sustained walk so a tiny correction won't swing the view.
  followTime = pointers.size ? -lookPause : followTime + dt;
  if (!speed) followTime = min(followTime, 0);
  if (followTime <= 0.08) return;
  const step =
    dt * smooth((followTime - 0.08) / 0.26) * min(1, speed / walkSpeed);
  const delta = heading - yaw;
  const angle = Math.atan2(sin(delta), cos(delta));
  const limit = 2.35 * step;
  yaw += clamp(angle * (1 - Math.exp(-4.5 * step)), -limit, limit);
}
let previousDistance = zoom,
  framing,
  lift = 0;
function follow(p, dt) {
  // Place the path in the open part of the frame. Ease toward a portrait
  // composition when the two get close, on either side of one another.
  // Look down over the tail and the next landing. The lens follows the
  // waterline, leaving the hop arc free to move within the frame.
  const afloat =
    life.mode === "row" || me.water.pad || me.water.hop?.afloat
      ? 1
      : me.water.swim;
  const overhead = max(afloat, smooth((2.55 - bankDistance(p.x, p.z)) / 2.7));
  const under = afloat > 0 && abs(p.z) < 6;
  // Beyond the river mouth, keep the beacon on the horizon. Leave the
  // overhead view for steering round lilies and under the bridges.
  const tilt = 0.33 - 0.3 * smooth((p.x - shore(p.z) + 2.5) / 1.5);
  const angle = pitch + overhead * tilt * (1 - smooth((pitch - 0.45) / 0.64));
  const room =
    clamp((zoom - 1.8) * 0.5, 0, 0.85) *
    min(1, camera.aspect * 0.8) *
    (1 - 0.9 * overhead);
  const dx = sin(yaw) * cos(angle),
    dz = cos(yaw) * cos(angle);
  const rightX = cos(yaw),
    rightZ = -sin(yaw);
  let bias = room,
    blend = 0,
    watchBoth = false;
  if (other && !other.h?.room) {
    const buddy = partner.root.position;
    const x = buddy.x - p.x,
      z = buddy.z - p.z;
    blend = smooth((2.7 - hypot(x, z)) / 1.53);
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
    if (voxels.count) {
      // A doorway can be clear even when the column has a solid roof.
      // Search along the line of sight at head height, not at roof level.
      const step = 0.27 / Math.sqrt(lengthSq);
      for (let t = step; t <= 1; t += step) {
        const s = voxels.stack(origin.x + t * u, origin.z + t * v);
        if (!s) continue;
        const eye =
          origin.y + 0.82 + t * (p.y - origin.y + 0.26 + sin(angle) * zoom);
        const index = Math.floor(eye / worldPlan.step);
        if (+s[index] || +s[index - 1]) {
          limit = max(0, t - step);
          break;
        }
      }
    }
    for (const entry of tallAt(origin.x, origin.z)) {
      if (entry.deck > origin.y + 1.6) continue;
      const [a, b, r] = entry;
      if (abs(a - origin.x) > 16 || abs(b - origin.z) > 16) continue;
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
  // Look over the ears down the path. Settle toward the face when zooming
  // in and leave a little room for a nearby player's name.
  const focusY =
    p.y +
    clamp(distance * 0.31, puppetScale * (1.42 + blend * 0.28), 1.12) +
    max(0, -angle) * distance * 0.43 -
    0.19 * overhead -
    0.27 * me.water.swim;
  previousDistance = distance;
  const side = framing * smooth((distance - 0.88) / 1.9);
  target.set(p.x + rightX * side, focusY, p.z + rightZ * side);
  // Lift over low cover instead of treating rails and shrubs as walls.
  // Test along the line from the walker to the lens, including the offset.
  const u = rightX * side + dx * distance,
    v = rightZ * side + dz * distance;
  const eyeY = focusY + sin(angle) * distance;
  let clearance = max(0, 1.52 - distance);
  function liftOver(top, f, weight) {
    const chest = p.y + 0.36;
    const extra = (top - chest) / f + chest - eyeY;
    clearance = max(clearance, weight * min(extra, distance * 0.87));
  }
  const samples = max(10, Math.ceil(distance / 0.3));
  for (let i = 1; i <= samples; i++) {
    const f = i / samples,
      x = p.x + u * f,
      z = p.z + v * f;
    // Trace from the ankles so a convex hill does not hide the little
    // feet just below the crest. Allow more space close to the lens.
    const height = floor(x, z, under, p.y) + 0.07 + 0.6 * smooth(f);
    const ankle = p.y + 0.11;
    clearance = max(clearance, (height - ankle) / f + ankle - eyeY);
    // The small furniture grid on the original lawn remains editable.
    // Keep its benches and planter boxes below the camera as well.
    if (lawnEdge(x, z) < 0.14 && life.modelFor("yard")?.blocked(x, z))
      liftOver(frontLawn.y + 1.23, f, 1);
    if (under || abs(z) > bridgeEnd + 1.6) continue;
    const t = along(x, z),
      rail = abs(abs(across(x, z)) - 1.7);
    if (rail < 0.62 && abs(t) < bridgeEnd + 0.63) {
      const lamp = 0.53 * smooth((abs(t) - (bridgeEnd - 1.07)) / 0.9);
      liftOver(
        span(t) + 1.38 + lamp,
        f,
        smooth((0.62 - rail) / 0.45) *
          smooth((bridgeEnd + 0.63 - abs(t)) / 0.8),
      );
    }
  }
  const lengthSq = u * u + v * v;
  for (const entry of lowAt(p.x, p.z)) {
    if (entry.deck > p.y + 1.6) continue;
    const [x, z, r, top] = entry;
    const a = x - p.x,
      b = z - p.z;
    if (abs(a) > distance + 4 || abs(b) > distance + 4) continue;
    const f = clamp((a * u + b * v) / lengthSq, 0, 1);
    if (f < 0.05) continue;
    const d = hypot(a - f * u, b - f * v);
    if (d < r + 0.23)
      liftOver(top + 0.16, f, smooth((r + 0.23 - d) / (r * 0.78)));
  }
  lift = max(clearance, lift - dt * 3.1);
  camera.position.set(
    target.x + dx * distance,
    eyeY + lift,
    target.z + dz * distance,
  );
  // Follow the swimmer through the arch. Tuck the camera below the
  // beams before the swimmer enters and keep it there until the lens
  // has cleared the far rail, including when heading back upstream.
  if (under) {
    const gap = abs(across(p.x, p.z));
    const duck = afloat * (1 - smooth((gap - 4.65) / max(2.5, zoom - 1.6)));
    if (duck > 0) {
      const u = sin(yaw),
        v = cos(yaw);
      const slope = (v - 0.3 * u) / 1.09;
      const wall =
        (2.44 - Math.sign(slope) * along(p.x, p.z)) / max(0.001, abs(slope));
      const trail = clamp(wall, 1.08, min(2.32, zoom));
      const h = clamp(1.02 + 0.55 * pitch, 0.84, 1.22);
      camera.position.lerp(
        vec(p.x + u * trail, p.y + h, p.z + v * trail),
        duck,
      );
      target.lerp(vec(p.x, p.y + (me.water.pad ? 0.71 : 0.39), p.z), duck);
    }
  }
  if (voxels.count) {
    // Duck under the lowest beam between the walker and the camera.
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const s = voxels.stack(p.x + u * t, p.z + v * t);
      if (!s) continue;
      for (let k = Math.ceil((p.y + 1.6) / worldPlan.step); k < s.length; k++) {
        if (!+s[k]) continue;
        camera.position.y = min(camera.position.y, k * worldPlan.step - 0.2);
        break;
      }
    }
  }
  // In portrait Talk the flower stick occupies much more of the play area.
  // Tilt the lens down to keep both walkers above the thumb controls. Leave
  // camera clearance, close-ups and the view through the arch unchanged.
  if (viewport.top > 0 && touchScreen && !under) {
    const space = 0.19 + min(0.07, (0.55 * safeArea.bottom) / viewport.height);
    target.y -=
      distance *
      space *
      smooth((distance - 1.65) / 1.5) *
      (1 - 0.62 * overhead) *
      max(0, cos(angle));
  }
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
  const turn = down("ArrowLeft") - down("ArrowRight");
  if (turn) turnView(turn * dt * 2);
  const p = me.root.position;
  const v = life.step(
    arranger.active || valleyEditor.active ? vec() : walkingVelocity(),
    dt,
    t,
  );
  if (v && hintsTimer) {
    document.body.classList.add("walking");
    clearTimeout(hintsTimer);
    hintsTimer = null;
  }
  if (!life.room && life.mode !== "tower")
    followHeading(me.root.rotation.y, v, dt);
  sendState(now, p, me.root.rotation.y, v);
  for (const guest of guests.values()) {
    if (!guest.state) continue;
    const partner = guest.model;
    let { x, z, r } = guest.state,
      k = 1 - Math.exp(-dt * 13),
      a = r - partner.root.rotation.y;
    if (!guest.state.ride)
      partner.root.position.lerp(vec(x, life.orientation(guest), z), k);
    partner.root.rotation.y += k * Math.atan2(sin(a), cos(a));
    if (!guest.state.h?.room && !guest.state.h?.mode)
      swimming.remote(partner, guest.state, k, dt);
  }
  const distance = valleyEditor.active
    ? valleyView.frame()
    : life.cameraPosition(dt);
  for (const g of guests.values())
    if (g.state) {
      g.model.light.visible = g.model === partner;
      g.model.move(g.state.s, dt, night, t, p);
    }

  const togetherHere = other && (other.h?.room || "") === life.room;
  me.move(v, dt, night, t, togetherHere && partner.root.position);
  life.move(t, dt, v, night);
  contact[0].value.copy(p);
  contact[1].value.copy(partner.root.position);
  if (!togetherHere) contact[1].value.set(300, 300, 300);
  for (let i = 0; i < 2; i++) {
    footfalls.value[i].copy(me.soles[i]);
    footfalls.value[i + 2].copy(
      togetherHere ? partner.soles[i] : contact[1].value,
    );
  }
  valleySounds.move(dt, life.mode && life.mode !== "tower" ? 0 : v, night);
  arranger.tick();
  if (arranger.active) arranger.render();
  else if (life.room) {
    shoot(life.stage, distance, 1);
  } else {
    sky.position.copy(camera.position);
    stars.position.copy(camera.position);
    if (valleyEditor.active) valleyView.grid();
    gardenArt.tick(t, night);
    trackSun(valleyEditor.active ? valleyView.centre : p, night);
    const focus = valleyEditor.active ? valleyView.centre : p;
    softGround.focus(focus.x, focus.z);
    voxels.focus(focus.x, focus.z);
    cullMeadow(camera.position);
    pollinate(t, night, camera.position);

    story.move(dt, night);
    outings.move();
    pond.moveWake(dt);
    wildlife.move(dt, v, night);
    shoot(scene, distance, night);
  }
  life.afterFrame();
  if (other) updatePresence();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
