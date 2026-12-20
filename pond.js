// The leaves are separate moving layers. Flowers, dew and veins on a leaf
// are baked with it, so they all give together under a landing.
const pond = (() => {
  const { x, z, y, width, depth } = lilyPond;
  const { root, layer, respond } = story.site("Lily pond", x, z, 46);
  root.position.y = y;
  const { oval, cord, patch } = story;

  function leaf(parent, r, big, shade) {
    // Roll the outer lip under the water. Curl both sides of the split
    // inward so the notch stops short of the walkable centre.
    const profile = [
      [0.002, 0.102],
      [0.24, 0.097],
      [0.55, 0.094],
      [0.78, 0.096],
      [0.91, 0.114],
      [0.973, 0.145],
      [1, 0.124],
      [0.99, 0.062],
      [0.89, -0.055],
    ];
    function surface(f, a, h) {
      const slit = (1 - smooth(min(a, tau - a) / 0.28)) * 0.54;
      const radius =
        r * f * (1 - slit + 0.026 * sin(4 * a) + 0.014 * cos(7 * a));
      const curl = 0.032 * sin(3 * a + 0.4) + 0.015 * cos(8 * a) + 0.08 * slit;
      return [cos(a) * radius, r * (h + curl * f * f * f), sin(a) * radius];
    }
    const colors = [],
      base = rgb(shade);
    const blade = patch(
      parent,
      0xffffff,
      big ? 64 : 32,
      profile.length - 1,
      (u, v) => {
        const [f, h] = profile[Math.round(v * (profile.length - 1))],
          a = tau * u;
        const c = base
          .clone()
          .lerp(rgb(0xe4f57e), 0.42 * smooth((v - 0.31) * 3.2))
          .multiplyScalar(
            (0.89 + 0.13 * sin(3 * a) * f + 0.09 * cos(9 * a) * f) *
              (1 - 0.83 * smooth((v - 0.64) * 3)),
          );
        colors.push(c.r, c.g, c.b);
        return surface(f, a, h);
      },
    );
    blade.geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(colors, 3),
    );
    if (!big) return;
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) * tau) / 9;
      const points = [0, 0.28, 0.53, 0.74, 0.87].map((f) =>
        surface(
          f,
          a + 0.12 * sin(f * PI),
          0.099 + 0.008 * smooth((f - 0.72) / 0.18),
        ),
      );
      cord(parent, 0xb1d866, 0.009, points, 9, 5);
    }
    for (const [a, f, s] of [
      [2.3, 0.73, 0.053],
      [2.5, 0.68, 0.028],
      [4.35, 0.61, 0.038],
    ]) {
      const [u, h, v] = surface(f, a, 0.109);
      oval(parent, 0xb6eee0, u, h + 0.011, v, s, 0.73 * s, s, 9, 6);
      oval(
        parent,
        0xfffce6,
        u + s * 0.3,
        h + 0.011 + s * 0.55,
        v - 0.28 * s,
        s * 0.35,
        s * 0.25,
        s * 0.35,
        7,
        5,
      );
    }
  }

  function lily(parent, u, h, v, size, white) {
    const flower = group(parent);
    flower.position.set(u, h, v);
    flower.scale.setScalar(size);
    // Scoop each petal toward a pointed tip. Blush deepens at the folds.
    for (let j = 0; j < 2; j++) {
      const n = j ? 7 : 9;
      for (let i = 0; i < n; i++) {
        const colors = [];
        const petal = patch(flower, 0xffffff, 6, 7, (s, t) => {
          const w = s * 2 - 1,
            span = Math.pow(sin(PI * t), 0.69);
          const tint = rgb(white ? 0xff972d : 0xc41c6a).lerp(
            rgb(white ? 0xfff8de : 0xffbed9),
            smooth(t + 0.14 * w * w + 0.12 * j),
          );
          colors.push(tint.r, tint.g, tint.b);
          return [
            w * span * (j ? 0.078 : 0.096),
            0.015 +
              0.072 * span * w * w +
              (j ? 0.217 : 0.141) * t * t +
              0.036 * t,
            0.018 + (j ? 0.195 : 0.31) * t,
          ];
        });
        petal.geometry.setAttribute(
          "color",
          new T.Float32BufferAttribute(colors, 3),
        );
        petal.rotation.y = (i * tau) / n + 0.43 * j;
      }
    }
    oval(flower, 0xffaa26, 0, 0.125, 0, 0.108, 0.103, 0.108);
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      oval(
        flower,
        0xffdf61,
        0.076 * cos(a),
        0.213 + 0.013 * sin(5 * a),
        0.076 * sin(a),
        0.029,
        0.056,
        0.029,
        7,
        4,
      );
    }
  }

  const pads = [
    [-4.18, 0.25, 0.83, 1.3],
    [-2.21, -0.74, 0.94, -1.7],
    [0.07, -1.46, 1.02, 2.25],
    [2.2, -0.55, 0.9, -2.16],
    [4.13, 0.37, 0.84, 0.57],
  ].map(([u, v, r, angle], i) => {
    const node = layer(root);
    node.position.set(u, 0, v);
    node.rotation.y = angle;
    leaf(node, r, true, i % 2 ? 0x63b94d : 0x81bf46);
    // Keep an open landing spot between the flower and the split.
    lily(node, -r * 0.62, 0.088 * r, -r * 0.35, i === 2 ? 1.2 : 0.88, i % 2);
    return { node, x: x + u, z: z + v, r, level: y + 0.1 * r, pressed: 0 };
  });

  // Fringes of little leaves grow in the quiet coves. Leave the two
  // ends of the crossing and the swimming channel between them open.
  for (const [a, s] of [
    [0.5, 0.34],
    [1.28, 0.42],
    [1.99, 0.38],
    [2.69, 0.32],
    [3.77, 0.4],
    [4.92, 0.36],
    [5.68, 0.37],
  ]) {
    const f = pondRadius(a) - 0.19;
    const u = width * f * cos(a),
      v = depth * f * sin(a);
    for (let i = -1; i <= 1; i++) {
      const stem = group(root);
      stem.position.set(u - i * 0.57 * sin(a), 0.003, v + i * 0.57 * cos(a));
      stem.rotation.y = a * 3 + i * 1.6;
      leaf(stem, i ? s * 0.57 : s, false, i ? 0x57ae65 : 0x82bd45);
      if (!i) lily(stem, 0, 0.09 * s, 0, 0.89, a < 2);
    }
  }
  for (let i = 0; i < 27; i++) {
    const a = i * 2.4;
    if (abs(sin(a)) < 0.32) continue;
    const f = pondRadius(a) - 0.025 + 0.047 * sin(12 * a);
    const u = width * f * cos(a),
      v = depth * f * sin(a);
    const h = wildlifeGround(x + u, z + v) - y;
    const s = 0.72 + 0.35 * cos(9 * a);
    for (let j = 0; j < 3; j++) {
      const w = (0.14 + 0.073 * cos(7 * a + j)) * s;
      oval(
        root,
        [0xd2a790, 0xa29195, 0xe3c4a0][j],
        u - 0.25 * j * sin(a),
        h - 0.025,
        v + 0.25 * j * cos(a),
        1.32 * w,
        w * 0.83,
        w,
        10,
        7,
      ).rotation.y = -a + 0.6;
    }
    for (let j = 0; j < 7; j++) {
      const k = (j - 3) * 0.071;
      const blade = patch(root, j % 2 ? 0x85bc49 : 0x519c54, 3, 7, (b, t) => {
        const w = (b - 0.5) * (0.11 - 0.106 * t * t);
        return [
          w,
          0.03 * abs(b - 0.5) +
            (0.47 + 0.2 * sin(j * 4 + a)) * t * s -
            0.076 * t * t,
          0.31 * t * t * s + 0.036 * t,
        ];
      });
      blade.position.set(u + k * sin(a), h - 0.06, v - k * cos(a));
      blade.rotation.y = j * 2.4 + a;
    }
    for (let j = 0; j < 2; j++) {
      const height = (0.65 + 0.24 * j) * s;
      const stem = group(root);
      stem.position.set(u - 0.134 * j, h - 0.09, v + 0.12 * j);
      stem.rotation.z = 0.19 * sin(11 * a + j * 2);
      story.post(stem, 0x88aa46, 0, 0.5 * height, 0, 0.018, height, 0.011, 7);
      oval(stem, 0xad633d, 0, height, 0, 0.053, 0.164 * s, 0.054, 9, 7);
      oval(stem, 0xffd498, 0, height + 0.16 * s, 0, 0.022, 0.04, 0.021, 7, 4);
    }
  }

  // A shallow skirt disappears into the sculpted bank. Store the distance
  // to the rim at the vertices so the shader can tint the shallows.
  const surface = new T.RingGeometry(0, 1, 112, 22);
  const position = surface.attributes.position;
  const depths = [];
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i),
      v = position.getY(i);
    const a = Math.atan2(v, u),
      radius = pondRadius(a);
    const f = hypot(u, v) * (radius + 0.092);
    position.setXYZ(i, width * f * cos(a), 0, depth * f * sin(a));
    depths.push((radius - f) * depth);
  }
  surface.setAttribute("inlet", new T.Float32BufferAttribute(depths, 1));
  const water = mesh(
    scene,
    surface,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        seconds: clockTime,
        night: darkness,
        dusk: twilight,
        lightDir: sunDirection,
        field: { value: grainMap },
        shade: { value: groundShade },
        pads: { value: pads.map((p) => vec(p.x, p.z, p.r)) },
        foot1: contact[0],
        foot2: contact[1],
        footfalls,
      },
      vertexShader: `
      attribute float inlet;
      varying vec3 point;
      varying float deep;
      void main(){
        deep=inlet;
        point=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
      fragmentShader: `
      uniform sampler2D field,shade;
      uniform float seconds,night,dusk;
      uniform vec3 lightDir,pads[${pads.length}];
      varying vec3 point;
      varying float deep;
      ${contactShader}
      void main(){
        vec2 p=point.xz;
        vec3 view=normalize(point-cameraPosition);
        vec2 wind=vec2(.011,-.008)*seconds;
        vec3 n=texture2D(field,p*.094+wind).rgb;
        vec2 drift=p+.14*n.rg;
        float a=texture2D(field,drift*vec2(.023,.096)-wind).r;
        float b=texture2D(field,drift*vec2(.09,.043)+wind.yx).r;
        float ripple=.56*a+.44*b;
        float shore=deep+.35*(ripple-.5);
        float shallows=1.-smoothstep(.05,2.6,shore);
        vec3 pool=mix(vec3(.018,.236,.396),vec3(.104,.62,.48),shallows);
        pool=mix(pool,vec3(.013,.052,.143)+vec3(.009,.058,.061)*shallows,night);
        // Strands of light scattered along the sandy edge and the
        // reflected sky between them, streaked by the breeze.
        vec2 flow=vec2(dot(p,vec2(.76,.65)),dot(p,vec2(-.65,.76)));
        vec2 glints=texture2D(field,flow*vec2(.041,.15)+wind+.03*n.rg,-.8).rg;
        float lace=1.-smoothstep(.009,.046,abs(n.r-glints.r));
        pool*=.49+.55*ripple+.36*glints.r+.46*lace*shallows;
        vec3 sky=mix(vec3(.42,.79,.98),vec3(.14,.16,.41),night)+dusk*vec3(.7,.19,.09);
        float fresnel=pow(1.-abs(view.y),3.);
        vec3 col=mix(pool,sky,clamp(fresnel*.67+.38*smoothstep(.43,.75,a),0.,1.));
        float canopy=texture2D(shade,.5+(p+view.xz*(.3+1.6*a))/320.).r;
        col*=.59+.41*canopy;
        float d=10.;
        for(int i=0;i<${pads.length};i++){
          d=min(d,length(p-pads[i].xy)-pads[i].z);
        }
        col*=.48+.52*smoothstep(-.03,.31,d);
        col*=occlusionAt(point);
        float lap=min(shore,d)+.04*sin(5.*p.x+seconds*2.)+.13*(b-.5);
        float rim=(1.-smoothstep(.009,.046,abs(lap-.095)))*smoothstep(.33,.71,glints.r);
        float spec=pow(max(0.,dot(normalize(view.xz+vec2(.0001)),normalize(lightDir.xz))),18.);
        float gleam=smoothstep(.705-.081*spec,.845-.08*spec,
          .32*ripple+.26*glints.r+.42*glints.g);
        col+=mix(vec3(1.,1.12,.84),vec3(.22,.37,.66),night)*(rim*.58+gleam*(1.48+spec*2.1));
        gl_FragColor=vec4(col,1.);
      }`,
    }),
    x,
    y,
    z,
  );
  water.castShadow = water.receiveShadow = false;

  // A bounded batch of soft, expanding rings for every swimmer. A stroke
  // leaves its ring at the tuft, so the wake shows the turn taken.
  const rings = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      uniforms: { night: darkness },
      vertexShader: `
      varying vec2 uvRing;
      varying float strength;
      void main(){
        uvRing=position.xz;
        strength=instanceMatrix[1].y;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 uvRing;
      varying float strength;
      uniform float night;
      void main(){
        float d=length(uvRing);
        float edge=abs(d-.82+.017*sin(17.*uvRing.x+12.*uvRing.y));
        float alpha=(1.-smoothstep(.009,.078,edge))*strength*(.66+.31*sin(5.*uvRing.y+3.*uvRing.x));
        gl_FragColor=vec4(mix(vec3(1.,1.6,1.38),vec3(.27,.65,1.),night),alpha);
      }`,
    }),
    32,
  );
  scene.add(rings);
  rings.count = 0;
  rings.frustumCulled = false;
  const ripples = [];
  const transform = new T.Matrix4();
  function splash(u, v, r) {
    if (hypot(u - me.root.position.x, v - me.root.position.z) > 17) return;
    if (ripples.length >= rings.instanceMatrix.count) ripples.shift();
    ripples.push({ u, v, r, age: 0 });
  }
  respond((time, nearest, night, dt) => {
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      pad.pressed *= Math.exp(-dt * 5);
      const dip = 0.051 * pad.pressed;
      pad.node.position.y = 0.014 * sin(time * 1.9 + i * 2.5) - dip;
      pad.level = y + pad.node.position.y + pad.r * 0.1;
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.age += dt * 1.02;
      if (r.age >= 1) ripples.splice(i, 1);
    }
    rings.count = ripples.length;
    for (let i = 0; i < rings.count; i++) {
      const { u, v, r, age } = ripples[i];
      const size = r * (0.45 + age);
      transform.makeScale(size, 0.56 * (1 - age) ** 2, size);
      transform.setPosition(u, y + 0.008, v);
      rings.setMatrixAt(i, transform);
    }
    if (rings.count) rings.instanceMatrix.needsUpdate = true;
  });
  return { pads, splash };
})();
