const shore = (z) =>
  24 + 1.48 * sin(0.205 * z) + 0.61 * cos(0.36 * z) - 1.9 * smooth(-z / 16);
const valleyRadius = 124;
// All doors, stairs, landings and navigation use this one local frame.
// Positive distance points out of the tower towards the mainland.
const beaconSite = {
  x: 40,
  z: -59,
  yaw: -0.52,
  y: 0.51,
  doorRadius: 2.52,
  get floor() {
    return this.y + 0.369;
  },
  get deck() {
    return this.y + 11.142;
  },
  point(distance, side = 0) {
    return {
      x: this.x + distance * sin(this.yaw) + side * cos(this.yaw),
      z: this.z + distance * cos(this.yaw) - side * sin(this.yaw),
    };
  },
  get beach() {
    return this.point(43);
  },
};
// The coastline is a beach, so the eastern limit now lies out at sea.
const inValley = (x, z) =>
  x * x + z * z < valleyRadius * valleyRadius && x < 60;
function beaconPath(x, z) {
  if (x < 15 || z > -16 || z < -64) return Infinity;
  const u = x - beaconSite.x,
    v = z - beaconSite.z,
    along = u * sin(beaconSite.yaw) + v * cos(beaconSite.yaw),
    side = u * cos(beaconSite.yaw) - v * sin(beaconSite.yaw);
  return max(abs(side), -along, along - 44);
}
// Every bridge uses the same local arch and landing profile.
const bridgeOffsets = [0, -48, -96];
const nearestBridge = (x) =>
  bridgeOffsets[clamp(Math.round((1.62 - x) / 48), 0, 2)];
const river = (x) =>
  1.9 *
  sin((x - 2) * 0.26) *
  smooth((abs(x - nearestBridge(x) - 1.62) - 3.4) / 6.6);
const ringTrail = (x, z) => hypot(x, z) - 98 - 3 * sin(x * 0.11 + z * 0.073);
const millSites = [
  [-53, 59],
  [-73, -42],
  [5, -91],
];
const beyond = (x, z) => x < -31 || abs(z) > 35;
const westLane = (z) =>
  -46.38 -
  0.3 * clamp(z, -7, 7) +
  4 * sin(0.108 * z) * smooth((abs(z) - 7) / 12);
const riverside = (x) => 14 + 2.6 * sin(0.12 * x) + sin(x * 0.26);
const northLane = (z) =>
  10.5 -
  6.2 * smooth((-z - 14) / 6) +
  6.2 * smooth((-z - 24) / 10) +
  1.4 * sin(z * 0.13);
const hillRoad = (x, z) =>
  min(
    abs(ringTrail(x, z)),
    x < 2 ? abs(abs(z) - riverside(x)) : 99,
    abs(x - westLane(z)) + 3 * smooth((abs(z) - 84) / 5),
    abs(x + 94.38 + 0.3 * clamp(z, -7, 7)) + 3 * smooth((abs(z) - 15) / 5),
    x < 15
      ? abs(abs(z) - 58 - 3.8 * sin(x * 0.103) - 1.9 * cos(x * 0.21)) +
          3 * smooth((-x - 79) / 6)
      : 99,
    z < -13 ? abs(x - northLane(z)) : 99,
  );
const bridgeX = (z) => 1.62 - 0.3 * z;
const path = (z) =>
  z > 5
    ? 0.12 - 1.11 * sin((z - 5) * 0.243) + 0.55 * sin((z - 5) * 0.46)
    : z < -5
      ? 3.12 + 7.88 * smooth((-z - 5) / 14) + 1.03 * sin((-z - 5) * 0.36)
      : bridgeX(z);
const lilyTrail = (z) =>
  18.45 + 0.25 * sin((z - 14) * 0.7) - 1.94 * smooth((z - 17.5) / 7);
