"use strict";
// Two roadside discoveries. Their separate moving layers share the valley clock.
{
  const { oval, post, cord, turn, solid, patch } = story;
  const gold = 0xffb33e,
    honey = 0xffda73,
    cream = 0xfff0c2;
  const teal = 0x287a78,
    spruce = 0x214955,
    rose = 0xc52545;
  const sides = [-1, 1];
  function carved(parent, color, outline, x, y, z, depth, bevel) {
    return solid(
      parent,
      new T.ExtrudeGeometry(outline, {
        depth,
        bevelEnabled: true,
        bevelSize: bevel,
        bevelThickness: bevel,
        bevelSegments: 2,
        curveSegments: 5,
      }),
      color,
      x,
      y,
      z,
    );
  }
  function board(parent, color, w, h, r, y, z, d, b = 0.024) {
    const edge = new T.Shape();
    const x = w / 2,
      a = h / 2;
    edge.moveTo(-x + r, -a);
    edge.lineTo(x - r, -a);
    edge.quadraticCurveTo(x, -a, x, -a + r);
    edge.lineTo(x, a - r);
    edge.quadraticCurveTo(x, a, x - r, a);
    edge.lineTo(-x + r, a);
    edge.quadraticCurveTo(-x, a, -x, a - r);
    edge.lineTo(-x, -a + r);
    edge.quadraticCurveTo(-x, -a, -x + r, -a);
    return carved(parent, color, edge, 0, y, z, d, b);
  }

  // A midsummer play. The two curtains concertina independently, revealing
  // a little ship that pitches between two rows of wooden waves.
  {
    const { root, layer, block, respond } = story.site(
      "Theatre",
      -91.5,
      11.1,
      43,
      "theatre",
    );
    const stage = group(root),
      angle = 0.16;
    stage.rotation.y = angle;
    for (const x of [-1.12, 0, 1.12]) {
      block(x * cos(angle), -x * sin(angle), 0.81, 2.52);
      pool(
        root.position.x + x * cos(angle),
        root.position.z - x * sin(angle),
        1.38,
        0.68,
      );
    }
    const ledge = (color, w, h, y, d) => {
      const rail = board(stage, color, w, 1.5, 0.23, y, 0, d);
      rail.rotation.x = -PI / 2;
      rail.scale.y = h;
    };
    ledge(spruce, 3.54, 0.9, -0.21, 0.48);
    ledge(gold, 3.62, 0.96, 0.19, 0.075);
    ledge(0xb76641, 3.74, 1.04, 0.28, 0.11);
    // High arched night sky, enclosed at the back and open at the sides.
    const arch = new T.Shape();
    arch.moveTo(-1.54, 0.38);
    arch.lineTo(-1.54, 2.24);
    arch.quadraticCurveTo(0, 2.92, 1.54, 2.24);
    arch.lineTo(1.54, 0.38);
    arch.closePath();
    carved(stage, 0x344379, arch, 0, 0, -0.55, 0.09, 0.04);
    // The path from the bridge passes behind the stage first. The reverse
    // of the painted night sky is a sunrise over a scalloped sea.
    const back = group(stage);
    back.rotation.y = PI;
    back.position.z = -0.598;
    const sunDisk = group(back);
    sunDisk.position.y = 1.41;
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14;
      oval(
        sunDisk,
        i % 2 ? honey : gold,
        0.503 * sin(a),
        0.503 * cos(a),
        0.01,
        0.066,
        i % 2 ? 0.15 : 0.19,
        0.04,
        8,
        4,
      ).rotation.z = -a;
    }
    oval(sunDisk, 0xf07542, 0, 0, 0.026, 0.419, 0.419, 0.065, 20, 8);
    oval(sunDisk, honey, 0, 0, 0.055, 0.38, 0.38, 0.072, 20, 8);
    for (const side of sides) {
      for (let i = -1; i < 2; i++) {
        oval(
          back,
          cream,
          side * (0.91 + i * 0.146),
          1.46 - 0.31 * side,
          0.043,
          0.144,
          i === 0 ? 0.146 : 0.083,
          0.056,
          9,
          5,
        );
      }
    }
    for (let i = 0; i < 3; i++) {
      const wave = (u, v) => [
        2.98 * (u - 0.5),
        0.413 + v * (0.69 - i * 0.178 + 0.086 * sin(8 * PI * u + 2.2 * i)),
        0.052 + 0.042 * i,
      ];
      patch(back, [0x45afbd, 0x287a95, teal][i], 44, 2, wave);
      cord(
        back,
        i === 2 ? honey : 0x9fe0d5,
        0.016,
        Array.from({ length: 25 }, (_, j) => wave(j / 24, 1)),
        36,
        4,
      );
    }
    const moon = new T.Shape();
    moon.moveTo(0.01, 0.27);
    moon.bezierCurveTo(-0.5, 0.14, -0.17, -0.54, 0.24, -0.12);
    moon.bezierCurveTo(-0.01, -0.23, -0.15, 0.11, 0.01, 0.27);
    carved(stage, cream, moon, -0.64, 1.54, -0.424, 0.04, 0.011);
    for (const [x, y, r] of [
      [-0.31, 1.7, 0.043],
      [0.49, 1.64, 0.075],
      [0.85, 1.5, 0.045],
      [0.69, 1.22, 0.056],
      [-0.44, 1.11, 0.056],
      [-0.08, 1.87, 0.05],
    ]) {
      for (const z of [0, PI / 2])
        oval(stage, honey, x, y, -0.395, r * 0.34, r, 0.017, 6, 4).rotation.z =
          z;
    }
    for (const side of sides) {
      const x = side * 1.52;
      for (const z of [-0.49, 0.405]) {
        turn(
          stage,
          teal,
          x,
          0,
          z,
          [
            [0.15, 0.37],
            [0.16, 0.5],
            [0.13, 0.53],
            [0.099, 0.58],
            [0.119, 1],
            [0.09, 1.91],
            [0.104, 2.06],
            [0.148, 2.12],
            [0.15, 2.28],
          ],
          12,
        );
        for (const y of [0.53, 2.09])
          post(stage, gold, x, y, z, 0.148, 0.053, 0.138, 12);
        oval(stage, honey, x, 2.39, z, 0.112, 0.175, 0.112, 10, 7);
      }
    }
    // A bowed canopy and three gathered swags edged in braid.
    const rise = (x) => 2.295 + 0.274 * cos(x * 0.916);
    const roof = (u, v) => {
      const x = (u - 0.5) * 3.49;
      return [x, rise(x), 1.36 * v - 0.69];
    };
    patch(stage, spruce, 24, 2, roof);
    for (const v of [0, 1])
      cord(
        stage,
        gold,
        0.058,
        Array.from({ length: 13 }, (_, i) => roof(i / 12, v)),
        24,
      );
    for (const side of sides) {
      cord(
        stage,
        gold,
        0.058,
        [roof((side + 1) / 2, 0), roof((side + 1) / 2, 1)],
        2,
        8,
      );
      oval(
        stage,
        honey,
        side * 1.745,
        rise(1.745),
        0.67,
        0.077,
        0.077,
        0.077,
        8,
        5,
      );
    }
    for (let i = 0; i < 3; i++) {
      const swag = (u, v) => {
        const x = i - 1.515 + 1.03 * u;
        const arc = sin(PI * u);
        return [
          x,
          rise(x) - 0.02 - v * (0.21 + 0.22 * arc),
          0.56 + 0.07 * arc + 0.045 * sin(3 * PI * v),
        ];
      };
      patch(stage, i === 1 ? 0xeb3c4f : rose, 18, 9, swag);
      cord(
        stage,
        honey,
        0.025,
        Array.from({ length: 9 }, (_, j) => swag(j / 8, 1)),
        15,
      );
    }
    // A gilded star sits proud of the canopy.
    const star = new T.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.13 : 0.25,
        a = (i * PI) / 5;
      if (!i) star.moveTo(0, r);
      else star.lineTo(sin(a) * r, cos(a) * r);
    }
    star.closePath();
    oval(stage, teal, 0, 2.52, 0.62, 0.34, 0.34, 0.088, 18, 9);
    carved(stage, honey, star, 0, 2.52, 0.713, 0.025, 0.02);
    for (const side of sides) {
      for (let i = 1; i <= 5; i++) {
        const x = side * (0.216 + i * 0.249);
        oval(stage, honey, x, rise(x), 0.725, 0.044, 0.044, 0.037, 8, 4);
      }
    }
    for (const x of [-1.47, -1.05, -0.63, -0.21, 0.21, 0.63, 1.05, 1.47]) {
      post(stage, spruce, x, 0.436, 0.642, 0.074, 0.061, 0.084, 8);
      oval(stage, cream, x, 0.49, 0.642, 0.069, 0.083, 0.069, 8, 5);
    }
    const curtains = sides.map((side) => {
      const panel = layer(root);
      panel.rotation.y = angle;
      panel.position
        .set(side * 1.43, 0.44, 0.33)
        .applyAxisAngle(vec(0, 1, 0), angle);
      const drape = (u, v) => {
        const fold = cos(9 * PI * u - 0.46 * sin(v * PI));
        return [
          -side * u * (1.46 - 0.042 * sin(v * PI)),
          1.92 * v + 0.023 * fold * (1 - v),
          0.066 * fold + 0.033 * sin(v * PI),
        ];
      };
      patch(panel, side > 0 ? 0xc9284a : 0xd32b46, 36, 9, drape);
      cord(
        panel,
        gold,
        0.022,
        Array.from({ length: 37 }, (_, i) => drape(i / 36, 0.048)),
        36,
        5,
      );
      return panel;
    });
    for (const side of sides) {
      const edge = (u, v) => {
        const x = 2.92 * (u - 0.5);
        const curl = cos((u * 6 + side * 0.1) * tau);
        return [
          x,
          0.402 + v * (0.34 - 0.066 * side - 0.077 * curl),
          side * 0.216 + 0.025 * v,
        ];
      };
      patch(stage, side > 0 ? 0x159ba1 : 0x23749a, 48, 2, edge);
      cord(
        stage,
        side > 0 ? 0x99ecda : 0x78c6e7,
        0.027,
        Array.from({ length: 37 }, (_, i) => edge(i / 36, 1)),
        48,
        5,
      );
    }
    const ship = layer(root);
    ship.rotation.y = angle;
    const hull = new T.Shape();
    hull.moveTo(-0.48, 0.083);
    hull.quadraticCurveTo(0, 0.01, 0.46, 0.085);
    hull.quadraticCurveTo(0.36, -0.16, 0.24, -0.16);
    hull.lineTo(-0.24, -0.16);
    hull.quadraticCurveTo(-0.42, -0.16, -0.48, 0.083);
    carved(ship, 0xbf4a2f, hull, 0, 0, -0.09, 0.135, 0.022);
    cord(
      ship,
      honey,
      0.022,
      [
        [-0.48, 0.084, 0.063],
        [0, 0.05, 0.063],
        [0.46, 0.085, 0.063],
      ],
      12,
    );
    for (const x of [-0.22, 0, 0.22])
      oval(ship, cream, x, -0.026, 0.067, 0.041, 0.045, 0.02, 8, 4);
    post(ship, 0x603e42, 0.025, 0.519, -0.05, 0.029, 0.97, 0.019);
    for (const side of sides) {
      patch(ship, side > 0 ? cream : 0xffae46, 8, 8, (u, v) => [
        0.025 + side * u * (1 - v) * 0.43,
        0.14 + v * (side > 0 ? 0.64 : 0.75) + 0.047 * u * u * (1 - v),
        -0.04 + 0.111 * sin(PI * u) * (1 - v),
      ]);
    }
    patch(ship, 0xff5244, 6, 2, (u, v) => [
      0.025 + 0.32 * u,
      0.986 - 0.127 * (1 - u) * v - 0.041 * u,
      0.038 * sin(u * tau),
    ]);
    let opened = 0;
    respond((t, d, night, dt) => {
      opened +=
        (smooth((5.15 - d) / 1.82) - opened) * (1 - Math.exp(-dt * 2.7));
      const part = smooth(opened);
      for (const panel of curtains) panel.scale.x = 1 - 0.781 * part;
      const x = 0.238 * sin(1.3 * t) * part;
      ship.position.set(
        x * cos(angle),
        0.761 + 0.057 * sin(2.6 * t + 0.6),
        -x * sin(angle),
      );
      ship.rotation.z = 0.116 * sin(2.6 * t);
    });
  }
  // An old travelling case serves as the botanist's field desk. A visitor
  // coaxes a live butterfly down towards the dry flowers in the album.
  {
    const { root, layer, block, respond, groundAt } = story.site(
      "Herbarium",
      -53.4,
      54.2,
      28,
      "herbarium",
    );
    const desk = group(root);
    const angle = 1.6;
    desk.rotation.y = angle;
    for (const x of [-0.54, 0, 0.54]) {
      block(x * cos(angle), -x * sin(angle), 0.47, 1.26);
      pool(
        root.position.x + x * cos(angle),
        root.position.z - x * sin(angle),
        0.83,
        0.77,
      );
    }
    const hide = 0x9d4739,
      seafoam = 0x3e9d8c;
    for (const side of sides) {
      // The rounded feet reach below the turf on both sides of the trail.
      for (const z of [-0.28, 0.28]) {
        const x = side * 0.62;
        const y = groundAt(
          x * cos(angle) + z * sin(angle),
          z * cos(angle) - x * sin(angle),
        );
        turn(
          desk,
          hide,
          x,
          y - 0.06,
          z,
          [
            [0.09, 0],
            [0.112, 0.1],
            [0.096, 0.18 - y],
            [0.065, 0.24 - y],
            [0.09, 0.34 - y],
          ],
          10,
        );
      }
    }
    board(desk, teal, 1.72, 0.45, 0.104, 0.468, -0.394, 0.788, 0.056);
    board(desk, seafoam, 1.765, 0.11, 0.047, 0.728, -0.398, 0.796, 0.047);
    for (const side of sides) {
      const x = 0.614 * side;
      const strap = board(
        desk,
        hide,
        0.114,
        0.483,
        0.04,
        0.502,
        -0.436,
        0.869,
        0.028,
      );
      strap.position.x = x;
      const buckle = board(
        desk,
        honey,
        0.136,
        0.14,
        0.037,
        0.58,
        0.444,
        0.023,
        0.013,
      );
      buckle.position.x = x;
      oval(desk, spruce, x, 0.57, 0.481, 0.028, 0.023, 0.009, 8, 4);
      oval(desk, gold, side * 0.226, 0.53, 0.478, 0.071, 0.071, 0.052, 9, 5);
    }
    cord(
      desk,
      0x663444,
      0.041,
      [
        [-0.226, 0.53, 0.498],
        [-0.2, 0.417, 0.542],
        [0, 0.402, 0.551],
        [0.2, 0.417, 0.542],
        [0.226, 0.53, 0.498],
      ],
      14,
      8,
    );

    // Gently curled pages and a pressed specimen on each leaf.
    const book = group(desk);
    book.position.set(-0.249, 1.065, 0.173);
    book.rotation.x = -0.656;
    const leather = 0x8c385d;
    board(book, leather, 1.042, 0.658, 0.046, 0, -0.038, 0.052, 0.022);
    post(book, leather, 0, 0, 0.011, 0.036, 0.69, 0.036, 10);
    for (const side of sides) {
      const warp = (u) =>
        0.036 + 0.049 * sin(PI * u * 0.91) + 0.025 * smooth(u * 8);
      patch(book, cream, 12, 4, (u, v) => [
        side * u * 0.5,
        0.605 * (v - 0.5),
        warp(u),
      ]);
      patch(book, 0xf5c996, 12, 2, (u, v) => [
        side * u * 0.5,
        -0.3025,
        0.024 + v * (warp(u) - 0.024),
      ]);
      patch(book, cream, 2, 2, (u, v) => [
        side * 0.5,
        0.605 * (v - 0.5),
        0.024 + u * (warp(1) - 0.024),
      ]);
      const flower = group(book);
      flower.position.set(side * 0.257, 0.054, 0.115);
      flower.rotation.z = side * 0.217;
      cord(flower, 0x427555, 0.009, [
        [0.047, -0.193, 0.001],
        [-0.012, -0.066, 0],
        [0, 0.088, 0],
      ]);
      for (const s of sides)
        oval(
          flower,
          0x7aa439,
          s * 0.04,
          -0.071 + s * 0.032,
          0.004,
          0.064,
          0.029,
          0.009,
          9,
          4,
        ).rotation.z = s * 0.62;
      const n = side > 0 ? 5 : 8;
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n;
        oval(
          flower,
          side > 0 ? 0xc45589 : 0xfffdfd,
          0.062 * sin(a),
          0.089 + 0.062 * cos(a),
          0.011,
          0.036,
          0.057,
          0.014,
          8,
          4,
        ).rotation.z = -a;
      }
      oval(flower, gold, 0, 0.089, 0.023, 0.043, 0.043, 0.02, 8, 4);
      // Two tiny ink strokes and an herbarium number tab.
      for (const y of [-0.214, -0.248])
        oval(
          book,
          0xb36a48,
          side * 0.23,
          y,
          0.118,
          y < -0.23 ? 0.063 : 0.1,
          0.005,
          0.003,
          8,
          4,
        );
    }
    cord(
      book,
      rose,
      0.015,
      [
        [0, 0.312, 0.058],
        [0.012, 0, 0.061],
        [0.01, -0.32, 0.066],
        [0.026, -0.355, 0.105],
      ],
      9,
      5,
    );
    // Glazed collecting pots with cork stoppers and paper seals.
    function jar(x, z, sz, body) {
      const pot = group(desk);
      pot.position.set(x, 0.828, z);
      pot.scale.setScalar(sz);
      turn(
        pot,
        body,
        0,
        0,
        0,
        [
          [0.04, 0],
          [0.156, 0],
          [0.182, 0.04],
          [0.189, 0.109],
          [0.189, 0.373],
          [0.172, 0.427],
          [0.121, 0.459],
          [0.122, 0.49],
          [0.14, 0.493],
          [0.14, 0.533],
          [0.1, 0.534],
        ],
        16,
      );
      post(pot, 0xd18d56, 0, 0.534, 0, 0.094, 0.1, 0.112);
      post(pot, 0xe6b781, 0, 0.582, 0, 0.114, 0.012);
      post(pot, cream, 0, 0.235, 0, 0.192, 0.139, 0.192, 16);
      oval(pot, hide, 0.001, 0.238, 0.191, 0.047, 0.047, 0.013, 8, 5);
      oval(pot, honey, 0.001, 0.238, 0.206, 0.019, 0.019, 0.008, 8, 4);
      oval(
        pot,
        0xffffed,
        -0.091,
        0.378,
        0.166,
        0.021,
        0.051,
        0.011,
        9,
        5,
      ).rotation.x = -0.22;
      oval(pot, 0xffffed, -0.085, 0.33, 0.173, 0.015, 0.013, 0.008, 8, 4);
    }
    jar(0.56, -0.119, 1.15, 0x78cad3);
    jar(0.447, 0.221, 0.705, 0xa981c5);
    jar(0.727, 0.228, 0.535, 0xff8653);

    // Curved willow handle and a drooping bell of knotted cotton mesh.
    const net = group(desk);
    net.position.set(-0.56, 1.918, -0.247);
    net.rotation.z = -0.249;
    net.rotation.x = 0.232;
    const weave = (u, v) => {
      const r = 0.419 * (1 - 0.15 * v - 0.85 * v ** 3);
      return [
        cos(u) * r - 0.304 * v * v,
        sin(u) * r - 0.548 * v ** 2,
        -0.662 * sin(v * 1.35),
      ];
    };
    cord(
      net,
      hide,
      0.037,
      [
        [0, -0.403, 0],
        [-0.036, -0.966, 0],
        [0.019, -1.27, 0.048],
        [0.146, -1.94, 0.209],
      ],
      14,
      8,
    );
    cord(
      desk,
      hide,
      0.029,
      [
        [-0.875, 0.641, -0.396],
        [-0.856, 0.624, -0.519],
        [-0.714, 0.632, -0.517],
        [-0.689, 0.654, -0.417],
      ],
      10,
      6,
    );
    post(net, gold, 0, -0.461, 0, 0.06, 0.142, 0.061);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * tau;
      cord(
        net,
        cream,
        0.008,
        Array.from({ length: 9 }, (_, j) => weave(a, j / 8)),
        10,
        4,
      );
    }
    const loop = (v) =>
      Array.from({ length: 20 }, (_, i) => weave((i / 20) * tau, v));
    for (let i = 1; i < 6; i++)
      cord(net, cream, 0.007, loop(i / 6), 24, 4, true);
    cord(net, 0xb66534, 0.034, loop(0), 32, 8, true);
    cord(net, honey, 0.013, loop(0), 32, 6, true).position.z = 0.031;
    // The hinges follow one translation so there is no gap between wings.
    const wings = sides.map((side) => {
      const wing = layer(root);
      if (side < 0) {
        oval(wing, spruce, 0, 0, 0, 0.022, 0.097, 0.022, 10, 5);
        for (const s of sides)
          cord(
            wing,
            spruce,
            0.004,
            [
              [0, 0.066, 0],
              [0.016 * s, 0.11, 0],
              [0.041 * s, 0.13, 0],
            ],
            5,
            4,
          );
      }
      for (const i of [1, -1]) {
        const u = (i > 0 ? 0.101 : 0.081) * side;
        const a = i * side * (i > 0 ? 0.558 : 0.52);
        const y = i * 0.046,
          r = i > 0 ? 0.12 : 0.087;
        oval(wing, 0x303f78, u, y, 0, r, 0.067, 0.017, 12, 6).rotation.z = a;
        oval(
          wing,
          i > 0 ? 0x34cfdf : 0x729bf4,
          u * 0.885,
          y,
          0.012,
          r * 0.781,
          0.046,
          0.017,
          10,
          6,
        ).rotation.z = a;
        oval(wing, honey, 1.32 * u, y * 1.47, 0.024, 0.021, 0.021, 0.011, 8, 4);
      }
      return wing;
    });
    let visit = 0;
    respond((t, d, night, dt) => {
      visit += (smooth((4.25 - d) / 1.57) - visit) * (1 - Math.exp(-dt * 1.38));
      const fly = 1 - smooth(visit);
      // Bring the body against the flower on the sloped left-hand page.
      // The wings keep beating above it without crossing the paper.
      const x = -0.475 + 0.654 * cos(t * 1.42) * fly;
      const y =
        1.304 + fly * (0.672 + 0.275 * sin(t * 2.7)) + 0.006 * sin(4 * t);
      const z = 0.161 + 0.102 * fly * sin(t * 0.71);
      const spread = 0.49 + (0.214 + 0.31 * fly) * sin(16 * t);
      for (let i = 0; i < 2; i++) {
        const wing = wings[i];
        wing.position.set(
          x * cos(angle) + z * sin(angle),
          y,
          z * cos(angle) - x * sin(angle),
        );
        wing.rotation.set(
          -0.62 + 0.24 * fly,
          angle + 0.17 * sin(t * 1.38),
          0.21 * sin(t * 2.63) * fly,
          "YXZ",
        );
        wing.rotateY(-sides[i] * spread);
      }
    });
  }
}
