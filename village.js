// The three landmarks share matte, finely grained paint. They have separate
// batches, so only the landmarks in view are sent to the GPU.
const windows = new T.MeshBasicMaterial({
  color: 0xffe6be,
  vertexColors: true,
});
const beacon = new T.MeshBasicMaterial({ color: 0xffe3aa });
const rotors = [];
// Keep the exterior in place when the stair cutaway hides the near wall.
const cottageShell = group(),
  towerShell = group();
cottageShell.name = "Valley house";
cottageShell.scale.y = 1.11;
towerShell.name = "Lighthouse";
towerShell.scale.y = towerStretch;
const beaconShell = {
  foundation: group(towerShell),
  walls: group(towerShell),
  rail: group(towerShell),
  lantern: group(towerShell),
};
// The outdoor model and the cutaway share the same bearings. The porch
// faces +Z, the stair window is opposite it, and the gallery wraps right.
const houseForm = {
  bays: 10,
  galleryStart: -PI / 10,
  galleryEnd: (9 * PI) / 10,
  eaves: 7.469,
  blue: 0x428cb7,
  cream: 0xffefcf,
  wood: 0xae6741,
  sill: 0x9f342c,
  brass: 0xe29b38,
  bay(index) {
    return (index * tau) / this.bays;
  },
};