const road = (x, z) =>
  min(
    hillRoad(x, z),
    abs(x - path(z)) * (z < -6 ? 0.83 : 1),
    // A fork in the starting path leads down to the first lily. Carve
    // both banks so the route continues towards the coastal trail.
    x > -1 && x < 5 ? 1.32 * abs(z - 13.68 + 0.29 * sin(0.94 * x)) : 99,
    x > 14 && x < 21
      ? 1.37 * abs(x - lilyTrail(z)) + max(0, 14.1 - z, z - 25.5)
      : 99,
    x > 2 ? abs(z + 6.6 + 1.7 * sin(x * 0.38)) : 99,
    z < -6 ? abs(x - shore(z) + 5.24 + 0.28 * sin(z * 0.53)) + 0.31 : 99,
    // Take the south trail around the lake to the coastal meadow.
    x > 0
      ? abs(
          z -
            20 -
            2 * cos(x * 0.29) -
            7.7 * smooth((x - 1) / 8) * smooth((21 - x) / 7),
        )
      : 99,
  );
// The trail tucks under the bridge landing and tapers at the lookouts.
// Keep the planting margin clear so the walkers can see out to sea.
function trailWidth(x, z) {
  const underDeck =
    smooth((bridgeEnd - 0.41 - abs(along(x, z))) / 1.49) *
    (1 - smooth((abs(across(x, z)) - 2) / 1.5));
  return min(
    3,
    beaconPath(x, z) * 1.13,
    road(x, z) +
      2.12 * max(underDeck, smooth((5.06 - abs(z)) / 1.49)) +
      2.4 * smooth((4.92 - shore(z) + x) / 2.26) +
      2.8 * smooth((hypot(x, z) - 112) / 5),
  );
}
// The pond and river share one surface at sea level. The leaf positions
// also drive the little pools of shade and skirts of foam on that surface.
const lilyPond = { x: 10.85, z: 15.6, width: 7.24, depth: 7.6 };
const lilyPads = [
  // x, z, radius, rotation
  [5.52, 13.7, 0.83, 1.3],
  [7.49, 12.71, 0.94, -1.7],
  [9.77, 11.99, 1.02, 2.25],
  [11.9, 12.9, 0.9, -2.16],
  [13.96, 13.82, 0.86, 0.57],
  [16.29, 14.24, 0.94, 1.86],
];
function pondRadius(a) {
  return (
    1 + 0.045 * sin(3 * a - 0.5) + 0.032 * cos(5 * a + 0.6) + 0.018 * sin(8 * a)
  );
}
function pondEdge(x, z) {
  const u = (x - lilyPond.x) / lilyPond.width,
    v = (z - lilyPond.z) / lilyPond.depth;
  if (abs(u) > 2 || abs(v) > 2) return Infinity;
  return (hypot(u, v) - pondRadius(Math.atan2(v, u))) * lilyPond.depth;
}
// Two gently curved channels wrap around the old birch and rejoin the
// river upstream and downstream. Round the corners where the waters meet.
function channelDistance(x, z) {
  const t = clamp(z, 1, 11);
  const west = hypot(x - 6.64 + 0.47 * sin(0.66 * t), z - t) - 1.56;
  const east = hypot(x - 13.62 - 0.51 * cos(0.64 * t), z - t) - 1.78;
  return min(west, east);
}
function bankDistance(x, z) {
  if (x < -0.5 || x > 23 || z < -5 || z > 28) return Infinity;
  const edge = pondEdge(x, z);
  if (z > 16) return edge;
  const channel = channelDistance(x, z);
  return (
    min(edge, channel) - 0.26 * max(0, 1 - abs(edge - channel) / 1.04) ** 2
  );
}
// The house, garden, and the three decks need level landings. Ease into
// each one well outside its footprint, so none of them sits on a lip.
const frontLawn = { x: 13, z: -9, y: 0.19 };
const lawnEdge = (x, z) =>
  max(abs(x - frontLawn.x) - 4.17, abs(z - frontLawn.z) - 3.17);
const along = (x, z) => z - ((x - nearestBridge(x) - bridgeX(z)) * 0.3) / 1.09;
const across = (x, z) => (x - nearestBridge(x) - bridgeX(z)) / Math.sqrt(1.09);
const bridgeEnd = 7.62,
  landingHeight = 0.49;
const onBridge = (x, z) =>
  abs(across(x, z)) < 1.825 && abs(along(x, z)) < bridgeEnd;
