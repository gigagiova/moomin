// The same motion state poses the two rigs. Only the local swimmer
// integrates thrust. Other players follow the existing position stream.
const swimming = (() => {
  const button = $("#hop");
  const reach = 2.86;
  function padAt(x, z) {
    return pond.pads.find(
      (p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r * 0.93) ** 2,
    );
  }
  function make() {
    return {
      pad: null,
      hop: null,
      air: 0,
      swim: 0,
      phase: 0,
      effort: 0,
      rudder: 0,
      speed: 0,
      wake: 0,
    };
  }
  function reset(actor) {
    const p = actor.root.position;
    const w = (actor.water = make());
    w.pad = padAt(p.x, p.z);
    if (w.pad) p.y = w.pad.level;
    else if (p.y === 0) w.swim = 1;
  }
  // Start with the aim direction. A still player can hop along the chain
  // just by tapping Hop again. A tap on the scenery selects a specific pad.
  function jump(selected) {
    const { root, water: w } = me,
      p = root.position;
    if (
      !entrance.hidden ||
      $("dialog").open ||
      w.hop ||
      pondEdge(p.x, p.z) > 1.45
    )
      return;
    const move = walkingVelocity(),
      directed = move.lengthSq() > 0;
    const a = directed ? Math.atan2(-move.x, -move.z) : root.rotation.y;
    const u = -sin(a),
      v = -cos(a);
    let best = -Infinity,
      target;
    for (const pad of pond.pads) {
      if (pad === w.pad || (selected && pad !== selected)) continue;
      const dx = pad.x - p.x,
        dz = pad.z - p.z,
        dist = hypot(dx, dz);
      if (dist > reach) continue;
      const alignment = (dx * u + dz * v) / max(0.001, dist);
      if (!selected && alignment < (directed ? 0.53 : w.pad ? 0.06 : -1))
        continue;
      const score = !directed && !w.pad ? -dist : alignment - 0.24 * dist;
      if (score > best) {
        best = score;
        target = pad;
      }
    }
    if (selected && !target) return;
    let x = p.x,
      z = p.z;
    if (target) {
      ({ x, z } = target);
      if (!roomToStand(x, z, 0.5)) {
        // Share the leaf. The open lobes are either side of the notch,
        // clear of the blossom on the far edge.
        for (const a of [1.32, -1.32, 2.4]) {
          const angle = a - target.node.rotation.y;
          const u = x + 0.56 * cos(angle),
            v = z + 0.56 * sin(angle);
          if (hypot(p.x - u, p.z - v) <= reach && roomToStand(u, v, 0.5)) {
            x = u;
            z = v;
            break;
          }
        }
      }
    } else {
      // Check the whole arc so a hop cannot skip a tree trunk or a wall.
      for (let i = 1; i <= 16; i++) {
        const nextX = p.x + u * 0.125 * i,
          nextZ = p.z + v * 0.125 * i;
        if (!valid(nextX, nextZ)) break;
        x = nextX;
        z = nextZ;
      }
    }
    const distance = hypot(x - p.x, z - p.z);
    if (distance < 0.1) return;
    const heading = Math.atan2(p.x - x, p.z - z);
    w.hop = {
      from: p.clone(),
      x,
      z,
      heading,
      elapsed: 0,
      duration: 0.35 + 0.089 * distance,
    };
    if (w.pad) w.pad.pressed = 0.68;
    else if (w.swim) pond.splash(p.x, p.z, 0.52);
    w.speed = 0;
  }
  function tap(e) {
    if (button.hidden || me.water.hop) return;
    const bounds = canvas.getBoundingClientRect();
    const ray = new T.Raycaster();
    ray.setFromCamera(
      {
        x: (2 * (e.clientX - bounds.left)) / bounds.width - 1,
        y: 1 - (2 * (e.clientY - bounds.top)) / bounds.height,
      },
      camera,
    );
    const point = ray.ray.intersectPlane(new T.Plane(up, -0.1), vec());
    const pad = point && padAt(point.x, point.z);
    if (pad) jump(pad);
  }
  // A second finger can press Hop while the first is still captured by
  // the joystick. Mobile browsers may suppress the corresponding click.
  button.onpointerdown = (e) => {
    if (e.pointerType === "touch") jump();
  };
  button.onclick = (e) => {
    if (e.pointerType !== "touch") jump();
  };

  function steer(root, heading, amount) {
    const delta = heading - root.rotation.y;
    root.rotation.y += Math.atan2(sin(delta), cos(delta)) * min(1, amount);
  }
  function stroke(w, root, move, dt) {
    const p = root.position,
      request = move.length();
    const strength = min(1, request / walkSpeed);
    const fast = smooth((request - walkSpeed) / (runSpeed - walkSpeed));
    w.effort += (strength - w.effort) * (1 - Math.exp(-12 * dt));
    w.phase = (w.phase + dt * (1.9 + w.effort * (6.4 + 3.1 * fast))) % tau;
    // Thrust peaks twice per cycle, when the tail sweeps through centre.
    // Deflect the sweep to turn, losing forward speed on a hard turn.
    const sweep = cos(w.phase) ** 2;
    const angle = Math.atan2(-move.x, -move.z) - root.rotation.y;
    const turn = request ? Math.atan2(sin(angle), cos(angle)) : 0;
    const rudder = clamp(turn * 1.6, -1, 1);
    w.rudder += (rudder - w.rudder) * (1 - Math.exp(-13 * dt));
    root.rotation.y += clamp(turn * 7, -4.8, 4.8) * (0.58 + 0.84 * sweep) * dt;
    const push =
      (1.42 + 0.85 * fast) *
      strength *
      (0.18 + 1.64 * sweep) *
      (0.28 + 0.72 * max(0, cos(turn)));
    w.speed += (push - w.speed) * (1 - Math.exp(-dt * (request ? 6.3 : 4.7)));
    if (w.speed < 0.012 && !request) w.speed = 0;
    const s = w.speed * dt;
    let x = p.x - s * sin(root.rotation.y),
      z = p.z - s * cos(root.rotation.y);
    // Slip along a leaf's rim. Only a hop lifts a swimmer onto a leaf.
    for (const pad of pond.pads) {
      const dx = x - pad.x,
        dz = z - pad.z,
        d = hypot(dx, dz);
      if (d < pad.r + 0.1 && d > 0) {
        const radius = min(pad.r + 0.1, hypot(p.x - pad.x, p.z - pad.z) + s);
        x = pad.x + (radius * dx) / d;
        z = pad.z + (radius * dz) / d;
      }
    }
    if (!valid(x, z, true)) {
      if (valid(x, p.z, true)) z = p.z;
      else if (valid(p.x, z, true)) x = p.x;
      else return 0;
    }
    p.set(x, floor(x, z, true), z);
    return w.speed;
  }
  function position(move, dt) {
    const { root, water: w } = me,
      p = root.position;
    let speed = move.length();
    if (w.hop) {
      const h = w.hop;
      h.elapsed += dt;
      const f = min(1, h.elapsed / h.duration);
      const x = h.from.x + (h.x - h.from.x) * f,
        z = h.from.z + (h.z - h.from.z) * f;
      speed = hypot(h.x - h.from.x, h.z - h.from.z) / h.duration;
      p.set(x, floor(x, z), z);
      steer(root, h.heading, dt * 14);
      w.air = 4 * f * (1 - f);
      if (f === 1) w.hop = null;
    } else if (!w.pad && p.y === 0) {
      speed = stroke(w, root, move, dt);
    } else {
      w.speed = w.effort = w.rudder = 0;
      if (speed) {
        const next = advance(p, move.multiplyScalar(dt));
        const dx = next.x - p.x,
          dz = next.z - p.z;
        if (hypot(dx, dz) < 1e-5) speed = 0;
        else steer(root, Math.atan2(-dx, -dz), dt * 14);
        p.set(next.x, floor(next.x, next.z), next.z);
      }
    }
    const edge = pondEdge(p.x, p.z);
    const hide = edge > 1.45 && !w.hop;
    if (button.hidden !== hide) button.hidden = hide;
    const swim = p.y === 0 && !w.hop && !padAt(p.x, p.z);
    const blend = clamp(w.swim + dt * (swim ? 4.7 : -5.8), 0, 1);
    update(me, blend, w.air, dt);
    return speed;
  }

  function update(actor, blend, air, dt) {
    const w = actor.water,
      p = actor.root.position;
    const pad =
      air || blend > 0.5 || bankDistance(p.x, p.z) > 0 ? null : padAt(p.x, p.z);
    if (pad) {
      if (pad !== w.pad) {
        pad.pressed = 1;
        pond.splash(pad.x, pad.z, pad.r * 1.27);
      }
      p.y = pad.level;
    }
    if (blend > 0 && !w.swim) {
      pond.splash(p.x, p.z, 0.66);
      valleySounds.animal("splash", p.x, p.z);
    }
    w.swim = blend;
    w.air = air;
    w.pad = pad;
    w.wake = max(0, w.wake - dt);
  }

  // Pack the stroke into normal movement messages. Interpolate through
  // the wrap from 2π to zero, including on slow or irregular connections.
  function packet(w) {
    if (!w.swim && !w.air) return {};
    return {
      swim: w.swim,
      air: w.air,
      phase: w.phase,
      effort: w.effort,
      rudder: w.rudder,
    };
  }
  function remote(actor, state, k, dt) {
    const w = actor.water;
    if (
      !w.swim &&
      !w.air &&
      !state.swim &&
      !state.air &&
      !w.pad &&
      bankDistance(state.x, state.z) > 0
    )
      return;
    const bounded = (n, lo = 0, hi = 1) =>
      Number.isFinite(n) ? clamp(n, lo, hi) : 0;
    const gap = bounded(state.phase, 0, tau) - w.phase;
    w.phase += k * Math.atan2(sin(gap), cos(gap));
    w.rudder += (bounded(state.rudder, -1) - w.rudder) * k;
    w.effort += (bounded(state.effort) - w.effort) * k;
    const ease = (a, b) => {
      const v = a + (bounded(b) - a) * k;
      return v < 0.014 ? 0 : v;
    };
    update(actor, ease(w.swim, state.swim), ease(w.air, state.air), dt);
  }
  return { make, reset, jump, tap, position, packet, remote };
})();
