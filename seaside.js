"use strict";
// A winter refuge on the summer shore. The path stops at the rope, where
// a sea breeze spins a little folded paper windmill for passing walkers.
{
  const { root, layer, respond } = story.site(
    "Bathing house",
    17.65,
    -12.5,
    48,
    "sea",
  );
  const { oval, post, cord, patch, solid } = story;
  const cream = 0xffefcd,
    coral = 0xe94e43,
    darkRed = 0xa43a31,
    blue = 0x216581,
    sea = 0x258789,
    deep = 0x25445c,
    gold = 0xffb33e,
    honey = 0xd89052,
    brown = 0x77412e,
    rope = 0xfad597;
  const deckY = 0.56;
  // Face the shore. In this frame +z goes inland and +x goes south.
  function frame(parent, height = deckY) {
    const obj = group(parent);
    obj.position.set(26.8 - root.position.x, height - root.position.y, 0);
    obj.rotation.y = -PI / 2;
    return obj;
  }
  const pier = frame(root);
  const lights = layer(root, true);
  const lit = frame(lights);
  const planks = new Map();
  function board(parent, c, x, y, z, w, h, d, radius) {
    const key = [w, h, d, radius].join();
    if (!planks.has(key)) {
      // Softly planed edges with full-length, flat faces.
      const geo = new T.BoxGeometry(w, h, d, 3, 3, 3);
      const { position: p, normal: n } = geo.attributes;
      for (let i = 0; i < p.count; i++) {
        const a = vec(p.getX(i), p.getY(i), p.getZ(i));
        const corner = vec(
          ...[w, h, d].map(
            (size, j) => Math.sign(a.getComponent(j)) * (size * 0.5 - radius),
          ),
        );
        const dir = vec(a.x / w, a.y / h, a.z / d);
        dir
          .set(
            ...dir.toArray().map((v) => Math.sign(v) * max(0, abs(v) - 1 / 6)),
          )
          .normalize();
        corner.addScaledVector(dir, radius);
        p.setXYZ(i, corner.x, corner.y, corner.z);
        n.setXYZ(i, dir.x, dir.y, dir.z);
      }
      planks.set(key, geo);
    }
    return solid(parent, planks.get(key), c, x, y, z);
  }
  function hoop(p, c, x, y, z, r, thick, arc = tau) {
    return solid(
      p,
      new T.TorusGeometry(r, thick, 6, arc === tau ? 24 : 5, arc),
      c,
      x,
      y,
      z,
    );
  }
  // Meet the actual shoreline at both ends of the last plank.
  const beach = (x) => ground(17.44, root.position.z + x) - deckY;
  const left = beach(-1),
    right = beach(1);
  const roll = (z) => 0.5 * (right - left) * smooth((z - 3.5) / 5.86);
  const height = (x, z) =>
    0.5 * (left + right) * smooth((z - 3.5) / 5.86) + x * roll(z);
  const timbers = [0xc88456, 0xcf8c5a, 0xd39862, 0xe2a870, 0xc58451];
  for (let i = 0; i < 32; i++) {
    const z = -1.85 + i * 0.36,
      slope = (height(0, z + 0.1) - height(0, z - 0.1)) * 5;
    const plank = board(
      pier,
      timbers[i % 5],
      0,
      height(0, z) - 0.069,
      z,
      i < 13 ? 4.14 : 2.08,
      0.14,
      0.356,
      0.034,
    );
    plank.scale.x = hypot(1, roll(z));
    plank.scale.z = hypot(1, slope);
    plank.rotation.set(
      -Math.atan(slope),
      0.005 * sin(i),
      Math.atan(roll(z)),
      "ZXY",
    );
  }
  for (const s of [-1, 1]) {
    for (const z of [-1.76, 0.42, 2.41]) {
      post(pier, brown, s * 1.77, -1.23, z, 0.13, 2.47, 0.15, 9);
    }
    board(pier, brown, s * 1.78, -0.19, 0.28, 0.18, 0.23, 4.52, 0.04);
    cord(
      pier,
      brown,
      0.114,
      [-1.88, 2.7, 3.54, 4.85, 6.36, 8.05, 9.32].map((z) => [
        s * 0.76,
        height(s * 0.76, z) - 0.18,
        z,
      ]),
      18,
      6,
    );
    let lastPost;
    for (const z of [2.41, 4.65, 6.86, 8.87]) {
      const x = s * 0.86,
        y = height(x, z);
      post(pier, 0xa66940, x, y / 2 - 0.635, z, 0.127, y + 3.01, 0.116, 10);
      post(pier, 0x603e36, x, -1.81, z, 0.136, 1.18, 0.131, 9);
      post(pier, honey, x, y + 0.873, z, 0.109, 0.016, 0.105, 10);
      post(pier, rope, x, y + 0.71, z, 0.127, 0.108, 0.127, 10);
      const end = [x, y + 0.71, z];
      if (lastPost)
        cord(
          pier,
          rope,
          0.034,
          [
            lastPost,
            [x, (lastPost[1] + end[1]) / 2 - 0.2, (lastPost[2] + z) / 2],
            end,
          ],
          9,
          6,
        );
      lastPost = end;
    }
  }
  const rail = height(0, 8.87) + 0.71;
  cord(
    pier,
    rope,
    0.04,
    [
      [-0.86, height(-0.86, 8.87) + 0.71, 8.87],
      [0, rail - 0.18, 8.91],
      [0.86, height(0.86, 8.87) + 0.71, 8.87],
    ],
    9,
  );
  // A cream life ring with four vermilion wraps at the end of the lane.
  function lifeRing(x, y, z, r) {
    hoop(pier, cream, x, y, z, r, 0.26 * r);
    for (let i = 0; i < 4; i++)
      hoop(pier, coral, x, y, z, r, 0.273 * r, 0.7).rotation.z =
        (i * PI) / 2 - 0.35;
  }
  lifeRing(0.86, height(0.86, 8.87) + 0.54, 9.008, 0.239);

  // The red and cream cladding tucks up under curved copper eaves.
  const ridge = (x) =>
    3.6 - (1.42 * (Math.sqrt(x * x + 0.07) - 0.265)) / 1.44 + 0.076 * x * x;
  for (const s of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      const x = i * 0.25,
        h = ridge(x) - 0.011;
      board(
        pier,
        i % 2 ? coral : cream,
        x,
        h / 2,
        s * 1.29,
        0.257,
        h,
        0.14,
        0.024,
      );
      board(
        pier,
        i % 2 ? coral : cream,
        s * 1.31,
        1.305,
        x * 0.9,
        0.14,
        2.61,
        0.23,
        0.023,
      );
    }
    patch(pier, darkRed, 24, 1, (u, v) => {
      const x = 1.38 * (u * 2 - 1);
      return [x, 2.4 + v * (ridge(x) - 2.4), s * 1.204];
    });
    board(pier, darkRed, 0, 0.108, s * 1.37, 2.94, 0.18, 0.165, 0.035);
    board(pier, darkRed, s * 1.38, 0.108, 0, 0.165, 0.18, 2.74, 0.035);
    for (const t of [-1, 1])
      board(pier, cream, t * 1.359, 1.275, s * 1.31, 0.173, 2.55, 0.177, 0.04);
  }
  const roof = (x, z) => ridge(x) + 0.035 * z * z;
  const profile = (u) => 1.78 * (2 * u - 1);
  patch(pier, blue, 28, 5, (u, v) => {
    const x = profile(u),
      z = (0.5 - v) * 3.42;
    return [x, roof(x, z), z];
  });
  for (const s of [-1, 1]) {
    const trim = Array.from({ length: 15 }, (_, i) => {
      const x = profile(i / 14);
      return [x, roof(x, s * 1.69) - 0.076, s * 1.69];
    });
    cord(pier, cream, 0.113, trim, 28, 8);
    cord(
      pier,
      deep,
      0.08,
      trim.map(([x, y, z]) => [x, y + 0.1, z]),
      28,
    );
    cord(
      pier,
      deep,
      0.103,
      [-1.69, 0, 1.69].map((z) => [s * 1.79, roof(1.79, z) - 0.03, z]),
      8,
    );
  }
  for (let i = -5; i <= 5; i++) {
    const x = (1.69 * i) / 5.5;
    cord(
      pier,
      i === 0 ? sea : 0x337f90,
      0.036,
      [-1.71, 0, 1.71].map((z) => [x, roof(x, z), z]),
      6,
      5,
    );
  }
  // Rounded door and the little anchor above it.
  function door(c, r, z) {
    board(pier, c, 0, 0.802, z, r * 2, 1.55, 0.105, 0.044);
    post(pier, c, 0, 1.48, z, r, 0.106, r, 22).rotation.x = PI / 2;
  }
  door(cream, 0.64, 1.44);
  door(deep, 0.574, 1.49);
  door(sea, 0.529, 1.54);
  board(pier, honey, 0, 0.079, 1.75, 1.48, 0.154, 0.46, 0.046);
  oval(pier, gold, 0.351, 0.83, 1.65, 0.083, 0.086, 0.084);
  hoop(pier, deep, 0, 2.965, 1.41, 0.084, 0.037);
  cord(
    pier,
    deep,
    0.038,
    [
      [0, 2.94, 1.41],
      [0, 2.43, 1.41],
    ],
    2,
  );
  cord(
    pier,
    deep,
    0.04,
    [
      [-0.168, 2.79, 1.41],
      [0.168, 2.79, 1.41],
    ],
    2,
  );
  cord(
    pier,
    deep,
    0.051,
    [
      [-0.345, 2.639, 1.41],
      [0, 2.414, 1.41],
      [0.345, 2.639, 1.41],
    ],
    10,
  );
  for (const s of [-1, 1])
    post(pier, deep, s * 0.334, 2.625, 1.41, 0.098, 0.177, 0, 5).rotation.z =
      s * 0.48;
  for (const s of [-1, 0, 1]) {
    const r = s ? 0.372 : 0.269;
    const x = s * 1.412,
      z = s ? 0.24 : 1.602;
    const trim = hoop(pier, s ? cream : gold, x, 1.42, z, r, 0.071);
    trim.rotation.y = (s * PI) / 2;
    post(lit, 0xffd790, x, 1.42, z, r, 0.026, r, 24).rotation[s ? "z" : "x"] =
      PI / 2;
    if (s) {
      board(pier, cream, x, 1.42, z, 0.078, 0.764, 0.046, 0.017);
      board(pier, cream, x, 1.42, z, 0.078, 0.046, 0.764, 0.017);
    }
  }
  lifeRing(-0.965, 1.09, 1.49, 0.293);
  // At the ridge a swallowtail signal flag curls seaward.
  post(pier, honey, 0, 3.94, -0.46, 0.047, 1.113, 0.036, 8);
  oval(pier, gold, 0, 4.51, -0.46, 0.092, 0.092, 0.092, 9, 6);
  patch(pier, coral, 8, 4, (u, v) => [
    u * (1.12 - 0.44 * sin(PI * v)),
    4.36 - 0.443 * v - 0.129 * u,
    -0.46 + 0.119 * sin(7 * u),
  ]);

  // A lapstrake skiff with a high prow, painted strakes and honey-coloured
  // thwarts. The inner floor is raised just above the highest passing swell.
  const boat = layer(root);
  const xBoat = 25.69,
    zBoat = -8.61;
  boat.position.set(
    xBoat - root.position.x,
    -root.position.y,
    zBoat - root.position.z,
  );
  function hull(u, v, s) {
    const t = 2 * u - 1;
    const beam = 0.695 * Math.pow(max(0, 1 - t * t), 0.78) * (1 + 0.18 * t);
    const rise = 0.172 * t * t - 0.064 * t;
    return [
      t * (1.49 + 0.16 * v),
      -0.236 + 0.659 * v + rise,
      s * beam * (0.524 + 0.476 * sin(v * 1.43)),
    ];
  }
  for (const s of [-1, 1]) {
    patch(boat, sea, 18, 4, (u, v) => hull(u, 0.81 * v, s));
    patch(boat, cream, 18, 1, (u, v) => hull(u, 0.81 + 0.19 * v, s));
    cord(
      boat,
      honey,
      0.051,
      Array.from({ length: 10 }, (_, i) => hull(i / 9, 1, s)),
      20,
    );
    const row = post(boat, gold, -0.12, 0.49, s * 0.691, 0.042, 0.17, 0.047, 8);
    row.rotation.x = s * 0.31;
    const level = s === 1 ? 0.515 : 0.455;
    const oar = board(
      boat,
      honey,
      0.85,
      level,
      0.29 * s,
      0.469,
      0.074,
      0.167,
      0.031,
    );
    oar.rotation.y = -0.282 * s;
    const shaft = post(
      boat,
      honey,
      -0.134,
      level,
      s * 0.015,
      0.029,
      1.763,
      0.036,
      7,
    );
    shaft.rotation.z = PI / 2;
    shaft.rotation.y = -0.282 * s;
  }
  patch(boat, brown, 18, 1, (u, v) => {
    const [x, y, z] = hull(u, 0.642, 1);
    return [x, y, z * (2 * v - 1)];
  });
  for (const x of [-0.8, 0, 0.8])
    board(
      boat,
      honey,
      x,
      0.38,
      0,
      0.315,
      0.092,
      x === 0 ? 1.379 : 1.022,
      0.027,
    );
  post(pier, brown, 1.77, 0.345, 2.41, 0.138, 0.9, 0.116);
  post(pier, rope, 1.77, 0.44, 2.41, 0.141, 0.161);
  const hitch = vec(-1.3, 2.04, -2.12),
    shift = vec();
  cord(
    boat,
    rope,
    0.028,
    [
      hitch.toArray(),
      [-1.45, 0.818, -1.34],
      [-1.551, 0.523, -0.59],
      [-1.612, 0.636, 0],
    ],
    13,
  );
  // Swimmers can now reach the pier from all sides. Follow the deck
  // with a row of short spans and leave a channel around the moored skiff.
  obstacles.push([26.8, root.position.z, 2.38]);
  for (let x = 18.56; x < 25.5; x += 0.86)
    lowObstacles.push([x, root.position.z, 1.08, deckY + 0.86]);
  for (let i = -1; i <= 1; i++)
    lowObstacles.push([xBoat + i * 0.95, zBoat, 0.69, 0.52]);
  pool(xBoat, zBoat, 2.16, 0.83);
  pool(26.8, -12.5, 3.55, 0.97);

  // The wheel sits on its own brass axle, hinged to the shoremost post.
  const hub = height(-0.86, 8.87) + 1.345;
  post(pier, brown, -0.86, hub - 0.24, 8.87, 0.041, 0.65, 0.039, 8);
  post(pier, gold, -0.86, hub, 8.975, 0.047, 0.269, 0.047, 8).rotation.x =
    PI / 2;
  const wheel = layer(root);
  wheel.position.set(
    26.8 - 9.08 - root.position.x,
    deckY + hub - root.position.y,
    -0.86,
  );
  wheel.rotation.order = "YXZ";
  wheel.rotation.y = -PI / 2;
  for (let i = 0; i < 5; i++) {
    const blade = group(wheel);
    blade.rotation.z = (i * tau) / 5;
    patch(blade, [coral, cream, gold, sea, cream][i], 7, 4, (u, v) => [
      u * (0.337 - 0.093 * v),
      0.134 * u * (2 * v - 1),
      0.124 * u * sin(v * PI) - 0.116 * u * v,
    ]);
  }
  oval(wheel, gold, 0, 0, 0.035, 0.086, 0.086, 0.069, 10, 6);
  respond((time, distance, night, dt) => {
    const breeze = smooth((5.75 - distance) / 4);
    wheel.rotation.z += dt * (0.51 + 0.249 * sin(time * 1.2) + 5.16 * breeze);
    // Match the waves in weather.js so even the little boat rides the tide.
    const swell = (xBoat * 0.53 + zBoat * 0.87 - clockTime.value) * 1.12;
    const tide =
      (xBoat * 0.968 - zBoat * 0.251) * 0.81 + 0.83 * clockTime.value;
    boat.rotation.z = 0.039 * cos(swell) + 0.04 * cos(tide);
    boat.rotation.x = -0.065 * cos(swell) + 0.01 * cos(tide);
    // Let the rope slide vertically along the bollard as the skiff rolls.
    shift.copy(hitch).applyQuaternion(boat.quaternion).sub(hitch);
    boat.position.set(
      xBoat - root.position.x - shift.x,
      0.005 * (0.8 * sin(swell) + 0.61 * sin(tide)) - root.position.y,
      zBoat - root.position.z - shift.z,
    );
  });
}
