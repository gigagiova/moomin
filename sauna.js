// North-facing birch log sauna on the high bank. The cabin, bench and
// doorway share valley coordinates, so a walk in from the ice needs no load.
const sauna = (() => {
  const { x, y, z } = saunaSite;
  const { root, layer, respond } = story.site("Birch sauna", x, z, 44);
  root.rotation.y = PI;
  root.position.y = y;
  const front = layer(root),
    inside = layer(root),
    glass = layer(root, true),
    fire = layer(root, true);
  const { turn, solid, oval, post, cord, patch } = story;
  const cedar = 0xb5673a,
    honey = 0xdf995e,
    birch = 0xffce88,
    caramel = 0x9b4726,
    dark = 0x6a2e24,
    brass = 0xe7a448,
    cream = 0xffebbd,
    pine = 0x216761,
    mint = 0x79b786,
    rose = 0xb94250,
    coal = 0x373444,
    frost = 0xfffbf4;
  const boards = new Map();
  function board(g, color, u, h, v, w, b, d, r = 0.034) {
    const key = [w, b, d, r].join();
    if (!boards.has(key))
      boards.set(
        key,
        roundedBoard(w, b, d, min(r, w * 0.49, b * 0.49, d * 0.49)),
      );
    return solid(g, boards.get(key), color, u, h, v);
  }
  function ring(g, c, u, h, v, r, l, flat = false) {
    const item = solid(g, new T.TorusGeometry(r, l, 7, 32), c, u, h, v);
    if (flat) item.rotation.x = PI / 2;
    return item;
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
  function berry(g, c, u, h, v, r) {
    oval(g, c, u, h, v, r, r, r, 8, 6);
  }
  // Slim collision footprints also let the chase camera feel the walls.
  function wall(u, v, du, dv) {
    const n = Math.ceil(hypot(du, dv) / 0.31);
    for (let i = 0; i <= n; i++)
      obstacles.push([x - u - (du * i) / n, z - v - (dv * i) / n, 0.294]);
  }
  wall(-2.51, -1.92, 5.02, 0);
  for (const s of [-1, 1]) {
    wall(s * 2.51, -1.92, 0, 3.84);
    wall(s * 0.795, 1.92, s * 1.715, 0);
  }
  function block(u, v, r, h) {
    lowObstacles.push([x - u, z - v, r, y + h]);
  }
  for (let i = -4; i <= 4; i++) block(0.315 * i, -1.37, 0.398, 0.51);
  block(-1.813, -0.295, 0.507, 1.12);
  block(-1.352, 0.36, 0.27, 0.54);
  block(1.955, -1.143, 0.34, 0.92);

  // The door stays open. The foreground wall and snowy roof lift away
  // together as the walker crosses the sill.
  const log = [0xc47743, 0xc9793d, 0xbc6c38, 0xce7e46];
  board(root, dark, 0, -0.071, 0.08, 5.32, 0.164, 4.78);
  for (let i = -9; i <= 9; i++)
    board(
      root,
      [0xd68d55, 0xe29d5e, 0xd78e50][(i + 9) % 3],
      i * 0.277,
      0.009,
      0.1,
      0.274,
      0.072,
      4.72,
      0.012,
    );
  for (let i = 0; i < 10; i++) {
    const h = 0.137 + i * 0.26;
    board(root, log[i % 4], 0, h, -1.92, 5.31, 0.268, 0.27, 0.065);
    for (const s of [-1, 1]) {
      board(root, log[(i + 2) % 4], 2.51 * s, h, 0, 0.244, 0.268, 4.14, 0.061);
      board(front, log[i % 4], 1.661 * s, h, 1.92, 1.984, 0.268, 0.277, 0.057);
    }
  }
  for (const s of [-1, 1]) {
    board(root, dark, s * 2.32, 1.298, -1.754, 0.16, 2.58, 0.158);
    board(front, pine, s * 2.53, 1.258, 2.024, 0.25, 2.57, 0.204, 0.065);
    board(front, pine, s * 0.724, 1.013, 2.02, 0.207, 2.04, 0.269, 0.06);
    board(front, cream, s * 0.627, 1.005, 2.103, 0.044, 2.01, 0.117);
    board(front, brass, s * 0.722, 0.196, 2.04, 0.226, 0.099, 0.281);
  }
  board(front, caramel, 0, 2.19, 1.92, 1.45, 0.79, 0.272);
  curve(front, pine, 0.118, (t) => [
    0.723 * cos(t * PI),
    1.766 + 0.41 * sin(t * PI),
    2.041,
  ]);
  curve(front, cream, 0.031, (t) => [
    0.617 * cos(t * PI),
    1.755 + 0.319 * sin(t * PI),
    2.119,
  ]);
  // Rounded portholes, segmented panes, brass nails and painted casings.
  function windowAt(g, lamp, u, h, v, r) {
    oval(lamp, 0xffd48c, u, h, v, r, r, 0.068, 26, 12);
    ring(g, pine, u, h, v + 0.03, r, 0.086);
    ring(g, cream, u, h, v + 0.082, r - 0.034, 0.029);
    board(g, birch, u, h, v + 0.085, 0.047, 2 * r, 0.053);
    board(g, birch, u, h, v + 0.085, 2 * r, 0.047, 0.053);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * tau;
      berry(
        g,
        brass,
        u + (r + 0.031) * cos(a),
        h + (r + 0.031) * sin(a),
        v + 0.105,
        0.021,
      );
    }
  }
  for (const s of [-1, 1]) {
    windowAt(front, glass, 1.635 * s, 1.31, 2.071, 0.484);
    board(front, pine, 1.635 * s, 0.77, 2.158, 1.31, 0.106, 0.327);
    oval(front, frost, 1.667 * s, 0.834, 2.22, 0.648, 0.075, 0.151);
  }
  windowAt(inside, fire, 0, 1.889, -1.708, 0.424);

  // Curved gingerbread eaves and deep snow. A copper chimney and the
  // carved three wisps above the lintel identify the hut from the ice.
  function roof(u, v) {
    return (
      2.45 +
      1.47 * (1 - u * u) ** 1.05 +
      0.087 * cos(v * tau) +
      0.048 * cos(u * 18)
    );
  }
  for (const [color, h] of [
    [dark, -0.23],
    [0xb84939, -0.14],
    [frost, 0.04],
  ]) {
    patch(front, color, 48, 14, (s, v) => {
      const u = 2 * s - 1;
      return [u * 3.017, roof(u, v) + h, 5.1 * v - 2.502];
    });
  }
  for (const s of [-1, 1]) {
    const v = s > 0 ? 1 : 0;
    patch(front, caramel, 44, 2, (a, k) => {
      const b = 2 * a - 1;
      return [2.67 * b, 2.515 + (roof(b * 0.885, v) - 2.515) * k, 1.958 * s];
    });
    curve(
      front,
      dark,
      0.163,
      (t) => [3.015 * (2 * t - 1), roof(2 * t - 1, v) - 0.175, v * 5.1 - 2.502],
      48,
    );
    curve(
      front,
      cream,
      0.039,
      (t) => [3.018 * (2 * t - 1), roof(2 * t - 1, v) - 0.19, v * 5.25 - 2.57],
      48,
    );
    curve(
      front,
      frost,
      0.141,
      (t) => [3.015 * (2 * t - 1), roof(2 * t - 1, v) + 0.014, v * 5.1 - 2.502],
      48,
    );
    curve(
      front,
      dark,
      0.164,
      (t) => [s * 3.007, roof(s, t) - 0.14, t * 5.1 - 2.502],
      20,
    );
    curve(
      front,
      frost,
      0.169,
      (t) => [s * 3.016, roof(s, t) + 0.037, t * 5.1 - 2.502],
      20,
    );
  }
  for (let i = -12; i <= 12; i++) {
    const u = i / 12;
    oval(
      front,
      frost,
      u * 3,
      roof(u, 1) - 0.033,
      2.626,
      0.19,
      0.119 + 0.081 * cos(i * 4.83),
      0.139,
      9,
      6,
    );
  }
  board(front, caramel, -1.79, 3.604, -0.85, 0.523, 1.65, 0.549, 0.081);
  for (let j = 0; j < 3; j++)
    board(front, dark, -1.79, 3.973 + j * 0.183, -0.85, 0.556, 0.05, 0.596);
  board(front, pine, -1.79, 4.45, -0.85, 0.703, 0.152, 0.713);
  oval(front, frost, -1.79, 4.553, -0.85, 0.441, 0.112, 0.421);
  board(front, pine, 0, 2.834, 2.101, 1.495, 1.079, 0.201, 0.097);
  curve(front, brass, 0.028, (t) => [
    0.85 * cos(t * PI),
    2.92 + 0.485 * sin(t * PI),
    2.198,
  ]);
  for (let i = -1; i <= 1; i++)
    curve(
      glass,
      cream,
      0.036,
      (t) => [
        0.242 * i + 0.051 * sin(6.6 * t),
        2.711 + t * (0.46 - 0.082 * abs(i)),
        2.232,
      ],
      11,
    );
  curve(glass, cream, 0.041, (t) => [
    0.461 * (2 * t - 1),
    2.64 - 0.108 * sin(t * PI),
    2.231,
  ]);

  function lantern(g, lamp, u, h, v, r) {
    post(g, dark, u, h + r * 1.41, v, r * 0.095, 0.28);
    oval(lamp, 0xffdb89, u, h, v, r, r * 1.22, r);
    for (const s of [-1, 1]) {
      post(g, brass, u, h + r * s * 1.054, v, r * 0.841, 0.06);
      board(g, pine, u + s * r * 0.835, h, v, 0.032, 2.079 * r, 0.042);
    }
    berry(g, brass, u, h - r * 1.394, v, 0.045);
  }
  for (const s of [-1, 1]) {
    lantern(front, glass, 0.991 * s, 2.119, 2.246, 0.147);
    board(front, dark, 0.985 * s, 2.42, 2.178, 0.111, 0.113, 0.355);
    const line = (t) => [
      s * (0.66 + t * 2.16),
      3.3 - t * 1.071 - 0.347 * sin(t * PI),
      2.453,
    ];
    curve(front, pine, 0.015, line);
    for (let i = 1; i < 10; i++) {
      const [u, h, v] = line(i / 10);
      berry(glass, i % 2 ? 0xffdc85 : 0xfff0cc, u, h - 0.052, v, 0.064);
    }
    oval(root, frost, s * 2.447, 0.013, 2.206, 0.829, 0.258, 0.566);
    oval(root, frost, s * 1.862, 0.015, 2.524, 0.663, 0.132, 0.438);
  }
  // An upright birch whisk, leaves tied around a little bundle of stems.
  function whisk(g, u, h, v, size, tilt) {
    const b = group(g);
    b.position.set(u, h, v);
    b.scale.setScalar(size);
    b.rotation.z = tilt;
    post(b, caramel, 0, 0.21, 0, 0.033, 0.48);
    for (let i = -2; i <= 2; i++) {
      const bough = group(b);
      bough.rotation.z = i * 0.184;
      bough.position.y = 0.19;
      post(bough, cedar, 0, 0.301, 0, 0.013, 0.611, 0.007, 6);
      for (let j = 0; j < 5; j++) {
        const s = j % 2 ? 1 : -1;
        oval(
          bough,
          [0x75a351, pine, mint][(i + j + 3) % 3],
          0.046 * s,
          0.254 + j * 0.094 - 0.041 * abs(i),
          i * 0.028,
          0.072,
          0.112,
          0.04,
          8,
          5,
        ).rotation.z = -s * 0.74;
      }
    }
    post(b, rose, 0, 0.245, 0, 0.073, 0.104);
    post(b, cream, 0, 0.246, 0, 0.076, 0.024);
  }
  whisk(front, 1.14, 0.058, 2.355, 1.08, -0.391);
  for (let i = 0; i < 5; i++) {
    const u = -1.52 + (i % 3) * 0.27 + (i >= 3 ? 0.12 : 0),
      h = i >= 3 ? 0.427 : 0.183;
    post(front, dark, u, h, 2.239, 0.148, 0.503).rotation.x = PI / 2;
    oval(front, honey, u, h, 2.493, 0.119, 0.119, 0.016);
    ring(front, cedar, u, h, 2.511, 0.064, 0.01);
  }

  // Two woven pads on the raised cedar bench, with a clear central aisle.
  for (const s of [-1, 1]) {
    board(inside, caramel, s * 1.24, 0.219, -1.313, 0.139, 0.46, 0.761);
    board(inside, dark, s * 1.01, 0.205, -1.485, 0.122, 0.393, 0.542);
    board(inside, caramel, s * 1.26, 0.962, -1.706, 0.119, 1.096, 0.091);
  }
  for (let i = 0; i < 3; i++) {
    board(
      inside,
      i === 1 ? honey : birch,
      0,
      0.431,
      -1.594 + 0.266 * i,
      2.977,
      0.131,
      0.257,
      0.043,
    );
    board(
      inside,
      i === 1 ? honey : birch,
      0,
      0.764 + i * 0.223,
      -1.586,
      2.88,
      0.205,
      0.105,
      0.034,
    );
  }
  for (const s of [-1, 1]) {
    board(
      inside,
      s < 0 ? pine : rose,
      s * 0.506,
      0.517,
      -1.249,
      0.949,
      0.083,
      0.638,
      0.049,
    );
    for (const j of [0, 1])
      board(
        inside,
        cream,
        s * (0.82 + j * 0.053),
        0.524,
        -1.249,
        0.021,
        0.085,
        0.639,
      );
  }
  for (let j = 0; j < 5; j++)
    board(
      inside,
      [0x7d3e2a, 0xffdb8f, 0x469288, 0xffe6aa, 0x2d746c][j],
      0,
      0.054 + j * 0.004,
      0.416,
      2.036 - 0.118 * j,
      0.013,
      1.232 - 0.092 * j,
      0.005,
    );
  for (let i = -6; i <= 6; i++)
    for (const s of [-1, 1])
      board(
        inside,
        cream,
        s * 1.056,
        0.064,
        0.411 + i * 0.084,
        0.103,
        0.022,
        0.026,
      );
  for (let j = 0; j < 2; j++) {
    const v = -1.693;
    lantern(inside, fire, j === 0 ? -1.305 : 1.305, 1.963, v + 0.219, 0.181);
    board(
      inside,
      dark,
      j === 0 ? -1.305 : 1.305,
      2.299,
      v + 0.12,
      0.103,
      0.091,
      0.372,
    );
  }
  board(inside, dark, 0, 2.522, -1.682, 4.87, 0.209, 0.203);
  // A coopered wooden tub with two hoops and vertical staves.
  function tub(g, u, h, v, r) {
    const t = group(g);
    t.position.set(u, h, v);
    t.scale.setScalar(r);
    post(t, caramel, 0, 0.56, 0, 0.903, 1.124, 0.976, 20);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * tau;
      board(
        t,
        i % 2 ? honey : cedar,
        0.933 * sin(a),
        0.621,
        0.933 * cos(a),
        0.351,
        1.232,
        0.113,
      ).rotation.y = a;
    }
    for (const level of [0.226, 0.978])
      ring(t, coal, 0, level, 0, 0.984, 0.052, true);
    return t;
  }
  tub(inside, 1.916, 0.064, -1.163, 0.389);
  board(inside, birch, 1.916, 0.56, -1.163, 0.76, 0.084, 0.68);
  for (let i = 0; i < 3; i++) {
    const u = 1.872 + (i % 2) * 0.062;
    board(
      inside,
      i % 2 ? 0x9acbc1 : cream,
      u,
      0.653 + 0.114 * i,
      -1.163,
      0.668,
      0.111,
      0.46,
      0.07,
    );
    board(
      inside,
      i % 2 ? pine : rose,
      u + 0.17,
      0.656 + 0.114 * i,
      -1.163,
      0.036,
      0.112,
      0.465,
    );
  }
  whisk(inside, 1.76, 1.141, -1.566, 1.094, -0.344);
  board(inside, dark, 1.907, 1.17, -1.677, 0.704, 0.14, 0.125);
  for (let i = 0; i < 3; i++)
    berry(inside, brass, 1.684 + i * 0.216, 1.173, -1.584, 0.052);

  // Iron stove, hot river stones, copper bands, water pail and ladle.
  const stove = group(inside);
  stove.position.set(-1.813, 0.048, -0.295);
  post(stove, coal, 0, 0.386, 0, 0.421, 0.772, 0.448, 24);
  post(stove, coal, 0, 1.662, -0.23, 0.109, 1.962, 0.099);
  for (const h of [1.476, 2.379]) post(stove, brass, 0, h, -0.23, 0.119, 0.053);
  for (const h of [0.08, 0.632, 0.776])
    ring(stove, brass, 0, h, 0, 0.443, 0.036, true);
  board(stove, caramel, 0, 0.345, 0.414, 0.586, 0.429, 0.073, 0.034);
  board(fire, 0xff802d, -1.813, 0.392, 0.162, 0.467, 0.319, 0.036);
  for (let j = -1; j <= 1; j++) {
    board(stove, coal, j * 0.132, 0.342, 0.49, 0.031, 0.377, 0.044);
    oval(
      fire,
      0xffda73,
      -1.813 + j * 0.109,
      0.367,
      0.185,
      0.093,
      0.118,
      0.013,
    ).rotation.z = 0.284 * j;
  }
  for (let i = 0; i < 18; i++) {
    const a = 2.4 * i,
      r = 0.365 * Math.sqrt(i / 18);
    oval(
      stove,
      [0x494353, 0x757682, 0x605965, 0x4a4b5a][i % 4],
      r * sin(a),
      0.986 - r * 0.409,
      r * cos(a),
      0.138,
      0.111,
      0.141,
      10,
      7,
    ).rotation.z = sin(i * 7) * 0.341;
  }
  const bucket = tub(inside, -1.352, 0.058, 0.36, 0.261);
  post(bucket, 0x76bdba, 0, 1.165, 0, 0.923, 0.039);
  curve(bucket, coal, 0.048, (t) => [
    cos(PI * t),
    0.994 + 0.979 * sin(PI * t),
    -0.106,
  ]);
  const ladle = layer(root);
  const splash = layer(root, true);
  for (let i = 0; i < 5; i++) {
    oval(
      splash,
      0xace1ee,
      0.021 * sin(i * 3),
      -0.058 * i,
      -0.017 * i,
      0.018,
      0.039,
      0.018,
      7,
      5,
    );
  }
  ladle.position.set(-1.338, 0.365, 0.419);
  oval(ladle, caramel, 0, 0, 0, 0.12, 0.062, 0.105);
  oval(ladle, 0x8edada, 0, 0.046, 0, 0.099, 0.022, 0.09);
  post(ladle, birch, 0.123, 0.175, 0, 0.022, 0.408, 0.037).rotation.z = -0.574;
  // Light through a warm timber ceiling, even at midnight.
  // Extend it toward the cutaway camera so portrait screens never see
  // sky between the top of the frame and the last joist.
  const overhead = layer(root);
  for (let i = 0; i < 17; i++)
    board(
      i < 10 ? inside : overhead,
      i % 2 ? cedar : honey,
      0,
      2.644,
      -1.8 + i * 0.405,
      5.08,
      0.12,
      0.399,
    );
  for (const v of [-1.56, 0.004, 1.52])
    board(inside, caramel, 0, 2.536, v, 4.885, 0.148, 0.205);
  boards.clear();

  // The smoke above the chimney and the steam over the stones share
  // a small set of soft particles. Only one plume is visible at a time.
  function makeMist() {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 28 }, (_, i) => [
          i / 28,
          cos(2.4 * i),
          sin(2.4 * i),
        ]).flat(),
        3,
      ),
    );
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: clockTime, pulse: { value: 0 }, indoors: { value: 0 } },
      vertexShader: `
        uniform float time,pulse,indoors;
        varying float alpha;
        void main(){
          float t=fract(position.x+time*(.21+indoors*.13));
          float width=.072+.12*t+pulse*.15;
          vec3 q=vec3(position.y*width,t*(2.03-indoors*.65),position.z*width);
          q.x+=t*(.22+.134*sin(3.*t+time*1.6)+.34*(1.-indoors));
          vec4 mv=modelViewMatrix*vec4(q,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=clamp((92.+t*210.+pulse*165.)/max(-mv.z,.12),2.,144.);
          alpha=(.086+.059*(1.-indoors)+pulse*.157)*smoothstep(0.,.14,t)*(1.-smoothstep(.42,1.,t));
        }`,
      fragmentShader: `
        varying float alpha;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          float d=max(0.,1.-4.*dot(uv,uv));
          gl_FragColor=vec4(1.,.959,.887,d*d*alpha);
          #include <colorspace_fragment>
        }`,
    });
    const cloud = new T.Points(geo, mat);
    cloud.frustumCulled = false;
    root.add(cloud);
    return cloud;
  }

  // Soft contact under the stove, buckets, wool pads and each visitor.
  // Reuse a single batch as people move between the bench and floor.
  function makeShadows() {
    const blob = texture(64, (i, j, data, k) => {
      const d = ((i - 31.5) ** 2 + (j - 31.5) ** 2) / 1024;
      data[k + 1] = 255 * (1 - smooth(d));
    });
    const shades = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        color: 0x451b14,
        transparent: true,
        opacity: 0.43,
        alphaMap: blob,
        depthWrite: false,
      }),
      16,
    );
    shades.frustumCulled = false;
    root.add(shades);
    const card = new T.Object3D();
    card.rotation.x = -PI / 2;
    let count = 0;
    function shade(u, h, v, w, d) {
      card.position.set(u, h, v);
      card.scale.set(w, d, 1);
      card.updateMatrix();
      shades.setMatrixAt(count++, card.matrix);
    }
    shade(0, 0.052, -1.34, 3.98, 1.48);
    shade(-1.813, 0.056, -0.295, 1.52, 1.52);
    shade(-1.352, 0.057, 0.36, 0.87, 0.88);
    shade(1.916, 0.054, -1.163, 1.28, 1.31);
    for (const s of [-1, 1]) shade(s * 1.24, 0.057, -1.313, 0.57, 1.29);
    const fixed = count;
    function visitor(actor) {
      const p = actor.root.position;
      if (count === 16 || !actor.root.visible || !saunaSite.inside(p)) return;
      if (p.y - y > 0.418) shade(x - p.x, 0.562, z - p.z, 0.788, 0.432);
      else {
        const rug = abs(p.x - x) < 0.95 && abs(p.z - z + 0.416) < 0.6;
        shade(x - p.x, rug ? 0.082 : 0.056, z - p.z, 0.784, 0.566);
      }
    }
    return (open) => {
      shades.visible = open;
      if (!open) return;
      count = fixed;
      visitor(me);
      for (const g of guests.values()) if (g.state) visitor(g.model);
      shades.count = count;
      shades.instanceMatrix.needsUpdate = true;
    };
  }
  const steamButton = $("#steam");
  let cloud,
    shadows,
    poured = -10,
    focus = 0;
  function active() {
    return !life.room && !life.mode && saunaSite.inside(me.root.position);
  }
  function controls() {
    const show = active() && !valleyEditor.active;
    if (steamButton.hidden === show) steamButton.hidden = !show;
    if (show) {
      const busy = clockTime.value - poured < 2.1;
      if (steamButton.disabled !== busy) steamButton.disabled = busy;
    } else focus = 0;
  }
  function reset() {
    steamButton.hidden = true;
    poured = -10;
    focus = 0;
  }
  function pour() {
    const now = clockTime.value;
    if (now - poured < 2.1) return false;
    poured = now;
    if (active()) valleySounds.steam(x + 1.813, z + 0.295);
    return true;
  }
  steamButton.onclick = () => {
    if (active() && pour()) broadcast({ kind: "steam" });
  };
  function receive(g) {
    const s = g?.state;
    return (
      s?.h &&
      !s.h.room &&
      !s.h.mode &&
      saunaSite.inside({ x: s.x, y: s.h.y, z: s.z }) &&
      pour()
    );
  }
  respond(() => {
    const open = active() && !valleyEditor.active;
    front.visible = glass.visible = !open;
    overhead.visible = open;
    // Keep the bench visible through the doorway from the snowy path.
    inside.visible =
      fire.visible =
      ladle.visible =
        open ||
        (camera.position.z < z &&
          camera.position.distanceToSquared(root.position) < 17 ** 2);
    if (open && !shadows) shadows = makeShadows();
    shadows?.(open);
    const elapsed = clockTime.value - poured;
    splash.visible = open && elapsed > 0.62 && elapsed < 1.17;
    splash.position.set(-1.866, 1.31 + sin(28 * elapsed) * 0.019, -0.151);
    if (open) {
      const f = smooth(elapsed / 0.61) * (1 - smooth((elapsed - 1.08) / 0.67));
      ladle.position.set(
        -1.338 - 0.459 * f,
        0.365 + 1.044 * f,
        0.419 - 0.556 * f,
      );
      ladle.rotation.z = -1.24 * f;
    } else {
      ladle.position.set(-1.338, 0.365, 0.419);
      ladle.rotation.z = 0;
    }
    const close = camera.position.distanceToSquared(root.position) < 24 ** 2;
    if (close && !cloud) cloud = makeMist();
    if (!cloud) return;
    cloud.visible = close;
    if (!close) return;
    if (open) cloud.position.set(-1.813, 0.983, -0.295);
    else cloud.position.set(-1.79, 4.56, -0.85);
    const uniforms = cloud.material.uniforms;
    uniforms.indoors.value = +open;
    uniforms.pulse.value = open
      ? smooth((elapsed - 0.56) / 0.387) *
        (1 - smooth((elapsed - 1.56) / 2.478))
      : 0;
  });

  function occupied(px, pz) {
    for (const g of guests.values()) {
      const s = g.state;
      if (s && !s.h?.room && !s.h?.mode && hypot(s.x - px, s.z - pz) < 0.678)
        return true;
    }
    return false;
  }
  function mark(inside) {
    const side = hosting ? 1 : -1;
    const v = inside ? 0.192 : 5.09;
    for (const u of [0.412, -0.412, 1.125, -1.125]) {
      const px = x + u * side,
        pz = z - v;
      if (valid(px, pz) && !occupied(px, pz)) return { x: px, z: pz };
    }
    return { x, z: z - v };
  }
  const places = [1, -1].map((s, id) => ({
    x: x + s * 0.506,
    z: z + 1.167,
    y: y + 0.552,
    id,
  }));
  function freePlace() {
    const first = me.root.position.x >= x ? 0 : 1;
    return [places[first], places[1 - first]].find((p) => !occupied(p.x, p.z));
  }
  function frame(p, dt, seated) {
    // Look in from the open wall. Retain the same joystick axes all
    // the way from the ice to the bench, including on portrait phones.
    yaw = PI;
    focus += ((seated ? 1 : 0) - focus) * (1 - Math.exp(-dt * 5.7));
    // Briefly include the stove in a portrait shot, keeping both cushions
    // on screen. Resume following immediately when the player walks out.
    const elapsed = clockTime.value - poured;
    const pan = smooth(elapsed / 0.61) * (1 - smooth((elapsed - 1.86) / 1.13));
    const dx = (p.x - x) * 0.82 * (1 - focus) * (1 - pan) + 0.697 * pan;
    const v = ((z - p.z) * 0.68 - 0.285 * focus) * (1 - pan) - 0.624 * pan;
    const portrait = clamp((1 - camera.aspect) * 1.95, 0, 1);
    const rest =
      (3.55 - 0.43 * focus - 0.16 * portrait) *
      clamp(zoom / view.distance, 0.81, 1.24);
    const distance = rest + pan * (3.46 + 0.95 * portrait - rest);
    target.set(x + dx, y + 0.82 + 0.19 * focus, z - v);
    camera.position.set(
      x + dx * 0.94,
      y + 1.87 - 0.44 * focus + pan * 0.244 * focus,
      z - v - distance,
    );
    camera.lookAt(target);
    // Daylight restores the normal valley light at the start of each frame.
    ambient.color.set(0xffdfb8);
    ambient.groundColor.set(0xffac78);
    ambient.intensity = 1.6;
    sun.intensity = 0.15;
    bounce.color.set(0xffcf97);
    bounce.intensity = 1.37;
    return camera.position.distanceTo(p);
  }
  return { view: frame, mark, freePlace, controls, receive, reset };
})();
