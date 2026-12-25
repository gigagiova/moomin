// Neighbours react to the same walker positions and clock on each browser.
// No separate creature packets, timers, physics bodies or path searches.
function valleyWildlife() {
  const draw = makeCritters(),
    eye = camera.position;
  const forward = vec(),
    local = { state: {} };
  const flyColors = [0xff86ac, 0x68dfdf, 0xffaf3b, 0xb798ff];
  const notes = [293.66, 369.99, 440, 587.33];
  const frogColors = [0x86c851, 0x57c48b, 0x9acf52, 0x56b884];
  const sites = [];
  function site(x, z, kind, options = {}) {
    const place = { x, z, y: wildlifeGround(x, z), kind, ...options };
    sites.push(place);
    return place;
  }
  // Anchor the first two butterflies in the daisies by the path. Separate
  // patches far enough that only one pair can choose a walker or a couple.
  const beds = [];
  function bed(x, z, base) {
    if (beds.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < 81)) return;
    beds.push(
      site(x, z, "flowers", {
        base,
        seed: beds.length + 1,
        perch: vec(),
        center: vec(),
      }),
    );
  }
  bed(1.09, 12.09, ground(1.09, 12.09) + 0.72);
  for (const p of blossoms) bed(p.x, p.z, p.y);
  for (const home of squirrelHomes) site(home.x, home.z, "squirrel", home);
  const frogBank = bridgeEnd + 0.65;
  const duckBank = bridgeEnd + 1.08;
  for (const offset of bridgeOffsets) {
    const choir = [];
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? 1 : -1,
        acrossBank = (i % 2 ? 1 : -1) * 1.21,
        x = offset + bridgeX(side * frogBank) + acrossBank,
        z = side * frogBank + 0.3 * acrossBank;
      choir.push(site(x, z, "frog", { i, offset, choir }));
    }
    site(offset - 0.58, duckBank, "ducks", { offset });
  }
  for (const [x, z] of [
    [2.55, 10.45],
    [-7.5, 20],
    [13.2, -11.2],
    [1, -28],
    [-22, 11],
    [-20, -12],
    [-48, 13],
    [-91, -12],
    [58, -22],
    [37, 20],
    [81, 11],
    [46, 54],
    [92, -44],
    [103, 30],
    [67, 60],
    [-77, 64],
    [-115, -31],
    [-26, -120],
    ...millSites.map(([x, z]) => [x + 4.4, z + 5.25]),
  ])
    site(x, z, "sheep");

  function reset() {
    for (const s of sites) {
      s.near = false;
      s.treat = 0;
      s.cx = s.cz = undefined;
      s.phase = 0;
      s.rest = 0;
      s.lastBeat = -1;
      s.alarm = 0;
      s.flurry = 0;
      s.flock = null;
      s.focus = null;
    }
  }
  reset();

  function closest(x, z, r, except) {
    let result = null,
      best = r * r;
    function consider(w) {
      if (
        w === except ||
        !w.state ||
        w.state.h?.room ||
        w.state.h?.mode === "fly"
      )
        return;
      const dx = w.state.x - x,
        dz = w.state.z - z;
      const d = dx * dx + dz * dz;
      if (d < best || (d === best && result && w.id < result.id)) {
        result = w;
        best = d;
      }
    }
    consider(local);
    for (const guest of guests.values()) consider(guest);
    return result;
  }

  let time, dt, day, mobile;
  function blink(seed) {
    return smooth((cos(1.41 * time + seed) - 0.991) / 0.009);
  }
  function flowers(s, fade) {
    if (day <= 0) {
      s.phase = s.rest = s.flurry = 0;
      s.focus = null;
      return;
    }
    const guest = closest(s.x, s.z, 3.55);
    const g = guest?.state;
    if (s.focus !== guest || !g || g.s >= 0.13) s.rest = 0;
    s.focus = guest;
    if (g && g.s < 0.13) s.rest += dt;
    const friend = g && closest(g.x, g.z, 1.66, guest);
    const flying =
      g && g.s > walkSpeed * 1.35 && hypot(s.x - g.x, s.z - g.z) < 1.9;
    if (flying && !s.near) s.flurry = 1;
    s.near = flying;
    s.flurry = max(0, s.flurry - dt * 0.42);

    // Keep the last destination through take-off, so a moving walker or
    // departing friend never makes a butterfly jump back to its flower.
    const land = s.rest > 1.3 && !friend;
    const { perch, center } = s;
    if (land) guest.model.crownAnchor.getWorldPosition(perch);
    if (friend) {
      center.set(
        (g.x + friend.state.x) * 0.5,
        (guest.model.root.position.y + friend.model.root.position.y) * 0.5,
        (g.z + friend.state.z) * 0.5,
      );
    }
    if (!s.phase) s.pair = friend ? 1 : 0;
    if (friend || land)
      s.pair = clamp(s.pair + dt * (friend ? 1.26 : -1.26), 0, 1);
    const previous = s.phase;
    s.phase = clamp(s.phase + dt * (friend || land ? 0.78 : -1.3), 0, 1);
    if (previous < 1 && s.phase === 1) {
      const point = friend ? center : perch;
      valleySounds.animal("butterfly", point.x, point.z);
    }
    const mix = smooth(s.phase),
      pair = smooth(s.pair);
    const count = s.flurry > 0 ? (mobile ? 5 : 9) : 2;
    for (let i = 0; i < count; i++) {
      const a = s.seed * 2.39 + time * (1.12 + 0.053 * i) + i * 2.7;
      let x = s.x + 0.53 * cos(a),
        z = s.z + 0.38 * sin(a * 1.45);
      let y = s.base + 0.34 + 0.29 * sin(a * 1.86),
        size = day * fade;
      let speed = 1;
      if (i >= 2) {
        const lift = 1 - s.flurry;
        const r = 0.32 + lift * (1.4 + 0.22 * i);
        x = s.x + cos(a) * r;
        z = s.z + sin(a) * r;
        y = s.base + lift * (1.37 + 0.124 * i) + 0.13 * cos(3 * a);
        size *= smooth(lift * 7) * smooth(s.flurry * 3) * 0.74;
      } else if (mix > 0) {
        const angle = time * 2.38 + i * PI;
        if (!i) {
          const settle = mix * (1 - pair);
          x += (perch.x - 0.036 - x) * settle;
          y += (perch.y - 0.014 - y) * settle + 0.47 * sin(settle * PI);
          z += (perch.z - 0.04 - z) * settle;
          speed = 1 - 0.86 * settle;
          size *= 1 - 0.36 * settle;
        }
        // A wide, low spiral leaves space for both faces and the video.
        const weight = pair * mix;
        x += (center.x + cos(angle) * 1.31 - x) * weight;
        z += (center.z + sin(angle) * 1.19 - z) * weight;
        y += (center.y + 0.57 + 0.23 * sin(angle * 2.3) - y) * weight;
      }
      const beat = sin(time * 18.5 + i * 2.73);
      const flap =
        0.95 + speed * 0.65 * beat + 0.22 * (1 - speed) * sin(time * 2.9);
      // Let the lens pass through a nearby butterfly without a wing
      // filling the frame, especially when zoomed into the flowers.
      size *= smooth((hypot(x - eye.x, y - eye.y, z - eye.z) - 0.56) / 1.63);
      draw.butterfly(
        x,
        y,
        z,
        0.58 + 0.98 * sin(a) * speed,
        flap,
        flyColors[(s.seed + i) % 4],
        size * (0.83 + 0.14 * cos(i)),
        speed * 0.51 * sin(2.2 * a),
      );
    }
  }

  function squirrel(s, fade) {
    const visitor = closest(s.x, s.z, 2.1);
    if (visitor && !s.near && s.phase === 0) {
      s.alarm = 3.65;
      valleySounds.animal("squirrel", s.x, s.z);
    }
    s.near = !!visitor;
    s.alarm = max(0, s.alarm - dt);
    const retreat = s.alarm > 0;
    s.phase = clamp(s.phase + dt * (retreat ? 0.81 : -0.51), 0, 1);
    // Two quick bounds, then one arc up onto the branch. Both directions
    // use the actual top of the wood, with no bob once the feet have landed.
    const dash = smooth(s.phase / 0.5);
    const jump = clamp(2 * s.phase - 1, 0, 1);
    const travel = 0.46 * dash + 0.54 * smooth(jump);
    const moving = sin(s.phase * PI);
    const phase = time * 4 + tau * 3.5 * s.phase;
    const x = s.x + (s.tx - s.x) * travel,
      z = s.z + (s.tz - s.z) * travel;
    const base = wildlifeGround(x, z);
    const step = 0.19 * abs(sin(dash * PI * 2));
    const y =
      base +
      step +
      (s.ty - base) * (1 - (1 - jump) ** 2) +
      1.4 * jump * (1 - jump) -
      0.012;
    const heading =
      s.a +
      PI * smooth(moving * 3) * (retreat ? 1 : 0) +
      0.34 * jump +
      0.19 * sin(time * 1.6);
    if (jump < 0.19) draw.shadow(x, base, z, 0.26 * fade);
    if (jump > 0.85) draw.shadow(x, s.ty, z, 0.174 * fade, true);
    draw.squirrel(
      x,
      y,
      z,
      heading,
      0.3 * moving + 0.064 * cos(time * 2 + s.x),
      phase,
      moving,
      blink(s.z),
      fade,
    );
    if (s.alarm > 0 && s.alarm < 2.39) {
      const f = 2.39 - s.alarm,
        t = min(1, f * 1.42);
      const d = 0.36 + 0.9 * t;
      const cx = x + d * sin(s.a + 0.4),
        cz = z + d * cos(s.a + 0.4);
      if (f >= 0.71 && f - dt < 0.71) valleySounds.animal("cone", cx, cz);
      const bounce =
        f > 0.71
          ? 0.21 * abs(sin((f - 0.71) * 11)) * max(0, 1 - (f - 0.71) * 1.5)
          : 0;
      const rest = wildlifeGround(cx, cz) + 0.08;
      draw.cone(
        cx,
        rest + (s.ty + 0.23 - rest) * (1 - t * t) + bounce,
        cz,
        t * 9,
        fade * smooth(s.alarm * 2.5),
      );
    }
  }

  function frog(s, fade, beat) {
    const { choir, i, offset } = s;
    const side = Math.sign(s.z);
    const visitor = closest(s.x, s.z, 1.66);
    // When the walker is between the two frogs, only the closer one sings.
    const center = offset + bridgeX(side * frogBank);
    const near = !!visitor && visitor.state.x > center === (i % 2 === 1);
    // Schedule both banks together so the answering notes can be heard even
    // when the partner's end of the bridge is out of the phone's draw range.
    const step = Math.floor(beat * 2.4);
    if (choir[0].lastBeat !== step) {
      choir[0].lastBeat = step;
      const south = closest(offset + bridgeX(frogBank), frogBank, 2.38);
      const north =
        south && closest(offset + bridgeX(-frogBank), -frogBank, 2.38, south);
      choir.duet = !!north;
      if (north) {
        const singer = choir[(step % 2) * 2 + (Math.floor(step / 2) % 2)];
        singer.phase = 0.8;
        valleySounds.animal("frog", singer.x, singer.z, notes[singer.i]);
      }
    }
    if (near && !s.near && !choir.duet) {
      s.phase = 0.8;
      valleySounds.animal("frog", s.x, s.z, notes[i]);
    }
    s.near = near;
    s.phase = max(0, s.phase - dt);
    const u = 1 - s.phase / 0.8;
    const hop = sin(min(1, u * 2.15) * PI);
    const angle = (i % 2 ? -0.76 : 0.76) * side + (s.z < 0 ? PI : 0);
    draw.frog(
      s.x,
      s.y,
      s.z,
      angle,
      frogColors[i],
      hop,
      blink(s.x),
      s.phase > 0 ? u : 0,
      fade,
    );
  }

  function ducks(s, fade) {
    const visitor = closest(s.x, s.z, 5.51);
    const g = visitor?.state;
    const slow = g && g.s <= walkSpeed + 0.1 && g.z > 4.6;
    if (!s.flock)
      s.flock = Array.from({ length: 4 }, (_, i) => ({
        x: s.offset + 0.53 - 0.49 * i,
        z: duckBank + 0.47 + 0.08 * i,
        angle: 1.04,
        step: i * 1.41,
        splash: 0,
      }));
    if (slow && !s.near)
      valleySounds.animal("duck", s.flock[0].x, s.flock[0].z);
    s.near = !!slow;
    // Escort slow walkers along the open strip of path, then return to
    // the pool via the same little gap between the rocks and rail.
    const landingX = s.offset + bridgeX(bridgeEnd);
    const z = slow
      ? clamp(g.z - 0.56, duckBank + 0.43, 11.65)
      : 1.01 + 0.44 * cos(time * 0.81);
    const x = slow
      ? clamp(g.x + 0.94, s.offset - 2.28, s.offset + 1.53)
      : s.offset - 2.13 + 0.79 * sin(time * 0.95);
    for (let i = 0; i < 4; i++) {
      const bird = s.flock[i],
        lead = s.flock[i - 1];
      let gx = lead ? lead.x : x,
        gz = lead ? lead.z : z;
      const transfer = gz < duckBank !== bird.z < duckBank;
      if (transfer && gz < duckBank) {
        gx = landingX - 2.38;
        gz = bird.x > landingX - 2.21 ? duckBank + 0.37 : duckBank - 0.85;
      } else if (transfer) {
        gx = landingX - 2.38;
        gz = duckBank + 0.89;
      }
      const prevX = bird.x,
        prevZ = bird.z;
      const dx = gx - bird.x,
        dz = gz - bird.z;
      const d = hypot(dx, dz),
        gap = i === 0 || transfer ? 0.025 : i === 1 ? 0.59 : 0.447;
      const speed = clamp((d - gap) * 5, 0, lead ? 2.36 : 1.96);
      if (d > 0.001) {
        bird.x += (dx * speed * dt) / d;
        bird.z += (dz * speed * dt) / d;
        const gaze =
          slow && speed < 0.13
            ? Math.atan2(g.x - bird.x, g.z - bird.z)
            : Math.atan2(dx, dz);
        const turn = gaze - bird.angle;
        bird.angle += Math.atan2(sin(turn), cos(turn)) * min(1, dt * 7);
      }
      // Keep the ducklings from piling up as the family turns around.
      const walker = guests.size ? closest(bird.x, bird.z, 0.54)?.state : g;
      for (let j = 0; j <= i; j++) {
        const ahead = j === i ? walker : s.flock[j];
        if (!ahead) continue;
        const u = bird.x - ahead.x,
          v = bird.z - ahead.z;
        const radius = j === i ? 0.54 : j === 0 ? 0.46 : 0.34;
        const separation = u * u + v * v;
        if (separation < radius * radius && separation > 0) {
          const push = radius / Math.sqrt(separation) - 1;
          bird.x += u * push;
          bird.z += v * push;
        }
      }
      // Slide along the landing edge when nudged, staying off the rails.
      if (bird.z < duckBank) {
        if (bird.x > landingX - 2.21 && prevZ >= duckBank) bird.z = duckBank;
        else
          bird.x = clamp(
            bird.x,
            landingX - 2.69,
            s.offset +
              min(
                -1.97 + 0.54 * smooth((2.3 - bird.z) / 0.9),
                bridgeX(min(bridgeEnd, bird.z)) - 2.27,
              ),
          );
      }
      const travelled = hypot(bird.x - prevX, bird.z - prevZ);
      if (travelled > dt * 4) {
        bird.x = prevX + ((bird.x - prevX) * dt * 4) / travelled;
        bird.z = prevZ + ((bird.z - prevZ) * dt * 4) / travelled;
      }
      bird.step += dt * (2 + speed * 8);
      const size = (lead ? 0.63 : 0.94) * fade;
      const land = wildlifeGround(bird.x, bird.z);
      // Hop up over the stepping stones below the planks.
      const hop =
        smooth((bird.z - 1.78) / 0.93) * smooth((4.76 - bird.z) / 1.07);
      const wet = bird.z <= 1.78;
      const afloat = -0.14 * size + 0.023 * sin(time * 2.7 + i);
      const y = max(land, afloat + hop * 0.78);
      if (wet !== bird.wet && bird.wet !== undefined) {
        bird.splash = 0.48;
        if (wet) valleySounds.animal("splash", bird.x, bird.z);
      }
      bird.wet = wet;
      draw.duck(
        bird.x,
        y,
        bird.z,
        bird.angle,
        size,
        bird.step,
        min(1, speed),
        wet,
        blink(i),
        !lead,
      );
      if (bird.splash > 0) {
        draw.splash(bird.x, 0.02, bird.z, 1 - bird.splash / 0.48);
        bird.splash -= dt;
      }
    }
  }

  function sheep(s, fade) {
    // The second flock is immediately behind the starting view. Skip
    // its fleece and shadows until the camera turns towards that hill.
    const depth = (s.x - eye.x) * forward.x + (s.z - eye.z) * forward.z;
    if (depth < -2 && !s.phase && !s.flurry) return;
    const visitor = closest(s.x, s.z, 3.54);
    const g = visitor?.state;
    // Keep the first lily and its landing clear of the gathering flock.
    const still = g && g.s < 0.13 && bankDistance(g.x, g.z) > 1.3;
    if (!still || visitor !== s.focus) s.rest = 0;
    s.focus = visitor;
    if (still) s.rest += dt;
    s.phase = clamp(s.phase + dt * (still ? 0.71 : -0.64), 0, 1);
    const gather = smooth(s.phase),
      near = !!g && hypot(g.x - s.x, g.z - s.z) < 1.17;
    if (near && !s.near) {
      s.alarm = 0.94;
      valleySounds.animal("sheep", s.x, s.z);
    }
    s.near = near;
    s.alarm = max(0, s.alarm - dt);
    // Gather around the middle of a couple and glide between visitors.
    // The highest lamb floats above the hats, flanked by the other two.
    if (still) {
      const friend = closest(g.x, g.z, 1.66, visitor)?.state;
      const weight = s.phase <= dt ? 1 : 1 - Math.exp(-dt * 3.1);
      const x = friend ? (g.x + friend.x) * 0.5 : g.x;
      const z = friend ? (g.z + friend.z) * 0.5 : g.z;
      s.cx = (s.cx ?? x) * (1 - weight) + x * weight;
      s.cz = (s.cz ?? z) * (1 - weight) + z * weight;
    }
    const cx = s.x + ((s.cx ?? s.x) - s.x) * gather;
    const cz = s.z + ((s.cz ?? s.z) - s.z) * gather;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.31 + time * 0.49 + s.z;
      const size = (i === 0 ? 0.97 : 0.7) * fade;
      const phase = time * 2.63 + i * 2.54;
      const x =
        cx +
        (0.72 + i * 0.39) * cos(a) * (1 - gather) +
        ((i - 1) * 1.36 + 0.13 * cos(phase)) * gather;
      const z =
        cz + sin(a) * 0.89 * (1 - gather) - (i === 1 ? 1.45 : 0.61) * gather;
      const kick = sin((PI * s.alarm) / 0.94);
      const h = wildlifeGround(x, z);
      // Hover above the taller poppies even at the bottom of a bob.
      const y =
        h +
        1.23 +
        0.143 * sin(phase) +
        kick * 0.62 +
        gather * (i === 1 ? 0.59 : -0.11);
      const angle = Math.atan2((g?.x ?? s.x) - x, (g?.z ?? s.z + 2) - z);
      draw.shadow(x, h, z, 0.48 * size);
      draw.sheep(x, y, z, angle, size, phase, kick, blink(i + 4));
    }
    // Finish the shower where it started, even if the player walks on.
    if (s.rest >= 2.15 && s.rest - dt < 2.15 && s.flurry === 0) {
      s.rainX = cx;
      s.rainZ = cz;
      s.rainY = wildlifeGround(cx, cz);
      s.flurry = 5;
    }
    if (s.flurry > 0) {
      s.flurry = max(0, s.flurry - dt);
      const shower = 5 - s.flurry;
      if (shower >= 0.88 && shower - dt < 0.88)
        valleySounds.animal("rainbow", s.rainX, s.rainZ);
      const rain = smooth(shower * 2.5) * smooth((3.5 - shower) * 1.6);
      const bow = smooth((shower - 0.76) / 1.3) * smooth(s.flurry);
      draw.shower(s.rainX, s.rainY, s.rainZ, shower, rain * fade, bow * fade);
    }
  }

  function move(delta, speed, night) {
    dt = delta;
    const clock = cycle() * 1800;
    time = clock;
    day = 1 - smooth(night * 1.72);
    mobile = drawScale < 0.9;
    local.model = me;
    local.id = peer?.id || "";
    local.state.x = me.root.position.x;
    local.state.z = me.root.position.z;
    local.state.s = speed;
    local.state.h = { mode: life.mode };
    camera.getWorldDirection(forward);
    draw.begin();
    const range = mobile ? 10 : 14;
    for (const s of sites) {
      const dx = s.x - eye.x,
        dz = s.z - eye.z;
      if (abs(dx) > range + 4 || abs(dz) > range + 4) continue;
      const distance = hypot(dx, dz);
      const reach = s.kind === "ducks" ? range + 4 : range;
      if (distance >= reach) continue;
      // The room can still hear a frog that is just behind the camera.
      if (s.kind !== "frog" && dx * forward.x + dz * forward.z < -4) continue;
      const fade = smooth((reach - distance) / 3);
      draw.nearby(distance);
      if (s.treat > 0) {
        s.treat = max(0, s.treat - dt);
        if (s.kind === "sheep") s.phase = max(s.phase, 0.85);
        if (s.kind === "squirrel") s.alarm = 0;
      }
      switch (s.kind) {
        case "flowers":
          flowers(s, fade);
          break;
        case "squirrel":
          squirrel(s, fade);
          break;
        case "frog":
          frog(s, fade, clock);
          break;
        case "ducks":
          ducks(s, fade);
          break;
        case "sheep":
          sheep(s, fade);
          break;
      }
    }
    draw.finish();
  }
  function nearby() {
    let best = 2.42,
      result;
    for (const s of sites) {
      if (s.kind === "flowers") continue;
      const p = s.flock?.[0] || s;
      const d = hypot(me.root.position.x - p.x, me.root.position.z - p.z);
      if (d < best) {
        best = d;
        result = { x: p.x, z: p.z, kind: s.kind, site: s };
      }
    }
    return result;
  }
  function feed(animal) {
    const s = animal.site;
    s.treat = 3;
    if (s.kind === "sheep") {
      s.alarm = 0.94;
      // Feeding may be the first interaction, before the usual rain timer.
      s.rainX = s.cx ?? s.x;
      s.rainZ = s.cz ?? s.z;
      s.rainY = wildlifeGround(s.rainX, s.rainZ);
      s.flurry = 5;
    } else if (s.kind === "squirrel") s.alarm = 0;
    else if (s.kind === "frog") s.phase = 0.8;
    valleySounds.animal(s.kind === "ducks" ? "duck" : s.kind, s.x, s.z, 440);
  }
  return { move, reset, nearby, feed };
}
const wildlife = valleyWildlife();
