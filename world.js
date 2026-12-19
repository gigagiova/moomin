const T = THREE,
  $ = (s) => document.querySelector(s),
  { sin, cos, PI, hypot, abs, max, min } = Math,
  tau = 2 * PI;
let seed = 339;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
  pick = (a) => a[Math.floor(rand() * a.length)],
  clamp = (x, a, b) => max(a, min(x, b)),
  smooth = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(51.5, 1, 0.08, 350),
  renderer = new T.WebGLRenderer({ antialias: false });
document.body.append(renderer.domElement);
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(min(devicePixelRatio, 1.5, 1920 / innerWidth));
  renderer.setSize(innerWidth, innerHeight);
}
resize();
window.onresize = resize;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const rgb = (c) => new T.Color(c),
  vec = (...a) => new T.Vector3(...a),
  group = (p = scene) => {
    const g = new T.Group();
    p.add(g);
    return g;
  };
function mesh(p, geo, mat, x, y, z) {
  const m = new T.Mesh(
    geo,
    mat.isMaterial ? mat : new T.MeshStandardMaterial({ color: mat }),
  );
  m.position.set(x, y, z);
  p.add(m);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const sphere = new T.SphereGeometry(1, 28, 18),
  cube = new T.BoxGeometry(),
  cylinder = new T.CylinderGeometry(1, 1, 1, 48);
function shape(p, geo, c, x, y, z, w, h, d) {
  let m = mesh(p, geo, c, x, y, z);
  m.scale.set(w, h, d);
  return m;
}
const ball = (p, ...a) => shape(p, sphere, ...a),
  box = (p, ...a) => shape(p, cube, ...a),
  tube = (p, c, x, y, z, r, h) => shape(p, cylinder, c, x, y, z, r, h, r);
const bounce = new T.DirectionalLight(0xfff9eb, 0.64);
bounce.position.set(-5, 4, 4);
scene.add(bounce);
const ambient = new T.HemisphereLight(0xfffaff, 0xffddb5, 1.65),
  sun = new T.DirectionalLight(0xffedc4, 2.1);
scene.add(ambient, sun, sun.target);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -26,
  right: 26,
  top: 26,
  bottom: -26,
  near: 0.5,
  far: 110,
});
sun.shadow.normalBias = 0.018;
sun.shadow.radius = 2.1;
sun.shadow.bias = -0.00015;
const clockTime = { value: 0 },
  darkness = { value: 0 },
  twilight = { value: 0 };
const glow = new T.MeshBasicMaterial({ color: 0xffe6be }),
  obstacles = [];
const timber = 0x794329,
  cream = 0xffeed0;
const batches = new Map(),
  dummy = new T.Object3D();
