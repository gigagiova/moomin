seed = 990678862;
// Each species shares one instanced mesh. Its near and far forms use the
// same vertices, root and wind phase, so the flower heads stay put.
function botany() {
  const p = [],
    col = [],
    indices = [],
    distant = [];
  // Sew neighboring cross sections together from one tip to the other.
  // Single vertices close the ends so even the backs of petals read as full.
  function loft(n, sections, sample) {
    const rows = [];
    for (let j = 0; j < sections; j++) {
      const row = [],
        pole = j === 0 || j === sections - 1;
      for (let k = 0; k < n; k++) {
        if (pole && k) {
          row.push(row[0]);
          continue;
        }
        const [x, y, z, c] = sample(j, (k * tau) / n);
        row.push(p.length / 3);
        p.push(x, y, z);
        col.push(c.r, c.g, c.b);
      }
      if (j) {
        const a = rows[j - 1];
        for (let k = 0; k < n; k++) {
          const next = (k + 1) % n;
          if (j > 1) indices.push(a[k], row[k], a[next]);
          if (!pole) indices.push(row[k], row[next], a[next]);
        }
      }
      rows.push(row);
    }
    return rows;
  }
  // Bulging sections give each stuffed petal a narrow, shaded root
  // and a broad, softly rounded end. Its centerline can dip or curl up.
  function plush(a, root, l, w, depth, rise, bow, base, tip, n = 6) {
    const ca = cos(a),
      sa = sin(a);
    const ts = n === 6 ? [0, 0.37, 0.702, 0.928, 1] : [0, 0.385, 0.79, 1];
    const widths = n === 6 ? [0, 0.76, 1, 0.65, 0] : [0, 0.79, 1, 0];
    const rows = loft(n, ts.length, (j, u) => {
      const t = ts[j],
        k = widths[j];
      const radial = l * t,
        side = w * k * cos(u),
        bulge = k * sin(u);
      const color = base
        .clone()
        .lerp(tip, Math.sqrt(t))
        .multiplyScalar(0.86 + 0.16 * bulge + 0.09 * t);
      return [
        root[0] + radial * ca - side * sa,
        root[1] + rise * t + bow * sin(PI * t) + depth * bulge,
        root[2] + radial * sa + side * ca,
        color,
      ];
    });
    const start = rows[0],
      mid = rows[2],
      end = rows[rows.length - 1],
      right = mid[n / 2];
    distant.push(start[0], mid[0], right, right, mid[0], end[0]);
  }
  // Keep the open, folded ribbon shape for branches and grass blades.
  let bladeEnd = 0;
  function strip(n, sample) {
    const first = p.length / 3;
    // In the distance, keep the same swaying tips on a sparser tuft.
    if (n === 3 && first % 24) distant.push(first, first + 1, first + 6);
    for (let i = 0; i <= n; i++) {
      const [x, y, z, dx, dy, dz, c] = sample(i / n);
      p.push(x - dx, y - dy, z - dz, x + dx, y + dy, z + dz);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      bladeEnd = p.length / 3;
      let k = first + i * 2;
      if (i) {
        const base = k - 2;
        indices.push(base, base + 1, k);
        if (i !== n) indices.push(k, base + 1, k + 1);
      }
    }
  }
  function finish(rustle, hanging = false, fixed = false) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      const v = vec().fromBufferAttribute(n, i);
      if (i < bladeEnd) {
        if (v.y < 0) v.negate();
        // Roll light around the two edges of the same ribbon.
        const edge = vec()
          .fromBufferAttribute(g.attributes.position, i)
          .sub(vec().fromBufferAttribute(g.attributes.position, i ^ 1))
          .normalize();
        v.addScaledVector(edge, 0.94);
        v.y += 1.08;
      } else v.y += 0.35;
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
      shader.uniforms.walker = contact[0];
      shader.uniforms.friend = contact[1];
      shader.vertexShader =
        "uniform float wind; uniform sampler2D shadeMap; uniform vec3 walker,friend;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vec2 origin=instanceMatrix[3].xz;
        float breeze=sin(dot(origin,vec2(.72,.49))+wind*1.53)+.48*cos(origin.y*2.7-wind*2.13);
        transformed.x+=breeze*abs(position.y)*${rustle.toFixed(3)};
        // Yield at the roots as the camera passes through a high bank.
        ${
          hanging
            ? ""
            : `float room=max(distance(cameraPosition.xz,origin),
          cameraPosition.y-instanceMatrix[3].y-.91);
        transformed*=smoothstep(.48,1.42,room);
        // The tall stems part around passing feet, staying rooted.
        if (instanceMatrix[1].y>.34) {
          vec2 away=origin-walker.xz, other=origin-friend.xz;
          if(dot(other,other)<dot(away,away)) away=other;
          float d=length(away);
          float bend=1.-smoothstep(.15,.74,d);
          transformed.y*=1.-.41*bend;
          transformed.xz+=transpose(mat2(instanceMatrix[0].xz,instanceMatrix[2].xz))
            *away*(bend*min(1.,position.y)*2.1/(d+.07));
          // Leave a narrow view through the tallest flowers on a slope.
          vec2 ray=cameraPosition.xz-walker.xz;
          vec2 offset=origin-walker.xz;
          float t=clamp(dot(offset,ray)/max(dot(ray,ray),.001),0.,1.);
          float opening=1.-smoothstep(.12,.56,length(offset-t*ray));
          float sight=mix(walker.y+.39,cameraPosition.y,t)-instanceMatrix[3].y;
          float above=smoothstep(-.12,.25,instanceMatrix[1].y-sight);
          transformed.y*=1.-.54*opening*above*smoothstep(.03,.23,t);
        }`
        }
        float ambientShade=texture2D(shadeMap,.5+origin/320.).r;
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
    if (hanging || fixed) return g;
    g.blades = true;
    const light = new T.BufferGeometry();
    for (const key of ["position", "normal", "color"])
      light.setAttribute(key, g.attributes[key]);
    light.setIndex(distant);
    g.distant = light;
    g.lodRange = 9.25;
    return g;
  }
  function bow(start, origin) {
    const c = cos(1.13),
      s = sin(1.13);
    for (let i = start; i < p.length; i += 3) {
      const y = p[i + 1] - origin[1],
        z = p[i + 2] - origin[2];
      p[i + 1] = origin[1] + y * c - z * s;
      p[i + 2] = origin[2] + y * s + z * c;
    }
  }
  return { finish, strip, loft, plush, distant, count: () => p.length, bow };
}
function grassTuft() {
  const g = botany();
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + rand() * 0.52,
      c = cos(a),
      s = sin(a),
      l = 0.36 + 0.68 * rand();
    const spread = 0.13 + 0.37 * rand(),
      x = c * spread,
      z = s * spread,
      slant = 0.14 + rand() * 0.63;
    g.strip(3, (t) => {
      const r = 0.073 * (0.72 + 0.28 * sin(t * PI)) * Math.sqrt(1 - t * t);
      return [
        x + c * t * t * slant,
        l * t - 0.15 + 0.094 * sin(t * PI),
        z + s * t * t * slant,
        -r * s,
        0,
        r * c,
        rgb(0x819561).lerp(rgb(0xfffee2), t * t),
      ];
    });
  }
  return g.finish(0.099);
}
function plant(kind) {
  const g = botany();
  const leaf = rgb(0x387448),
    sage = rgb(0xabce55);
  // A low rosette helps knit the bases of taller plants into the moss.
  if (kind === "leaves") {
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      g.plush(
        i * 2.4,
        [0, -0.076, 0],
        0.71 - 0.29 * t,
        0.17,
        0.078,
        0.26 + t * 0.58,
        0.198,
        leaf,
        sage,
        4,
      );
    }
    return g.finish(0.048);
  }
  const spike = kind === "spike";
  const height = spike ? 1.012 : 0.954;
  // All leaves, buds and the head grow from this same bowed stem.
  const stalk = (h) => [0.14 * h * h, h, 0.065 * sin(PI * h)];
  const levels = [-0.15, -0.09, 0.29, 0.61, height - 0.015, height + 0.01];
  const stem = g.loft(4, levels.length, (j, a) => {
    const h = levels[j],
      [x, , z] = stalk(h);
    const r = j === 0 || j === levels.length - 1 ? 0 : 0.023 - 0.009 * h;
    return [
      x + r * cos(a),
      h,
      z + r * sin(a),
      leaf.clone().lerp(sage, 0.36 + h * 0.22),
    ];
  });
  for (let i = 0; i < 2; i++)
    g.distant.push(
      stem[1][i],
      stem[4][i],
      stem[1][i + 2],
      stem[1][i + 2],
      stem[4][i],
      stem[4][i + 2],
    );
  for (let i = 0; i < 4; i++) {
    const h = 0.116 + i * 0.133;
    g.plush(
      i * 2.4,
      stalk(h),
      0.355 - 0.048 * i,
      0.085,
      0.033,
      0.115 + 0.01 * i,
      0.085,
      leaf,
      sage,
      4,
    );
  }
  if (spike) {
    // Spiral of violet, pink-tipped buds with the tender ones tucked at the top.
    for (let i = 0; i < 9; i++) {
      const t = i / 8,
        k = 1 - 0.46 * t,
        h = 0.59 + t * 0.415;
      g.plush(
        i * 2.4,
        stalk(h),
        0.142 * k,
        0.091 * k,
        0.067 * k,
        0.112,
        -0.018,
        rgb(0x6641ab),
        rgb(0xc096ff).lerp(rgb(0xffdaee), t * 0.93),
      );
    }
  } else {
    const poppy = kind === "poppy",
      sunflower = kind === "sunflower",
      gold = kind === "gold" || sunflower;
    const head = g.count();
    const base = rgb(poppy ? 0xb2234d : gold ? 0xf88122 : 0xffba70);
    const petal = rgb(poppy ? 0xff7773 : gold ? 0xffe445 : 0xfff8ec);
    const count = sunflower ? 12 : poppy ? 6 : 8;
    const root = stalk(height);
    for (let i = 0; i < count; i++) {
      const a = (i * tau) / count;
      g.plush(
        a,
        root,
        0.264 + 0.014 * cos(i * 2.4),
        poppy ? 0.119 : 0.082,
        poppy ? 0.038 : 0.032,
        (poppy ? 0.11 : 0.026) + 0.046 * sin(a) + 0.02 * (i % 2),
        poppy ? -0.026 : 0.028,
        base,
        petal,
      );
    }
    // A golden dome nestles into the petal roots. The upper ring
    // remains in the far mesh to keep the yellow heart legible.
    const pollen = g.loft(8, 5, (j, a) => {
      const r = [0, 0.075, 0.087, 0.065, 0][j] * (sunflower ? 1.27 : 1);
      const h = [-0.032, 0.003, 0.055, 0.092, 0.109][j];
      const c = rgb(sunflower ? 0x471f18 : poppy ? 0x65273b : 0xec7924).lerp(
        rgb(
          sunflower ? 0x91451e : poppy ? 0xffbc47 : gold ? 0xffb438 : 0xffdf46,
        ),
        j * 0.25,
      );
      return [root[0] + r * cos(a), root[1] + h, root[2] + r * sin(a), c];
    });
    if (sunflower) g.bow(head, root);
    for (let i = 0; i < 8; i += 2)
      g.distant.push(pollen[2][(i + 2) % 8], pollen[2][i], pollen[4][0]);
  }
  return g.finish(spike ? 0.086 : 0.062);
}
const grass = grassTuft(),
  foliagePlant = plant("leaves");
