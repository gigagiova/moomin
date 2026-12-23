// North-facing birch log sauna on the high bank. The cabin, bench and
// doorway share valley coordinates, so a walk in from the ice needs no load.
const sauna = (() => {
  const { x, y, z } = saunaSite;
  const heat = { value: 0 },
    indoors = { value: 0 };
  const timber = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    shadowSide: T.DoubleSide,
  });
  // All the joinery is baked in cabin coordinates. Use the same coordinates
  // for the grain and pools of light, without adding any lights to the valley.
  timber.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      fiber: { value: grainMap },
      indoors,
      seconds: clockTime,
      night: darkness,
    });
    shader.vertexShader =
      "varying vec3 timberPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntimberPos=position;",
      );
    shader.fragmentShader =
      `
      varying vec3 timberPos;
      uniform float indoors,seconds,night;
      uniform sampler2D fiber;
      float pool(vec3 d){return 1./(1.+dot(d,d));}
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 p=timberPos;
      vec3 q=vec3(abs(p.x),p.y,p.z);
      float floorBoard=1.-step(.05,p.y);
      float sideBoard=step(2.37,q.x);
      vec2 uv=vec2(mix(p.x,p.z,max(sideBoard,floorBoard)),mix(p.y,p.x,floorBoard));
      vec3 speckle=texture2D(fiber,.47*(p.xy+p.z*vec2(.31,.77))).rgb;
      // Wavy growth rings and a fine nap on the woven wool.
      float bend=texture2D(fiber,uv*vec2(.092,.34)).r;
      float band=uv.y+.132*bend+.012*speckle.r;
      float ring=texture2D(fiber,vec2(uv.x*.043,band*1.66)).r;
      float wood=step(diffuseColor.g*1.42,diffuseColor.r)*step(diffuseColor.b*1.4,diffuseColor.g);
      float grain=.985+.52*(ring-.48)+.052*sin(212.*band+8.*ring);
      float cloth=.87+.23*speckle.g+.06*speckle.b;
      outgoingLight*=mix(cloth,grain,wood);
      float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      outgoingLight+=sqrt(diffuseColor.rgb)*(.014+.09*rim*rim);
      float edge=min(2.4-q.x,min(p.y,2.52-p.y));
      float back=p.z+1.79;
      float corner=min(edge,back);
      // Keep planks in the centre of each wall light, feather along seams.
      if(p.y<.06 || p.y>2.51) corner=min(2.4-q.x,back);
      if(q.x>2.37) corner=min(back,min(p.y,2.52-p.y));
      if(back<.055) corner=edge;
      float contact=.60+.40*smoothstep(-.12,.57,corner);
      float lamp=pool((q-vec3(1.305,1.90,-1.47))*vec3(3.2,2.2,3.8));
      float stove=pool((p-vec3(-1.813,.38,.27))*vec3(3.,3.2,3.));
      float windowLight=pool((p-vec3(0.,1.82,-1.64))*2.25);
      float shade=1.-.41*(1.-smoothstep(.2,.82,p.y))*smoothstep(.68,1.38,-p.z);
      vec3 indoorTint=vec3(.65,.552,.553)*contact*shade*(1.-night*.38);
      indoorTint+=vec3(2.34,1.52,.62)*lamp;
      indoorTint+=vec3(.34,.69,1.1)*windowLight*(1.-night*.46);
      indoorTint+=vec3(2.5,1.13,.37)*stove*(.98+.062*sin(seconds*8.)+.042*sin(seconds*13.));
      outgoingLight*=mix(vec3(1.),indoorTint,indoors);
      // Metal on the stove catches a long, pale, copper reflection.
      if(p.x < -1.32 && p.z>-.78 && p.z<.18 && p.y<1.06){
          float gloss=pow(max(0.,dot(normal,normalize(vec3(.48,.46,.74)))),11.);
          outgoingLight+=gloss*vec3(.073,.060,.05);
      }
      #include <opaque_fragment>`,
      );
  };
  const { root, layer, respond, layers } = story.site(
    "Birch sauna",
    x,
    z,
    44,
    null,
    timber,
  );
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
    const item = solid(
      g,
      new T.TorusGeometry(r, l, 6, r < 0.19 ? 18 : 32),
      c,
      u,
      h,
      v,
    );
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
  // The round window is a miniature view across the snowy pond. Paint the
  // distant trees just once, when someone first gets close enough to see in.
  function winterView() {
    const pane = document.createElement("canvas");
    pane.width = pane.height = 384;
    const pen = pane.getContext("2d");
    pen.scale(384, 384);
    const sky = pen.createLinearGradient(0, 0, 0, 1);
    sky.addColorStop(0, "#467ab8");
    sky.addColorStop(0.51, "#a4d5eb");
    sky.addColorStop(0.67, "#ffe7ba");
    sky.addColorStop(1, "#86c7d2");
    pen.fillStyle = sky;
    pen.fillRect(0, 0, 1, 1);
    function dot(c, u, h, w, b) {
      pen.fillStyle = c;
      pen.beginPath();
      pen.ellipse(u, h, w, b, 0, 0, tau);
      pen.fill();
    }
    for (let i = 0; i < 8; i++)
      dot("#dbecf4", i * 0.17, 0.65, 0.25, 0.095 + 0.06 * sin(i * 2.7));
    for (let i = 0; i < 11; i++) {
      const u = i * 0.1;
      const height =
        0.14 + 0.226 * (0.5 + 0.5 * cos(i * 7.8)) + 0.3 * abs(u - 0.61);
      for (let j = 2; j >= 0; j--) {
        const w = height * (0.145 + 0.056 * j),
          h = 0.692 - height * (1 - 0.237 * j),
          b = 0.455 * height;
        pen.fillStyle = i % 2 ? "#326669" : "#4d8c95";
        pen.beginPath();
        pen.moveTo(u - w, h + b);
        pen.lineTo(u, h);
        pen.lineTo(u + w, h + b);
        pen.quadraticCurveTo(u, h + b * 1.17, u - w, h + b);
        pen.fill();
        pen.fillStyle = "#eaf7ff";
        pen.beginPath();
        pen.moveTo(u - w * 0.76, h + b * 0.71);
        pen.lineTo(u, h - 0.012);
        pen.lineTo(u + w * 0.67, h + b * 0.65);
        pen.quadraticCurveTo(
          u + w * 0.12,
          h + b * 0.68,
          u - w * 0.31,
          h + b * 0.55,
        );
        pen.closePath();
        pen.fill();
      }
    }
    dot("#b0d7e8", 0.5, 0.87, 0.82, 0.22);
    for (let i = 0; i < 29; i++) {
      const u = 0.5 + 0.46 * sin(i * 3.1),
        h = 0.681 + 0.22 * (0.5 + 0.5 * sin(i * 59));
      dot("#dcf0fa", u, h, 0.026 + 0.017 * cos(i), 0.004);
    }
    dot("#f4fbff", 0.05, 0.873, 0.38, 0.148);
    dot("#e3f7ff", 0.95, 0.86, 0.27, 0.15);
    // Condensation beads collect around the cold rim.
    for (let i = 1; i <= 88; i++) {
      const t = i * 2.4,
        r = 0.37 + 0.091 * cos(i * 3.73);
      const u = 0.5 + r * sin(t),
        h = 0.5 + r * cos(t),
        b = 0.003 + 0.005 * (1 + sin(i * 4.3));
      dot("rgba(70,124,145,.40)", u, h, b, b * 1.3);
      dot(
        "rgba(254,255,255,.92)",
        u - 0.27 * b,
        h - 0.4 * b,
        b * 0.54,
        b * 0.57,
      );
    }
    const tex = new T.CanvasTexture(pane);
    tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  const lake = { value: null };
  // The view, stove and lanterns share one emissive batch. Keep flickering
  // confined to the embers, so the characters never flash with the fire.
  const luminous = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: {
      lake,
      night: darkness,
      seconds: clockTime,
      fiber: { value: grainMap },
    },
    vertexShader: `
      varying vec3 p,tint;
      void main(){
        p=position;tint=color;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 p,tint;
      uniform float night,seconds;
      uniform sampler2D lake,fiber;
      void main(){
        vec3 c=tint;
        if (p.z<0. && abs(p.x)<.49){
          vec2 uv=(p.xy-vec2(0.,1.889))/.848;
          c=texture2D(lake,uv+.5).rgb*mix(vec3(.88,1.03,1.18),vec3(.18,.32,.56),night);
          float sun=length(uv-vec2(.187,.18));
          c+=vec3(1.,.93,.74)*(.29*exp(-9.*sun)+1.4*(1.-smoothstep(.064,.074,sun)));
          vec2 frost=uv*vec2(1.,.88)+vec2(.026*sin(seconds*.7),seconds*.045);
          float flakes=texture2D(fiber,.54*frost).g;
          c+=vec3(.85,.96,1.)*smoothstep(.916,.99,flakes);
          c=mix(c,vec3(.73,.88,.92),.54*smoothstep(.35,.52,length(uv)));
        }else if(p.z>0. && p.z<.6){
          vec2 uv=(p.xy-vec2(-1.813,.26))/vec2(.213,.29);
          float a=texture2D(fiber,vec2(uv.x*.27,uv.y*.14-seconds*.21)).r;
          float b=texture2D(fiber,vec2(uv.x*.14,uv.y*.22-seconds*.33)).r;
          float flame=1.27*a+.81*b-uv.y-.16*abs(uv.x);
          c=vec3(.18,.016,.005)+vec3(1.9,.19,.015)*smoothstep(.1,.45,flame)
              +vec3(1.3,1.2,.25)*smoothstep(.42,.91,flame);
        }else{
          float lamp=abs(p.z-2.071)>.08?1.:.67;
          float edge=abs(p.y-(p.z<0.?1.963:2.119));
          c*=1.24+lamp*(.25+1.6*exp(-10.*edge));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  layers.set(fire, luminous);
  layers.set(glass, luminous);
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
    // Snowberries tucked into the sill, and tiny aprons under the windows.
    for (const side of [-1, 1]) {
      board(
        front,
        pine,
        1.635 * s + 0.438 * side,
        0.691,
        2.139,
        0.11,
        0.182,
        0.171,
      ).rotation.x = 0.38;
      for (let j = 0; j < 4; j++) {
        leaf(
          front,
          [0x41733f, 0x3c945c, 0x71a958, 0x408267][j],
          (1.914 + 0.074 * j * side) * s,
          0.864,
          2.26,
          0.197 - 0.017 * j,
          0.071,
          -s * side * (0.56 + 0.31 * j),
        );
      }
    }
    for (let j = -1; j <= 1; j++) {
      const u = (1.926 + j * 0.083) * s,
        h = 0.985 - 0.044 * abs(j);
      berry(front, rose, u, h, 2.333, 0.063);
      berry(front, 0xffdbac, u - 0.016, h + 0.026, 2.383, 0.013);
    }
    oval(front, frost, 1.65 * s, 1.847, 2.104, 0.263, 0.07, 0.111);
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
  // An enamel oval hanging under the eaves on two short leather straps.
  oval(front, pine, 0, 2.883, 2.105, 0.897, 0.61, 0.138, 40, 14);
  curve(
    front,
    brass,
    0.028,
    (t) => [0.843 * cos(t * tau), 2.883 + 0.569 * sin(t * tau), 2.149],
    44,
  );
  for (const s of [-1, 1]) {
    board(front, dark, s * 0.449, 3.456, 2.068, 0.102, 0.479, 0.097, 0.025);
    berry(front, brass, s * 0.705, 2.883, 2.197, 0.039);
  }
  for (let i = -1; i <= 1; i++)
    curve(
      glass,
      cream,
      0.036,
      (t) => [
        0.242 * i + 0.051 * sin(6.6 * t),
        2.711 + t * (0.46 - 0.082 * abs(i)),
        2.252,
      ],
      11,
    );
  curve(glass, cream, 0.041, (t) => [
    0.461 * (2 * t - 1),
    2.64 - 0.108 * sin(t * PI),
    2.252,
  ]);

  function lantern(g, lamp, u, h, v, r) {
    // Tulip-shaped shades with a rolled lip, cage ribs and a hanging ring.
    const shell = group(g);
    shell.position.set(u, h, v);
    shell.scale.setScalar(r);
    ring(shell, brass, 0, 1.58, 0, 0.225, 0.046);
    post(shell, dark, 0, 1.86, 0, 0.087, 0.33);
    oval(lamp, 0xffdb8a, u, h, v, r * 0.916, r * 1.14, r * 0.916, 18, 12);
    turn(
      shell,
      pine,
      0,
      0,
      0,
      [
        [0.25, 0.78],
        [1.04, 0.78],
        [1.07, 0.88],
        [0.925, 0.971],
        [0.67, 1.021],
        [0.47, 1.31],
        [0.44, 1.39],
        [0, 1.42],
      ],
      20,
    );
    turn(
      shell,
      pine,
      0,
      0,
      0,
      [
        [0, -1.19],
        [0.47, -1.18],
        [0.78, -1.03],
        [0.82, -0.89],
        [0.72, -0.83],
        [0, -0.83],
      ],
      18,
    );
    for (const [b, radius] of [
      [0.822, 1.055],
      [1.333, 0.445],
      [-0.888, 0.783],
    ])
      ring(shell, brass, 0, b, 0, radius, 0.056, true);
    for (let i = 0; i < 5; i++) {
      const a = (tau * (i + 0.5)) / 5;
      curve(
        shell,
        brass,
        0.039,
        (t) => {
          const w = 0.686 + 0.248 * sin(PI * t);
          return [w * sin(a), -0.91 + 1.79 * t, w * cos(a)];
        },
        8,
      );
    }
    berry(shell, brass, 0, -1.223, 0, 0.225);
    for (let j = -2; j <= 2; j++) {
      const a = j * 0.563;
      berry(shell, cream, 0.696 * sin(a), 1.054, 0.696 * cos(a), 0.059);
    }
  }
  for (const s of [-1, 1]) {
    lantern(front, glass, 0.991 * s, 2.119, 2.246, 0.147);
    board(front, dark, 0.985 * s, 2.42, 2.178, 0.111, 0.113, 0.355);
    const line = (t) => [
      s * (0.516 + t * 2.3),
      3.3 - t * 1.071 - 0.347 * sin(t * PI),
      2.181 + 0.205 * sin(t * PI),
    ];
    curve(front, pine, 0.015, line);
    for (let i = 1; i < 10; i++) {
      const [u, h, v] = line(i / 10);
      post(front, pine, u, h - 0.026, v, 0.023, 0.066, 0.023, 7);
      berry(glass, i % 2 ? 0xffdc85 : 0xfff0cc, u, h - 0.087, v, 0.064);
    }
    oval(root, frost, s * 2.447, 0.013, 2.206, 0.829, 0.258, 0.566);
    oval(root, frost, s * 1.862, 0.015, 2.524, 0.663, 0.132, 0.438);
  }
  // Crease each leaf around a curved midrib, from stem to pointed tip.
  function leaf(g, c, u, h, v, l, w, tilt) {
    const branch = group(g);
    branch.position.set(u, h, v);
    branch.rotation.z = tilt;
    patch(branch, c, 4, 7, (a, t) => {
      const s = 2 * a - 1;
      const shape = sin(t * PI) ** 0.76 * (1.17 - 0.33 * t);
      return [
        s * w * shape,
        l * t,
        w * (0.73 * t * t + 0.36 * shape * (1 - abs(s))),
      ];
    });
    curve(
      branch,
      0xaec573,
      0.0032,
      (t) => [
        0,
        0.86 * l * t,
        w * (0.54 * t * t + 0.39 * sin(t * PI * 0.86)) + 0.001,
      ],
      5,
    );
  }
  function whisk(g, u, h, v, size, tilt) {
    const b = group(g);
    b.position.set(u, h, v);
    b.scale.setScalar(size);
    b.rotation.z = tilt;
    for (let i = -2; i <= 2; i++) {
      const bough = group(b);
      bough.rotation.z = i * 0.188;
      bough.position.set(0.007 * i, 0.191, -0.017 * abs(i));
      post(bough, honey, 0, 0.183, 0, 0.018, 0.743, 0.006, 7);
      for (let j = 0; j < 5; j++) {
        const s = j % 2 ? 1 : -1;
        leaf(
          bough,
          [0x73a954, 0x287356, 0x67934c, 0x468f68][(i + j + 2) % 4],
          0,
          0.124 + j * 0.094 - 0.025 * abs(i),
          0.006 * (6 - j),
          0.228 - 0.014 * abs(i),
          0.067,
          j === 4 ? i * 0.097 : -s * (0.87 - 0.077 * j),
        );
      }
    }
    for (let i = -2; i <= 2; i++)
      post(
        b,
        i % 2 ? rose : 0xe45855,
        0,
        0.209 + i * 0.025,
        0,
        0.066 + 0.005 * cos(i),
        0.027,
      );
    for (const s of [-1, 1]) {
      curve(
        b,
        rose,
        0.014,
        (t) => [
          s * 0.126 * sin(t * PI),
          0.212 + 0.041 * sin(t * tau) + 0.024 * sin(t * PI),
          0.072,
        ],
        10,
      );
      cord(
        b,
        rose,
        0.016,
        [
          [0, 0.221, 0.073],
          [0.057 * s, 0.119, 0.078],
          [0.09 * s, 0.067 + 0.034 * s, 0.065],
        ],
        6,
      );
    }
    berry(b, brass, 0, 0.212, 0.084, 0.032);
  }
  whisk(front, 1.14, 0.058, 2.355, 1.08, -0.391);
  for (let i = 0; i < 5; i++) {
    const u = -1.52 + (i % 3) * 0.27 + (i >= 3 ? 0.12 : 0),
      h = i >= 3 ? 0.427 : 0.183;
    post(front, dark, u, h, 2.239, 0.148, 0.503).rotation.x = PI / 2;
    oval(front, honey, u, h, 2.493, 0.119, 0.119, 0.016);
    ring(front, cedar, u, h, 2.511, 0.064, 0.01);
  }

  // Carved birch ends, tapered legs and a low stretcher under the bench.
  board(inside, cedar, 0, 0.256, -1.34, 2.52, 0.109, 0.133);
  for (const s of [-1, 1]) {
    board(inside, honey, s * 1.228, 0.364, -1.321, 0.205, 0.117, 0.792);
    for (const v of [-1.588, -1.046]) {
      turn(
        inside,
        cedar,
        s * 1.228,
        0.043,
        v,
        [
          [0.11, 0],
          [0.112, 0.032],
          [0.089, 0.061],
          [0.081, 0.117],
          [0.113, 0.225],
          [0.106, 0.266],
          [0.074, 0.304],
          [0, 0.331],
        ],
        14,
      );
      ring(inside, brass, s * 1.228, 0.112, v, 0.086, 0.009, true);
    }
    board(inside, caramel, s * 1.26, 0.843, -1.678, 0.109, 0.823, 0.115);
  }
  for (let i = 0; i < 3; i++) {
    board(
      inside,
      [honey, birch, 0xf5b778][i],
      0,
      0.425,
      -1.594 + 0.266 * i,
      3.015,
      0.141,
      0.257,
      0.047,
    );
    board(
      inside,
      [honey, 0xf7ba77, birch][i],
      0,
      0.754 + i * 0.231,
      -1.586,
      i === 2 ? 2.978 : 2.883,
      0.211,
      0.119,
      0.052,
    );
    for (const s of [-1, 1]) {
      const u = 1.258 * s,
        h = 0.754 + i * 0.231;
      berry(inside, caramel, u, h, -1.526, 0.025);
      berry(inside, brass, u, h, -1.513, 0.019);
    }
  }
  // A little heart and matching sprays of berries on the top rail.
  function heart(g, u, h, v, r, c) {
    for (const s of [-1, 1])
      oval(
        g,
        c,
        u + r * 0.345 * s,
        h,
        v,
        r * 0.525,
        r * 0.864,
        0.013,
        10,
        7,
      ).rotation.z = -s * 0.66;
  }
  heart(inside, 0, 1.219, -1.515, 0.076, rose);
  for (const s of [-1, 1]) {
    for (const offset of [0.08, 0.78]) {
      curve(
        inside,
        0x538053,
        0.007,
        (t) => [s * (offset + 0.35 * t), 1.197 + 0.022 * sin(PI * t), -1.521],
        10,
      );
      for (let i = 0; i < 5; i++) {
        const side = i % 2 ? -1 : 1;
        oval(
          inside,
          side === 1 ? 0x4c8560 : 0x719456,
          s * (offset + 0.058 + i * 0.064),
          1.21 + 0.032 * side,
          -1.516,
          0.044,
          0.017,
          0.007,
          7,
          5,
        ).rotation.z = s * side * 0.63;
      }
    }
    for (let i = 0; i < 3; i++)
      berry(
        inside,
        rose,
        s * (1.121 + 0.037 * i),
        1.214 + 0.021 * cos(i * 3),
        -1.51,
        0.023,
      );
  }
  // Wool seat cushions. The crown is depressed under the sitter and curved
  // around a contrasting welt, so the pad clears the seat without floating.
  function cushion(s) {
    const tone = s < 0 ? 0x247771 : 0xb83f58,
      edge = s < 0 ? 0x8dd6be : 0xff9486;
    function perimeter(t, k, h) {
      const a = tau * t;
      const round = (n) => Math.sign(n) * abs(n) ** 0.46;
      return [
        0.506 * s + 0.476 * k * round(cos(a)),
        h,
        -1.24 - 0.327 * k * round(sin(a)),
      ];
    }
    const loft = [
      [0.78, 0.493],
      [0.929, 0.495],
      [0.99, 0.51],
      [1, 0.54],
      [0.982, 0.561],
      [0.948, 0.579],
      [0.866, 0.587],
      [0.697, 0.579],
      [0.382, 0.56],
      [0, 0.556],
    ];
    patch(inside, tone, 48, loft.length - 1, (t, k) => {
      const [r, h] = loft[Math.round(k * (loft.length - 1))];
      return perimeter(t, r, h + 0.004 * r * sin(6 * tau * t));
    });
    curve(inside, edge, 0.009, (t) => perimeter(t, 1, 0.538), 48);
    curve(inside, cream, 0.006, (t) => perimeter(t, 0.841, 0.588), 48);
    for (let i = -6; i <= 6; i++) {
      const u = s * 0.506 + 0.051 * i;
      oval(
        inside,
        cream,
        u,
        0.571,
        -0.934 - 0.012 * (i / 6) ** 4,
        0.013,
        0.006,
        0.007,
        6,
        4,
      ).rotation.z = 0.34 * s;
    }
  }
  cushion(-1);
  cushion(1);
  // Wool runner with woven eight-petal flowers. One face for each thread
  // of the pattern avoids overlapping layers of nearly coplanar fabric.
  board(inside, 0x236565, 0, 0.059, 0.416, 2.053, 0.029, 1.203, 0.014);
  function diamond(u, v, r, b, a, c) {
    patch(inside, c, 1, 1, (i, j) => {
      const dx = r * (i - j),
        dz = b * (1 - i - j);
      return [
        u + dx * cos(a) - dz * sin(a),
        0.077,
        v + dz * cos(a) + dx * sin(a),
      ];
    });
  }
  for (const s of [-1, 1]) {
    for (let i = -7; i <= 7; i++) {
      const v = 0.416 + i * 0.078;
      cord(
        inside,
        i % 3 ? cream : honey,
        0.011,
        [
          [s * 1.014, 0.06, v],
          [s * 1.061, 0.066, v + 0.008],
          [s * (1.119 + 0.007 * sin(i)), 0.056, v - 0.01 * cos(i * 3.48)],
        ],
        4,
        5,
      );
    }
    for (const [j, c] of [
      [0.042, cream],
      [0.089, 0xe29d5e],
      [0.147, 0x65bca7],
    ]) {
      const w = 1.026 - j,
        d = 0.602 - j;
      for (const side of [0, 1]) {
        const stripe = side
          ? [
              [s * w, -d],
              [s * w, d],
            ]
          : [
              [-w, s * d],
              [w, s * d],
            ];
        patch(inside, c, 1, 1, (a, b) => [
          stripe[a][0] + (side ? (b - 0.5) * 0.021 : 0),
          0.076,
          0.416 + stripe[a][1] + (side ? 0 : (b - 0.5) * 0.021),
        ]);
      }
    }
    for (let i = -6; i <= 6; i++)
      diamond(
        0.126 * i,
        0.416 + 0.383 * s,
        0.042,
        0.026,
        0,
        i % 2 ? 0xa9d2b7 : cream,
      );
  }
  for (let i = -1; i <= 1; i++) {
    const u = i * 0.572,
      radius = i ? 0.16 : 0.255;
    for (let j = 0; j < 8; j++) {
      const a = (j * PI) / 4;
      diamond(
        u + sin(a) * radius * 0.608,
        0.416 + cos(a) * radius * 0.608,
        radius * 0.169,
        radius * (j % 2 ? 0.291 : 0.415),
        -a,
        j % 2 ? 0x81bda7 : cream,
      );
    }
    diamond(u, 0.416, radius * 0.166, radius * 0.166, 0, brass);
  }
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
  turn(
    inside,
    birch,
    1.916,
    0.54,
    -1.163,
    [
      [0, -0.013],
      [0.381, -0.013],
      [0.401, 0],
      [0.402, 0.039],
      [0.383, 0.059],
      [0, 0.059],
    ],
    24,
  );
  // Three rolled towels. A curved end seam follows each spiral of terry.
  for (let i = 0; i < 3; i++) {
    const towel = group(inside),
      contrast = [pine, rose, 0xc67367][i];
    towel.position.set(
      1.91 + (i === 2 ? 0 : i === 0 ? -0.165 : 0.165),
      i === 2 ? 1.011 : 0.748,
      -1.147,
    );
    towel.rotation.y = -0.19 + i * 0.139;
    const roll = turn(
      towel,
      [0x97d4c8, 0xffc5b2, 0xfff4e3][i],
      0,
      0,
      0,
      [
        [0, -0.279],
        [0.115, -0.279],
        [0.15, -0.255],
        [0.159, -0.205],
        [0.158, 0.23],
        [0.144, 0.282],
        [0.127, 0.297],
        [0, 0.297],
      ],
      20,
    );
    roll.rotation.x = PI / 2;
    for (const z of [0.138, 0.177])
      ring(towel, contrast, 0, 0, z, 0.154, 0.009);
    curve(
      towel,
      [0x4f9891, 0xd18c85, 0xd3b89c][i],
      0.008,
      (t) => {
        const r = 0.125 - 0.105 * t;
        return [r * cos(11 * t), r * sin(11 * t), 0.298];
      },
      32,
    );
    ring(towel, cream, 0, 0, 0.291, 0.135, 0.009);
  }
  whisk(inside, 1.768, 1.163, -1.566, 1.094, -0.344);
  board(inside, dark, 1.907, 1.284, -1.677, 0.767, 0.128, 0.125);
  for (let i = 0; i < 3; i++)
    berry(inside, brass, 1.684 + i * 0.216, 1.284, -1.584, 0.042);

  // A cast enamel stove with a copper lip and a little arched fire door.
  const stove = group(inside),
    enamel = 0x254652,
    copper = 0xbc6039;
  stove.position.set(-1.813, 0.048, -0.295);
  turn(
    stove,
    enamel,
    0,
    0,
    0,
    [
      [0.354, 0],
      [0.4, 0.046],
      [0.406, 0.105],
      [0.375, 0.132],
      [0.399, 0.196],
      [0.425, 0.561],
      [0.416, 0.63],
      [0.452, 0.683],
      [0.458, 0.764],
      [0.423, 0.788],
      [0, 0.788],
    ],
    36,
  );
  turn(
    stove,
    coal,
    0,
    0,
    -0.23,
    [
      [0.161, 0.73],
      [0.148, 0.908],
      [0.109, 0.995],
      [0.107, 2.38],
      [0.161, 2.44],
      [0.17, 2.5],
      [0.17, 2.584],
    ],
    22,
  );
  for (const h of [1.476, 2.379]) {
    post(stove, copper, 0, h, -0.23, 0.118, 0.074, 0.119, 22);
    ring(stove, brass, 0, h + 0.033, -0.23, 0.116, 0.008, true);
  }
  for (const [h, r] of [
    [0.085, 0.408],
    [0.609, 0.42],
    [0.726, 0.455],
    [0.78, 0.464],
  ]) {
    ring(stove, copper, 0, h, 0, r, 0.028, true);
    ring(stove, brass, 0, h + 0.019, 0, r + 0.015, 0.008, true);
  }
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.303;
    berry(stove, brass, 0.449 * sin(a), 0.662, 0.449 * cos(a), 0.016);
  }
  for (const s of [-1, 1]) {
    for (let j = -1; j <= 1; j++) {
      const a = s * (1.09 + j * 0.178);
      board(
        stove,
        coal,
        0.407 * sin(a),
        0.362,
        0.407 * cos(a),
        0.034,
        0.261,
        0.027,
        0.013,
      ).rotation.y = a;
    }
  }
  function arch(t) {
    return [0.238 * cos(t * PI), 0.403 + 0.147 * sin(t * PI)];
  }
  // Following the arch with the flame surface leaves no square corners.
  patch(fire, 0xff802d, 20, 1, (t, k) => {
    const [u, h] = arch(t);
    return [-1.813 + u, 0.048 + 0.203 + k * (h - 0.203), 0.169];
  });
  board(stove, coal, 0, 0.342, 0.397, 0.578, 0.356, 0.106, 0.049);
  board(stove, coal, 0, 0.424, 0.389, 0.39, 0.272, 0.076, 0.037);
  curve(stove, copper, 0.035, (t) => [...arch(t), 0.478]);
  curve(stove, brass, 0.01, (t) => [...arch(t), 0.511]);
  board(stove, copper, 0, 0.202, 0.475, 0.538, 0.065, 0.066, 0.029);
  for (const s of [-1, 1]) {
    post(stove, copper, 0.238 * s, 0.306, 0.477, 0.035, 0.23);
    berry(stove, brass, 0.238 * s, 0.207, 0.506, 0.022);
    post(stove, coal, 0.111 * s, 0.332, 0.49, 0.013, 0.26);
  }
  for (let i = 0; i < 2; i++)
    board(stove, coal, 0, 0.265 + i * 0.071, 0.494, 0.452, 0.026, 0.034);
  berry(stove, brass, 0.251, 0.366, 0.513, 0.043);
  for (let i = 0; i < 22; i++) {
    const a = 2.4 * i,
      r = 0.362 * Math.sqrt(i / 22);
    const stone = oval(
      stove,
      [0x494353, 0x69757c, 0x605965, 0x434d5a, 0x373c4a][i % 5],
      r * sin(a),
      0.978 - r * 0.405 + 0.021 * cos(i * 27),
      r * cos(a),
      0.126 + 0.029 * sin(i * 8),
      0.098 + 0.019 * cos(i * 12),
      0.123 + 0.023 * sin(i * 4.8),
      14,
      9,
    );
    stone.rotation.set(0.37 * sin(i * 4), a, 0.36 * sin(i * 7));
  }

  const bucket = tub(inside, -1.352, 0.058, 0.36, 0.261);
  post(bucket, 0x669fa7, 0, 1.165, 0, 0.912, 0.039, 0.92, 32);
  ring(bucket, brass, 0, 1.223, 0, 0.97, 0.033, true);
  for (const s of [-1, 1]) {
    curve(
      bucket,
      0xbce5d8,
      0.016,
      (t) => [
        s * 0.703 * sin(1.2 * t + 0.45),
        1.19,
        0.67 * cos(1.2 * t + 0.45),
      ],
      10,
    );
    berry(bucket, brass, s, 1, -0.106, 0.094);
  }
  curve(bucket, coal, 0.041, (t) => [
    cos(PI * t),
    0.994 + 0.979 * sin(PI * t),
    -0.106,
  ]);
  curve(
    bucket,
    honey,
    0.092,
    (t) => [
      cos(PI * (0.343 + 0.314 * t)),
      0.994 + 0.979 * sin(PI * (0.343 + 0.314 * t)),
      -0.106,
    ],
    12,
  );
  const ladle = layer(root);
  ladle.position.set(-1.338, 0.365, 0.419);
  turn(
    ladle,
    copper,
    0,
    0,
    0,
    [
      [0, -0.06],
      [0.057, -0.054],
      [0.096, -0.027],
      [0.12, 0.031],
      [0.118, 0.053],
      [0.103, 0.052],
      [0.092, 0.014],
      [0.054, -0.032],
      [0, -0.043],
    ],
    22,
  );
  ring(ladle, brass, 0, 0.048, 0, 0.115, 0.008, true);
  oval(ladle, 0x8edada, 0, 0.042, 0, 0.105, 0.009, 0.101);
  const handle = group(ladle);
  handle.position.set(0.085, 0.012, 0);
  handle.rotation.z = -0.42;
  turn(
    handle,
    birch,
    0,
    0,
    0,
    [
      [0.027, 0],
      [0.022, 0.134],
      [0.029, 0.302],
      [0.041, 0.41],
      [0.039, 0.436],
      [0.018, 0.451],
      [0, 0.451],
    ],
    14,
  );
  for (const h of [0.044, 0.071, 0.368, 0.391])
    ring(
      handle,
      h < 0.1 ? brass : pine,
      0,
      h,
      0,
      h < 0.1 ? 0.025 : 0.039,
      0.005,
      true,
    );
  const splash = layer(root, true);
  cord(
    splash,
    0x8cd6e3,
    0.013,
    [
      [0, 0, 0],
      [0.017, -0.051, -0.02],
      [0.025, -0.161, -0.074],
      [0.023, -0.235, -0.096],
    ],
    12,
    7,
  );
  for (let j = 0; j < 9; j++) {
    const t = j * 2.4;
    oval(
      splash,
      j % 2 ? 0xace1ee : frost,
      0.025 + 0.082 * cos(t),
      -0.198 + 0.05 * sin(j * 12.7),
      -0.098 + 0.083 * sin(t),
      0.01,
      0.018,
      0.01,
      7,
      5,
    ).rotation.z = cos(t) * 0.67;
  }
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

  // Drifting steam has depth. Wisps behind the bench, around the stove and
  // across the boards all depth-test against visitors. One transparent batch,
  // drawn back to front, uses the existing noise atlas. No screen filter.
  const humidity = { value: 0 };
  function makeVapour() {
    const positions = [],
      coordinates = [],
      indices = [];
    function veil(u, h, v, w, b, density, kind = 0) {
      const base = positions.length / 3;
      for (const [a, t] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(u + w * 0.5 * a, h + b * 0.5 * t, v);
        coordinates.push(a, t, density, kind);
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    // Warm halos sit just in front of the glass, in the rising haze.
    veil(0, 1.58, -1.47, 6.1, 2.34, 0.234);
    for (const s of [-1, 1])
      veil(s * 1.305, 1.963, -1.254, 1.52, 1.55, 0.38, 2);
    veil(0, 0.39, -0.902, 5.6, 0.81, 0.21);
    veil(0.19, 2.275, -0.816, 6.88, 1.48, 0.195);
    veil(-1.72, 1.78, -0.235, 1.87, 1.83, 0.38, 1);
    veil(-1.19, 2.22, -0.052, 3.8, 1.24, 0.31);
    veil(1.97, 1.2, 0.02, 1.66, 2.55, 0.24);
    veil(-1.813, 0.38, 0.28, 1.38, 1.12, 0.28, 3);
    veil(-1.97, 0.94, 0.33, 1.66, 2.46, 0.27);
    veil(0, 0.222, 0.641, 6.32, 0.72, 0.23);
    veil(0.14, 2.24, 1.22, 5.65, 1.07, 0.19);
    veil(0.26, 0.205, 1.43, 5.8, 0.51, 0.22);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("veil", new T.Float32BufferAttribute(coordinates, 4));
    geometry.setIndex(indices);
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { fiber: { value: grainMap }, time: clockTime, heat, humidity },
      vertexShader: `
        varying vec4 haze;
        varying vec3 p;
        attribute vec4 veil;
        void main(){
          p=position;
          haze=veil;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec4 haze;
        varying vec3 p;
        uniform sampler2D fiber;
        uniform float time,heat,humidity;
        void main(){
          float kind=haze.w;
          vec2 uv=haze.xy;
          float d=dot(uv,uv);
          if(kind>1.5){
            float shine=max(0.,1.-d);
            vec3 c=kind>2.5?vec3(1.8,.36,.036):vec3(1.64,.85,.25);
            gl_FragColor=vec4(c,haze.z*shine*shine*(.4+humidity*.12));
          }else{
            bool column=kind>.5;
            float t=time*.123;
            vec2 st=p.xy+vec2(.52,-.96)*p.z;
            st-=column?vec2(.12,3.42)*t:vec2(.84*cos(p.z*3.1),.29)*t;
            vec2 scale=column?vec2(.24,.17):vec2(.094,.227);
            float curl=texture2D(fiber,st*scale*.72+vec2(.07*t,.17*t)).r-.48;
            vec2 warped=st*scale+vec2(.31,-.23)*curl;
            float w=texture2D(fiber,warped).r;
            float f=texture2D(fiber,warped*1.64-vec2(.32*w,t*.096)).r;
            float m=smoothstep(.295,.773,.61*w+.39*f);
            vec3 c=mix(vec3(.69,.75,.84),vec3(1.,.817,.62),smoothstep(.15,1.8,p.y));
            float alpha=haze.z*(.126+.874*m)*(1.+humidity*1.21);
            alpha*=smoothstep(.078,.204,p.y)*(1.-smoothstep(2.413,2.575,p.y));
            alpha*=1.-smoothstep(2.19,2.377,abs(p.x));
            if(column){
              uv.x+=.32*sin(5.*p.y-2.46*time)+.71*curl;
              uv.x/=.68+.34*uv.y+.31*heat;
              d=dot(uv,uv);
              alpha*=.89+heat*1.03;
            }else{
              uv.y+=.81*curl;
              d=dot(uv,uv);
              float windowRadius=length(p.xy-vec2(0.,1.889));
              alpha*=.26+.74*smoothstep(.22,.84,windowRadius);
            }
            alpha*=1.-smoothstep(.78,1.,max(abs(haze.x),abs(haze.y)));
            gl_FragColor=vec4(c,alpha*(1.-smoothstep(.06,1.,d)));
          }
          #include <colorspace_fragment>
        }`,
    });
    const vapour = new T.Mesh(geometry, material);
    vapour.name = "Sauna mist";
    vapour.renderOrder = 2;
    root.add(vapour);
    return vapour;
  }
  // Use one plume for either the chimney or the stove. A short tail of
  // extra particles curls out of the doorway when approaching from the ice.
  const plumeCount = 28,
    doorCount = 16;
  function makeMist() {
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: plumeCount + doorCount }, (_, i) => [
          i < plumeCount ? i / plumeCount : 1 + (i - plumeCount) / doorCount,
          cos(2.4 * i),
          sin(2.4 * i),
        ]).flat(),
        3,
      ),
    );
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: clockTime,
        pulse: heat,
        indoors,
        humidity,
        fiber: { value: grainMap },
      },
      vertexShader: `
        uniform float time,pulse,indoors,humidity;
        varying float alpha;
        void main(){
          float t=fract(position.x+time*(.21+indoors*.22));
          float width=.049+.12*t+pulse*(.063+.15*t);
          vec3 q=vec3(position.y*width,t*(2.03-indoors*.65),position.z*width);
          q.x+=t*(.18+.178*sin(5.*t-time*1.57)+.34*(1.-indoors));
          bool doorway=position.x>=1.;
          if(doorway){
            // Offset from the chimney origin to the lintel.
            q=vec3(1.79+.41*position.y+.22*t*sin(4.*t+time),-3.52+.99*t+.27*position.z,2.38+1.12*t);
          }
          vec4 mv=modelViewMatrix*vec4(q,1.);
          gl_Position=projectionMatrix*mv;
          float size=doorway?468.+150.*t:133.+t*284.+pulse*141.;
          gl_PointSize=clamp(size/max(-mv.z,.12),2.,176.);
          alpha=(.13+.021*(1.-indoors)+pulse*.142)*smoothstep(0.,.14,t)*(1.-smoothstep(.48,1.,t));
          if(doorway)alpha*=.76+.74*humidity;
        }`,
      fragmentShader: `
        varying float alpha;
        uniform float time;
        uniform sampler2D fiber;
        void main(){
          vec2 uv=gl_PointCoord-.5;
          float d=max(0.,1.-4.*dot(uv,uv));
          float swirl=texture2D(fiber,.21*uv+vec2(.036*time,.097*time)).r;
          gl_FragColor=vec4(1.,.959,.887,d*d*alpha*(.27+1.53*swirl));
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
        opacity: 0.59,
        alphaMap: blob,
        depthWrite: false,
      }),
      20,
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
    for (const s of [-1, 1]) {
      for (const v of [-1.588, -1.046])
        shade(s * 1.228, 0.054, v, 0.501, 0.521);
      shade(s * 0.506, 0.498, -1.24, 1.43, 0.95);
    }
    const fixed = count;
    function visitor(actor) {
      const p = actor.root.position;
      if (
        count === shades.instanceMatrix.count ||
        !actor.root.visible ||
        !saunaSite.inside(p)
      )
        return;
      if (p.y - y > 0.418) shade(x - p.x, 0.59, z - p.z, 0.788, 0.432);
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
    vapour,
    shadows,
    poured = -10,
    previousHumidity = 0,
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
    humidity.value = previousHumidity = 0;
    focus = 0;
  }
  function pour() {
    const now = clockTime.value;
    if (now - poured < 2.1) return false;
    previousHumidity = humidity.value;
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
    indoors.value = +open;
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
    if (fire.visible && !lake.value) lake.value = winterView();
    if (open && !vapour) vapour = makeVapour();
    if (vapour) vapour.visible = open;
    shadows?.(open);
    const elapsed = clockTime.value - poured;
    splash.visible = open && elapsed > 0.62 && elapsed < 1.17;
    splash.position.set(-1.714, 1.329 + sin(28 * elapsed) * 0.006, -0.137);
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
    cloud.geometry.setDrawRange(
      0,
      plumeCount + (!open && inside.visible ? doorCount : 0),
    );
    if (open) cloud.position.set(-1.813, 0.983, -0.295);
    else cloud.position.set(-1.79, 4.56, -0.85);
    heat.value = open
      ? smooth((elapsed - 0.56) / 0.387) *
        (1 - smooth((elapsed - 1.56) / 2.478))
      : 0;
    humidity.value =
      (previousHumidity +
        (1 - previousHumidity) * smooth((elapsed - 0.74) / 1.39)) *
      (1 - smooth((elapsed - 2.61) / 5.76));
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
    ambient.intensity = 1.6 - 0.32 * darkness.value;
    sun.intensity = 0.15;
    bounce.color.set(0xffcf97);
    bounce.intensity = 1.37 - 0.24 * darkness.value;
    return camera.position.distanceTo(p);
  }
  return { view: frame, mark, freePlace, controls, receive, reset };
})();
