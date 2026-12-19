// The puppets are continuous clay surfaces. A signed field defines the rest
// pose. Surface nets turn the zero crossing into a smooth, riggable mesh.
function claySurface(distance, step) {
  const nx = Math.ceil(1.7 / step),
    ny = Math.ceil(2.57 / step),
    nz = Math.ceil(1.68 / step);
  const stride = [1, nx, nx * ny];
  const field = new Float32Array(nx * ny * nz);
  const cells = new Int32Array(field.length);
  const ox = -0.85,
    oy = -0.06,
    oz = -1.01;
  let n = 0;
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        field[n++] = distance(ox + i * step, oy + j * step, oz + k * step);
  const verts = [],
    tri = [],
    corners = [],
    edges = [];
  for (let i = 0; i < 8; i++) {
    corners.push((i & 1) + ((i >> 1) & 1) * nx + (i >> 2) * nx * ny);
    for (let d = 0; d < 3; d++) if (!(i & (1 << d))) edges.push([i, d]);
  }
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const idx = i + nx * (j + k * ny);
        const a = field[idx];
        if (abs(a) > step * 2.2) continue;
        let x = 0,
          y = 0,
          z = 0,
          count = 0;
        // Average intersections along the twelve edges of this cell.
        for (const [corner, d] of edges) {
          const q = idx + corners[corner],
            u = field[q],
            v = field[q + stride[d]];
          if (u < 0 === v < 0) continue;
          const t = u / (u - v);
          x += (corner & 1) + (d === 0 ? t : 0);
          y += ((corner >> 1) & 1) + (d === 1 ? t : 0);
          z += (corner >> 2) + (d === 2 ? t : 0);
          count++;
        }
        if (!count) continue;
        const base = verts.length / 3;
        cells[idx] = base;
        verts.push(
          ox + (i + x / count) * step,
          oy + (j + y / count) * step,
          oz + (k + z / count) * step,
        );
        for (let d = 0; d < 3; d++) {
          if (a < 0 === field[idx + stride[d]] < 0) continue;
          const e = stride[(d + 1) % 3],
            f = stride[(d + 2) % 3];
          const b = cells[idx - e],
            c = cells[idx - e - f],
            h = cells[idx - f];
          if (a < 0) tri.push(base, b, c, base, c, h);
          else tri.push(base, h, c, base, c, b);
        }
      }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geo.setIndex(tri);
  const normals = [];
  const e = step * 0.65;
  for (let i = 0; i < verts.length; i += 3) {
    let x = verts[i],
      y = verts[i + 1],
      z = verts[i + 2];
    let normal = vec(
      distance(x + e, y, z) - distance(x - e, y, z),
      distance(x, y + e, z) - distance(x, y - e, z),
      distance(x, y, z + e) - distance(x, y, z - e),
    ).normalize();
    normals.push(normal.x, normal.y, normal.z);
  }
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  return geo;
}

function join(a, b, k) {
  const u = max(k - abs(a - b), 0);
  return min(a, b) - (0.25 * u * u) / k;
}
function egg(x, y, z, w, h, d) {
  x /= w;
  y /= h;
  z /= d;
  return (Math.sqrt(x * x + y * y + z * z) - 1) * min(w, h, d);
}