const daisy = plant("daisy"),
  poppy = plant("poppy"),
  gold = plant("gold"),
  spike = plant("spike");
const sunHead = plant("sunflower");
sunHead.lodRange = 19;
const palette = [daisy, daisy, gold, poppy, spike];
// A little family of felt mushrooms nestles into each bank. Ripple the
// cream underside into gills and embroider ivory spots directly into the cap.
function toadstool() {
  const b = botany();
  const rings = [
    [0, -0.126, 0x684638],
    [0.091, -0.063, 0xa26b4a],
    [0.116, 0.065, 0xeab688],
    [0.114, 0.126, 0xffddb5],
    [0.09, 0.212, 0xffefcd],
    [0.078, 0.26, 0xd39872],
    [0.089, 0.289, 0xbc825b],
    [0.151, 0.305, 0xffe6c6],
    [0.224, 0.3, 0xffdca9],
    [0.239, 0.307, 0xba3340],
    [0.244, 0.321, 0xd63249],
  ];
  b.loft(24, rings.length + 9, (i, a) => {
    let r, h, tint;
    if (i < rings.length) {
      [r, h, tint] = rings[i];
      tint = rgb(tint);
      if (i === 7) tint.multiplyScalar(0.85 + 0.15 * cos(a * 12));
    } else {
      const t = (i - rings.length + 1) / 9;
      r = 0.244 * cos(t * PI * 0.5);
      h = 0.321 + 0.205 * sin(t * PI * 0.5);
      tint = rgb(0xe53543).lerp(rgb(0xff8156), t);
    }
    const x = r * cos(a),
      z = r * sin(a);
    return [
      x + 0.04 * sin(h * 5),
      h + 0.052 * z + 0.034 * r * sin(a * 3),
      z,
      tint,
    ];
  });
  const g = b.finish(0, false, true);
  // Print circles in cap space so the ivory spots hug the curved surface
  // without extra geometry or jagged boundaries from vertex painting.
  const mat = g.spray,
    prepare = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    prepare(shader);
    shader.vertexShader =
      "varying vec3 cap;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      cap = (position - vec3(.04*sin(5.*position.y),.321,0.))/vec3(.244,.205,.244);`,
      );
    shader.fragmentShader =
      "varying vec3 cap;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      if(cap.y>.02){
        vec3 n=normalize(cap);
        float angle=atan(n.z,n.x+.0001);
        float a=(1.-cos(8.*angle+.62))*.85 + pow(abs(n.y-.36)*6.8,2.);
        float b=(1.-cos(5.*angle+2.5))*.85 + pow(abs(n.y-.73)*7.1,2.);
        float dots=1.-smoothstep(.55,1.08,min(a,b));
        float ivory=max(dots,smoothstep(.967,.979,n.y));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.845,.62)*vColor.r,ivory);
      }`,
      );
  };
  mat.customProgramCacheKey = () => "mushroom";
  return g;
}
const mushroom = toadstool();
const fairyRings = [
  [-3.14, 11.21],
  [1.16, 13.43],
  [-4.42, 3.54],
  [5.51, 5.14],
  [9.24, 6.14],
  [5.41, -4.41],
  [12.32, -4.21],
  [-8.23, -9.6],
];
for (const [x, z] of fairyRings) {
  for (const [dx, dz, size, tilt] of [
    [0, 0, 1.08, -0.13],
    [-0.273, 0.114, 0.74, 0.12],
    [0.197, 0.248, 0.57, -0.2],
  ]) {
    const u = x + dx,
      v = z + dz,
      y = ground(u, v);
    if (road(u, v) < 1.405 || y < 0.47) continue;
    stamp(mushroom, 0xffffff, u, y, v, size, size, size, 0, z, tilt);
    pool(u, v, 0.31 * size, 0.52);
  }
}
function nearCaps(x, z) {
  return fairyRings.some(
    ([u, v]) => (x - u) ** 2 + (z - v - 0.09) ** 2 < 0.285,
  );
}
const keepClear = (x, z) =>
  atlas.distance(x, z) < 1.24 ||
  atlas.covers(x, z, 0.15) ||
  balletSite.covers(x, z, 0.09) ||
  beaconPath(x, z) < 1.17 ||
  (abs(x - 11) < 2.1 && z > -19 && z < -15.4) ||
  lawnEdge(x, z) < 0;
// Keep flower placement fixed when the individual grass blades change.
seed = 1837355476;
for (let i = 0; i < 47500; i++) {
  const x = rand() * 57 - 33,
    z = rand() * 73 - 36,
    y = ground(x, z);
  if (!plantable(x, y, z)) continue;
  const n = noise(x * 0.65, z * 0.65),
    size = 0.14 + n * 0.199 + rand() * 0.14;
  const color = rgb(0x498c61).lerp(
    rgb(0xc1db55),
    0.48 * n + 0.34 * rand() + 0.17 * noise(x * 2, z * 2),
  );
  const byCaps = nearCaps(x, z),
    porch = keepClear(x, z),
    angle = rand() * tau;
  if (!porch)
    stamp(
      grass,
      color,
      x,
      y,
      z,
      0.32,
      size * (byCaps ? 0.48 : 1),
      0.32,
      0,
      angle,
    );
  if (i % 11 === 0) {
    const s = 0.18 + rand() * 0.31;
    const turn = rand() * tau;
    if (!porch && !byCaps)
      stamp(foliagePlant, 0xe7fff1, x, y, z, s, s, s, 0, turn);
  }
}
// Keep tilted heads from growing through one another and record pollen
// positions on the broadest daisies as landing sites for bees.
const blossoms = [];
const flowerCells = new Map();
function makeRoom(center, radius) {
  const key = (x, z) => x + z * 1024;
  const x = Math.floor(center.x * 3),
    z = Math.floor(center.z * 3);
  for (let i = x - 1; i <= x + 1; i++)
    for (let j = z - 1; j <= z + 1; j++) {
      const cell = flowerCells.get(key(i, j));
      if (
        cell &&
        cell.some(([p, r]) => center.distanceToSquared(p) < (r + radius) ** 2)
      )
        return false;
    }
  const id = key(x, z);
  if (!flowerCells.has(id)) flowerCells.set(id, []);
  flowerCells.get(id).push([center, radius]);
  return true;
}
function flowerPatch(x, z, n, species, radius) {
  const scale = 0.77 + rand() * 0.45;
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
    const rx = rand() * 0.46 - 0.23,
      yaw = rand() * tau,
      rz = rand() * 0.34 - 0.17;
    if (keepClear(X, Z) || nearCaps(X, Z)) continue;
    const center = vec(0.128 * w, 1.063 * h, 0.009 * w)
      .applyEuler(new T.Euler(rx, yaw, rz, "YXZ"))
      .add(vec(X, y, Z));
    if (
      nearCaps(center.x, center.z) ||
      !makeRoom(center, (g === spike ? 0.13 : 0.234) * w)
    )
      continue;
    if (g === daisy && w > 0.44) blossoms.push(center);
    const tint =
      g === poppy
        ? rgb(0xff94cd).lerp(rgb(0xfffdbc), 0.5 + 0.5 * cos(X * 4 + Z * 2))
        : g === daisy
          ? rgb(0xffc7d8).lerp(rgb(0xfffdfd), noise(X * 1.6, Z * 1.6))
          : rgb(0xffffff);
    stamp(g, tint, X, y, Z, w, h, w, rx, yaw, rz);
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

// Group the new pastures into tufts, with the richest growth beside the trails.
seed = 39134567;
for (let i = 0; i < 126000; i++) {
  const x = rand() * 146 - 124,
    z = rand() * 250 - 125;
  if (!beyond(x, z) || x * x + z * z > 128 * 128) continue;
  const y = ground(x, z);
  if (!plantable(x, y, z)) continue;
  const trail = road(x, z) < 4.4;
  if (!trail && noise(x * 0.42, z * 0.42) < 0.32) continue;
  const size = 0.21 + rand() * 0.25;
  const c = rgb(0x489359).lerp(
    rgb(z > 49 ? 0xffc653 : 0xc7d85b),
    rand() * 0.65 + 0.16,
  );
  stamp(grass, c, x, y - 0.02, z, 0.42, size, 0.42, 0, rand() * tau);
  if (i % 18 === 0)
    stamp(foliagePlant, 0xe7fff1, x, y, z, size, size, size, 0, rand() * tau);
  if (i % (trail ? 12 : 46) === 0)
    flowerPatch(
      x,
      z,
      trail ? 10 : 6,
      pick(
        z < -45
          ? [spike, spike, poppy, daisy]
          : z > 46
            ? [gold, gold, poppy, daisy]
            : palette,
      ),
      1.25,
    );
  if (i % 413 === 0) {
    const s = 0.68 + rand() * 1.14;
    stamp(mushroom, 0xffffff, x, y, z, s, s, s, 0, z, rand() * 0.26 - 0.13);
    pool(x, z, 0.37 * s, 0.52);
  }
}
// Carry the wildflowers and short grass out to the headland. A strip
// of sand stays open for the swim across and the walk to the door.
seed = 5656681;
for (let i = 0; i < 720; i++) {
  const a = rand() * tau,
    r = 2.62 + 6.84 * rand();
  const x = beaconSite.x + r * cos(a),
    z = beaconSite.z + r * sin(a),
    y = ground(x, z);
  if (y < 0.08 || keepClear(x, z)) continue;
  const h = 0.14 + 0.25 * rand();
  stamp(
    grass,
    rgb(0x519357).lerp(rgb(0xc5de55), rand() * 0.78),
    x,
    y - 0.012,
    z,
    0.35,
    h,
    0.35,
    0,
    tau * rand(),
  );
  if (i % 52 === 0 && r > 3.5) flowerPatch(x, z, 7, pick(palette), 0.91);
}
for (const side of [-1, 1]) {
  for (let i = 0; i < 5; i++) {
    const { x, z } = beaconSite.point(
      2.85 + i * 1.35,
      side * (1.68 + rand() * 0.55),
    );
    flowerPatch(x, z, 12, [spike, daisy, gold, poppy, daisy][i], 0.73);
  }
}
// A lower band of sedge grows below the meadow's planting line. Use the
// actual triangles at the water's edge so tufts stay rooted on the slopes.
seed = 159137;
for (let i = 0; i < 6200; i++) {
  const x = 2 + rand() * 18,
    z = 3.9 + rand() * 20.5;
  const edge = bankDistance(x, z);
  if (edge < 0.16 || edge > 1.19 || road(x, z) < 1.55) continue;
  const y = wildlifeGround(x, z);
  if (y < 0.055 || y > 0.56) continue;
  const n = noise(x * 1.27, z * 1.27);
  const size = 0.11 + 0.19 * n + 0.1 * rand();
  const tint = rgb(0x398b61).lerp(rgb(0xb9db50), n * 0.73 + rand() * 0.21);
  stamp(grass, tint, x, y - 0.02, z, 0.29, size, 0.29, 0, rand() * tau);
  if (i % 6 === 0)
    stamp(foliagePlant, 0xddfdae, x, y, z, size, size, size, 0, rand() * tau);
  if (i % 16 === 0 && n > 0.4) {
    const flower = pick([gold, spike, daisy, poppy]);
    stamp(flower, 0xffefe3, x, y, z, 0.31, size * 1.55, 0.31, 0, rand() * tau);
  }
}
{
  const previous = seed;
  seed = 3953812;
  // Accents close to the camera use the existing instanced flower shader.
  // Lift the largest heads out of the grass and turn them toward the sea.
  for (const [x, z, r, n, plant] of [
    [37.4, -12, 1.67, 48, poppy],
    [35.8, -8.55, 1.12, 26, daisy],
    [36.6, -17, 1.39, 35, spike],
    [48.82, -15, 1.75, 44, poppy],
    [51.8, -14.5, 2.4, 59, gold],
    [53.59, -15, 1.63, 36, spike],
    [57, -11.7, 1.88, 36, daisy],
    [38, 16, 2, 38, spike],
    [45.6, 15, 2.1, 42, daisy],
    [74, 12, 2.3, 36, poppy],
    [80, 11, 2.3, 49, daisy],
    [75, 5, 3, 44, poppy],
    [48.66, 51.58, 2.1, 21, sunHead],
    [50.83, 48.36, 2.1, 23, sunHead],
    [54.67, 49, 2.37, 27, sunHead],
    [60, 54, 4, 43, sunHead],
    [58, 47, 3, 44, sunHead],
    [42, 51, 2.67, 22, sunHead],
    [46.9, 48, 1.83, 21, sunHead],
    [83, -42, 2.9, 56, spike],
    [77, -48, 2.9, 45, poppy],
    [81, -50, 3.8, 58, spike],
    [-87, 51, 2.4, 20, sunHead],
    [-91, 55, 2.3, 37, gold],
    [-118, -34, 3, 49, spike],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        b = r * Math.sqrt((i + 0.3) / n),
        u = x + b * sin(a),
        v = z + b * cos(a);
      const y = ground(u, v);
      if (y < 0.108 || atlas.distance(u, v) < 1.17 || coast.pier(u, v, 0.7))
        continue;
      const h = plant === sunHead ? 0.98 + 0.59 * rand() : 0.55 + 0.42 * rand();
      const w = plant === sunHead ? h * 0.75 : 0.55 + 0.36 * rand();
      stamp(
        plant,
        0xfff6e2,
        u,
        y,
        v,
        w,
        h,
        w,
        0.08 * sin(i),
        plant === sunHead ? 0.59 * cos(i) : tau * rand(),
        0.21 * sin(i * 0.62),
      );
      stamp(foliagePlant, 0xc3eb92, u, y, v, 0.51, 0.42, 0.51, 0, a);
    }
  }

  // Drifts of colour mark the way to each landing. Keeping the same
  // species over several bends makes each patch read at boat distance.
  function scatter(x, z, edge = false) {
    const y = ground(x, z);
    if (
      y < 0.115 ||
      atlas.distance(x, z) < 1.22 ||
      coast.pier(x, z, 0.94) ||
      atlas.covers(x, z, 0.04) ||
      (x < 24 && (!plantable(x, y, z) || !beyond(x, z)))
    )
      return;
    const h = 0.14 + rand() * 0.32;
    const sun = x > 23 && z > 38;
    stamp(
      grass,
      rgb(sun ? 0x83a44c : 0x469466).lerp(rgb(0xd0e365), rand() * 0.76),
      x,
      y - 0.025,
      z,
      0.42,
      h,
      0.42,
      0,
      rand() * tau,
    );
    if (rand() < (edge ? 0.14 : 0.042)) {
      const plant = sun ? gold : z < -20 ? spike : x > 61 ? poppy : daisy;
      flowerPatch(
        x,
        z,
        edge ? 10 : 6,
        rand() < 0.72 ? plant : pick(palette),
        edge ? 0.76 : 0.6,
      );
    }
  }
  for (let i = 0; i < 33700; i++) {
    const x = 24 + 120 * rand(),
      z = -137 + 255 * rand();
    scatter(x, z);
  }
  for (const trail of atlas.trails)
    atlas.trace(trail, false, 0.38, (x, z) => {
      for (let i = 0; i < 5; i++) {
        const a = rand() * tau,
          d = 1.6 + rand() * 2.2;
        scatter(x + sin(a) * d, z + cos(a) * d, true);
      }
    });
  // Reeds, wild roses and pale sea holly along the waterline.
  for (let i = 0; i < 33500; i++) {
    const x = rand() * 288 - 144,
      z = rand() * 288 - 144,
      y = ground(x, z);
    if (
      y < 0.092 ||
      y > 0.37 ||
      coast.pier(x, z, 2) ||
      atlas.covers(x, z) ||
      abs(z) < 6 ||
      (abs(x) < 20 && abs(z) < 35) ||
      noise(x * 0.16, z * 0.16) < 0.48
    )
      continue;
    scatter(x, z, true);
  }
  // Fine patches of grass and sea pinks along the inhabited banks.
  for (const [x, z, r] of [
    [35, -14, 9],
    [54, -15, 10],
    [43, 17, 9],
    [80, 7, 10],
    [49, 51, 10],
    [83, -44, 8],
    [42, -60, 10],
    [-87, 52, 9],
    [44, 94, 8],
    [106, 6, 9],
  ]) {
    for (let i = 0; i < 1700; i++) {
      const a = i * 2.4,
        d = r * Math.sqrt(i / 1700);
      scatter(x + d * sin(a), z + d * cos(a));
    }
  }
  seed = previous;
}
flowerCells.clear();

// Plants and gravel keep their artist-authored offsets from the soil. Index the
// existing batches by small patches, then revisit only patches under the brush.
const meadowRoots = (() => {
  const regions = new Map();
  let oldCells = {},
    oldObjects = {};
  const key = (x, z) => Math.floor(x / 4) + 128 * Math.floor(z / 4);
  function region(x, z) {
    const id = key(x, z);
    if (!regions.has(id))
      regions.set(id, { plots: new Set(), shrubs: [], rocks: [] });
    return regions.get(id);
  }
  function bind(obj, geo) {
    const plot = { obj, pebble: geo === rock, boulder: geo === stone };
    const m = obj.instanceMatrix.array;
    for (let i = 0; i < m.length; i += 16)
      region(m[i + 12], m[i + 14]).plots.add(plot);
  }
  function attach(shrub, obj, i) {
    if (!shrub.parts) {
      shrub.parts = [];
      region(shrub.x, shrub.z).shrubs.push(shrub);
    }
    shrub.parts.push({ obj, i, y: obj.instanceMatrix.array[i * 16 + 13] });
  }
  // Existing stone and bush colliders precede the authored buildings. The
  // camera checks their top edge as well as their radius when choosing a view.
  function rootObstacles() {
    for (const entry of lowObstacles) {
      const [x, z, r, top] = entry;
      if (!entry.rooted) continue;
      region(x, z).rocks.push({ entry, top });
    }
  }
  function cover({ kind, x, z, turn }, add) {
    if (kind === "stump") return;
    if (kind === "tree") {
      add(x, z, 0.49, 0.49, true);
      return;
    }
    if (Object.hasOwn(landmarks.defaults, kind)) {
      for (const c of landmarks.footprint(kind, x, z, turn))
        add(c.x, c.z, c.r + 0.09, c.r + 0.09, true);
      return;
    }
    const spec = gardenArt.kinds[kind];
    if (!spec) return;
    const edge = kind === "picnic" || kind === "stepping" ? 0.51 : 0.38;
    add(
      x,
      z,
      (turn % 2 ? spec.d : spec.w) * edge,
      (turn % 2 ? spec.w : spec.d) * edge,
      false,
    );
  }
  let previousShore = [];
  function apply(objects, cells) {
    const dirty = new Set();
    function visit(x, z, w, d, fn) {
      for (let i = Math.floor((x - w) / 4); i <= Math.floor((x + w) / 4); i++)
        for (let j = Math.floor((z - d) / 4); j <= Math.floor((z + d) / 4); j++)
          fn(i + j * 128);
    }
    const mark = (x, z, w, d) => visit(x, z, w, d, (k) => dirty.add(k));
    if (previousShore !== atlas.foundations) {
      for (const list of [previousShore, atlas.foundations])
        for (const code of list) {
          const r = max(4, ((code >> 16) & 15) + 1);
          mark((code & 255) - 128, ((code >> 8) & 255) - 128, r, r);
        }
      previousShore = atlas.foundations;
    }
    // Grading can reach along the shoulder of an existing terrace. Follow
    // the exact changed rows, including the half-square between samples.
    for (const { x, z, end } of softGround.changed)
      mark((x + end) / 2, z, (end - x) / 2 + 0.5, 0.5);
    if (cells !== oldCells) {
      for (const id of new Set([
        ...Object.keys(cells),
        ...Object.keys(oldCells),
      ])) {
        const before = oldCells[id],
          after = cells[id];
        if (
          (before?.[1] || 0) === (after?.[1] || 0) &&
          before?.[3] === after?.[3]
        )
          continue;
        const [x, z] = id.split(",").map(Number);
        mark(x, z, 0.5, 0.5);
      }
    }
    if (objects !== oldObjects) {
      for (const id of new Set([
        ...Object.keys(objects),
        ...Object.keys(oldObjects),
      ])) {
        const a = oldObjects[id],
          b = objects[id];
        if (
          a?.x === b?.x &&
          a?.z === b?.z &&
          a?.turn === b?.turn &&
          a?.kind === b?.kind
        )
          continue;
        if (a) cover(a, mark);
        if (b) cover(b, mark);
      }
    }
    oldCells = cells;
    oldObjects = objects;
    if (!dirty.size) return;
    const cleared = new Map(),
      plots = new Set();
    for (const obj of Object.values(objects))
      cover(obj, (x, z, w, d, round) =>
        visit(x, z, w, d, (id) => {
          if (!dirty.has(id)) return;
          if (!cleared.has(id)) cleared.set(id, []);
          cleared.get(id).push({ x, z, w, d, round });
        }),
      );
    const delta = (x, z) => ground(x, z) - softGround.natural(x, z);
    for (const id of dirty) {
      const area = regions.get(id);
      if (!area) continue;
      for (const plot of area.plots) plots.add(plot);
      for (const shrub of area.shrubs) {
        const lift = delta(shrub.x, shrub.z),
          underwater = ground(shrub.x, shrub.z) < 0.1;
        for (const p of shrub.parts) {
          p.obj.instanceMatrix.array[p.i * 16 + 13] = underwater
            ? -60
            : p.y + lift;
          p.obj.instanceMatrix.needsUpdate = true;
        }
      }
      for (const { entry, top } of area.rocks) {
        const [x, z] = entry;
        const submerged = ground(x, z) < (entry.shrub ? 0.1 : -0.15);
        const hidden = submerged || (atlas.retained(x, z) && entry.seaside);
        if (hidden !== !!entry.hidden) {
          const index = lowObstacles.indexOf(entry);
          if (hidden && index !== -1) lowObstacles.splice(index, 1);
          if (!hidden && index === -1) lowObstacles.push(entry);
          entry.hidden = hidden;
        }
        entry[3] = top + delta(x, z);
      }
    }
    for (const plot of plots) {
      const attr = plot.obj.instanceMatrix,
        m = attr.array;
      // Preserve only y and only in patches that a walker actually edits.
      if (!plot.base) {
        plot.base = new Float32Array(plot.obj.count);
        for (let i = 0; i < plot.base.length; i++)
          plot.base[i] = m[i * 16 + 13];
        plot.obj.boundingSphere.radius += 1.3;
      }
      let changed = false;
      for (let i = 0; i < plot.base.length; i++) {
        const j = i * 16 + 13,
          x = m[j - 1],
          z = m[j + 1],
          id = key(x, z);
        if (!dirty.has(id)) continue;
        let hidden =
          ground(x, z) < -0.15 || (atlas.retained(x, z) && plot.boulder);
        if (!plot.boulder) {
          hidden =
            ground(x, z) <= 0 ||
            (voxels.count > 0 &&
              !!Number(voxels.stack(x, z)[voxels.baseLayer(x, z)]));
          const paint = softGround.paint(x, z);
          hidden ||= plot.pebble ? paint === 1 : paint >= 2;
          const beds = cleared.get(id);
          if (beds)
            for (const b of beds) {
              const u = x - b.x,
                v = z - b.z;
              if (
                b.round
                  ? u * u + v * v < b.w * b.w
                  : abs(u) <= b.w && abs(v) <= b.d
              ) {
                hidden = true;
                break;
              }
            }
        }
        const y = hidden ? -10 : Math.fround(plot.base[i] + delta(x, z));
        if (m[j] === y) continue;
        m[j] = y;
        changed = true;
      }
      if (changed) attr.needsUpdate = true;
    }
  }
  return { bind, attach, apply, rootObstacles };
})();
