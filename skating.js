// The snow line is local to this spring. Swimming, the seasons and the
// rest of the valley keep their usual rules even in midsummer.
const skating = (() => {
  const { x, y, z, aspect } = icePond;
  const { root, layer, block, groundAt, respond } = story.site(
    "Starlight skating pond",
    x,
    z,
    48,
  );
  const { oval, post, turn, cord, patch } = story;
  root.position.y = y;
  const lights = layer(root, true);
  const milk = 0xfffaff,
    frost = 0xb5dcf2,
    pine = 0x206559,
    mint = 0x539d84,
    spruce = 0x174555,
    timber = 0x974837,
    berry = 0xc13e49,
    gold = 0xf3b754,
    cream = 0xffe6ae,
    honey = 0xffd685;
  // Local seed so the trees and skating marks don't reshuffle the garden.
  let seed = 5384;
  function roll() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function shore(a, d = 0) {
    const r = icePond.radius(a) + d;
    return [r * cos(a), r * sin(a) * aspect];
  }
  function bead(g, c, u, h, v, r) {
    oval(g, c, u, h, v, r, r, r, 8, 5);
  }
  function curve(g, c, r, at, n = 20) {
    cord(
      g,
      c,
      r,
      Array.from({ length: n + 1 }, (_, i) => at(i / n)),
      n,
      6,
    );
  }

  // A low, walkable snow lip with a translucent-looking blue underside.
  patch(root, frost, 152, 2, (u, v) => {
    const [a, b] = shore(u * tau, -0.23 + v * 0.23);
    return [a, -0.014 + v * 0.049, b];
  });
  patch(root, milk, 152, 6, (u, v) => {
    const a = u * tau;
    const [px, pz] = shore(
      a,
      -0.11 + v * (1.55 + 0.29 * sin(13 * a) + 0.13 * sin(8 * a)),
    );
    return [
      px,
      groundAt(px, pz) +
        0.04 -
        0.085 * v +
        sin(PI * v) * (0.08 + 0.045 * cos(11 * a)),
      pz,
    ];
  });
  for (let i = 0; i < 44; i++) {
    const a = (tau * (i + roll() * 0.45)) / 44;
    if (abs(cos(a)) < 0.24 || abs(sin(a)) < 0.12) continue;
    const [u, v] = shore(a, 1 + roll() * 0.92),
      h = groundAt(u, v);
    const r = 0.53 + roll() * 0.65;
    oval(root, milk, u, h - 0.041, v, r, r * 0.35, r * 0.85);
    oval(
      root,
      0xeaf9ff,
      u + 0.57,
      h,
      v - 0.19,
      r * 0.62,
      r * 0.21,
      r * 0.72,
      10,
      6,
    );
    if (i % 3 === 0) {
      for (let j = 0; j < 3; j++) {
        oval(
          root,
          mint,
          u - 0.32 + j * 0.14,
          h + 0.31,
          v,
          0.09,
          0.25,
          0.105,
          8,
          5,
        ).rotation.z = 1 - j;
        bead(
          root,
          berry,
          u - 0.23 + 0.109 * j,
          h + 0.43 + 0.077 * (j % 2),
          v + 0.09,
          0.085,
        );
      }
    }
  }
  // Pillowy boughs with curved hems, staggered all the way around the cove.
  for (let i = 0; i < 22; i++) {
    const a = (tau * (i + 0.2 + roll() * 0.53)) / 22;
    if (abs(cos(a)) < 0.235 || abs(sin(a)) < 0.13) continue;
    const [u, v] = shore(a, 2.1 + roll() * 2.79);
    const h = groundAt(u, v),
      height = 3.1 + roll() * 4.45,
      w = 0.76 + height * 0.11;
    block(u, v, 0.25, h + height);
    post(root, timber, u, h + 0.47, v, 0.245, 1.42, 0.16, 9);
    oval(root, milk, u, h, v, w * 1.14, 0.41, w * 1.21);
    for (let j = 0; j < 3; j++) {
      const r = w * (1 - 0.22 * j),
        size = height * (j === 2 ? 0.344 : 0.43);
      const base = h + height * (0.14 + 0.253 * j);
      const lean = (j - 1) * 0.073 * sin(a * 7);
      // The white cap drapes over the very same bough edge, including
      // the little scallops. The two profiles share a ring of vertices.
      function bough(c, profile) {
        const rows = profile.length - 1;
        patch(root, c, 20, rows, (k, t) => {
          const [width, rise] = profile[Math.round(t * rows)];
          const f = k * tau,
            fold = cos(5 * f + a * 19 + j) + 0.4 * cos(3 * f + j);
          const R = r * width * (1 + 0.086 * fold);
          const drape =
            r * width * width * (0.131 * fold + 0.063 * sin(f - 3 * j));
          return [
            u + lean + R * cos(f),
            base + rise * size - drape,
            v + R * sin(f),
          ];
        });
      }
      bough([pine, 0x337769, mint][j], [
        [0, 0],
        [0.68, 0.008],
        [0.95, 0.045],
        [1, 0.097],
        [0.95, 0.16],
        [0.815, 0.238],
      ]);
      bough(milk, [
        [0.815, 0.238],
        [0.888, 0.224],
        [0.914, 0.286],
        [0.826, 0.364],
        [0.55, 0.564],
        [0.27, 0.9],
        [0.164, 0.979],
        [0, 1.012],
      ]);
    }
  }

  // The open-sided boathouse projects over the ice. Its supports sit
  // outside the skating surface, leaving a clear line through the middle.
  const back = -8.51;
  const canopy = layer(root),
    canopyLights = layer(root, true);
  function lamp(u, h, v, r, frame = root, glow = lights) {
    turn(
      frame,
      spruce,
      u,
      h,
      v,
      [
        [0, -r],
        [r * 0.74, -r],
        [r * 0.91, -r * 0.66],
        [r * 0.7, r * 0.68],
        [r * 1.14, r * 0.7],
        [r * 0.32, r * 1.35],
        [0, r * 1.53],
      ],
      10,
    );
    oval(glow, 0xffe3a1, u, h, v, r * 1.012, r * 1.156, r * 1.012, 12, 8);
    bead(frame, gold, u, h - r * 1.13, v, r * 0.21);
  }
  function star(u, h, v, r, glow = lights) {
    // Faceted, puffed five-point stars with a warm centre.
    for (const s of [-1, 1]) {
      patch(glow, s > 0 ? honey : gold, 10, 1, (i, k) => {
        const a = tau * i,
          w = r * k * (Math.round(10 * i) % 2 ? 0.5 : 1);
        return [u + sin(a) * w, h + cos(a) * w, v + s * 0.32 * r * (1 - k)];
      });
    }
  }
  for (const s of [-1, 1]) {
    for (const v of [-9.03, -10.38]) {
      const u = s * 4.01;
      block(u, v, 0.175, 3.8);
      post(root, timber, u, 1.51, v, 0.19, 3.46, 0.136);
      for (const h of [0.19, 0.52, 2.38, 2.62])
        post(root, gold, u, h, v, 0.227, 0.088);
      post(root, spruce, u, 0.32, v, 0.245, 0.34, 0.229);
      cord(root, timber, 0.147, [
        [u, 1.69, v],
        [u * 0.92, 2.38, v],
        [u * 0.67, 2.93, v],
        [u * 0.49, 3.25, v],
      ]);
    }
    cord(root, timber, 0.148, [
      [4.01 * s, 2.19, -9.03],
      [4.01 * s, 2.68, -7.72],
      [4.01 * s, 3.11, -6.59],
    ]);
  }
  // Swept copper eaves with gold piping, little icicles and a snow quilt.
  const roof = (a, k, h = 0) => [
    4.94 * k * cos(a),
    3.12 + h + 2.52 * (1 - k) ** 1.88 + 0.106 * k ** 5 * cos(a * 14),
    back + 3.68 * k * sin(a),
  ];
  patch(canopy, spruce, 112, 12, (u, v) => roof(u * tau, v, -0.23));
  patch(canopy, 0x258488, 112, 2, (u, v) => roof(u * tau, 1, -v * 0.28));
  patch(canopy, milk, 112, 14, (u, v) => roof(u * tau, v, 0.18 * (1 - v)));
  for (const [color, r, h] of [
    [timber, 0.147, -0.29],
    [gold, 0.064, -0.155],
    [milk, 0.142, 0.03],
  ]) {
    curve(canopy, color, r, (u) => roof(u * tau, 1, h), 112);
  }
  for (let i = 0; i < 56; i++) {
    const [u, h, v] = roof((tau * i) / 56, 1);
    if (i % 4 === 0) {
      cord(
        canopy,
        gold,
        0.021,
        [
          [u, h - 0.3, v],
          [u, h - 0.6, v],
        ],
        2,
        4,
      );
      lamp(u, h - 0.799, v, 0.163, canopy, canopyLights);
    } else {
      const d = 0.075 + roll() * 0.187;
      oval(canopy, milk, u, h - d * 0.43, v, 0.139, d, 0.143, 8, 5);
    }
  }
  turn(
    canopy,
    gold,
    0,
    5.63,
    back,
    [
      [0.44, 0],
      [0.293, 0.25],
      [0.084, 0.33],
      [0.053, 0.64],
    ],
    18,
  );
  star(0, 6.53, back, 0.57, canopyLights);
  // A snowflake like a piece of white lace hangs under the eaves.
  const snowflake = group(canopyLights);
  snowflake.position.set(0, 2.68, -4.72);
  for (let i = 0; i < 6; i++) {
    const ray = group(snowflake);
    ray.rotation.z = (i * tau) / 6;
    post(ray, cream, 0, 0.29, 0, 0.031, 0.58, 0.031, 6);
    for (const s of [-1, 1])
      cord(
        ray,
        honey,
        0.027,
        [
          [0, 0.295, 0],
          [s * 0.174, 0.459, 0],
        ],
        2,
        5,
      );
    bead(ray, honey, 0, 0.61, 0, 0.057);
  }
  bead(canopyLights, 0xfff2d6, 0, 2.68, -4.72, 0.13);
  // Overhead festoons leave gaps for the entrances on all four sides.
  const posts = [];
  for (let i = 0; i < 8; i++) {
    const a = (tau * (i + 0.5)) / 8;
    const [u, v] = shore(a, 0.84);
    if (v < -6) {
      posts.push([Math.sign(u) * 4.01, 3.12, -9.03]);
      continue;
    }
    block(u, v, 0.127, 3.97);
    post(root, spruce, u, 1.81, v, 0.099, 3.88, 0.061, 10);
    for (const h of [0.26, 0.74, 3.31, 3.56])
      post(root, gold, u, h, v, 0.135, 0.113, 0.13, 10);
    lamp(u, 3.975, v, 0.297);
    oval(root, milk, u, 4.29, v, 0.335, 0.151, 0.335);
    posts.push([u, 3.57, v]);
  }
  function garland(start, end, sag, n) {
    const point = (t) => [
      start[0] + (end[0] - start[0]) * t,
      start[1] + (end[1] - start[1]) * t - 4 * t * (1 - t) * sag,
      start[2] + (end[2] - start[2]) * t,
    ];
    curve(root, spruce, 0.017, point);
    for (let i = 1; i < n; i++) {
      const [u, h, v] = point(i / n);
      const r = i % 2 ? 0.079 : 0.059;
      if (i % 6 === 0) {
        post(root, gold, u, h - 0.113, v, 0.013, 0.226, 0.013, 5);
        star(u, h - 0.33, v, 0.174);
      } else {
        oval(
          lights,
          [0xffb49a, 0xffe6a8, 0xfff4d0, 0xffe2a0][i % 4],
          u,
          h - r,
          v,
          r,
          r * 1.257,
          r,
          7,
          5,
        );
      }
    }
  }
  for (let i = 0; i < 8; i++)
    if (i !== 5) garland(posts[i], posts[(i + 1) % 8], 0.57, 12);
  for (const [a, b] of [
    [4, 7],
    [3, 0],
  ])
    garland(posts[a], posts[b], 0.72, 36);

  // The snow hare marks the way in from the trail.
  function hare(u, v, scale) {
    const g = group(root);
    g.position.set(u, groundAt(u, v) + 0.04, v);
    g.rotation.y = -0.52;
    g.scale.setScalar(scale);
    block(u, v, 0.31 * scale, 1.86 * scale);
    oval(g, milk, 0, 0.39, 0, 0.434, 0.51, 0.421);
    oval(g, milk, 0, 0.979, 0.046, 0.413, 0.387, 0.384);
    for (const s of [-1, 1]) {
      const ear = group(g);
      ear.position.set(s * 0.154, 1.185, 0);
      ear.rotation.z = -s * 0.23;
      oval(ear, milk, 0, 0.249, 0, 0.124, 0.361, 0.132);
      oval(ear, 0xffb4bc, 0, 0.259, 0.084, 0.071, 0.252, 0.059);
      bead(g, spruce, s * 0.16, 1.039, 0.386, 0.044);
      oval(g, 0xffb1b1, s * 0.237, 0.948, 0.356, 0.084, 0.051, 0.034);
      oval(g, milk, s * 0.354, 0.492, 0.17, 0.136, 0.189, 0.143);
      oval(g, milk, s * 0.206, 0.096, 0.246, 0.184, 0.114, 0.247);
    }
    bead(g, berry, 0, 0.961, 0.432, 0.058);
    for (const h of [0.738, 0.668])
      oval(g, berry, 0, h, 0, 0.425, 0.092, 0.412);
    cord(g, berry, 0.082, [
      [-0.167, 0.736, 0.366],
      [-0.12, 0.514, 0.449],
      [-0.248, 0.251, 0.4],
    ]);
    bead(g, cream, -0.247, 0.246, 0.411, 0.109);
  }
  hare(5.9, -7.95, 1.17);
  hare(6.88, -7.72, 0.76);

  function mark() {
    const side = hosting ? -1 : 1;
    for (let i = 0; i < 12; i++) {
      const px =
        x + side * (i % 2 ? -1 : 1) * (0.6 + 1.15 * (Math.floor(i / 2) % 3));
      const pz = z + 1.83 + Math.floor(i / 6) * 1.12;
      if (
        valid(px, pz) &&
        ![...guests.values()].some(
          ({ state: s }) => s && !s.h?.room && hypot(s.x - px, s.z - pz) < 0.92,
        )
      )
        return { x: px, z: pz };
    }
    return { x, z };
  }
  // Paint frozen air bubbles, loose figure eights and a cut-paper snow
  // crystal once, when someone first sees the pond.
  function etching() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const c = canvas.getContext("2d");
    c.translate(512, 512);
    const color = c.createRadialGradient(0, 0, 15, 0, 0, 501);
    color.addColorStop(0, "#96dce5");
    color.addColorStop(0.52, "#83c8e1");
    color.addColorStop(0.88, "#6eadd2");
    color.addColorStop(1, "#b8e4ef");
    c.fillStyle = color;
    c.fillRect(-512, -512, 1024, 1024);
    c.lineCap = "round";
    for (let i = 0; i < 164; i++) {
      const a = roll() * tau,
        r = roll() ** 0.48 * 494,
        start = roll() * tau;
      c.save();
      c.translate(r * cos(a), r * sin(a));
      c.rotate(roll() * tau);
      c.strokeStyle = i % 4 ? "#edffff45" : "#488bb235";
      c.lineWidth = roll() * 1.14 + 0.38;
      const w = roll() * 134 + 36,
        h = roll() * 57 + 31;
      for (const inset of [0, 2.4]) {
        c.beginPath();
        c.ellipse(
          0,
          0,
          w + inset,
          h + inset,
          0,
          start,
          start + 0.41 + roll() * 3.32,
        );
        c.stroke();
      }
      c.fillStyle = "#e1ffff75";
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.arc(roll() * 20, roll() * 23, 0.65 + roll() * 2.32, 0, tau);
        c.fill();
      }
      c.restore();
    }
    function crystal(u, v, r) {
      c.save();
      c.translate(u, v);
      c.scale(r, r / aspect);
      c.strokeStyle = "#edffff93";
      c.lineWidth = 0.034;
      for (let i = 0; i < 6; i++) {
        c.rotate(PI / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, 0.99);
        for (const s of [-1, 1]) {
          c.moveTo(0, 0.53);
          c.lineTo(s * 0.244, 0.763);
          c.moveTo(0, 0.726);
          c.lineTo(s * 0.114, 0.838);
          c.moveTo(0, 0.44);
          c.lineTo(s * 0.138, 0.238);
        }
        c.stroke();
      }
      c.restore();
    }
    crystal(0, 0, 95);
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * tau;
      crystal(cos(a) * 415, sin(a) * 415, 11 + roll() * 19);
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.flipY = false;
    map.anisotropy = 2;
    return map;
  }

  function freeze() {
    const vertices = [0, 0, 0],
      uv = [0.5, 0.5],
      triangles = [];
    for (let i = 0; i < 152; i++) {
      const [u, v] = shore((tau * i) / 152, 0.12);
      vertices.push(u, 0, v);
      uv.push(0.5 + u / 22, 0.5 + v / (22 * aspect));
      triangles.push(0, 1 + ((i + 1) % 152), 1 + i);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(triangles);
    geo.computeVertexNormals();
    const ice = new T.MeshStandardMaterial({
      map: etching(),
      roughness: 0.31,
      metalness: 0.04,
    });
    ice.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        grain: { value: grainMap },
        night: darkness,
        foot1: contact[0],
        foot2: contact[1],
        footfalls,
      });
      // Reflect a soft impression of each skater with a ray against the
      // contact points. No second camera or copy of the scene on phones.
      shader.vertexShader =
        "varying vec3 iceWorld;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\niceWorld=(modelMatrix*vec4(position,1.)).xyz;",
        );
      shader.fragmentShader =
        `
        varying vec3 iceWorld;
        uniform sampler2D grain;
        uniform float night;
        ${contactShader}
        float figure(vec3 foot,vec3 ray,float frost){
          vec3 q=foot-iceWorld;
          if(dot(q,q)>10.) return 0.;
          q.y+=.48;
          float d=clamp(dot(q,ray),0.,3.2);
          vec3 delta=q-d*ray;
          delta.y*=.56;
          return 1.-smoothstep(.085,.38,length(delta)+frost);
        }
      ` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        vec3 ray=normalize(iceWorld-cameraPosition);
        ray.y=abs(ray.y);
        vec2 st=iceWorld.xz;
        float haze=texture2D(grain,st*vec2(.064,.12)).r;
        float fleck=texture2D(grain,st*vec2(.04,.31)).r;
        float rim=1.-ray.y;
        vec3 sky=mix(vec3(.69,.86,1.),vec3(.11,.21,.56),night);
        outgoingLight=mix(outgoingLight*(.675+.69*haze),sky,.047+rim*rim*.31);
        float reflected=max(figure(foot1,ray,(fleck-.5)*.136),figure(foot2,ray,(fleck-.5)*.136));
        outgoingLight+=vec3(1.,.89,.76)*(.21-.14*night)*reflected;
        outgoingLight+=vec3(.12,.25,.29)*smoothstep(.64,.89,fleck);
        outgoingLight+=vec3(.057,.158,.27)*night*diffuseColor.g;
        outgoingLight*=occlusionAt(iceWorld);
        #include <opaque_fragment>`,
        );
    };
    const surface = mesh(root, geo, ice, 0, 0.011, 0);
    surface.castShadow = false;
    surface.name = "Frozen spring";
  }

  // Bounded ring of ribbons shared by all players. Write only on blade
  // contact. A lifted skate, teleport or late packet breaks the line.
  function blades() {
    const count = 240;
    const positions = new T.BufferAttribute(
      new Float32Array(count * 6 * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
    const times = new T.BufferAttribute(
      new Float32Array(count * 6).fill(-10),
      1,
    ).setUsage(T.DynamicDrawUsage);
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", positions);
    geo.setAttribute("born", times);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { time: clockTime, night: darkness },
      vertexShader: `
        attribute float born;
        uniform float time;
        varying float opacity;
        void main(){
          opacity=1.-smoothstep(.18,4.7,time-born);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float night;
        varying float opacity;
        void main(){
          gl_FragColor=vec4(.76,1.,1.,opacity*(.74-.32*night));
          #include <colorspace_fragment>
        }`,
    });
    const tracks = mesh(root, geo, mat, 0, 0.018, 0);
    tracks.frustumCulled = tracks.castShadow = tracks.receiveShadow = false;
    tracks.name = "Blade tracings";
    const history = new WeakMap();
    let next = 0,
      end = -10;
    function trace(p, t) {
      if (!p.skating || !p.root.visible) return;
      for (const sole of p.soles) {
        if (sole.y > y + 0.037 || !icePond.covers(sole.x, sole.z)) {
          history.delete(sole);
          continue;
        }
        const u = sole.x - x,
          v = sole.z - z;
        let old = history.get(sole);
        if (!old) history.set(sole, (old = { u, v, t }));
        const dx = u - old.u,
          dz = v - old.v,
          d = hypot(dx, dz);
        if (d < 0.064 && t - old.t < 0.16) continue;
        if (d >= 0.02 && d < 0.56 && t - old.t < 0.24) {
          const a = (0.012 * dz) / d,
            b = (-0.012 * dx) / d;
          for (let j = 0; j < 6; j++) {
            const start = j === 0 || j === 1 || j === 3,
              s = j === 0 || j === 2 || j === 4 ? 1 : -1;
            const k = 6 * next + j;
            positions.setXYZ(
              k,
              (start ? old.u : u) + a * s,
              0,
              (start ? old.v : v) + b * s,
            );
            times.setX(k, t);
          }
          next = (next + 1) % count;
          end = t;
        }
        old.u = u;
        old.v = v;
        old.t = t;
      }
    }
    return () => {
      const t = clockTime.value;
      trace(me, t);
      for (const g of guests.values()) if (g.state) trace(g.model, t);
      tracks.visible = t - end < 4.7;
      if (t === end) positions.needsUpdate = times.needsUpdate = true;
    };
  }
  function snow() {
    const geo = new T.BufferGeometry(),
      dots = [];
    for (let i = 0; i < 302; i++) {
      const a = roll() * tau,
        r = roll() ** 0.5 * 12;
      dots.push(r * cos(a), roll() * 7, r * sin(a));
    }
    geo.setAttribute("position", new T.Float32BufferAttribute(dots, 3));
    const mat = new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { time: clockTime },
      vertexShader: `
        uniform float time;
        varying float opacity;
        void main(){
          float t=time+position.x*11.;
          vec3 q=position;
          q.y=mod(q.y-time*(.21+.068*cos(q.z)),7.);
          q.x+=sin(t*.72)*.43;
          q.z+=cos(t*.42)*.36;
          vec4 mv=modelViewMatrix*vec4(q,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((14.+6.*sin(t)) / max(-mv.z,.12),1.6,6.);
          opacity=smoothstep(.15,.83,q.y)*(1.-smoothstep(5.5,7.,q.y))*smoothstep(.6,2.,-mv.z);
        }`,
      fragmentShader: `
        varying float opacity;
        void main(){
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(1.,.992,.98,opacity*(1.-smoothstep(.12,.5,r))*.89);
        }`,
    });
    const dust = new T.Points(geo, mat);
    root.add(dust);
    return dust;
  }
  let trace, flurries;
  respond(() => {
    if (!trace) {
      freeze();
      trace = blades();
      flurries = snow();
    }
    const eye = camera.position,
      p = me.root.position;
    // Cut away just the roof when the line of sight crosses the eaves.
    // Preserve the full silhouette from above while flying or landscaping.
    const f = (y + 2.72 - p.y - 0.52) / (eye.y - p.y - 0.52);
    const hidden =
      !life.mode &&
      !valleyEditor.active &&
      f > 0 &&
      f <= 1 &&
      ((p.x + f * (eye.x - p.x) - x) / 5.32) ** 2 +
        ((p.z + f * (eye.z - p.z) - z - back) / 4.04) ** 2 <
        1;
    canopy.visible = canopyLights.visible = !hidden;
    const close = eye.distanceToSquared(root.position) < 24 ** 2;
    flurries.visible = close;
    if (close) trace();
  });
  return { mark };
})();
