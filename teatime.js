"use strict";
// Breakfast for two on the little patch of grass beside the porch.
{
  const { root, layer, groundAt, respond, block } = story.site(
    "Pancakes",
    6.2,
    -14.9,
    27,
    "tea",
  );
  const { oval, turn, cord, post, patch, solid } = story;
  const cream = 0xfff0cc,
    red = 0xda4241,
    honey = 0xf5ab39,
    oak = 0xb15b36,
    mint = 0x5bbfb3,
    ink = 0x295469,
    plum = 0x892145,
    sugar = 0xfff5dc,
    pink = 0xf76568;
  const yaw = 0.36,
    table = group(root),
    top = 0.675;
  table.rotation.y = yaw;
  table.position.y = top;
  const at = (x, z) => [
    x * cos(yaw) + z * sin(yaw),
    z * cos(yaw) - x * sin(yaw),
  ];
  const spot = (p, x, y, z) => {
    const a = group(p);
    a.position.set(x, y, z);
    return a;
  };
  // Tapered clay and wisps follow the same curved spine.
  function curl(p, color, line, width, n, sides) {
    const curve = new T.CatmullRomCurve3(line.map(([x, y, z]) => vec(x, y, z)));
    const g = new T.TubeGeometry(curve, n, 1, sides),
      a = g.attributes.position,
      q = vec();
    for (let i = 0; i <= n; i++) {
      const center = curve.getPointAt(i / n);
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j;
        q.fromBufferAttribute(a, k)
          .sub(center)
          .multiplyScalar(width(i / n))
          .add(center);
        a.setXYZ(k, q.x, q.y, q.z);
      }
    }
    g.computeVertexNormals();
    solid(p, g, color);
  }

  // A soft breadboard edge, turned feet cut to the slope and two round stools.
  pool(root.position.x, root.position.z, 1.45, 0.64);
  for (const x of [-0.54, 0, 0.54])
    block(...at(x, 0), x ? 0.48 : 0.58, top + 0.39);
  for (const s of [-1, 1]) {
    for (const z of [-0.28, 0.28]) {
      const x = s * 0.567,
        base = groundAt(...at(x, z)) - top - 0.048;
      turn(
        table,
        oak,
        x,
        base,
        z,
        [
          [0.076, 0],
          [0.081, 0.095],
          [0.063, 0.118],
          [0.05, 0.24],
          [0.085, 0.325],
          [0.08, 0.365],
          [0.057, 0.394],
          [0.071, -base - 0.08],
        ],
        10,
      );
    }
    const [x, z] = at(1.195 * s, 0.035),
      floor = groundAt(x, z);
    const seat = spot(root, x, floor, z);
    turn(
      seat,
      oak,
      0,
      0,
      0,
      [
        [0.17, -0.085],
        [0.143, 0.1],
        [0.103, 0.18],
        [0.105, 0.237],
        [0.201, 0.288],
        [0.236, 0.29],
        [0.245, 0.346],
        [0, 0.352],
      ],
      14,
    );
    oval(seat, s < 0 ? mint : 0xff9f4f, 0, 0.354, 0, 0.229, 0.064, 0.229);
    oval(seat, cream, 0, 0.41, 0, 0.026, 0.008, 0.026, 8, 4);
    if (s < 0) {
      // The soft leather handbag is waiting on the seat.
      const bag = spot(seat, 0, 0.402, 0),
        hide = 0x39263e;
      bag.rotation.y = 0.48;
      turn(
        bag,
        hide,
        0,
        0,
        0,
        [
          [0.114, 0],
          [0.177, 0.008],
          [0.207, 0.035],
          [0.227, 0.092],
          [0.21, 0.164],
          [0.158, 0.236],
          [0.131, 0.245],
          [0, 0.248],
        ],
        18,
      ).scale.z = 0.54;
      cord(
        bag,
        honey,
        0.012,
        [
          [-0.19, 0.175, 0],
          [-0.145, 0.24, 0],
          [0, 0.263, 0],
          [0.145, 0.24, 0],
          [0.19, 0.175, 0],
        ],
        15,
      );
      cord(
        bag,
        hide,
        0.019,
        [
          [-0.115, 0.24, 0],
          [-0.117, 0.341, 0],
          [-0.078, 0.39, 0],
          [0.078, 0.39, 0],
          [0.117, 0.341, 0],
          [0.115, 0.24, 0],
        ],
        15,
      );
      for (const side of [-1, 1]) {
        oval(bag, honey, side * 0.025, 0.28, 0.009, 0.025, 0.026, 0.021, 8, 5);
        oval(bag, honey, side * 0.116, 0.256, 0.01, 0.025, 0.023, 0.024, 8, 5);
      }
    }
    block(x, z, 0.244, floor + (s < 0 ? 0.813 : 0.41));
    pool(x + root.position.x, z + root.position.z, 0.44, 0.67);
  }
  turn(
    table,
    0xd78c4d,
    0,
    0,
    0,
    [
      [0, -0.116],
      [0.93, -0.116],
      [0.964, -0.083],
      [0.964, -0.028],
      [0.94, -0.01],
      [0, -0.01],
    ],
    40,
  ).scale.z = 0.598;

  // Individual warp stripes tuck under the rim, widening into fluted folds.
  function cloth(u, v) {
    const x = (u - 0.5) * 1.48,
      t = abs(2 * v - 1),
      hem = clamp((t - 0.5) / 0.5, 0, 1);
    const rim = 0.586 * Math.sqrt(1 - (x / 0.964) ** 2);
    const fall = hem * (0.244 + 0.045 * cos(x * 6) + 0.012 * cos(x * 31));
    const z = rim * min(1, t / 0.5) + hem * (0.068 + 0.029 * cos(x * 23));
    return [x * (1 + 0.085 * hem * hem), -fall, Math.sign(v - 0.5) * z];
  }
  for (let i = 0; i < 17; i++)
    patch(table, i % 2 ? red : cream, 3, 16, (u, v) => cloth((i + u) / 17, v));
  for (const v of [0, 1])
    cord(
      table,
      0xffcf77,
      0.011,
      Array.from({ length: 35 }, (_, i) => cloth(i / 34, v)),
      42,
      5,
    );

  const heart = new T.Shape();
  heart.moveTo(0, -0.94);
  heart.bezierCurveTo(-0.19, -0.68, -1, 0.0, -1, 0.412);
  heart.bezierCurveTo(-1, 0.98, -0.326, 1.087, 0, 0.58);
  heart.bezierCurveTo(0.326, 1.087, 1, 0.98, 1, 0.412);
  heart.bezierCurveTo(1, 0.0, 0.19, -0.68, 0, -0.94);
  const charm = new T.ExtrudeGeometry(heart, {
    depth: 0.15,
    bevelSize: 0.114,
    bevelThickness: 0.14,
    bevelSegments: 2,
    curveSegments: 5,
  });
  const motif = (p, x, y, z, r, color) =>
    solid(p, charm, color, x, y, z).scale.setScalar(r);

  // A pot-bellied enamel teapot with a rolled lip, loop handle and heart.
  const pot = spot(table, -0.32, 0.003, -0.122);
  turn(
    pot,
    cream,
    0,
    0,
    0,
    [
      [0.095, 0],
      [0.106, 0.02],
      [0.153, 0.038],
      [0.193, 0.082],
      [0.212, 0.139],
      [0.211, 0.188],
      [0.19, 0.243],
      [0.159, 0.277],
      [0.112, 0.3],
      [0.113, 0.323],
      [0, 0.33],
    ],
    24,
  );
  turn(
    pot,
    mint,
    0,
    0,
    0,
    [
      [0.109, 0.301],
      [0.13, 0.31],
      [0.129, 0.324],
      [0.118, 0.331],
      [0.091, 0.354],
      [0.045, 0.37],
      [0, 0.37],
    ],
    24,
  );
  oval(pot, honey, 0, 0.389, 0, 0.048, 0.036, 0.048);
  post(pot, honey, 0, 0.022, 0, 0.118, 0.013, 0.124, 20);
  cord(
    pot,
    mint,
    0.024,
    [
      [0.155, 0.239, 0],
      [0.232, 0.296, 0],
      [0.316, 0.28, 0],
      [0.343, 0.206, 0],
      [0.276, 0.116, 0],
      [0.182, 0.087, 0],
    ],
    18,
    8,
  );
  curl(
    pot,
    cream,
    [
      [-0.148, 0.115, 0],
      [-0.237, 0.158, 0],
      [-0.291, 0.251, 0],
      [-0.366, 0.318, 0],
    ],
    (u) => 0.035 + 0.05 * (1 - u) ** 2 + 0.009 * u ** 9,
    14,
    10,
  );
  const tip = spot(pot, -0.366, 0.317, 0);
  tip.rotation.z = 0.87;
  post(tip, mint, 0, 0, 0, 0.043, 0.018, 0.05);
  oval(tip, ink, 0, 0.009, 0, 0.034, 0.004, 0.034, 10, 5);
  for (const side of [-1, 1]) {
    const face = group(pot);
    face.rotation.y = side < 0 ? PI : 0;
    motif(face, 0, 0.171, 0.207, 0.057, red);
    for (const s of [-1, 1]) {
      oval(
        face,
        mint,
        0.081 * s,
        0.157,
        0.194,
        0.024,
        0.011,
        0.011,
        8,
        5,
      ).rotation.z = 0.64 * s;
      oval(face, honey, 0.104 * s, 0.18, 0.18, 0.01, 0.01, 0.01, 7, 4);
    }
  }

  // The cups sit opposite the pot. Let the tea show above the gilt rims.
  function plate(p, r) {
    turn(
      p,
      sugar,
      0,
      0,
      0,
      [
        [0.48, 0],
        [0.582, 0.031],
        [0.934, 0.104],
        [1, 0.176],
        [0.928, 0.202],
        [0.694, 0.108],
        [0, 0.081],
      ],
      18,
    ).scale.setScalar(r);
    turn(
      p,
      mint,
      0,
      0,
      0,
      [
        [0.94, 0.104],
        [1.01, 0.176],
        [0.962, 0.202],
      ],
      18,
    ).scale.setScalar(r);
  }
  for (const s of [-1, 1]) {
    const cup = spot(table, s * 0.394, 0, 0.268);
    plate(cup, 0.154);
    turn(
      cup,
      s < 0 ? mint : pink,
      0,
      0.015,
      0,
      [
        [0.04, 0],
        [0.056, 0.012],
        [0.074, 0.042],
        [0.083, 0.076],
        [0.091, 0.12],
        [0.08, 0.121],
        [0.065, 0.077],
        [0, 0.075],
      ],
      16,
    );
    post(cup, honey, 0, 0.132, 0, 0.093, 0.01, 0.095, 16);
    post(cup, 0x96401f, 0, 0.136, 0, 0.082, 0.004, 0.083, 16);
    cord(
      cup,
      honey,
      0.013,
      [
        [0.075 * s, 0.116, 0],
        [0.124 * s, 0.117, 0],
        [0.132 * s, 0.079, 0],
        [0.074 * s, 0.052, 0],
      ],
      9,
    );
    motif(cup, 0, 0.084, 0.08, 0.022, cream);
  }

  // Pancakes with irregular edges, jam spilling over the top and wild berries.
  const cakes = spot(table, 0.29, 0, -0.086);
  plate(cakes, 0.238);
  for (let i = 0; i < 5; i++) {
    const layer = spot(
      cakes,
      0.008 * sin(i * 2),
      i * 0.041 + 0.02,
      0.011 * cos(i * 3),
    );
    turn(
      layer,
      i % 2 ? 0xf9aa42 : 0xffbf5c,
      0,
      0,
      0,
      [
        [0, 0],
        [0.161, 0],
        [0.188, 0.009],
        [0.192, 0.02],
        [0.182, 0.036],
        [0.154, 0.043],
        [0, 0.044],
      ],
      19,
    ).scale.z = 0.951;
  }
  const syrup = 0xc51c38;
  oval(cakes, syrup, 0, 0.226, 0, 0.146, 0.014, 0.135);
  for (const a of [-0.6, 0.33, 1.32, 2.1, 4.1]) {
    const jam = group(cakes);
    jam.rotation.y = a;
    const base = 0.156 + 0.035 * cos(a * 3);
    cord(
      jam,
      syrup,
      0.014,
      [
        [0, 0.227, 0.064],
        [0, 0.226, 0.155],
        [0, 0.204, 0.186],
        [0, base, 0.188],
      ],
      8,
    );
    oval(jam, syrup, 0, base, 0.188, 0.021, 0.027, 0.02, 8, 5);
  }
  for (let i = 0; i < 4; i++) {
    const x = 0.067 * cos(i * 1.58),
      z = 0.058 * sin(i * 1.58);
    oval(
      cakes,
      i % 2 ? 0x44458e : 0xf23a5c,
      x,
      0.262,
      z,
      0.038,
      0.039,
      0.037,
      10,
      6,
    );
    oval(
      cakes,
      0xffdfc4,
      x - 0.015,
      0.285,
      z + 0.018,
      0.01,
      0.006,
      0.007,
      6,
      4,
    );
  }
  for (const s of [-1, 1])
    oval(
      cakes,
      0x60b74e,
      s * 0.038,
      0.313,
      0,
      0.061,
      0.014,
      0.022,
      9,
      5,
    ).rotation.z = 0.55 * s;

  // Two little jam jars with gathered fabric caps and tiny fruit labels.
  for (const [x, z, color, tint] of [
    [0.042, -0.303, plum, mint],
    [0.605, -0.132, 0xce334b, pink],
  ]) {
    const jar = spot(table, x, 0, z);
    turn(
      jar,
      color,
      0,
      0,
      0,
      [
        [0.068, 0],
        [0.088, 0.022],
        [0.088, 0.153],
        [0.071, 0.177],
        [0.071, 0.204],
        [0, 0.207],
      ],
      14,
    );
    oval(jar, cream, 0, 0.095, 0.086, 0.061, 0.042, 0.008, 10, 6);
    oval(jar, color, 0, 0.093, 0.094, 0.018, 0.018, 0.006, 8, 5);
    patch(jar, tint, 28, 4, (u, v) => {
      const r = (0.106 + 0.01 * sin(7 * u * tau)) * (1 - v) + 0.09 * v;
      return [
        r * cos(u * tau),
        0.166 + 0.048 * v + 0.006 * cos(7 * u * tau),
        r * sin(u * tau),
      ];
    });
    oval(jar, tint, 0, 0.211, 0, 0.096, 0.017, 0.096, 14, 6);
    post(jar, honey, 0, 0.197, 0, 0.106, 0.011, 0.105, 16);
  }
  // A warm breath curls out of the spout and takes on a familiar shape
  // whenever one of the walkers comes up for tea.
  const steam = layer(root, true),
    greeting = layer(root, true);
  const [sx, sz] = at(-0.686, -0.122),
    sy = top + 0.333;
  steam.position.set(sx, sy, sz);
  curl(
    steam,
    0xffdead,
    [
      [0, 0, 0],
      [-0.074, 0.108, 0.023],
      [-0.008, 0.224, 0],
      [-0.033, 0.317, -0.02],
      [-0.08, 0.379, 0],
    ],
    (u) => 0.001 + 0.014 * sin(PI * u),
    17,
    6,
  );
  motif(greeting, 0, 0, 0, 0.094, 0xff8292);
  for (const s of [-1, 1]) {
    const x = s * 0.133,
      y = 0.041 * s;
    oval(greeting, cream, x, y, 0, 0.009, 0.041, 0.009, 7, 5);
    oval(greeting, cream, x, y, 0, 0.028, 0.009, 0.009, 7, 5);
  }

  // Hang the striped apron and two tea towels above the wildflowers.
  // All three pieces share a pivot through the line.
  const laundry = layer(root);
  const lineY = 2.79,
    lineZ = -4.25,
    lineX = 0.375;
  const rope = (x) => 0.16 * (x * x - 1);
  laundry.position.set(lineX, lineY, lineZ);
  for (const s of [-1, 1]) {
    const x = lineX + s,
      base = groundAt(x, lineZ);
    post(
      root,
      oak,
      x,
      (base + lineY) / 2,
      lineZ,
      0.055,
      lineY - base + 0.153,
      0.045,
      10,
    );
    oval(root, honey, x, lineY + 0.084, lineZ, 0.079, 0.084, 0.079, 10, 6);
    block(x, lineZ, 0.085, lineY + 0.16);
    pool(x + root.position.x, lineZ + root.position.z, 0.235, 0.54);
  }
  cord(
    laundry,
    0x966437,
    0.012,
    Array.from({ length: 7 }, (_, i) => [i / 3 - 1, rope(i / 3 - 1), 0]),
    12,
  );
  for (const [x, w, h, tint] of [
    [-0.663, 0.414, 0.52, mint],
    [0, 0.695, 0.67, red],
    [0.676, 0.37, 0.474, 0xffae38],
  ]) {
    const stripes = x === 0 ? 11 : 5;
    for (let i = 0; i < stripes; i++) {
      patch(laundry, i % 2 ? tint : cream, 3, 8, (u, v) => {
        const t = (i + u) / stripes,
          a = t - 0.5;
        const flare = x === 0 ? -0.2 + 0.37 * v : 0;
        return [
          x + a * w * (1 + flare),
          rope(x + a * w) + 0.013 - h * v + 0.017 * cos(5 * PI * t) * v,
          (0.028 * sin(PI * t * 4.6) + 0.051 * sin(4 * t + x * 12)) * v +
            0.072 * sin(v * PI),
        ];
      });
    }
    for (const s of [-1, 1]) {
      const u = x + 0.34 * w * s;
      oval(
        laundry,
        0xf5c371,
        u,
        rope(u) + 0.016,
        0.005,
        0.021,
        0.075,
        0.025,
        8,
        5,
      ).rotation.z = s * 0.16;
    }
  }

  respond((time, distance) => {
    const warmth = smooth((3.72 - distance) / 2.07);
    const w = sin(time * 2.9),
      breath = 0.57 + 0.48 * warmth + 0.09 * w;
    steam.rotation.y = yaw + 0.51 * sin(time * 1.94);
    steam.scale.set(0.78 + 0.18 * w, breath, 0.91);
    greeting.visible = warmth > 0.01;
    greeting.position.set(
      sx - 0.056,
      sy + 0.392 * breath + 0.132 + 0.023 * sin(time * 3.1),
      sz,
    );
    greeting.rotation.y = yaw + 0.39 * sin(time * 1.68);
    greeting.scale.setScalar(warmth * (1 + 0.072 * w));
    laundry.rotation.x = 0.104 * sin(time * 1.41) + 0.047 * cos(time * 2.52);
  });
}