// A broad middle with softened transitions to the planks at both ends.
// The same curve drives the boards, railings, collision and camera.
function span(z) {
  const shoulder = 0.57,
    t = min(bridgeEnd, abs(z)),
    d = bridgeEnd - t;
  const rise =
    t < shoulder
      ? bridgeEnd - shoulder - (t * t) / (2 * shoulder)
      : d < shoulder
        ? (d * d) / (2 * shoulder)
        : d - shoulder / 2;
  return landingHeight + (1.525 * rise) / (bridgeEnd - shoulder);
}
function profile(x, z) {
  const radius = hypot(x, z);
  // Long, low folds keep the view gently rolling across the fields.
  const roll =
    0.54 * sin(0.074 * x + 0.054 * z) +
    0.46 * cos(0.091 * z - 0.039 * x) +
    0.31 * sin(0.136 * x - 0.092 * z) +
    0.58 * (noise(0.037 * x, 0.037 * z) - 0.5);
  const fields = 1.04 + 0.29 * roll;
  const pasture = 2.55 + roll + 1.25 * smooth((radius - 100) / 32);
  let y = fields + (pasture - fields) * smooth((radius - 20) / 35);
  for (const [u, v] of millSites) {
    const d = hypot(x - u, z - v);
    if (d < 18) {
      const pad = u > 0 ? 1.37 : 2.55;
      y += (pad - y) * (1 - smooth((d - 3.8) / 14));
    }
  }
  // Take the lower profile at the water's edge. The pond, channels and
  // river stay at the same sea level right through their junctions.
  const bank = min(
    abs(z - river(x)) - 3.24,
    shore(z) - x - 0.86,
    bankDistance(x, z),
  );
  const beach = bank * 0.133;
  const overlap = max(0, 0.27 - abs(y - beach));
  y = min(y, beach) - (overlap * overlap) / (4 * 0.27);
  const house = hypot(x - 11, z + 22);
  if (house < 11) y += (0.79 - y) * (1 - smooth((house - 4.45) / 6.55));
  const lawn = lawnEdge(x, z);
  if (lawn < 4.2) y += (frontLawn.y - y) * (1 - smooth((lawn - 0.4) / 3.8));
  if (abs(z) < 15) {
    const distance = max(
      abs(across(x, z)) - 2.22,
      abs(abs(along(x, z)) - bridgeEnd) - 0.72,
    );
    if (distance < 2.95)
      y += (landingHeight - y) * (1 - smooth((distance + 0.18) / 3.13));
  }
  if (x > 23 && abs(z - beaconSite.z) < 20) {
    // Roll the flat doorstep into a gently scalloped beach. Using the
    // main mesh keeps the render, swimming and both players' feet in sync.
    const u = x - beaconSite.x,
      v = z - beaconSite.z,
      d = hypot(u, v);
    const edge =
      (0.48 * sin(0.59 * u + 0.21 * v) + 0.39 * cos(0.42 * v - 0.29 * u)) *
      smooth((d - 5) / 4);
    const r = max(0, d + edge - 3.52);
    y = max(y, beaconSite.floor - 0.133 * (r < 1.6 ? (r * r) / 3.2 : r - 0.8));
  }
  return max(-1.22, y);
}

// Grade the mesh once at load time. Limiting the height change along
// both axes bounds the slope on both triangles of every half-unit square,
// including diagonals where the profiles for two landmarks meet.
function grades(width, height, x0, z0, step) {
  const stride = width + 1,
    values = new Float32Array(stride * (height + 1));
  for (let j = 0, k = 0; j <= height; j++)
    for (let i = 0; i <= width; i++)
      values[k++] = profile(x0 + i * step, z0 + j * step);
  // Soften the joins. Keep the border samples in their own rows.
  const tmp = new Float32Array(values.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < values.length; i++) {
      const col = i % stride;
      tmp[i] =
        col === 0 || col === width
          ? values[i]
          : (values[i - 1] + 2 * values[i] + values[i + 1]) * 0.25;
    }
    for (let i = stride; i < values.length - stride; i++)
      values[i] = (tmp[i - stride] + 2 * tmp[i] + tmp[i + stride]) * 0.25;
  }
  for (let row = 0; row <= height; row++) {
    const z = z0 + row * step;
    if (abs(z) > 13) continue;
    for (let col = 0; col <= width; col++) {
      const i = row * stride + col,
        x = x0 + col * step;
      if (lawnEdge(x, z) <= 0) values[i] = frontLawn.y;
      if (abs(abs(along(x, z)) - bridgeEnd) < 0.66 && abs(across(x, z)) < 2.48)
        values[i] = landingHeight;
    }
  }
  const rise = 0.139 * step,
    diagonal = rise * Math.SQRT2;
  for (const direction of [1, -1]) {
    for (let row = 0; row <= height; row++) {
      const start = (direction > 0 ? row : height - row) * stride;
      for (let col = 0; col <= width; col++) {
        const i = start + (direction > 0 ? col : width - col);
        if (col) values[i] = min(values[i], values[i - direction] + rise);
        if (row) {
          const prev = i - direction * stride;
          values[i] = min(values[i], values[prev] + rise);
          if (col)
            values[i] = min(values[i], values[prev - direction] + diagonal);
          if (col < width)
            values[i] = min(values[i], values[prev + direction] + diagonal);
        }
      }
    }
  }
  return values;
}
// Feet use the upper deck. A swimmer already in the river continues
// beneath the arch, including when both players share the same x and z.
const floor = (x, z, swimming = false) =>
  !swimming && onBridge(x, z) ? span(along(x, z)) : max(0, ground(x, z));
