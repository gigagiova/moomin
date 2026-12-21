// The south bank is open to the path. Only the columns have footprints.
// The scalloped canopy, stage and flower garlands bake into one drawing,
// with a second unlit layer for the little glass lights and gilded moon.
(() => {
  const { x, y, z, radius } = balletSite;
  const { root, layer, block } = story.site(
    "Moonlit ballet pavilion",
    x,
    z,
    48,
  );
  root.position.y = y;
  const { oval, turn, cord, post, patch, solid } = story;
  const glass = layer(root, true);
  const gold = 0xe6a24b,
    butter = 0xffdb83,
    pearl = 0xfff0cc,
    pink = 0xd35e78,
    silk = 0xf49ca9,
    spruce = 0x32685e,
    sea = 0x68ae97,
    petal = 0xffc7cf,
    light = 0xffdf8b,
    bark = 0x974930;
  function bead(parent, c, p, r, stretch = 1) {
    oval(parent, c, ...p, r, r * stretch, r, 7, 4);
  }
  function arc(r, a, h) {
    return [r * sin(a), h, -r * cos(a)];
  }
  function curve(g, c, r, at, n = 28, sides = 5) {
    cord(
      g,
      c,
      r,
      Array.from({ length: n + 1 }, (_, i) => at(i / n)),
      n,
      sides,
    );
  }

  // Rounded maple boards, with a marquetry water lily at centre stage.
  turn(
    root,
    bark,
    0,
    0,
    0,
    [
      [radius - 0.11, -0.18],
      [radius, -0.071],
      [radius, -0.047],
      [radius - 0.04, -0.011],
      [0, -0.011],
    ],
    88,
  );
  turn(
    root,
    butter,
    0,
    0,
    0,
    [
      [radius, -0.045],
      [radius, -0.026],
      [radius - 0.04, 0],
      [radius - 0.09, 0],
    ],
    88,
  );
  const wood = [0xd58b57, 0xe6a772, 0xe8a26b, 0xde9762, 0xecac73];
  for (let i = 0; i < 26; i++) {
    const r = radius - 0.055;
    patch(root, wood[(7 * i) % 5], 8, 1, (u, v) => {
      const h = r * ((2 * (i + u)) / 26 - 1) + (1 - 2 * u) * 0.003;
      return [(2 * v - 1) * Math.sqrt(max(0, r * r - h * h)), 0, h];
    });
  }
  // Flat rings keep the dancers' feet level across the pattern.
  function ring(c, r, w, h) {
    turn(
      root,
      c,
      0,
      h,
      0,
      [
        [r + w / 2, 0],
        [r - w / 2, 0],
      ],
      96,
    );
  }
  ring(bark, 3.105, 0.115, 0.002);
  ring(pearl, 3.105, 0.057, 0.003);
  ring(butter, 2.947, 0.033, 0.002);
  ring(pink, 2.021, 0.067, 0.002);
  ring(pearl, 1.965, 0.035, 0.002);
  for (let i = 0; i < 12; i++) {
    const f = group(root);
    f.rotation.y = (i * tau) / 12;
    oval(f, pearl, 0, 0.002, 2.043, 0.061, 0.005, 0.061, 8, 4);
    for (const s of [-1, 1]) {
      const leaf = oval(
        f,
        i % 2 ? butter : petal,
        s * 0.135,
        0.002,
        2.065,
        0.044,
        0.004,
        0.094,
        8,
        4,
      );
      leaf.rotation.y = 0.99 * s;
    }
    for (const [w, h, c] of [
      [0.285, 0.003, butter],
      [0.24, 0.005, i % 2 ? 0xf9bd93 : 0xffe6ba],
    ]) {
      patch(f, c, 9, 1, (u, v) => [
        (v * 2 - 1) * w * sin(PI * u) ** 0.85,
        h,
        0.18 + u * (i % 2 ? 0.94 : 1.33),
      ]);
    }
  }
  post(root, 0xe9a062, 0, 0.004, 0, 0.31, 0.007, 0.31, 40);
  ring(pearl, 0.282, 0.024, 0.009);
  // A cut crescent, with bowed inner and outer edges, and tiny hanging stars.
  const shape = new T.Shape();
  shape.moveTo(0.107, 0.382);
  shape.bezierCurveTo(-0.536, 0.392, -0.529, -0.427, 0.032, -0.394);
  shape.bezierCurveTo(0.184, -0.384, 0.314, -0.287, 0.346, -0.155);
  shape.bezierCurveTo(-0.01, -0.394, -0.265, 0.145, 0.107, 0.382);
  const moon = solid(
    glass,
    new T.ExtrudeGeometry(shape, {
      depth: 0.063,
      bevelSize: 0.023,
      bevelThickness: 0.023,
      bevelSegments: 2,
      curveSegments: 14,
    }),
    light,
    0,
    2.68,
    -2.795,
  );
  moon.rotation.z = 0.23;
  function star(p, r) {
    for (let i = 0; i < 2; i++) {
      const leaf = oval(glass, 0xffefb7, ...p, 0.232 * r, r, 0.221 * r, 6, 4);
      if (i) leaf.rotation.z = PI / 2;
    }
  }
  star([0.204, 2.763, -2.774], 0.091);
  const rim = 3.015,
    end = 1.87,
    bay = 0.78;
  const header = (a) => 3.21 + 0.484 * cos(a * 1.39);
  cord(root, gold, 0.013, [
    [0, header(0), -2.8],
    [0, 2.955, -2.8],
  ]);
  // An arc of fluted copper and verdigris roofing. Leave the middle open
  // to the sky so the camera never has to pass through a ceiling.
  function roof(u, v) {
    const a = end * (2 * u - 1),
      scallop = cos(20 * PI * u);
    return arc(
      3.43 - v * 0.89 + 0.025 * scallop,
      a,
      header(a) - 0.11 + 0.663 * v * v - 0.087 * scallop * (1 - v),
    );
  }
  patch(root, sea, 80, 5, roof);
  for (const [v, c, r] of [
    [0, spruce, 0.073],
    [0.057, butter, 0.034],
    [1, spruce, 0.069],
    [0.979, gold, 0.033],
  ])
    curve(root, c, r, (u) => roof(u, v), 80, 5);
  for (let i = 0; i <= 10; i++) {
    curve(root, 0xaed8ae, 0.028, (v) => roof(i / 10, v), 10);
    const p = roof(i / 10, 1);
    bead(root, gold, p, i === 5 ? 0.121 : 0.063, 1.4);
  }
  curve(
    root,
    spruce,
    0.094,
    (u) => {
      const a = end * (2 * u - 1);
      return arc(rim, a, header(a) - 0.037);
    },
    60,
  );
  // Rose swags are folded sheets with a piped hem, pinched at the posts.
  for (const [from, to] of [
    [-end, -bay],
    [-bay, 0],
    [0, bay],
    [bay, end],
  ]) {
    const valance = (u, v) => {
      const a = from + (to - from) * u,
        sag = sin(u * PI),
        fold = cos(v * 5 * PI);
      return arc(
        rim - 0.04 - 0.14 * sag - 0.024 * fold,
        a,
        header(a) - 0.05 - 0.147 * v - sag * (0.22 + 0.205 * v),
      );
    };
    patch(root, pink, 16, 12, valance);
    curve(root, petal, 0.036, (u) => valance(u, 0.75), 22);
    curve(root, butter, 0.03, (u) => valance(u, 1), 22);
    const string = (u) => {
      const a = from + (to - from) * u;
      return arc(2.85, a, header(a) - 0.154 - 0.767 * sin(PI * u));
    };
    curve(root, spruce, 0.013, string, 22, 5);
    for (let i = 1; i < 12; i++) {
      const p = string(i / 12);
      if (i % 3) bead(glass, light, p, 0.032, 1.18);
      else {
        const q = [p[0], p[1] - 0.136, p[2]];
        cord(root, gold, 0.009, [p, q]);
        star(q, 0.074);
      }
    }
  }

  function lamp(u, h, v) {
    cord(root, gold, 0.016, [
      [u, h, v],
      [u, h - 0.496, v],
    ]);
    const m = group(root);
    m.position.set(u, h - 0.56, v);
    turn(m, spruce, 0, 0, 0, [
      [0.17, 0.055],
      [0.17, 0.102],
      [0.094, 0.149],
      [0.04, 0.224],
      [0.001, 0.226],
    ]);
    turn(m, gold, 0, 0, 0, [
      [0.014, -0.295],
      [0.097, -0.266],
      [0.143, -0.208],
      [0.154, -0.187],
    ]);
    bead(glass, 0xffe3a2, [u, h - 0.628, v], 0.132, 1.32);
    for (let i = 0; i < 4; i++)
      curve(
        m,
        gold,
        0.012,
        (t) => arc(0.13 + 0.021 * sin(t * PI), (i * PI) / 2, 0.081 - 0.294 * t),
        5,
        5,
      );
    bead(m, gold, [0, -0.316, 0], 0.035, 1.55);
  }
  function blossom(p, i) {
    const g = group(root);
    g.position.set(...p);
    g.rotation.set(-0.42 + 0.4 * sin(i * 1.76), 0.63 * sin(i * 2.35), i);
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5;
      const pet = oval(
        g,
        [pearl, silk, pink][i % 3],
        0.057 * sin(a),
        0.057 * cos(a),
        0,
        0.054,
        0.084,
        0.043,
        6,
        4,
      );
      pet.rotation.z = -a;
    }
    bead(g, butter, [0, 0, 0.047], 0.049);
  }
  for (const sign of [-1, 1]) {
    for (const angle of [bay, end]) {
      const a = angle * sign,
        [u, , v] = arc(rim, a, 0),
        h = header(a);
      block(u, v, 0.35, h);
      turn(
        root,
        pearl,
        u,
        0,
        v,
        [
          [0.239, 0],
          [0.239, 0.151],
          [0.181, 0.217],
          [0.17, 0.402],
          [0.109, 0.56],
          [0.088, h - 0.418],
          [0.16, h - 0.204],
          [0.193, h],
        ],
        16,
      );
      for (const b of [0.126, 0.374, h - 0.32, h - 0.164])
        post(root, gold, u, b, v, b === 0.126 ? 0.25 : 0.182, 0.067);
      for (const da of [-0.24, 0.24]) {
        if (abs(a + da) > end) continue;
        curve(
          root,
          pearl,
          0.047,
          (t) => arc(rim, a + da * t * t, h - 0.784 * (1 - t) ** 2 - 0.09),
          12,
        );
      }
      lamp(u - 0.368 * sign, h - 0.17, v + 0.239);
      // Silk tied low against each column with a spray of little roses.
      function drape(t, w) {
        const width =
          0.152 + 0.37 * (t - 0.46) ** 2 + 0.105 * smooth((t - 0.72) * 4);
        const side = (w - 0.5) * width * 2 + 0.27 * sin(t * PI);
        return [
          u + sign * side,
          t * (h - 0.303) + 0.132 + 0.054 * cos(3 * tau * w),
          v + 0.176 + 0.08 * cos(4 * tau * w),
        ];
      }
      patch(root, silk, 20, 10, (w, t) => drape(t, w));
      for (const edge of [0, 1])
        curve(root, butter, 0.022, (t) => drape(t, edge), 20);
      curve(
        root,
        gold,
        0.047,
        (w) => [
          u + sign * (0.09 + 0.351 * w),
          1.277 - 0.082 * sin(w * PI),
          v + 0.256,
        ],
        8,
      );
      blossom([u + sign * 0.252, 1.24, v + 0.32], 1);
      const vine = (t) => [
        u + 0.21 * sin(10 * t),
        0.055 + 1.228 * t,
        v + 0.227 * cos(10 * t),
      ];
      curve(root, spruce, 0.024, vine, 18);
      for (let j = 0; j < 7; j++) {
        const p = vine(j / 6);
        if (j % 2 === 0) blossom(p, j);
        const leaf = oval(
          root,
          j % 2 ? sea : 0x639250,
          ...p,
          0.077,
          0.156,
          0.051,
          6,
          4,
        );
        leaf.rotation.z = j % 2 ? 0.728 : -0.665;
      }
    }
    for (let i = 0; i < 13; i++) {
      const a = sign * (bay + 0.14 + i * 0.069),
        p = arc(
          3.017 + 0.147 * sin(i * 2.4),
          a,
          0.24 + 0.146 * sin(i * 2.63) ** 2,
        );
      if (i % 2 === 0) block(p[0], p[2], 0.247, 0.415);
      oval(
        root,
        i % 2 ? 0x74a36a : 0x548369,
        p[0],
        0.082,
        p[2],
        0.241,
        0.178,
        0.225,
        7,
        4,
      );
      const sprig = oval(
        root,
        0x92b65e,
        p[0] + 0.087,
        p[1] - 0.044,
        p[2],
        0.062,
        0.17,
        0.057,
        6,
        4,
      );
      sprig.rotation.z = -0.66;
      blossom(p, i);
    }
  }
})();
