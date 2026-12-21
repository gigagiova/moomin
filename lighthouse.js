// One continuous route in the valley's coordinates. The distance on the
// handrail is unambiguous even where three flights overlap in plan view.
const lighthouse = (() => {
  const b = beaconSite,
    flights = 3,
    perTurn = 24,
    steps = flights * perTurn;
  const radius = 1.28,
    gallery = 2.08,
    rise = b.deck - b.floor;
  const entry = b.doorRadius - radius,
    helix = hypot(tau * flights * radius, rise);
  const end = entry + helix,
    top = end + gallery - radius,
    lap = tau * gallery;
  const da = tau / perTurn,
    dy = rise / steps;
  const phase = (s) => clamp((s - entry) / helix, 0, 1);
  function point(s) {
    const t = phase(s);
    const a = b.yaw - tau * flights * t - max(0, s - top) / gallery;
    const r = radius + max(0, entry - s) + clamp(s - end, 0, gallery - radius);
    // The outdoor rig reaches down four centimetres for the ground.
    return vec(b.x + r * sin(a), b.floor + t * rise + 0.042, b.z + r * cos(a));
  }
  function heading(s) {
    const behind = point(s - 0.08),
      ahead = point(s + 0.08);
    return Math.atan2(behind.x - ahead.x, behind.z - ahead.z);
  }

  const navy = 0x28445b,
    blue = 0x467c8d,
    jade = 0x67a59e,
    gold = 0xe69d47,
    butter = 0xffd77e,
    oak = 0xa65d3a,
    walnut = 0x673c32,
    cream = 0xffedc8,
    linen = 0xfff6df,
    scarlet = 0xe45044;
  const radial = (a, r, y) => [sin(a) * r, y, cos(a) * r];

  // Annular timber boards meet at the narrow end as well as the wide end.
  function wedge(span, inner, outer, height, bevel) {
    const s = new T.Shape(),
      a = (PI - span) / 2;
    s.absarc(0, 0, outer, a, PI - a, false);
    s.absarc(0, 0, inner, PI - a, a, true);
    s.closePath();
    return new T.ExtrudeGeometry(s, {
      depth: height,
      curveSegments: 2,
      bevelSegments: bevel > 0.01 ? 2 : 1,
      bevelSize: bevel,
      bevelThickness: bevel,
    })
      .translate(0, 0, -height - bevel)
      .rotateX(-PI / 2)
      .rotateY(PI);
  }
  function stud(kit, color, x, y, z, r, h) {
    const button = kit.unit("button", () => new T.SphereGeometry(1, 6, 3));
    kit.add(button, color, x, y, z, r, h, r);
  }

  function buildStair(root) {
    const kit = miniatureKit(root);
    const { at, add, box, disc, ring, rod, curve, oval, unit, lamp } = kit;
    // The rolled nosings stay slightly proud of their risers.
    const step = unit("tread", () => wedge(da, 0.245, 1.975, 0.081, 0.017));
    const nose = unit("riser", () => wedge(da, 0.259, 1.933, dy - 0.03, 0.008));
    disc(0x6a6271, 0, -0.214, 0, 2.184, 0.329);
    disc(walnut, 0, -0.045, 0, 2.095, 0.098);
    disc(oak, 0, -0.01, 0, 2.075, 0.061);
    for (let i = -6; i <= 6; i++) {
      const len = Math.sqrt(2.06 ** 2 - (i * 0.305) ** 2);
      box(walnut, i * 0.305, 0.021, 0, 0.009, 0.005, 2 * len, 0.002);
    }
    box(oak, 0, -0.041, 2.16, 1.46, 0.133, 0.879, 0.04);
    box(scarlet, 0, 0.027, 2.026, 0.948, 0.017, 0.963, 0.008);
    for (const z of [1.617, 2.414])
      box(butter, 0, 0.04, z, 0.901, 0.015, 0.033, 0.005);
    rod(navy, [0, 0, 0], [0, rise - 0.06, 0], 0.309, 0.243, 24);
    disc(blue, 0, rise - 0.081, 0, 0.264, 0.14);
    ring(gold, 0, rise - 0.046, 0, 0.254, 0.031, true);
    oval(butter, 0, rise - 0.01, 0, 0.214, 0.059, 0.214);
    for (let i = 0; i < flights * 2; i++) {
      const y = (i * rise) / (flights * 2);
      const r = 0.319 - i * 0.015;
      disc(blue, 0, y + 0.211, 0, r, 0.262);
      for (const h of [0.111, 0.302]) ring(gold, 0, y + h, 0, r, 0.023, true);
    }
    for (let i = 1; i <= steps; i++) {
      const y = dy * i,
        a = -da * i;
      at(
        0,
        y,
        0,
        () => {
          add(nose, walnut, 0, -0.062, 0);
          add(step, [0xd7995d, 0xda9154, 0xe3aa6b, 0xcd8753][i % 4]);
          for (const z of [0.698, 1.84])
            stud(kit, gold, 0, 0.001, z, 0.025, 0.007);
        },
        a,
      );
    }
    // Stop the banister short of the hatch so it doesn't cross the
    // climber's face as the camera looks out over the balcony.
    const last = steps - 2;
    for (let i = 0; i <= last; i += 2) {
      at(
        0,
        i * dy,
        0,
        () => {
          rod(navy, [0, 0, 0.561], [0, 0.788, 0.561], 0.031);
          for (const h of [0.077, 0.578])
            stud(kit, gold, 0, h, 0.561, 0.056, 0.043);
          if (i === last) oval(gold, 0, 0.8, 0.561, 0.078, 0.084, 0.078);
        },
        -i * da,
      );
    }
    const rail = (r, h) =>
      Array.from({ length: last + 1 }, (_, i) =>
        radial(-i * da, r, i * dy + h),
      );
    curve(walnut, rail(0.561, 0.781), 0.056, steps * 2);
    curve(gold, rail(0.561, 0.831), 0.018, steps * 2);
    curve(navy, rail(0.561, 0.455), 0.022, steps * 2);
    // A lantern at each quarter-turn gives a visual rhythm to the ascent.
    for (let i = 0; i <= last; i += perTurn / 4) {
      const a = -i * da;
      at(
        0,
        i * dy,
        0,
        () => {
          disc(navy, 0, 0.871, 0.561, 0.101, 0.076);
          oval(lamp, 0, 0.979, 0.561, 0.087, 0.134, 0.087);
          disc(gold, 0, 1.077, 0.561, 0.115, 0.045);
          oval(blue, 0, 1.094, 0.561, 0.101, 0.054, 0.101);
          oval(gold, 0, 1.152, 0.561, 0.033, 0.037, 0.033);
        },
        a,
      );
    }
    kit.finish();
  }

  // Continue the carpentry onto the gallery so the far railing and the
  // last treads are already in view when the walker reaches the hatch.
  function buildGallery(kit) {
    const { at, add, ring, rod, unit, oval } = kit;
    const n = 40;
    const plank = unit("deck", () =>
      wedge(tau / n - 0.008, 1.716, 2.749, 0.052, 0.004),
    );
    for (let i = 0; i < n; i++) {
      at(
        0,
        rise,
        0,
        () => {
          add(
            plank,
            [0xc89068, 0xd19a70, 0xd09b72, 0xc98d61][i % 4],
            0,
            0.015,
            0,
          );
          stud(kit, butter, 0, 0.016, 2.57, 0.026, 0.008);
          if (i % 2 === 0) {
            rod(navy, [0, -0.072, 2.76], [0, 0.803, 2.76], 0.065);
            oval(gold, 0, 0.822, 2.76, 0.102, 0.069, 0.102);
            oval(gold, 0, 0.118, 2.76, 0.084, 0.047, 0.084);
          }
        },
        (tau * i) / n - originalBeaconSite.yaw,
      );
    }
    ring(navy, 0, rise - 0.076, 0, 2.779, 0.095, true);
    ring(gold, 0, rise + 0.013, 0, 1.748, 0.019, true);
    ring(navy, 0, rise + 0.315, 0, 2.76, 0.074, true);
    ring(oak, 0, rise + 0.746, 0, 2.76, 0.084, true);
  }

  // Keep the far half of the timber lining, with actual openings onto the
  // ocean. One world-space cut follows the camera instead of popping whole
  // wall panels in and out at every tread.
  const sight = { value: vec() };
  function buildLining(root) {
    const wall = group(root);
    const kit = miniatureKit(wall);
    const { at, box, add, unit, ring, rod, oval, curve, lamp } = kit;
    const count = 12,
      depth = 2.04,
      width = 2 * depth * Math.tan(PI / count),
      height = rise / flights;
    const windowFrame = unit("porthole", () => {
      const shape = new T.Shape();
      shape.moveTo(-width / 2, -0.53);
      shape.lineTo(width / 2, -0.53);
      shape.lineTo(width / 2, 0.53);
      shape.lineTo(-width / 2, 0.53);
      shape.closePath();
      const hole = new T.Path();
      hole.absarc(0, 0, 0.359, 0, tau, true);
      shape.holes.push(hole);
      return new T.ExtrudeGeometry(shape, {
        depth: 0.127,
        bevelEnabled: false,
        curveSegments: 18,
      }).translate(0, 0, -0.064);
    });
    function port() {
      add(windowFrame, cream);
      ring(navy, 0, 0, 0.062, 0.409, 0.083);
      ring(gold, 0, 0, 0.127, 0.381, 0.043);
      for (let j = 0; j < 8; j++) {
        const a = (tau * j) / 8;
        stud(kit, butter, 0.449 * cos(a), 0.449 * sin(a), 0.127, 0.024, 0.024);
      }
      for (const roll of [0, PI / 2]) {
        at(
          0,
          0,
          0.062,
          () => box(gold, 0, 0, 0, 0.704, 0.032, 0.04, 0.012),
          0,
          0,
          roll,
        );
      }
    }
    function floatRing() {
      curve(
        oak,
        [
          [-0.247, 0.16, 0.135],
          [0, 0.423, 0.111],
          [0.247, 0.16, 0.135],
        ],
        0.016,
      );
      oval(gold, 0, 0.423, 0.107, 0.041, 0.045, 0.048);
      ring(scarlet, 0, 0, 0.155, 0.31, 0.095);
      const stripe = unit(
        "buoy stripe",
        () => new T.TorusGeometry(0.31, 0.101, 10, 5, 0.416),
      );
      for (let i = 0; i < 4; i++)
        at(0, 0, 0.155, () => add(stripe, linen), 0, 0, (PI / 2) * i - 0.208);
    }
    function bunting() {
      const pennant = unit("flag", () => {
        const shape = new T.Shape();
        shape.moveTo(-0.11, 0);
        shape.lineTo(0.11, 0);
        shape.lineTo(0, -0.257);
        shape.closePath();
        return new T.ExtrudeGeometry(shape, {
          depth: 0.012,
          bevelSize: 0.014,
          bevelThickness: 0.014,
          bevelSegments: 2,
        });
      });
      curve(
        navy,
        [
          [-width / 2, 0.095, 0.105],
          [0, -0.037, 0.105],
          [width / 2, 0.095, 0.105],
        ],
        0.019,
      );
      for (let f = -1; f <= 1; f++) {
        at(
          f * 0.307,
          0.044 * f * f - 0.042,
          0.115,
          () => add(pennant, [scarlet, gold, jade][f + 1]),
          0,
          0,
          f * 0.26,
        );
        oval(
          lamp,
          f * 0.307,
          0.044 * f * f - 0.036,
          0.166,
          0.024,
          0.033,
          0.026,
        );
      }
    }
    for (let i = 0; i < count; i++) {
      const a = (-i * tau) / count;
      at(
        ...radial(a, depth, 0),
        () => {
          const c = i % 2 ? 0xf9dfb0 : 0xffe6bf;
          const segment = (from, to, color = c) => {
            if (to > from)
              box(
                color,
                0,
                (from + to) / 2,
                0,
                width + 0.026,
                to - from + 0.012,
                0.135,
                0.023,
              );
          };
          let y = 0;
          for (let level = 0; level < flights; level++) {
            const base = height * (level + i / count);
            const center = base + 1.171;
            if (i === 0 && level === 0) {
              segment(2.103, 2.31, blue);
              y = 2.31;
              continue;
            }
            if (center + 0.55 > rise) break;
            segment(y, base + 0.1);
            segment(base + 0.1, base + 0.564, i % 2 ? blue : jade);
            box(navy, 0, base + 0.12, 0.074, width + 0.058, 0.13, 0.083, 0.027);
            box(
              gold,
              0,
              base + 0.591,
              0.078,
              width + 0.064,
              0.082,
              0.086,
              0.029,
            );
            segment(base + 0.564, center - 0.53);
            if (i % 3 === 1) at(0, center, 0, port);
            else {
              segment(center - 0.53, center + 0.53);
              if (i % 6 === 3) at(0, center, 0, floatRing);
              if (i % 3 === 2) at(0, center + 0.33, 0, bunting);
            }
            y = center + 0.53;
          }
          segment(y, rise - 0.18);
          segment(rise - 0.18, rise, blue);
          box(oak, width * 0.5, rise * 0.5, 0.076, 0.073, rise, 0.093, 0.027);
        },
        a + PI,
      );
    }
    kit.parent = trim;
    buildGallery(kit);
    kit.finish();
    for (const obj of [...wall.children, ...trim.children]) {
      obj.castShadow = false;
    }
    for (const obj of wall.children) {
      const mat = obj.material;
      if (mat.emissive) mat.emissive.set(0x463222);
      const prepare = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => "lighthouse-lining";
      mat.onBeforeCompile = (shader) => {
        prepare(shader);
        shader.uniforms.sight = sight;
        shader.vertexShader =
          "varying vec2 liningPosition;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nliningPosition=(modelMatrix*vec4(position,1.)).xz;",
          );
        shader.fragmentShader =
          "varying vec2 liningPosition; uniform vec3 sight;\n" +
          shader.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            "#include <clipping_planes_fragment>\nif(dot(sight.xy,liningPosition)>sight.z)discard;",
          );
      };
    }
  }

  let inside, trim;
  function viewAt(s) {
    if (s == null) {
      if (trim?.visible) {
        trim.visible = inside.visible = false;
        beaconShell.foundation.visible =
          beaconShell.walls.visible =
          beaconShell.rail.visible =
          beaconShell.lantern.visible =
          sweepLight.visible =
            true;
      }
      return;
    }
    if (!inside) {
      inside = group();
      inside.name = "Keeper's stair";
      trim = group();
      trim.name = "Lookout";
      buildStair(inside);
      buildLining(inside);
    }
    // A partner can move the lighthouse even after this visit began.
    // Preserve the climb distance and keep both interior roots attached.
    inside.position.set(b.x, b.floor, b.z);
    inside.rotation.y = b.yaw;
    trim.position.copy(inside.position);
    trim.rotation.y = b.yaw;
    trim.visible = true;
    const p = point(s),
      onDeck = s >= end;
    const turn = max(0, s - top) / gallery;
    const total = tau * flights;
    // On the last half turn, hold the horizon in place. The walker turns
    // out towards the coast and the exterior railing comes into view.
    const climbing = b.yaw - min(total * phase(s), total - PI);
    const azimuth = s >= top ? yaw - turn : climbing;
    const look = smooth(
      (s - end + helix / (2 * flights)) / (helix / (2 * flights)),
    );
    const overRail = 0.54 * smooth(cos(yaw - b.yaw));
    const angle =
      s >= top
        ? clamp(0.17 + pitch, overRail - 0.08, 1.14)
        : 0.39 - 0.075 * look;
    const distance = clamp(zoom, 2.48, 5.63);
    const u = sin(azimuth),
      v = cos(azimuth);
    const aim = vec(p.x, p.y + 0.54 + 0.319 * look, p.z);
    const reach = distance * cos(angle);
    camera.position.set(
      aim.x + reach * u,
      aim.y + distance * sin(angle),
      aim.z + reach * v,
    );
    camera.lookAt(aim);
    sight.value.set(u, v, u * b.x + v * b.z + (onDeck ? 3 : 0.72));

    // Keep the real lantern when seen from outside. Peel it away when the
    // camera would otherwise be inside the lamp or looking through its lens.
    const along = clamp((b.x - p.x) * u + (b.z - p.z) * v, 0, reach);
    const clear = hypot(p.x + u * along - b.x, p.z + v * along - b.z) > 1.65;
    inside.visible = !onDeck;
    beaconShell.foundation.visible =
      beaconShell.walls.visible =
      beaconShell.rail.visible =
        onDeck;
    beaconShell.lantern.visible = sweepLight.visible = onDeck && clear;
    return distance;
  }
  return { point, heading, top, lap, view: viewAt };
})();
