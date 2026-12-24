// The same motion state poses the two rigs. Only the local swimmer
// integrates thrust. Other players follow the existing position stream.
const swimming = (() => {
  const button = $("#hop");
  const reach = 2.86;
  let taught = false;
  function padAt(x, z) {
    return pond.pads.find(
      (p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r * 0.93) ** 2,
    );
  }
  function make() {
    return {
      pad: null,
      ride: null,
      hop: null,
      air: 0,
      swim: 0,
      phase: 0,
      effort: 0,
      rudder: 0,
      speed: 0,
      glide: null,
      wake: 0,
    };
  }
  function reset(actor) {
    const p = actor.root.position;
    const w = (actor.water = make());
    w.pad = (p.y === 0 && padAt(p.x, p.z)) || null;
    if (w.pad) {
      w.ride = lilies.board(w.pad, p);
      p.y = w.pad.level;
    } else if (p.y === 0) w.swim = 1;
  }
  function canHop(p, w) {
    return (
      w.pad ||
      pondEdge(p.x, p.z) <= 1.45 ||
      ((p.y === 0 || !onBridge(p.x, p.z)) &&
        pond.pads.some((pad) => hypot(pad.x - p.x, pad.z - p.z) <= reach))
    );
  }
  // Start with the aim direction. A still player can hop along the chain
  // just by tapping Hop again. A tap on the scenery selects a specific pad.
  function jump(selected, aim) {
    const { root, water: w } = me,
      p = root.position;
    if (
      !entrance.hidden ||
      $("dialog[open]") ||
      life.room ||
      life.mode ||
      w.hop ||
      !canHop(p, w)
    )
      return;
    const move = walkingVelocity(),
      directed = move.lengthSq() > 0;
    const a = aim
      ? Math.atan2(p.x - aim.x, p.z - aim.z)
      : directed
        ? Math.atan2(-move.x, -move.z)
        : root.rotation.y;
    const u = -sin(a),
      v = -cos(a);
    let best = -Infinity,
      target;
    for (const pad of pond.pads) {
      if (aim || pad === w.pad || (selected && pad !== selected)) continue;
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
    const afloat = !!w.pad || !!target || p.y === 0;
    if (target) {
      const seat = lilies.landing(target, p, reach);
      if (!seat) return;
      ({ x, z } = seat);
    } else {
      // Check the whole arc so a hop cannot skip a tree trunk or a wall.
      for (let i = 1; i <= 16; i++) {
        const nextX = p.x + u * 0.125 * i,
          nextZ = p.z + v * 0.125 * i;
        if (!valid(nextX, nextZ, afloat)) break;
        x = nextX;
        z = nextZ;
      }
    }
    const distance = hypot(x - p.x, z - p.z);
    if (distance < 0.1 || (w.pad && padAt(x, z) === w.pad)) return;
    const heading = Math.atan2(p.x - x, p.z - z);
    w.hop = {
      from: p.clone(),
      x,
      z,
      target,
      offsetX: target ? x - target.x : 0,
      offsetZ: target ? z - target.z : 0,
      afloat,
      heading,
      elapsed: 0,
      duration: 0.35 + 0.089 * distance,
    };
    if (w.pad) w.pad.pressed = 0.68;
    else if (w.swim) pond.splash(p.x, p.z, 0.52);
    w.ride = null;
    w.pad = null;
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
    else if (point && me.water.pad) jump(null, point);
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
        const radius = pad.r + 0.1;
        x = pad.x + (radius * dx) / d;
        z = pad.z + (radius * dz) / d;
      }
    }
    if (!valid(x, z, true)) {
      if (valid(x, p.z, true)) z = p.z;
      else if (valid(p.x, z, true)) x = p.x;
      else return 0;
    }
    p.set(x, floor(x, z, true, p.y), z);
    return w.speed;
  }
  // Integrate momentum only for the local skater. The normal position
  // stream carries the resulting speed, heading and turns to everyone else.
  function skate(w, root, move, dt) {
    const p = root.position;
    const v = (w.glide ??= vec());
    const input = move.length();
    if (input) {
      const fast = smooth((input - walkSpeed) / (runSpeed - walkSpeed));
      const target = 3.45 * min(1, input / walkSpeed) + 1.95 * fast;
      const braking = v.dot(move) < 0;
      v.lerp(
        move.clone().setLength(target),
        1 - Math.exp(-dt * (braking ? 6 : 3.35)),
      );
    } else {
      v.multiplyScalar(Math.exp(-dt * 2.45));
      if (v.lengthSq() < 0.008) v.set(0, 0, 0);
    }
    if (!v.lengthSq() || !dt) return 0;
    const next = advance(p, v.clone().multiplyScalar(dt));
    if (next.x === p.x) v.x = 0;
    if (next.z === p.z) v.z = 0;
    if (v.lengthSq()) steer(root, Math.atan2(-v.x, -v.z), dt * 9);
    p.set(next.x, floor(next.x, next.z, false, p.y), next.z);
    if (!icePond.onIce(p)) w.glide = null;
    return v.length();
  }
  function position(move, dt) {
    const { root, water: w } = me,
      p = root.position;
    lilies.move(move, dt);
    let speed = move.length();
    let riding = w.pad;
    if (w.hop) {
      const h = w.hop;
      h.elapsed += dt;
      if (h.target) {
        h.x = h.target.x + h.offsetX;
        h.z = h.target.z + h.offsetZ;
      }
      const f = min(1, h.elapsed / h.duration);
      const x = h.from.x + (h.x - h.from.x) * f,
        z = h.from.z + (h.z - h.from.z) * f;
      speed = min(6, hypot(h.x - h.from.x, h.z - h.from.z) / h.duration);
      p.set(x, floor(x, z, h.afloat, h.afloat ? 0 : p.y), z);
      steer(root, h.heading, dt * 14);
      w.air = 4 * f * (1 - f);
      if (h.afloat && abs(across(x, z)) < 2.1 && abs(along(x, z)) < 3)
        w.air *= 0.26;
      if (f === 1) {
        riding = h.target || (p.y === 0 ? padAt(p.x, p.z) : null);
        w.hop = null;
      }
    } else if (w.ride) {
      lilies.seat(p, w.ride);
      if (speed) steer(root, Math.atan2(-move.x, -move.z), dt * 10);
      speed = min(2.8, w.pad.speed);
    } else if (p.y === 0) {
      speed = stroke(w, root, move, dt);
    } else {
      w.speed = w.effort = w.rudder = 0;
      if (icePond.onIce(p)) {
        speed = skate(w, root, move, dt);
      } else if (speed) {
        const next = advance(p, move.multiplyScalar(dt));
        const dx = next.x - p.x,
          dz = next.z - p.z;
        if (hypot(dx, dz) < 1e-5) speed = 0;
        else steer(root, Math.atan2(-dx, -dz), dt * 14);
        p.set(next.x, floor(next.x, next.z, false, p.y), next.z);
      }
    }
    const hide = !canHop(p, w) && !w.hop;
    if (button.hidden !== hide) button.hidden = hide;
    const swim = p.y === 0 && !w.hop && !riding;
    const blend = clamp(w.swim + dt * (swim ? 4.7 : -5.8), 0, 1);
    update(me, blend, w.air, dt, riding);
    return speed;
  }

  function update(actor, blend, air, dt, pad = null) {
    const w = actor.water,
      p = actor.root.position;
    if (pad) {
      if (pad !== w.pad) {
        pad.pressed = 1;
        pond.splash(pad.x, pad.z, pad.r * 1.27);
        if (actor === me && !taught) {
          taught = true;
          notify(
            touchScreen
              ? "Drag to steer · Tap water to hop off"
              : "WASD to steer · Click water to hop off",
          );
        }
      }
      if (!w.ride || w.ride.id !== pad.id) w.ride = lilies.board(pad, p);
      p.y = pad.level;
    } else w.ride = null;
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
    if (w.ride) return { ride: w.ride };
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
    if (state.ride) {
      w.ride = state.ride;
      lilies.seat(actor.root.position, w.ride);
      update(actor, 0, 0, dt, pond.pads[w.ride.id]);
      return;
    }
    w.ride = null;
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
