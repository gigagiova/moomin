// Paint clusters of individual leaves on intersecting sprays. Each spray is
// oriented in world space so the trees keep their volume from every angle.
function foliage(pine) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 256;
  const pen = tile.getContext("2d");
  function oval(x, y, w, h, angle, value) {
    pen.beginPath();
    pen.ellipse(x, y, w, h, angle, 0, tau);
    pen.fillStyle = "rgb(" + value + "," + value + "," + value + ")";
    pen.fill();
  }
  if (pine) {
    for (let j = 0; j < 21; j++) {
      const x = (j % 2 ? 1 : -1) * (0.18 + rand() * 0.82),
        y = j * 9;
      for (let k = 0; k < 95; k++) {
        let t = rand(),
          px = 128 + x * (114 - y * 0.4) * t,
          py = 8 + y + t * (52 + 15 * rand());
        oval(
          px,
          py,
          2 + rand() * 3,
          7 + rand() * 12,
          -x * 0.9,
          134 + rand() * 119,
        );
      }
    }
  } else
    for (let j = 0; j < 520; j++) {
      let a = rand() * tau,
        d = Math.sqrt(rand()) * 110 * (0.95 + 0.08 * sin(7 * a));
      oval(
        128 + cos(a) * d,
        128 + sin(a) * d,
        3 + rand() * 5,
        7 + rand() * 6,
        a + rand(),
        145 + rand() * 109,
      );
    }
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  const geo = new T.PlaneGeometry();
  geo.spray = new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.42,
  });
  return geo;
}
const needles = foliage(true),
  sprig = foliage(false);