function stamp(geo, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
  if (!batches.has(geo)) batches.set(geo, []);
  dummy.position.set(x, y, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(rx, ry, rz, "YXZ");
  dummy.updateMatrix();
  batches.get(geo).push([dummy.matrix.clone(), rgb(c)]);
}
function texture(size, paint) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (x + y * size) * 4;
      paint(x, y, data, k);
      data[k + 3] = 255;
    }
  const tex = new T.DataTexture(data, size, size);
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}
// A tileable multiscale noise atlas. Each layer has the same seed in both browsers.
const table = Float32Array.from({ length: 65536 }, () => rand());
function noise(x, z, mask = 255) {
  const i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(x - i),
    v = smooth(z - j);
  const p = (a, b) => table[(a & mask) + ((b & mask) << 8)];
  return (
    (1 - v) * ((1 - u) * p(i, j) + u * p(i + 1, j)) +
    v * ((1 - u) * p(i, j + 1) + u * p(i + 1, j + 1))
  );
}
const grainMap = texture(512, (x, z, p, k) => {
  let f = 0,
    amplitude = 0.45;
  for (let n = 8; n <= 256; n *= 2) {
    f += amplitude * noise((x * n) / 512, (z * n) / 512, n - 1);
    amplitude *= 0.555;
  }
  p[k] = f * 255;
  p[k + 1] = noise(x / 4, z / 4, 127) * 255;
  p[k + 2] = rand() * 255;
});
scene.fog = new T.FogExp2(0xc9e7ef, 0.0098);
const sky = new T.Mesh(
  new T.SphereGeometry(264, 48, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      haze: { value: scene.fog.color },
      night: darkness,
      dusk: twilight,
      pattern: { value: grainMap },
      time: clockTime,
    },
    vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 uniform vec3 haze;
 uniform float night,dusk,time;
 uniform sampler2D pattern;
 varying vec3 v;
 float cloud(vec2 p){
   return .64*texture2D(pattern,p).r+.36*texture2D(pattern,p*2.56).r;
 }
 void main(){
   vec3 d=normalize(v);
   vec3 zenith=mix(vec3(.026,.29,1.08),vec3(.008,.013,.082),night);
   float y=max(0.,d.y);
   vec3 c=mix(haze,zenith,smoothstep(-.055,.292,y));
   c=mix(c,vec3(1.,.51,.34),.75*dusk*exp(-y*6.));
   c+=night*vec3(.113,.023,.034)*exp(-pow(abs(y-.067)*14.,2.));
   vec3 ray=normalize(vec3(.73,.41,-.49));
   float sunGap=distance(d,ray);
   c+=vec3(1.,.84,.5)*(1.-night)*(.57*exp(-sunGap*2.3)+4.*exp(-sunGap*16.));
   // Project clouds onto the sky, with warm edges over cool undersides.
   vec2 p=d.xz/(y+.04)*.044+vec2(time*.00062,.43);
   float f=cloud(p)+.061*texture2D(pattern,p*6.).r;
   float clouds=smoothstep(.49,.59,f)*smoothstep(.01,.14,y);
   float shade=clamp(.65+(f-cloud(p+vec2(.003,-.012)))*3.+(f-.53)*1.3,0.,1.);
   vec3 white=mix(vec3(.54,.739,1.02),vec3(1.75,1.64,1.48),shade);
   vec3 indigo=mix(vec3(.025,.034,.105),vec3(.25,.145,.32),shade*shade);
   vec3 bank=mix(white,indigo,night)+dusk*vec3(.64,.21,.062);
   c=mix(c,bank,clouds*(1.-night*.27));
   float m=distance(d,normalize(vec3(.008,.22,-1.)));
   float disc=1.-smoothstep(.055,.057,m);
   float relief=smoothstep(.35,.68,texture2D(pattern,d.xy*4.).r);
   c+=night*vec3(1.,.81,.69)*(disc*(.36+1.52*relief)+.09*exp(-m*4.)+.29*exp(-m*13.));
   gl_FragColor=vec4(c,1.);
 }`,
  }),
);
sky.renderOrder = -2;
scene.add(sky);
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
  return -1.42 + bank * (1.42 + y) * smooth(d / 4.2);
}
const span = (z) => 1.235 + 1.12 * cos(z * 0.294);
const along = (x, z) => z - ((x - bridgeX(z)) * 0.3) / 1.09;
const across = (x, z) => (x - bridgeX(z)) / Math.sqrt(1.09);
const floor = (x, z) =>
  abs(across(x, z)) < 1.825 && abs(along(x, z)) < 5.47
    ? span(along(x, z))
    : ground(x, z);
const rock = new T.IcosahedronGeometry(1, 0);
function hills() {
  const ridges = new T.PlaneGeometry(1, 1, 440, 48);
  const p = ridges.attributes.position,
    cols = [];
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) * tau,
      r = 40 + (p.getY(i) + 0.5) * 83;
    const x = sin(a) * r,
      z = -cos(a) * r;
    let dist = smooth((r - 40) / 30);
    const n = noise(x * 0.037, z * 0.037);
    let y =
      -7 +
      smooth((r - 40) / 56) *
        (13 +
          19 * n +
          8 * noise(x * 0.083, z * 0.083) +
          2 * noise(x * 0.22, z * 0.22));
    y -= 37 * smooth((x - 8) / 36);
    p.setXYZ(i, x, y, z);
    const col = rgb(0x397862).lerp(
      rgb(0x659bc2),
      dist * 0.49 + smooth((y - 14) / 15) * 0.47,
    );
    cols.push(...col.multiplyScalar(0.5 + 0.65 * n).toArray());
  }
  ridges.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  ridges.computeVertexNormals();
  const range = mesh(
    scene,
    ridges,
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
      clamp(road(x, z) + 3 * smooth((abs(z) - 33) / 6), 0, 3),
      noise(x * 0.17, z * 0.17),
      smooth(y / 1.26),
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
    });
    shader.vertexShader =
      "varying vec3 location;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlocation=position;",
      );
    shader.fragmentShader =
      `varying vec3 location;
    uniform sampler2D grainMap,shadeMap;
    uniform vec3 foot1,foot2;
    float occlude(vec3 x){
      vec3 delta=x-location;
      return exp(-dot(delta,delta)*3.9);
    }
    ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      vec2 uv=location.xz;
      vec3 broad=texture2D(grainMap,uv*.087).rgb;
      vec3 fine=texture2D(grainMap,uv*.424).rgb;
      float edge=vColor.r+(broad.r-.5)*.74+(broad.g-.5)*.19;
      float turf=smoothstep(1.16,1.62,edge);
      vec3 grass=mix(vec3(.044,.145,.024),vec3(.46,.591,.082),smoothstep(.3,1.2,vColor.g*.64+broad.r*.87));
      vec3 sand=mix(vec3(.37,.189,.089),vec3(.89,.597,.333),broad.r*.79+fine.r*.33);
      float shade=texture2D(shadeMap,.5+uv/128.).r;
      float value=.65+.23*broad.g+.34*fine.r+.111*fine.g+.05*fine.b;
      diffuseColor.rgb=mix(vec3(.232,.165,.108),mix(sand,grass,turf),vColor.b);
      diffuseColor.rgb*=value*(.13+.87*shade)*(1.-turf*.36);
      diffuseColor.rgb*=1.-.73*max(occlude(foot1),occlude(foot2));
    `,
      );
  };
  mesh(scene, terrain, mat, 0, 0, 0).castShadow = false;
}
soil();
const waterMat = new T.ShaderMaterial({
  uniforms: {
    time: clockTime,
    night: darkness,
    noiseMap: { value: grainMap },
    fog: { value: scene.fog.color },
  },
  vertexShader: `varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `
  varying vec3 point;
  uniform float time,night;
  uniform sampler2D noiseMap;
  uniform vec3 fog;
  void main(){
    vec3 dir=normalize(point-cameraPosition);
    float dist=length(point-cameraPosition);
    vec2 p=point.xz;
    vec2 uv=vec2(dot(p,vec2(.28,.92)),dot(p,vec2(.92,-.28)));
    vec3 a=texture2D(noiseMap,uv*vec2(.085,.021)+vec2(-time*.016,.03)).rgb;
    float b=texture2D(noiseMap,uv*vec2(.36,.044)+vec2(time*.017,-time*.011)+.02*a.r).r;
    float crest=.63*a.r+.37*b;
    float shallow=1.-smoothstep(15.,26.,p.x);
    vec3 teal=mix(vec3(.025,.25,.38),vec3(.066,.55,.561),shallow);
    vec3 c=mix(teal,vec3(.005,.022,.071),night)*(.33+1.25*crest);
    float fresnel=pow(1.-abs(dir.y),5.);
    c=mix(c,mix(vec3(.62,.85,.98),vec3(.078,.113,.278),night),fresnel*(.32+.58*b));
    // Break the moon's path into little glints on long windblown ripples.
    // Sample closer to the top mip level to keep detail at grazing angles.
    vec2 ripple=vec2(dot(p,vec2(.91,.42)),dot(p,vec2(.42,-.91)));
    vec2 wind=vec2(time*.004,-time*.012);
    float wave=texture2D(noiseMap,ripple*vec2(.012,.065)+wind+.018*a.r,-1.7).g;
    float chop=texture2D(noiseMap,ripple*vec2(.024,.121)-wind+.034*b,-1.65).r;
    float peak=.48*wave+.34*chop+.18*crest;
    float spec=pow(clamp(dot(normalize(dir.xz),normalize(vec2(.43,-.91))),0.,1.),48.);
    c*=.64+.77*peak;
    c+=vec3(.11,.087,.154)*spec*peak;
    float white=smoothstep(.714-.123*spec,.806-.094*spec,peak);
    c+=mix(vec3(1.5,2.,2.2),vec3(1.,.76,.81),night)*white*(.25+2.1*spec);
    c+=vec3(.68,.75,1.)*pow(a.g,7.)*spec;
    c*=1.-.51*shallow*exp(-pow(abs(p.x-1.62+p.y*.3),2.)*.104);
    gl_FragColor=vec4(mix(c,fog,smoothstep(40.,187.,dist)*.92),1.);
  }`,
});
mesh(
  scene,
  new T.PlaneGeometry(400, 400).rotateX(-PI / 2),
  waterMat,
  0,
  0,
  0,
).castShadow = false;
