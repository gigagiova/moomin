"use strict";
// A little hilltop star house on the far side of the second bridge.
{
  const x = -52.1,
    z = -18.7;
  const { root, layer, respond, groundAt, block } = story.site(
    "Observatory",
    x,
    z,
    70,
    "comet",
  );
  const { oval, post, cord, turn, solid, patch } = story;
  const lit = layer(root, true),
    scope = layer(root),
    comet = layer(root, true);
  obstacles.push([x, z, 2.4]);
  pool(x, z, 3.8, 0.93);

  const ivory = 0xffedcd,
    brass = 0xe59a42,
    honey = 0xffcc66,
    pale = 0xffed9b;
  const dusk = 0x304575,
    ink = 0x232e54,
    oak = 0x813e37;
  const facing = 0.96;
  function radial(parent, angle, radius, y) {
    const f = group(parent);
    f.position.set(radius * sin(angle), y, radius * cos(angle));
    f.rotation.y = angle;
    return f;
  }

  // Gently crowned courses of violet granite. The downhill side of the
  // foundation is much deeper, so cut off courses hidden inside the slope.
  const rock = [0x94879b, 0x776a84, 0xaea5ae, 0x9b909d, 0x918495];
  post(root, 0x625e76, 0, -0.55, 0, 2.09, 2.35, 2.03, 36);
  for (let row = 0; row < 5; row++) {
    const y = 0.32 - 0.48 * row;
    const count = 15,
      step = tau / count;
    for (let i = 0; i < count; i++) {
      const a = step * (i + (row % 2) * 0.5);
      if (groundAt(2.15 * sin(a), 2.15 * cos(a)) > y + 0.57) continue;
      patch(root, rock[(i * 3 + row) % rock.length], 6, 4, (u, v) => {
        const edge = min(u * 6, (1 - u) * 6, v * 4, (1 - v) * 4, 1);
        const t = a + step * (u - 0.5) * (0.98 - 0.1 * (2 * v - 1) ** 6);
        const r =
          2.033 +
          0.103 * edge +
          0.022 * sin(PI * u) * sin(PI * v) +
          0.012 * row;
        return [
          r * sin(t),
          y + (v - 0.5) * (0.468 - 0.07 * (2 * u - 1) ** 6),
          r * cos(t),
        ];
      });
    }
  }

  // Buttercream walls and a rolled, deep-blue cornice. The narrow shadow
  // stripes tuck each layer under the next instead of leaving open seams.
  turn(
    root,
    ivory,
    0,
    0,
    0,
    [
      [2.1, 0.42],
      [2.18, 0.54],
      [2.18, 0.61],
      [2.12, 0.66],
      [2.015, 0.69],
      [1.99, 2.75],
      [1.96, 2.94],
    ],
    40,
  );
  turn(
    root,
    brass,
    0,
    0,
    0,
    [
      [2, 0.67],
      [2.06, 0.7],
      [2.06, 0.75],
      [2, 0.78],
    ],
    40,
  );
  turn(
    root,
    ink,
    0,
    0,
    0,
    [
      [1.98, 2.72],
      [2.12, 2.76],
      [2.18, 2.88],
      [2.29, 2.91],
      [2.31, 3.04],
      [2.21, 3.12],
    ],
    48,
  );
  turn(
    root,
    honey,
    0,
    0,
    0,
    [
      [2.23, 2.91],
      [2.33, 2.96],
      [2.33, 3.02],
      [2.25, 3.07],
    ],
    48,
  );

  // The crescent in the door and the brass stars above the portholes are
  // small raised carvings with rounded edges.
  function relief(shape, depth, bevel) {
    return new T.ExtrudeGeometry(shape, {
      depth,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 10,
    });
  }
  const starShape = new T.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.43 : 1,
      a = (i * PI) / 5;
    if (!i) starShape.moveTo(0, 1);
    else starShape.lineTo(sin(a) * r, cos(a) * r);
  }
  starShape.closePath();
  const star = relief(starShape, 0.13, 0.063);
  const moonShape = new T.Shape();
  moonShape.moveTo(0.097, 0.18);
  moonShape.bezierCurveTo(-0.23, 0.27, -0.28, -0.24, 0.037, -0.22);
  moonShape.quadraticCurveTo(0.18, -0.21, 0.2, -0.088);
  moonShape.bezierCurveTo(-0.03, -0.17, -0.07, 0.108, 0.097, 0.18);
  const crescent = relief(moonShape, 0.028, 0.012);

  for (let i = 1; i < 7; i++) {
    const angle = facing + (i * tau) / 7;
    const port = radial(root, angle, 1.99, 1.74);
    const glass = radial(lit, angle, 2.045, 1.74);
    solid(glass, new T.CircleGeometry(0.387, 20), 0xffbd66);
    // Thick inset nautical frames with a small star marking each window.
    turn(
      port,
      dusk,
      0,
      0,
      -0.085,
      [
        [0.5, 0],
        [0.52, 0.07],
        [0.48, 0.18],
        [0.342, 0.18],
        [0.342, 0.1],
      ],
      24,
    ).rotation.x = PI / 2;
    solid(port, new T.TorusGeometry(0.396, 0.056, 6, 22), honey, 0, 0, 0.117);
    for (const a of [0, PI / 2])
      oval(port, brass, 0, 0, 0.099, 0.031, 0.4, 0.037, 8, 5).rotation.z = a;
    solid(port, star, brass, 0, 0.716, 0.03).scale.setScalar(0.143);
  }
  const entrance = radial(root, facing, 1.97, 0.59);
  const door = new T.Shape();
  door.moveTo(-0.64, 0);
  door.lineTo(0.64, 0);
  door.lineTo(0.64, 1.16);
  door.absarc(0, 1.16, 0.64, 0, PI, false);
  door.closePath();
  solid(entrance, relief(door, 0.21, 0.03), 0xc6483b, 0, 0, -0.128);
  const arch = [
    [-0.65, 0, 0.094],
    [-0.65, 0.91, 0.094],
  ];
  for (let j = 0; j <= 12; j++) {
    const a = (PI * j) / 12;
    arch.push([-0.65 * cos(a), 1.16 + 0.65 * sin(a), 0.094]);
  }
  arch.push([0.65, 0.91, 0.094], [0.65, 0, 0.094]);
  cord(entrance, oak, 0.102, arch, 24, 7);
  cord(entrance, honey, 0.042, arch, 24, 6).position.z = 0.086;
  for (let i = -2; i <= 2; i++) {
    const dx = i * 0.235;
    const h = 1.16 + Math.sqrt(0.62 ** 2 - dx ** 2);
    post(entrance, 0x933a32, dx, h * 0.5, 0.112, 0.009, h, 0.009, 5);
  }
  oval(entrance, oak, 0, 1.26, 0.105, 0.328, 0.328, 0.05, 16, 8);
  solid(entrance, crescent, honey, 0, 1.26, 0.154);
  oval(entrance, honey, 0.445, 0.7, 0.175, 0.094, 0.097, 0.089, 10, 7);
  // Broad stone steps follow the entrance, sinking into the sloping bank.
  for (let i = 0; i < 3; i++) {
    const stair = turn(
      entrance,
      [0xd6c4ac, 0xbba7a4, 0xa295a6][i],
      0,
      -0.183 * i,
      0.12 + 0.14 * i,
      [
        [0.96, -1.34],
        [0.995, -0.09],
        [1, -0.04],
        [0.972, 0],
        [0.9, 0.016],
        [0, 0.016],
      ],
      22,
    );
    stair.scale.set(0.84 + 0.064 * i, 1, 0.393 + 0.046 * i);
  }
  block(2.44 * sin(facing), 2.44 * cos(facing), 0.39, 0.59);

  // Bright little starworts in a clay pot shelter on the downhill side.
  const pot = group(entrance);
  pot.position.set(-0.659, 0.003, 0.258);
  turn(
    pot,
    0xba5943,
    0,
    0,
    0,
    [
      [0.108, -0.02],
      [0.128, 0.01],
      [0.167, 0.192],
      [0.193, 0.219],
      [0.19, 0.25],
      [0.156, 0.267],
      [0.14, 0.216],
    ],
    16,
  );
  post(pot, oak, 0, 0.219, 0, 0.156, 0.014, 0.156, 12);
  for (let i = 0; i < 5; i++) {
    const a = (tau * i) / 5;
    const u = 0.104 * sin(a),
      v = 0.101 * cos(a),
      h = 0.41 + 0.092 * sin(4 * i);
    cord(
      pot,
      0x609249,
      0.018,
      [
        [0, 0.208, 0],
        [u, 0.301, v],
        [1.42 * u, h, 1.44 * v],
      ],
      5,
      5,
    );
    oval(pot, 0x98b344, u, 0.299, v, 0.057, 0.12, 0.064, 8, 5).rotation.z =
      -8 * u;
    for (let j = 0; j < 5; j++) {
      const b = (j * tau) / 5;
      oval(
        pot,
        i % 2 ? 0xff8278 : ivory,
        1.42 * u + 0.044 * sin(b),
        h + 0.04 * cos(b),
        1.44 * v,
        0.042,
        0.045,
        0.03,
        6,
        4,
      );
    }
    oval(pot, honey, 1.42 * u, h, 1.44 * v + 0.019, 0.035, 0.038, 0.03, 6, 4);
  }

  // A fluted enamel cap. The ribs follow the same profile to the finial.
  const domePoint = (a, b, r = 2.243) => [
    r * cos(b) * sin(a),
    3.02 + 2.21 * sin(b),
    r * cos(b) * cos(a),
  ];
  patch(root, 0x4168a4, 64, 15, (u, v) => {
    const a = u * tau;
    return domePoint(a, (v * PI) / 2, 2.24 + 0.027 * (1 - cos(a * 8)));
  });
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    const rib = [];
    for (let j = 0; j <= 8; j++) rib.push(domePoint(a, (j * PI) / 16));
    cord(root, brass, 0.036, rib, 12, 5);
    const panel = radial(root, a + PI / 8, 2.162, 3.79);
    const jewel = solid(panel, star, honey);
    jewel.scale.setScalar(0.213);
    jewel.rotation.x = -0.355;
  }
  turn(
    root,
    honey,
    0,
    5.194,
    0,
    [
      [0.35, -0.035],
      [0.348, 0.046],
      [0.164, 0.106],
      [0.069, 0.49],
    ],
    18,
  );
  oval(root, brass, 0, 5.695, 0, 0.131, 0.129, 0.131);
  const finial = solid(root, star, honey, 0, 6.077, -0.055);
  finial.scale.set(0.4, 0.4, 0.72);
  finial.rotation.y = 0.56;

  // A sliding spyglass with turned collars, an indigo objective lens
  // and a little sighting tube. Move the entire barrel on a single pivot.
  scope.position.y = 3.015;
  scope.rotation.order = "YXZ";
  const barrel = (color, profile) => turn(scope, color, 0, 0, 0, profile, 24);
  barrel(ink, [
    [0.7, 1.98],
    [0.79, 2.105],
    [0.8, 2.19],
    [0.734, 2.33],
    [0.534, 2.45],
    [0, 2.45],
  ]);
  barrel(honey, [
    [0.53, 2.35],
    [0.52, 2.43],
    [0.456, 2.5],
    [0.441, 3.37],
    [0.5, 3.43],
  ]);
  barrel(brass, [
    [0.444, 3.24],
    [0.51, 3.31],
    [0.496, 3.96],
    [0.58, 4.14],
    [0.61, 4.24],
  ]);
  for (const [h, r] of [
    [2.54, 0.48],
    [3.26, 0.525],
    [4.13, 0.636],
  ]) {
    barrel(oak, [
      [r - 0.06, h - 0.1],
      [r + 0.008, h - 0.066],
      [r + 0.008, h + 0.079],
      [r - 0.062, h + 0.105],
    ]);
    barrel(pale, [
      [r, h - 0.06],
      [r + 0.026, h - 0.043],
      [r + 0.026, h + 0.044],
      [r, h + 0.066],
    ]);
  }
  barrel(ink, [
    [0.588, 4.16],
    [0.616, 4.4],
    [0.59, 4.494],
    [0.5, 4.494],
    [0.493, 4.185],
  ]);
  oval(scope, 0x275881, 0, 4.29, 0, 0.514, 0.126, 0.514, 20, 8);
  oval(scope, 0x8cddf5, -0.177, 4.396, 0.123, 0.14, 0.013, 0.056, 10, 5);
  post(scope, dusk, 0, 3.33, -0.638, 0.077, 0.852, 0.086, 10);
  post(scope, honey, 0, 3.76, -0.638, 0.096, 0.112, 0.1, 10);
  post(scope, brass, 0, 3.4, -0.511, 0.048, 0.29, 0.048, 8).rotation.x = PI / 2;

  // A three-dimensional ember and its curved tail stay in world space.
  // Both walkers see it cross the same patch of sky on the room clock.
  oval(comet, 0xff542e, 0, 0, 0, 1.56, 1.364, 1.345, 16, 10);
  oval(comet, 0xffb03f, 0.266, 0, 0.384, 1.286, 1.173, 1.127, 14, 9);
  oval(comet, 0xffe6a1, 0.54, 0.035, 0.758, 0.896, 0.824, 0.846, 12, 8);
  for (const side of [-1, 0, 1]) {
    patch(comet, [0xf9692b, 0xffcd54, 0xff7041][side + 1], 18, 8, (u, v) => {
      const r = (1 - u) ** 0.68 * (side ? 0.5 : 0.84);
      return [
        -0.27 - u * (side ? 9 : 13),
        2.95 * u + 2 * u * u + side * (0.57 + u * 1.35) + r * cos(v * tau),
        0.26 - 0.45 * side * side + r * sin(v * tau),
      ];
    });
  }
  for (let i = 0; i < 13; i++) {
    const u = i / 12;
    const sparkle = solid(
      comet,
      star,
      i % 3 ? 0xff943e : pale,
      -1.4 - 12 * u,
      1 + 3.1 * u + 2 * u * u + (i % 2 ? 1 : -1) * (1.57 + 0.56 * sin(i * 8)),
      0.1,
    );
    sparkle.rotation.z = i * 0.75;
    sparkle.scale.setScalar(0.113 + 0.137 * (1 - u));
  }
  respond((time, distance, night) => {
    const close = smooth((25 - distance) / 8);
    const t = (time % 17) / 17;
    scope.rotation.y = 1.13 + 0.28 * sin(0.43 * time) * close;
    scope.rotation.x = 0.963 + (0.08 * night - 0.11 * cos(0.32 * time)) * close;
    const scale = close * smooth(t * 9) * smooth((1 - t) * 9);
    comet.visible = scale > 0.001;
    if (comet.visible) {
      comet.position.set(-42 + 65 * t, 29 - 5 * t + 1.24 * sin(PI * t), -49);
      comet.scale.setScalar(scale);
    }
  });
}
