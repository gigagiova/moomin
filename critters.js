// A small set of shapes shared by the whole valley. Pose them in local space
// and stream only the transforms and tints to the GPU. All the tiny details
// (toes, whiskers, eyes, freckles, raindrops) go into one draw call.
function makeCritters() {
  const wool = new T.MeshLambertMaterial();
  wool.onBeforeCompile = (shader) => {
    shader.uniforms.fiber = { value: grainMap };
    shader.vertexShader =
      "varying vec3 nap;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nnap=position;",
      );
    shader.fragmentShader =
      "varying vec3 nap; uniform sampler2D fiber;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        float fuzz=texture2D(fiber,.31*nap.xy+.18*nap.z).g;
        float grazing=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight*=.92+.135*fuzz;
        outgoingLight+=hemisphereLights[0].skyColor*sqrt(max(vec3(0.),diffuseColor.rgb))*
          (.067+.24*grazing*grazing*(.5+fuzz));
        #include <opaque_fragment>`,
      );
  };
  const sets = [];
  function batch(name, geometry, capacity, material = wool) {
    const obj = new T.InstancedMesh(geometry, material, capacity);
    obj.name = "wildlife-" + name;
    obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
    obj.setColorAt(0, rgb(0xffffff));
    obj.instanceColor.setUsage(T.DynamicDrawUsage);
    obj.receiveShadow = material === wool;
    obj.visible = obj.frustumCulled = false;
    sets.push(obj);
    scene.add(obj);
    return obj;
  }
  const main = batch("plush", new T.SphereGeometry(1, 16, 11), 144);
  main.castShadow = true;
  const details = batch("stitches", new T.SphereGeometry(1, 9, 6), 768);
  // A continuous plume curls up from the rump, tapering to a cream tip.
  const curl = new T.CatmullRomCurve3([
    vec(0, 0, 0),
    vec(0.04, 0.04, -0.18),
    vec(0.07, 0.22, -0.31),
    vec(0.105, 0.47, -0.35),
    vec(0.14, 0.625, -0.205),
    vec(0.165, 0.55, -0.045),
  ]);
  const plume = new T.TubeGeometry(curl, 24, 1, 12);
  const position = plume.attributes.position,
    tints = [];
  for (let i = 0; i < position.count; i++) {
    const u = plume.attributes.uv.getX(i),
      center = curl.getPointAt(u);
    const v = vec().fromBufferAttribute(position, i).sub(center);
    const fluff = 0.05 + 0.128 * sin(u * PI) ** 0.85;
    // Close both ends of the tube and round the white tip.
    const r =
      fluff * smooth(u / 0.074) * Math.sqrt(1 - smooth((u - 0.77) / 0.23));
    position.setXYZ(
      i,
      center.x + v.x * r * 0.81,
      center.y + v.y * r,
      center.z + v.z * r,
    );
    const milk = smooth((u - 0.73 - 0.044 * sin(v.x * 6)) / 0.095);
    tints.push(
      ...rgb(0xd75525)
        .lerp(rgb(0xffdfac), milk)
        .multiplyScalar(0.82 + 0.18 * v.y)
        .toArray(),
    );
  }
  plume.computeVertexNormals();
  plume.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  const tail = batch(
    "plumes",
    plume,
    4,
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  tail.material.onBeforeCompile = wool.onBeforeCompile;
  tail.receiveShadow = true;

  // Scalloped silk with a peach centre, a darker trailing edge and ivory spots.
  const outline = new T.Shape();
  outline.moveTo(0, -0.045);
  outline.bezierCurveTo(0.04, -0.125, 0.144, -0.159, 0.156, -0.091);
  outline.bezierCurveTo(0.177, -0.065, 0.148, -0.032, 0.121, -0.023);
  outline.bezierCurveTo(0.194, -0.017, 0.196, 0.035, 0.192, 0.053);
  outline.bezierCurveTo(0.243, 0.167, 0.146, 0.19, 0.085, 0.134);
  outline.quadraticCurveTo(0.019, 0.094, 0, 0.025);
  const petal = new T.ShapeGeometry(outline, 9).rotateX(PI / 2);
  const wings = batch(
    "wings",
    petal,
    48,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader: `varying vec2 p;
      varying vec3 dye;
      void main(){
        p=uv; dye=instanceColor;
        vec3 wing=position; wing.y+=.49*p.x*p.x;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(wing,1.);
      }`,
      fragmentShader: `varying vec2 p;
      varying vec3 dye;
      uniform float night;
      float spot(float x,float y,float r){return 1.-smoothstep(r-.003,r+.003,length(p-vec2(x,y)));}
      void main(){
        float rim=smoothstep(.138,.21,p.x);
        vec3 c=mix(vec3(1.,.79,.27),dye*1.35,smoothstep(.0,.089,p.x));
        c=mix(c,vec3(.39,.091,.18),rim*.81);
        float gems=spot(.144,.098,.027)+spot(.161,.046,.013)+spot(.112,-.084,.018);
        c=mix(c,vec3(1.7,1.43,.94),gems);
        gl_FragColor=vec4(c*(1.-.72*night),1.);
      }`,
      uniforms: { night: darkness },
    }),
  );
  const shadeGeo = new T.PlaneGeometry(2, 2).rotateX(-PI / 2);
  const shade = batch(
    "shade",
    shadeGeo,
    24,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 point;
      void main(){point=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 point;
      void main(){float v=max(0.,1.-dot(point,point));gl_FragColor=vec4(.025,.01,.031,.62*v*v);}`,
    }),
  );
  const ripples = batch(
    "ripples",
    new T.RingGeometry(0.93, 1, 32).rotateX(-PI / 2),
    12,
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  const bow = new T.RingGeometry(0.79, 1, 52, 16, 0, PI),
    bands = [];
  const ribbon = [
    0xc0adff, 0x93dfff, 0x90ffd7, 0xffef99, 0xffb47f, 0xff879a,
  ].map(rgb);
  for (let i = 0; i < bow.attributes.position.count; i++) {
    const d = Math.hypot(
      bow.attributes.position.getX(i),
      bow.attributes.position.getY(i),
    );
    const k = clamp((d - 0.79) / 0.21, 0, 1) * 5,
      j = min(4, Math.floor(k));
    bands.push(
      ...ribbon[j]
        .clone()
        .lerp(ribbon[j + 1], k - j)
        .toArray(),
      smooth(min(k, 5 - k) * 1.48),
    );
  }
  bow.setAttribute("color", new T.Float32BufferAttribute(bands, 4));
  const rainbow = new T.Mesh(
    bow,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  rainbow.name = "wildlife-rainbow";
  rainbow.visible = false;
  scene.add(rainbow);

  const pose = new T.Matrix4(),
    local = new T.Matrix4();
  const angles = new T.Euler(0, 0, 0, "YXZ"),
    scale = vec(),
    palette = new Map();
  const cream = 0xffefd0,
    ink = 0x392236,
    pink = 0xff9080,
    gold = 0xffb72e;
  const sides = [-1, 1];
  let detail = true;
  function face(x, y, z, yaw, size = 1, tilt = 0, roll = 0) {
    pose
      .makeRotationFromEuler(angles.set(tilt, yaw, roll, "YXZ"))
      .scale(scale.setScalar(size))
      .setPosition(x, y, z);
  }
  function part(color, x, y, z, w, h, d, tilt = 0, roll = 0, turn = 0, set) {
    if (w <= 0 || h <= 0 || d <= 0) return;
    // At a busy crossing, use the smaller mesh once the near batch fills.
    if (!set)
      set =
        detail && max(w, h, d) > 0.09 && main.count < main.instanceMatrix.count
          ? main
          : details;
    const i = set.count;
    if (i === set.instanceMatrix.count) return;
    if (tilt || roll || turn)
      local.makeRotationFromEuler(angles.set(tilt, turn, roll, "YXZ"));
    else local.identity();
    local
      .scale(scale.set(w, h, d))
      .setPosition(x, y, z)
      .premultiply(pose);
    set.setMatrixAt(i, local);
    // The tints are fixed. Convert each to linear RGB once, even when
    // hundreds of moving parts switch slots as the camera turns.
    let paint = palette.get(color);
    if (!paint) palette.set(color, (paint = rgb(color)));
    set.setColorAt(i, paint);
    set.count++;
  }
  function shadow(x, y, z, r, flat = false) {
    face(x, y + 0.026, z, 0);
    // Lay the soft shadow along the slope of the trail.
    if (!flat)
      pose.elements[1] =
        (wildlifeGround(x + 0.22, z) - wildlifeGround(x - 0.22, z)) / 0.44;
    if (!flat)
      pose.elements[9] =
        (wildlifeGround(x, z + 0.22) - wildlifeGround(x, z - 0.22)) / 0.44;
    part(0xffffff, 0, 0, 0, r * 1.38, 1, r * 1.31, 0, 0, 0, shade);
  }
  function eyes(x, y, z, r, blink) {
    for (const s of sides) {
      const h = 1 - 0.89 * blink;
      part(ink, x * s, y, z, r, r * 1.24 * h, r * 0.67);
      if (detail && blink < 0.5)
        part(
          0xffffef,
          x * s - r * 0.25,
          y + 0.41 * r,
          z + r * 0.61,
          0.32 * r,
          0.32 * r,
          0.2 * r,
        );
    }
  }
  function butterfly(x, y, z, heading, flap, tint, size, bank) {
    if (size < 0.015 || wings.count + 2 > wings.instanceMatrix.count) return;
    face(x, y, z, heading, size, -0.22, bank);
    part(0x603452, 0, 0, 0, 0.014, 0.016, 0.083);
    if (detail) part(0x4c2849, 0, 0.009, 0.061, 0.022, 0.021, 0.022);
    for (const s of sides) {
      part(
        tint,
        0.006 * s,
        0,
        0,
        1,
        1,
        1,
        0,
        s < 0 ? PI - flap : flap,
        0,
        wings,
      );
      if (detail) {
        part(
          ink,
          s * 0.019,
          0.022,
          0.087,
          0.003,
          0.038,
          0.003,
          0.59,
          -s * 0.44,
        );
        part(cream, s * 0.034, 0.05, 0.107, 0.007, 0.007, 0.007);
      }
    }
  }

  function duck(x, y, z, heading, size, phase, stride, wet, blink, adult) {
    const step = sin(phase) * stride;
    if (wet) {
      // Keep the wake horizontal while the bird rocks from side to side.
      face(x, y, z, heading, size);
      const r = 0.31 + 0.063 * sin(phase);
      part(0xc0ffff, 0, 0.145, -0.095, r, 1, r * 1.5, 0, 0, 0, ripples);
    } else {
      shadow(x, y, z, 0.34 * size);
      face(x, y, z, heading, size);
      for (const s of sides) {
        const lift = 0.059 * max(0, s * step),
          reach = 0.092 * stride * s * cos(phase);
        part(
          0xf98629,
          s * 0.078,
          0.024 + lift,
          0.114 + reach,
          0.071,
          0.029,
          0.105,
          0.1 * step * s,
          0,
          0.22 * s,
        );
        if (detail)
          part(
            0xe87323,
            s * 0.078,
            0.074 + lift * 0.5,
            0.062 + 0.62 * reach,
            0.034,
            0.057,
            0.043,
            0.08 + 2.6 * reach,
          );
      }
    }
    face(
      x,
      y + size * (wet ? 0 : 0.059 + 0.018 * abs(step)),
      z,
      heading,
      size,
      0,
      0.115 * step,
    );
    const down = adult ? 0xfff1d3 : 0xffd24b;
    part(down, 0, 0.168, 0, 0.172, 0.158, 0.22, -0.13);
    part(cream, 0, 0.152, 0.108, 0.142, 0.133, 0.123);
    part(down, 0, 0.238, -0.172, 0.092, 0.067, 0.117, 0.49);
    for (const s of sides) {
      part(
        adult ? 0xffde9c : 0xffb52b,
        s * 0.144,
        0.178,
        -0.024,
        0.065,
        0.09,
        0.148,
        0.35,
      );
    }
    const bob = 0.01 * cos(phase * 2);
    part(down, 0, 0.362 + bob, 0.11, 0.179, 0.168, 0.17);
    part(down, 0.028, 0.511 + bob, 0.091, 0.034, 0.064, 0.03, -0.6, -0.52);
    eyes(0.082, 0.374 + bob, 0.255, 0.022, blink);
    for (const s of sides)
      part(
        pink,
        s * 0.122,
        0.336 + bob,
        0.224,
        0.036,
        0.018,
        0.022,
        0,
        0.1 * s,
        0.6 * s,
      );
    part(0xb74824, 0, 0.311 + bob, 0.284, 0.071, 0.016, 0.06);
    part(0xff9023, 0, 0.331 + bob, 0.286, 0.081, 0.026, 0.076, -0.09);
  }

  function frog(x, y, z, heading, tint, voice, blink, note, size = 1) {
    shadow(x, y, z, 0.36 * size);
    face(x, y, z, heading, size);
    // A curled lily pad seat with a tiny blossom.
    part(0x328260, 0, 0.05, 0, 0.317, 0.055, 0.26, 0, 0.03);
    part(0x9ac344, 0, 0.079, 0, 0.295, 0.042, 0.247);
    if (detail)
      for (let j = 0; j < 5; j++)
        part(
          0xffccd4,
          0.22 + 0.046 * sin((j * tau) / 5),
          0.101,
          0.104 + 0.046 * cos((j * tau) / 5),
          0.033,
          0.026,
          0.041,
        );
    part(gold, 0.22, 0.123, 0.104, 0.032, 0.028, 0.034);
    // The singer springs clear of its pad as its throat inflates.
    face(x, y + 0.17 * voice * size, z, heading, size);
    for (const s of sides) {
      part(tint, s * 0.135, 0.163, -0.04, 0.102, 0.069, 0.118, 0.24, -s * 0.18);
      part(tint, s * 0.124, 0.129, 0.097, 0.07, 0.029, 0.062);
    }
    part(tint, 0, 0.216, 0, 0.147, 0.122, 0.138);
    part(
      0xfff2ae,
      0,
      0.204,
      0.082,
      0.122 + 0.022 * voice,
      0.091 + 0.046 * voice,
      0.09 + 0.041 * voice,
    );
    const h = 0.318 + 0.053 * voice;
    part(tint, 0, h, 0.013, 0.201, 0.117, 0.161);
    for (const s of sides) {
      part(tint, s * 0.109, h + 0.085, 0.046, 0.078, 0.084, 0.085);
      part(cream, s * 0.107, h + 0.087, 0.093, 0.058, 0.056, 0.052);
      part(
        0xff9390,
        s * 0.138,
        h - 0.014,
        0.126,
        0.037,
        0.019,
        0.017,
        0,
        s * 0.05,
        s * 0.5,
      );
    }
    eyes(0.107, h + 0.087, 0.139, 0.034, blink);
    part(ink, 0, h - 0.031, 0.17, 0.053, 0.009 + 0.019 * voice, 0.01);
    if (detail)
      for (const s of sides)
        part(0x43583b, s * 0.031, h + 0.013, 0.172, 0.008, 0.008, 0.005);
    if (note > 0) {
      const q = 0.66 + 0.47 * note,
        r = 0.051 * sin(note * PI);
      part(0xffc333, 0.089, q, 0, r, r * 0.79, r * 0.72, 0, 0.36);
      part(0xffdc5d, 0.128, q + 0.082, 0, r * 0.26, 0.094, r * 0.26);
      part(
        0xffb45d,
        0.156,
        q + 0.15,
        0,
        r * 0.94,
        r * 0.38,
        r * 0.36,
        0,
        -0.52,
      );
    }
  }
  function squirrel(x, y, z, heading, tilt, phase, running, blink, size = 1) {
    const russet = 0xd35829,
      peach = 0xff8840;
    face(x, y, z, heading, 0.94 * size, tilt, 0.053 * sin(phase));
    part(
      0xffffff,
      0,
      0.131,
      -0.083,
      1,
      1,
      1,
      0.12 * cos(phase),
      0.075 * sin(phase),
      -0.88,
      tail,
    );
    part(russet, 0, 0.216, 0, 0.139, 0.191, 0.144, 0.16);
    part(cream, 0, 0.212, 0.084, 0.111, 0.156, 0.095, 0.15);
    for (const s of sides) {
      part(russet, s * 0.103, 0.121, -0.037, 0.078, 0.099, 0.085);
      part(
        0x9c3d21,
        s * 0.087,
        0.041,
        0.018 + s * 0.062 * running * sin(phase),
        0.052,
        0.039,
        0.096,
      );
      part(peach, s * 0.09, 0.542, 0, 0.056, 0.091, 0.044, -0.08, -s * 0.29);
      part(
        0x99373c,
        s * 0.094,
        0.546,
        0.021,
        0.036,
        0.067,
        0.028,
        -0.08,
        -s * 0.29,
      );
      part(
        russet,
        s * 0.11,
        0.608,
        -0.018,
        0.021,
        0.05,
        0.024,
        -0.36,
        -s * 0.46,
      );
    }
    part(peach, 0, 0.409, 0.06, 0.179, 0.154, 0.157);
    eyes(0.095, 0.435, 0.19, 0.031, blink);
    for (const s of sides) {
      part(cream, s * 0.052, 0.361, 0.176, 0.078, 0.054, 0.068);
      part(pink, s * 0.135, 0.38, 0.158, 0.031, 0.019, 0.018, 0, 0, s * 0.7);
      part(russet, s * 0.091, 0.27, 0.112, 0.046, 0.09, 0.054, 0.78, s * 0.31);
    }
    part(0x502333, 0, 0.388, 0.244, 0.026, 0.018, 0.021);
    part(0xcc254b, 0, 0.242, 0.201, 0.069, 0.069, 0.065);
    part(0xff8b79, -0.025, 0.264, 0.259, 0.016, 0.012, 0.007);
    part(0x76ad39, -0.021, 0.312, 0.205, 0.048, 0.014, 0.026, 0, -0.52);
  }
  function cone(x, y, z, spin, size) {
    face(x, y, z, 0, size, spin, 0.34);
    part(0x95442b, 0, 0, 0, 0.062, 0.1, 0.062);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      part(
        i % 2 ? 0xa44924 : 0xd6813b,
        0.046 * cos(a),
        -0.061 + 0.016 * i,
        0.046 * sin(a),
        0.038,
        0.052,
        0.034,
        0.32,
      );
    }
  }

  function sheep(x, y, z, heading, size, phase, kick, blink) {
    face(
      x,
      y,
      z,
      heading,
      size,
      0.09 * sin(phase) + kick * 0.16,
      0.08 * cos(phase * 1.3),
    );
    const cloud = 0xfff8ea,
      hoof = 0x613b52;
    part(cloud, 0, 0.046, 0, 0.317, 0.284, 0.35);
    // Fleece lobes overlap well inside the coat, leaving a soft scalloped edge.
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10;
      part(
        cloud,
        0.206 * sin(a),
        0.063 + 0.028 * sin(3 * a),
        0.242 * cos(a),
        0.164,
        0.185,
        0.161,
      );
    }
    part(cloud, 0, 0.214, -0.036, 0.249, 0.16, 0.286);
    part(cloud, 0.066, 0.148, -0.383, 0.097, 0.097, 0.089);
    for (const s of sides) {
      for (const k of sides) {
        part(
          hoof,
          s * 0.132,
          -0.153,
          k * 0.144 + 0.04 * sin(phase) * s * k,
          0.063,
          0.118,
          0.065,
          -kick * 0.72 * k,
          s * 0.125,
        );
      }
      part(
        0xad7062,
        s * 0.216,
        0.156,
        0.329,
        0.123,
        0.054,
        0.063,
        0,
        s * (kick * 0.55 - 0.38),
      );
      part(
        0xffaf9f,
        s * 0.23,
        0.157,
        0.365,
        0.071,
        0.036,
        0.045,
        0,
        s * (kick * 0.55 - 0.38),
      );
    }
    part(0xde9d78, 0, 0.067, 0.327, 0.218, 0.204, 0.172);
    part(0xffdeaf, 0, -0.005, 0.446, 0.14, 0.088, 0.076);
    eyes(0.106, 0.098, 0.47, 0.026, blink);
    for (const s of sides) {
      part(pink, s * 0.145, 0.047, 0.449, 0.037, 0.021, 0.02, 0, 0, s * 0.61);
      part(hoof, s * 0.025, 0.011, 0.518, 0.009, 0.012, 0.006, 0, s * 0.4);
      part(cloud, s * 0.152, 0.23, 0.308, 0.112, 0.118, 0.126);
    }
    part(cloud, -0.062, 0.269, 0.367, 0.12, 0.127, 0.121);
    part(cloud, 0.059, 0.245, 0.391, 0.137, 0.107, 0.099);
    part(0xcb4263, 0, -0.097, 0.275, 0.154, 0.046, 0.14);
    const swing = 0.019 * sin(2 * phase) + 0.022 * kick;
    part(0xd67a24, 0, -0.138, 0.396, 0.026, 0.041, 0.027);
    part(gold, 0.54 * swing, -0.181, 0.402, 0.054, 0.053, 0.054);
    part(0xffd35d, swing, -0.214, 0.402, 0.069, 0.021, 0.068);
    part(0x964022, 1.3 * swing, -0.235, 0.402, 0.021, 0.02, 0.021);
    if (detail)
      part(cream, 0.54 * swing - 0.023, -0.163, 0.445, 0.012, 0.014, 0.009);
  }
  function shower(x, y, z, phase, amount, light) {
    face(x, y, z, 0);
    const count = amount > 0 ? (detail ? 22 : 10) : 0;
    for (let i = 0; i < count; i++) {
      const t = (phase * 1.64 + i * 0.618) % 1,
        a = 2.4 * i;
      const r = sin(t * PI) * amount;
      if (r < 0.01) continue;
      part(
        i % 4 ? 0x9eeaff : 0xffe399,
        sin(a) * (1 + 0.65 * cos(a * 3)) + 0.11 * t,
        0.15 + 1.03 * (1 - t),
        cos(a) * 0.67,
        0.016 * r,
        0.059 * r,
        0.016 * r,
        0,
        0.12,
      );
    }
    rainbow.visible = light > 0.001;
    rainbow.material.opacity = 0.79 * light;
    rainbow.position.set(x, y + 0.24, z - 0.76);
    rainbow.scale.set(1.48, 1.26, 1);
  }
  function splash(x, y, z, phase) {
    face(x, y, z, 0);
    for (let j = 0; j < 5; j++) {
      const r = 0.019 * sin(PI * phase);
      part(
        0xa6f9ff,
        (0.076 + 0.28 * phase) * sin(j * 2.4),
        0.23 * sin(PI * phase) * (0.58 + j * 0.12),
        (0.13 + 0.29 * phase) * cos(j * 2.4),
        r,
        r * 1.55,
        r,
      );
    }
  }

  return {
    butterfly,
    duck,
    frog,
    sheep,
    squirrel,
    shower,
    cone,
    splash,
    shadow,
    begin() {
      for (const set of sets) set.count = 0;
      rainbow.visible = false;
    },
    nearby(d) {
      detail = d < (drawScale < 0.9 ? 5.3 : 8);
    },
    finish() {
      for (const set of sets) {
        set.visible = set.count > 0;
        if (!set.visible) continue;
        // Never upload the unused capacity when a single animal is nearby.
        for (const buffer of [set.instanceMatrix, set.instanceColor]) {
          buffer.clearUpdateRanges();
          buffer.addUpdateRange(0, set.count * buffer.itemSize);
          buffer.needsUpdate = true;
        }
      }
    },
  };
}