// Irregular, fine bark ridges wrap around the bent trunks.
const grainSeed = seed;
const grain = document.createElement("canvas");
grain.width = 256;
grain.height = 512;
const brush = grain.getContext("2d");
brush.fillStyle = "#fffbec";
brush.fillRect(0, 0, 256, 512);
for (let j = 0; j < 620; j++) {
  let a = rand() * 256,
    b = rand() * 512;
  brush.beginPath();
  brush.moveTo(a, b);
  brush.bezierCurveTo(a - 6, b + 36, a + 4, b + 55, a + 2, b + rand() * 152);
  brush.strokeStyle = "rgba(77,42,18," + rand() * 0.32 + ")";
  brush.lineWidth = rand() * 4;
  brush.stroke();
}
const wood = new T.CanvasTexture(grain);
wood.colorSpace = T.SRGBColorSpace;
seed = grainSeed;
// The bark has short horizontal lenticels over a creamy, fibrous base.
function birchMap() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const b = c.getContext("2d");
  b.fillStyle = "#fffaed";
  b.fillRect(0, 0, 512, 1024);
  b.drawImage(grain, 0, 0, 512, 1024);
  for (let i = 0; i < 630; i++) {
    const x = rand() * 512,
      y = rand() * 1024;
    const l = 4 + rand() ** 3 * 91;
    b.fillStyle = pick(["#534037bf", "#423630ed", "#785b48a3", "#fff9da98"]);
    b.beginPath();
    b.moveTo(x, y);
    b.quadraticCurveTo(x + 0.72 * l, y + rand() * 3, x + l, y + rand() * 2 - 1);
    b.lineTo(x + 0.53 * l, y + rand() * l * 0.148);
    b.closePath();
    b.fill();
    if (i % 29 === 0) {
      b.beginPath();
      b.ellipse(x, y, 13 + l * 0.34, 3 + l * 0.12, 0.012 * l, 0, tau);
      b.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const trunkGeo = new T.CylinderGeometry(0.31, 1, 1, 13, 12);
const branchGeo = new T.CylinderGeometry(0.25, 1, 1, 11, 6);
function bend(t) {
  return sin(t * 5) * 0.57 + 0.38 * t * t;
}
for (const g of [trunkGeo, branchGeo]) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5;
    let x = p.getX(i),
      z = p.getZ(i);
    const flare = 1 + (0.51 + 0.14 * sin(x * 12 + z * 6)) * Math.exp(-t * 14);
    p.setX(i, x * flare + (g === trunkGeo ? bend(t) : 0.7 * sin(t * PI)));
    p.setZ(
      i,
      z * flare + (g === trunkGeo ? 0.23 * sin(t * 6) : -1.09 * sin(t * PI)),
    );
  }
  g.computeVertexNormals();
}
trunkGeo.barkMat = new T.MeshLambertMaterial({ map: birchMap() });
branchGeo.barkMat = trunkGeo.barkMat;
const bough = new T.IcosahedronGeometry(1, 1);
const leafy = foliage(false);
const cones = new T.IcosahedronGeometry(1, 0);
const birchTips = [];
// Bend leaf cards into domes to soften the transitions between sprays.
for (const g of [sprig, leafy, needles]) {
  const curved = new T.PlaneGeometry(1, 1, 3, 3);
  const p = curved.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i);
    p.setZ(i, 0.093 - 0.44 * (x * x + y * y));
  }
  curved.computeVertexNormals();
  g.copy(curved);
  g.spray.alphaTest = 0.46;
  g.spray.onBeforeCompile = (shader) => {
    shader.uniforms.wind = clockTime;
    shader.vertexShader =
      "uniform float wind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
   #include <begin_vertex>
   float gust=sin(.96*wind+instanceMatrix[3].x*.34+instanceMatrix[3].z*.54);
   transformed.x+=(uv.y-.18)*.038*gust;
   `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      `
   #include <normal_fragment_begin>
   normal=normalize(normal*.71+mat3(viewMatrix)*vec3(.0,.47,.0));`,
    );
  };
}
function crown(x, y, z, r, col, geo = sprig) {
  stamp(
    bough,
    col.clone().multiplyScalar(0.69),
    x,
    y,
    z,
    r * 0.89,
    r * 0.71,
    r * 0.88,
    0,
    x,
  );
  for (let k = 0; k < 16; k++) {
    const a = 2.4 * k + z * 3,
      q = (k - 7.5) / 8;
    const l = r * (0.94 - 0.46 * q * q),
      w = r * (1.16 + rand() * 0.28);
    const color = col
      .clone()
      .lerp(rgb(0xc3d651), max(0, q) * 0.28)
      .multiplyScalar(0.83 + 0.25 * q + rand() * 0.36);
    stamp(
      geo,
      color,
      x + l * sin(a),
      y + q * r * 0.83,
      z + l * cos(a),
      w,
      w,
      1,
      -q * 1.35,
      a,
      rand() * 3,
    );
    if (geo === sprig && k % 3 === 0) {
      // Smaller tufts overhang the edge, breaking up the silhouette.
      stamp(
        geo,
        color,
        x + 1.09 * l * sin(a),
        y + (q - 0.13) * r,
        z + 1.09 * l * cos(a),
        w * 0.58,
        w * 0.58,
        0.55,
        -q,
        a - 0.18,
        k,
      );
    }
  }
}
function tree(x, z, h, pine) {
  const y = ground(x, z);
  obstacles.push([x, z, h * 0.045 + 0.28]);
  pool(x, z, h * 0.39, 0.79);
  pool(x, z, h * 0.107, 0.92);
  const twist = rand() * tau;
  if (pine) {
    stamp(bark, 0x684431, x, y + h * 0.34, z, h * 0.033, h * 0.78, h * 0.033);
    for (let j = 0; j < 9; j++) {
      const q = j / 9,
        r = h * (0.228 - 0.196 * q),
        b = y + h * (0.31 + q * 0.76);
      const col = rgb(0x163f37).lerp(rgb(0x54894b), q * 0.91 + rand() * 0.09);
      stamp(cones, col, x, b, z, r * 0.56, h * 0.12, r * 0.56, 0, twist);
      for (let k = 0; k < 4; k++) {
        const a = (k * tau) / 4 + j * 2.35 + twist;
        stamp(
          needles,
          col,
          x + sin(a) * r * 0.58,
          b - 0.014 * h,
          z + cos(a) * r * 0.58,
          r * 1.69,
          h * (0.36 - q * 0.142),
          0.82,
          -0.38,
          a,
          rand() * 0.28 - 0.14,
        );
      }
    }
    return;
  }
  const birch = abs(z) < 16 && abs(x) < 11;
  const tone = birch ? 0xfff0d7 : 0xad8460;
  stamp(trunkGeo, tone, x, y + h * 0.347, z, h * 0.04, h * 0.786, h * 0.04);
  for (let j = 0; j < 10; j++) {
    const a = j * 2.4 + twist;
    const d = (0.158 + rand() * 0.19) * (1 - j * 0.072) * h,
      dy = h * (0.19 + rand() * 0.21);
    const cy = y + h * (0.248 + j * 0.043),
      u = (cy - y + 0.046 * h) / (0.786 * h);
    const tx = x + h * 0.04 * bend(u),
      tz = z + h * 0.04 * 0.23 * sin(u * 6);
    const dx = d * sin(a),
      dz = d * cos(a);
    const width = h * (0.018 - 0.00094 * j);
    stamp(
      branchGeo,
      tone,
      tx + dx * 0.49,
      cy + dy * 0.49,
      tz + dz * 0.49,
      width,
      hypot(d, dy) * 1.045,
      width,
      Math.atan2(d, dy),
      a,
    );
    const r = h * (0.107 + rand() * 0.058);
    const color = rgb(0x397233).lerp(rgb(0xb9c337), j * 0.054 + rand() * 0.3);
    crown(tx + dx, cy + dy, tz + dz, r, color);
    if (birch) birchTips.push([tx + dx, cy + dy, tz + dz, r]);
    if (j % 2 === 0) {
      const twig = a + 0.53;
      const len = 0.102 * h;
      stamp(
        branchGeo,
        tone,
        tx + dx * 0.54 + 0.5 * len * sin(twig),
        cy + dy * 0.534 + 0.047 * h,
        tz + dz * 0.54 + 0.5 * len * cos(twig),
        width * 0.56,
        h * 0.166,
        width * 0.56,
        0.819,
        twig,
      );
      crown(
        tx + dx * 0.54 + len * sin(twig),
        cy + dy * 0.53 + 0.094 * h,
        tz + dz * 0.54 + len * cos(twig),
        r * 0.74,
        color,
      );
    }
  }
}
for (let i = 0; i < 263; i++) {
  const x = rand() * 66 - 48,
    z = rand() * 90 - 45;
  if (
    ground(x, z) < 0.78 ||
    road(x, z) < 4 ||
    hypot(x - 11, z + 22) < 6 ||
    (x > 14 && z < -7) ||
    (abs(x) < 16 && abs(z) < 25) ||
    (abs(x) < 7 && z < -24)
  )
    continue;
  tree(x, z, 3 + rand() * 7, rand() < 0.84);
}
for (const [x, z, h] of [
  [-5.22, 10.45, 8.52],
  [9.1, 7.28, 7.2],
  [-13.65, -4.75, 8],
  [-8.75, -10.51, 7.55],
  [13.2, -28.3, 6],
  [-9, 21, 10],
])
  tree(x, z, h, false);
for (let i = 0; i < 70; i++) {
  const x = rand() * 46 - 31,
    z = -17 - rand() * 26;
  if (hypot(x - 11, z + 22) < 7 || road(x, z) < 3) continue;
  tree(x, z, 2.1 + rand() * 4.3, true);
}
for (let i = 0; i < 147; i++) {
  const x = rand() * 44 - 25,
    z = rand() * 65 - 32,
    y = ground(x, z);
  if (
    road(x, z) < 3.05 ||
    y < 0.83 ||
    (abs(x - bridgeX(z)) < 3.12 && abs(z) < 7)
  )
    continue;
  const r = 0.41 + rand() * 0.75;
  pool(x, z, r * 1.52, 0.83);
  crown(
    x,
    y + 0.21 * r,
    z,
    r,
    rgb(0x307324).lerp(rgb(0x8db432), rand() * 0.61),
    leafy,
  );
}
// Split granite outcrops worn down by the water, with moss on upper faces.
const stone = new T.IcosahedronGeometry(1, 1),
  sp = stone.attributes.position;
const stoneTint = [];
for (let i = 0; i < sp.count; i++) {
  let x = sp.getX(i),
    y = sp.getY(i),
    z = sp.getZ(i);
  const r = 1 + 0.088 * sin(y * 5 + z * 3) + 0.069 * cos(x * 4 + y * 4);
  const bulb = (n) => Math.sign(n) * Math.pow(abs(n), 0.82);
  sp.setXYZ(i, bulb(x) * r, bulb(y) * r + x * 0.06, bulb(z) * r);
  const moss = smooth((y - 0.53 + 0.15 * sin(x * 8 + z * 6)) / 0.48);
  stoneTint.push(
    ...rgb(0xf6ecdf)
      .lerp(rgb(0x9fac59), moss)
      .multiplyScalar(0.62 + 0.37 * y)
      .toArray(),
  );
}
stone.setAttribute("color", new T.Float32BufferAttribute(stoneTint, 3));
stone.finish = new T.MeshStandardMaterial({ vertexColors: true });
stone.finish.onBeforeCompile = (s) => {
  s.uniforms.grit = { value: grainMap };
  s.vertexShader =
    "varying vec3 granite;\n" +
    s.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n granite=(instanceMatrix*vec4(position,1.)).xyz;",
    );
  s.fragmentShader =
    "varying vec3 granite;uniform sampler2D grit;\n" +
    s.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 vec2 v=granite.xz+granite.y*vec2(.67,1.36);
 vec3 dust=texture2D(grit,v*.37).rgb;
 diffuseColor.rgb*=.47+dust.r*.74+.187*dust.g+.151*dust.b;`,
    );
};
function boulder(x, y, z, r) {
  stamp(
    stone,
    pick([0x959392, 0xb7afac, 0x939398, 0x9f9ca8]),
    x,
    y,
    z,
    r * 1.24,
    r * (0.58 + rand() * 0.32),
    r,
    0,
    rand() * tau,
  );
  pool(x, z, r * 1.84, 0.85);
}
for (let i = 0; i < 1100; i++) {
  const x = rand() * 55 - 31,
    z = rand() * 80 - 40,
    y = ground(x, z);
  if (y < 0.3 || !plantable(x, y, z) || road(x, z) < 2.06) continue;
  if (i % 3 === 0) boulder(x, y - 0.05, z, 0.114 + rand() ** 3 * 0.712);
}
for (let i = 0; i < 380; i++) {
  const x = rand() * 64 - 40,
    z = river(x) + (rand() < 0.5 ? 1 : -1) * (2.35 + rand() * 1.32);
  if (abs(x - bridgeX(z)) > 2.05)
    boulder(x, ground(x, z), z, 0.19 + rand() * 0.69);
}
for (let i = 0; i < 470; i++) {
  const z = rand() * 96 - 48,
    x = shore(z) - 3 + 5 * rand();
  boulder(x, ground(x, z), z, 0.34 + rand() * 1.37);
}
for (let i = 0; i < 130; i++) {
  let a = rand() * tau,
    r = rand() * 10;
  boulder(
    40 + r * cos(a),
    1.36 - r * 0.214,
    -59 + r * sin(a),
    1 + rand() * 1.81,
  );
}
for (let i = 0; i < 2900; i++) {
  const z = rand() * 79 - 39,
    x = path(z) + (rand() < 0.5 ? -1 : 1) * rand() ** 0.48 * 1.69;
  if (abs(z) < 5.6) continue;
  const r = 0.017 + rand() ** 3 * 0.074;
  stamp(
    rock,
    pick([0xbfa482, 0xc0ad9a, 0xe5c995, 0xd1a780]),
    x,
    ground(x, z) + 0.011,
    z,
    r,
    r * 0.281,
    r * 0.67,
    0,
    rand() * PI,
  );
  if (r > 0.052) pool(x, z, r * 2, 0.21);
}
// Sweep lightweight curved ribbons into wind-blown clumps, petal crowns,
// little rosettes and tall stems. Each species shares one instanced mesh.
function botany() {
  const p = [],
    col = [],
    indices = [],
    distant = [];
  let index = 0;
  function strip(n, sample) {
    const first = p.length / 3;
    // Reuse the same vertices and bend phase in the distance. A blade
    // becomes one triangle, a petal a kite and a stalk a single quad.
    if (n === 3) distant.push(first, first + 1, first + 6);
    if (n === 4)
      distant.push(
        first,
        first + 1,
        first + 8,
        first + 8,
        first + 1,
        first + 9,
      );
    if (n === 5 && index++ % 2 === 0)
      distant.push(
        first,
        first + 7,
        first + 6,
        first + 6,
        first + 7,
        first + 10,
      );
    for (let i = 0; i <= n; i++) {
      const [x, y, z, dx, dy, dz, c] = sample(i / n);
      p.push(x - dx, y - dy, z - dz, x + dx, y + dy, z + dz);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      let k = first + i * 2;
      if (i) {
        if (n === 4 && i < 4) continue;
        const base = n === 4 ? first : k - 2;
        if (n !== 5 || i !== 1) indices.push(base, base + 1, k);
        if ((n !== 5 && n !== 3) || i !== n) indices.push(k, base + 1, k + 1);
      }
    }
  }
  function petal(a, x, y, z, l, w, rise, c1, c2, bow) {
    const s = sin(a),
      c = cos(a);
    strip(5, (t) => {
      const r = w * Math.pow(max(0.002, sin(PI * Math.pow(t, 1.3))), 0.6);
      const h = rise * t + bow * sin(t * PI);
      return [
        x + l * c * t,
        y + h,
        z + l * s * t,
        -s * r,
        -0.097 * r,
        c * r,
        c1.clone().lerp(c2, Math.sqrt(t)),
      ];
    });
  }
  function finish(rustle, hanging = false) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      const v = vec().fromBufferAttribute(n, i);
      if (v.y < 0) v.negate();
      v.y += 0.88;
      v.normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.wind = clockTime;
      shader.uniforms.shadeMap = { value: groundShade };
      shader.vertexShader =
        "uniform float wind; uniform sampler2D shadeMap;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vec2 origin=instanceMatrix[3].xz;
        float breeze=sin(dot(origin,vec2(.72,.49))+wind*1.53)+.48*cos(origin.y*2.7-wind*2.13);
        transformed.x+=breeze*abs(position.y)*${rustle.toFixed(3)};
        float ambientShade=texture2D(shadeMap,.5+origin/128.).r;
        vColor.rgb*=${hanging ? "1." : ".33+ambientShade*.67"};`,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `
        #include <normal_fragment_begin>
        normal*=faceDirection;`,
      );
    };
    mat.customProgramCacheKey = () => "meadow" + rustle + hanging;
    g.spray = mat;
    if (hanging) return g;
    g.blades = true;
    const light = new T.BufferGeometry();
    for (const key of ["position", "normal", "color"])
      light.setAttribute(key, g.attributes[key]);
    light.setIndex(distant);
    g.distant = light;
    return g;
  }
  return { finish, strip, petal };
}
function grassTuft() {
  const g = botany();
  for (let i = 0; i < 11; i++) {
    const a = rand() * tau,
      c = cos(a),
      s = sin(a),
      l = 0.35 + 0.75 * rand();
    const x = (rand() - 0.5) * 1.3,
      z = (rand() - 0.5) * 1.3,
      slant = 0.14 + rand() * 0.63;
    g.strip(3, (t) => {
      const r = 0.068 * (1 - t * t);
      return [
        x + c * t * t * slant,
        l * t - 0.09,
        z + s * t * t * slant,
        -r * s,
        0,
        r * c,
        rgb(0x465f30).lerp(rgb(0xffffd4), t),
      ];
    });
  }
  return g.finish(0.13);
}
function plant(kind) {
  const g = botany(),
    rosette = kind === "leaves",
    spike = kind === "spike";
  const green = rgb(0x48642b),
    lime = rgb(0xb6d754);
  const base = rgb(0x588728),
    ivory = rgb(0xfffdf7);
  if (!rosette) {
    for (const a of [0, PI / 2])
      g.strip(4, (t) => [
        0.105 * t * t,
        t - 0.045,
        0,
        0.014 * sin(a),
        0,
        0.014 * cos(a),
        green.clone().lerp(base, t),
      ]);
  }
  const count = rosette ? 12 : 5;
  for (let j = 0; j < count; j++) {
    const a = j * 2.412,
      t = j / count;
    if (rosette)
      g.petal(
        a,
        0,
        -0.078,
        0,
        0.89 - 0.44 * t,
        0.185,
        0.33 + t * 0.56,
        green,
        lime,
        0.178,
      );
    else
      g.petal(
        a,
        t * t * 0.044,
        0.09 + t * 0.524,
        0,
        0.35 - 0.24 * t,
        0.068,
        0.14,
        green,
        lime,
        0.052,
      );
  }
  if (spike) {
    for (let j = 0; j < 21; j++) {
      const a = j * 2.4,
        t = j / 20,
        h = 0.6 + t * 0.43;
      g.petal(
        a,
        0.105 * h * h,
        h,
        0,
        0.094 - 0.065 * t,
        0.058 - 0.032 * t,
        0.095,
        rgb(0x735cb5),
        rgb(0xe4ccff),
        -0.024,
      );
    }
  } else if (!rosette) {
    const poppy = kind === "poppy",
      gold = kind === "gold",
      n = poppy ? 6 : 11;
    const c = poppy ? rgb(0xff4937) : gold ? rgb(0xffdb29) : ivory;
    const center = poppy ? rgb(0x611631) : rgb(0xff8410);
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n;
      g.petal(
        a,
        0.105,
        0.95,
        0,
        (poppy ? 0.217 : 0.211) * (0.95 + 0.1 * sin(j)),
        poppy ? 0.154 : 0.058,
        0.041 + 0.055 * sin(a) + 0.03 * cos(j * 2.5),
        poppy ? rgb(0xab2234) : rgb(0xffbb39),
        c,
        poppy ? -0.047 : 0.023,
      );
    }
    for (let j = 0; j < 6; j++)
      g.petal(
        (tau * j) / 6,
        0.105,
        1.002,
        0,
        0.064,
        0.043,
        -0.021,
        center,
        center,
        0.008,
      );
  }
  return g.finish(rosette ? 0.045 : 0.073);
}
const grass = grassTuft(),
  foliagePlant = plant("leaves");
const daisy = plant("daisy"),
  poppy = plant("poppy"),
  gold = plant("gold"),
  spike = plant("spike");
const palette = [daisy, daisy, gold, poppy, spike];
function border(x, z) {
  return 1.54 + 0.147 * sin(x * 1.67 + z * 2.43) + 0.098 * cos(z * 4.62);
}
function plantable(x, y, z) {
  return (
    y > 0.46 &&
    road(x, z) > border(x, z) &&
    hypot(x - 11, z + 22) > 3.4 &&
    !(abs(z) < 5.65 && abs(x - bridgeX(z)) < 1.96)
  );
}
for (let i = 0; i < 47500; i++) {
  const x = rand() * 57 - 33,
    z = rand() * 73 - 36,
    y = ground(x, z);
  if (!plantable(x, y, z)) continue;
  const n = noise(x * 0.65, z * 0.65),
    size = 0.14 + n * 0.199 + rand() * 0.14;
  const color = rgb(0x488139).lerp(
    rgb(0xc9d644),
    0.48 * n + 0.34 * rand() + 0.17 * noise(x * 2, z * 2),
  );
  stamp(grass, color, x, y, z, 0.32, size, 0.32, 0, rand() * tau);
  if (i % 11 === 0) {
    const s = 0.18 + rand() * 0.31;
    stamp(foliagePlant, 0xe7fff1, x, y, z, s, s, s, 0, rand() * tau);
  }
}
function flowerPatch(x, z, n, species, radius) {
  const scale = 0.75 + rand() * 0.47;
  for (let i = 0; i < n; i++) {
    let a = rand() * tau,
      d = Math.sqrt(rand()) * radius;
    const X = x + d * sin(a),
      Z = z + d * cos(a),
      y = ground(X, Z);
    if (!plantable(X, y, Z)) continue;
    const g = rand() < 0.81 ? species : pick(palette);
    const h = (0.38 + rand() * 0.27) * scale * (g === spike ? 1.38 : 1);
    const w = 0.43 * scale * (0.86 + 0.34 * rand());
    stamp(
      g,
      0xffffff,
      X,
      y,
      Z,
      w,
      h,
      w,
      rand() * 0.46 - 0.23,
      rand() * tau,
      rand() * 0.34 - 0.17,
    );
  }
}
for (let i = 0; i < 680; i++) {
  const x = rand() * 55 - 31,
    z = rand() * 71 - 35;
  flowerPatch(x, z, 6 + rand() * 11, pick(palette), 0.56 + rand() * 1.1);
}
for (let s of [-1, 1])
  for (let i = 0; i < 64; i++) {
    let z = rand() * 39 - 18;
    flowerPatch(
      path(z) + s * (1.99 + 1.9 * rand()),
      z,
      10 + rand() * 11,
      pick(palette),
      0.69,
    );
  }

// Shells of tall flowers on the riverbank.
for (let i = 0; i < 51; i++) {
  const x = rand() * 31 - 15;
  flowerPatch(x, river(x) + (i % 2 ? 1 : -1) * 4.51, 9, pick(palette), 0.8);
}
for (let i = 0; i < 40; i++) {
  const z = -14 - rand() * 20;
  flowerPatch(
    shore(z) - (i % 2 ? 7.3 : 3.64),
    z,
    12,
    pick([spike, daisy, gold]),
    0.88,
  );
}
// A stand of spruce behind the headland.
for (let i = 0; i < 53; i++) {
  const z = -37 - rand() * 16,
    x = 2 + rand() * 16;
  tree(x, z, (3.7 + rand() * 5.6) * (1 - 0.75 * smooth((x - 10) / 8)), true);
}
// Pendant twigs on the nearest birches, with individual arching leaves
// that pick up sunlight below the canopy.
function birchTwig() {
  const b = botany();
  const start = rgb(0x38582b),
    tip = rgb(0xb3ca58);
  const point = (t) => [0.12 * sin(4 * t), -t * t * 1.04, 0.92 * t];
  b.strip(8, (t) => [...point(t), 0.012 * (1 - t), 0, 0, rgb(0x694529)]);
  for (let i = 0; i < 21; i++) {
    const t = 0.245 + 0.035 * i,
      a = i * 2.39;
    const l = 0.128 + rand() * 0.12;
    b.petal(
      a,
      ...point(t),
      l,
      l * 0.369,
      -0.11 - rand() * 0.11,
      start,
      tip,
      0.069,
    );
  }
  return b.finish(0.064, true);
}
const tuft = birchTwig();
for (const [x, y, z, r] of birchTips)
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + x;
    const scale = r * (0.73 + 0.54 * rand());
    stamp(
      tuft,
      pick([0xffea9f, 0xeeffab, 0xabdc45]),
      x,
      y - 0.16 * r,
      z,
      scale,
      scale,
      scale,
      0,
      a,
      0.26 * sin(a),
    );
  }
const nearby = [];
// Keep nearby instances together so the frustum can discard whole groves.
for (let [geo, all] of batches) {
  const material =
    geo.finish || geo.spray || geo.barkMat || new T.MeshLambertMaterial();
  const chunks = new Map();
  for (const entry of all) {
    const m = entry[0].elements;
    const size = geo.blades || geo === rock ? 8 : 22;
    const key =
      all.length < 500
        ? "one"
        : Math.floor(m[12] / size) + "," + Math.floor(m[14] / size);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(entry);
  }
  for (const items of chunks.values()) {
    const obj = new T.InstancedMesh(geo, material, items.length);
    items.forEach(([mat, c], i) => {
      obj.setMatrixAt(i, mat);
      obj.setColorAt(i, c);
    });
    obj.castShadow = !geo.spray && geo !== rock && geo !== stone;
    obj.receiveShadow = true;
    if (geo.blades) {
      obj.computeBoundingSphere();
      obj.full = geo;
      nearby.push(obj);
    }
    scene.add(obj);
  }
}
batches.clear();

function cullMeadow(eye) {
  for (const item of nearby) {
    const bounds = item.boundingSphere;
    const d = bounds.center.distanceTo(eye);
    item.visible = d < bounds.radius + 34;
    item.geometry = d < 11 ? item.full : item.full.distant;
  }
}