// Successive upholstered ridges. Each crest has its own outline and colour,
// with a low saddle in the middle to frame the moon over the bridge.
function hills() {
  const pos = [],
    tint = [],
    indices = [];
  const columns = 336;
  // Small groves trace the crests beyond the explorable forest. They
  // share one silhouette and vary according to the slope beneath them.
  const copse = new T.SphereGeometry(1, 7, 5),
    bud = copse.attributes.position;
  for (let i = 0; i < bud.count; i++) {
    const h = bud.getY(i);
    bud.setXYZ(
      i,
      bud.getX(i) * (1 - 0.21 * h),
      h,
      bud.getZ(i) * (1 - 0.21 * h),
    );
  }
  copse.computeVertexNormals();
  copse.spray = new T.MeshLambertMaterial();
  for (const [radius, rise, width, foot, crown] of [
    [149, 27, 24, 0x367450, 0x9cc661],
    [170, 35, 29, 0x286463, 0x6ab492],
    [202, 49, 40, 0x346386, 0x95c6d5],
  ]) {
    for (let i = 0; i <= columns; i++) {
      const a = (i * tau) / columns;
      const dx = sin(a),
        dz = -cos(a);
      const n = noise(dx * 6 + radius, dz * 6);
      const h =
        rise * (0.56 + 0.48 * n + 0.14 * noise(dx * 20, dz * 20 + radius));
      const crest = radius + 4 * sin(6 * a + radius) + 3 * n;
      const saddle = 0.64 + 0.36 * smooth(abs(dx + 0.021) / 0.29);
      const end = 1 - smooth((dx - 0.055) / 0.39);
      for (let j = 0; j <= 20; j++) {
        const t = (j - 10) * 0.1;
        const r = crest + width * t;
        const x = dx * r,
          z = dz * r;
        const fold = noise(x * 0.088, z * 0.088);
        const cushion = 1 - smooth(abs(t));
        const y = -3 + (3 + h * saddle) * end * cushion * (0.92 + 0.19 * fold);
        if (
          radius === 149 &&
          i < columns &&
          j >= 7 &&
          j <= 10 &&
          fold > 0.6 &&
          y > 6.1
        ) {
          const r = 0.44 + 1.23 * noise(x * 0.66, z * 0.57);
          const warmth = noise(z * 0.41, x * 0.33);
          stamp(
            copse,
            rgb(0x356856).lerp(rgb(0x83a449), warmth),
            x,
            y + r * 0.26,
            z,
            r * 0.96,
            r * (1.51 - 0.7 * warmth),
            r * 0.89,
          );
        }
        const col = rgb(foot).lerp(
          rgb(crown),
          smooth(cushion * 0.56 + fold * 0.94 - 0.31),
        );
        const k = pos.length / 3;
        pos.push(x, y, z);
        tint.push(
          ...col
            .multiplyScalar(0.84 + 0.2 * noise(0.25 * x, 0.25 * z))
            .toArray(),
        );
        if (i && j) indices.push(k - 22, k - 1, k, k - 22, k, k - 21);
      }
    }
  }
  const ridgeGeo = new T.BufferGeometry();
  ridgeGeo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  ridgeGeo.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  ridgeGeo.setIndex(indices);
  ridgeGeo.computeVertexNormals();
  const range = mesh(
    scene,
    ridgeGeo,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    0,
    0,
    0,
  );
  range.castShadow = range.receiveShadow = false;
}
hills();
// All objects in contact with the earth contribute a penumbra to this map.
const shadeSize = 2048,
  shadeData = new Uint8Array(shadeSize * shadeSize).fill(255);
