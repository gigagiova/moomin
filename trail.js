"use strict";
// Icons are carved on both faces. Each arrow actually points at a discovery,
// so guests can follow the same trail without opening a map or reading a sign.
{
  const { oval, post, turn, cord, solid, patch } = story;
  const milk = 0xfff0cf,
    honey = 0xffbc47,
    wood = 0x9b593a,
    red = 0xe9493f,
    teal = 0x258578;
  const signPaint = {
    tea: 0xc94252,
    camp: 0x26724d,
    sea: 0x27819c,
    theatre: 0xcc5142,
    comet: 0x474078,
    herbarium: 0x38856b,
    pond: 0x238477,
  };
  const outline = new T.Shape();
  outline.moveTo(-0.12, -0.093);
  outline.lineTo(0.49, -0.103);
  outline.quadraticCurveTo(0.485, -0.207, 0.55, -0.155);
  outline.lineTo(0.741, -0.024);
  outline.quadraticCurveTo(0.77, 0, 0.732, 0.029);
  outline.lineTo(0.55, 0.16);
  outline.quadraticCurveTo(0.485, 0.209, 0.49, 0.103);
  outline.lineTo(-0.12, 0.093);
  outline.quadraticCurveTo(-0.19, 0, -0.12, -0.093);
  const arrow = new T.ExtrudeGeometry(outline, {
    depth: 0.052,
    bevelSize: 0.023,
    bevelThickness: 0.023,
    bevelSegments: 3,
    curveSegments: 4,
  });
  const flag = new T.Shape();
  flag.moveTo(-0.009, 0.087);
  flag.lineTo(-0.091, -0.019);
  flag.lineTo(-0.009, -0.019);
  const sail = new T.ShapeGeometry(flag);
  function badge(parent, id) {
    const bead = (c, x, y, w, h = w) =>
      oval(parent, c, x, y, 0, w, h, 0.014, 9, 5);
    const line = (points) =>
      cord(
        parent,
        milk,
        0.011,
        points.map(([x, y]) => [x, y, 0]),
        9,
        5,
      );
    switch (id) {
      case "pond":
        bead(0x9cd45c, 0, -0.055, 0.129, 0.032);
        for (let i = -2; i <= 2; i++) {
          const petal = oval(
            parent,
            abs(i) === 2 ? 0xff8eab : i ? 0xffbfd2 : milk,
            i * 0.036,
            0.027 - abs(i) * 0.019,
            0.016,
            0.03,
            0.071,
            0.016,
            10,
            7,
          );
          petal.rotation.z = -i * 0.55;
        }
        oval(parent, honey, 0, -0.028, 0.034, 0.033, 0.022, 0.014);
        break;
      case "camp":
        line([
          [-0.09, -0.061],
          [0, 0.07],
          [0.09, -0.061],
          [-0.09, -0.061],
        ]);
        line([
          [0, 0.062],
          [0, -0.061],
        ]);
        break;
      case "tea":
        bead(milk, 0, -0.011, 0.088, 0.05);
        line([
          [0.067, 0.032],
          [0.114, 0.035],
          [0.112, -0.018],
          [0.082, -0.034],
        ]);
        line([
          [-0.102, -0.065],
          [0, -0.071],
          [0.101, -0.065],
        ]);
        bead(honey, 0, 0.058, 0.031, 0.011);
        break;
      case "sea":
      case "theatre":
        solid(parent, sail, milk);
        solid(parent, sail, honey).scale.set(-0.86, 0.8, 1);
        bead(milk, 0, -0.05, 0.113, 0.019);
        break;
      case "comet":
        bead(honey, 0, 0, 0.018, 0.082);
        bead(milk, 0, 0, 0.074, 0.018);
        bead(milk, -0.084, 0.043, 0.013);
        bead(honey, 0.1, -0.027, 0.017);
        break;
      case "herbarium":
        for (let i = 0; i < 5; i++)
          bead(
            milk,
            0.047 * sin((tau * i) / 5),
            0.047 * cos((tau * i) / 5),
            0.028,
          );
        bead(honey, 0, 0, 0.029);
    }
  }
  function pointer(x, z, ...to) {
    const { root, block } = story.site("Waypost", x, z, 19);
    const h = 0.93 + 0.344 * (to.length - 1);
    pool(x, z, 0.44, 0.74);
    block(0, 0, 0.092, h + 0.36);
    post(root, wood, 0, h * 0.5, 0, 0.081, h + 0.47, 0.064);
    turn(
      root,
      0xe29d5e,
      0,
      -0.117,
      0,
      [
        [0.13, 0],
        [0.124, 0.29],
        [0.104, 0.32],
        [0.088, 0.38],
      ],
      12,
    );
    post(root, honey, 0, h + 0.19, 0, 0.083, 0.061);
    // A red toadstool finial echoes the little mushroom rings along the lane.
    oval(root, milk, 0, h + 0.288, 0, 0.086, 0.128, 0.09);
    oval(root, red, 0, h + 0.375, 0, 0.173, 0.108, 0.174);
    for (let i = 0; i < 6; i++)
      oval(
        root,
        milk,
        0.134 * sin((i * PI) / 3),
        h + 0.438,
        0.134 * cos((i * PI) / 3),
        0.025,
        0.019,
        0.025,
        7,
        5,
      );
    to.forEach((id, i) => {
      const target =
        id === "pond" ? lilyPond : story.sites.find((s) => s.sound === id);
      const arm = group(root);
      arm.position.y = h - 0.344 * i;
      arm.rotation.order = "YXZ";
      arm.rotation.y = Math.atan2(z - target.z, target.x - x);
      arm.rotation.z = 0.036 + 0.057 * sin(i * 4 + x);
      if (id === "pond") arm.scale.setScalar(1.32);
      solid(arm, arrow, signPaint[id], 0, 0, -0.026);
      for (const side of [-1, 1]) {
        const face = group(arm);
        face.position.set(0.298, 0, side * 0.052);
        face.rotation.y = side < 0 ? PI : 0;
        badge(face, id);
        oval(arm, honey, 0.096, 0, side * 0.053, 0.023, 0.023, 0.014, 8, 4);
      }
    });
  }
  pointer(-3.64, 14.72, "comet", "tea");
  pointer(0.31, 11.45, "pond");
  pointer(8.42, -9.41, "tea", "sea", "camp");
  pointer(-17, 11, "comet", "camp");
  pointer(-24.8, -11.8, "comet", "tea");
  pointer(-49.9, 12.6, "theatre", "comet", "herbarium");
  pointer(-43.7, -18.8, "comet", "herbarium");
  pointer(-80.8, -51.9, "comet", "theatre");
  pointer(-9.6, 55.9, "herbarium", "camp");

  // A flotilla of folded-paper boats follows the current under all three
  // bridges. Derive position from the room clock so nobody has to host them.
  const flotilla = story.site("Paper boats", -47, 0, 85);
  flotilla.roaming = true;
  const boats = [];
  for (let i = 0; i < 8; i++) {
    const boat = flotilla.layer(flotilla.root);
    boats.push(boat);
    const hue = [0x59ada8, red, 0xffac39, 0x7373bd][i % 4];
    for (const side of [-1, 1]) {
      patch(boat, side === 1 ? hue : milk, 12, 2, (u, v) => {
        const x = 2 * u - 1;
        return [
          x * (0.244 + v * 0.165),
          -0.064 + v * (0.18 + 0.082 * x * x),
          side * (1 - x * x) * (0.072 + 0.064 * v),
        ];
      });
      patch(boat, side === 1 ? milk : hue, 2, 2, (u, v) => [
        0.452 * (u - 0.5) * (1 - v),
        0.066 + (0.317 - 0.067 * u) * v,
        side * 0.071 * (1 - v),
      ]);
      cord(
        boat,
        milk,
        0.013,
        [
          [-0.407, 0.197, 0],
          [0, 0.117, side * 0.136],
          [0.407, 0.197, 0],
        ],
        12,
        5,
      );
    }
    const bob = group(boat);
    bob.position.set(0, 0.35, 0);
    post(bob, wood, 0, 0, 0, 0.012, 0.36);
    patch(bob, hue, 6, 2, (u, v) => [
      -0.242 * u,
      0.15 - 0.106 * (1 - v) * (1 - u),
      0.038 * sin(u * 4),
    ]);
    oval(bob, honey, 0, 0.186, 0, 0.026, 0.026, 0.026, 8, 5);
  }
  // A passing swimmer's wake nudges a paper boat to one side. Keep the
  // same side until clear, even when the swimmer turns across its path.
  function yieldToSwimmer(boat, x, z, actor) {
    if (actor.water.swim < 0.5) return 0;
    const p = actor.root.position;
    const d = hypot((x - p.x) * 0.59, z - p.z);
    if (d > 1.3) return 0;
    const side = Math.sign(boat.userData.drift) || (p.z > z ? -1 : 1);
    return side * 0.86 * smooth((1.3 - d) / 0.82);
  }
  flotilla.respond((time, nearest, night, dt) => {
    for (let i = 0; i < boats.length; i++) {
      const m = boats[i],
        x = ((time * 0.56 + i * 18) % 144) - 119;
      m.visible = abs(x - me.root.position.x) < 22;
      if (!m.visible) continue;
      const z = river(x) + 0.36 * sin(0.64 * x + i);
      let nudge = yieldToSwimmer(m, x, z, me);
      for (const guest of guests.values()) {
        if (!guest.state) continue;
        const push = yieldToSwimmer(m, x, z, guest.model);
        if (abs(push) > abs(nudge)) nudge = push;
      }
      const previous = m.userData.drift || 0;
      const drift = previous + (nudge - previous) * (1 - Math.exp(-dt * 9));
      m.userData.drift = abs(drift) < 0.001 ? 0 : drift;
      m.position.set(
        x + 47,
        0.022 + 0.021 * sin(2 * time + i) - flotilla.root.position.y,
        z + drift,
      );
      m.rotation.order = "YXZ";
      m.rotation.set(
        0.13 * sin(1.7 * time + i),
        -Math.atan(
          (river(x + 0.2) - river(x - 0.2)) / 0.4 + 0.23 * cos(0.64 * x + i),
        ),
        0.059 * sin(2.4 * time + i),
      );
    }
  });

  // Wind from the mills lifts painted kites on long, tied strings.
  for (const [x, z, angle] of [
    [-54, 63, 0.58],
    [-77, -50.8, -0.4],
    [8.2, -86.6, 0.24],
    [-10.5, -55.3, 1.14],
    [-12.9, 54.4, -0.92],
  ]) {
    const { root, layer, respond, block } = story.site("Wind kite", x, z, 52);
    const mast = layer(root);
    mast.position.y = 0.445;
    block(0, 0, 0.09, 0.63);
    post(root, wood, 0, 0.234, 0, 0.086, 0.7, 0.073);
    for (let i = 0; i < 4; i++)
      post(root, milk, 0, 0.404 + i * 0.03, 0, 0.09, 0.025);
    cord(
      mast,
      milk,
      0.009,
      [
        [0, 0, 0],
        [0.28, 1.44, -1.7],
        [0.39, 3.72, -3.3],
        [0, 5.88, -4.58],
      ],
      17,
      4,
    );
    const kite = group(mast);
    kite.position.set(0, 5.88, -4.58);
    kite.rotation.x = 0.46;
    const c = z > 0 ? red : teal;
    for (const side of [-1, 1])
      for (const dir of [-1, 1])
        patch(kite, side * dir > 0 ? c : honey, 4, 4, (u, v) => [
          0.83 * side * u * (1 - v),
          dir * v * (dir > 0 ? 0.81 : 1.24),
          -0.11 * sin(PI * u) * sin(PI * v),
        ]);
    for (const side of [-1, 1])
      for (const y of [0.81, -1.24])
        cord(
          kite,
          milk,
          0.019,
          [
            [side * 0.83, 0, 0],
            [0, y, 0],
          ],
          3,
          5,
        );
    oval(kite, milk, 0, 0, 0, 0.134, 0.134, 0.059);
    const ribbon = [
      [0, -1.21, 0],
      [0.33, -1.8, -0.22],
      [0.83, -2.16, -0.58],
      [1.18, -2.77, -1.08],
      [1.83, -3.17, -1.32],
    ];
    cord(kite, milk, 0.014, ribbon, 20, 5);
    for (const [u, v, w] of ribbon.slice(1))
      for (const side of [-1, 1])
        oval(
          kite,
          c,
          u + side * 0.096,
          v,
          w,
          0.123,
          0.064,
          0.04,
          8,
          5,
        ).rotation.z = 0.34 * side;
    respond((t) => {
      mast.rotation.order = "YXZ";
      mast.rotation.y = angle + 0.21 * sin(0.61 * t + z);
      mast.rotation.x = 0.086 * sin(0.85 * t + x);
    });
  }
}