const sweepLight = buildVillage();
function buildVillage() {
  const ivory = houseForm.cream,
    custard = 0xffcf76,
    gold = houseForm.brass,
    wine = houseForm.sill,
    ink = 0x274159,
    oak = houseForm.wood,
    espresso = 0x703931;
  const paint = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.89,
  });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.pigment = { value: grainMap };
    Object.assign(shader.uniforms, {
      foot1: contact[0],
      foot2: contact[1],
      footfalls,
    });
    shader.vertexShader =
      "varying vec3 localSurface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocalSurface=(modelMatrix*vec4(position,1.)).xyz;",
      );
    shader.fragmentShader =
      contactShader +
      "varying vec3 localSurface;uniform sampler2D pigment;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
    #include <color_fragment>
    vec2 sampleAt=localSurface.xz+localSurface.y*vec2(.36,1.43);
    vec3 nap=texture2D(pigment,sampleAt*.22).rgb;
    float fleck=texture2D(pigment,sampleAt*1.6).b;
    float grain=texture2D(pigment,vec2(localSurface.x*.039,localSurface.z*.731)+nap.g*.003).r;
    float wood=step(.16,diffuseColor.r-diffuseColor.b)*step(localSurface.y,3.8);
    diffuseColor.rgb*=.734+.31*nap.r+.076*nap.g+.13*fleck+wood*.37*(grain-.5);
    diffuseColor.rgb*=occlusionAt(localSurface);
    `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
    float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight+=edge*edge*.155*hemisphereLights[0].skyColor*sqrt(max(vec3(.0),diffuseColor.rgb));
    #include <opaque_fragment>`,
        );
  };
  const batches = new Map(),
    plain = new T.Matrix4(),
    reusable = new Map();
  const at = (parent, x, y, z, yaw = 0, tilt = 0, roll = 0) => {
    const m = new T.Matrix4().makeRotationFromEuler(
      new T.Euler(tilt, yaw, roll, "YXZ"),
    );
    return m.setPosition(x, y, z).premultiply(parent);
  };
  function unit(key, create) {
    if (!reusable.has(key)) reusable.set(key, create());
    return reusable.get(key);
  }
  // Far views retain all silhouettes and share exactly the same vertex
  // buffers. A second index skips subdivisions too small to see at distance.
  function simplify(g, width, height, dx, dy, faces = 1) {
    const coarse = [];
    for (let i = 0; i < faces; i++) {
      const base = i * (width + 1) * (height + 1);
      for (let y = 0; y < height; y += dy)
        for (let x = 0; x < width; x += dx) {
          const a = base + (width + 1) * y + x,
            b = a + min(dy, height - y) * (width + 1),
            span = min(dx, width - x);
          coarse.push(a, b, a + span, b, b + span, a + span);
        }
    }
    g.userData.distant = coarse;
    return g;
  }
  // Transform each component and accumulate indexed vertices, including
  // baked tint at creases. Glass and lamp shades keep live color controls.
  const pos = vec(),
    normal = vec(),
    normalMatrix = new T.Matrix3();
  function put(m, g, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1) {
    const material = c.isMaterial ? c : paint;
    if (!batches.has(material))
      batches.set(material, {
        vertices: [],
        dirs: [],
        tints: [],
        indices: [],
        distant: [],
      });
    const { vertices, dirs, tints, indices, distant } = batches.get(material);
    const tx = at(m, x, y, z).scale(vec(w, h, d));
    normalMatrix.getNormalMatrix(tx);
    const { position: p, normal: n, color: t } = g.attributes;
    const base = vertices.length / 3,
      col = c.isMaterial ? rgb(0xffffff) : rgb(c);
    for (let i = 0; i < p.count; i++) {
      pos.fromBufferAttribute(p, i).applyMatrix4(tx);
      normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix);
      vertices.push(pos.x, pos.y, pos.z);
      dirs.push(normal.x, normal.y, normal.z);
      if (t)
        tints.push(col.r * t.getX(i), col.g * t.getY(i), col.b * t.getZ(i));
      else tints.push(col.r, col.g, col.b);
    }
    const begin = indices.length;
    for (let i = 0; i < (g.index?.count || p.count); i++)
      indices.push(base + (g.index ? g.index.getX(i) : i));
    if (g.userData.distant)
      for (const k of g.userData.distant) distant.push(k + base);
    else for (let j = begin; j < indices.length; j++) distant.push(indices[j]);
  }
  function finish(parent = scene) {
    for (const [material, b] of batches) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(b.vertices, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(b.dirs, 3));
      if (material.vertexColors)
        g.setAttribute("color", new T.Float32BufferAttribute(b.tints, 3));
      g.setIndex(b.indices);
      const obj = mesh(parent, g, material, 0, 0, 0);
      obj.castShadow = material === paint;
      if (b.distant.length < b.indices.length) {
        const distant = new T.BufferGeometry();
        for (const [name, attr] of Object.entries(g.attributes))
          distant.setAttribute(name, attr);
        distant.setIndex(b.distant);
        const coarse = mesh(parent, distant, material, 0, 0, 0),
          lod = new T.LOD();
        coarse.castShadow = obj.castShadow;
        parent.add(lod);
        g.computeBoundingSphere();
        lod.position.copy(g.boundingSphere.center);
        obj.position.copy(lod.position).negate();
        coarse.position.copy(obj.position);
        lod.addLevel(obj, 0);
        lod.addLevel(coarse, 18, 0.09);
      }
    }
    batches.clear();
  }
  function bevel(w, h, d, r, detail = 3) {
    return unit([w, h, d, r, detail].join(), () => {
      // Reserve all subdivisions for the radiused part of a board.
      const g = new T.BoxGeometry(w, h, d, detail, detail, detail);
      const p = g.attributes.position,
        n = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        const v = vec(p.getX(i) / w, p.getY(i) / h, p.getZ(i) / d);
        const b = vec(
          Math.sign(v.x) * (w / 2 - r),
          Math.sign(v.y) * (h / 2 - r),
          Math.sign(v.z) * (d / 2 - r),
        );
        for (const key of ["x", "y", "z"])
          v[key] -= (Math.sign(v[key]) * 0.5) / detail;
        v.normalize();
        n.setXYZ(i, v.x, v.y, v.z);
        b.addScaledVector(v, r);
        p.setXYZ(i, b.x, b.y, b.z);
      }
      return simplify(g, detail, detail, detail, detail, 6);
    });
  }
  function board(m, c, x, y, z, w, h, d, r) {
    put(m, bevel(w, h, d, r), c, x, y, z);
  }
  const pod = simplify(new T.SphereGeometry(1, 10, 7), 10, 7, 2, 2),
    bud = simplify(new T.SphereGeometry(1, 8, 5), 8, 5, 2, 2);
  function oval(m, c, x, y, z, w, h, d) {
    put(m, pod, c, x, y, z, w, h, d);
  }
  function turned(m, c, profile, segments = 16) {
    const g = unit("lathe" + [segments, ...profile.flat()], () =>
      simplify(
        new T.LatheGeometry(
          profile.map(([r, y]) => new T.Vector2(r, y)),
          segments,
        ),
        profile.length - 1,
        segments,
        1,
        2,
      ),
    );
    put(m, g, c);
  }
  function piping(m, c, path, r, steps = 16, sides = 7) {
    put(
      m,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(path.map((p) => vec(...p))),
        steps,
        r,
        sides,
      ),
      c,
    );
  }
  function ring(m, c, x, y, z, r, thick) {
    put(
      m,
      unit("ring" + [r, thick], () => new T.TorusGeometry(r, thick, 7, 24)),
      c,
      x,
      y,
      z,
    );
  }
  function blossom(m, x, y, z, s, c) {
    const frame = at(m, x, y, z, rand() * 0.45 - 0.23, -0.47, rand());
    for (let i = 0; i < 5; i++) {
      const a = (tau * i) / 5;
      put(
        at(frame, 0, 0, 0, 0, 0, a),
        bud,
        c,
        0,
        s * 0.49,
        0,
        s * 0.4,
        s * 0.54,
        s * 0.27,
      );
    }
    put(frame, bud, custard, 0, 0, s * 0.22, s * 0.37, s * 0.38, s * 0.24);
  }
  function garland(m, x, y, z, size) {
    for (let k = 0; k < 8; k++) {
      const f = at(
        m,
        x + (k - 3.5) * 0.136 * size,
        y,
        z,
        0,
        0.22 - rand() * 0.9,
        k % 2 ? 0.83 : -0.69,
      );
      put(
        f,
        bud,
        k % 3 ? 0x5d963b : 0x9caf3e,
        0,
        0.14 * size,
        0,
        0.092 * size,
        0.19 * size,
        0.06 * size,
      );
    }
    for (let j = 0; j < 4; j++)
      blossom(
        m,
        x + (j - 1.5) * 0.26 * size,
        y + size * (0.16 + rand() * 0.15),
        z + 0.087 * size,
        0.146 * size,
        [0xf7535a, 0xffb7a3, 0xfff0cf, 0xff5d74][j],
      );
  }
  function acornLamp(m) {
    turned(
      m,
      espresso,
      [
        [0, 0],
        [0.15, 0],
        [0.184, 0.024],
        [0.184, 0.064],
        [0.16, 0.093],
        [0.139, 0.11],
      ],
      20,
    );
    turned(
      m,
      glow,
      [
        [0.127, 0.082],
        [0.174, 0.158],
        [0.178, 0.264],
        [0.157, 0.367],
        [0.117, 0.423],
      ],
      22,
    );
    turned(
      m,
      wine,
      [
        [0, 0.393],
        [0.175, 0.372],
        [0.225, 0.38],
        [0.236, 0.401],
        [0.225, 0.425],
        [0.187, 0.439],
        [0.133, 0.51],
        [0.096, 0.546],
        [0, 0.58],
      ],
      24,
    );
    turned(
      m,
      gold,
      [
        [0.19, 0.392],
        [0.238, 0.389],
        [0.245, 0.405],
        [0.241, 0.417],
        [0.2, 0.417],
      ],
      24,
    );
    for (let i = 0; i < 4; i++)
      piping(
        at(m, 0, 0, 0, (tau * (i + 0.5)) / 4),
        espresso,
        [
          [0, 0.068, 0.122],
          [0, 0.155, 0.171],
          [0, 0.265, 0.178],
          [0, 0.39, 0.148],
        ],
        0.016,
        6,
        5,
      );
    oval(m, gold, 0, 0.585, 0, 0.064, 0.073, 0.064);
  }
  function bridge() {
    const step = bridgeEnd / 24.5,
      angle = -Math.atan(0.3);
    const plank = bevel(3.65, 0.177, step * Math.sqrt(1.09) + 0.014, 0.041, 5);
    // Follow the same analytical arch used for feet and collision. The
    // planks have a cushioned edge and a darker inset at each brass stud.
    for (let i = -24; i <= 24; i++) {
      const z = i * step;
      const m = at(
        plain,
        bridgeX(z),
        span(z),
        z,
        angle,
        Math.atan(
          (span(z - step / 2) - span(z + step / 2)) / (step * Math.sqrt(1.09)),
        ),
      );
      put(
        m,
        plank,
        pick([0xe6a66f, 0xdd975d, 0xc58254, 0xd78f55]),
        0,
        -0.093,
        0,
        0.993 + rand() * 0.02,
        1,
        1,
      );
      for (const s of [-1, 1]) {
        put(m, bud, espresso, s * 1.409, -0.007, 0, 0.038, 0.007, 0.038);
        put(m, bud, 0xc07e39, s * 1.409, -0.004, 0, 0.028, 0.012, 0.028);
      }
    }
    for (const s of [-1, 1]) {
      const rail = (t, y, side = 0) => [
        bridgeX(t) + s * (1.63 + side),
        span(t) + y,
        t + s * 0.3 * (1.63 + side),
      ];
      for (const [y, c, r, d] of [
        [-0.245, espresso, 0.22, 0],
        [-0.182, oak, 0.138, 0.136],
        [0.263, oak, 0.054, 0],
        [0.934, espresso, 0.111, 0],
        [0.991, 0xd2894e, 0.113, 0],
        [1.045, 0xffcb76, 0.04, -0.083],
      ]) {
        piping(
          plain,
          c,
          Array.from({ length: 17 }, (_, i) => rail((i - 8) * 3 * step, y, d)),
          r,
          34,
          10,
        );
      }
      for (let i = -12; i <= 12; i++) {
        const z = i * step * 2,
          m = at(plain, ...rail(z, 0), angle);
        if (i % 3 === 0) {
          put(m, bevel(0.29, 1.56, 0.29, 0.069), oak, 0, 0.344, 0);
          turned(m, espresso, [
            [0.15, 0.048],
            [0.19, 0.061],
            [0.202, 0.127],
            [0.17, 0.179],
            [0.15, 0.194],
          ]);
          turned(m, espresso, [
            [0.14, 1.01],
            [0.212, 1.05],
            [0.21, 1.09],
            [0.18, 1.13],
            [0, 1.17],
          ]);
          turned(m, gold, [
            [0.18, 1.05],
            [0.221, 1.062],
            [0.22, 1.086],
            [0.19, 1.095],
          ]);
          oval(m, gold, 0, 0.62, 0.148, 0.053, 0.055, 0.017);
          if (abs(i) === 12) {
            acornLamp(at(m, 0, 1.118, 0));
            const box = at(m, s * 0.345, 0.23, 0, (PI * s) / 2);
            board(box, espresso, 0, -0.093, -0.061, 0.292, 0.116, 0.451, 0.05);
            board(box, oak, 0, 0.033, 0, 0.88, 0.25, 0.392, 0.052);
            board(box, 0xd89051, 0, 0.14, 0, 0.94, 0.085, 0.418, 0.04);
            garland(box, 0, 0.143, 0.044, 0.85);
          } else oval(m, 0xe29a58, 0, 1.191, 0, 0.126, 0.136, 0.126);
        } else {
          turned(
            m,
            oak,
            [
              [0.049, 0.244],
              [0.073, 0.32],
              [0.052, 0.45],
              [0.092, 0.53],
              [0.089, 0.593],
              [0.048, 0.66],
              [0.043, 0.76],
              [0.071, 0.86],
              [0.055, 0.938],
            ],
            10,
          );
        }
      }
    }
    finish();
  }
  // A single filled silhouette sits inside the moulding. The tint deepens
  // below the lintel and catches the light on the lower half of the glass.
  function arch(m, c, r, h, z = 0) {
    const g = unit("arch" + [r, h, c === windows], () => {
      const s = new T.Shape();
      s.moveTo(-r, 0);
      s.lineTo(r, 0);
      s.lineTo(r, h);
      s.absarc(0, h, r, 0, PI, false);
      s.closePath();
      if (c !== windows)
        return new T.ExtrudeGeometry(s, {
          depth: 0.07,
          bevelEnabled: false,
          curveSegments: 9,
        });
      const pane = new T.ShapeGeometry(s, 12),
        color = [];
      for (let i = 0; i < pane.attributes.position.count; i++) {
        const t = pane.attributes.position.getY(i) / (h + r);
        color.push(1.09 - t * 0.4, 1.08 - t * 0.29, 0.97 - t * 0.14);
      }
      pane.setAttribute("color", new T.Float32BufferAttribute(color, 3));
      return pane;
    });
    put(m, g, c, 0, 0, z);
  }
  function frame(m, c, r, h, z, thickness) {
    const line = [
      [-r, 0, z],
      [-r, h * 0.8, z],
    ];
    for (let i = 0; i <= 12; i++)
      line.push([-r * cos((i * PI) / 12), h + r * sin((i * PI) / 12), z]);
    line.push([r, h * 0.8, z], [r, 0, z]);
    piping(m, c, line, thickness, 28, 8);
  }
  function porthole(m, r, c = ivory) {
    put(
      m,
      unit("port" + r, () => new T.CircleGeometry(r, 28)),
      windows,
    );
    ring(m, c, 0, 0, 0.026, r, 0.081);
    const d = r * 1.9;
    board(m, c, 0, 0, 0.048, d, 0.064, 0.067, 0.027);
    board(m, c, 0, 0, 0.048, 0.064, d, 0.067, 0.027);
  }
  function sash(m) {
    arch(m, ink, 0.68, 1.33, -0.177);
    arch(m, ivory, 0.648, 1.301, -0.112);
    arch(m, windows, 0.56, 1.3, -0.036);
    frame(m, ivory, 0.609, 1.296, 0.014, 0.078);
    board(m, ivory, 0, 0.92, 0.026, 0.057, 1.86, 0.066, 0.023);
    board(m, ivory, 0, 0.814, 0.023, 1.15, 0.064, 0.085, 0.026);
    for (const s of [-1, 1]) {
      // Gathered curtains with a fine gold tie. Teal shutters hug
      // the curve of the clapboards, held open by brass buttons.
      const edge = at(m, s * 0.535, 0.842, -0.013);
      oval(edge, 0xe68b67, 0, 0.38, 0, 0.125, 0.437, 0.035);
      oval(edge, 0xf2ab81, 0, -0.466, 0, 0.164, 0.423, 0.031);
      board(edge, custard, 0, -0.053, 0.035, 0.15, 0.062, 0.047, 0.02);
      const shutter = at(m, s * 0.847, 0.767, -0.181, s * 0.31);
      board(shutter, 0x19526d, 0, 0, 0, 0.367, 1.624, 0.134, 0.063);
      for (const t of [-1, 1]) {
        board(shutter, 0x2d7792, t * 0.078, 0, 0.068, 0.142, 1.57, 0.06, 0.03);
        board(
          shutter,
          0x173f56,
          0,
          t * 0.53,
          0.106,
          0.356,
          0.089,
          0.073,
          0.035,
        );
        put(
          shutter,
          bud,
          gold,
          -0.074 * s,
          t * 0.53,
          0.15,
          0.034,
          0.034,
          0.019,
        );
      }
      // A curved brace carries the planter back to the round wall.
      piping(
        at(m, s * 0.43, 0, 0),
        espresso,
        [
          [0, -0.55, -0.254],
          [0, -0.512, -0.11],
          [0, -0.365, 0.04],
          [0, -0.26, 0.288],
        ],
        0.049,
        6,
        6,
      );
    }
    board(m, ivory, 0, -0.027, 0, 1.493, 0.164, 0.61, 0.067);
    board(m, espresso, 0, -0.187, 0.153, 1.275, 0.221, 0.374, 0.043);
    board(m, 0xbc6042, 0, -0.117, 0.18, 1.362, 0.137, 0.391, 0.052);
    garland(m, 0, -0.1, 0.22, 1.164);
  }
  function porch(m) {
    const door = at(m, 0, 0.752, 3.456);
    arch(door, ink, 1.136, 1.92, -0.251);
    arch(door, ivory, 1.077, 1.87, -0.164);
    arch(door, espresso, 0.941, 1.87, -0.089);
    frame(door, ivory, 1.006, 1.875, -0.028, 0.116);
    frame(door, custard, 0.911, 1.875, 0.054, 0.03);
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.194;
      const h = 1.863 + Math.sqrt(0.908 ** 2 - x * x);
      board(
        door,
        i % 2 ? 0xa73d35 : 0xb94935,
        x,
        h * 0.5,
        0.014,
        0.194,
        h,
        0.075,
        0.026,
      );
    }
    const glass = at(door, 0, 2.085, 0.102);
    oval(glass, wine, 0, 0, -0.061, 0.445, 0.445, 0.05);
    porthole(glass, 0.327);
    board(door, espresso, 0, 0.75, 0.062, 0.621, 0.193, 0.085, 0.037);
    board(door, gold, 0, 0.785, 0.101, 0.549, 0.077, 0.068, 0.029);
    oval(door, espresso, 0.634, 1.253, 0.119, 0.099, 0.206, 0.068);
    oval(door, gold, 0.634, 1.264, 0.184, 0.119, 0.112, 0.111);
    // Each wide step has a rounded projecting nose and a shadowed riser.
    for (let i = 0; i < 4; i++) {
      const h = 0.71 - 0.159 * i,
        z = 4.097 + i * 0.379;
      board(m, espresso, 0, h - 0.23, z, 3.062, 0.423, 1.79, 0.075);
      board(
        m,
        i === 0 ? 0xc17a4c : 0xdb935c,
        0,
        h,
        z,
        3.171,
        0.134,
        1.867,
        0.062,
      );
    }
    for (const s of [-1, 1]) {
      const x = 1.348 * s;
      for (const z of [3.39, 4.87]) {
        const post = at(m, x, 0, z);
        turned(post, ivory, [
          [0.128, 0.706],
          [0.173, 0.736],
          [0.172, 0.958],
          [0.103, 1.08],
          [0.083, 1.992],
          [0.096, 2.776],
          [0.145, 2.966],
          [0.158, 3.118],
          [0.137, 3.156],
        ]);
        board(post, ivory, 0, 3.184, 0, 0.347, 0.22, 0.35, 0.052);
        turned(post, custard, [
          [0.105, 1.04],
          [0.124, 1.067],
          [0.123, 1.116],
          [0.097, 1.137],
        ]);
      }
      board(m, ivory, x, 1.566, 4.128, 0.167, 0.15, 1.548, 0.067);
      for (let j = 1; j <= 4; j++)
        turned(
          at(m, x, 0, 3.39 + j * 0.287),
          ivory,
          [
            [0.06, 0.751],
            [0.04, 1],
            [0.076, 1.19],
            [0.04, 1.373],
            [0.065, 1.529],
          ],
          10,
        );
      piping(
        m,
        ivory,
        [
          [x, 2.608, 4.897],
          [x, 2.934, 4.819],
          [x, 3.15, 4.521],
          [x, 3.19, 3.84],
        ],
        0.062,
      );
      board(m, ivory, x, 3.234, 4.13, 0.263, 0.173, 1.939, 0.061);
      const pot = at(m, s * 1.245, 0.32, 5.49);
      turned(pot, 0xbb5935, [
        [0.137, 0],
        [0.202, 0.034],
        [0.245, 0.321],
        [0.271, 0.339],
        [0.272, 0.407],
        [0.241, 0.436],
        [0, 0.44],
      ]);
      garland(pot, 0, 0.441, 0, 0.59);
    }
    // A bent, shingled awning follows the arch of the front door.
    const hood = (u) => 3.236 + 0.916 * (1 - u * u);
    for (let i = -9; i <= 9; i++) {
      const t = i / 9.5;
      const rib = at(m, t * 1.659, hood(t), 4.197, 0, 0, -Math.atan(t * 1.103));
      board(rib, espresso, 0, -0.046, 0, 0.254, 0.123, 2.35, 0.043);
      for (let j = 0; j < 5; j++)
        board(
          rib,
          pick([0xc74838, 0xc43c36, 0xd95136]),
          0,
          0.032 + j * 0.014,
          0.976 - j * 0.461,
          0.218,
          0.14,
          0.56,
          0.052,
        );
      oval(rib, ivory, 0, -0.118, 1.166, 0.139, 0.129, 0.072);
    }
    const eave = Array.from({ length: 25 }, (_, i) => {
      const u = (i - 12) / 12;
      return [u * 1.68, hood(u), 5.41];
    });
    piping(m, ivory, eave, 0.099, 28);
    for (const s of [-1, 1]) {
      piping(
        m,
        ivory,
        [
          [s * 1.357, 2.659, 4.935],
          [s * 1.13, 3.178, 5.012],
          [s * 0.73, 3.477, 5.012],
          [0, 3.63, 5.012],
        ],
        0.055,
      );
    }
    ring(m, custard, 0, 3.809, 5.056, 0.184, 0.04);
    oval(m, wine, 0, 3.815, 5.053, 0.164, 0.162, 0.024);
    blossom(m, 0, 3.812, 5.089, 0.126, ivory);
  }
  // Each shingle follows the changing curvature of the cap. The lower
  // edge hangs over the previous course with a rolled scallop and a dark lip.
  function bonnet(m) {
    const radius = (t) =>
      4.063 * Math.pow(max(0, 1 - t), 1.125) + 0.076 + 0.124 * sin(2 * PI * t);
    const under = [
      [0, -0.116],
      [3.781, -0.116],
      [4.015, -0.072],
    ];
    for (let i = 0; i <= 20; i++)
      under.push([radius(i / 20) - 0.049, (4.68 * i) / 20]);
    turned(m, 0x883331, under, 64);
    const rows = 15;
    for (let j = 0; j < rows; j++) {
      const n = max(6, Math.round((tau * radius(j / rows)) / 0.573));
      const p = [],
        tints = [],
        idx = [];
      for (let row = 0; row < 5; row++)
        for (let k = 0; k <= 6; k++) {
          const u = (k - 3) / 3;
          const a = ((u * PI) / n) * 1.013;
          const t =
            (j +
              [0, 0.02, 0.146, 0.707, 1.146][row] +
              0.22 * u * u * (1 - row * 0.25)) /
            rows;
          const r =
            radius(t) +
            [0.002, 0.066, 0.106, 0.065, 0.012][row] +
            0.046 * (1 - u * u);
          p.push(sin(a) * r, t * 4.68, cos(a) * r);
          const shade = [0.45, 0.77, 1.16, 1, 0.69][row] * (1 - 0.14 * u * u);
          tints.push(shade, shade, shade);
          const b = row * 7 + k;
          if (row && k) idx.push(b - 8, b - 7, b, b - 8, b, b - 1);
        }
      const tile = new T.BufferGeometry();
      tile.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      tile.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
      tile.setIndex(idx);
      tile.computeVertexNormals();
      for (let i = 0; i < n; i++)
        put(
          at(m, 0, 0, 0, (tau * (i + 0.48 * j)) / n),
          tile,
          pick([0xc93b35, 0xc3372b, 0xe4563f, 0xcb4935, 0xd73936]),
        );
    }
    turned(
      m,
      ivory,
      [
        [3.337, -0.337],
        [3.79, -0.261],
        [4.02, -0.222],
        [4.125, -0.15],
        [4.146, -0.073],
        [4.11, 0.009],
        [4.005, 0.046],
      ],
      72,
    );
    turned(
      m,
      gold,
      [
        [0.085, 4.37],
        [0.211, 4.55],
        [0.226, 4.66],
        [0.141, 4.724],
        [0.06, 5.192],
        [0, 5.25],
      ],
      24,
    );
    oval(m, custard, 0, 4.86, 0, 0.163, 0.157, 0.163);
    for (let j = 0; j < 5; j++) {
      const window = at(at(m, 0, 0, 0, ((j + 0.5) * tau) / 5), 0, 1.17, 3.27);
      if (j === 0) {
        // A glazed arch opens onto the wraparound deck. Its jambs sink
        // into the sloping roof so there is no gap from a side view.
        const door = at(window, 0, -0.988, 0.626);
        board(door, wine, 0, 0.613, -0.619, 1.307, 1.304, 1.281, 0.058);
        turned(
          at(door, 0, 1.21, 0, 0, PI / 2),
          wine,
          [
            [0.648, -1.471],
            [0.676, -0.062],
            [0.641, 0.052],
            [0, 0.057],
          ],
          28,
        );
        arch(door, ivory, 0.583, 1.17, 0.063);
        arch(door, windows, 0.499, 1.17, 0.142);
        frame(door, ivory, 0.568, 1.17, 0.166, 0.067);
        board(door, ivory, 0, 0.836, 0.176, 0.066, 1.672, 0.073, 0.028);
        board(door, ivory, 0, 1.142, 0.177, 1.045, 0.062, 0.074, 0.029);
        board(door, ivory, 0, 0.614, 0.177, 1.045, 0.062, 0.074, 0.029);
        board(door, oak, 0, 0.163, 0.161, 1.024, 0.312, 0.083, 0.037);
        oval(door, gold, 0.152, 0.758, 0.198, 0.066, 0.062, 0.06);
        continue;
      }
      turned(
        at(window, 0, 0, 0, 0, PI / 2),
        wine,
        [
          [0.638, -1.147],
          [0.594, -0.043],
          [0.551, 0.063],
          [0, 0.069],
        ],
        28,
      );
      porthole(at(window, 0, 0, 0.08), 0.438);
    }
    const chimney = at(m, 1.88, 0, -0.77, 0, 0, -0.037);
    put(chimney, bevel(0.782, 2.573, 0.801, 0.09), 0xa44b41, 0, 2.639, 0);
    for (let i = 0; i < 8; i++)
      board(
        chimney,
        i % 2 ? 0xb15b49 : 0x9d4739,
        0,
        2.412 + i * 0.197,
        0,
        0.808,
        0.192,
        0.832,
        0.035,
      );
    board(chimney, espresso, 0, 3.931, 0, 0.957, 0.204, 0.964, 0.07);
    for (let s of [-1, 1]) {
      turned(at(chimney, 0.191 * s, 4.013, 0), 0xc05e38, [
        [0.168, 0],
        [0.128, 0.245],
        [0.166, 0.311],
        [0.168, 0.371],
        [0.107, 0.388],
        [0.087, 0.298],
      ]);
    }
  }
  // A projecting gallery sits just above the eaves. Its turned spindles
  // repeat the porch rail, and its open middle leaves the view from the
  // attic dormers clear. All of it joins the existing house material batches.
  function gallery(m) {
    const { galleryStart: start, galleryEnd: end } = houseForm;
    const span = end - start;
    const strip = (c, profile) => {
      const g = new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        40,
        start,
        span,
      );
      put(m, simplify(g, profile.length - 1, 40, 1, 2), c);
      g.dispose();
    };
    strip(espresso, [
      [3.79, -0.08],
      [4.58, -0.08],
      [4.68, 0.016],
      [4.68, 0.138],
      [3.78, 0.138],
    ]);
    strip(ivory, [
      [4.64, 0.008],
      [4.71, 0.031],
      [4.71, 0.112],
      [4.66, 0.139],
    ]);
    strip(oak, [
      [4.62, 0.118],
      [4.69, 0.152],
      [4.68, 0.195],
      [3.68, 0.195],
    ]);
    strip(oak, [
      [4.473, 0.838],
      [4.671, 0.838],
      [4.69, 0.893],
      [4.665, 0.947],
      [4.492, 0.947],
      [4.473, 0.838],
    ]);
    strip(custard, [
      [4.668, 0.885],
      [4.694, 0.899],
      [4.68, 0.924],
    ]);
    const count = 40;
    for (let i = 0; i <= count; i++) {
      const a = start + (span * i) / count;
      const frame = at(m, 0, 0, 0, a);
      const post = at(frame, 0, 0, 4.58);
      if (i % 5 === 0) {
        board(post, ivory, 0, 0.563, 0, 0.193, 0.939, 0.193, 0.04);
        board(post, gold, 0, 1.008, 0, 0.227, 0.072, 0.227, 0.026);
        oval(post, ivory, 0, 1.128, 0, 0.119, 0.122, 0.119);
        piping(
          frame,
          ivory,
          [
            [0, -0.071, 4.57],
            [0, -0.17, 4.316],
            [0, -0.46, 3.825],
            [0, -0.571, 3.28],
          ],
          0.073,
          7,
        );
      } else {
        turned(
          post,
          ivory,
          [
            [0.068, 0.17],
            [0.051, 0.31],
            [0.089, 0.48],
            [0.08, 0.54],
            [0.043, 0.717],
            [0.061, 0.87],
          ],
          8,
        );
      }
    }
    for (const i of [1, 4, 7]) {
      const flowerBox = at(
        at(m, 0, 0, 0, start + (span * (i + 0.5)) / 8),
        0,
        0.722,
        4.708,
      );
      board(flowerBox, wine, 0, -0.158, 0, 1.095, 0.252, 0.324, 0.044);
      board(flowerBox, ivory, 0, -0.026, 0, 1.159, 0.093, 0.357, 0.034);
      garland(flowerBox, 0, -0.041, 0.051, 1);
    }
    for (const a of [start, end]) {
      const cap = at(m, 0, 0, 0, a);
      board(cap, oak, 0, 0.071, 4.228, 0.12, 0.238, 0.929, 0.031);
      board(cap, oak, 0, 0.89, 4.104, 0.17, 0.13, 1.06, 0.049);
      board(cap, ivory, 0, 0.53, 4.17, 0.085, 0.671, 0.096, 0.03);
    }
  }
  function cottage() {
    const m = at(plain, 0, -0.39, 0);
    // Extended footings run below ground so a site on a slope never
    // leaves daylight below the rear wall or the sides of the porch.
    turned(
      m,
      0x80675e,
      [
        [3.19, -1.7],
        [3.22, -0.06],
        [3.26, 0.014],
        [3.24, 0.08],
      ],
      48,
    );
    board(m, espresso, 0, -0.52, 4.59, 2.966, 1.33, 2.915, 0.11);
    const r = (t) => 3.247 + 0.116 * sin(PI * t) - 0.05 * t;
    const skin = [[3.06, 0]];
    for (let i = 0; i < 29; i++) {
      const rad = r(i / 29),
        y = i * 0.258;
      skin.push(
        [rad, y],
        [rad + 0.037, y + 0.026],
        [rad + 0.045, y + 0.062],
        [r((i + 1) / 29), y + 0.251],
      );
    }
    turned(m, houseForm.blue, skin, 72);
    for (const t of [0.089, 0.515, 0.963]) {
      const y = t * 7.49,
        rad = r(t);
      turned(
        m,
        ivory,
        [
          [rad - 0.046, y - 0.139],
          [rad + 0.071, y - 0.121],
          [rad + 0.121, y - 0.036],
          [rad + 0.123, y + 0.058],
          [rad + 0.076, y + 0.104],
          [rad - 0.019, y + 0.126],
        ],
        72,
      );
    }
    for (let j = 0; j < houseForm.bays; j++) {
      const f = at(m, 0, 0, 0, houseForm.bay(j));
      if (j !== 0) sash(at(f, 0, 1.692, 3.492));
      sash(at(f, 0, 4.698, 3.431));
    }
    porch(m);
    const roof = at(m, 0, houseForm.eaves, 0);
    bonnet(roof);
    gallery(roof);
    finish(cottageShell);
  }
  function lighthouse() {
    const { y, doorRadius } = beaconSite;
    const base = at(plain, 0, y - beaconSite.floor, 0);
    const red = 0xd33c38;
    const radius = (y) => 1.311 + 1.064 * Math.pow(max(0, 1 - y / 11.2), 2.1);
    turned(
      base,
      0x6a6271,
      [
        [2.61, -0.95],
        [2.62, 0.31],
        [2.55, 0.41],
        [2.45, 0.47],
        [2.24, 0.51],
      ],
      42,
    );
    finish(beaconShell.foundation);
    for (let j = 0; j < 5; j++) {
      const profile = [];
      for (let k = 0; k <= 6; k++) {
        const y = (j + k / 6) * 2.12;
        profile.push([radius(y) + 0.026 * sin((PI * k) / 6), y]);
      }
      turned(base, j % 2 ? red : ivory, profile, 42);
    }
    for (let i = 0; i < 5; i++) {
      const f = at(base, 0, 0, 0, beaconSite.yaw + (tau * i) / 5);
      for (const y of [1.341, 5.306, 9.474]) {
        if (i === 0 && y === 1.341) continue;
        const port = at(f, 0, y, radius(y), 0, -0.179 * (1 - y / 11));
        turned(
          at(port, 0, 0, 0, 0, PI / 2),
          ink,
          [
            [0.542, -0.186],
            [0.535, 0.05],
            [0.45, 0.12],
            [0, 0.129],
          ],
          20,
        );
        porthole(at(port, 0, 0, 0.142), 0.37, gold);
      }
    }
    // A brass-rimmed porthole lights the painted plank door. Recess
    // the jamb and its arched hood far enough to meet the tapered wall.
    const facing = at(base, 0, 0, 0, beaconSite.yaw);
    const door = at(facing, 0, beaconSite.floor - y, doorRadius);
    // A small sill and a lower step emerge on a downhill approach.
    board(door, 0x897278, 0, -0.108, 0.047, 1.67, 0.192, 0.443, 0.045);
    board(door, 0x75616a, 0, -0.336, 0.138, 1.81, 0.305, 0.657, 0.049);
    const r = 0.76,
      h = 1.27;
    for (const side of [-1, 1]) {
      board(
        door,
        ink,
        side * 0.81,
        h * 0.5,
        -0.43,
        0.23,
        h + 0.09,
        0.94,
        0.041,
      );
      const bracket = at(base, 0, 1.42, 0, beaconSite.yaw + side * 0.66);
      board(bracket, ink, 0, -0.077, 2.25, 0.397, 0.154, 0.84, 0.062);
      oval(bracket, gold, 0, -0.141, 2.249, 0.121, 0.18, 0.251);
      acornLamp(at(bracket, 0, 0, 2.455));
    }
    const hood = new T.Shape();
    hood.absarc(0, h, 0.925, 0, PI, false);
    hood.absarc(0, h, 0.713, PI, 0, true);
    hood.closePath();
    put(
      door,
      new T.ExtrudeGeometry(hood, {
        depth: 0.91,
        curveSegments: 18,
        bevelEnabled: false,
      }),
      ink,
      0,
      0,
      -0.87,
    );
    arch(door, ink, r + 0.02, h, -0.14);
    for (let i = -4; i <= 4; i++) {
      const px = i * 0.162;
      const top = h + Math.sqrt(r * r - px * px);
      board(
        door,
        i % 2 ? 0x368784 : 0x439590,
        px,
        top * 0.5,
        -0.043,
        0.162,
        top,
        0.09,
        0.024,
      );
    }
    frame(door, ivory, r + 0.04, h, 0.019, 0.106);
    frame(door, gold, r - 0.038, h, 0.063, 0.029);
    const glass = at(door, 0, 1.39, 0.072);
    oval(glass, ink, 0, 0, -0.052, 0.389, 0.389, 0.056);
    porthole(glass, 0.263, gold);
    oval(door, ink, 0.51, 0.73, 0.027, 0.077, 0.161, 0.044);
    oval(door, custard, 0.51, 0.753, 0.119, 0.09, 0.09, 0.092);
    for (const height of [0.33, 1.055]) {
      board(door, ink, -0.587, height, 0.029, 0.299, 0.081, 0.064, 0.029);
      oval(door, gold, -0.491, height, 0.063, 0.029, 0.029, 0.019);
    }
    board(door, 0xa88e80, 0, -0.024, 0.057, 1.99, 0.1, 0.497, 0.046);
    finish(beaconShell.walls);
    turned(
      base,
      ink,
      [
        [1.27, 10.179],
        [1.488, 10.26],
        [1.93, 10.56],
        [2.786, 10.797],
        [2.94, 10.949],
        [2.84, 11.115],
        [0, 11.142],
      ],
      40,
    );
    turned(
      base,
      red,
      [
        [2.821, 10.881],
        [2.96, 10.944],
        [2.924, 11.061],
        [2.8, 11.126],
      ],
      40,
    );
    const lamp = at(base, 0, 12.436, 0);
    for (let i = 0; i < 20; i++) {
      const f = at(lamp, 0, 0, 0, (tau * i) / 20);
      turned(
        at(f, 0, 0, 2.76),
        ink,
        [
          [0.066, -1.378],
          [0.064, -0.583],
          [0.09, -0.477],
        ],
        8,
      );
    }
    for (let y of [-0.979, -0.548])
      put(
        at(lamp, 0, y, 0, 0, PI / 2),
        new T.TorusGeometry(2.76, 0.066, 7, 48),
        ink,
      );
    finish(beaconShell.rail);
    for (let i = 0; i < 14; i++) {
      const f = at(lamp, 0, 0, 0, (tau * i) / 14);
      turned(
        at(f, 0, 0, 1.218),
        ink,
        [
          [0.102, -1.339],
          [0.089, 1.196],
        ],
        8,
      );
    }
    turned(
      lamp,
      ink,
      [
        [1.306, -1.363],
        [1.414, -1.001],
        [1.206, -0.819],
        [0, -0.811],
      ],
      40,
    );
    turned(
      lamp,
      beacon,
      [
        [1.148, -0.913],
        [1.134, 0.868],
      ],
      36,
    );
    turned(
      lamp,
      ink,
      [
        [0, 0.841],
        [1.179, 0.855],
        [1.633, 0.931],
        [1.681, 1.123],
        [1.579, 1.166],
      ],
      36,
    );
    turned(
      lamp,
      red,
      [
        [1.61, 1.058],
        [1.671, 1.183],
        [1.613, 1.291],
        [1.406, 1.335],
        [0.979, 1.793],
        [0.377, 2.067],
        [0.119, 2.293],
        [0.056, 2.835],
        [0, 2.9],
      ],
      44,
    );
    oval(lamp, custard, 0, 2.296, 0, 0.181, 0.211, 0.181);
    finish(beaconShell.lantern);
    // Only the moving light stays out of the static bake.
    const shaft = new T.CylinderGeometry(3.35, 0.8, 31, 32, 1, true)
      .rotateZ(PI / 2)
      .translate(-15.5, 0, 0);
    const beam = new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { night: darkness },
      vertexShader: `varying vec3 n; varying float reach;
       void main(){n=normalMatrix*normal;reach=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float night;varying vec3 n;varying float reach;
       void main(){gl_FragColor=vec4(1.,.68,.32,.184*night*pow(1.-clamp(reach,0.,1.),1.6)*abs(n.z));}`,
    });
    const cast = mesh(
      towerShell,
      shaft,
      beam,
      0,
      y + 12.436 - beaconSite.floor,
      0,
    );
    cast.castShadow = false;
    return cast;
  }
  // Painted windmills mark the three outer pastures. Keep the moving
  // sails in local space so the hub, cloth and ribs share a single pivot.
  function windmill(x, z, yaw, roof, plaster, plot) {
    const first = scene.children.length;
    const y = ground(x, z);
    const m = at(plain, x, y, z, yaw);
    if (plot) {
      plot.blocks = [[x, z, 2.77, y + 10]];
      lowObstacles.push(...plot.blocks);
    } else {
      obstacles.push([x, z, 2.77]);
      pool(x, z, 4.35, 0.8);
    }
    turned(
      m,
      plaster,
      [
        [2.28, -0.48],
        [2.43, 0.14],
        [2.31, 0.61],
        [2.11, 2.8],
        [1.84, 4.9],
        [1.74, 7.56],
        [0, 7.58],
      ],
      44,
    );
    turned(
      m,
      espresso,
      [
        [2.46, -0.3],
        [2.49, 0.22],
        [2.41, 0.4],
        [2.32, 0.48],
      ],
      44,
    );
    for (const [h, r, c] of [
      [0.46, 2.39, custard],
      [3.3, 2.16, oak],
      [3.51, 2.11, ivory],
      [6.76, 1.96, espresso],
      [6.99, 2.04, custard],
    ]) {
      turned(
        m,
        c,
        [
          [r - 0.25, h - 0.085],
          [r - 0.02, h - 0.075],
          [r, h],
          [r - 0.025, h + 0.075],
          [r - 0.28, h + 0.095],
        ],
        44,
      );
    }
    turned(
      m,
      roof,
      [
        [0, 7.08],
        [2.37, 7.08],
        [2.49, 7.18],
        [2.52, 7.32],
        [2.37, 7.48],
        [2.1, 7.55],
        [1.86, 8.05],
        [1.5, 8.76],
        [1, 9.21],
        [0.35, 9.46],
        [0.14, 9.81],
        [0, 9.85],
      ],
      52,
    );
    oval(m, gold, 0, 9.92, 0, 0.24, 0.31, 0.24);
    for (let i = 0; i < 20; i++) {
      const seam = at(m, 0, 0, 0, (i * tau) / 20);
      piping(
        seam,
        roof,
        [
          [0, 9.44, 0.36],
          [0, 9.18, 1.07],
          [0, 8.71, 1.54],
          [0, 8.02, 1.9],
          [0, 7.56, 2.11],
        ],
        0.045,
        11,
        5,
      );
      oval(seam, ivory, 0, 7.07, 2.24, 0.39, 0.128, 0.16);
    }
    const door = at(m, 0, 0.15, 2.4, 0, -0.091);
    arch(door, ink, 0.94, 1.82, -0.075);
    arch(door, roof, 0.79, 1.82, 0.01);
    frame(door, ivory, 0.87, 1.82, 0.07, 0.124);
    frame(door, gold, 0.735, 1.82, 0.114, 0.033);
    oval(door, gold, 0.46, 0.91, 0.118, 0.083, 0.086, 0.084);
    porthole(at(door, 0, 1.8, 0.12), 0.327);
    board(m, oak, 0, 0.095, 2.42, 2.24, 0.24, 0.82, 0.106);
    for (let i = 1; i < 6; i++) {
      const wall = at(m, 0, 0, 0, (i * tau) / 6);
      sash(at(wall, 0, 1.13, 2.36, 0, -0.108));
    }
    for (let i = 0; i < 6; i++) {
      const wall = at(m, 0, 0, 0, ((i + 0.5) * tau) / 6);
      porthole(at(wall, 0, 5.25, 1.92, 0, -0.055), 0.46);
    }
    for (const sign of [-1, 1]) {
      const light = at(m, 1.41 * sign, 0, 2.34);
      turned(light, oak, [
        [0.146, -0.18],
        [0.16, 0.11],
        [0.099, 0.28],
        [0.09, 1.2],
        [0.16, 1.25],
        [0.16, 1.32],
      ]);
      acornLamp(at(light, 0, 1.31, 0));
    }
    finish();

    const start = scene.children.length;
    for (let i = 0; i < 4; i++) {
      const arm = at(plain, 0, 0, 0, 0, 0, (i * PI) / 2);
      board(arm, espresso, 0.04, 2.07, 0, 0.172, 4.69, 0.184, 0.078);
      board(arm, oak, 0.04, 2.13, 0.089, 0.092, 4.49, 0.047, 0.021);
      board(arm, oak, -0.89, 2.85, 0, 0.081, 3.06, 0.094, 0.035);
      for (let j = 0; j < 7; j++) {
        const h = 1.48 + 0.447 * j;
        board(
          arm,
          j === 6 ? custard : ivory,
          -0.422,
          h,
          -0.052,
          0.88,
          0.455,
          0.079,
          0.038,
        );
        board(arm, oak, -0.417, h + 0.196, 0.007, 1.02, 0.051, 0.097, 0.022);
        oval(arm, gold, 0.047, h + 0.19, 0.12, 0.038, 0.038, 0.025);
      }
    }
    oval(plain, espresso, 0, 0, -0.56, 0.316, 0.316, 0.94);
    oval(plain, roof, 0, 0, 0.056, 0.473, 0.473, 0.285);
    oval(plain, custard, 0, 0, 0.274, 0.312, 0.312, 0.151);
    oval(plain, gold, 0, 0, 0.423, 0.153, 0.153, 0.085);
    finish();
    const parts = scene.children.slice(start);
    const hub = group();
    hub.position.set(x + sin(yaw) * 2.91, y + 7.82, z + cos(yaw) * 2.91);
    hub.rotation.y = yaw;
    hub.add(...parts);
    rotors.push(hub);
    if (plot) {
      const parts = scene.children.slice(first);
      plot.shell = group();
      plot.shell.add(...parts);
    }
  }

  const firstBridge = scene.children.length;
  bridge();
  // Share the original detailed woodwork and lights across the three crossings.
  for (const part of scene.children.slice(firstBridge)) {
    for (const dx of bridgeOffsets.slice(1)) {
      const copy = part.clone();
      copy.position.x += dx;
      scene.add(copy);
    }
  }
  cottage();
  const beam = lighthouse();
  windmill(...millSites[0], 0.77, 0x297e83, 0xffd692);
  windmill(...millSites[1], 1.16, 0xa14057, 0xffdbcd);
  windmill(...millSites[2], 0.24, 0xcb5540, 0xa6d7dc);
  const mill = atlas.lots.mill;
  windmill(mill[0], mill[1], -0.32, 0xc63849, 0xffd786, mill);
  return beam;
}