const groundShade = new T.DataTexture(
  shadeData,
  shadeSize,
  shadeSize,
  T.RedFormat,
);
groundShade.magFilter = groundShade.minFilter = T.LinearFilter;
groundShade.needsUpdate = true;
function pool(x, z, r, density = 0.5) {
  const a = shadeSize / 2 + x * 6.4,
    b = shadeSize / 2 + z * 6.4,
    R = max(1, r * 6.4);
  for (let j = max(0, Math.floor(b - R)); j <= min(shadeSize - 1, b + R); j++)
    for (
      let i = max(0, Math.floor(a - R));
      i <= min(shadeSize - 1, a + R);
      i++
    ) {
      const ds = ((i - a) ** 2 + (j - b) ** 2) / (R * R);
      if (ds < 1) shadeData[i + shadeSize * j] *= 1 - density * (1 - ds) ** 2;
    }
}
const contact = [{ value: vec() }, { value: vec(300, 300, 300) }];
// The same low, soft shadows follow the soles from dirt onto the raised deck.
const footfalls = {
  value: Array.from({ length: 4 }, () => vec(300, 300, 300)),
};
const contactShader = `
  uniform vec3 foot1,foot2,footfalls[4];
  float occlusionAt(vec3 p){
    const float rigScale=${puppetScale};
    vec3 a=(p-foot1)/rigScale, b=(p-foot2)/rigScale;
    float torso=min(dot(a,a),dot(b,b));
    if(torso>2.25) return 1.;
    float heel=1.;
    for (int i=0;i<4;i++){
      vec3 delta=(p-footfalls[i])/rigScale;
      delta.y*=2.6;
      heel=min(heel,dot(delta,delta));
    }
    return (1.-.61*exp(-torso*3.4))*(1.-.69*exp(-heel*19.));
  }
`;
function soil() {
  const terrain = new T.PlaneGeometry(216, 320, 432, 640)
    .rotateX(-PI / 2)
    .translate(-52, 0, 0);
  const p = terrain.attributes.position,
    cols = [];
  const { widthSegments: width, heightSegments: height } = terrain.parameters;
  const stride = width + 1,
    x0 = p.getX(0),
    z0 = p.getZ(0),
    step = p.getX(1) - x0;
  const elevations = grades(width, height, x0, z0, step);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = elevations[i];
    p.setY(i, y - 16 * smooth((hypot(x, z) - 139) / 19));
    cols.push(
      trailWidth(x, z),
      noise(x * 0.17, z * 0.17),
      smooth((y + 0.019) / 0.163),
    );
  }
  terrain.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  terrain.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    roughness: 0.96,
    vertexColors: true,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      grainMap: { value: grainMap },
      shadeMap: { value: groundShade },
      foot1: contact[0],
      foot2: contact[1],
      footfalls,
    });
    shader.vertexShader =
      "varying vec3 location; varying float slope;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocation=position; slope=normal.y;",
      );
    shader.fragmentShader =
      `varying vec3 location; varying float slope;
    uniform sampler2D grainMap,shadeMap;
    ${contactShader}
    ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      // Feed vertical distance into the lookup too, so steep banks get
      // the same short nap as the meadow instead of stretched stripes.
      vec2 uv=location.xz+location.y*vec2(.21,.33);
      vec3 broad=texture2D(grainMap,uv*.068).rgb;
      vec3 nap=texture2D(grainMap,uv*.381).rgb;
      vec3 fuzz=texture2D(grainMap,uv*vec2(.73,1.52)).rgb;
      float edge=vColor.r+(broad.r-.5)*.8+(nap.r-.5)*.44+(broad.g-.5)*.111;
      float turf=smoothstep(1.16,1.56,edge);
      float shoulder=smoothstep(.72,1.23,edge)*(1.-turf);
      float tuft=smoothstep(.35,.8,broad.r*.52+vColor.g*.36+nap.r*.26);
      vec3 grass=mix(vec3(.073,.21,.046),vec3(.412,.588,.105),tuft);
      // Heather beyond the north fields and warm, honey-coloured southern downs.
      grass=mix(grass,vec3(.46,.29,.51)*(.5+tuft*.94),.56*smoothstep(43.,80.,-location.z)*smoothstep(.2,.8,broad.r));
      grass=mix(grass,vec3(.74,.49,.114)*(.52+tuft*.8),.54*smoothstep(43.,78.,location.z));
      vec3 sand=mix(vec3(.47,.223,.126),vec3(.92,.637,.386),
          smoothstep(.16,.76,.61*broad.r+.32*nap.r+.1*nap.g));
      sand*=1.-.16*shoulder;
      grass+=vec3(.125,.111,.008)*(1.-smoothstep(1.38,1.77,edge));
      float shade=texture2D(shadeMap,.5+location.xz/320.).r;
      float fleck=.67*nap.g+.33*fuzz.g;
      float value=.735+.182*nap.r+.131*fleck+.108*fuzz.b+.089*broad.g;
      // Wet umber at the water, pale moss at the high tide mark.
      vec3 mud=mix(vec3(.126,.071,.061),vec3(.366,.302,.173),broad.r);
      diffuseColor.rgb=mix(mud,mix(sand,grass,turf),vColor.b);
      float rockFace=1.-smoothstep(.38,.64,slope+.23*(broad.r-.5));
      vec3 bluff=mix(vec3(.276,.243,.281), vec3(.45,.358,.30),nap.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,bluff,rockFace*vColor.b);
      diffuseColor.rgb*=value*(.15+.85*shade)*(1.-turf*.31);
      diffuseColor.rgb*=occlusionAt(location);
    `,
      );
  };
  // Keep the continuous surface and its shared normals. Give the renderer
  // bounds for each patch so it can skip the hills outside the view.
  const patch = 128;
  const point = vec();
  for (let row = 0; row < height; row += patch) {
    for (let col = 0; col < width; col += patch) {
      // Skip the submerged extension north and south of the island.
      if (
        x0 + col * step >= 32 &&
        (z0 + (row + patch) * step < beaconSite.z - 14 ||
          z0 + row * step > beaconSite.z + 14)
      )
        continue;
      const w = min(patch, width - col),
        h = min(patch, height - row);
      const tile = new T.BufferGeometry();
      for (const [name, attr] of Object.entries(terrain.attributes))
        tile.setAttribute(name, attr);
      const indices = new Uint32Array(6 * w * h);
      const bounds = new T.Box3();
      for (let j = 0; j <= h; j++) {
        const start = (row + j) * width + col;
        if (j < h)
          indices.set(
            terrain.index.array.subarray(start * 6, (start + w) * 6),
            j * w * 6,
          );
        for (let i = 0; i <= w; i++)
          bounds.expandByPoint(
            point.fromBufferAttribute(p, start + row + j + i),
          );
      }
      tile.setIndex(new T.BufferAttribute(indices, 1));
      tile.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
      mesh(scene, tile, mat, 0, 0, 0).castShadow = false;
    }
  }
  // Return the height of the actual rendered triangle under a little paw.
  // This avoids recomputing the full noise and trail functions for every
  // footstep and every sample used to tilt the animal's soft shadow.

  return function surfaceHeight(x, z) {
    const col = (x - x0) / step,
      row = (z - z0) / step;
    if (col < 0 || row < 0 || col >= width || row >= height)
      return profile(x, z);
    const i = Math.floor(col),
      j = Math.floor(row),
      k = j * stride + i;
    const u = col - i,
      v = row - j;
    const a = p.getY(k + 1),
      b = p.getY(k + stride);
    if (u + v <= 1) return (1 - u - v) * p.getY(k) + a * u + b * v;
    return (u + v - 1) * p.getY(k + stride + 1) + a * (1 - v) + b * (1 - u);
  };
}
const ground = soil(),
  wildlifeGround = ground;
function border(x, z) {
  return 1.54 + 0.147 * sin(x * 1.67 + z * 2.43) + 0.098 * cos(z * 4.62);
}
function plantable(x, y, z) {
  return (
    y > 0.085 &&
    road(x, z) > border(x, z) &&
    hypot(x - 11, z + 22) > 3.4 &&
    !(abs(along(x, z)) < bridgeEnd + 0.18 && abs(across(x, z)) < 1.96)
  );
}