function puppetGeometry(mamma) {
  const width = mamma ? 1 : 1.04;
  function field(x, y, z) {
    const u = abs(x);
    let d = egg(x, y - 0.8, z + 0.027, 0.501 * width, 0.525, 0.495 * width);
    d = join(d, egg(x, y - 1.18, z, 0.396, 0.439, 0.363), 0.199);
    if (y > 1.16) {
      d = join(d, egg(x, y - 1.754, z + 0.073, 0.348, 0.51, 0.356), 0.17);
      d = join(d, egg(x, y - 1.622, z + 0.45, 0.345, 0.317, 0.37), 0.122);
      if (y > 1.94 && mamma) {
        const h = y - 2.203;
        const l = u - 0.225 - 0.33 * h;
        const ear = egg(
          l,
          h,
          z + 0.017,
          0.101 - 0.216 * h,
          0.192,
          0.094 - 0.135 * h,
        );
        const inside = egg(l, h - 0.02, z + 0.092, 0.063, 0.133, 0.05);
        d = join(d, max(ear, -inside), 0.044);
      }
    }
    if (y < 0.71) {
      d = join(
        d,
        egg(
          u - 0.24,
          y - 0.304,
          z,
          0.162 + 0.098 * (y - 0.21),
          0.319,
          0.168 + 0.097 * (y - 0.2),
        ),
        0.081,
      );
      d = join(
        d,
        egg(u - 0.24, y - 0.099, z + 0.062, 0.155, 0.101, 0.207),
        0.056,
      );
    }
    if (y > 0.44 && y < 1.53 && u > 0.207) {
      const a = clamp((1.24 - y) / 0.55, 0, 1);
      const arm = u - 0.385 - 0.261 * a - 0.056 * sin(a * PI);
      let limb = egg(arm, y - 1.022, z + 0.084 * a, 0.115, 0.325, 0.135);
      limb = join(
        limb,
        egg(u - 0.658, y - 0.76, z + 0.112, 0.109, 0.131, 0.126),
        0.05,
      );
      limb = join(
        limb,
        egg(u - 0.598, y - 0.787, z + 0.211, 0.055, 0.084, 0.066),
        0.024,
      );
      if (y < 0.77)
        for (let k = -1; k <= 1; k++)
          limb = join(
            limb,
            egg(
              u - 0.652 + k * 0.041,
              y - 0.682,
              z + 0.156,
              0.041,
              0.067,
              0.067,
            ),
            0.009,
          );
      d = join(d, limb, 0.061);
    }
    return d;
  }
  const geo = claySurface(field, 0.017);
  const p = geo.attributes.position,
    n = geo.attributes.normal;
  const indices = [],
    weights = [],
    shades = [];
  // Joint order is pelvis, head, left/right hands and left/right feet.
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      u = abs(x);
    const head = smooth((y - 1.237) / 0.306);
    const arm =
      smooth((u - 0.34 - 0.134 * smooth((1.31 - y) / 0.49)) / 0.094) *
      smooth((y - 0.51) / 0.1) *
      smooth((1.4 - y) / 0.19);
    const foot = smooth((0.53 - y) / 0.25);
    indices.push(0, 1, x < 0 ? 2 : 3, x < 0 ? 4 : 5);
    weights.push(1 - head - arm - foot, head, arm, foot);
    // Bake proximity shadows from the sculpt into the surface, even where
    // a camera depth buffer can't see the contact between hand and hip.
    const facing = vec(n.getX(i), n.getY(i), n.getZ(i));
    let ao = 1;
    for (const r of [0.045, 0.12, 0.23]) {
      const free =
        field(x + facing.x * r, y + facing.y * r, z + facing.z * r) / r;
      ao -= 0.143 * clamp(1 - free, 0, 1);
    }
    const band = (k, r) => Math.exp(-(((y - k) / r) ** 2));
    ao -= 0.35 * band(1.34, 0.12) * smooth(-z * 3) - 0.03 * n.getY(i);
    ao -= 0.36 * band(0.01, 0.14);
    if (!mamma) ao -= 0.42 * band(2.12, 0.114);
    if (mamma) ao -= 0.23 * band(0.877, 0.085) * smooth((0.55 - u) / 0.053);
    const cheek =
      smooth((-z - 0.39) * 9) * band(1.716, 0.125) * smooth((u - 0.2) * 8);
    const pink =
      cheek * 0.24 + smooth((y - 2.22) * 10) * smooth((-z - 0.02) * 20) * 0.4;
    ao = clamp(ao, 0.08, 1.03);
    shades.push(ao, ao ** 1.25 * (1 - pink), ao ** 1.48 * (1 - pink * 0.8));
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  return geo;
}

