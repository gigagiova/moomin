// Each design is sculpted in its own local frame. Bake the pieces once on
// demand. All copies of one design at one detail level share a single draw.
const gardenArt = (() => {
  const kinds = worldPlan.pieces;
  const milk = 0xfff6d8,
    butter = 0xffdf84,
    honey = 0xf5a435,
    brass = 0xcb772e,
    cocoa = 0x663935,
    bark = 0x955337,
    cedar = 0xb8693e,
    maple = 0xde9650,
    pine = 0x205d56,
    green = 0x418749,
    leaf = 0x7bb547,
    lime = 0xb6d556,
    teal = 0x32988c,
    mint = 0x6ac4ad,
    sea = 0x80e4db,
    berry = 0xad2442,
    poppy = 0xed4546,
    rose = 0xff8193,
    blush = 0xffc7ba,
    sides = [-1, 1];
  // Tag glass and moving water in the baked colour so neither costs a
  // second material or its own light, even with a whole row of lanterns.
  const glass = new T.Color(3.2, 1.3, 0.24),
    water = new T.Color(0.17, 0.79, 2.4);
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  paint.onBeforeCompile = (s) => {
    s.uniforms.nap = { value: grainMap };
    s.uniforms.seconds = clockTime;
    s.uniforms.night = darkness;
    s.vertexShader =
      "varying vec3 smallWorld;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsmallWorld=position;",
      );
    s.fragmentShader =
      `
      varying vec3 smallWorld;
      uniform sampler2D nap;
      uniform float seconds, night;
    ` +
      s.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      float glassMask=step(1.7,diffuseColor.r);
      float waterMask=step(1.7,diffuseColor.b);
      vec2 patchUV=smallWorld.xz+smallWorld.y*vec2(.52,1.43);
      vec3 thread=texture2D(nap,patchUV*.44).rgb;
      diffuseColor.rgb=min(vec3(1.),diffuseColor.rgb)*(.81+.14*thread.r+.16*thread.g+.07*thread.b);
      diffuseColor.rgb+=waterMask*.13*sin(42.*length(smallWorld.xz)-seconds*5.)*vec3(.73,.97,1.);
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=hemisphereLights[0].skyColor*.135*edge*edge*sqrt(max(vec3(.0),diffuseColor.rgb));
      outgoingLight+=glassMask*vec3(1.33,.68,.19)*(.38+night*(.98+.046*sin(seconds*3.1)));
      #include <opaque_fragment>`,
        );
  };
  function sculpt(kind, detail, forBook = false) {
    const source = new T.Group();
    const {
      at,
      box: rounded,
      rod,
      curve,
      ring,
      unit,
      add,
      finish,
    } = miniatureKit(source);
    function box(c, x, y, z, w, h, d, r) {
      if (detail) return rounded(c, x, y, z, w, h, d, r);
      add(
        unit("board", () => new T.BoxGeometry(1, 1, 1)),
        c,
        x,
        y,
        z,
        w,
        h,
        d,
      );
    }
    // Keep silhouettes curved at a distance; omit individual stitches and
    // use fewer longitudinal rings for fruit, petals, buttons and leaves.
    function bud(c, x, y, z, w, h = w, d = w, roll = 0, pitch = 0, yaw = 0) {
      const r = max(w, h, d);
      const n = detail
        ? r < 0.085
          ? 5
          : r < 0.19
            ? 7
            : r < 0.29
              ? 9
              : 13
        : r < 0.43
          ? 5
          : 7;
      const g = unit(
        "petal" + n,
        () => new T.SphereGeometry(1, n, Math.round(n * 0.6)),
      );
      const q =
        roll || pitch || yaw
          ? new T.Quaternion().setFromEuler(
              new T.Euler(pitch, yaw, roll, "YXZ"),
            )
          : undefined;
      add(g, c, x, y, z, w, h, d, q);
    }
    function velvet(c, x, y, z, w, h, d) {
      const n = detail ? 16 : 7;
      add(
        unit(
          "silk" + n,
          () => new T.SphereGeometry(1, n, Math.ceil(n * 0.625)),
        ),
        c,
        x,
        y,
        z,
        w,
        h,
        d,
      );
    }
    function crown(c, x, y, z, w, h, d) {
      if (!detail) return bud(c, x, y, z, w, h, d);
      const g = unit("crown", () => {
        const dome = new T.SphereGeometry(1, 18, 11);
        const p = dome.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i),
            v = p.getY(i),
            w = p.getZ(i),
            a = Math.atan2(w, u);
          const fold =
            0.07 *
            (1 - v * v) *
            (sin(5 * a + v * 1.6) + 0.47 * cos(3 * a - v * 4));
          p.setXYZ(i, u * (1 + fold), v - 0.65 * fold, w * (1 + fold));
        }
        return dome;
      });
      add(g, c, x, y, z, w, h, d);
    }
    function turn(c, profile, n = 16, flutes = 0) {
      if (!detail) {
        profile = profile.filter(
          (p, i) => i === 0 || i === profile.length - 1 || i % 2 === 1,
        );
        flutes = 0;
      }
      const points = profile.map(([r, y]) => new T.Vector2(r, y));
      const g = new T.LatheGeometry(
        points,
        detail ? n : Math.max(8, Math.floor(n / 2)),
      );
      if (flutes) {
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const [r, y] = profile[i % profile.length],
            x = pos.getX(i),
            z = pos.getZ(i),
            a = Math.atan2(x, z),
            wave = sin(a * flutes + 0.32) * 0.087 * r;
          pos.setXYZ(i, x * (1 - 0.46 * wave), y + wave, z * (1 - 0.46 * wave));
        }
        g.computeVertexNormals();
      }
      add(g, c);
      g.dispose();
    }
    function sprig(x, y, z, r, angle = 0) {
      for (const s of sides)
        bud(
          s === 1 ? leaf : green,
          x + s * r * 0.47,
          y + 0.27 * r,
          z,
          0.67 * r,
          0.18 * r,
          0.36 * r,
          s * 0.58,
          0.22,
          angle,
        );
    }
    function daisy(x, y, z, r, c = milk, tilt = 0.48, petals = 7) {
      at(
        x,
        y,
        z,
        () => {
          if (detail)
            for (let i = 0; i < petals; i++) {
              const a = (tau * i) / petals;
              bud(
                c,
                0.54 * r * cos(a),
                0.54 * r * sin(a),
                0,
                0.55 * r,
                0.26 * r,
                0.178 * r,
                a,
              );
            }
          else bud(c, 0, 0, 0, r, r, 0.25 * r);
          bud(honey, 0, 0, 0.139 * r, 0.4 * r, 0.4 * r, 0.255 * r);
        },
        0,
        -tilt,
      );
    }
    function picket(x, h) {
      box(milk, x, h / 2 - 0.083, 0, 0.236, h + 0.1, 0.134, 0.056);
      bud(milk, x, h - 0.049, 0, 0.118, 0.119, 0.067);
      if (detail)
        for (const y of [0.23, 0.56])
          bud(brass, x, y, 0.066, 0.027, 0.027, 0.014);
    }
    function fence() {
      for (const y of [0.23, 0.56])
        box(pine, 0, y, -0.089, 1.012, 0.11, 0.08, 0.028);
      for (let i = -1; i <= 1; i++) picket(i / 3, i ? 0.73 : 0.82);
      if (detail) daisy(0, 0.39, 0.093, 0.122, blush, 0.05, 6);
    }
    function bench() {
      if (!detail) {
        for (const s of sides) {
          box(pine, 0.754 * s, 0.19, 0, 0.14, 0.56, 0.628);
          box(teal, 0.792 * s, 0.682, -0.34, 0.116, 0.712, 0.12);
        }
        box(maple, 0, 0.822, -0.341, 1.56, 0.441, 0.093);
        box(cedar, 0, 0.348, 0.016, 1.88, 0.153, 0.8);
        box(0x87c9a0, 0, 0.444, 0.036, 1.682, 0.131, 0.74);
        return;
      }
      for (const s of sides) {
        for (const z of [-0.24, 0.26])
          rod(
            pine,
            [s * 0.796, -0.155, z * 1.25],
            [s * 0.748, 0.42, z],
            0.081,
            0.067,
          );
        box(teal, s * 0.78, 0.707, -0.323, 0.118, 0.722, 0.13, 0.048);
        bud(honey, s * 0.78, 1.075, -0.323, 0.094);
        curve(
          teal,
          [
            [s * 0.806, 0.42, 0.25],
            [s * 0.83, 0.636, 0.276],
            [s * 0.843, 0.703, 0.147],
            [s * 0.818, 0.729, -0.18],
            [s * 0.78, 0.787, -0.323],
          ],
          0.062,
          9,
        );
        if (detail) bud(brass, s * 0.844, 0.699, 0.19, 0.075, 0.061, 0.099);
      }
      box(cedar, 0, 0.348, 0.016, 1.88, 0.153, 0.8, 0.062);
      box(leaf, 0, 0.431, 0.027, 1.735, 0.139, 0.724, 0.068);
      // The seam between the cushions is a shallow V.
      for (const s of sides) {
        box(0x87c9a0, s * 0.394, 0.444, 0.036, 0.778, 0.131, 0.74, 0.065);
        if (detail)
          for (let i = 0; i < 6; i++)
            bud(
              milk,
              s * (0.092 + 0.12 * i),
              0.443,
              0.404,
              0.034,
              0.008,
              0.008,
            );
      }
      for (let i = -4; i <= 4; i++) {
        const h = 0.453 - i * i * 0.009;
        box(
          i % 2 ? maple : 0xefaf64,
          i * 0.159,
          0.566 + h / 2,
          -0.33,
          0.156,
          h,
          0.092,
          0.043,
        );
        bud(
          i % 2 ? maple : 0xefaf64,
          i * 0.159,
          0.56 + h,
          -0.33,
          0.078,
          0.073,
          0.046,
        );
      }
      curve(
        pine,
        [
          [-0.77, 0.929, -0.323],
          [-0.485, 1.015, -0.323],
          [0, 1.107, -0.323],
          [0.485, 1.015, -0.323],
          [0.77, 0.929, -0.323],
        ],
        0.058,
        16,
      );
      daisy(0, 0.895, -0.249, 0.156, milk, 0.14, 8);
    }
    function arch() {
      if (!detail) {
        for (const s of sides)
          box(teal, s * 1.22, 0.954, 0, 0.188, 2.306, 0.44);
        curve(
          green,
          Array.from({ length: 11 }, (_, i) => [
            1.22 * cos((PI * i) / 10),
            1.965 + 0.93 * sin((PI * i) / 10),
            0,
          ]),
          0.257,
          13,
        );
        for (let i = 0; i < 7; i++) {
          const a = (PI * i) / 6;
          bud(
            i % 2 ? rose : blush,
            1.22 * cos(a),
            1.965 + 0.93 * sin(a),
            0.233,
            0.162,
          );
          bud(glass, (i - 3) * 0.365, 2.04 + 0.026 * (i - 3) ** 2, 0, 0.063);
        }
        return;
      }
      for (const s of sides) {
        const x = s * 1.22;
        for (const z of [-0.208, 0.208]) {
          box(pine, x, 0.954, z, 0.151, 2.306, 0.16, 0.069);
          box(teal, x, 0.155, z, 0.218, 0.336, 0.208, 0.045);
          box(butter, x, 0.348, z, 0.207, 0.061, 0.195, 0.02);
          bud(maple, x, 2.112, z, 0.105);
        }
        for (const y of [0.712, 1.321, 1.944])
          box(mint, x, y, 0, 0.112, 0.104, 0.55);
        if (detail)
          for (const q of sides)
            rod(teal, [x, 0.712, 0.204 * q], [x, 1.913, -0.204 * q], 0.037);
      }
      const top = (a, z) => [1.22 * cos(a), 1.96 + 0.93 * sin(a), z];
      for (const s of sides)
        curve(
          teal,
          Array.from({ length: 13 }, (_, i) => top((PI * i) / 12, 0.202 * s)),
          0.084,
          detail ? 24 : 12,
        );
      for (let i = 0; i < 7; i++) {
        const a = (PI * i) / 6;
        rod(pine, top(a, -0.2), top(a, 0.2), 0.052);
      }
      for (let i = 0; i < 13; i++) {
        const a = (PI * i) / 12,
          [x, y] = top(a, 0);
        bud(green, x, y + 0.057, -0.083, 0.251, 0.151, 0.355, a - PI / 2);
        if (detail) {
          bud(
            i % 2 ? leaf : lime,
            x - 0.133,
            y + 0.142,
            0.159,
            0.18,
            0.073,
            0.166,
            a,
          );
          bud(green, x + 0.098, y + 0.016, 0.191, 0.19, 0.074, 0.11, a - 0.93);
        }
        if (i % 2 === 0) {
          const r = i === 6 ? 0.21 : 0.162;
          daisy(x, y + 0.037, 0.297, r, i % 4 ? rose : blush, 0.291, 5);
          if (detail) daisy(x, y + 0.085, -0.285, 0.14, blush, 2.91, 5);
        }
      }
      for (const s of sides) {
        const x = 1.221 * s;
        curve(
          green,
          [
            [x, -0.11, 0.26],
            [x - 0.1, 0.62, 0.235],
            [x + 0.09, 0.94, 0.253],
            [x - 0.11, 1.42, 0.253],
            [x, 2.12, 0.19],
          ],
          0.043,
          12,
        );
        if (detail)
          for (let i = 0; i < 9; i++) {
            const a = i * 2.6;
            bud(
              i % 3 ? leaf : green,
              x + 0.113 * cos(a),
              0.392 + i * 0.187,
              0.294,
              0.15,
              0.058,
              0.094,
              cos(a) * 0.95,
            );
            if (i % 3 === 0)
              daisy(
                x + 0.084 * cos(a),
                0.4 + i * 0.187,
                0.351,
                0.119,
                i % 2 ? rose : milk,
                0.45,
                5,
              );
          }
      }
      // Festoon of honey lights beneath the arch.
      const cord = Array.from({ length: 7 }, (_, i) => [
        (i - 3) * 0.365,
        2.066 + 0.026 * (i - 3) ** 2,
        0,
      ]);
      curve(cocoa, cord, 0.012, 8);
      for (const [x, y, z] of cord)
        bud(glass, x, y - 0.037, z, 0.054, 0.079, 0.054);
    }
    function lantern() {
      turn(
        pine,
        [
          [0, -0.17],
          [0.196, -0.17],
          [0.212, 0.064],
          [0.201, 0.108],
          [0.149, 0.148],
          [0.134, 0.239],
          [0.077, 0.33],
          [0.072, 1.066],
          [0.152, 1.132],
          [0, 1.146],
        ],
        16,
      );
      for (const y of [0.222, 1.042]) bud(honey, 0, y, 0, 0.138, 0.059, 0.138);
      turn(teal, [
        [0, 1.098],
        [0.148, 1.107],
        [0.244, 1.18],
        [0.251, 1.223],
        [0.21, 1.262],
        [0, 1.262],
      ]);
      velvet(glass, 0, 1.479, 0, 0.245, 0.324, 0.245);
      if (detail)
        for (let i = 0; i < 6; i++)
          at(
            0,
            0,
            0,
            () => {
              curve(
                pine,
                [
                  [0, 1.205, 0.166],
                  [0, 1.486, 0.245],
                  [0, 1.708, 0.204],
                ],
                0.018,
                5,
              );
            },
            (tau * i) / 6,
          );
      if (detail)
        turn(
          berry,
          [
            [0, 1.674],
            [0.278, 1.674],
            [0.348, 1.697],
            [0.337, 1.732],
            [0.24, 1.782],
            [0.14, 1.843],
            [0.066, 1.958],
            [0, 1.968],
          ],
          20,
        );
      turn(
        poppy,
        [
          [0, 1.704],
          [0.349, 1.708],
          [0.343, 1.749],
          [0.245, 1.79],
          [0.135, 1.888],
          [0.07, 1.974],
          [0, 1.998],
        ],
        20,
      );
      bud(honey, 0, 1.98, 0, 0.088, 0.106, 0.088);
      if (detail) {
        ring(brass, 0, 2.088, 0, 0.086, 0.016);
        daisy(0, 0.808, 0.105, 0.113, milk, 0.09);
      }
    }
    function pot() {
      turn(
        cedar,
        [
          [0, -0.091],
          [0.215, -0.091],
          [0.22, 0.025],
          [0.26, 0.072],
          [0.321, 0.428],
          [0.339, 0.464],
          [0.318, 0.51],
          [0, 0.515],
        ],
        24,
      );
      turn(
        0xed9965,
        [
          [0.292, 0.416],
          [0.348, 0.416],
          [0.355, 0.449],
          [0.349, 0.519],
          [0.321, 0.535],
          [0.305, 0.487],
        ],
        24,
      );
      bud(cocoa, 0, 0.487, 0, 0.303, 0.039, 0.303);
      if (detail) {
        ring(butter, 0, 0.348, 0, 0.311, 0.024, true);
        daisy(0, 0.224, 0.288, 0.09, milk, 0.211, 6);
      }
      for (let i = 0; i < 5; i++) {
        const a = (tau * i) / 5,
          r = i ? 0.297 : 0,
          x = r * sin(a),
          h = i === 0 ? 1.129 : 0.86 + 0.133 * cos(a * 3 + 2),
          z = r * cos(a);
        if (detail)
          curve(
            green,
            [
              [0, 0.503, 0],
              [0.57 * x, 0.598, 0.57 * z],
              [x, h, z],
            ],
            0.022,
            5,
          );
        else rod(green, [0, 0.51, 0], [x, h, z], 0.024, 0.024, 4);
        if (detail) sprig(0.55 * x, 0.571, 0.55 * z, 0.172, a);
        at(
          x,
          h,
          z,
          () =>
            daisy(
              0,
              0,
              0,
              i ? 0.154 : 0.183,
              i === 3 ? butter : milk,
              0.673,
              7,
            ),
          i ? a : 0,
        );
      }
    }
    function tulips() {
      for (const [x, h, z, c] of [
        [-0.277, 0.569, 0.128, rose],
        [-0.066, 0.772, -0.128, poppy],
        [0.257, 0.64, 0.04, honey],
        [0.051, 0.445, 0.236, blush],
      ]) {
        rod(green, [x * 0.88, -0.11, z * 0.8], [x, h, z], 0.024, 0.018, 6);
        for (const s of sides)
          bud(
            s === 1 ? 0x63ac53 : leaf,
            x + s * 0.108,
            0.161,
            z,
            0.071,
            0.241,
            0.077,
            -0.499 * s,
            s * 0.16,
          );
        bud(c, x, h, z, 0.122, 0.153, 0.122);
        if (detail)
          for (let i = 0; i < 3; i++) {
            const a = (tau * i) / 3 + h;
            bud(
              c,
              x + 0.064 * sin(a),
              h + 0.024,
              z + 0.064 * cos(a),
              0.105,
              0.161,
              0.044,
              0,
              0.226,
              a,
            );
          }
      }
    }
    function mushrooms() {
      const toad = (c) => {
        turn(milk, [
          [0, -0.107],
          [0.112, -0.107],
          [0.144, 0.049],
          [0.144, 0.124],
          [0.1, 0.234],
          [0.082, 0.388],
          [0.139, 0.409],
          [0, 0.45],
        ]);
        bud(butter, 0, 0.376, 0, 0.159, 0.048, 0.159);
        bud(milk, 0, 0.433, 0, 0.315, 0.092, 0.315);
        turn(
          c,
          [
            [0, 0.411],
            [0.312, 0.401],
            [0.338, 0.438],
            [0.32, 0.52],
            [0.233, 0.645],
            [0.151, 0.702],
            [0.092, 0.721],
            [0, 0.73],
          ],
          20,
        );
        for (let i = 0; i < (detail ? 9 : 5); i++) {
          const a = (tau * i) / (detail ? 9 : 5);
          const r = i % 2 ? 0.212 : 0.295,
            y = i % 2 ? 0.662 : 0.565;
          bud(
            milk,
            r * sin(a),
            y,
            r * cos(a),
            i % 2 ? 0.054 : 0.044,
            0.019,
            0.053,
            0,
            i % 2 ? 0.731 : 1.04,
            a,
          );
        }
        bud(milk, 0, 0.729, 0, 0.081, 0.017, 0.081);
      };
      at(0.117, 0, -0.04, () => toad(poppy), 0.128, 0.024, -0.127);
      at(-0.254, 0, 0.129, () => toad(0xe78440), 0, -0.024, 0.181, 0.648);
      if (detail) sprig(0, 0.011, 0.197, 0.167);
    }
    function fruit() {
      if (!detail) return bud(poppy, 0, 0, 0, 0.153, 0.151, 0.153);
      // Curl the cheek inwards just below the stem.
      turn(
        poppy,
        [
          [0, -0.107],
          [0.065, -0.127],
          [0.115, -0.091],
          [0.154, -0.008],
          [0.141, 0.089],
          [0.095, 0.127],
          [0.059, 0.124],
          [0, 0.095],
        ],
        16,
      );
      if (detail) {
        rod(cocoa, [0, 0.09, 0], [0.027, 0.192, 0.017], 0.021, 0.014, 5);
        bud(leaf, 0.081, 0.164, 0.062, 0.083, 0.035, 0.064, 0.305, -0.448);
        bud(
          blush,
          -0.056,
          0.063,
          0.133,
          0.026,
          0.018,
          0.012,
          0.235,
          -0.229,
          -0.622,
        );
      }
    }
    function apple() {
      turn(
        bark,
        [
          [0, -0.282],
          [0.43, -0.282],
          [0.424, 0.049],
          [0.327, 0.216],
          [0.264, 0.552],
          [0.218, 0.818],
          [0.183, 1.477],
          [0.272, 2.127],
          [0, 2.228],
        ],
        16,
        5,
      );
      if (detail)
        for (let i = 0; i < 4; i++)
          at(
            0,
            0,
            0,
            () => {
              rod(bark, [0, 0.48, 0], [0, -0.132, 0.527], 0.161, 0.107, 8);
              curve(
                bark,
                [
                  [0, 0.964, 0],
                  [0, 1.524, 0.41],
                  [0.138, 1.806, 0.762],
                  [0.245, 2.521, 0.844],
                ],
                0.129,
                6,
              );
            },
            1.044 + (i * PI) / 2,
          );
      // A low skirt of boughs, a second brighter crown and little yellow-green tips.
      for (let i = 0; i < 6; i++) {
        const a = (i * tau) / 6,
          h = 2.363 + 0.196 * cos(a * 2 + 1);
        at(
          0,
          h,
          0,
          () => {
            crown(i % 3 ? 0x78b141 : 0x669535, 0, 0, 0.634, 0.81, 0.707, 0.741);
            if (detail) {
              bud(leaf, 0.354, 0.322, 0.804, 0.482, 0.478, 0.457);
              bud(leaf, -0.142, 0.044, 1.189, 0.343, 0.215, 0.218);
              bud(lime, -0.338, 0.489, 1.087, 0.162, 0.062, 0.121, 0.47);
              bud(0x71a439, 0.309, -0.37, 1.145, 0.233, 0.08, 0.113, -0.46);
            }
            at(-0.291, -0.296, 1.264, fruit);
            if (i % 2 === 0) at(0.31, 0.445, 1.133, fruit);
          },
          a,
        );
      }
      crown(0x84b547, -0.084, 3.126, 0.154, 0.981, 0.946, 1.013);
      crown(0xa6c945, 0.41, 3.215, -0.326, 0.805, 0.639, 0.732);
      if (detail) {
        bud(leaf, -0.7, 3.026, -0.383, 0.644, 0.661, 0.673);
        bud(0xa6c745, -0.36, 3.496, 0.104, 0.68, 0.641, 0.684);
        for (let i = 0; i < 7; i++)
          at(
            0,
            0,
            0,
            () => {
              bud(0xb9d847, 0, 3.72, 0.761, 0.142, 0.066, 0.213, 0.26, -0.448);
              if (i % 2 === 0) at(0, 3.243, 0.979, fruit);
            },
            0.237 + (tau * i) / 7,
          );
        for (let i = 0; i < 5; i++)
          at(
            0,
            0,
            0,
            () => {
              sprig(0.02, 0.031, 0.424, 0.186);
              if (i === 2 || i === 4)
                daisy(-0.067, 0.129, 0.464, 0.092, milk, 0.729);
            },
            (tau * i) / 5,
          );
      }
    }
    function fir() {
      turn(
        bark,
        [
          [0, -0.251],
          [0.403, -0.251],
          [0.407, 0.032],
          [0.309, 0.27],
          [0.212, 1.212],
          [0.175, 2.34],
          [0, 2.45],
        ],
        14,
      );
      const shades = [0x287958, 0x378962, 0x4c9f69, 0x74b579];
      for (let i = 0; i < 4; i++)
        at(
          0,
          1.169 + i * 0.832,
          0,
          () => {
            const w = 1.332 - 0.204 * i;
            // A rolled edge, then a soft conical profile with a fluted hem.
            turn(
              shades[i],
              [
                [0, -0.083],
                [0.64 * w, -0.069],
                [0.867 * w, -0.042],
                [w, 0.065],
                [1.01 * w, 0.189],
                [0.934 * w, 0.29],
                [0.776 * w, 0.407],
                [0.547 * w, 0.76],
                [0.276 * w, 1.247],
                [0.107 * w, 1.514],
                [0, 1.539],
              ],
              detail ? 42 : 22,
              7,
            );
            if (detail)
              for (let j = 0; j < 7; j++) {
                const a = (tau * j) / 7;
                bud(
                  shades[i],
                  0.892 * w * sin(a),
                  0.197,
                  0.892 * w * cos(a),
                  0.186 * w,
                  0.14,
                  0.173 * w,
                  0,
                  -0.43,
                  a,
                );
                if (i < 2 && j % 3 === 0)
                  bud(
                    0xb26b3a,
                    0.802 * w * sin(a),
                    -0.063,
                    0.802 * w * cos(a),
                    0.062,
                    0.129,
                    0.071,
                    0.21,
                  );
              }
          },
          i * 0.398,
        );
    }
    function hydrangea() {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.334,
          y = 0.49 + 0.119 * sin(i * 1.713),
          z = i % 2 ? 0.143 : -0.122;
        bud(green, x, 0.212, z, 0.344, 0.319, 0.342);
        for (const s of sides)
          bud(
            i % 2 ? leaf : 0x69aa60,
            x + 0.119 * s,
            0.293,
            z + 0.21,
            0.191,
            0.093,
            0.149,
            0.38 * s,
          );
        const c = [0x95acee, 0xb294d8, 0xb5c6fd, 0xe696c2, 0xa99ce6][i];
        bud(c, x, y, z, 0.287, 0.277, 0.29);
        if (detail) {
          // Distribute tiny florets across the outside of each round cluster.
          for (let j = 0; j < 14; j++) {
            const a = j * 2.4 + i,
              h = j / 10 - 0.395,
              r = 0.254 * Math.sqrt(1 - h * h);
            const u = r * sin(a),
              v = r * cos(a);
            bud(
              j % 4 === 0 ? 0xd4c0ef : c,
              x + u,
              y + 0.254 * h,
              z + v,
              0.093,
              0.092,
              0.091,
            );
            if (j % 5 === 1)
              at(
                x + u,
                y + 0.254 * h,
                z + v,
                () => daisy(0, 0, 0.068, 0.084, 0xe7d8ff, 0, 4),
                a,
                -Math.asin(h),
              );
          }
        }
      }
    }
    function fountain() {
      turn(
        pine,
        [
          [0, -0.214],
          [0.799, -0.214],
          [0.862, 0.069],
          [0.891, 0.155],
          [0.847, 0.258],
          [0.819, 0.305],
          [0, 0.305],
        ],
        24,
      );
      turn(
        mint,
        [
          [0.824, 0.189],
          [0.925, 0.224],
          [0.984, 0.344],
          [0.955, 0.399],
          [0.884, 0.43],
          [0.823, 0.423],
          [0.802, 0.336],
        ],
        32,
      );
      turn(
        water,
        [
          [0.841, 0.381],
          [0, 0.381],
        ],
        28,
      );
      turn(
        teal,
        [
          [0, 0.381],
          [0.337, 0.381],
          [0.263, 0.491],
          [0.165, 0.54],
          [0.134, 0.659],
          [0.183, 0.773],
          [0.205, 0.803],
          [0, 0.812],
        ],
        18,
      );
      bud(honey, 0, 0.802, 0, 0.26, 0.081, 0.26);
      // A tiny duck perched on a scalloped ceramic bowl.
      turn(
        milk,
        [
          [0, 0.812],
          [0.198, 0.817],
          [0.32, 0.865],
          [0.481, 0.949],
          [0.521, 1.036],
          [0.489, 1.062],
          [0.434, 1.026],
          [0, 0.949],
        ],
        32,
        8,
      );
      turn(
        water,
        [
          [0.481, 1.023],
          [0, 1.023],
        ],
        24,
      );
      velvet(honey, 0, 1.138, 0, 0.239, 0.181, 0.261);
      velvet(butter, 0, 1.357, 0.076, 0.212, 0.211, 0.211);
      bud(honey, 0, 1.207, -0.222, 0.136, 0.109, 0.114, 0, 0.366);
      for (const s of sides) {
        velvet(0x4f3030, s * 0.083, 1.397, 0.26, 0.026, 0.032, 0.022);
        bud(
          butter,
          s * 0.194,
          1.165,
          -0.026,
          0.082,
          0.113,
          0.156,
          -0.15,
          0.494,
        );
        if (detail) {
          bud(milk, s * 0.083 - 0.004, 1.411, 0.279, 0.008);
          bud(blush, s * 0.146, 1.344, 0.229, 0.038, 0.023, 0.02);
        }
      }
      velvet(0xf98032, 0, 1.307, 0.283, 0.106, 0.043, 0.081);
      if (detail)
        for (let i = 0; i < 4; i++)
          at(
            0,
            0,
            0,
            () => {
              curve(
                water,
                [
                  [0, 1.021, 0.39],
                  [0, 1.056, 0.512],
                  [0, 0.981, 0.621],
                  [0, 0.391, 0.733],
                ],
                0.037,
                7,
              );
              bud(sea, 0, 0.398, 0.729, 0.126, 0.041, 0.088);
              if (detail) {
                ring(sea, 0, 0.393, 0.71, 0.13, 0.012, true, 1.372, 0.871);
                for (const s of sides)
                  bud(
                    milk,
                    s * 0.089,
                    0.464,
                    0.721,
                    0.021,
                    0.044,
                    0.026,
                    0.45 * s,
                  );
              }
            },
            (i * PI) / 2 + PI / 4,
          );
      if (detail) {
        ring(butter, 0, 0.158, 0, 0.891, 0.021, true);
        for (let i = 0; i < 9; i++) {
          const a = (tau * i) / 9;
          bud(
            milk,
            0.629 * sin(a),
            0.381,
            0.629 * cos(a),
            0.039,
            0.014,
            0.017,
            0,
            0,
            a,
          );
        }
      }
    }
    function birdhouse() {
      rod(cedar, [0, -0.133, 0], [0, 1.36, 0], 0.115, 0.071);
      bud(teal, 0, 0.111, 0, 0.179, 0.214, 0.164);
      box(teal, 0, 1.187, 0, 0.742, 0.106, 0.694);
      box(butter, 0, 1.46, 0, 0.61, 0.504, 0.477, 0.059);
      bud(butter, 0, 1.628, 0, 0.296, 0.247, 0.232);
      for (const s of sides)
        at(
          s * 0.19,
          1.793,
          0,
          () => {
            box(berry, 0, 0, 0, 0.551, 0.11, 0.707);
            if (detail)
              for (let i = -1; i <= 1; i++)
                box(poppy, 0, 0.047, i * 0.226, 0.561, 0.085, 0.219);
          },
          0,
          0,
          -s * 0.631,
        );
      bud(poppy, 0, 1.984, 0, 0.115, 0.111, 0.115);
      bud(cocoa, 0, 1.529, 0.243, 0.113, 0.113, 0.018);
      ring(milk, 0, 1.529, 0.25, 0.114, 0.024);
      rod(maple, [0, 1.338, 0.209], [0, 1.338, 0.409], 0.033);
      bud(cedar, 0, 1.338, 0.401, 0.052);
      if (detail) {
        daisy(0, 0.944, 0.084, 0.144, milk, 0.136);
        sprig(0, 0.689, 0.102, 0.136);
      }
    }
    function picnic() {
      // Woven border and uninterrupted centre for two seated walkers.
      box(berry, 0, -0.024, 0, 1.877, 0.086, 1.672, 0.042);
      box(0xe45b53, 0, 0.019, 0, 1.887, 0.049, 1.687, 0.024);
      if (detail)
        for (const s of sides) {
          for (const v of [0.678, 0.777])
            box(blush, 0, 0.046, s * v, 1.823, 0.008, 0.043, 0.002);
          for (const u of [0.746, 0.858])
            box(blush, s * u, 0.051, 0, 0.058, 0.006, 1.632, 0.002);
          if (detail)
            for (let i = -6; i <= 6; i++)
              bud(
                butter,
                i * 0.139,
                0.023,
                s * 0.855,
                0.029,
                0.019,
                0.082,
                0,
                0.08 * s,
              );
        }
      at(
        -0.561,
        0.052,
        -0.467,
        () => {
          turn(cedar, [
            [0, 0],
            [0.197, 0],
            [0.235, 0.198],
            [0.219, 0.242],
            [0, 0.23],
          ]);
          if (detail)
            for (const h of [0.058, 0.137, 0.224])
              ring(maple, 0, h, 0, 0.196 + 0.145 * h, 0.022, true);
          curve(
            brass,
            [
              [-0.223, 0.188, 0],
              [-0.196, 0.382, 0],
              [0, 0.464, 0],
              [0.196, 0.382, 0],
              [0.223, 0.188, 0],
            ],
            0.026,
            10,
          );
          if (detail)
            for (const s of sides)
              at(s * 0.093, 0.248, s * 0.055, fruit, 0, 0, 0, 0.607);
        },
        0.433,
      );
      if (detail)
        for (const s of sides)
          at(0.428 + s * 0.139, 0.053, -0.479, () => {
            turn(
              milk,
              [
                [0, 0],
                [0.057, 0],
                [0.084, 0.055],
                [0.092, 0.131],
                [0.072, 0.141],
                [0.072, 0.073],
                [0, 0.043],
              ],
              12,
            );
            ring(milk, 0.088, 0.083, 0, 0.047, 0.015);
            bud(cedar, 0, 0.107, 0, 0.072, 0.013, 0.072);
          });
    }
    function stepping() {
      turn(
        0xd19e78,
        [
          [0, -0.174],
          [0.382, -0.174],
          [0.464, 0.013],
          [0.453, 0.079],
          [0.382, 0.102],
          [0.224, 0.106],
          [0, 0.106],
        ],
        16,
      );
      bud(0xf4ca98, 0, 0.079, 0, 0.444, 0.042, 0.417);
      bud(0xba866c, -0.331, 0.031, 0.286, 0.128, 0.071, 0.103);
      bud(0xe0b28a, 0.324, 0.032, -0.331, 0.116, 0.063, 0.092);
      if (detail) sprig(0.346, 0.041, 0.291, 0.097);
    }
    // Small treasures are the same models outdoors and on the mantel.
    function vessel() {
      const hue =
        kind === "pinkpot" ? rose : kind === "bluepot" ? 0x478ec3 : teal;
      turn(
        hue,
        [
          [0, -0.045],
          [0.15, -0.045],
          [0.17, 0.06],
          [0.24, 0.16],
          [0.27, 0.28],
          [0.237, 0.416],
          [0.125, 0.48],
          [0.11, 0.58],
          [0.135, 0.61],
          [0.123, 0.632],
          [0.09, 0.62],
          [0.081, 0.57],
          [0, 0.49],
        ],
        22,
      );
      ring(butter, 0, 0.604, 0, 0.125, 0.016, true);
      ring(milk, 0, 0.114, 0, 0.211, 0.018, true);
      for (let i = 0; i < 6; i++)
        at(
          0,
          0.29,
          0,
          () => {
            daisy(0, 0, 0.257, 0.081, i % 2 ? milk : butter, 0);
          },
          (i * tau) / 6,
        );
      if (kind === "posy") {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4,
            r = i === 0 ? 0 : 0.165 + 0.055 * cos(i);
          const x = r * sin(a),
            z = r * cos(a),
            y = i === 0 ? 1.06 : 0.83 + 0.09 * sin(i * 3);
          rod(green, [0, 0.49, 0], [x, y, z], 0.015);
          at(
            x,
            y,
            z,
            () =>
              daisy(0, 0, 0, 0.15, [rose, milk, butter, 0xb998ec][i % 4], 0.65),
            a,
          );
          if (detail) sprig(x * 0.75, y - 0.14, z * 0.75, 0.136, a);
        }
      }
    }
    function dish() {
      turn(kind === "supper" ? teal : milk, [
        [0, 0],
        [0.23, 0],
        [0.378, 0.04],
        [0.435, 0.095],
        [0.42, 0.116],
        [0.34, 0.067],
        [0.22, 0.06],
        [0, 0.06],
      ]);
      ring(honey, 0, 0.103, 0, 0.42, 0.014, true);
      if (kind === "cider") {
        turn(
          rose,
          [
            [0, 0.06],
            [0.151, 0.06],
            [0.172, 0.092],
            [0.202, 0.377],
            [0.191, 0.406],
            [0.175, 0.405],
            [0.164, 0.32],
            [0, 0.3],
          ],
          18,
        );
        ring(rose, 0.2, 0.25, 0, 0.093, 0.027);
        bud(0xf49b36, 0, 0.38, 0, 0.177, 0.024, 0.177);
        for (const x of [-0.24, 0.24]) {
          bud(x > 0 ? poppy : berry, x, 0.155, 0.16, 0.118, 0.1, 0.118);
          sprig(x, 0.24, 0.16, 0.066);
        }
        daisy(0, 0.233, 0.185, 0.082, milk, 0);
      } else if (kind === "supper") {
        turn(0x418ba6, [
          [0, 0.06],
          [0.175, 0.065],
          [0.253, 0.138],
          [0.33, 0.283],
          [0.32, 0.316],
          [0.291, 0.312],
          [0.279, 0.27],
          [0, 0.2],
        ]);
        ring(milk, 0, 0.299, 0, 0.313, 0.021, true);
        bud(0xe9944e, 0, 0.28, 0, 0.294, 0.04, 0.294);
        for (let i = 0; i < 14; i++)
          bud(
            [green, milk, poppy][i % 3],
            0.19 * sin(i * 2.4),
            0.316,
            0.19 * cos(i * 2.4),
            0.041,
            0.025,
            0.048,
          );
        rod(cedar, [0, 0.23, 0], [0.37, 0.55, 0.16], 0.017, 0.026);
      } else {
        turn(
          maple,
          [
            [0, 0.06],
            [0.29, 0.06],
            [0.35, 0.174],
            [0.35, 0.211],
            [0, 0.205],
          ],
          32,
          13,
        );
        bud(
          kind === "pie" ? 0xd64e2d : 0x813274,
          0,
          0.208,
          0,
          0.341,
          0.047,
          0.341,
        );
        for (let i = 0; i < 18; i++)
          bud(
            0xffbf63,
            0.33 * sin((i * tau) / 18),
            0.2,
            0.33 * cos((i * tau) / 18),
            0.054,
            0.043,
            0.05,
          );
        if (kind === "pie") {
          for (const s of sides)
            at(
              0,
              0.25,
              0,
              () => {
                for (let i = -2; i <= 2; i++)
                  box(
                    0xffcc75,
                    0.113 * i,
                    0.008 * s,
                    0,
                    0.051,
                    0.035,
                    0.657 - 0.042 * i * i,
                    0.013,
                  );
              },
              s * 0.785,
            );
        } else
          for (let i = 0; i < 16; i++)
            bud(
              i % 2 ? berry : 0x504286,
              0.23 * sin((i * tau) / 16),
              0.251,
              0.23 * cos((i * tau) / 16),
              0.057,
            );
        sprig(0, 0.282, 0, 0.107);
      }
    }
    function light() {
      turn(0xb86737, [
        [0, -0.04],
        [0.22, -0.04],
        [0.26, 0.04],
        [0.24, 0.105],
        [0.14, 0.136],
        [0, 0.136],
      ]);
      if (kind === "beacon") {
        turn(glass, [
          [0, 0.13],
          [0.19, 0.13],
          [0.209, 0.266],
          [0.193, 0.46],
          [0.153, 0.564],
          [0, 0.573],
        ]);
        for (const sx of sides)
          for (const sz of sides) {
            rod(
              pine,
              [sx * 0.142, 0.103, sz * 0.142],
              [sx * 0.117, 0.56, sz * 0.117],
              0.023,
            );
          }
        turn(
          pine,
          [
            [0, 0.521],
            [0.267, 0.522],
            [0.27, 0.568],
            [0.205, 0.606],
            [0.137, 0.725],
            [0.043, 0.76],
            [0, 0.76],
          ],
          22,
          7,
        );
        ring(honey, 0, 0.831, 0, 0.087, 0.021);
        for (let i = -2; i <= 2; i++)
          bud(
            milk,
            0.062 * sin(i * 0.46),
            0.145 + 0.063 * cos(i * 0.46),
            0.233,
            0.026,
            0.057,
            0.024,
            -i * 0.46,
          );
      } else {
        turn(
          0xffc654,
          [
            [0, 0.08],
            [0.161, 0.083],
            [0.173, 0.15],
            [0.163, 0.463],
            [0.129, 0.49],
            [0.066, 0.458],
            [0, 0.449],
          ],
          20,
          9,
        );
        for (let i = 0; i < 8; i++)
          bud(
            butter,
            0.14 * sin(i * 0.785),
            0.435,
            0.14 * cos(i * 0.785),
            0.039,
            0.061 + 0.046 * sin(i + 1),
            0.04,
          );
        rod(cocoa, [0, 0.451, 0], [0, 0.531, 0], 0.014);
        bud(glass, 0, 0.592, 0, 0.058, 0.103, 0.058, -0.26);
        ring(berry, 0, 0.228, 0, 0.17, 0.025, true);
        daisy(0, 0.252, 0.18, 0.083, milk, 0);
      }
    }
    function snowman() {
      bud(milk, 0, 0.284, 0, 0.381, 0.36, 0.359);
      bud(0xfffdf3, 0, 0.756, 0, 0.28, 0.266, 0.28);
      for (const s of sides) {
        bud(cocoa, s * 0.091, 0.783, 0.267, 0.025, 0.034, 0.022);
        bud(blush, s * 0.146, 0.708, 0.241, 0.052, 0.025, 0.018);
        bud(milk, s * 0.338, 0.405, 0, 0.131, 0.119, 0.122);
        bud(berry, s * 0.416, 0.484, 0.033, 0.081, 0.099, 0.085);
      }
      rod(0xeb7629, [0, 0.728, 0.212], [0.039, 0.73, 0.412], 0.061, 0.012);
      for (let i = 0; i < 2; i++) bud(cocoa, 0, 0.22 + i * 0.147, 0.355, 0.037);
      bud(teal, 0, 0.944, 0, 0.264, 0.155, 0.268);
      ring(mint, 0, 0.929, 0, 0.234, 0.043, true);
      bud(rose, 0.083, 1.119, 0, 0.081);
      ring(berry, 0, 0.559, 0, 0.242, 0.067, true);
      bud(poppy, 0.135, 0.45, 0.297, 0.068, 0.206, 0.037, 0.216);
    }
    function kiteStand() {
      rod(bark, [0, -0.12, 0], [0, 1.64, 0], 0.033);
      at(
        0,
        1.15,
        0.053,
        () => box(mint, 0, 0, 0, 0.563, 0.563, 0.058, 0.025),
        0,
        0,
        0.7854,
      );
      at(
        0,
        1.15,
        0.087,
        () => box(rose, 0, 0, 0, 0.39, 0.39, 0.026, 0.008),
        0,
        0,
        0.7854,
      );
      rod(butter, [-0.402, 1.15, 0.089], [0.402, 1.15, 0.089], 0.024);
      daisy(0, 1.15, 0.108, 0.13, milk, 0);
      curve(
        teal,
        [
          [0, 0.786, 0.06],
          [-0.099, 0.58, 0.12],
          [0.196, 0.29, 0.118],
          [0.26, 0.079, 0.13],
        ],
        0.016,
        10,
      );
      for (const [x, y] of [
        [-0.065, 0.6],
        [0.146, 0.344],
      ])
        for (const s of sides)
          bud(rose, x + s * 0.047, y, 0.13, 0.057, 0.042, 0.024, s * 0.41);
    }
    function loveSeat() {
      bench();
      for (const s of sides) {
        bud(berry, 0.21 * s, 0.883, -0.219, 0.248, 0.199, 0.082, -s * 0.44);
        daisy(0.724 * s, 0.864, -0.152, 0.129, rose, 0);
        if (detail)
          for (let i = 0; i < 4; i++)
            daisy(
              s * (0.19 + 0.165 * i),
              1.1 - 0.04 * i,
              -0.309,
              0.088,
              i % 2 ? milk : rose,
              0.27,
            );
      }
      bud(berry, 0, 0.797, -0.197, 0.248, 0.127, 0.066);
    }
    // Trail signs are part of the models. The same leaf with a yellow
    // blossom marks every basket, hive and drift pile that can be gathered.
    function find() {
      if (kind === "fish") {
        for (const s of sides)
          bud(
            0xf48865,
            -0.321,
            0.284 + s * 0.081,
            0,
            0.165,
            0.086,
            0.055,
            s * -0.56,
          );
        bud(berry, -0.041, 0.46, 0, 0.129, 0.071, 0.04);
        velvet(0xff9358, 0.037, 0.293, 0, 0.333, 0.237, 0.208);
        velvet(butter, 0.078, 0.217, 0.024, 0.262, 0.148, 0.195);
        for (const s of sides) {
          bud(0xf5804e, -0.044, 0.269, s * 0.195, 0.112, 0.063, 0.029, 0.42);
          bud(cocoa, 0.22, 0.331, s * 0.17, 0.036);
          bud(milk, 0.23, 0.345, s * 0.202, 0.011);
          bud(rose, 0.16, 0.265, s * 0.195, 0.036, 0.023, 0.02);
        }
        bud(berry, 0.36, 0.25, 0, 0.041, 0.028, 0.052);
      } else if (kind === "blooms") tulips();
      else if (kind === "shells") {
        for (let i = 0; i < 5; i++) {
          const a = i * 2.39;
          bud(
            i % 2 ? 0xa68777 : 0xdfbe93,
            0.362 * cos(a),
            0.018,
            0.26 * sin(a),
            0.208,
            0.081,
            0.177,
          );
        }
        for (const s of sides)
          at(
            0.208 * s,
            0.1,
            0.047,
            () => {
              for (let i = -4; i <= 4; i++) {
                const a = i * 0.253;
                bud(
                  i % 2 ? blush : milk,
                  0.162 * sin(a),
                  0.093 + 0.154 * cos(a),
                  0.065 - 0.01 * abs(i),
                  0.052,
                  0.193,
                  0.053,
                  -a,
                );
              }
              bud(0xffefd7, 0, 0.063, 0.151, 0.093);
            },
            s * 0.38,
            -0.46,
            -s * 0.45,
            s > 0 ? 0.81 : 0.61,
          );
      } else if (kind === "wood") {
        for (let i = 0; i < 5; i++) {
          const x = ((i % 3) - 1) * 0.178 + (i > 2 ? 0.093 : 0),
            y = 0.069 + (i > 2 ? 0.152 : 0),
            z = 0.284 + 0.11 * cos(i * 4);
          rod(i % 2 ? bark : cedar, [x, y, -0.35], [x, y, z], 0.101, 0.093);
          rod(butter, [x, y, z], [x, y, z + 0.01], 0.081);
          bud(maple, x, y, z + 0.014, 0.049, 0.044, 0.009);
        }
        for (const z of [-0.224, 0.134])
          ring(milk, 0, 0.135, z, 0.288, 0.021, false, 1, 0.763);
        sprig(-0.218, 0.238, 0.066, 0.132);
      } else if (kind === "honeycomb") {
        turn(bark, [
          [0, -0.17],
          [0.382, -0.08],
          [0.413, 0.103],
          [0.433, 0.174],
          [0.35, 0.2],
          [0, 0.2],
        ]);
        for (let i = 0; i < 8; i++) {
          const radius = 0.352 * Math.sqrt(1 - (i / 8) ** 2);
          bud(
            i % 2 ? 0xffbe4a : 0xdf8731,
            0,
            0.226 + 0.082 * i,
            0,
            radius,
            0.091,
            radius,
          );
        }
        bud(cocoa, 0, 0.339, 0.329, 0.09, 0.078, 0.03);
        for (const s of sides) {
          bud(brass, 0.341 * s, 0.627, 0.17, 0.072, 0.054, 0.056);
          bud(milk, 0.35 * s, 0.686, 0.163, 0.068, 0.025, 0.048, s * 0.54);
        }
      } else if (kind === "berries") {
        for (let j = 0; j < 4; j++)
          crown(
            j % 2 ? green : leaf,
            0.196 * cos(j * 2.4),
            0.214 + j * 0.066,
            0.188 * sin(j * 2.4),
            0.37,
            0.329,
            0.335,
          );
        for (let i = 0; i < 20; i++) {
          const a = i * 2.4,
            r = i % 3 ? 0.458 : 0.263;
          bud(
            i % 2 ? 0x5169b2 : 0x36437e,
            r * sin(a),
            (i % 3 ? 0.34 : 0.625) + 0.076 * sin(3 * i),
            r * cos(a),
            0.081,
          );
        }
      } else if (kind === "apples" || kind === "silk") {
        turn(cedar, [
          [0, -0.068],
          [0.31, -0.033],
          [0.321, 0.071],
          [0.381, 0.366],
          [0.352, 0.399],
          [0.287, 0.33],
          [0, 0.29],
        ]);
        for (let i = 0; i < 4; i++)
          ring(
            i % 2 ? maple : butter,
            0,
            0.06 + 0.103 * i,
            0,
            0.317 + 0.018 * i,
            0.021,
            true,
          );
        ring(bark, 0, 0.362, 0, 0.355, 0.026, false, 1, 1.3);
        for (let i = 0; i < 8; i++) {
          const a = i * 2.4,
            x = 0.232 * cos(a),
            z = 0.228 * sin(a),
            y = 0.397 + 0.086 * cos(2 * i);
          if (kind === "apples") {
            bud(i % 2 ? berry : poppy, x, y, z, 0.135, 0.119, 0.131);
            sprig(x, y + 0.122, z, 0.06);
          } else {
            rod(
              [teal, rose, berry, butter][i % 4],
              [x, 0.29, z],
              [x, y + 0.158, z],
              0.084,
            );
            bud(milk, x, y + 0.158, z, 0.048, 0.019, 0.048);
          }
        }
      } else if (kind === "clay") {
        turn(0xb56342, [
          [0, -0.1],
          [0.137, -0.08],
          [0.24, 0.152],
          [0.317, 0.33],
          [0.273, 0.537],
          [0.166, 0.578],
          [0.181, 0.689],
          [0.149, 0.716],
          [0.121, 0.69],
          [0.121, 0.598],
          [0, 0.536],
        ]);
        ring(milk, 0, 0.396, 0, 0.301, 0.021, true);
        ring(butter, 0, 0.655, 0, 0.172, 0.028, true);
        for (let i = 0; i < 6; i++)
          bud(
            i % 2 ? maple : cedar,
            0.37 * cos(i),
            0.061,
            0.355 * sin(i),
            0.151,
            0.11,
            0.14,
          );
      } else if (kind === "snow") {
        for (let i = 0; i < 9; i++)
          bud(
            milk,
            0.33 * cos(i * 2.4),
            0.106 + 0.115 * sin(4 * i),
            0.32 * sin(i * 2.4),
            0.21,
          );
        bud(milk, 0, 0.268, 0, 0.247);
        rod(berry, [0, 0, 0.16], [0.347, 0.814, 0], 0.033);
        ring(poppy, 0.38, 0.852, 0, 0.084, 0.025);
      }
      if (forBook) return;
      at(0, 0, 0, () => {
        rod(pine, [-0.398, -0.084, -0.195], [-0.446, 1.021, -0.162], 0.031);
        sprig(-0.425, 0.817, -0.153, 0.163);
        daisy(-0.447, 1.028, -0.158, 0.183, milk, 0.14);
      });
    }
    const recipes = {
      fish: find,
      apples: find,
      honeycomb: find,
      berries: find,
      silk: find,
      shells: find,
      snow: find,
      wood: find,
      clay: find,
      blooms: find,
      pie: dish,
      cider: dish,
      tart: dish,
      supper: dish,
      bluepot: vessel,
      pinkpot: vessel,
      posy: vessel,
      taper: light,
      beacon: light,
      loveseat: loveSeat,
      kite: kiteStand,
      snowfriend: snowman,
      fruit,
      bench,
      arbor: arch,
      fence,
      lantern,
      daisies: pot,
      tulips,
      mushroom: mushrooms,
      apple,
      fir,
      hydrangea,
      fountain,
      birdhouse,
      picnic,
      stepping,
    };
    recipes[kind]();
    finish();
    const geometry = source.children[0].geometry;
    source.children[0].material.dispose();
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    return geometry;
  }

  const cache = new Map();
  function model(kind, detail) {
    const key = kind + Number(detail);
    if (!cache.has(key)) cache.set(key, sculpt(kind, detail));
    return cache.get(key);
  }
  function preview(kind) {
    if (!Object.hasOwn(kinds, kind)) return null;
    const mesh = new T.Mesh(model(kind, true), paint);
    mesh.name = kinds[kind].label;
    return mesh;
  }
  // Adapt ground-hugging items to the local slope. Trees and tall supports
  // have deep footings and stay upright even on the side of a hill.
  const up = vec(0, 1, 0),
    slope = vec(),
    tilt = new T.Quaternion(),
    transform = new T.Matrix4();
  function lay({ x, z, turn, kind }) {
    const y = voxels.surface(x, z);
    const mat = new T.Matrix4().makeRotationY(turn * PI * 0.5);
    const u = kinds[kind].slope;
    if (u && !voxels.stack(x, z)) {
      slope
        .set(
          ground(x - u, z) - ground(x + u, z),
          u * 2,
          ground(x, z - u) - ground(x, z + u),
        )
        .normalize();
      tilt.setFromUnitVectors(up, slope);
      mat.premultiply(transform.makeRotationFromQuaternion(tilt));
    }
    return mat.setPosition(x, y, z);
  }
  // Compact the set in sight into reusable buffers. The distance test runs
  // only on edits or after the camera has moved a half step. Neither idle
  // frames nor moving the camera within a band cause an instance upload.
  const groups = new Map(),
    eye = vec();
  function populate(bin, detail, next) {
    const old = detail ? bin.near : bin.far;
    let mesh = old;
    if (next.length && (!mesh || mesh.instanceMatrix.count < next.length)) {
      const capacity = 2 ** Math.ceil(Math.log2(max(4, next.length)));
      mesh = new T.InstancedMesh(model(bin.kind, detail), paint, capacity);
      mesh.name = kinds[bin.kind].label;
      mesh.castShadow = detail;
      mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(mesh);
      if (old) {
        old.removeFromParent();
        old.dispose();
      }
      if (detail) bin.near = mesh;
      else bin.far = mesh;
    }
    if (!mesh) return;
    mesh.count = next.length;
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    for (let i = 0; i < next.length; i++) mesh.setMatrixAt(i, next[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
  const facing = new T.Quaternion(),
    frustum = new T.Frustum(),
    viewProjection = new T.Matrix4(),
    bounds = new T.Sphere();
  // A dense garden cannot multiply detailed geometry and dynamic shadows
  // indefinitely. Spend phone detail on the closest visible objects first.
  const closeItems = [];
  const maxClose = 18;
  let viewWidth = 0,
    cutHeight;
  function update(force) {
    if (!groups.size) return;
    const projection = camera.projectionMatrix;
    if (
      !force &&
      cutHeight === voxels.cutHeight &&
      eye.distanceToSquared(camera.position) < 0.16 &&
      Math.abs(facing.dot(camera.quaternion)) > 0.9998 &&
      viewWidth === projection.elements[0]
    )
      return;
    cutHeight = voxels.cutHeight;
    viewWidth = projection.elements[0];
    eye.copy(camera.position);
    facing.copy(camera.quaternion);
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      viewProjection.multiplyMatrices(projection, camera.matrixWorldInverse),
    );
    closeItems.length = 0;
    for (const bin of groups.values()) {
      for (const item of bin.items) {
        const m = item.mat.elements,
          d2 = (m[12] - eye.x) ** 2 + (m[14] - eye.z) ** 2;
        let band = 0;
        if (d2 < bin.range && m[13] <= cutHeight) {
          // Pad the crop so objects just outside the picture still shade the
          // players. Keep the angular margin large enough for a camera pan.
          bounds.center.set(m[12], m[13] + bin.size * 0.62, m[14]);
          bounds.radius = bin.size * 1.54 + 0.086 * Math.sqrt(d2);
          if (frustum.intersectsSphere(bounds)) {
            const distance = d2 + (eye.y - bounds.center.y) ** 2;
            band = distance < bin.detail ? 1 : 2;
            if (phoneGraphics && band === 1) {
              item.distance = distance;
              closeItems.push(item);
            }
          }
        }
        item.next = band;
      }
    }
    if (closeItems.length > maxClose) {
      closeItems.sort((a, b) => a.distance - b.distance);
      for (let i = maxClose; i < closeItems.length; i++) closeItems[i].next = 2;
    }
    for (const bin of groups.values()) {
      let dirty = force;
      const { nearby, distant, items } = bin;
      nearby.length = distant.length = 0;
      for (const item of items) {
        const band = item.next;
        if (band !== item.band) dirty = true;
        item.band = band;
        if (band === 1) nearby.push(item.mat);
        if (band === 2) distant.push(item.mat);
      }
      if (dirty) {
        populate(bin, true, nearby);
        populate(bin, false, distant);
      }
    }
  }
  // Share the meadow's existing contact texture. Diff placements so that
  // brushing paths or raising the land never reuploads an unchanged shadow.
  const shadows = new Map();
  function shade(objects) {
    const changed = [];
    for (const [id, entry] of shadows) {
      const o = objects[id];
      if (
        o &&
        o.kind === entry.kind &&
        o.x === entry.x &&
        o.z === entry.z &&
        o.turn === entry.turn
      )
        continue;
      changed.push(...entry.stamps);
      shadows.delete(id);
    }
    for (const [id, o] of Object.entries(objects)) {
      if (shadows.has(id) || !Object.hasOwn(kinds, o?.kind)) continue;
      const { x, z, turn, kind } = o;
      const stamps = [];
      function shadow(r, density, offset = 0) {
        const a = (turn * PI) / 2;
        stamps.push({
          x: x + offset * cos(a),
          z: z - offset * sin(a),
          r,
          density,
          garden: true,
        });
      }
      switch (kind) {
        case "apple":
        case "fir":
          shadow(2.07, 0.47);
          shadow(0.806, 0.83);
          break;
        case "arbor":
          for (const s of sides) shadow(0.578, 0.76, s * 1.22);
          break;
        case "bench":
        case "hydrangea":
          for (const s of sides) shadow(0.826, 0.641, s * 0.534);
          break;
        case "picnic":
        case "fountain":
          shadow(1.482, 0.847);
          break;
        default:
          shadow(0.593, 0.756);
      }
      shadows.set(id, { ...o, stamps });
      changed.push(...stamps);
    }
    if (!changed.length) return;
    let n = 0;
    for (const s of shadePools) if (!s.garden) shadePools[n++] = s;
    shadePools.length = n;
    // A stable order keeps overlapping shadows identical on both phones.
    for (const id of [...shadows.keys()].sort())
      shadePools.push(...shadows.get(id).stamps);
    refreshTreeShade(changed);
  }
  function apply(objects) {
    shade(objects);
    if (
      effect &&
      !Object.values(objects).some(
        (o) =>
          o?.x === effect.x &&
          o.z === effect.z &&
          o.kind === (effect.apple ? "apple" : "fountain"),
      )
    )
      stopEffect();
    for (const bin of groups.values()) bin.items.length = 0;
    for (const obj of Object.values(objects)) {
      const kind = obj?.kind;
      if (!Object.hasOwn(kinds, kind)) continue;
      if (!groups.has(kind)) {
        const { height = 1, w, d } = kinds[kind];
        const tree = height > 3,
          large = max(w, d) >= 3 || height > 2;
        groups.set(kind, {
          kind,
          items: [],
          nearby: [],
          distant: [],
          size: max(w, d),
          detail: large ? 225 : 100,
          range: tree ? 10000 : large ? 4096 : 2025,
        });
      }
      groups.get(kind).items.push({ mat: lay(obj), band: -1 });
    }
    for (const [kind, bin] of groups)
      if (!bin.items.length) {
        for (const mesh of [bin.near, bin.far])
          if (mesh) {
            mesh.removeFromParent();
            mesh.dispose();
          }
        groups.delete(kind);
      }
    update(true);
  }
  // Only an active wish or harvest needs an animation. Reuse a single batch
  // of four-point glints; neither decoration adds a permanent per-frame cost.
  const sprite = new T.Object3D();
  let effect, glints, dropped;
  function makeGlints() {
    const pos = [0, 0, 0],
      colour = [3.5, 2.4, 1.3],
      indices = [];
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      const r = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.285 : 0.362;
      pos.push(r * cos(a), 1.25 * r * sin(a), 0);
      colour.push(1.33, 0.653, 0.139);
      indices.push(0, i + 1, 1 + ((i + 1) % 16));
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colour, 3));
    geo.setIndex(indices);
    const stars = new T.InstancedMesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true }),
      16,
    );
    stars.frustumCulled = false;
    stars.name = "Wishing stars";
    stars.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return stars;
  }
  function stopEffect() {
    if (!effect) return;
    dropped?.removeFromParent();
    glints.removeFromParent();
    effect = null;
  }
  function begin(x, z, apple) {
    stopEffect();
    glints ??= makeGlints();
    glints.count = 0;
    scene.add(glints);
    const p = me.root.position;
    const a = Math.atan2(p.x - x, p.z - z) + 0.47;
    effect = { x, z, y: voxels.surface(x, z), a, apple };
    if (apple) {
      dropped ??= new T.Mesh(model("fruit", true), paint);
      dropped.name = "Windfall";
      dropped.visible = false;
      dropped.castShadow = true;
      scene.add(dropped);
    }
  }
  function animate(t) {
    const { x, y, z, apple, a } = effect;
    effect.start ??= t;
    const elapsed = t - effect.start;
    if (elapsed > 2.16) return stopEffect();
    let cx = x,
      cy = y + 0.93,
      cz = z;
    if (apple) {
      // The picked apple arcs out of the lower branches and rebounds twice.
      const distance = 1.032 + 0.328 * min(elapsed, 0.822);
      cx += sin(a) * distance;
      cz += cos(a) * distance;
      cy = voxels.surface(cx, cz) + 0.15;
      const u = elapsed / 0.784,
        b = clamp((elapsed - 0.784) / 0.446, 0, 1),
        c = clamp((elapsed - 1.23) / 0.25, 0, 1);
      const bounce = 0.282 * 4 * b * (1 - b) + 0.075 * 4 * c * (1 - c);
      const rise = max(0, (1 - u) * (2.12 + 2.42 * u)) + bounce;
      dropped.visible = true;
      dropped.position.set(cx, cy + rise, cz);
      dropped.rotation.set(elapsed * 0.421, a, -elapsed * 1.155);
      dropped.scale.setScalar(1.16 * (1 - smooth((elapsed - 1.58) / 0.53)));
    }
    glints.count = apple ? 9 : 16;
    for (let i = 0; i < glints.count; i++) {
      const phase = clamp(
        apple
          ? (elapsed - 0.764 - 0.042 * i) / 0.687
          : (elapsed - 0.043 * i) / 1.442,
        0,
        1,
      );
      const amp = sin(phase * PI);
      const azimuth = a + 2.4 * i + phase * (apple ? 0.34 : 1.52);
      const radius = apple ? 0.08 + 0.454 * phase : 0.291 + 0.432 * amp;
      const h = apple ? 0.11 + 0.32 * amp : phase * (1.72 + 0.454 * sin(i));
      sprite.position.set(
        cx + sin(azimuth) * radius,
        cy + h,
        cz + cos(azimuth) * radius,
      );
      sprite.quaternion.copy(camera.quaternion);
      sprite.rotateZ(phase * 1.52);
      sprite.scale.setScalar(
        (apple ? 0.049 : 0.107) * amp * (0.74 + 0.28 * sin(i * 0.713)),
      );
      sprite.updateMatrix();
      glints.setMatrixAt(i, sprite.matrix);
    }
    glints.instanceMatrix.needsUpdate = true;
  }
  return {
    kinds,
    trailModel: (kind, forBook = false) =>
      new T.Mesh(
        forBook
          ? sculpt(kind, true, true)
          : model(kind, Object.hasOwn(worldPlan.supplies, kind)),
        paint,
      ),
    preview,
    apply,
    wish: (x, z) => begin(x, z, false),
    pick: (x, z) => begin(x, z, true),
    tick(t) {
      update(false);
      if (effect) animate(t);
    },
  };
})();
