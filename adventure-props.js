// Keepsakes share their baked parts between players. Each moving pivot has a
// separate draw, but thread stitches, flower petals and trim are vertex paint.
const keepsakePlans = new Map();

function makeKeepsake(kind) {
  let plan = keepsakePlans.get(kind);
  if (!plan) {
    plan = buildKeepsake(kind);
    keepsakePlans.set(kind, plan);
  }
  plan.users++;
  const root = new T.Group(),
    moving = [];
  root.name = "keepsake-" + kind;
  for (const { geometry, material, tick } of plan.parts) {
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = material === plan.clay;
    if (tick) moving.push([mesh, tick]);
    root.add(mesh);
  }
  function move(t, amount = 0) {
    for (const [mesh, tick] of moving) tick(mesh, t, amount);
  }
  function dispose() {
    if (!plan) return;
    root.removeFromParent();
    root.clear();
    moving.length = 0;
    if (!--plan.users) {
      for (const part of plan.parts) part.geometry.dispose();
      for (const material of plan.materials) material.dispose();
      keepsakePlans.delete(kind);
    }
    plan = null;
  }
  move(0);
  return { root, move, dispose };
}

function buildKeepsake(kind) {
  const { sin, cos, PI, pow, abs } = Math,
    tau = 2 * PI;
  const vec = (...a) => new T.Vector3(...a);
  const parts = [],
    materials = [];
  function finish(mat) {
    materials.push(mat);
    return mat;
  }
  const clay = finish(
    new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true }),
  );
  // Tint undersides gently and preserve the scene's common nap texture.
  if (typeof grainMap !== "undefined") {
    clay.onBeforeCompile = (shader) => {
      shader.uniforms.fleece = { value: grainMap };
      shader.vertexShader =
        "varying vec3 felt;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nfelt=position;",
        );
      shader.fragmentShader =
        "varying vec3 felt; uniform sampler2D fleece;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= .91 + .17*texture2D(fleece, .81*felt.xy+felt.z*vec2(.57,.4)).g;",
        );
    };
  }
  const cream = 0xffefc6,
    butter = 0xffda73,
    sugar = 0xfff9ea,
    apricot = 0xf8a847,
    ruby = 0xc52c46,
    cherry = 0xf04f59,
    pink = 0xffa4ac,
    brass = 0xd88a32,
    espresso = 0x5e342c,
    wood = 0xb57241,
    crust = 0xe39951,
    teal = 0x368a84,
    sea = 0x53bdb3,
    pine = 0x1e5352,
    mint = 0x99ce67,
    lime = 0xc5de61,
    leaf = 0x469558,
    grass = 0x297460;
  const sides = [-1, 1];
  let xyz, colors, normals, triangles;
  function reset() {
    xyz = [];
    colors = [];
    normals = [];
    triangles = [];
  }
  reset();
  function bake(tick, material = clay) {
    if (!xyz.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    g.setIndex(triangles);
    g.computeBoundingSphere();
    parts.push({ geometry: g, material, tick });
    reset();
  }
  const point = vec(),
    normal = vec(),
    rotate = new T.Matrix4(),
    norm = new T.Matrix3(),
    shade = new T.Color();
  function add(
    g,
    c,
    x = 0,
    y = 0,
    z = 0,
    w = 1,
    h = 1,
    d = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const base = xyz.length / 3,
      p = g.attributes.position,
      n = g.attributes.normal;
    rotate
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ"))
      .scale(vec(w, h, d))
      .setPosition(x, y, z);
    norm.getNormalMatrix(rotate);
    shade.set(c);
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i).applyMatrix4(rotate);
      normal.fromBufferAttribute(n, i).applyNormalMatrix(norm);
      xyz.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
      const ao = 0.932 + 0.068 * normal.y;
      colors.push(shade.r * ao, shade.g * ao, shade.b * ao);
    }
    if (g.index) for (const i of g.index.array) triangles.push(i + base);
    else for (let i = 0; i < p.count; i++) triangles.push(i + base);
  }
  const tiny = new T.SphereGeometry(1, 7, 4),
    small = new T.SphereGeometry(1, 8, 5),
    medium = new T.SphereGeometry(1, 11, 7),
    large = new T.SphereGeometry(1, 16, 10);
  function oval(c, x, y, z, w, h = w, d = w, rx = 0, ry = 0, rz = 0) {
    const size = Math.max(w, h, d);
    add(
      size < 0.04 ? tiny : size < 0.085 ? small : size < 0.164 ? medium : large,
      c,
      x,
      y,
      z,
      w,
      h,
      d,
      rx,
      ry,
      rz,
    );
  }
  function lathe(c, x, y, z, profile, depth = 1, n = 20) {
    add(
      new T.LatheGeometry(
        profile.map((q) => new T.Vector2(...q)),
        n,
      ),
      c,
      x,
      y,
      z,
      1,
      1,
      depth,
    );
  }
  function cord(c, r, pts, segments = 8, sides = 5, closed = false) {
    const path = new T.CatmullRomCurve3(
      pts.map((q) => vec(...q)),
      closed,
    );
    // Tiny stems need only a few samples to distribute their rings. Three's
    // default 200-step arc table costs more than the entire tuft otherwise.
    path.arcLengthDivisions = Math.max(8, segments * 2);
    add(new T.TubeGeometry(path, segments, r, sides, closed), c);
  }
  function ring(c, x, y, z, w, d, r, tilt = 0) {
    add(
      new T.TorusGeometry(w, r, 5, w < 0.08 ? 14 : w < 0.135 ? 19 : 24),
      c,
      x,
      y,
      z,
      1,
      d / w,
      1,
      PI / 2 + tilt,
    );
  }
  function surface(c, n, m, sample) {
    const points = [],
      indices = [];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        points.push(...sample(i / n, j / m));
        if (i === n || j === m) continue;
        const a = i + j * (n + 1),
          b = a + n + 1;
        indices.push(a, a + 1, b, b, a + 1, b + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, c);
  }
  // Rounded pieces, with the corners continuing over both ends.
  function board(c, x, y, z, w, h, d, r = 0.015, rx = 0, ry = 0, rz = 0) {
    const g = new T.BoxGeometry(w, h, d, 3, 3, 3),
      p = g.attributes.position;
    r = Math.min(r, w * 0.47, h * 0.47, d * 0.47);
    const upper = vec(w / 2 - r, h / 2 - r, d / 2 - r),
      lower = upper.clone().negate(),
      q = vec();
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i);
      for (const axis of ["x", "y", "z"])
        if (abs(point[axis]) < (upper[axis] + r) * 0.9)
          point[axis] = Math.sign(point[axis]) * upper[axis];
      q.copy(point).clamp(lower, upper);
      point.sub(q).normalize();
      g.attributes.normal.setXYZ(i, point.x, point.y, point.z);
      point.multiplyScalar(r).add(q);
      p.setXYZ(i, point.x, point.y, point.z);
    }
    add(g, c, x, y, z, 1, 1, 1, rx, ry, rz);
  }
  let heartShape;
  function heart(c, x, y, z, r, rx = 0, ry = 0, rz = 0) {
    if (!heartShape) {
      const shape = new T.Shape();
      shape.moveTo(0, -0.84);
      shape.bezierCurveTo(-0.12, -0.7, -0.93, -0.2, -0.93, 0.35);
      shape.bezierCurveTo(-0.93, 0.96, -0.27, 1.04, 0, 0.51);
      shape.bezierCurveTo(0.27, 1.04, 0.93, 0.96, 0.93, 0.35);
      shape.bezierCurveTo(0.93, -0.2, 0.12, -0.7, 0, -0.84);
      heartShape = new T.ExtrudeGeometry(shape, {
        depth: 0.07,
        bevelSegments: 2,
        bevelSize: 0.082,
        bevelThickness: 0.14,
        curveSegments: 5,
      });
    }
    add(heartShape, c, x, y, z, r, r, r, rx, ry, rz);
  }
  function daisy(c, x, y, z, r, tilt = 0.42, n = 7) {
    // All petals share one plane, tilted up from the path.
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        u = 0.53 * r * cos(a),
        v = 0.53 * r * sin(a);
      oval(
        c,
        x + u,
        y + cos(tilt) * v,
        z - sin(tilt) * v,
        0.53 * r,
        0.27 * r,
        0.18 * r,
        -tilt,
        0,
        a,
      );
    }
    oval(
      apricot,
      x,
      y + 0.095 * r * sin(tilt),
      z + 0.095 * r * cos(tilt),
      r * 0.4,
      r * 0.4,
      r * 0.26,
      -tilt,
    );
  }
  function sprig(x, y, z, a, r, c) {
    oval(
      c,
      x + 0.6 * r * cos(a),
      y + 0.45 * r,
      z - 0.6 * r * sin(a),
      r,
      0.19 * r,
      0.42 * r,
      0.03,
      a,
      0.65,
    );
  }
  function bow(x, y, z, r) {
    for (const s of sides) {
      const ps = [
        [0, 0, 0],
        [0.7, 0.45, -0.08],
        [1.08, 0.24, -0.02],
        [1.05, -0.13, 0.14],
        [0.56, -0.18, 0.06],
        [0, 0, 0],
      ];
      cord(
        cherry,
        r * 0.12,
        ps.map(([i, j, k]) => [x + i * r * s, y + j * r, z + k * r]),
        10,
      );
      cord(
        ruby,
        r * 0.116,
        [
          [x, y, z],
          [x + 0.23 * s * r, y - 0.5 * r, z + 0.05 * r],
          [x + 0.56 * s * r, y - 0.97 * r, z + 0.18 * r],
        ],
        5,
      );
    }
    oval(ruby, x, y, z + 0.08 * r, r * 0.29, r * 0.27, r * 0.24);
  }

  if (kind === "balloon") {
    // Each stitched gore bulges between cords. Keep the centre open from
    // above so a passenger remains visible when the camera pitches down.
    lathe(
      wood,
      0,
      0,
      0,
      [
        [0, -0.076],
        [0.44, -0.076],
        [0.48, 0.06],
        [0.55, 0.44],
        [0.54, 0.48],
        [0.496, 0.48],
        [0.46, 0.11],
        [0, 0.105],
      ],
      0.87,
      20,
    );
    for (let i = 0; i < 7; i++)
      ring(
        i === 6 ? pine : i % 2 ? apricot : crust,
        0,
        0.048 + 0.067 * i,
        0,
        0.48 + 0.012 * i,
        0.418 + 0.01 * i,
        0.032,
      );
    for (const s of sides)
      for (const d of sides) {
        cord(espresso, 0.012, [
          [s * 0.391, 0.413, d * 0.31],
          [s * 0.593, 1.56, d * 0.452],
          [s * 0.654, 2.24, d * 0.587],
        ]);
        oval(cream, s * 0.395, 0.253, d * 0.318, 0.078, 0.115, 0.076);
      }
    for (let i = 0; i < 12; i++) {
      surface([cherry, cream, apricot, cream][i % 4], 6, 17, (u, v) => {
        const a = (tau * (u + i)) / 12,
          arc = v * PI;
        const r =
          (0.368 * (1 - v) +
            1.135 * pow(Math.max(0, sin(arc)), 0.85) * (0.685 + 0.427 * v)) *
          (1 + 0.051 * sin(u * PI));
        return [r * sin(a), 1.857 + 2.895 * v, r * cos(a)];
      });
      const a = (i * tau) / 12;
      oval(brass, 0.97 * sin(a), 2.49, 0.97 * cos(a), 0.067);
    }
    ring(pine, 0, 1.884, 0, 0.378, 0.378, 0.048);
    oval(brass, 0, 4.737, 0, 0.168, 0.072, 0.168);
    bake((m, t, v) => {
      m.rotation.z = 0.034 * sin(t * 1.63);
      m.rotation.x = -v * 0.034;
    });
  }
  if (kind === "kite") {
    // The string stays pinned to its handle as the kite banks overhead.
    const tip = [0.77, 2.4, -0.085];
    cord(cream, 0.009, [[0.274, 0.536, 0], [0.459, 1.082, -0.036], tip], 14);
    for (const s of sides)
      for (const d of sides) {
        surface(s * d > 0 ? cherry : butter, 5, 4, (u, v) => [
          tip[0] + s * (1 - v) * u * 0.37,
          tip[1] + (d === 1 ? 0.43 : -0.63) * v,
          tip[2] + 0.075 * sin(u * PI) * (1 - v),
        ]);
      }
    cord(pine, 0.013, [
      [0.397, 2.4, -0.073],
      [1.143, 2.4, -0.073],
    ]);
    cord(cream, 0.016, [
      [0.77, 1.77, -0.085],
      [0.89, 1.56, -0.075],
      [0.75, 1.34, -0.099],
      [0.97, 1.14, -0.081],
    ]);
    for (const p of [
      [0.89, 1.56, -0.075],
      [0.75, 1.34, -0.099],
      [0.97, 1.14, -0.081],
    ])
      bow(...p, 0.083);
    daisy(cream, 0.77, 2.4, -0.002, 0.126);
    bake((m, t, v) => {
      m.rotation.z = (0.041 + v * 0.037) * sin(t * 2.35);
      m.rotation.y = 0.183 * sin(t * 1.3);
    });
  }
  if (kind === "seed") {
    // Handle pivot lets the silk respond to gusts without leaving the hand.
    const stem = [
      [0, -0.17, 0],
      [0, 0.03, 0],
      [0.075, 0.37, 0],
      [0.026, 0.73, 0.01],
      [-0.16, 1.04, 0.04],
      [-0.25, 1.14, 0.095],
    ];
    cord(0x9ca14b, 0.021, stem, 19, 8);
    oval(0xa5653c, 0, -0.16, 0, 0.045, 0.112, 0.045);
    for (let i = 0; i < 5; i++)
      ring(
        i % 2 ? brass : cream,
        0,
        -0.067 + i * 0.029,
        0,
        0.025,
        0.025,
        0.009,
      );
    bow(0.019, 0.151, 0.02, 0.1);
    const hub = [-0.25, 1.14, 0.095];
    oval(apricot, ...hub, 0.087, 0.07, 0.092);
    const silk = [sugar, cream, 0xfffcf5, 0xfff3d9];
    // Tapered feathery bifurcations read as fluff rather than straight spokes.
    for (let i = 0; i < 48; i++) {
      const a = i * 2.39996,
        u = (i + 0.5) / 48,
        extent = 0.97 * Math.sqrt(u);
      const spoke = (f, branch = 0) => {
        const t = a + 0.23 * f + branch * 0.123;
        const r = f * extent;
        const y =
          f * (0.62 - 0.37 * u + 0.035 * sin(8 * a)) +
          0.082 * sin(f * PI) +
          branch * 0.049;
        return [
          hub[0] + r * cos(t),
          hub[1] + y,
          hub[2] + r * sin(t) + f * 0.146,
        ];
      };
      cord(silk[i % 4], 0.009, [spoke(0), spoke(0.57), spoke(1)], 5, 4);
      for (const s of sides)
        cord(
          silk[(i + 1) % 4],
          0.006,
          [spoke(0.65), spoke(0.875, s * 0.45), spoke(1.05, s)],
          3,
          4,
        );
      const end = spoke(1);
      oval(silk[i % 4], ...end, 0.029, 0.027, 0.063, -0.32, -a + PI / 2);
      if (i % 8 === 0) oval(butter, ...spoke(0.78), 0.026);
    }
    bake((m, t, v) => {
      m.position.set(0.325, 0.445, -0.15);
      m.rotation.z = 0.044 * sin(t * 2.1);
      m.rotation.x = 0.032 * cos(t * 1.7) + 0.078 * Math.min(1, v);
    });
  }

  if (kind === "boat") {
    // Loft both planked sides from a narrow keel, with a higher turned prow.
    const hull = (s, u, v) => {
      const width =
        0.48 * pow(Math.max(0, sin(PI * u)), 0.63) * (1 + 0.12 * (u - 0.5));
      return [
        s * (0.014 + width * (0.43 + 0.57 * Math.sqrt(v))),
        -0.145 + v * (0.385 + pow(2 * u - 1, 4) * (0.14 - 0.053 * u)),
        (u - 0.5) * 1.94,
      ];
    };
    for (const s of sides) {
      for (let i = 0; i < 4; i++)
        surface([pine, teal, sea, 0x68c8bf][i], 30, 3, (u, v) =>
          hull(s, u, (i + v) / 4),
        );
      for (const [h, c, r] of [
        [0.5, pine, 0.007],
        [0.75, cream, 0.014],
        [0.91, brass, 0.009],
        [1, wood, 0.038],
        [1.056, crust, 0.024],
      ]) {
        cord(
          c,
          r,
          Array.from({ length: 15 }, (_, i) => hull(s, i / 14, h)),
          30,
          6,
        );
      }
      for (let j = 1; j <= 7; j++) oval(butter, ...hull(s, j / 8, 0.86), 0.012);
      // Warm lining inside the hull hides the outer paint.
      surface(0xc7824a, 28, 5, (u, v) => {
        const p = hull(s, u, 0.25 + 0.75 * v);
        p[0] *= 0.966;
        return p;
      });
      // Oarlocks and brass pivots.
      oval(espresso, 0.472 * s, 0.254, -0.16, 0.061, 0.052, 0.065);
      oval(teal, 0.48 * s, 0.315, -0.16, 0.036, 0.08, 0.036);
      oval(brass, 0.484 * s, 0.38, -0.16, 0.047);
    }
    for (const s of sides) {
      oval(wood, 0, 0.107, s * 0.966, 0.042, 0.267 - s * 0.045, 0.048);
      oval(brass, 0, 0.357 - s * 0.038, s * 0.966, 0.045);
    }
    for (let j = -5; j <= 5; j++) {
      const z = j * 0.137,
        half = 0.378 * pow(cos(z * 1.62), 0.65);
      board(
        j % 2 ? wood : 0xce8652,
        0,
        0.021,
        z,
        2 * half,
        0.061,
        0.134,
        0.015,
      );
    }
    for (const z of [-0.54, 0, 0.54]) {
      const w = z ? 0.665 : 0.886;
      board(espresso, 0, 0.138, z, w, 0.066, 0.235, 0.024);
      board(crust, 0, 0.18, z, w + 0.02, 0.04, 0.247, 0.019);
      for (const s of sides)
        oval(brass, (w * 0.5 - 0.045) * s, 0.201, z, 0.016, 0.005, 0.016);
    }
    // Tow rope curled round a bow bollard.
    oval(espresso, 0, 0.25, -0.61, 0.045, 0.092, 0.045);
    for (let i = 0; i < 3; i++)
      ring(
        cream,
        0,
        0.226 + i * 0.023,
        -0.61,
        0.055 + 0.017 * i,
        0.062 + 0.018 * i,
        0.013,
      );
    cord(
      cream,
      0.013,
      [
        [0, 0.264, -0.613],
        [0.113, 0.23, -0.62],
        [0.1, 0.139, -0.715],
        [0, 0.101, -0.772],
      ],
      9,
    );
    // A brass-edged heart on the high stern.
    heart(brass, 0, 0.222, 1.002, 0.079, -0.11);
    heart(cherry, 0, 0.223, 1.017, 0.065, -0.11);
    bake((m, t) => {
      m.position.y = 0.006 * sin(2 * t);
      m.rotation.z = 0.012 * cos(t * 1.45);
    });
    for (const s of sides) {
      // Oar pivot at the brass pin. Blades enter on the power stroke and
      // feather upwards as the hands draw back to the start.
      cord(
        wood,
        0.024,
        [
          [-0.18 * s, 0, 0],
          [0, 0, 0],
          [0.58 * s, 0, 0],
        ],
        6,
        8,
      );
      oval(espresso, -0.162 * s, 0, 0, 0.082, 0.032, 0.032);
      oval(crust, 0.63 * s, 0, 0, 0.268, 0.044, 0.107);
      oval(teal, 0.735 * s, 0, 0, 0.182, 0.046, 0.099);
      for (const n of [0, 1])
        oval(cream, (0.589 + 0.026 * n) * s, 0, 0, 0.009, 0.047, 0.09);
      bake((m, t, v) => {
        const drive = Math.min(1, Math.max(0, v)),
          a = t * 3.6;
        m.position.set(0.48 * s, 0.38 + 0.006 * sin(2 * t), -0.16);
        m.rotation.order = "YXZ";
        m.rotation.y = s * 0.48 * drive * sin(a);
        m.rotation.z = -s * (0.47 + 0.16 * drive * cos(a));
        m.rotation.x = 0.4 * drive * Math.max(0, -cos(a));
      });
    }
    // Two tapering trails and small flecks behind the oars. The skiffs
    // share a single wake mesh and it disappears when the oars rest.
    for (const s of sides) {
      for (let j = 0; j < 3; j++) {
        surface(j ? 0xacf3ec : 0xf0ffef, 18, 1, (u, v) => {
          const spread = Math.sin(PI * u) * (j ? 0.046 : 0.102);
          const a = j * 0.2 + u * (1 - 0.2 * j);
          return [
            s *
              (0.32 +
                Math.sqrt(a) * 0.78 +
                (v - 0.5) * spread -
                j * 0.135 +
                0.022 * sin(u * 18 + j)),
            0.027,
            -0.5 + a * 2.71,
          ];
        });
      }
    }
    bake(
      (m, t, v) => {
        m.visible = v > 0.025;
        m.scale.set(
          0.94 + 0.045 * sin(t * 4.2),
          1,
          0.41 + 0.56 * v + 0.075 * cos(t * 3.6),
        );
      },
      finish(
        new T.MeshLambertMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          opacity: 0.58,
        }),
      ),
    );
  }

  if (kind === "rod") {
    const shaft = [
      [0.29, 0.34, 0.03],
      [0.29, 0.46, -0.08],
      [0.34, 0.775, -0.414],
      [0.39, 1.02, -0.801],
      [0.426, 1.141, -1.16],
      [0.456, 1.112, -1.375],
    ];
    for (let i = 1; i < shaft.length; i++) {
      const half = shaft[i - 1].map((v, k) => (v + shaft[i][k]) / 2);
      half[1] += 0.013;
      cord(
        i === 1 ? espresso : crust,
        0.032 - 0.0049 * i,
        [shaft[i - 1], half, shaft[i]],
        5,
      );
      oval(i === 1 ? brass : pine, ...shaft[i], 0.039 - 0.005 * i);
    }
    oval(teal, 0.335, 0.455, -0.123, 0.042, 0.065, 0.065);
    oval(brass, 0.375, 0.455, -0.123, 0.013, 0.046, 0.046);
    oval(espresso, 0.399, 0.431, -0.097, 0.018);
    cord(
      cream,
      0.004,
      [
        [0.372, 0.46, -0.138],
        [0.417, 0.941, -0.762],
        shaft.at(-1),
        [0.47, 0.97, -1.477],
        [0.469, 0.16, -1.52],
        [0.46, -0.38, -1.53],
      ],
      18,
      4,
    );
    bake((m) => m.position.set(0.035, -0.015, -0.07));
    oval(cherry, 0, 0.032, 0, 0.051, 0.056, 0.051);
    oval(sugar, 0, -0.008, 0, 0.052, 0.035, 0.052);
    oval(butter, 0, 0.101, 0, 0.016, 0.051, 0.016);
    bake((m, t, v) => {
      m.position.set(
        0.501,
        0.016 * sin(3.4 * t) - Math.min(1, v) * 0.042 * abs(sin(t * 11)),
        -1.59,
      );
      m.rotation.z = 0.15 * cos(t * 3);
    });
  }

  if (kind === "picnic") {
    // Shared vertex positions at each fold keep the woven checks continuous.
    const cloth = (u, v) => {
      const x = u * 1.93 - 0.857,
        z = v * 1.45 - 0.725;
      return [
        x + 0.019 * sin(10 * z) + 0.011 * cos(6 * x),
        0.027 +
          0.009 * sin(9 * x + 2 * z) +
          0.007 * cos(19 * z + 0.6 * sin(8 * x)),
        z + 0.013 * cos(7 * x),
      ];
    };
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 12; j++)
        surface([cream, 0xffac99, 0xda4653][(i % 2) + (j % 2)], 2, 2, (u, v) =>
          cloth((u + i) / 16, (v + j) / 12),
        );
    for (const k of [0, 1]) {
      for (const row of [true, false]) {
        const edge = (u) => (row ? cloth(u, k) : cloth(k, u));
        cord(
          0xfbcc88,
          0.011,
          Array.from({ length: 31 }, (_, i) => edge(i / 30)),
          36,
        );
        for (let i = 0; i < 24; i++) {
          const [x, y, z] = edge((i + 0.5) / 24);
          const s = k ? 1 : -1;
          oval(
            i % 3 ? cream : ruby,
            x + (row ? 0 : 0.029 * s),
            y - 0.006,
            z + (row ? 0.029 * s : 0),
            0.012,
            0.011,
            0.036,
            0,
            row ? 0 : PI / 2,
          );
        }
      }
    }
    const bx = 0.71,
      bz = -0.32;
    oval(0xa54233, bx, 0.045, bz, 0.33, 0.017, 0.24);
    // Honey wicker, gently expanding toward the mouth.
    lathe(
      wood,
      bx,
      0.036,
      bz,
      [
        [0, 0],
        [0.18, 0.004],
        [0.231, 0.043],
        [0.277, 0.235],
        [0.252, 0.236],
        [0, 0.167],
      ],
      0.75,
    );
    for (let j = 0; j < 6; j++) {
      const ra = 0.232 + 0.0085 * j;
      ring(
        j % 2 ? 0xc8803c : 0xedac54,
        bx,
        0.08 + 0.037 * j,
        bz,
        ra,
        ra * 0.75,
        0.018,
      );
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * tau;
      cord(
        i % 2 ? crust : brass,
        0.012,
        [
          [bx + 0.217 * sin(a), 0.068, bz + 0.163 * cos(a)],
          [bx + 0.264 * sin(a), 0.166, bz + 0.202 * cos(a)],
          [bx + 0.281 * sin(a), 0.269, bz + 0.211 * cos(a)],
        ],
        5,
      );
    }
    ring(0xffcb70, bx, 0.27, bz, 0.286, 0.216, 0.019);
    cord(
      wood,
      0.024,
      [
        [bx - 0.269, 0.246, bz],
        [bx - 0.212, 0.471, bz],
        [bx, 0.57, bz],
        [bx + 0.212, 0.471, bz],
        [bx + 0.269, 0.246, bz],
      ],
      21,
      7,
    );
    cord(
      crust,
      0.011,
      [
        [bx - 0.212, 0.471, bz + 0.018],
        [bx, 0.57, bz + 0.018],
        [bx + 0.212, 0.471, bz + 0.018],
      ],
      12,
    );
    bow(bx, 0.234, bz + 0.23, 0.088);
    // Poppy-seed loaf and two blushing pears.
    oval(
      crust,
      bx + 0.086,
      0.344,
      bz - 0.04,
      0.111,
      0.227,
      0.105,
      0.14,
      0,
      -0.55,
    );
    for (let j = 0; j < 3; j++)
      oval(
        cream,
        bx + 0.103 + j * 0.04,
        0.354 + j * 0.062,
        bz + 0.055,
        0.057,
        0.013,
        0.013,
        0,
        0,
        -0.5,
      );
    for (const s of sides) {
      const px = bx - 0.11 + s * 0.038,
        pz = bz + 0.09 * s;
      oval(s > 0 ? cherry : lime, px, 0.317, pz, 0.085, 0.081, 0.082);
      oval(espresso, px, 0.403, pz, 0.007, 0.034, 0.007, 0, 0, -0.3);
      sprig(px, 0.41, pz, 0.5, 0.051, mint);
    }
    // Berry tart and two chipped enamel cups.
    const tx = 0.503,
      tz = 0.242;
    oval(0xce6257, tx, 0.058, tz, 0.228, 0.027, 0.228);
    oval(sugar, tx, 0.077, tz, 0.216, 0.024, 0.216);
    ring(0xffbc5b, tx, 0.101, tz, 0.137, 0.137, 0.025);
    oval(0xbd2245, tx, 0.103, tz, 0.139, 0.032, 0.139);
    for (let i = -1; i <= 1; i++)
      for (const s of sides)
        oval(
          cream,
          tx + 0.049 * i,
          0.131 + 0.004 * s,
          tz,
          0.011,
          0.009,
          0.121,
          0,
          s * 0.58,
        );
    for (const s of sides) {
      const x = 0.395 + s * 0.104,
        z = 0.503;
      const glaze = s > 0 ? sea : 0xef6662;
      lathe(
        glaze,
        x,
        0.047,
        z,
        [
          [0, 0],
          [0.047, 0.001],
          [0.074, 0.042],
          [0.079, 0.113],
          [0.065, 0.113],
          [0.056, 0.058],
          [0, 0.05],
        ],
        1,
        14,
      );
      ring(sugar, x, 0.158, z, 0.074, 0.074, 0.007);
      oval(0x9d481f, x, 0.142, z, 0.069, 0.007, 0.069);
      cord(
        glaze,
        0.012,
        [
          [x + 0.06 * s, 0.083, z],
          [x + 0.117 * s, 0.093, z],
          [x + 0.117 * s, 0.137, z],
          [x + 0.071 * s, 0.143, z],
        ],
        8,
      );
    }
    daisy(sugar, -0.59, 0.061, 0.512, 0.094, 1.43);
    daisy(butter, -0.479, 0.064, 0.594, 0.056, 1.43);
    bake();
  }

  if (kind === "post") {
    // Arched lacquered letter box, with the envelope facing the lane (+z).
    lathe(wood, 0, -0.07, 0, [
      [0.094, 0],
      [0.102, 0.14],
      [0.074, 0.16],
      [0.056, 0.21],
      [0.056, 0.751],
      [0.084, 0.762],
      [0.092, 0.81],
      [0, 0.81],
    ]);
    for (const h of [0.129, 0.579, 0.658])
      ring(crust, 0, h, 0, 0.068, 0.068, 0.014);
    board(0x935335, 0, 0.668, 0.038, 0.508, 0.077, 0.69, 0.031);
    board(crust, 0, 0.715, 0.038, 0.495, 0.04, 0.68, 0.018);
    const arch = (x, r) => Math.sqrt(Math.max(0, r * r - x * x));
    board(teal, 0, 0.833, 0.026, 0.441, 0.204, 0.62, 0.034);
    // The arch and its two cheek plates meet along the same spring line.
    surface(sea, 24, 2, (u, v) => [
      0.222 * cos(PI * u),
      0.91 + 0.222 * sin(PI * u),
      0.652 * v - 0.3,
    ]);
    for (const z of [-0.298, 0.35]) {
      const c = z > 0 ? 0x3eaaa0 : teal;
      surface(c, 20, 2, (u, v) => {
        const x = (u - 0.5) * 0.436;
        return [x, 0.731 + v * (0.18 + arch(x, 0.219)), z];
      });
      const trim = [
        [-0.221, 0.742, z],
        [-0.221, 0.908, z],
      ];
      for (let i = 1; i <= 12; i++)
        trim.push([
          -0.221 * cos((PI * i) / 12),
          0.908 + 0.221 * sin((PI * i) / 12),
          z,
        ]);
      trim.push([0.221, 0.742, z]);
      cord(cream, 0.018, trim, 27, 6);
      board(pine, 0, 0.967, z * 1.015, 0.311, 0.054, 0.03, 0.014);
      board(butter, 0, 1.005, z * 1.028, 0.324, 0.031, 0.061, 0.012);
      heart(ruby, 0, 0.845, z * 1.041, 0.071);
      heart(cherry, 0, 0.857, z * 1.055, 0.046);
      for (const s of sides) oval(brass, s * 0.158, 0.771, z * 1.025, 0.016);
    }
    ring(cream, 0, 0.616, 0, 0.059, 0.059, 0.009);
    for (const s of sides) {
      cord(
        0xaa643c,
        0.027,
        [
          [0, 0.451, 0],
          [0, 0.539, s * 0.125],
          [0, 0.665, s * 0.205],
        ],
        6,
      );
      oval(brass, 0.235 * s, 0.876, -0.034, 0.023, 0.052, 0.052);
      oval(grass, 0.112 * s, 0.012, 0.046, 0.122, 0.036, 0.105);
      cord(
        leaf,
        0.008,
        [
          [0.089 * s, 0.012, 0.05],
          [0.144 * s, 0.071, 0.082],
          [0.158 * s, 0.105, 0.091],
        ],
        4,
      );
      daisy(sugar, 0.158 * s, 0.106, 0.091, 0.065, 1.06);
      sprig(0.105 * s, 0.036, 0.034, s > 0 ? 0.66 : 2.4, 0.118, mint);
      sprig(0.118 * s, 0.041, 0.067, s > 0 ? -0.44 : 3.72, 0.091, leaf);
    }
    bake();
    // Hinge axis is along x. The lever drops behind the post when empty.
    board(ruby, 0, 0.165, 0, 0.039, 0.368, 0.053, 0.017);
    board(cherry, 0, 0.327, 0.072, 0.045, 0.147, 0.205, 0.022);
    heart(cream, 0.024, 0.325, 0.075, 0.047, 0, PI / 2);
    oval(butter, 0.024, 0, 0, 0.02, 0.031, 0.031);
    bake((m, t, full) => {
      m.position.set(0.252, 0.876, -0.034);
      m.rotation.x = full ? 0.035 * sin(2.2 * t) : -PI * 0.525;
    });
  }

  if (kind === "patch" || kind === "carrots") {
    const flowers = kind === "patch";
    // Two rows of planting pockets and a little hand-painted garden marker.
    board(0x92623a, 0, 0.04, 0, 1.542, 0.132, 0.91, 0.051);
    for (const s of sides) {
      board(wood, 0, 0.046, s * 0.47, 1.643, 0.169, 0.094, 0.035);
      board(crust, s * 0.78, 0.054, 0, 0.083, 0.176, 0.989, 0.034);
      for (const k of sides) {
        oval(0x704132, 0.677 * k, 0.054, 0.519 * s, 0.015, 0.017, 0.007);
        oval(0xb68e5d, 0.813 * k, 0.033, 0.503 * s, 0.078, 0.062, 0.105);
      }
    }
    const rows = [-0.199, 0.207];
    const bed = [-0.564, -0.188, 0.188, 0.564];
    for (const x of bed)
      for (const z of rows) {
        oval(z > 0 ? 0x794530 : 0x855138, x, 0.105, z, 0.191, 0.056, 0.186);
        for (let i = 0; i < 5; i++) {
          const a = (tau * i) / 5 + 5 * x;
          oval(
            i % 2 ? 0xba8156 : 0x9a654b,
            x + 0.125 * cos(a),
            0.154,
            z + 0.13 * sin(a),
            0.018,
            0.011,
            0.024,
          );
        }
        oval(cream, x, 0.161, z, 0.026, 0.014, 0.016, 0, x * 2);
      }
    board(wood, -0.705, 0.198, -0.368, 0.046, 0.414, 0.034, 0.012);
    board(
      cream,
      -0.705,
      0.386,
      -0.368,
      0.273,
      0.167,
      0.043,
      0.018,
      0,
      0,
      -0.116,
    );
    heart(ruby, -0.705, 0.383, -0.34, 0.056, 0, 0, -0.116);
    bake();

    for (let i = 0; i < bed.length; i++) {
      const x = bed[i];
      for (const z of rows) {
        for (let j = 0; j < 5; j++) {
          const a = (tau * j) / 5 + i;
          sprig(
            x,
            0.009,
            z,
            a,
            0.103 + 0.017 * sin(2 * a),
            [mint, lime, leaf][j % 3],
          );
        }
        if (flowers) {
          const h = 0.318 + 0.054 * sin(3.432 * i);
          cord(
            leaf,
            0.012,
            [
              [x, 0, z],
              [x + 0.041, 0.132, z],
              [x, h, z],
            ],
            6,
          );
          sprig(x + 0.027, 0.138, z, 2.4, 0.104, leaf);
          sprig(x + 0.018, 0.196, z, 0.1, 0.105, mint);
        }
      }
    }
    bake((m, t, g) => {
      m.visible = g > 0;
      m.position.y = 0.158;
      const v = Math.min(1, Math.max(0.15, g * 0.49));
      // Each sprout stays rooted on the planting pocket as it gains height.
      m.scale.y = v;
    });
    for (let i = 0; i < bed.length; i++) {
      const x = bed[i];
      for (const z of rows) {
        if (flowers) {
          const h = 0.318 + 0.054 * sin(3.432 * i);
          daisy(
            [pink, sugar, 0xff7c73, butter][(i + (z > 0 ? 1 : 0)) % 4],
            x,
            0.158 + h,
            z,
            0.11 + 0.018 * sin(i),
            0.48 + i * 0.096,
            9,
          );
        } else {
          // Bright shoulders just above the earth, feathered tops on each one.
          oval(i % 2 ? 0xef7623 : apricot, x, 0.178, z, 0.084, 0.093, 0.083);
          oval(0xffc364, x - 0.03, 0.221, z + 0.058, 0.025, 0.014, 0.014);
          for (let j = 0; j < 3; j++) {
            const a = j * 2.1 + i * 0.7;
            const tx = x + cos(a) * 0.079,
              tz = z + sin(a) * 0.079;
            cord(
              leaf,
              0.01,
              [
                [x, 0.233, z],
                [x + 0.02 * cos(a), 0.3, z + 0.02 * sin(a)],
                [tx, 0.355, tz],
              ],
              5,
            );
            sprig(tx, 0.334, tz, a, 0.091, j === 1 ? lime : leaf);
          }
        }
      }
    }
    bake((m, t, g) => {
      m.visible = g >= 2;
      m.position.y = flowers ? 0 : 0.052;
      m.scale.y = g === 2 ? 0.94 : 1;
      if (flowers) m.rotation.x = 0.021 * sin(t * 1.7);
      else m.position.y = g === 2 ? -0.021 : 0;
    });
  }

  if (kind === "flowers") {
    // A fluted kraft-paper wrap gathers under the bow.
    surface(0xffd697, 32, 5, (u, v) => {
      const a = u * tau,
        r = 0.039 + v * v * 0.17 + 0.008 * cos(8 * a);
      return [
        r * cos(a),
        0.022 + 0.328 * v + 0.037 * v * cos(4 * a),
        r * sin(a),
      ];
    });
    ring(wood, 0, 0.079, 0, 0.058, 0.058, 0.013);
    bow(0, 0.098, 0.067, 0.102);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 7,
        r = i === 7 ? 0.007 : 0.139;
      const x = cos(a) * r,
        z = sin(a) * r,
        h = (i === 7 ? 0.535 : 0.419) + 0.031 * sin(4 * a);
      cord(
        grass,
        0.009,
        [
          [0, 0, 0],
          [x * 0.45, 0.265, z * 0.45],
          [x, h, z],
        ],
        5,
      );
      if (i !== 7) sprig(x, 0.297, z, -a, 0.088, i % 2 ? mint : leaf);
      daisy(
        [sugar, pink, butter, 0xed668c][i % 4],
        x,
        h,
        z,
        0.089,
        1.08 - 0.42 * sin(a),
        7,
      );
    }
    bake((m, t) => {
      m.rotation.z = 0.046 * sin(t * 1.82);
    });
  }

  if (kind === "note" || kind === "pinned") {
    if (kind === "note")
      board(wood, 0, 0.164, 0, 0.047, 0.455, 0.049, 0.016, 0, 0, 0.05);
    board(0xe4a24e, 0, 0.381, 0, 0.356, 0.282, 0.043, 0.018, 0, 0, -0.097);
    // A folded edge catches a glint of light.
    surface(cream, 10, 7, (u, v) => [
      (u - 0.5) * 0.352 + 0.032 * v - 0.021,
      0.263 + 0.267 * v - 0.033 * u,
      0.036 + 0.008 * sin(u * PI) + 0.028 * pow(1 - v, 5),
    ]);
    for (let j = 0; j < 2; j++)
      cord(
        0xd79c6d,
        0.005,
        [
          [-0.119, 0.36 - 0.028 * j, 0.045],
          [-0.022, 0.349 - 0.028 * j, 0.048],
          [0.096 - 0.053 * j, 0.344 - 0.028 * j, 0.046],
        ],
        6,
      );
    heart(cherry, 0.012, 0.423, 0.047, 0.052, 0, 0, 0.097);
    oval(ruby, 0.021, 0.496, 0.047, 0.018);
    heart(ruby, 0, 0.391, -0.028, 0.06, 0, PI, -0.08);
    if (kind === "note") {
      sprig(0, 0.011, 0.035, 0.337, 0.089, mint);
      cord(
        leaf,
        0.007,
        [
          [-0.009, -0.008, 0.01],
          [-0.045, 0.027, 0.02],
          [-0.068, 0.064, 0.023],
        ],
        4,
      );
      daisy(sugar, -0.068, 0.064, 0.023, 0.05, 1.01);
    }
    bake();
  }

  if (kind === "bottle") {
    function floating(m, t) {
      m.position.y = 0.006 + 0.024 * sin(t * 2.08);
      m.rotation.z = -1.195 + 0.069 * sin(t * 1.6);
      m.rotation.y = 0.34 + 0.067 * cos(t * 1.3);
    }
    const silhouette = [
      [0, -0.166],
      [0.065, -0.169],
      [0.093, -0.159],
      [0.104, -0.139],
      [0.104, 0.094],
      [0.098, 0.124],
      [0.081, 0.146],
      [0.047, 0.164],
      [0.037, 0.181],
      [0.037, 0.257],
      [0.044, 0.261],
      [0.045, 0.274],
      [0.029, 0.279],
      [0.028, 0.248],
    ];
    lathe(0x45d9ca, 0, 0, 0, silhouette, 1, 24);
    bake(
      floating,
      finish(
        new T.MeshPhongMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.32,
          shininess: 67,
          depthWrite: false,
        }),
      ),
    );
    for (const s of sides) {
      ring(0x50c1c9, 0, s * 0.145, 0, 0.091, 0.091, 0.008);
      cord(
        0xb8ffef,
        0.006,
        [
          [0.065, -0.133, s * 0.076],
          [0.067, -0.024, s * 0.08],
          [0.062, 0.093, s * 0.082],
        ],
        6,
      );
    }
    ring(0x74e4d7, 0, 0.268, 0, 0.044, 0.044, 0.01);
    lathe(wood, 0, 0.237, 0, [
      [0.022, 0],
      [0.032, 0.04],
      [0.035, 0.069],
      [0.031, 0.076],
      [0, 0.076],
    ]);
    ring(cherry, 0, 0.208, 0, 0.037, 0.037, 0.008);
    bow(0, 0.216, 0.035, 0.056);
    lathe(cream, 0, -0.13, 0, [
      [0, 0],
      [0.061, 0],
      [0.061, 0.239],
      [0.046, 0.241],
      [0.046, 0.213],
      [0, 0.213],
    ]);
    ring(cherry, 0, -0.012, 0, 0.061, 0.061, 0.008);
    heart(ruby, 0, -0.01, 0.066, 0.029);
    bake(floating);
  }

  if (kind === "firefly") {
    const flutter = (m, t) => {
      m.position.set(
        0.103 * cos(t * 1.6),
        0.821 + 0.114 * sin(t * 2.9) + 0.035 * sin(t * 6),
        0.043 * sin(1.3 * t),
      );
      m.rotation.y = 0.23 * sin(t * 0.9);
    };
    oval(espresso, 0, 0.053, 0.041, 0.086, 0.073, 0.064);
    for (const s of sides) {
      oval(0xffe6bc, 0.037 * s, 0.067, 0.098, 0.019, 0.023, 0.013);
      oval(espresso, 0.039 * s, 0.066, 0.108, 0.011, 0.014, 0.006);
      cord(
        espresso,
        0.005,
        [
          [0.025 * s, 0.097, 0.038],
          [0.041 * s, 0.148, 0.014],
          [0.072 * s, 0.151, 0.02],
        ],
        6,
      );
      oval(brass, 0.072 * s, 0.151, 0.02, 0.013);
      oval(0xff7689, 0.056 * s, 0.042, 0.084, 0.013, 0.008, 0.008);
    }
    ring(0xc67528, 0, 0.011, 0, 0.074, 0.074, 0.011);
    bake(flutter);
    oval(0xffdd52, 0, -0.041, -0.015, 0.082, 0.086, 0.082);
    oval(0xfff9bd, -0.026, -0.058, 0.061, 0.026, 0.023, 0.012);
    const gleam = finish(new T.MeshBasicMaterial({ vertexColors: true }));
    bake(flutter, gleam);
    // Opposite wings share a transform around the thorax.
    for (const s of sides) {
      oval(
        0xfff7ce,
        s * 0.105,
        0.042,
        -0.021,
        0.113,
        0.053,
        0.022,
        -0.36,
        0,
        s * 0.377,
      );
      oval(
        0xffd997,
        s * 0.091,
        0.002,
        -0.027,
        0.073,
        0.036,
        0.017,
        -0.36,
        0,
        -s * 0.35,
      );
    }
    bake((m, t) => {
      flutter(m, t);
      m.scale.x = 0.65 + 0.35 * cos(t * 34);
      m.rotation.x = sin(t * 34) * 0.35;
    }, gleam);
    // An additive, depth-tested bloom, without another scene light or texture.
    add(new T.PlaneGeometry(0.72, 0.72), sugar, 0, 0, 0);
    const halo = finish(
      new T.ShaderMaterial({
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        vertexShader: `
        varying vec2 offset;
        void main(){
          offset=position.xy/.36;
          vec4 centre=modelViewMatrix*vec4(0.,-.046,0.,1.);
          centre.xy += position.xy;
          gl_Position=projectionMatrix*centre;
        }`,
        fragmentShader: `
        varying vec2 offset;
        void main(){
          float strength=max(0.,1.-length(offset));
          gl_FragColor=vec4(1.,.51,.045,strength*strength*.65);
        }`,
      }),
    );
    bake(flutter, halo);
  }

  if (kind === "charm") {
    // Plump gilded star pendant with a warm heart centre.
    const star = new T.Shape();
    const p = (i, r) => [sin((i * PI) / 5) * r, cos((i * PI) / 5) * r];
    const corners = Array.from({ length: 10 }, (_, i) =>
      p(i, i % 2 ? 0.103 : 0.182),
    );
    const between = (i) =>
      corners[i].map((v, k) => (v + corners[(i + 1) % 10][k]) * 0.5);
    star.moveTo(...between(9));
    for (let i = 0; i < 10; i++)
      star.quadraticCurveTo(...corners[i], ...between(i));
    const jewel = new T.ExtrudeGeometry(star, {
      depth: 0.039,
      bevelSegments: 3,
      bevelSize: 0.015,
      bevelThickness: 0.028,
      curveSegments: 4,
    });
    add(jewel, 0xf6a736, 0, 0, -0.02);
    for (const s of sides) {
      add(jewel, butter, 0, 0, s * 0.037, 0.77, 0.77, 0.38);
      heart(ruby, 0, 0.003, s * 0.061, 0.057, 0, s < 0 ? PI : 0);
      oval(cream, -0.018, 0.024, s * 0.072, 0.01);
    }
    add(new T.TorusGeometry(0.026, 0.008, 6, 16), brass, 0, 0.175, 0);
    const spin = (m, t) => {
      m.position.y = 0.367 + 0.046 * sin(t * 2.3);
      m.rotation.y = t * 1.31;
      m.rotation.z = 0.116 * sin(3 * t);
    };
    bake(
      spin,
      finish(
        new T.MeshStandardMaterial({
          vertexColors: true,
          metalness: 0.18,
          roughness: 0.46,
          emissive: 0x763908,
          emissiveIntensity: 0.65,
        }),
      ),
    );
    for (let j = 0; j < 3; j++) {
      const a = (j * tau) / 3,
        h = sin(a) * 0.218,
        x = cos(a) * 0.246;
      oval(cream, x, h, 0.061, 0.009, 0.038, 0.009);
      oval(butter, x, h, 0.061, 0.03, 0.008, 0.009);
    }
    bake(
      (m, t) => {
        spin(m, t);
        m.scale.setScalar(0.91 + 0.165 * cos(t * 5));
      },
      finish(new T.MeshBasicMaterial({ vertexColors: true })),
    );
  }
  if (!parts.length) throw new Error("Missing keepsake " + kind);
  return { parts, materials, clay, users: 0 };
}