// A soft grazing light on the nap of the fabric, with fine, surface-locked
// flecks. The light changes color with the sun and the lanterns.
function velvet(color, skin = false) {
  const mat = new T.MeshStandardMaterial({
    color,
    roughness: 0.92,
    vertexColors: skin,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vFiber;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vFiber=position;",
      );
    // At a grazing angle MSAA can extrapolate vertex color outside a very
    // thin triangle. Keep that value in range before the sheen square root.
    shader.fragmentShader =
      "varying vec3 vFiber;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      diffuseColor.rgb=clamp(diffuseColor.rgb,0.,1.);`,
        )
        .replace(
          "#include <opaque_fragment>",
          `
      vec3 thread=fract(floor(vFiber*420.)*vec3(.1031,.1030,.0973));
      thread+=dot(thread,thread.yzx+33.33);
      float grain=fract((thread.x+thread.y)*thread.z);
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.28);
      float up=clamp((inverseTransformDirection(normal,viewMatrix)).y+.58, .08,1.0);
      vec3 skyLight=hemisphereLights[0].skyColor;
      vec3 key=directionalLights[0].color;
      vec3 nw=inverseTransformDirection(normal,viewMatrix);
      float transmission=smoothstep(-.93,.91,dot(nw,normalize(vec3(.94,.4,-.33))));
      outgoingLight+=key*transmission*(rim*.23+.042)*diffuseColor.rgb;
      outgoingLight*=.79+.21*smoothstep(-.89,.52,nw.y);
      outgoingLight*=.96+.08*grain;
      outgoingLight+=rim*up*(.33+.38*grain)*skyLight*sqrt(diffuseColor.rgb);
      #include <opaque_fragment>`,
        );
  };
  return mat;
}
function sweep(parent, c, points, r, n = 10) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => vec(x, y, z)));
  return mesh(parent, new T.TubeGeometry(curve, 24, r, n), c, 0, 0, 0);
}
function lathe(parent, c, profile) {
  const curve = new T.SplineCurve(profile.map(([r, y]) => new T.Vector2(r, y)));
  const geo = new T.LatheGeometry(curve.getPoints(profile.length * 5), 80);
  return mesh(parent, geo, c, 0, 0, 0);
}
function feltHat(head) {
  const hat = group(head);
  hat.position.set(0.007, 0.747, -0.095);
  hat.rotation.set(0.087, 0, -0.055);
  const felt = velvet(0x302831);
  lathe(hat, felt, [
    [0.001, -0.034],
    [0.33, -0.031],
    [0.405, -0.014],
    [0.422, 0.009],
    [0.402, 0.028],
    [0.312, 0.029],
    [0.302, 0.086],
    [0.299, 0.236],
    [0.321, 0.42],
    [0.311, 0.445],
    [0.244, 0.454],
    [0.001, 0.454],
  ]);
  lathe(hat, 0x563843, [
    [0.308, 0.034],
    [0.315, 0.04],
    [0.313, 0.094],
    [0.309, 0.119],
    [0.299, 0.12],
  ]);
  sweep(
    hat,
    0x865948,
    [
      [0.305, 0.047, 0],
      [0.22, 0.047, 0.22],
      [0, 0.047, 0.311],
      [-0.22, 0.047, 0.22],
      [-0.305, 0.047, 0],
    ],
    0.004,
  );
  return hat;
}
function apron(pelvis) {
  const cotton = document.createElement("canvas");
  cotton.width = 1024;
  cotton.height = 512;
  const ctx = cotton.getContext("2d");
  ctx.fillStyle = "#ffefd6";
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = "#c83021";
  for (let x = 0; x < 1024; x += 64) ctx.fillRect(x, 0, 29, 512);
  ctx.fillStyle = "#852b2155";
  ctx.fillRect(0, 493, 1024, 3);
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = "#fffae9b0";
  ctx.lineWidth = 2;
  for (let y of [10, 482]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(cotton);
  map.colorSpace = T.SRGBColorSpace;
  const fabric = velvet(0xffffff);
  fabric.map = map;
  fabric.side = T.DoubleSide;
  // Gather the fabric at the waist, then flare the hem over the belly.
  const skirt = new T.PlaneGeometry(1, 1, 160, 20);
  const p = skirt.attributes.position,
    uv = skirt.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = uv.getX(i) * tau,
      t = 1 - uv.getY(i);
    const pleat =
      0.025 * sin(13 * a + 0.75 * t) +
      0.012 * sin(6 * a - 0.7) +
      0.008 * sin(19 * a);
    const r = 0.514 + 0.052 * t + pleat * (0.146 + 0.91 * t);
    p.setXYZ(
      i,
      r * sin(a),
      -0.591 * t +
        t *
          t *
          (0.029 * cos(4 * a) + 0.019 * sin(7 * a + 0.3) + 0.043 * cos(a)),
      r * cos(a),
    );
  }
  skirt.computeVertexNormals();
  // Pivot at the waistband so the hem swings without pulling through the hip.
  const cloth = mesh(pelvis, skirt, fabric, 0, 0.887, -0.027);
  const red = velvet(0xe83e2a),
    flax = velvet(0xffefd7);
  const belt = lathe(pelvis, red, [
    [0.483, 0.845],
    [0.518, 0.85],
    [0.524, 0.893],
    [0.488, 0.906],
  ]);
  belt.position.z = -0.023;
  // Two loops and curling tails made from cloth strips with a rolled edge.
  function ribbon(pts, width) {
    const g = new T.PlaneGeometry(1, 1, 10, 26),
      p = g.attributes.position;
    const curve = new T.CatmullRomCurve3(pts.map((a) => vec(...a)));
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2,
        t = p.getY(i) + 0.5;
      const v = curve.getPoint(t),
        d = curve.getTangent(t);
      const b = vec(-d.y, d.x, 0).normalize();
      v.addScaledVector(b, width * u * (0.55 + 0.45 * sin(t * PI)));
      v.z += 0.016 * (1 - u * u);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    const stripe = red.clone();
    stripe.side = T.DoubleSide;
    mesh(pelvis, g, stripe, 0, 0, 0);
    const trace = [];
    for (let i = 2; i < p.count; i += 11)
      trace.push([p.getX(i), p.getY(i), p.getZ(i) + 0.002]);
    sweep(pelvis, flax, trace, 0.013);
  }
  for (let s of [-1, 1]) {
    ribbon(
      [
        [0, 0.87, 0.511],
        [s * 0.135, 0.944, 0.51],
        [s * 0.241, 0.977 + s * 0.02, 0.553],
        [s * 0.223, 0.892, 0.591],
        [s * 0.145, 0.845, 0.605],
        [0, 0.86, 0.56],
      ],
      0.064,
    );
    ribbon(
      [
        [0, 0.868, 0.52],
        [s * 0.056, 0.773, 0.558],
        [s * 0.103, 0.635, 0.568],
        [s * 0.178, 0.55 + 0.036 * s, 0.606],
      ],
      0.076,
    );
  }
  ball(pelvis, red, 0, 0.874, 0.568, 0.063, 0.061, 0.054);
  return cloth;
}
function expression(head, mamma) {
  const eyes = [];
  const gloss = new T.MeshStandardMaterial({
    color: mamma ? 0x447256 : 0x775135,
    roughness: 0.24,
  });
  const glint = new T.MeshBasicMaterial({ color: 0xffffff });
  for (const s of [-1, 1]) {
    const eye = group(head);
    eyes.push(eye);
    eye.position.set(s * 0.147, 0.586, -0.351);
    eye.rotation.set(-0.34, -s * 0.44, 0);
    ball(eye, 0xfffcf1, 0, 0, 0, 0.081, 0.093, 0.042);
    ball(eye, gloss, -s * 0.017, 0, -0.031, 0.046, 0.062, 0.028);
    ball(eye, 0x271e22, -s * 0.016, -0.005, -0.05, 0.028, 0.041, 0.014);
    ball(eye, glint, -s * 0.012 + 0.007, 0.024, -0.062, 0.012, 0.014, 0.006);
    ball(eye, glint, -s * 0.012 - 0.018, 0.001, -0.062, 0.004, 0.004, 0.002);
    sweep(
      head,
      0x533c33,
      [
        [s * 0.072, 0.68, -0.337],
        [s * 0.121, 0.697, -0.314],
        [s * 0.157, 0.691, -0.302],
        [s * 0.2, 0.665, -0.281],
      ],
      0.011,
    );
  }
  return function blink(t) {
    const phase = (t + (mamma ? 1.57 : 3.1)) % 5.77;
    for (const eye of eyes)
      eye.scale.y = 1 - 0.94 * Math.exp(-(((phase - 0.12) / 0.055) ** 2));
  };
}
function lantern(hand) {
  const lamp = group(hand);
  lamp.position.set(0.034, -0.704, -0.146);
  const brass = 0x9a5520,
    bronze = 0x3e2726;
  sweep(
    lamp,
    bronze,
    [
      [-0.128, 0.134, 0],
      [-0.133, 0.248, 0],
      [0, 0.337, 0],
      [0.133, 0.248, 0],
      [0.128, 0.134, 0],
    ],
    0.014,
  );
  const light = new T.PointLight(0xffa43e, 0, 5.4);
  lamp.add(light);
  lathe(lamp, glow, [
    [0.092, -0.14],
    [0.134, -0.037],
    [0.113, 0.104],
    [0.09, 0.135],
  ]);
  lathe(lamp, bronze, [
    [0.001, 0.105],
    [0.155, 0.109],
    [0.158, 0.134],
    [0.085, 0.183],
    [0.059, 0.221],
    [0.001, 0.224],
  ]);
  lathe(lamp, bronze, [
    [0.001, -0.185],
    [0.15, -0.167],
    [0.139, -0.132],
    [0.092, -0.113],
  ]);
  for (const h of [-0.145, 0.122]) tube(lamp, brass, 0, h, 0, 0.158, 0.021);
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2 + 0.63;
    tube(lamp, brass, sin(a) * 0.134, 0, cos(a) * 0.134, 0.009, 0.29);
  }
  return { lamp, light };
}
function walker(mamma) {
  const root = group(),
    bones = [];
  function bone(parent, x, y, z) {
    const b = new T.Bone();
    parent.add(b);
    b.position.set(x, y, z);
    bones.push(b);
    return b;
  }
  const skin = new T.SkinnedMesh(puppetGeometry(mamma), velvet(0xfff6e8, true));
  skin.castShadow = skin.receiveShadow = true;
  skin.frustumCulled = false;
  root.add(skin);
  const pelvis = bone(skin, 0, 0, 0),
    head = bone(pelvis, 0, 1.412, 0);
  const arms = [-1, 1].map((s) => bone(pelvis, s * 0.389, 1.246, 0));
  const legs = [-1, 1].map((s) => bone(skin, s * 0.235, 0.438, 0));
  skin.bind(new T.Skeleton(bones));
  const blink = expression(head, mamma);
  const cloth = mamma ? apron(pelvis) : null,
    hat = mamma ? null : feltHat(head);
  const tail = group(pelvis);
  tail.position.set(0, 0.492, 0.296);
  const ivory = velvet(0xfff2de);
  sweep(
    tail,
    ivory,
    [
      [0, 0, 0],
      [0, -0.046, 0.205],
      [0.056, -0.18, 0.349],
      [0.154, -0.194, 0.47],
    ],
    0.021,
  );
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    ball(
      tail,
      ivory,
      0.192 + sin(a) * 0.034,
      -0.181 + cos(a) * 0.039,
      0.516,
      0.044,
      0.047,
      0.115,
    ).rotation.set(-0.12 + 0.18 * cos(a), 0.62 + 0.23 * sin(a), 0);
  }
  // Mamma carries her small leather bag on her free arm.
  let bag;
  if (mamma) {
    bag = group(arms[0]);
    bag.position.set(-0.315, -0.756, -0.123);
    const hide = new T.MeshStandardMaterial({
      color: 0x37252a,
      roughness: 0.55,
    });
    const brass = new T.MeshStandardMaterial({
      color: 0xf8c052,
      roughness: 0.32,
    });
    const leather = lathe(bag, hide, [
      [0.001, -0.17],
      [0.184, -0.169],
      [0.237, -0.113],
      [0.231, -0.028],
      [0.195, 0.132],
      [0.149, 0.161],
      [0.001, 0.162],
    ]);
    leather.scale.x = 0.51;
    sweep(
      bag,
      hide,
      [
        [0, 0.136, -0.143],
        [0, 0.271, -0.124],
        [0, 0.314, 0],
        [0, 0.271, 0.124],
        [0, 0.136, 0.143],
      ],
      0.023,
    );
    sweep(
      bag,
      brass,
      [
        [0, 0.14, -0.157],
        [0, 0.159, 0],
        [0, 0.14, 0.157],
      ],
      0.012,
    );
    for (const z of [-0.02, 0.02])
      ball(bag, brass, -0.026, 0.176, z, 0.02, 0.025, 0.02);
  }
  const { lamp, light } = lantern(arms[1]);
  let phase = 0,
    amount = 0,
    glance = 0;
  return {
    root,
    move(speed, dt, night, t, companion) {
      const idle = t + (mamma ? 0 : 1.91);
      amount += (min(1, speed * 0.34) - amount) * (1 - Math.exp(-dt * 12));
      phase += dt * min(speed * 3.7, 14);
      const step = sin(phase) * amount,
        rise = (1 + cos(phase * 2)) * 0.5 * amount;
      pelvis.position.y = 0.045 * rise + 0.008 * sin(idle * 2.4);
      pelvis.position.x = step * 0.028;
      pelvis.rotation.z = step * 0.04;
      pelvis.rotation.x = -0.028 * amount;
      // When the two stop side by side, turn and lean a little toward
      // each other. Use the actual positions so either can walk on the left.
      let lean = 0;
      if (companion) {
        const dx = companion.x - root.position.x;
        const dz = companion.z - root.position.z;
        const side = dz * sin(root.rotation.y) - dx * cos(root.rotation.y);
        lean = clamp(side, -1, 1) * smooth((3.45 - hypot(dx, dz)) / 1.8);
      }
      glance += (lean * (1 - amount) - glance) * (1 - Math.exp(-dt * 6));
      head.rotation.set(
        0.025 * cos(phase * 2) * amount + 0.021 * sin(idle * 2.2),
        (0.155 - 0.088 * abs(glance)) * sin(idle * 1.41) +
          0.055 * step +
          0.27 * glance,
        -step * 0.047 + 0.025 * cos(idle) + 0.114 * glance,
      );
      blink(t);
      if (hat) hat.rotation.x = 0.06 + 0.051 * rise;
      if (cloth) cloth.rotation.set(-0.023 * abs(step), step * 0.09, 0);
      tail.rotation.set(
        0.08 * sin(idle * 3) + 0.12 * rise,
        0.3 * sin(idle * 2.17) + 0.29 * step,
        0,
      );
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        // Roll from heel to toe. The lowest point of each rotated oval foot
        // follows the local slope, with a little lift on the returning step.
        const a = step * 0.69 * s,
          ca = cos(a),
          sa = sin(a);
        const reach = -0.339 * sa - 0.062 * ca;
        const heel = hypot(0.101 * ca, 0.207 * sa);
        const pos = root.position,
          rot = root.rotation.y;
        const x = pos.x + s * 0.235 * cos(rot) + reach * sin(rot);
        const z = pos.z - s * 0.235 * sin(rot) + reach * cos(rot);
        const slope = clamp(floor(x, z) - pos.y, -0.097, 0.097);
        legs[i].rotation.x = a;
        legs[i].position.y =
          0.339 * ca -
          0.062 * sa +
          heel +
          slope -
          0.009 +
          max(0, s * cos(phase)) * amount * 0.11;
        arms[i].rotation.x = -s * step * 0.548 * (i && night > 0.3 ? 0.44 : 1);
        arms[i].rotation.z =
          s *
          (0.038 +
            0.037 * sin(idle * 2.2) +
            0.066 * rise +
            (i ? 0.34 * night : 0));
      }
      if (bag) {
        bag.rotation.z = -arms[0].rotation.z;
        bag.rotation.x = -arms[0].rotation.x + 0.14 * amount * cos(phase);
      }
      lamp.rotation.z = -arms[1].rotation.z;
      lamp.rotation.x = -arms[1].rotation.x + 0.123 * amount * cos(phase);
      lamp.visible = night > 0.28;
      light.intensity = night * (3.92 + 0.19 * sin(11 * t) + 0.07 * sin(8 * t));
    },
  };
}
