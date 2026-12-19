const shore = (z) =>
  24 + 1.48 * sin(0.205 * z) + 0.61 * cos(0.36 * z) - 1.9 * smooth(-z / 16);
const river = (x) => 1.9 * sin((x - 2) * 0.26) * smooth(abs(x - 2) / 10);
const bridgeX = (z) => 1.62 - 0.3 * z;
const path = (z) =>
  z > 5
    ? 0.12 - 1.11 * sin((z - 5) * 0.243) + 0.55 * sin((z - 5) * 0.46)
    : z < -5
      ? 3.12 + 7.88 * smooth((-z - 5) / 14) + 1.03 * sin((-z - 5) * 0.36)
      : bridgeX(z);
const road = (x, z) =>
  min(
    abs(x - path(z)) * (z < -6 ? 0.83 : 1),
    x > 2 ? abs(z + 6.6 + 1.7 * sin(x * 0.38)) : 99,
    z < -6 ? abs(x - shore(z) + 5.24 + 0.28 * sin(z * 0.53)) + 0.31 : 99,
    x > 0 ? abs(z - 20 - 2 * cos(x * 0.29)) : 99,
  );
// The trail tucks under the bridge landing and tapers at the lookouts.
// Keep the planting margin clear so the walkers can see out to sea.
function trailWidth(x, z) {
  return min(
    3,
    road(x, z) +
      2.12 * smooth((5.06 - abs(z)) / 1.49) +
      2.4 * smooth((4.92 - shore(z) + x) / 2.26) +
      2.8 * smooth((abs(z) - 33.2) / 4.7),
  );
}
const ridge = (x, z) => smooth((hypot(x, z) - 28) / 30);
function ground(x, z) {
  const bank = smooth((abs(z - river(x)) - 1.4) / 3.7);
  const d = shore(z) - x;
  const roll =
    1.72 * sin(0.204 * x + 0.106 * z) +
    1.05 * cos(z * 0.264) +
    0.93 * sin(0.26 * x - 0.163 * z);
  const meadow =
    0.35 + 1.65 * noise(x * 0.11, z * 0.11) + 0.34 * noise(x * 0.33, z * 0.33);
  const hills =
    (meadow + roll * 0.65) *
    (1 - 0.68 * smooth(x / 15)) *
    smooth((abs(x) - 2) / 11) *
    smooth((abs(z) - 4) / 9);
  const rise = 1.32 * smooth((z - 6) / 12) + 1.56 * smooth((-z - 6) / 12);
  const rocky = 1.23 * smooth((x - 13) / 8) * smooth((-z - 6) / 18);
  let y =
    1.18 +
    rise +
    hills +
    rocky +
    ridge(x, z) * (2.4 + 5.9 * noise(0.073 * x, 0.073 * z));
  // Flat ledge under the house. The rest of the trail follows the ground.
  y += (3.3 - y) * (1 - smooth((hypot(x - 11, z + 22) - 3.8) / 4));
  y = -1.42 + bank * (1.42 + y) * smooth(d / 4.2);
  // Grade the foot of the headland into the line of granite below it.
  y -=
    max(0, y - 1.6) *
    0.54 *
    smooth((abs(z) - 33.8) / 14) *
    smooth((8.4 - d) / 6.7);
  // A soft rolled selvedge of turf rises around the worn trail. The bridge
  // approaches and the roundhouse footing remain level.
  if (y > 0.9 && abs(z) > 5.6) {
    const t = trailWidth(x, z);
    const verge = smooth((t - 1.01) / 0.87) * smooth((3 - t) / 1.23);
    y +=
      0.113 *
      verge *
      smooth((y - 0.9) / 0.6) *
      smooth((abs(z) - 5.6) / 2.2) *
      smooth((hypot(x - 11, z + 22) - 3.8) / 2.5);
  }
  return y;
}
const span = (z) => 1.235 + 1.12 * cos(z * 0.294);
const along = (x, z) => z - ((x - bridgeX(z)) * 0.3) / 1.09;
const across = (x, z) => (x - bridgeX(z)) / Math.sqrt(1.09);
const floor = (x, z) =>
  abs(across(x, z)) < 1.825 && abs(along(x, z)) < 5.47
    ? span(along(x, z))
    : ground(x, z);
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
    [62, 16, 20, 0x367450, 0x9cc661],
    [83, 22, 24, 0x286463, 0x6ab492],
    [112, 33, 35, 0x346386, 0x95c6d5],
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
          radius === 62 &&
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
const shadeSize = 1024,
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
  const a = 512 + x * 8,
    b = 512 + z * 8,
    R = max(1, r * 8);
  for (let j = max(0, Math.floor(b - R)); j <= min(1023, b + R); j++)
    for (let i = max(0, Math.floor(a - R)); i <= min(1023, a + R); i++) {
      const ds = ((i - a) ** 2 + (j - b) ** 2) / (R * R);
      if (ds < 1) shadeData[i + 1024 * j] *= 1 - density * (1 - ds) ** 2;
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
    vec3 a=p-foot1, b=p-foot2;
    float torso=min(dot(a,a),dot(b,b));
    if(torso>2.25) return 1.;
    float heel=1.;
    for (int i=0;i<4;i++){
      vec3 delta=p-footfalls[i];
      delta.y*=2.6;
      heel=min(heel,dot(delta,delta));
    }
    return (1.-.61*exp(-torso*3.4))*(1.-.69*exp(-heel*19.));
  }
`;
function soil() {
  const terrain = new T.PlaneGeometry(94, 118, 203, 255)
    .rotateX(-PI / 2)
    .translate(-14, 0, 0);
  const p = terrain.attributes.position,
    cols = [];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i),
      y = ground(x, z);
    p.setY(i, y);
    cols.push(
      trailWidth(x, z),
      noise(x * 0.17, z * 0.17),
      smooth((y + 0.07) / 1.08),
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
      vec3 sand=mix(vec3(.47,.223,.126),vec3(.92,.637,.386),
          smoothstep(.16,.76,.61*broad.r+.32*nap.r+.1*nap.g));
      sand*=1.-.16*shoulder;
      grass+=vec3(.125,.111,.008)*(1.-smoothstep(1.38,1.77,edge));
      float shade=texture2D(shadeMap,.5+location.xz/128.).r;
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
  mesh(scene, terrain, mat, 0, 0, 0).castShadow = false;
}
soil();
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
