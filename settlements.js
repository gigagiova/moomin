// The little coastal settlements use the same light, scale and soft edges as
// the riverside props. Bake each plot into the existing story renderer.
(function settlements() {
  const { oval, post, turn, patch, solid, cord } = story;
  const ivory = 0xffefca,
    oak = 0xa75a35,
    root = 0x663739,
    honey = 0xffac38,
    berry = 0xce3749,
    sea = 0x228583,
    spruce = 0x1d5359,
    pink = 0xf39ca3,
    sky = 0x79c6da;
  const shapes = new Map();
  function piece(p, x, y, z, yaw = 0) {
    const g = group(p);
    g.position.set(x, y, z);
    g.rotation.y = yaw;
    return g;
  }
  function board(p, c, x, y, z, w, h, d, r = 0.04) {
    const key = [w, h, d, r].join();
    if (!shapes.has(key))
      shapes.set(
        key,
        roundedBoard(w, h, d, min(r, w * 0.45, h * 0.45, d * 0.45)),
      );
    return solid(p, shapes.get(key), c, x, y, z);
  }
  function place(id, name, range, make) {
    const plot = atlas.lots[id],
      [x, z] = plot,
      start = lowObstacles.length;
    const s = story.site(name, x, z, range);
    s.plot = plot;
    make(s, s.root);
    plot.blocks = lowObstacles.slice(start);
  }
  function bunting(p, from, to, sag, n) {
    function at(t) {
      return from.map(
        (a, i) => a + (to[i] - a) * t - (i === 1 ? 4 * t * (1 - t) * sag : 0),
      );
    }
    cord(p, oak, 0.016, [from, at(0.5), to], 12, 4);
    for (let i = 0; i < n; i++)
      patch(p, [berry, ivory, honey, sea, pink][i % 5], 2, 2, (u, v) => {
        const [x, y, z] = at((i + 0.5 + (u - 0.5) * 0.8 * (1 - v)) / n);
        return [x, y - 0.35 * v, z + sin(i + v * 1.6) * 0.08 * v];
      });
  }
  // Ribbed oak staves with two painted iron hoops and a raised lid.
  function cask(p, x, y, z, size = 1) {
    const g = piece(p, x, y, z);
    g.scale.setScalar(size);
    turn(
      g,
      0xbd6e36,
      0,
      0,
      0,
      [
        [0.34, 0],
        [0.4, 0.15],
        [0.435, 0.48],
        [0.4, 0.81],
        [0.35, 0.96],
        [0.31, 0.96],
        [0.31, 0.91],
        [0, 0.91],
      ],
      14,
    );
    for (const a of [0.18, 0.76])
      post(g, spruce, 0, a, 0, 0.417, 0.093, 0.418, 14);
    oval(g, root, 0.17, 0.91, 0, 0.058, 0.022, 0.058, 8, 4);
  }
  function windowPane(p, x, y, z, w, paint) {
    const frame = piece(p, x, y, z);
    frame.scale.setScalar(w);
    oval(frame, paint, 0, 0, 0, 1.08, 1.09, 0.135, 18);
    oval(frame, ivory, 0, 0, 0.08, 0.936, 0.936, 0.127, 18);
    oval(frame, 0xf6a646, 0, 0, 0.149, 0.77, 0.77, 0.14, 16);
    oval(frame, 0xffdb7a, 0, 0.085, 0.216, 0.675, 0.675, 0.084, 14);
    for (let i = 0; i < 2; i++)
      board(frame, ivory, 0, 0, 0.294, 0.13, 1.7, 0.1).rotation.z =
        (i * PI) / 2;
  }
  function awning(p, y, z, c, width) {
    for (let j = 0; j < 9; j++) {
      const tone = j % 2 ? ivory : c;
      patch(p, tone, 3, 7, (u, v) => [
        ((j + u - 4.5) * width) / 9,
        y - 0.56 * v * v + 0.034 * sin(u * PI),
        z + sin(1.34 * v) * 1.13,
      ]);
      oval(
        p,
        tone,
        ((j - 4) * width) / 9,
        y - 0.558,
        z + 1.09,
        width / 17.64,
        0.177,
        0.058,
        10,
        5,
      );
    }
    cord(
      p,
      oak,
      0.044,
      [
        [-width * 0.5, y - 0.56, z + 1.035],
        [0, y - 0.54, z + 1.05],
        [width * 0.5, y - 0.56, z + 1.035],
      ],
      4,
    );
  }
  // Bent timber roof with a slight kick at the eaves. Both gables follow
  // the same profile as the seams and the ivory verge boards.
  const ridge = (x) =>
    5.28 - 2.37 * (Math.sqrt(0.016 + x * x) - 0.126) + 0.26 * x * x;
  function cottage(id, name, paint, trim, roof, angle, scale, winter = false) {
    place(id, name, 59, (s, p) => {
      const g = piece(p, 0, 0.11, 0, angle);
      g.scale.setScalar(scale);
      s.block(0, 0, 2.1 * scale, 5.25 * scale);
      for (const x of [-1.57, 0, 1.57])
        for (const z of [-1.39, 1.39])
          post(g, root, x, -0.32, z, 0.153, 0.96, 0.163, 9);
      board(g, oak, 0, -0.074, 0, 4, 0.34, 3.54, 0.073);
      board(g, paint, 0, 1.625, 0, 3.69, 3.23, 3.27, 0.125);
      for (const side of [-1, 1]) {
        patch(g, paint, 22, 1, (u, v) => {
          const x = u * 2 - 1;
          return [x * 1.84, 3.08 + (ridge(0.85 * x) - 3.08) * v, side * 1.616];
        });
        for (const z of [-1.57, 1.57])
          board(g, ivory, side * 1.78, 1.64, z, 0.18, 3.24, 0.182);
        const wall = piece(g, 1.843 * side, 0, 0, (PI * side) / 2);
        for (let i = -3; i <= 3; i++)
          board(wall, paint, i * 0.434, 1.6, 0, 0.414, 3.16, 0.058, 0.028);
        windowPane(wall, 0, 1.74, 0.026, 0.64, trim);
        board(wall, ivory, 0, 1, 0.072, 1.63, 0.118, 0.3);
        for (let i = 0; i < 6; i++)
          oval(
            wall,
            i % 2 ? berry : honey,
            (i - 2.5) * 0.236,
            1.115,
            0.2,
            0.107,
            0.115,
            0.104,
            7,
            5,
          );
        for (let i = 0; i < 4; i++)
          board(
            g,
            paint,
            side * (0.245 + 0.43 * i),
            1.6,
            1.63,
            0.416,
            3.15,
            0.048,
            0.024,
          );
        const edge = [];
        for (let j = 0; j <= 16; j++) {
          const x = (j - 8) / 8;
          edge.push([2.17 * x, ridge(x) + 0.024, side * 2.08]);
        }
        cord(g, ivory, 0.114, edge, 24, 7);
      }
      for (let j = 0; j < 7; j++) {
        patch(g, winter ? 0xfff6f1 : roof, 20, 4, (a, b) => {
          const x = a * 2 - 1,
            z = (j + b - 3.5) * 0.6;
          return [
            2.192 * x,
            ridge(x) + 0.1 + 0.05 * sin(PI * b) + 0.036 * z * z,
            z,
          ];
        });
      }
      for (const side of [-1, 1])
        board(
          g,
          trim,
          2.13 * side,
          ridge(1) - 0.034,
          0,
          0.18,
          0.21,
          4.27,
          0.071,
        );
      cord(
        g,
        trim,
        0.143,
        [
          [0, 5.54, -2.14],
          [0, 5.425, 0],
          [0, 5.54, 2.14],
        ],
        9,
        9,
      );
      board(g, root, -1.09, 4.81, -0.92, 0.574, 1.94, 0.584, 0.068);
      board(g, trim, -1.09, 5.79, -0.92, 0.731, 0.222, 0.741, 0.073);
      post(g, oak, -1.09, 6.03, -0.92, 0.204, 0.33, 0.222);
      windowPane(g, 0, 4.1, 1.614, 0.518, trim);
      board(g, ivory, -0.69, 1.18, 1.675, 1.4, 2.38, 0.121);
      board(g, trim, -0.69, 1.09, 1.75, 1.18, 2.19, 0.119);
      windowPane(g, -0.69, 1.69, 1.815, 0.32, root);
      oval(g, honey, -0.29, 0.94, 1.88, 0.085, 0.085, 0.091);
      windowPane(g, 0.884, 1.56, 1.636, 0.642, trim);
      board(g, oak, -0.69, 0.062, 1.913, 1.55, 0.185, 0.64);
      awning(g, 3.05, 1.622, trim, 3.63);
      if (!winter) {
        // A little fish-shaped sign.
        const fish = piece(g, 0.67, 2.79, 1.825);
        fish.rotation.z = 0.137;
        oval(fish, ivory, 0, 0, 0, 0.49, 0.204, 0.107);
        oval(fish, honey, 0.46, 0, 0.014, 0.135, 0.205, 0.05);
        oval(fish, spruce, -0.27, 0.037, 0.103, 0.044, 0.044, 0.02, 8, 5);
      }
      cask(g, 1.39, -0.126, 1.974, 0.718);
    });
  }
  cottage("rose", "Rose net loft", 0xdf554d, sea, 0x34637d, 0.62, 1.034);
  cottage("blue", "Blue net loft", 0x58abbb, berry, 0xb44142, 1.06, 1.12);
  cottage("yellow", "Chandlery", 0xffbd56, spruce, 0x428280, 0.9, 0.937);
  cottage("snow", "Winter cabin", 0xab4944, spruce, ivory, 2.3, 0.89, true);
  cottage("kiln", "Potter's cottage", 0xf4ad70, sea, 0xb74239, 2.52, 1);

  // A moored lugger with a filled, two-panel sail. Its hull is a sweep of
  // curved cross sections, pinched at both ends and higher at the bow.
  place("pier", "Sardine quay", 44, (s, p) => {
    p.position.y = 0;
    const boat = s.layer(p);
    for (const [color, a, b] of [
      [sea, 0, 0.68],
      [ivory, 0.68, 0.88],
      [berry, 0.88, 1],
    ]) {
      patch(boat, color, 16, 6, (u, v) => {
        const x = u * 2 - 1,
          t = a + (b - a) * v;
        return [
          x * (1.71 + 0.28 * t),
          -0.23 + 0.64 * t + 0.27 * x * x,
          0.71 * (1 - x * x) * Math.sqrt(t),
        ];
      });
      patch(boat, color, 16, 6, (u, v) => {
        const x = u * 2 - 1,
          t = a + (b - a) * v;
        return [
          x * (1.71 + 0.28 * t),
          -0.23 + 0.64 * t + 0.27 * x * x,
          -0.71 * (1 - x * x) * Math.sqrt(t),
        ];
      });
    }
    patch(boat, oak, 16, 2, (u, v) => {
      const x = u * 2 - 1;
      return [1.99 * x, 0.41 + 0.27 * x * x, (v - 0.5) * 1.42 * (1 - x * x)];
    });
    post(boat, root, -0.31, 2.29, 0, 0.061, 4.14, 0.043);
    oval(boat, honey, -0.31, 4.4, 0, 0.103, 0.106, 0.103);
    for (const side of [-1, 1]) {
      const w = side < 0 ? -1.27 : 2.05;
      for (let j = 0; j < 6; j++)
        patch(
          boat,
          side > 0 && [1, 2].includes(j) ? 0xed624a : ivory,
          6,
          3,
          (u, v) => {
            const t = (j + v) / 6;
            return [
              -0.32 + 0.094 * side + w * (0.99 - 0.935 * t) * u,
              0.84 + t * (side > 0 ? 3.11 : 2.66) + 0.22 * u,
              0.36 * (1 - t) * sin(u * PI) + 0.17 * side * u,
            ];
          },
        );
    }
    patch(boat, berry, 6, 2, (u, v) => [
      -0.3 - 0.94 * u,
      4.3 - v * 0.38 * (1 - u),
      0.09 * sin(6 * u),
    ]);
    s.respond((t) => {
      boat.position.y = 0.018 + 0.035 * sin(1.7 * t);
      boat.rotation.set(
        0.073 * cos(t),
        0.17 + 0.065 * sin(0.68 * t),
        0.029 * sin(1.8 * t),
      );
    });
    for (const x of [-1.48, 1.48]) {
      post(p, oak, x, 0.188, -1.05, 0.109, 1.21, 0.105);
      post(p, ivory, x, 0.747, -1.05, 0.113, 0.091);
      cord(
        p,
        0xf5c874,
        0.024,
        [
          [x, 0.65, -1.05],
          [x, 0.44, -0.69],
          [x, 0.6, -0.23],
        ],
        7,
        5,
      );
    }
    s.block(0, 0, 1.42, 1.04);
  });

  function market(id, name, accent, yaw, fruit) {
    place(id, name, 37, (s, p) => {
      const g = piece(p, 0, 0, 0, yaw);
      s.block(0, 0, 1.58, 2.41);
      for (const x of [-1.37, 1.37])
        for (const z of [-0.77, 0.72]) {
          post(g, oak, x, 1.108, z, 0.074, 2.78, 0.082, 8);
          oval(g, honey, x, 2.55, z, 0.116, 0.143, 0.116, 9, 5);
        }
      board(g, oak, 0, 2.408, -0.5, 3.41, 0.138, 1.34);
      awning(g, 2.54, 0.051, accent, 3.62);
      for (let i = 0; i < 8; i++)
        board(
          g,
          i % 2 ? oak : 0xc0743e,
          (i - 3.5) * 0.352,
          0.3,
          0.67,
          0.35,
          1.02,
          0.148,
        );
      board(g, ivory, 0, 0.84, 0.355, 3.17, 0.145, 1.17);
      board(g, accent, 0, 0.181, 0.764, 2.91, 0.094, 0.1);
      bunting(g, [-1.39, 2.22, 0.69], [1.39, 2.22, 0.69], 0.267, 7);
      for (let j = -1; j < 2; j++) {
        const x = j * 0.922;
        turn(
          g,
          0xe89c4c,
          x,
          0.918,
          0.4,
          [
            [0.31, 0],
            [0.396, 0.157],
            [0.412, 0.26],
            [0.37, 0.26],
            [0.37, 0.165],
            [0, 0.164],
          ],
          14,
        );
        const tone = [fruit, 0xffcb43, 0xe85737][j + 1];
        for (let i = 0; i < 9; i++) {
          const a = i * 2.39,
            b = i < 6 ? 0.233 : 0.108;
          const u = x + b * cos(a),
            z = 0.392 + b * sin(a),
            h = 1.206 + (i >= 6 ? 0.176 : 0);
          oval(g, tone, u, h, z, 0.122, 0.125, 0.132, 8, 6);
          if (i >= 6)
            oval(
              g,
              0x497638,
              u + 0.066,
              h + 0.125,
              z,
              0.088,
              0.034,
              0.044,
              7,
              5,
            ).rotation.z = 0.52;
        }
      }
      cask(g, -1.73, -0.091, 0.52, 0.941);
      cask(g, 1.68, -0.106, -0.41, 0.77);
    });
  }
  market("press", "Apple press", berry, 0.94, 0x7db649);
  market("stall", "Bluebell market", sea, -1.8, 0x667bc6);
  market("tea", "Tea at the cape", pink, 1.09, 0xb15198);

  // Clusters of bell-like woven skeps and big round-faced sunflowers.
  place("honey", "Honey garden", 42, (s, p) => {
    s.block(0, 0, 1.47, 2);
    board(p, oak, 0, 0.47, 0, 3.57, 0.196, 1.104);
    for (const x of [-1.45, 1.45])
      for (const z of [-0.31, 0.31])
        post(p, root, x, 0.128, z, 0.089, 0.811, 0.12);
    for (let i = -1; i <= 1; i++) {
      const g = piece(p, i * 1.14, 0.557, 0);
      g.scale.y = i === 0 ? 1.31 : 0.966;
      for (let j = 0; j < 7; j++) {
        const w = 0.515 - 0.008 * j * j;
        turn(
          g,
          j % 2 ? honey : 0xf0a238,
          0,
          j * 0.184,
          0,
          [
            [w - 0.04, 0],
            [w, 0.061],
            [w - 0.005, 0.167],
            [w - 0.047, 0.204],
            [0, 0.204],
          ],
          13,
        );
      }
      oval(g, root, 0, 0.33, 0.495, 0.133, 0.154, 0.04);
      oval(g, ivory, 0, 1.33, 0, 0.131, 0.1, 0.132);
    }
    const bees = s.layer(p);
    for (let i = 0; i < 7; i++) {
      const g = piece(
        bees,
        1.7 * sin(i * 1.512),
        1.6 + 0.566 * cos(i * 2.52),
        1.2 * cos(i * 1.512),
        i * 1.512,
      );
      oval(g, honey, 0, 0, 0, 0.133, 0.084, 0.085, 8, 6);
      oval(g, root, 0.023, 0, 0, 0.048, 0.087, 0.09, 8, 6);
      for (const z of [-1, 1])
        oval(
          g,
          ivory,
          0,
          0.077,
          0.064 * z,
          0.057,
          0.086,
          0.04,
          7,
          4,
        ).rotation.x = 0.74 * z;
    }
    s.respond((t) => {
      bees.rotation.y = 0.72 * t;
      bees.position.y = 0.22 * sin(2.42 * t);
    });
  });
  // A tethered hot-air balloon marks the pass through the pine woods.
  function balloon(id, name, tone, second) {
    place(id, name, 81, (s, p) => {
      const envelope = s.layer(p),
        basket = piece(envelope, 0, 0, 0);
      turn(
        basket,
        0xc37636,
        0,
        0,
        0,
        [
          [0, 0],
          [0.78, 0],
          [0.84, 0.12],
          [0.99, 1.31],
          [0.92, 1.36],
          [0.83, 1.26],
          [0.73, 0.19],
          [0, 0.16],
        ],
        16,
      );
      for (const y of [0.15, 0.45, 0.75, 1.05, 1.31])
        post(
          basket,
          0x894435,
          0,
          y,
          0,
          0.845 + y * 0.133,
          0.064,
          0.85 + y * 0.133,
          16,
        );
      for (let i = 0; i < 12; i++) {
        const a = (tau * i) / 12;
        patch(
          envelope,
          i % 2 ? ivory : i % 4 === 0 ? tone : second,
          5,
          18,
          (u, v) => {
            const phi = a + (u * tau) / 12,
              h = PI * (0.088 + v * 0.912);
            const r =
              sin(h) * (3.07 - 0.89 * cos(h)) * (1 + 0.06 * sin(u * PI));
            return [sin(phi) * r, 6.99 - 4.1 * cos(h), cos(phi) * r];
          },
        );
        if (i % 2 === 0)
          cord(
            basket,
            root,
            0.032,
            [
              [0.87 * sin(a), 0.88, 0.87 * cos(a)],
              [1.04 * sin(a), 2.68, 1.04 * cos(a)],
              [1.5 * sin(a), 3.94, 1.5 * cos(a)],
            ],
            5,
          );
        const point = (t) => [
          3.18 * sin(a + (t * tau) / 12),
          6.28 - 0.676 * sin(t * PI),
          3.18 * cos(a + (t * tau) / 12),
        ];
        cord(envelope, honey, 0.06, [point(0), point(0.5), point(1)], 8);
        oval(envelope, tone, ...point(0), 0.167, 0.25, 0.167);
      }
      post(basket, root, 0, 3.12, 0, 0.74, 0.34, 0.92, 20);
      oval(basket, honey, 0, 2.72, 0, 0.24, 0.49, 0.24);
      oval(basket, tone, 0, 11.06, 0, 0.42, 0.172, 0.42);
      post(p, oak, 0, 0.356, 0, 0.14, 1.2, 0.15);
      post(p, ivory, 0, 0.871, 0, 0.152, 0.108);
      post(p, root, 0, 3, 0, 0.034, 5.08);
      s.block(0, 0, 0.38, 1.2);
      s.respond((t) => {
        envelope.position.y = 5.04 + 0.298 * sin(t * 0.71);
        envelope.rotation.set(
          0.033 * cos(0.48 * t),
          0.32 * sin(0.29 * t),
          0.03 * sin(0.6 * t),
        );
      });
    });
  }
  balloon("basket", "Cloud meadow", berry, 0xfa8064);

  // A pair of canvas shelters on the old expeditions' tracks. Distinct
  // silhouettes help you find the kettle and the kite makers from the sea.
  place("tent", "The kite makers", 44, (s, p) => {
    s.block(0, 0, 1.81, 3.8);
    const g = piece(p, 0, 0, 0, 1.3);
    turn(
      g,
      0x985e3d,
      0,
      0,
      0,
      [
        [1.96, -0.41],
        [2, 0.06],
        [1.94, 0.195],
        [0, 0.195],
      ],
      24,
    );
    for (let i = 0; i < 14; i++) {
      const c = i % 2 ? ivory : 0xe67342;
      const strip = (u, v) => {
        const angle = ((i + u - 0.5) * tau) / 14;
        const r =
          0.075 + 2.01 * v - 0.26 * sin(PI * v) + 0.06 * v * sin(PI * u);
        return [
          r * sin(angle),
          4.56 - 2.69 * v + v * 0.108 * cos(tau * u),
          r * cos(angle),
        ];
      };
      patch(g, c, 4, 9, strip);
      if (i < 2 || i > 12) continue;
      patch(g, i % 2 ? 0xf9c568 : 0xffe6b6, 4, 3, (u, v) => {
        const a = (tau * (u + i - 0.5)) / 14;
        return [1.73 * sin(a), 0.12 + v * 1.93, 1.73 * cos(a)];
      });
      if (i % 2) oval(g, berry, ...strip(0.5, 1), 0.072, 0.123, 0.072, 8, 5);
    }
    post(g, oak, 0, 2.88, 0, 0.063, 5.31, 0.048);
    patch(g, sea, 7, 3, (u, v) => [
      1.37 * u,
      5.45 - 0.53 * v * (1 - u),
      0.15 * sin(5 * u),
    ]);
    oval(g, honey, 0, 4.59, 0, 0.17, 0.22, 0.17);
    for (const side of [-1, 1]) {
      const f = piece(g, 1.32 * side, 1.39, 0.93, side * 0.73);
      f.rotation.z = side * -0.24;
      patch(f, sea, 2, 2, (u, v) => [
        (u - 0.5) * 1.01 * (1 - abs(2 * v - 1)),
        (v - 0.5) * 1.42,
        0.09 * sin(PI * u),
      ]);
      patch(f, honey, 2, 1, (u, v) => [
        (u - 0.5) * v,
        -0.71 * (1 - v),
        0.089 * sin(PI * u) + 0.009,
      ]);
      cord(
        f,
        berry,
        0.019,
        [
          [0, -0.7, 0],
          [-0.12, -0.91, 0.1],
          [0.06, -1.23, 0.32],
        ],
        8,
      );
    }
  });
  place("picnic", "The explorers' table", 33, (s, p) => {
    s.block(0, 0, 1.35, 1.4);
    for (const x of [-0.84, 0.84]) {
      for (const z of [-0.57, 0.57])
        post(p, oak, x, 0.251, z, 0.091, 1.03, 0.099, 9);
      board(p, ivory, x, 0.685, 0, 0.19, 0.15, 1.72);
    }
    for (let i = 0; i < 6; i++)
      board(
        p,
        i % 2 ? oak : 0xbc7544,
        0,
        0.79,
        (i - 2.5) * 0.298,
        2.67,
        0.128,
        0.3,
      );
    board(p, ivory, -0.2, 0.868, 0.01, 1.31, 0.026, 1.34, 0.009).rotation.y =
      0.19;
    turn(p, sea, 0.775, 0.87, 0, [
      [0.15, 0],
      [0.28, 0.074],
      [0.28, 0.265],
      [0.165, 0.387],
      [0.2, 0.43],
      [0, 0.458],
    ]);
    oval(p, honey, 0.775, 1.367, 0, 0.06, 0.066, 0.059);
    cord(
      p,
      sea,
      0.052,
      [
        [0.94, 0.948, 0],
        [1.13, 1.045, 0],
        [1.208, 1.219, 0],
      ],
      6,
    );
    for (const z of [-0.47, 0.47]) {
      turn(
        p,
        berry,
        0.06,
        0.877,
        z,
        [
          [0.072, 0],
          [0.111, 0.036],
          [0.13, 0.221],
          [0.11, 0.224],
          [0.1, 0.18],
          [0, 0.18],
        ],
        12,
      );
      oval(p, honey, -0.53, 0.975, z, 0.179, 0.104, 0.188);
    }
    cask(p, -1.56, -0.1, 0.17, 0.87);
  });

  // Short, hand-set lengths of fence cling to the slope. Segment at each
  // post so no horizontal plank is left hanging above a low patch.
  function fence(id, points, color) {
    const s = story.sites.find((s) => s.plot === atlas.lots[id]);
    if (!s) return;
    const posts = points.map(([x, z]) => [x, s.groundAt(x, z), z]);
    for (let i = 0; i < posts.length; i++) {
      const [x, y, z] = posts[i];
      post(s.root, color, x, y + 0.31, z, 0.092, 1.01, 0.082, 8);
      oval(s.root, ivory, x, y + 0.825, z, 0.094, 0.084, 0.093, 8, 5);
      if (!i) continue;
      const [u, h, v] = posts[i - 1];
      for (const d of [0.26, 0.61])
        cord(
          s.root,
          color,
          0.049,
          [
            [u, h + d, v],
            [(x + u) * 0.5, (y + h) * 0.5 + d - 0.038, (z + v) * 0.5],
            [x, y + d, z],
          ],
          3,
        );
    }
  }
  fence(
    "honey",
    [
      [-2, 0.04],
      [-2.25, -1],
      [-1.33, -1.63],
      [0, -1.88],
      [1.14, -1.58],
      [2.2, -1.16],
      [2.32, 0.08],
    ],
    ivory,
  );
  fence(
    "press",
    [
      [-1.98, 0.61],
      [-2.37, -0.5],
      [-1.78, -1.39],
      [-0.55, -1.78],
      [0.67, -1.87],
    ],
    oak,
  );
  fence(
    "basket",
    [
      [-1.68, 0.78],
      [-1.85, -0.37],
      [-1.37, -1.39],
      [-0.22, -1.75],
      [0.98, -1.6],
      [1.66, -0.83],
    ],
    ivory,
  );
  // A pair of bunting strings and a tide clock break the row of gables.
  for (const id of ["rose", "blue", "yellow"]) {
    const s = story.sites.find((s) => s.plot === atlas.lots[id]);
    const g = s.root.children[0];
    const y = id === "blue" ? 3.34 : 3.26;
    bunting(g, [-1.87, y, 2.16], [1.87, y, 2.16], 0.458, 10);
    if (id === "blue") {
      board(g, sea, 0, 5.65, -0.86, 1.73, 1.75, 1.55, 0.069);
      windowPane(g, 0, 5.758, -0.061, 0.522, root);
      turn(
        g,
        0xa63732,
        0,
        6.32,
        -0.86,
        [
          [0, 0],
          [1.371, 0],
          [1.369, 0.14],
          [0.64, 0.52],
          [0.187, 1.06],
          [0.016, 1.47],
        ],
        8,
      );
      oval(g, honey, 0, 7.77, -0.86, 0.142, 0.144, 0.139);
    }
    if (id === "rose") {
      // A painted life ring slung from the side wall.
      const ring = piece(g, 1.921, 1.81, 0.035, PI / 2);
      for (let j = 0; j < 8; j++) {
        const a = (j * PI) / 4;
        const segment = solid(
          ring,
          new T.TorusGeometry(0.426, 0.096, 6, 6, PI / 4 + 0.012),
          j % 2 ? ivory : berry,
          0,
          0,
          0.246,
        );
        segment.rotation.z = a;
      }
    }
  }
  // Three gulls share a single batch as they bank above a channel. Each
  // flight follows a fixed sea lane, with no network traffic or simulation.
  function gulls(x, z, rx, rz) {
    const s = story.site("Sea birds", x, z, 48);
    s.root.position.y = 0;
    const flock = s.layer(s.root);
    for (const i of [-1, 0, 1]) {
      const g = piece(flock, i * 1.52, i * 0.49, -abs(i) * 1.25);
      g.rotation.z = 0.14 * i;
      oval(g, 0xfffcf4, 0, 0, 0, 0.147, 0.13, 0.353, 10, 6);
      oval(g, 0xfffcf4, 0, 0.096, 0.244, 0.157, 0.148, 0.157, 9, 6);
      oval(g, 0xffaa23, 0, 0.093, 0.423, 0.064, 0.045, 0.112, 8, 4);
      for (const side of [-1, 1]) {
        oval(
          g,
          0x382435,
          side * 0.114,
          0.127,
          0.338,
          0.023,
          0.024,
          0.024,
          6,
          4,
        );
        for (const [tone, a, b] of [
          [0xf5f2e9, 0, 0.8],
          [0x405467, 0.8, 1],
        ]) {
          patch(g, tone, 7, 3, (u, v) => {
            const t = a + u * (b - a);
            return [
              side * (0.06 + t * 0.814),
              0.206 * sin(t * PI) + 0.028 * sin(PI * v) + t * 0.1 * i,
              0.187 - 0.393 * t * t - v * 0.373 * (1 - t * t),
            ];
          });
        }
        oval(
          g,
          ivory,
          0.072 * side,
          0,
          -0.309,
          0.067,
          0.027,
          0.174,
          8,
          4,
        ).rotation.y = -0.23 * side;
      }
    }
    s.respond((time, d, night) => {
      flock.visible = night < 0.6;
      if (!flock.visible) return;
      const a = (time * tau * 61) / 1800 + x;
      flock.position.set(rx * sin(a), 6.6 + 1.6 * cos(2 * a), rz * cos(a));
      flock.rotation.set(
        0.053 * sin(2 * a),
        Math.atan2(rx * cos(a), -rz * sin(a)),
        -0.217 - 0.174 * cos(a),
      );
    });
  }
  gulls(42, -3, 9, 2.1);
  gulls(71, -27, 4.2, 1.51);
  gulls(-61, 33, 12, 2.88);
  gulls(-6, -76, 12, 1.95);
  gulls(20, 54, 1.5, 10);
  gulls(75, 30, 7.5, 2.75);
  gulls(-128, 37, 8.5, 3);
})();
