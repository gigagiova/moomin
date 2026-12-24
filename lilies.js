// Riders steer in world coordinates. The existing room host advances each
// leaf once, even when two friends are standing on it. A solo walk uses the
// very same physics. Only the six centres need to travel over the network.
const lilies = (() => {
  const { pads } = pond;
  const rim = Array.from({ length: 12 }, (_, i) => [
    cos((i * tau) / 12),
    sin((i * tau) / 12),
  ]);
  let changed = false;

  function clear(pad, x, z, normal) {
    // Check the whole lip against shore, bridge piers and the island.
    if (!valid(x, z, true, -1) || ground(x, z) > 0) return false;
    for (const other of pads)
      if (
        other !== pad &&
        (x - other.x) ** 2 + (z - other.z) ** 2 < (pad.r + other.r + 0.045) ** 2
      )
        return false;
    for (const [u, v] of rim) {
      const a = x + u * pad.r,
        b = z + v * pad.r;
      if (ground(a, b) > 0) {
        if (normal)
          normal
            .set(
              ground(a + 0.06, b) - ground(a - 0.06, b),
              0,
              ground(a, b + 0.06) - ground(a, b - 0.06),
            )
            .normalize();
        return false;
      }
      if (!valid(a, b, true, -1)) {
        if (normal) normal.set(u, 0, v);
        return false;
      }
    }
    return true;
  }

  const normal = vec();
  function sail(pad, dt, now) {
    // Anyone can take the helm. Two simultaneous pushes blend together.
    let x = 0,
      z = 0,
      hands = 0;
    function push(ride) {
      if (ride?.id !== pad.id || !(ride.u || ride.v)) return;
      x += ride.u;
      z += ride.v;
      hands++;
    }
    push(me.water.ride);
    for (const g of guests.values()) {
      if (g.state?.ride && now - g.lastPush < 950) push(g.state.ride);
    }
    if (!hands && !pad.speed) return;
    const gain = 1 - Math.exp(-dt * (hands ? 7.5 : 4.4));
    let vx = pad.vx + (x / max(1, hands) - pad.vx) * gain,
      vz = pad.vz + (z / max(1, hands) - pad.vz) * gain;
    if (!hands && hypot(vx, vz) < 0.025) vx = vz = 0;
    // Slide around a neighbouring lily instead of catching on its edge.
    for (const other of pads) {
      if (pad === other) continue;
      const dx = pad.x - other.x,
        dz = pad.z - other.z;
      const gap = pad.r + other.r + 0.046;
      if ((dx + vx * dt) ** 2 + (dz + vz * dt) ** 2 >= gap * gap) continue;
      const closing = min(0, (vx * dx + vz * dz) / (dx * dx + dz * dz));
      vx -= dx * closing;
      vz -= dz * closing;
    }
    // On a bend, remove just the motion towards the bank. This lets a
    // steady thumb follow the two narrow channels without snagging.
    normal.set(0, 0, 0);
    if (!clear(pad, pad.x + vx * dt, pad.z + vz * dt, normal)) {
      const into = max(0, normal.x * vx + normal.z * vz);
      vx -= normal.x * into;
      vz -= normal.z * into;
      const a = pad.x + vx * dt,
        b = pad.z + vz * dt;
      if (!clear(pad, a, b)) {
        if (vx && clear(pad, a, pad.z)) vz = 0;
        else if (vz && clear(pad, pad.x, b)) vx = 0;
        else vx = vz = 0;
      }
    }
    pad.x += vx * dt;
    pad.z += vz * dt;
    pad.vx = vx;
    pad.vz = vz;
    pad.speed = hypot(vx, vz);
    if (pad.speed) changed = true;
  }

  // Keep the seat relative to the leaf so a passenger never slides off
  // between incoming frames. The flower and the notch stay in place too.
  function landing(pad, p, reach) {
    if (roomToStand(pad.x, pad.z, 0.5)) return pad;
    for (const a of [1.32, -1.32, 2.4]) {
      const angle = a - pad.node.rotation.y;
      const x = pad.x + 0.56 * cos(angle),
        z = pad.z + 0.56 * sin(angle);
      if (hypot(p.x - x, p.z - z) <= reach && roomToStand(x, z, 0.5))
        return { x, z };
    }
  }
  function board(pad, p) {
    return { id: pad.id, x: p.x - pad.x, z: p.z - pad.z, u: 0, v: 0 };
  }
  function validSeat(ride) {
    return (
      ride &&
      Number.isInteger(ride.id) &&
      pads[ride.id] &&
      [ride.x, ride.z, ride.u, ride.v].every(Number.isFinite) &&
      hypot(ride.x, ride.z) <= pads[ride.id].r &&
      hypot(ride.u, ride.v) <= 2.81
    );
  }
  function seat(p, ride) {
    const pad = pads[ride.id];
    p.set(pad.x + ride.x, pad.level, pad.z + ride.z);
  }
  function move(input, dt) {
    const ride = me.water.ride;
    if (ride) {
      // Simultaneous landings can both reserve the centre. Break the tie
      // identically on all screens and give the second rider a free lobe.
      for (const g of guests.values()) {
        const other = g.state?.ride;
        if (
          other?.id === ride.id &&
          g.id < peer?.id &&
          hypot(other.x - ride.x, other.z - ride.z) < 0.48
        ) {
          const pad = pads[ride.id];
          const free = landing(pad, pad, pad.r);
          if (free) {
            ride.x = free.x - pad.x;
            ride.z = free.z - pad.z;
          }
          break;
        }
      }
      const scale = min(1.18, 2.8 / max(0.001, input.length()));
      ride.u = input.x * scale;
      ride.v = input.z * scale;
    }
    const now = performance.now();
    for (const p of pads) {
      if (hosting !== false) sail(p, dt, now);
      else if (dt > 0) {
        const dx = p.targetX - p.x,
          dz = p.targetZ - p.z;
        const gain = abs(dx) + abs(dz) < 0.001 ? 1 : 1 - Math.exp(-16 * dt);
        p.x += dx * gain;
        p.z += dz * gain;
        // Smooth the tilt and wake between network packets. Settle
        // exactly at rest so an idle client stops sending movement.
        const k = 1 - Math.exp(-9 * dt);
        p.vx += (clamp((dx * gain) / dt, -2.8, 2.8) - p.vx) * k;
        p.vz += (clamp((dz * gain) / dt, -2.8, 2.8) - p.vz) * k;
        if (gain === 1 && abs(p.vx) + abs(p.vz) < 0.02) p.vx = p.vz = 0;
        p.speed = hypot(p.vx, p.vz);
      }
      pond.floatLeaf(p, dt);
    }
  }

  function snapshot() {
    return pads.flatMap((p) => [p.x, p.z]);
  }
  function receive(list, instant = false) {
    if (
      !Array.isArray(list) ||
      list.length !== 2 * pads.length ||
      !list.every(Number.isFinite)
    )
      return;
    for (const p of pads) {
      const x = list[2 * p.id],
        z = list[2 * p.id + 1];
      if (x * x + z * z > valleyRadius * valleyRadius || ground(x, z) > 0)
        continue;
      p.targetX = x;
      p.targetZ = z;
      if (instant) {
        p.x = x;
        p.z = z;
        p.vx = p.vz = p.speed = p.wake = p.pressed = 0;
        pond.floatLeaf(p, 0);
      }
    }
  }
  function reset() {
    receive(
      lilyPads.flatMap(([x, z]) => [x, z]),
      true,
    );
    changed = false;
  }
  function changes() {
    if (!changed) return;
    changed = false;
    return snapshot();
  }
  return {
    board,
    landing,
    seat,
    validSeat,
    move,
    snapshot,
    receive,
    reset,
    changes,
  };
})();
