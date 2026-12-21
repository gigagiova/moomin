// Bake soft, rounded shapes by parent and material so a whole collection
// of little ornaments can share the same draw calls as the furniture.
function miniatureKit(root, roomEdges = [4.2, 3.3]) {
  const paint = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
  });
  if (typeof grainMap !== "undefined") {
    paint.onBeforeCompile = (shader) => {
      shader.uniforms.fibres = { value: grainMap };
      shader.uniforms.roomEdges = { value: new T.Vector2(...roomEdges) };
      shader.vertexShader =
        "varying vec3 miniature;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nminiature=position;",
        );
      shader.fragmentShader =
        "varying vec3 miniature;uniform vec2 roomEdges;uniform sampler2D fibres;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
         vec2 st = miniature.xz+miniature.y*vec2(.33,1.52);
         vec3 yarn = texture2D(fibres,st*.35).rgb;
         float knot = texture2D(fibres,st*vec2(.14,1.47)+.009*yarn.rg).b;
         diffuseColor.rgb *= .79+.17*yarn.r+.1*yarn.g+.09*yarn.b+.07*knot;
         diffuseColor.rgb *= .78+.22*smoothstep(0.,.6,roomEdges.x-abs(miniature.x));
         diffuseColor.rgb *= .76+.24*smoothstep(0.,.65,miniature.z+roomEdges.y);`,
        );
    };
  }
  const lamp = new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.08, 0.44) });
  const shadow = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.165,
    color: 0x5d352d,
    depthWrite: false,
  });
  const callbacks = [],
    bins = new Map(),
    units = new Map();
  let frame = new T.Matrix4(),
    parent = root;
  const xyz = (...args) => new T.Vector3(...args);
  function at(x, y, z, draw, ry = 0, rx = 0, rz = 0, scale = 1) {
    const from = frame;
    frame = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(rx, ry, rz, "YXZ"))
      .setPosition(x, y, z)
      .premultiply(from);
    if (scale !== 1) frame.scale(xyz(scale, scale, scale));
    draw();
    frame = from;
  }
  function mobile(x, y, z, draw, tick) {
    at(x, y, z, () => {
      const obj = new T.Group(),
        oldParent = parent,
        oldFrame = frame;
      obj.applyMatrix4(frame);
      parent.add(obj);
      frame = new T.Matrix4();
      parent = obj;
      draw();
      callbacks.push((t, n) => tick(obj, t, n));
      parent = oldParent;
      frame = oldFrame;
    });
  }
  function unit(key, build) {
    if (!units.has(key)) units.set(key, build());
    return units.get(key);
  }
  const v = xyz(),
    n = xyz(),
    tr = new T.Matrix4(),
    nm = new T.Matrix3(),
    shade = new T.Color();
  function add(g, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rotation) {
    const material = c.isMaterial ? c : paint;
    const key = parent.id + "." + material.id;
    if (!bins.has(key))
      bins.set(key, { material, parent, p: [], n: [], i: [], c: [] });
    const b = bins.get(key),
      start = b.p.length / 3,
      a = g.attributes;
    if (rotation) tr.makeRotationFromQuaternion(rotation);
    else tr.identity();
    tr.scale(v.set(w, h, d))
      .setPosition(x, y, z)
      .premultiply(frame);
    nm.getNormalMatrix(tr);
    if (material === paint) shade.set(c);
    for (let i = 0; i < a.position.count; i++) {
      v.fromBufferAttribute(a.position, i).applyMatrix4(tr);
      n.fromBufferAttribute(a.normal, i).applyNormalMatrix(nm);
      b.p.push(v.x, v.y, v.z);
      b.n.push(n.x, n.y, n.z);
      if (material === paint) {
        const f = 0.905 + 0.095 * n.y - 0.08 * max(0, 1 - v.y * 3);
        b.c.push(f * shade.r, f * shade.g, f * shade.b);
      }
    }
    const idx = g.index;
    for (let i = 0; i < (idx ? idx.count : a.position.count); i++)
      b.i.push(start + (idx ? idx.array[i] : i));
  }
  function oval(c, x, y, z, w, h, d) {
    const count = max(w, h, d) < 0.099 ? 7 : max(w, h, d) < 0.23 ? 11 : 20;
    add(
      unit(
        "oval" + count,
        () => new T.SphereGeometry(1, count, Math.ceil(count * 0.61)),
      ),
      c,
      x,
      y,
      z,
      w,
      h,
      d,
    );
  }
  // Rounded panels retain their silhouette along the wide face. Only the
  // corners and rolled edges of each panel need subdivisions.
  function box(c, x, y, z, w, h, d, r = 0.045) {
    r = min(r, w * 0.495, h * 0.495, d * 0.495);
    const k = r > 0.075 ? 5 : 3;
    const g = unit([w, h, d, r].join(), () => {
      const g = new T.BoxGeometry(w, h, d, k, k, k),
        p = g.attributes.position,
        norm = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        n.set(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z));
        v.set(v.x / w, v.y / h, v.z / d)
          .addScaledVector(n, -0.5 / k)
          .normalize();
        norm.setXYZ(i, v.x, v.y, v.z);
        p.setXYZ(
          i,
          n.x * (w * 0.5 - r) + v.x * r,
          n.y * (h * 0.5 - r) + v.y * r,
          n.z * (d * 0.5 - r) + v.z * r,
        );
      }
      return g;
    });
    add(g, c, x, y, z);
  }
  const up = xyz(0, 1, 0);
  function rod(c, a, b, r, r2 = r, s = 10) {
    const v = xyz(...b).sub(xyz(...a)),
      len = v.length();
    const q = new T.Quaternion().setFromUnitVectors(up, v.normalize());
    add(
      unit("rod" + [r2 / r, s], () => new T.CylinderGeometry(r2 / r, 1, 1, s)),
      c,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      len,
      r,
      q,
    );
  }
  function disc(c, x, y, z, r, h, d = r) {
    add(
      unit("disc", () => new T.CylinderGeometry(1, 1, 1, 40)),
      c,
      x,
      y,
      z,
      r,
      h,
      d,
    );
  }
  function ring(c, x, y, z, r, t, flat = false, w = 1, d = 1) {
    const count = r < 0.2 ? 14 : r < 0.55 ? 24 : 48;
    const g = unit("ring" + [r, t, count, flat], () => {
      const g = new T.TorusGeometry(r, t, 6, count);
      if (flat) g.rotateX(PI / 2);
      return g;
    });
    add(g, c, x, y, z, w, 1, d);
  }
  function curve(c, points, width, steps = 12) {
    const g = new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((a) => xyz(...a))),
      steps,
      width,
      6,
    );
    add(g, c);
    g.dispose();
  }
  function finish() {
    for (const { parent, material, p, n, c, i } of bins.values()) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
      g.setAttribute("normal", new T.Float32BufferAttribute(n, 3));
      if (c.length) g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
      g.setIndex(i);
      const mesh = new T.Mesh(g, material);
      mesh.castShadow = mesh.receiveShadow = material === paint;
      parent.add(mesh);
    }
    bins.clear();
    for (const g of units.values()) g.dispose();
    units.clear();
  }
  return {
    at,
    mobile,
    add,
    oval,
    box,
    rod,
    disc,
    curve,
    ring,
    unit,
    lamp,
    shadow,
    xyz,
    callbacks,
    finish,
    get frame() {
      return frame;
    },
    set parent(obj) {
      parent = obj;
    },
    get parent() {
      return parent;
    },
  };
}

// The landing owns the floor under both wings. Steps, rails and movement
// all use the same dimensions, in coordinates relative to the stair hall.
const homeStairs = {
  hallX: -6.8,
  halfSpan: 11,
  roomDepth: 3.24,
  centre: 1.6,
  halfWidth: 0.79,
  front: -0.36,
  back: -3.96,
  rise: 3.8,
  stepCount: 18,
  bay: 2.6,
  wall: -5.4,
  flight(u, storey) {
    const from = u < 0 ? 0 : 1;
    return storey === from || storey === from + 1 ? from : -1;
  },
};

// An open-front miniature stage. Everything except the little moving parts,
// the view through the window and player-made pictures is baked into batches.
function makeInterior(room, decor = {}) {
  const root = new T.Group(),
    spots = [],
    blocks = [],
    seats = [];
  const { PI, sin, cos, min, max } = Math,
    turn = 2 * PI;
  const pick = (name, values) => values[decor[name]] ?? values[0];
  const [paper, petal, panel] = pick("wallpaper", [
    [0xf6d8a6, 0xe29d78, 0x82a59a],
    [0xbcded7, 0x79b2ac, 0x597c86],
    [0xf3c6c7, 0xc68a99, 0x927c97],
  ]);
  const [upholstery, accent] = pick("furniture", [
    [0x69a79b, 0x426e69],
    [0xcc7777, 0x994856],
    [0x7794bc, 0x415b84],
  ]);
  const [rug, stripe] = pick("rug", [
    [0xce7163, 0xf5c385],
    [0x54878c, 0xaed1b9],
    [0x9875a2, 0xf5c8ca],
  ]);
  const drapes = pick("curtains", [0xda7561, 0x7d9f6b, 0x8992c3]);
  const linen = pick("bedding", [0xe79595, 0x78a9cc, 0xa0ba78]);
  const cream = 0xffefcf,
    white = 0xfff9ec,
    honey = 0xefad4b,
    brass = 0xcb8138,
    pine = 0x875236,
    caramel = 0xc78651,
    cocoa = 0x653d35,
    ink = 0x3e3542,
    rose = 0xe3676a,
    teal = 0x518882,
    leaf = 0x639450,
    mint = 0x9bc56b;
  const mirror = decor.layout === 1 ? -1 : 1;
  const wall = room !== "balcony";
  const kit = miniatureKit(
    root,
    room === "landing" ? [homeStairs.halfSpan, -homeStairs.wall] : undefined,
  );
  const {
    at,
    mobile,
    add,
    oval,
    box,
    rod,
    disc,
    curve,
    ring,
    lamp,
    shadow,
    xyz,
    callbacks,
  } = kit;
  const trim =
    christmas.active && room !== "landing" && room !== "yard"
      ? christmas.trim(kit)
      : null;
  function grounding(x, z, w, d, y = 0.008) {
    disc(shadow, x, y, z, w, 0.002, d);
    disc(shadow, x, y + 0.002, z, w * 0.82, 0.002, d * 0.84);
  }
  function target(id, x, z, r = 1.16) {
    const p = xyz(x, 0, z).applyMatrix4(kit.frame);
    // Pin locations are local to the furniture. Notes move with the pieces.
    const pin = {
      bedside: [0.23, 0.87, 0.394],
      table: [0.18, 0.904, 0.69],
      desk: [0.54, 0.9, 0.493],
      album: [0.54, 0.9, 0.493],
      trunk: [-0.31, 0.625, 0.495],
      wardrobe: [0.38, 1.31, 0.64],
      sofa: [1.12, 0.73, 0.556],
      bed: [0, 0.54, 1.24],
      books: [0.28, 1.15, 0.42],
    }[id];
    const point = pin ? xyz(...pin).applyMatrix4(kit.frame) : null;
    spots.push({
      id,
      x: p.x,
      z: p.z,
      r,
      pin: point,
      angle: Math.atan2(kit.frame.elements[8], kit.frame.elements[10]),
    });
  }
  function seat(x, y, z) {
    seats.push(xyz(x, y, z).applyMatrix4(kit.frame).toArray());
  }
  function daisy(x, y, z, r, c = cream) {
    for (let i = 0; i < 5; i++)
      at(
        x,
        y,
        z,
        () => oval(c, 0, 0.49 * r, 0, 0.33 * r, 0.55 * r, 0.225 * r),
        0,
        0,
        (i * turn) / 5,
      );
    oval(honey, x, y, z + r * 0.16, r * 0.37, r * 0.37, r * 0.27);
  }
  function leafPair(x, y, z, s) {
    for (const a of [-1, 1])
      at(
        x,
        y,
        z,
        () =>
          oval(
            a === 1 ? leaf : mint,
            0,
            s * 0.6,
            0,
            0.425 * s,
            s * 0.84,
            0.32 * s,
          ),
        0,
        0,
        a * 0.94,
      );
  }
  function bouquet(x, y, z, s = 1) {
    at(x, y, z, () => {
      oval(teal, 0, 0.171 * s, 0, 0.188 * s, 0.178 * s, 0.188 * s);
      rod(teal, [0, 0.19 * s, 0], [0, 0.331 * s, 0], 0.134 * s, 0.102 * s);
      ring(cream, 0, 0.329 * s, 0, 0.109 * s, 0.021 * s, true);
      for (let i = -1; i <= 1; i++) {
        const X = 0.187 * s * i,
          Y = (0.677 + 0.078 * cos(i * 3)) * s;
        rod(leaf, [0, 0.28 * s, 0], [X, Y, 0], 0.012 * s);
        leafPair(X * 0.7, Y * 0.72, 0.045 * s, s * 0.106);
        daisy(X, Y, 0, 0.131 * s, i === 0 ? cream : i === 1 ? rose : 0xffb0a7);
      }
    });
  }
  // Print a small, aspect-correct copy onto the miniature. Full-resolution
  // pictures are for the book, never the texture on every wall of the house.
  function printPhoto(x, y, z, w, h, source) {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial(),
    );
    mesh.name = "Memory print";
    mesh.visible = false;
    mesh.position.set(x, y, z);
    mesh.applyMatrix4(kit.frame);
    kit.parent.add(mesh);
    Promise.resolve(source)
      .then(async (url) => {
        if (
          !root.parent ||
          typeof url !== "string" ||
          !/^data:image\/(?:png|jpeg|webp);base64,/.test(url)
        )
          return;
        const image = new Image();
        image.src = url;
        await image.decode();
        if (!root.parent) return;
        const paper = document.createElement("canvas");
        paper.width = Math.round(w * 350);
        paper.height = Math.round(h * 350);
        const ctx = paper.getContext("2d");
        ctx.fillStyle = "#fff6de";
        ctx.fillRect(0, 0, paper.width, paper.height);
        const fit = Math.min(
          paper.width / image.naturalWidth,
          paper.height / image.naturalHeight,
        );
        const width = image.naturalWidth * fit,
          height = image.naturalHeight * fit;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(
          image,
          (paper.width - width) / 2,
          (paper.height - height) / 2,
          width,
          height,
        );
        const map = new T.CanvasTexture(paper);
        map.colorSpace = T.SRGBColorSpace;
        mesh.material.map = map;
        mesh.material.needsUpdate = true;
        mesh.visible = true;
      })
      .catch(() => {}); // A removed photo simply leaves an empty frame.
  }
  function photo(x, y, z, w, h, url) {
    box(cocoa, x, y, z, w + 0.205, h + 0.206, 0.096, 0.06);
    box(honey, x, y, z + 0.035, w + 0.151, h + 0.15, 0.085, 0.043);
    box(cream, x, y, z + 0.061, w + 0.094, h + 0.094, 0.066);
    if (url) {
      printPhoto(x, y, z + 0.098, w, h, url);
    } else {
      box(0x9bcdd5, x, y, z + 0.085, w, h, 0.029);
      oval(
        0xffde81,
        x + w * 0.16,
        y + h * 0.21,
        z + 0.1,
        h * 0.157,
        h * 0.157,
        0.01,
      );
      oval(
        teal,
        x - w * 0.1,
        y - h * 0.259,
        z + 0.103,
        w * 0.397,
        h * 0.225,
        0.015,
      );
      oval(
        leaf,
        x + w * 0.168,
        y - h * 0.328,
        z + 0.105,
        w * 0.331,
        h * 0.165,
        0.02,
      );
      box(cream, x, y - h * 0.49, z + 0.119, w, 0.041, 0.025);
    }
  }
  function heart(x, y, z, r, c = rose) {
    for (const a of [-1, 1])
      at(
        x,
        y,
        z,
        () => oval(c, 0, r * 0.26, 0, r * 0.55, r * 0.93, r * 0.24),
        0,
        0,
        a * 0.63,
      );
  }
  function shelf(x, y, z, w) {
    box(pine, x, y, z, w, 0.12, 0.43);
    box(caramel, x, y + 0.033, z + 0.015, w + 0.032, 0.076, 0.458);
    for (const a of [-1, 1])
      rod(
        pine,
        [x + a * w * 0.342, y - 0.28, z - 0.16],
        [x + a * w * 0.342, y - 0.045, z + 0.14],
        0.052,
      );
  }
  function books(x, y, z, count) {
    for (let j = 0; j < count; j++) {
      const c = [rose, teal, honey, 0x6786ab, 0xba8fc1, cream][j % 6],
        h = 0.34 + 0.14 * (0.5 + 0.5 * cos(j * 2.7));
      const X = x + j * 0.124;
      box(c, X, y + h / 2, z, 0.113, h, 0.25, 0.021);
      for (const q of [0.22, 0.833])
        box(
          c === cream ? caramel : cream,
          X,
          y + h * q,
          z + 0.124,
          0.092,
          0.026,
          0.008,
        );
    }
  }
  function lampShade(x, y, z) {
    oval(honey, x, y + 0.047, z, 0.154, 0.047, 0.154);
    rod(brass, [x, y, z], [x, y + 0.39, z], 0.043, 0.021);
    oval(lamp, x, y + 0.37, z, 0.107, 0.136, 0.107);
    rod(cream, [x, y + 0.36, z], [x, y + 0.615, z], 0.239, 0.112, 22);
    ring(honey, x, y + 0.36, z, 0.235, 0.021, true);
    oval(brass, x, y + 0.63, z, 0.043, 0.052, 0.043);
  }

  // Keep the material batches local to each piece. Dragging only changes a
  // group transform, including all its fabric, moving parts and lights.
  const pieces = {},
    local = new Map(),
    seatAngles = [];
  const inventory = roomPlan.definitions[room];
  function piece(id, draw, sx = 1, sz = 1, sy = 1) {
    const obj = (pieces[id] = new T.Group());
    obj.userData.piece = id;
    obj.scale.set(sx, sy, sz);
    (inventory[id].layer === "table" ? pieces.tea : root).add(obj);
    const start = spots.length,
      chair = seats.length;
    kit.parent = obj;
    draw();
    kit.parent = root;
    local.set(id, {
      targets: spots.slice(start).map((spot) => ({
        spot,
        point: xyz(spot.x, 0, spot.z),
        pin: spot.pin?.clone(),
        angle: spot.angle,
      })),
      chairs: seats
        .slice(chair)
        .map((p, i) => ({ point: xyz(...p), index: i + chair })),
    });
  }
  function position(id, at, preview = false) {
    const obj = pieces[id],
      item = inventory[id];
    const { cx, cz, w, h } = roomPlan.rect(item, at);
    obj.rotation.y = (-at[2] * PI) / 2;
    if (item.layer === "table")
      obj.position.set((at[0] - 1) * 0.56, 0.589, (at[1] - 0.5) * 0.394);
    else obj.position.set(cx, 0, cz);
    if (preview) return;
    if (item.layer === "solid")
      blocks.push({ x: cx, z: cz, w: w * 0.5, h: h * 0.5 });
    // Interactions are expressed in the same scene coordinates as walkers.
    obj.updateWorldMatrix(true, false);
    const matrix = obj.matrixWorld;
    for (const { spot, point, pin, angle } of local.get(id).targets) {
      const p = point.clone().applyMatrix4(matrix);
      spot.x = p.x;
      spot.z = p.z;
      spot.angle = angle + obj.rotation.y;
      if (pin) spot.pin.copy(pin).applyMatrix4(matrix);
    }
    for (const { point, index } of local.get(id).chairs) {
      seats[index] = point.clone().applyMatrix4(matrix).toArray();
      seatAngles[index] = obj.rotation.y;
    }
  }
  function arrange(plan) {
    blocks.length = 0;
    for (const id in pieces) position(id, plan[id]);
    if (room === "balcony")
      spots.find((s) => s.id === "stars").x = root.position.x;
  }
  function blocked(x, z) {
    x -= root.position.x;
    z -= root.position.z;
    return blocks.some(
      (b) => Math.abs(x - b.x) < b.w + 0.12 && Math.abs(z - b.z) < b.h + 0.12,
    );
  }
  // Window panes change with the sky. A fixed depth keeps them separate
  // from nearby scenery without a second viewport or a render target.
  function sky(w, h, z) {
    const m = new T.ShaderMaterial({
      uniforms: {
        evening: { value: 0 },
        aspect: { value: w / h },
        breeze: { value: 0 },
      },
      vertexShader: `varying vec2 pane;void main(){pane=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 pane;
    uniform float evening,aspect,breeze;
    void main(){
      float x=pane.x,y=pane.y;
      vec3 col=mix(vec3(1.,.79,.44),vec3(.29,.69,1.15),smoothstep(.2,.8,y));
      vec3 dusk=mix(vec3(.39,.27,.54),vec3(.043,.08,.28),y);
      vec2 st=pane*vec2(23.,17.);
      float star=step(.73,fract(sin(dot(floor(st),vec2(57.,11.)))*117.3));
      dusk+=vec3(1.55,1.35,.8)*star*(1.-smoothstep(.01,.054,length(fract(st)-.5)));
      col=mix(col,dusk,evening);
      float sun=length((pane-vec2(.651,.666))*vec2(aspect,1.));
      col+=vec3(1.,.85,.56)*(1.31-smoothstep(.103,.109,sun)-.31*smoothstep(.092,.261,sun));
      float skyX=x*aspect+breeze;
      float puff=.537+.077*sin(skyX*3.1)+.016*cos(skyX*9.1);
      float thick=.061+.022*cos(skyX*22.)+.022*sin(skyX*31.);
      float cloud=1.-smoothstep(thick*.2,thick+.013,abs(y-puff));
      col=mix(col,vec3(1.2,1.12,1.),cloud*.68*(1.-evening));
      for(int i=0;i<3;i++){
        float f=float(i);
        float ridge=.349-.073*f+.066*sin(x*(11.+f*4.)+f*3.)+.031*cos(x*23.-f);
        if(i==2){
          float tree=x*aspect*24.;
          ridge+=.073*abs(fract(tree)*2.-1.);
        }
        vec3 hill=mix(vec3(.11,.45,.37),vec3(.35,.64,.65),.9-.4*f);
        col=mix(col,hill*(1.-.72*evening),1.-smoothstep(ridge-.015,ridge+.015,y));
      }
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    });
    const pane = new T.Mesh(new T.PlaneGeometry(w, h), m);
    pane.position.z = z;
    pane.applyMatrix4(kit.frame);
    kit.parent.add(pane);
    callbacks.push((t, night) => {
      m.uniforms.evening.value = night;
      m.uniforms.breeze.value = t * 0.013;
    });
  }
  // The same wainscoting and cornice turn the corners into the stair bay.
  function wallRun(width) {
    box(paper, 0, 1.855, -0.07, width + 0.06, 3.78, 0.169, 0.045);
    const count = Math.round(width / 0.311);
    for (let i = 0; i < count; i++) {
      const x = width * ((i + 0.5) / count - 0.5);
      box(panel, x, 0.457, 0.06, width / count, 0.926, 0.115, 0.024);
      if (i % 2 !== 0) box(cream, x, 2.232, 0.024, 0.02, 2.57, 0.013);
      if (width > 3 && Math.abs(x) < 1.44) continue;
      for (let y = 1.24 + (i % 2 === 0 ? 0.34 : 0); y < 3.51; y += 0.69) {
        at(
          x,
          y,
          0.034,
          () => oval(petal, 0, 0, 0, 0.042, 0.085, 0.014),
          0,
          0,
          0.418,
        );
        oval(petal, x, y - 0.189, 0.033, 0.021, 0.027, 0.014);
      }
    }
    for (const [y, c, h] of [
      [0.101, pine, 0.206],
      [0.886, cream, 0.137],
      [0.985, caramel, 0.066],
      [3.55, pine, 0.23],
      [3.69, caramel, 0.15],
      [3.393, honey, 0.06],
    ])
      box(c, 0, y, 0.119, width + 0.018, h, 0.231);
  }

  // Lay each row once, with staggered butt joints independent of the room
  // boundaries. Leave an opening only under an actual staircase.
  function floorboards(storey) {
    const { front, back, bay, centre, halfWidth, wall, roomDepth, hallX } =
      homeStairs;
    const side = room === "landing" ? 0 : roomPlan.side(room);
    const halfSpan = side ? (homeStairs.halfSpan - bay) / 2 : homeStairs.halfSpan;
    const origin = -hallX * side;
    const wood = [0xd79c6d, 0xdca579, 0xd89e6d, 0xd39562, 0xdda574];
    const depth = 0.36;
    const rows = Math.round((roomDepth - wall) / depth);
    for (let row = 0; row < rows; row++) {
      const z = wall + (row + 0.5) * depth;
      if (side && z < -roomDepth) continue;
      const extent = z < -roomDepth ? bay : halfSpan;
      function section(a, b) {
        if (b <= a) return;
        box(cocoa, (a + b) / 2, -0.175, z, b - a, 0.23, depth + 0.001, 0.005);
        let x = a;
        const stagger = ((row * 5) % 11) * 0.38;
        while (x < b) {
          const i = Math.floor((origin + x + 0.55 + stagger) / 4.2) + 1;
          const joint = i * 4.2 - stagger - origin;
          const end = joint < b - 0.52 ? joint : b;
          const c = wood[(row * 3 + i + 5) % wood.length];
          box(
            c,
            (x + end) / 2,
            -0.057,
            z,
            end - x - 0.004,
            0.112,
            depth - 0.003,
            0.013,
          );
          x = end;
        }
      }
      let start = -extent;
      if (!side && z > back && z < front) {
        for (const sign of [-1, 1]) {
          if (homeStairs.flight(sign, storey) < 0) continue;
          section(start, sign * centre - halfWidth);
          start = sign * centre + halfWidth;
        }
      }
      section(start, extent);
    }
    box(
      pine,
      0,
      -0.165,
      roomDepth + 0.017,
      2 * halfSpan + 0.05,
      0.24,
      0.085,
      0.044,
    );
    box(honey, 0, -0.105, roomDepth + 0.066, 2 * halfSpan - 0.03, 0.038, 0.03);
  }

  // The furniture grid temporarily borrows just one wing. Bake its slice
  // of the shared floor once, on first edit, and dispose it with the room.
  let editFloor;
  function showEditFloor(visible) {
    if (room === "yard") return;
    if (!editFloor) {
      editFloor = new T.Group();
      root.add(editFloor);
      kit.parent = editFloor;
      floorboards();
      kit.finish();
      kit.parent = root;
    }
    editFloor.visible = visible;
  }

  function stairs(x, descending) {
    const { front, back, rise, halfWidth, stepCount } = homeStairs;
    const depth = (front - back) / stepCount,
      step = rise / stepCount;
    const y0 = descending ? -rise : 0;
    for (let i = 0; i < stepCount; i++) {
      const y = y0 + (i + 0.5) * step,
        z = front - (i + 0.5) * depth;
      const h = y - y0 + 0.23;
      box(pine, x, y - h / 2, z, 2 * halfWidth, h, depth + 0.008, 0.017);
      box(
        caramel,
        x,
        y - 0.035,
        z + 0.013,
        2 * halfWidth,
        0.082,
        depth + 0.031,
        0.029,
      );
      box(
        rug,
        x,
        y - step / 2,
        z + 0.025,
        1.067,
        step + 0.021,
        depth + 0.035,
        0.018,
      );
      for (const s of [-1, 1])
        box(
          stripe,
          x + 0.46 * s,
          y - step / 2,
          z + 0.031,
          0.045,
          step + 0.031,
          depth + 0.04,
          0.009,
        );
    }
    function post(u, y, z, h, end) {
      rod(
        pine,
        [u, y, z],
        [u, y + h, z],
        end ? 0.09 : 0.048,
        end ? 0.067 : 0.037,
      );
      if (end) {
        oval(caramel, u, y + 0.102, z, 0.105, 0.082, 0.105);
        oval(honey, u, y + h + 0.062, z, 0.099, 0.11, 0.099);
      } else oval(caramel, u, y + h * 0.5, z, 0.058, 0.085, 0.058);
    }
    for (const s of [-1, 1]) {
      const u = x + s * (halfWidth - 0.045);
      for (let j = 0; j <= stepCount; j += 2)
        post(u, y0 + step * j, front - depth * j, 0.762, j % 6 === 0);
      rod(caramel, [u, y0 + 0.762, front], [u, y0 + rise + 0.762, back], 0.071);
      if (descending) {
        // A visible balustrade guards the long sides of the opening. The
        // higher landing behind the final step stays completely open.
        box(
          pine,
          x + s * halfWidth,
          -rise / 2,
          (front + back) / 2,
          0.048,
          rise,
          front - back,
        );
        for (let i = 0; i < stepCount - 2; i += 2)
          post(u, 0, front - i * depth, 0.666, i % 8 === 0);
        rod(caramel, [u, 0.666, front], [u, 0.666, back + 0.092], 0.067);
      }
    }
    if (descending) {
      // Guard the drop at the front. The top step behind it stays open.
      for (let i = -1; i <= 1; i++) post(x + 0.363 * i, 0, front, 0.666, false);
      rod(
        caramel,
        [x - halfWidth, 0.666, front],
        [x + halfWidth, 0.666, front],
        0.067,
      );
    } else {
      // The landing above has a built-in cupboard below. Close off the
      // blind pocket where the walker would vanish behind the staircase.
      const { wall } = homeStairs,
        z = (wall + back) / 2;
      at(
        x,
        0,
        z,
        () => {
          stand(back - wall - 0.1, 1.012, 2 * halfWidth - 0.09, panel, 2);
          books(-0.49, 1.018, 0.37, 4);
          bouquet(0.39, 1.014, 0.32, 0.71);
        },
        (-Math.sign(x) * PI) / 2,
      );
    }
  }

  function drawLanding() {
    const storey = decor.level;
    const { centre, wall, bay } = homeStairs;
    floorboards(storey);
    at(0, 0, wall + 0.064, () => wallRun(2 * bay));
    for (const sign of [-1, 1]) {
      at(
        sign * bay,
        0,
        (wall - 3.18) / 2,
        () => wallRun(-wall - 3.18),
        (-sign * PI) / 2,
      );
      box(pine, sign * bay, 1.843, -3.085, 0.181, 3.713, 0.218);
      box(caramel, sign * bay, 3.505, -3.06, 0.267, 0.234, 0.31);
      const base = homeStairs.flight(sign, storey);
      if (base >= 0) stairs(sign * centre, storey > base);
      // A pair of warm sconces frame the shared view from the landing.
      at(sign * 1.766, 2.117, wall + 0.161, () => {
        oval(brass, 0, 0, 0, 0.156, 0.237, 0.06);
        rod(brass, [0, -0.085, 0], [0, -0.085, 0.225], 0.041);
        lampShade(0, -0.171, 0.222);
      });
    }
    // A tall arched window brings daylight down the stairwell.
    at(0, 1.328, wall + 0.156, () => {
      box(caramel, 0, 0.65, 0, 1.64, 1.385, 0.172);
      box(cream, 0, 0.65, 0.072, 1.537, 1.263, 0.113);
      at(0, 0.636, 0, () => sky(1.38, 1.146, 0.172));
      box(cream, 0, 0, 0.053, 1.899, 0.129, 0.45);
      box(cream, 0, 0.509, 0.196, 1.437, 0.05, 0.053);
      for (const side of [-1, 1])
        box(cream, 0.228 * side, 0.631, 0.196, 0.049, 1.236, 0.054);
      at(0, 1.217, -0.01, () => {
        oval(caramel, 0, 0, 0, 0.825, 0.818, 0.083);
        oval(cream, 0, 0, 0.035, 0.747, 0.751, 0.074);
        oval(panel, 0, 0, 0.082, 0.67, 0.668, 0.068);
        daisy(0, 0.315, 0.143, 0.22, cream);
      });
      box(cream, 0, 1.202, 0.188, 1.533, 0.071, 0.068);
    });
    // The soft runner leads beyond the hall on both sides. The last row
    // of the furniture grid is reserved for this route in saved layouts.
    const y = 0.019,
      z = 2.477;
    box(accent, 0, y, z, 6.42, 0.024, 0.731, 0.011);
    for (const s of [-1, 1]) {
      disc(accent, s * 3.189, y, z, 0.361, 0.024, 0.366);
      box(stripe, 0, y + 0.013, z + s * 0.296, 6.391, 0.011, 0.031, 0.005);
      at(s * 3.136, y + 0.021, z, () => daisy(0, 0, 0, 0.174), 0, -PI / 2);
    }
  }
  if (room === "landing") drawLanding();
  else if (room !== "yard") {
    if (wall) {
      piece(
        "rug",
        () => {
          disc(rug, 0, 0.008, 0, 2.067, 0.018, 1.47);
          for (const [r, c, w] of [
            [2.05, stripe, 0.031],
            [1.91, stripe, 0.013],
            [1.7, cream, 0.024],
            [1.63, stripe, 0.014],
            [0.81, stripe, 0.025],
            [0.731, cream, 0.015],
          ])
            ring(c, 0, 0.022, 0, r, w, true, 1, 0.708);
          for (let j = 0; j < 28; j++) {
            const a = (j * turn) / 28;
            at(
              1.819 * sin(a),
              0.024,
              1.294 * cos(a),
              () => {
                oval(stripe, 0, 0, 0, 0.094, 0.009, 0.054);
                if (j % 2 === 0) oval(cream, 0, 0.002, 0, 0.043, 0.012, 0.039);
              },
              a,
            );
          }
          for (let j = 0; j < 12; j++)
            at(
              0,
              0.026,
              0,
              () => oval(stripe, 0, 0, 0.311, 0.09, 0.013, 0.21),
              (j * turn) / 12,
            );
          disc(honey, 0, 0.031, 0, 0.235, 0.016, 0.185);
        },
        0.94,
        0.94,
      );
      at(0, 0, -3.176, () => wallRun(8.42));
      for (const a of [-1, 1]) {
        if (a === -roomPlan.side(room)) continue;
        const x = a * 4.143;
        box(paper, x, 1.77, -2.49, 0.18, 3.63, 1.48);
        box(panel, x, 0.426, 0.015, 0.159, 0.89, 6.45);
        box(cream, x, 0.897, 0, 0.232, 0.119, 6.51);
        box(caramel, x, 1.01, 0, 0.198, 0.107, 6.53);
        box(pine, x, 0.094, 0, 0.243, 0.188, 6.521);
        box(pine, x, 1.82, -1.774, 0.235, 3.64, 0.232);
        box(caramel, x, 3.59, -2.42, 0.253, 0.22, 1.66);
        curve(
          pine,
          [
            [x, 3.55, -1.781],
            [x, 2.76, -1.55],
            [x, 1.44, -0.7],
            [x, 1.061, 0.1],
          ],
          0.101,
        );
        box(pine, x, 0.54, 3.146, 0.23, 1.112, 0.244);
        oval(brass, x, 1.092, 3.146, 0.163, 0.112, 0.156);
      }
      // Deep bay window with gathered folds and a rolled pelmet.
      at(0, 2.105, -3.065, () => {
        box(pine, 0, 0, 0, 2.857, 2.291, 0.173, 0.108);
        box(cream, 0, 0, 0.072, 2.782, 2.208, 0.128, 0.071);
        sky(2.612, 2.059, 0.14);
        for (const x of [-0.478, 0.478])
          box(cream, x, 0, 0.151, 0.078, 2.129, 0.085);
        box(cream, 0, 0.114, 0.169, 2.671, 0.08, 0.071);
        box(caramel, 0, -1.131, 0.174, 3.24, 0.148, 0.49, 0.068);
        box(cream, 0, -1.074, 0.167, 3.29, 0.077, 0.522);
        rod(brass, [-1.765, 1.188, 0.281], [1.765, 1.188, 0.281], 0.041);
        for (const a of [-1, 1]) {
          oval(honey, a * 1.748, 1.188, 0.281, 0.107, 0.103, 0.101);
          for (let i = 0; i < 5; i++) {
            const X = a * (0.816 + 0.162 * i),
              Y = a * (1.231 + 0.064 * i);
            curve(
              drapes,
              [
                [X, 1.139, 0.246],
                [X * 0.67 + Y * 0.33, 0.466, 0.301],
                [Y, -0.364, 0.247],
                [X * 0.315 + Y * 0.685, -0.901 + 0.049 * cos(i * 2), 0.316],
              ],
              0.126,
            );
            ring(honey, X, 1.16, 0.285, 0.081, 0.017);
          }
          oval(honey, a * 1.34, -0.277, 0.245, 0.303, 0.066, 0.208);
          daisy(a * 1.319, -0.294, 0.456, 0.136);
          for (let i = 0; i < 5; i++)
            oval(
              drapes,
              a * (0.162 + i * 0.293),
              1.03 + 0.132 * sin(i * 0.766),
              0.315,
              0.286,
              0.167,
              0.112,
            );
        }
        bouquet(-0.738, -1.035, 0.166, 0.602);
      });
      if (room !== "library") {
        const x = room === "attic" ? 2.56 : 2.836;
        const y = room === "attic" ? 2.118 : room === "kitchen" ? 2.688 : 2.451;
        photo(-x * mirror, y, -3.093, 1.003, 0.742, decor.photo);
      }
      if (room !== "bedroom" && room !== "kitchen" && room !== "attic") {
        shelf(2.795 * mirror, 2.343, -2.881, 1.478);
        books(2.795 * mirror - 0.531, 2.425, -2.875, 5);
        bouquet(2.795 * mirror + 0.362, 2.422, -2.886, 0.872);
      }
    } else {
      // The view must stay behind the deeper stair bay, even from its side.
      at(2.94, 1.44, homeStairs.wall - 0.3, () => sky(15, 6.7, 0));
      // Open balustrade with lanterns under the eaves.
      for (const side of [0, roomPlan.side(room)])
        at(
          side * 4.08,
          0,
          side ? 0 : -3.075,
          () => {
            const span = side ? 6.26 : 8.11;
            for (let i = 0; i <= Math.floor(span / 0.36); i++) {
              const x = span * (i / Math.floor(span / 0.36) - 0.5);
              rod(cream, [x, 0.025, 0], [x, 0.902, 0], 0.064, 0.049);
              oval(cream, x, 0.448, 0, 0.096, 0.206, 0.096);
              oval(honey, x, 0.669, 0, 0.074, 0.034, 0.074);
            }
            box(pine, 0, 0.926, 0, span + 0.16, 0.17, 0.229);
            box(caramel, 0, 0.981, 0, span + 0.2, 0.117, 0.235);
          },
          (side * PI) / 2,
        );
      for (const a of [-1, 1]) {
        const x = 3.921 * a;
        box(pine, x, 1.719, -2.997, 0.236, 3.517, 0.241);
        box(honey, x, 3.303, -2.997, 0.302, 0.145, 0.29);
        rod(ink, [x, 3.172, -2.96], [a * 3.449, 3.172, -2.96], 0.029);
        oval(lamp, a * 3.449, 2.811, -2.96, 0.183, 0.291, 0.183);
        rod(
          ink,
          [a * 3.449, 3.031, -2.96],
          [a * 3.449, 3.191, -2.96],
          0.214,
          0.063,
        );
        disc(ink, a * 3.449, 2.548, -2.96, 0.129, 0.058);
      }
    }
    const line = [];
    for (let i = 0; i <= 24; i++) {
      const x = (i - 12) * 0.323,
        y = wall
          ? 3.542 - 0.396 * Math.abs(sin(x * 0.792))
          : 3.084 + 0.025 * x * x,
        z = -2.467;
      line.push([x, y, z]);
      oval(lamp, x, y - 0.067, z, 0.048, 0.074, 0.048);
      if (decor.anniversary && i % 2 === 1) {
        rod(honey, [x, y - 0.08, z], [x, y - 0.21, z], 0.007);
        heart(x, y - 0.283, z, 0.176, i % 4 === 1 ? rose : honey);
      }
    }
    for (const a of [-1, 1])
      rod(
        cocoa,
        [a * 3.876, line[0][1], -2.467],
        [a * 3.922, 3.519, -3.067],
        0.018,
      );
    if (wall) rod(cocoa, [0, 3.542, -2.467], [0, 3.611, -3.067], 0.018);
    curve(cocoa, line, 0.017, 32);
    trim?.window(room, line);
  }
  function stand(w, h, d, c, drawers = 0) {
    grounding(0, 0, w * 0.63, d * 0.716);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = a * (w * 0.5 - 0.13),
          z = b * (d * 0.5 - 0.13);
        oval(pine, x, 0.107, z, 0.085, 0.118, 0.085);
        ring(caramel, x, 0.144, z, 0.072, 0.022, true);
      }
    box(c, 0, h * 0.5 + 0.057, 0, w, h - 0.21, d, 0.087);
    box(caramel, 0, h - 0.055, 0, w + 0.088, 0.11, d + 0.062, 0.053);
    for (let i = 0; i < drawers; i++) {
      const size = (h - 0.294) / drawers,
        y = 0.181 + size * (i + 0.5);
      box(c, 0, y, d * 0.51, w - 0.13, size - 0.033, 0.083, 0.045);
      for (const a of [-1, 1])
        oval(honey, a * w * 0.224, y, d * 0.566, 0.055, 0.05, 0.052);
    }
  }
  function drink(x, y, z, c) {
    at(x, y, z, () => {
      oval(white, 0, 0.019, 0, 0.17, 0.025, 0.17);
      ring(c, 0, 0.037, 0, 0.129, 0.011, true);
      rod(c, [0, 0.037, 0], [0, 0.186, 0], 0.071, 0.11, 16);
      ring(cream, 0, 0.188, 0, 0.107, 0.013, true);
      disc(cocoa, 0, 0.188, 0, 0.097, 0.011);
      ring(c, 0.106, 0.12, 0, 0.043, 0.018);
    });
  }
  function teapot(x, y, z) {
    at(x, y, z, () => {
      oval(cream, 0, 0.167, 0, 0.231, 0.181, 0.207);
      oval(honey, 0, 0.321, 0, 0.139, 0.043, 0.132);
      oval(rose, 0, 0.385, 0, 0.047, 0.049, 0.047);
      curve(
        cream,
        [
          [-0.18, 0.144, 0],
          [-0.302, 0.222, 0],
          [-0.377, 0.327, 0],
        ],
        0.056,
      );
      ring(cream, 0.216, 0.2, 0, 0.097, 0.031);
      heart(0, 0.162, 0.204, 0.068);
    });
  }
  function breakfast() {
    drink(-0.642, 0, 0.249, teal);
    drink(0.642, 0, 0.249, rose);
    if (decor.meal === "cake") {
      oval(white, 0, 0.019, 0, 0.423, 0.034, 0.382);
      disc(caramel, 0, 0.188, 0, 0.315, 0.271);
      disc(cream, 0, 0.19, 0, 0.32, 0.067);
      disc(cream, 0, 0.328, 0, 0.345, 0.056);
      for (let i = 0; i < 10; i++) {
        const a = (i * turn) / 10;
        oval(cream, 0.287 * cos(a), 0.315, 0.287 * sin(a), 0.077, 0.07, 0.077);
        if (i % 2 === 0)
          oval(
            rose,
            0.235 * cos(a),
            0.389,
            0.235 * sin(a),
            0.064,
            0.093,
            0.064,
          );
      }
      rod(honey, [0, 0.341, 0], [0, 0.609, 0], 0.029);
      oval(lamp, 0, 0.666, 0, 0.041, 0.092, 0.041);
    } else if (decor.meal === "breakfast") {
      for (const a of [-1, 1]) {
        oval(white, 0.298 * a, 0.037, -0.077, 0.272, 0.048, 0.253);
        oval(cream, 0.298 * a, 0.079, -0.149, 0.171, 0.035, 0.15);
        oval(honey, 0.298 * a, 0.119, -0.149, 0.077, 0.045, 0.077);
        box(caramel, 0.298 * a, 0.131, 0.044, 0.252, 0.089, 0.129, 0.046);
      }
    } else if (decor.meal === "tea") teapot(-0.075, 0, -0.045);
    else bouquet(0, 0, -0.136, 0.915);
  }
  function range() {
    target("stove", 0, 1.08);
    grounding(0, 0, 1.086, 0.648);
    for (const a of [-1, 1])
      oval(cocoa, a * 0.571, 0.128, 0.321, 0.114, 0.149, 0.124);
    box(cream, 0, 0.551, 0, 1.514, 0.81, 0.929, 0.123);
    box(cocoa, 0, 0.967, 0, 1.617, 0.13, 1.037, 0.067);
    box(ink, 0, 0.472, 0.464, 1.071, 0.489, 0.108, 0.107);
    box(pine, 0, 0.464, 0.504, 0.931, 0.345, 0.051, 0.041);
    for (let i = -1; i <= 1; i++)
      oval(0xea9c46, i * 0.213, 0.405, 0.539, 0.087, 0.048, 0.021);
    box(honey, 0, 0.652, 0.596, 0.97, 0.072, 0.084);
    for (let i = -2; i <= 2; i++)
      oval(
        i === 0 ? rose : brass,
        i * 0.236,
        0.817,
        0.479,
        0.067,
        0.067,
        0.069,
      );
    for (const a of [-1, 1])
      ring(ink, 0.361 * a, 1.046, 0.072, 0.281, 0.039, true);
    teapot(0.375, 1.043, 0.08);
    rod(rose, [-0.386, 1.058, 0.056], [-0.386, 1.34, 0.056], 0.189, 0.23, 18);
    oval(cream, -0.386, 1.343, 0.056, 0.248, 0.069, 0.248);
    oval(honey, -0.386, 1.424, 0.056, 0.056, 0.057, 0.056);
    for (const a of [-1, 1])
      ring(rose, -0.386 + a * 0.241, 1.276, 0.056, 0.064, 0.023);
    box(cream, 0, 1.26, -0.442, 1.508, 0.563, 0.1, 0.047);
    for (const a of [-1, 1]) {
      rod(pine, [a * 0.661, 1.021, -0.408], [a * 0.661, 1.947, -0.408], 0.044);
      oval(honey, a * 0.661, 1.55, -0.408, 0.076, 0.085, 0.076);
    }
    shelf(0, 1.962, -0.246, 1.752);
    for (const a of [-1, 0, 1]) {
      const x = a * 0.44;
      box(cream, x, 2.184, -0.213, 0.319, 0.342, 0.274, 0.101);
      oval(teal, x, 2.376, -0.213, 0.184, 0.076, 0.157);
      oval(honey, x, 2.452, -0.213, 0.045, 0.053, 0.045);
      heart(x, 2.166, -0.07, 0.062);
    }
  }
  function pantry() {
    stand(1.528, 0.823, 0.962, 2 === decor.furniture ? accent : upholstery, 2);
    box(accent, 0, 1.626, -0.119, 1.462, 1.622, 0.535, 0.1);
    for (const a of [-1, 1]) {
      box(upholstery, a * 0.338, 1.926, 0.157, 0.638, 0.871, 0.082, 0.059);
      at(
        a * 0.338,
        1.957,
        0.201,
        () => box(cream, 0, 0, 0, 0.357, 0.357, 0.032),
        0,
        0,
        PI / 4,
      );
      oval(honey, a * 0.101, 1.621, 0.221, 0.053, 0.053, 0.057);
      for (let j = 0; j < 4; j++)
        oval(
          j % 2 ? white : cream,
          a * 0.354,
          0.868 + j * 0.058,
          0.219,
          0.246,
          0.04,
          0.235,
        );
    }
    box(caramel, 0, 2.413, -0.07, 1.601, 0.132, 0.677);
    for (let i = 0; i < 4; i++)
      drink(-0.492 + i * 0.335, 2.487, -0.012, [cream, teal, rose, honey][i]);
  }
  function hearth() {
    target("fireplace", 0, 1.043);
    grounding(0, 0, 1.118, 0.69);
    box(0xc87859, 0, 0.879, 0, 1.76, 1.52, 0.853, 0.093);
    box(cocoa, 0, 0.695, 0.412, 1.343, 1.205, 0.161, 0.131);
    box(ink, 0, 0.654, 0.489, 1.142, 1.09, 0.077, 0.135);
    for (const a of [-1, 1])
      for (let i = 0; i < 4; i++)
        box(
          i % 2 ? cream : 0xf9d9a8,
          a * 0.757,
          0.33 + 0.309 * i,
          0.433,
          0.289,
          0.302,
          0.287,
          0.047,
        );
    box(pine, 0, 0.092, 0.209, 2.017, 0.19, 1.132, 0.081);
    box(caramel, 0, 1.578, 0.073, 1.944, 0.203, 1.027, 0.073);
    box(cream, 0, 1.672, 0.099, 2.061, 0.115, 1.086);
    bouquet(-0.632, 1.733, -0.042, 0.699);
    trim?.mantel();
    for (const a of [-1, 1])
      rod(
        pine,
        [-0.433 * a, 0.338, 0.578],
        [0.401 * a, 0.238, 0.673],
        0.098,
        0.089,
      );
    disc(cocoa, 0.008, 1.77, 0.06, 0.231, 0.075);
    at(0.008, 1.969, 0.055, () => {
      oval(brass, 0, 0, 0, 0.256, 0.256, 0.09);
      oval(cream, 0, 0, 0.047, 0.217, 0.217, 0.081);
      ring(honey, 0, 0, 0.091, 0.215, 0.024);
      rod(cocoa, [0, 0, 0.133], [0, 0.166, 0.133], 0.012);
      rod(cocoa, [0, 0, 0.133], [0.111, -0.059, 0.133], 0.014);
    });
    if (decor.fire) {
      mobile(
        0,
        0.311,
        0.588,
        () => {
          for (let i = -2; i <= 2; i++) {
            const h = 0.29 + 0.183 * cos(i);
            oval(0xff672e, i * 0.158, h * 0.475, 0, 0.168, h * 0.741, 0.098);
            oval(lamp, i * 0.161, h * 0.373, 0.07, 0.111, h * 0.627, 0.079);
          }
        },
        (obj, t) => {
          obj.scale.y = 1 + 0.101 * sin(t * 8.6) + 0.122 * sin(t * 5.7);
          obj.rotation.z = 0.074 * sin(t * 6.7);
        },
      );
      const light = new T.PointLight(0xff9140, 1.253, 3.257);
      light.position.set(0, 0.831, 0.978).applyMatrix4(kit.frame);
      kit.parent.add(light);
      callbacks.push((t) => (light.intensity = 1.258 + 0.123 * sin(t * 6.7)));
    }
  }
  function settee() {
    target("sofa", 0, 1.102);
    grounding(0, 0, 1.453, 0.729);
    box(accent, 0, 0.327, 0, 2.483, 0.42, 1.013, 0.16);
    box(upholstery, 0, 0.823, -0.357, 2.49, 1.052, 0.389, 0.193);
    for (const a of [-1, 1]) {
      seat(a * 0.484, 0.585, 0.19);
      for (const b of [-1, 1])
        oval(pine, a * 0.922, 0.106, b * 0.34, 0.105, 0.118, 0.103);
      box(upholstery, 0.501 * a, 0.478, 0.144, 0.993, 0.215, 0.858, 0.104);
      box(upholstery, a * 0.47, 0.919, -0.214, 0.951, 0.779, 0.304, 0.15);
      for (let j = 0; j < 2; j++)
        oval(
          accent,
          (0.303 + j * 0.339) * a,
          0.941,
          -0.052,
          0.05,
          0.057,
          0.025,
        );
      box(accent, 1.116 * a, 0.554, 0.054, 0.305, 0.592, 0.953, 0.156);
      oval(upholstery, a * 1.126, 0.815, 0.027, 0.221, 0.167, 0.561);
      at(
        0.896 * a,
        0.876,
        0.082,
        () => {
          box(a === 1 ? rose : cream, 0, 0, 0, 0.47, 0.473, 0.229, 0.114);
          daisy(0, 0, 0.119, 0.111, a === 1 ? cream : rose);
        },
        -0.248 * a,
        0,
        -0.218 * a,
      );
    }
  }
  function upright() {
    target("piano", 0, 0.81, 1.12);
    grounding(0, -0.02, 1.04, 0.51);
    // A little painted spinet with a bowed crown, turned legs and brass toes.
    box(accent, 0, 0.62, -0.197, 1.84, 1.08, 0.54, 0.1);
    box(upholstery, 0, 0.598, -0.139, 1.75, 0.938, 0.5, 0.091);
    box(caramel, 0, 0.126, -0.185, 1.88, 0.128, 0.572, 0.056);
    for (const s of [-1, 1]) {
      const x = s * 0.853;
      for (const z of [-0.29, 0.322]) {
        oval(pine, x, 0.066, z, 0.097, 0.065, 0.096);
        oval(honey, x, 0.107, z, 0.081, 0.035, 0.08);
      }
      rod(accent, [x, 0.098, 0.32], [x, 0.398, 0.32], 0.05, 0.081, 12);
      oval(upholstery, x, 0.217, 0.32, 0.073, 0.105, 0.073);
      oval(honey, x, 0.302, 0.32, 0.078, 0.025, 0.079);
      box(caramel, x, 0.521, 0.209, 0.154, 0.244, 0.534, 0.073);
      box(upholstery, x, 0.56, 0.214, 0.16, 0.199, 0.53, 0.069);
      box(accent, x, 0.826, -0.079, 0.145, 0.702, 0.378, 0.07);
      for (const y of [0.643, 1.086])
        oval(honey, x, y, 0.109, 0.081, 0.029, 0.03);
      daisy(x, 0.878, 0.122, 0.073);
      box(brass, s * 0.092, 0.118, 0.128, 0.072, 0.077, 0.24, 0.033);
      oval(honey, s * 0.092, 0.13, 0.253, 0.057, 0.024, 0.094);
    }
    box(pine, 0, 0.392, 0.169, 1.912, 0.132, 0.608, 0.055);
    box(honey, 0, 0.432, 0.191, 1.868, 0.048, 0.586, 0.021);
    box(ink, 0, 0.477, 0.244, 1.593, 0.062, 0.46, 0.023);
    box(rose, 0, 0.533, 0.094, 1.58, 0.056, 0.059, 0.02);
    box(caramel, 0, 0.601, 0.063, 1.648, 0.097, 0.186, 0.032);
    box(honey, 0, 0.626, 0.071, 1.633, 0.04, 0.183, 0.017);
    box(upholstery, 0, 0.883, 0.002, 1.609, 0.471, 0.243, 0.069);
    box(accent, 0, 0.878, 0.121, 1.46, 0.337, 0.055, 0.027);
    box(caramel, 0, 1.139, -0.132, 1.942, 0.126, 0.683, 0.061);
    box(honey, 0, 1.117, -0.129, 1.902, 0.058, 0.669, 0.028);
    box(upholstery, 0, 1.219, -0.143, 1.91, 0.094, 0.653, 0.047);
    oval(upholstery, 0, 1.223, -0.267, 0.684, 0.21, 0.169);
    curve(
      honey,
      [
        [-0.62, 1.248, -0.059],
        [-0.296, 1.347, -0.088],
        [0, 1.372, -0.09],
        [0.296, 1.347, -0.088],
        [0.62, 1.248, -0.059],
      ],
      0.02,
      24,
    );
    daisy(0, 1.322, -0.047, 0.098);
    // Scrolling stems frame the open songbook. Two raised pages meet at the spine.
    for (const s of [-1, 1]) {
      curve(
        mint,
        [
          [s * 0.358, 0.76, 0.158],
          [s * 0.55, 0.792, 0.16],
          [s * 0.633, 0.916, 0.16],
          [s * 0.535, 0.994, 0.157],
        ],
        0.015,
      );
      leafPair(s * 0.509, 0.803, 0.167, 0.075);
      daisy(s * 0.597, 0.925, 0.18, 0.104, cream);
      daisy(s * 0.413, 0.774, 0.17, 0.059, rose);
      at(
        s * 0.171,
        0.865,
        0.234,
        () => {
          box(rose, 0, 0, -0.034, 0.368, 0.393, 0.065, 0.03);
          box(cream, 0, 0, 0.003, 0.34, 0.371, 0.038, 0.019);
          for (let l = -2; l <= 2; l++)
            box(0xd0a780, 0, l * 0.035, 0.024, 0.254, 0.008, 0.007, 0.003);
          for (let i = 0; i < 2; i++) {
            const x = (i - 0.5) * 0.135,
              y = (i - 0.5) * s * 0.063;
            oval(ink, x, y, 0.03, 0.024, 0.018, 0.006);
            box(ink, x + 0.019, y + 0.047, 0.03, 0.009, 0.094, 0.008);
          }
        },
        -s * 0.15,
        -0.21,
      );
    }
    box(pine, 0, 0.66, 0.232, 0.827, 0.048, 0.178, 0.024);
    box(honey, 0, 0.673, 0.315, 0.811, 0.038, 0.036, 0.014);
    // Full 88-key compass in one draw. Each pressed key pivots at its
    // rear edge, so the soundboard stays fixed while the front drops.
    const keys = new T.InstancedMesh(
      new T.BoxGeometry(1, 1, 1),
      new T.MeshStandardMaterial({ roughness: 0.63 }),
      piano.notes.length,
    );
    keys.name = "daisy-keys";
    keys.castShadow = keys.receiveShadow = true;
    kit.parent.add(keys);
    const last = new Int8Array(piano.notes.length).fill(-1),
      matrix = new T.Matrix4(),
      dimensions = new T.Vector3(),
      tint = new T.Color();
    const offsets = piano.notes.map(({ x }) => (x - 26) * 0.03);
    function keyPress() {
      for (let i = 0; i < offsets.length; i++) {
        const { n, black } = piano.notes[i];
        const held = piano.key(n - 60);
        if (held === last[i]) continue;
        last[i] = held;
        const depth = black ? 0.168 : 0.305;
        dimensions.set(black ? 0.018 : 0.0284, black ? 0.043 : 0.035, depth);
        matrix
          .makeRotationX(held ? 0.052 : 0)
          .scale(dimensions)
          .setPosition(
            offsets[i],
            (black ? 0.564 : 0.526) - (held ? 0.026 * depth : 0),
            0.16 + depth / 2,
          );
        keys.setMatrixAt(i, matrix);
        keys.setColorAt(
          i,
          tint.set(held === 2 ? 0xff8e99 : held ? honey : black ? ink : white),
        );
        keys.instanceMatrix.needsUpdate = keys.instanceColor.needsUpdate = true;
      }
    }
    keyPress();
    callbacks.push(keyPress);
    // A few tiny eighth notes lift off the lid with the music.
    for (let i = 0; i < 3; i++)
      mobile(
        0,
        0,
        0,
        () => {
          const c = [honey, rose, cream][i];
          oval(c, 0, 0, 0, 0.062, 0.043, 0.027);
          rod(c, [0.046, 0, 0], [0.046, 0.173, 0], 0.014);
          curve(
            c,
            [
              [0.046, 0.173, 0],
              [0.125, 0.125, 0],
              [0.129, 0.09, 0],
            ],
            0.018,
            6,
          );
        },
        (obj) => {
          const note = piano.flight(i),
            t = note ? (performance.now() - note.time) / 1050 : 2;
          obj.visible = t >= 0 && t < 1;
          if (!obj.visible) return;
          obj.position.set(
            offsets[note.key] + 0.105 * sin(t * 5 + i),
            1.412 + t * 0.71,
            0.23,
          );
          obj.rotation.z = 0.27 * sin(t * 5 + i);
          obj.scale.setScalar(Math.sqrt(sin(PI * t)));
        },
      );
  }
  function gramophone() {
    target("record", 0, 0.942);
    stand(1.241, 0.793, 0.879, upholstery, 2);
    box(cocoa, 0, 0.901, 0, 1.022, 0.222, 0.781, 0.069);
    mobile(
      -0.095,
      1.039,
      0.061,
      () => {
        disc(ink, 0, 0, 0, 0.323, 0.037);
        disc(rose, 0, 0.022, 0, 0.109, 0.024);
        oval(cream, 0, 0.034, 0, 0.021, 0.039, 0.023);
        oval(0x827586, 0.123, 0.021, 0.145, 0.041, 0.008, 0.088);
      },
      (obj, t) => {
        obj.rotation.y = decor.playing ? t * 2.9 : 0;
      },
    );
    rod(brass, [0.362, 1.078, -0.196], [0.061, 1.078, 0.172], 0.027);
    curve(
      brass,
      [
        [0.341, 0.933, -0.24],
        [0.364, 1.423, -0.208],
        [0.225, 1.633, -0.184],
        [0.067, 1.732, -0.127],
      ],
      0.063,
    );
    at(
      0.067,
      1.732,
      -0.127,
      () => {
        const horn = new T.LatheGeometry(
          [
            [0.046, -0.032],
            [0.095, 0.122],
            [0.177, 0.252],
            [0.331, 0.373],
            [0.461, 0.419],
            [0.461, 0.449],
            [0.311, 0.41],
            [0.142, 0.263],
            [0.058, 0.123],
            [0.001, 0.072],
          ].map((a) => new T.Vector2(...a)),
          24,
        );
        add(horn, honey);
        horn.dispose();
        ring(cream, 0, 0.435, 0, 0.46, 0.039, true);
        disc(pine, 0, 0.123, 0, 0.077, 0.014);
      },
      -0.777,
      1.114,
    );
  }
  function bed() {
    target("bed", 0, 1.611);
    grounding(0, 0, 1.292, 1.442);
    for (const a of [-1, 1]) {
      seat(a * 0.448, 0.647, 0.019);
      for (const b of [-1, 1]) {
        rod(
          pine,
          [a * 0.957, 0.031, b * 1.062],
          [a * 0.957, b < 0 ? 1.283 : 0.726, b * 1.062],
          0.075,
        );
        oval(
          honey,
          a * 0.957,
          b < 0 ? 1.283 : 0.726,
          b * 1.062,
          0.127,
          0.121,
          0.121,
        );
      }
    }
    box(caramel, 0, 0.289, 0, 2.018, 0.243, 2.26, 0.092);
    box(cream, 0, 0.455, 0, 1.982, 0.274, 2.194, 0.126);
    box(upholstery, 0, 0.885, -1.092, 2.033, 1.012, 0.202, 0.101);
    oval(upholstery, 0, 1.318, -1.097, 0.805, 0.221, 0.101);
    heart(0, 1.311, -0.976, 0.095, cream);
    for (const a of [-1, 1])
      box(white, a * 0.464, 0.656, -0.719, 0.867, 0.246, 0.541, 0.132);
    box(linen, 0, 0.568, 0.272, 2.023, 0.166, 1.645, 0.083);
    box(cream, 0, 0.662, -0.411, 2.026, 0.108, 0.231, 0.054);
    for (let i = -3; i <= 3; i++)
      at(i * 0.274, 0.653, 0.811, () => daisy(0, 0, 0, 0.079), 0, -PI / 2);
    box(caramel, 0, 0.482, 1.103, 2.056, 0.553, 0.163, 0.077);
    box(cream, 0, 0.74, 1.106, 1.923, 0.077, 0.191);
  }
  function cabinet() {
    target("wardrobe", 0, 1.212);
    stand(1.534, 2.397, 1.001, accent);
    for (const a of [-1, 1]) {
      box(upholstery, a * 0.354, 1.364, 0.493, 0.668, 1.789, 0.096);
      box(accent, a * 0.359, 1.446, 0.533, 0.523, 1.417, 0.075);
      box(upholstery, a * 0.359, 1.454, 0.588, 0.457, 1.35, 0.067);
      oval(honey, a * 0.117, 1.284, 0.651, 0.058, 0.068, 0.055);
      daisy(a * 0.351, 1.759, 0.621, 0.119);
    }
    oval(caramel, 0, 2.384, 0.088, 0.619, 0.208, 0.418);
    heart(0, 2.407, 0.527, 0.082, cream);
    box(caramel, 0, 0.311, 0.499, 1.351, 0.161, 0.135, 0.066);
  }
  function bookcase() {
    target("books", 0, 0.966);
    stand(1.771, 0.49, 0.856, upholstery, 1);
    box(accent, 0, 1.652, -0.244, 1.683, 2.381, 0.152, 0.093);
    for (const a of [-1, 1])
      box(upholstery, a * 0.813, 1.601, 0, 0.112, 2.44, 0.719);
    for (let i = 0; i < 4; i++) {
      box(caramel, 0, 0.526 + i * 0.573, 0, 1.741, 0.092, 0.766, 0.041);
      books(-0.681, 0.575 + i * 0.573, 0.136, i === 1 ? 7 : 12);
      if (i === 1) bouquet(0.49, 1.147, 0.126, 0.583);
    }
    box(caramel, 0, 2.859, 0, 1.858, 0.138, 0.848, 0.067);
  }
  function memoryBoard() {
    // All parts share the desk transform, including a rotated placement.
    const [latest, second, third] = diary.items.filter(
      (item) => item.kind === "photo",
    );
    const recent = [second, latest, third];
    for (const side of [-1, 1]) {
      rod(
        pine,
        [side * 0.61, 0.874, -0.39],
        [side * 0.61, 1.914, -0.39],
        0.035,
      );
      oval(honey, side * 0.61, 1.925, -0.39, 0.057, 0.061, 0.057);
    }
    at(0, 1.544, -0.394, () => {
      box(pine, 0, 0, 0, 1.496, 0.717, 0.109, 0.047);
      box(caramel, 0, 0, 0.026, 1.458, 0.68, 0.094, 0.039);
      box(0xe4ac73, 0, 0, 0.046, 1.385, 0.604, 0.063, 0.029);
      curve(
        cocoa,
        [
          [-0.651, 0.204, 0.088],
          [0, 0.126, 0.089],
          [0.651, 0.204, 0.088],
        ],
        0.011,
      );
      for (let i = 0; i < 3; i++) {
        const dx = (i - 1) * 0.434;
        at(
          dx,
          i === 1 ? -0.056 : -0.01,
          0.102,
          () => {
            box(cream, 0, 0, 0, 0.371, 0.416, 0.025, 0.012);
            if (recent[i])
              printPhoto(
                0,
                0.026,
                0.014,
                0.335,
                0.322,
                diary.photo(recent[i].id),
              );
            else {
              box(
                [0x96c8bc, 0xf5c1a8, 0xaccfe4][i],
                0,
                0.024,
                0.016,
                0.328,
                0.318,
                0.009,
                0.004,
              );
              if (i === 1) heart(0, 0.036, 0.034, 0.116);
              else daisy(0, 0.036, 0.035, 0.109);
            }
            oval([rose, teal, honey][i], 0, 0.185, 0.032, 0.039, 0.037, 0.031);
            oval(cream, -0.009, 0.199, 0.058, 0.011, 0.01, 0.006);
          },
          0,
          0,
          [-0.093, 0.055, 0.102][i],
        );
      }
    });
  }
  function desk(album = false) {
    target(album ? "album" : "desk", 0, 0.932);
    grounding(0, 0, 1.087, 0.615);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const x = a * 0.713,
          z = b * 0.334;
        rod(pine, [x, 0.031, z], [x, 0.767, z], 0.05, 0.079);
        oval(caramel, x, 0.521, z, 0.091, 0.134, 0.091);
      }
    box(accent, 0, 0.673, 0, 1.597, 0.227, 0.768);
    box(caramel, 0, 0.833, 0, 1.768, 0.142, 0.963, 0.073);
    oval(honey, 0, 0.688, 0.422, 0.056, 0.05, 0.049);
    if (album) memoryBoard();
    lampShade(-0.644, 0.905, album ? 0.072 : -0.196);
    at(
      0.123,
      0.909,
      0.087,
      () => {
        if (album) {
          photo(0, 0, 0, 0.604, 0.467, decor.photo);
        } else {
          box(rose, 0, 0, 0, 0.781, 0.597, 0.051);
          for (const a of [-1, 1])
            box(cream, a * 0.186, 0, 0.056, 0.368, 0.565, 0.104);
          for (let i = 0; i < 5; i++)
            box(caramel, -0.183, 0.18 - 0.069 * i, 0.115, 0.213, 0.015, 0.013);
          heart(0.163, 0.035, 0.117, 0.099);
        }
      },
      -0.18,
      -PI / 2,
    );
    oval(ink, 0.614, 0.991, -0.159, 0.103, 0.119, 0.103);
    rod(cocoa, [0.632, 1.009, -0.15], [0.751, 1.48, -0.188], 0.017);
    at(
      0.711,
      1.304,
      -0.178,
      () => oval(cream, 0, 0, 0, 0.072, 0.207, 0.051),
      0,
      0,
      -0.346,
    );
  }
  function easel() {
    target("easel", 0, 1.083);
    grounding(0, 0, 0.796, 0.626);
    for (const a of [-1, 1])
      rod(pine, [a * 0.518, 0.022, 0.28], [a * 0.223, 2.099, -0.187], 0.053);
    rod(pine, [0, 0.021, -0.492], [0, 2.16, -0.193], 0.061);
    at(
      0,
      1.383,
      0.079,
      () => photo(0, 0, 0, 1.344, 1.008, decor.painting),
      0,
      -0.132,
    );
    box(caramel, 0, 0.748, 0.179, 1.594, 0.092, 0.429);
    for (const [i, c] of [teal, honey, rose].entries())
      disc(c, 0.32 + i * 0.134, 0.853, 0.316, 0.057, 0.112);
  }
  function telescope() {
    target("telescope", 0, 1.116);
    grounding(0, 0, 0.871, 0.616);
    for (let j = 0; j < 3; j++) {
      const a = (turn * j) / 3 + PI;
      rod(
        pine,
        [0.739 * sin(a), 0, 0.704 * cos(a)],
        [0, 1.347, 0],
        0.038,
        0.066,
      );
      oval(honey, 0.726 * sin(a), 0.059, 0.695 * cos(a), 0.065, 0.071, 0.061);
    }
    oval(brass, 0, 1.378, 0, 0.166, 0.161, 0.152);
    at(
      0,
      1.57,
      0,
      () => {
        rod(accent, [0, 0, -0.974], [0, 0, 0.85], 0.166, 0.084, 24);
        for (const [z, r] of [
          [-0.931, 0.191],
          [-0.416, 0.164],
          [0.234, 0.137],
          [0.809, 0.111],
        ])
          ring(honey, 0, 0, z, r, 0.038);
        oval(0x173b58, 0, 0, 0.884, 0.081, 0.081, 0.024);
      },
      -0.79,
      0.336,
    );
  }
  function trunk() {
    target("trunk", 0, 1.063);
    grounding(0, 0, 0.961, 0.526);
    box(caramel, 0, 0.353, 0, 1.514, 0.653, 0.91, 0.08);
    box(pine, 0, 0.657, 0, 1.565, 0.138, 0.96, 0.069);
    box(caramel, 0, 0.784, 0, 1.522, 0.279, 0.944, 0.131);
    for (const a of [-1, 1]) {
      box(cocoa, a * 0.497, 0.489, 0, 0.169, 0.947, 0.976, 0.078);
      for (let i = 0; i < 4; i++)
        oval(honey, a * 0.497, 0.203 + i * 0.186, 0.489, 0.033, 0.031, 0.023);
    }
    box(honey, 0, 0.569, 0.513, 0.216, 0.263, 0.09);
    oval(cocoa, 0, 0.579, 0.561, 0.044, 0.059, 0.022);
    heart(0, 0.239, 0.461, 0.091, rose);
    books(-0.323, 0.933, -0.188, 6);
  }
  function seed() {
    target("launch", 0, 1.1);
    grounding(0, 0, 0.853, 0.693);
    disc(caramel, 0, 0.142, 0, 0.529, 0.271);
    ring(honey, 0, 0.262, 0, 0.502, 0.04, true);
    ring(cocoa, 0, 0.082, 0, 0.508, 0.038, true);
    for (let i = -1; i <= 1; i++)
      at(
        i * 0.209,
        0.286,
        0,
        () => {
          const h = 1.644 + 0.361 * cos(i * 2.731);
          curve(
            leaf,
            [
              [0, 0, 0],
              [0.15, h * 0.578, 0.116],
              [0, h, 0],
            ],
            0.024,
          );
          leafPair(0, 0.13, 0.033, 0.249);
          mobile(
            0,
            h,
            0,
            () => {
              for (let j = 0; j < 20; j++) {
                const a = j * 2.397,
                  q = (j + 0.5) / 20;
                const p = [
                  0.338 * cos(a) * Math.sqrt(1 - (2 * q - 1) ** 2),
                  q * 0.602 - 0.301,
                  0.338 * sin(a) * Math.sqrt(1 - (2 * q - 1) ** 2),
                ];
                rod(white, [0, 0, 0], p, 0.008, 0.008, 5);
                oval(white, ...p, 0.076, 0.073, 0.076);
              }
              oval(honey, 0, 0, 0, 0.112, 0.112, 0.112);
            },
            (obj, t) => (obj.rotation.y = 0.183 * t + i * 0.61),
          );
        },
        0,
        0,
        -0.254 * i,
      );
    daisy(0, 0.161, 0.525, 0.109);
  }
  function planter() {
    box(caramel, 0, 0.28, 0, 1.671, 0.506, 0.716, 0.109);
    box(pine, 0, 0.537, 0, 1.754, 0.119, 0.786);
    box(cocoa, 0, 0.599, 0, 1.549, 0.068, 0.62);
    grounding(0, 0, 0.989, 0.536);
    for (let i = -3; i <= 3; i++) {
      const x = 0.211 * i,
        h = 0.94 + 0.161 * sin(i * 1.7);
      rod(leaf, [x, 0.581, 0], [x, h, 0], 0.024);
      leafPair(x, h - 0.16, 0, 0.107);
      daisy(x, h, 0, 0.152, i % 2 ? rose : cream);
    }
  }
  if (room === "kitchen") {
    piece("range", range, 1, 0.78);
    piece("pantry", pantry, 1, 0.85);
    piece(
      "dining",
      () => {
        target("table", 0, 1.281);
        grounding(0, 0, 1.217, 0.839, 0.037);
        rod(caramel, [0, 0.104, 0], [0, 0.721, 0], 0.137, 0.119);
        oval(pine, 0, 0.106, 0, 0.445, 0.11, 0.342);
        oval(caramel, 0, 0.258, 0, 0.211, 0.167, 0.195);
        disc(caramel, 0, 0.78, 0, 1.082, 0.141, 0.724);
        ring(pine, 0, 0.751, 0, 1.069, 0.037, true, 1, 0.665);
        disc(cream, 0, 0.853, 0, 1.069, 0.028, 0.716);
        ring(rose, 0, 0.866, 0, 0.984, 0.019, true, 1, 0.663);
        at(0, 0.868, 0, breakfast);
      },
      0.89,
      1,
    );
  } else if (room === "lounge") {
    piece("fire", hearth, 0.96, 0.8);
    piece("sofa", settee, 1, 0.8);
    piece("piano", upright);
    piece("music", gramophone, 1, 0.89);
    piece("tea", () => {
      target("puzzles", 0, 0.87, 1.33);
      grounding(0, 0, 1.05, 0.53);
      // The four little game boxes slide into a shelf below the tea set.
      box(pine, 0, 0.139, 0, 1.42, 0.07, 0.622, 0.034);
      for (let i = 0; i < 4; i++) {
        const x = (i - 1.5) * 0.303,
          c = [0x51677e, teal, rose, 0xbd7640][i];
        box(c, x, 0.262, 0, 0.284, 0.174, 0.617, 0.033);
        box(cream, x, 0.293, 0.311, 0.267, 0.023, 0.014, 0.006);
        oval(honey, x, 0.235, 0.321, 0.032, 0.031, 0.011);
      }
      for (const x of [-0.7, 0.7])
        for (const z of [-0.27, 0.27]) {
          rod(pine, [x, 0.063, z], [x, 0.51, z], 0.085, 0.11);
          oval(caramel, x, 0.093, z, 0.105, 0.088, 0.105);
        }
      box(pine, 0, 0.444, 0, 1.76, 0.154, 0.789, 0.068);
      box(caramel, 0, 0.512, 0, 1.906, 0.132, 0.934, 0.063);
      box(cream, 0, 0.576, 0, 1.8, 0.025, 0.851, 0.012);
      for (let i = -5; i <= 5; i++)
        oval(rose, i * 0.158, 0.592, 0.39, 0.031, 0.004, 0.014);
    });
    piece("pot", () => teapot(0, 0, 0), 0.67, 0.67, 0.67);
    piece("flowers", () => bouquet(0, 0, 0, 0.63));
    piece("cup", () => drink(0, 0, 0, rose));
  } else if (room === "bedroom") {
    piece("bed", bed, 1.13, 0.79);
    piece(
      "night",
      () => {
        target("bedside", 0, 0.879);
        stand(1.061, 0.759, 0.758, upholstery, 2);
        lampShade(-0.238, 0.759, -0.046);
        at(
          0.199,
          0.78,
          0.073,
          () => {
            box(cream, 0, 0, 0, 0.327, 0.207, 0.04);
            heart(0, 0, 0.024, 0.044);
          },
          0.061,
          -PI / 2,
        );
      },
      0.82,
      0.9,
    );
    piece("cabinet", cabinet, 1, 0.76);
  } else if (room === "library") {
    piece("case", bookcase, 1, 0.89);
    piece("writing", () => desk(), 1, 0.89);
    piece("art", easel, 1, 0.8);
  } else if (room === "attic") {
    piece("chest", trunk, 1, 0.78);
    piece("scope", telescope, 1, 0.58);
    piece("album", () => desk(true), 1, 0.89);
    for (const a of [-1, 1]) {
      rod(pine, [4.162 * a, 2.095, -2.628], [1.849 * a, 3.713, -2.628], 0.111);
      rod(pine, [4.162 * a, 2.095, -2.771], [1.849 * a, 3.713, -2.771], 0.111);
    }
  } else if (room === "balcony") {
    piece("basket", seed, 1, 0.75);
    piece("pots", planter);
    target("stars", 0, -1.944);
    for (let i = 0; i < 5; i++) {
      const y = 1.484 + 0.328 * sin(i * 2.27);
      const x = (i - 2) * 0.581;
      if (i)
        rod(
          honey,
          [x - 0.581, 1.484 + 0.328 * sin((i - 1) * 2.27), -2.886],
          [x, y, -2.886],
          0.015,
        );
      heart(x, y, -2.886, 0.112, lamp);
      rod(honey, [x, 1.013, -2.886], [x, y, -2.886], 0.015);
    }
  } else if (room === "yard") {
    piece("bench", () => {
      grounding(0, 0, 1.06, 0.54);
      for (const s of [-1, 1]) {
        for (const z of [-0.29, 0.29])
          box(pine, s * 0.734, 0.234, z, 0.138, 0.482, 0.138, 0.049);
        box(teal, s * 0.734, 0.71, -0.336, 0.143, 0.681, 0.138, 0.042);
        oval(honey, s * 0.734, 1.067, -0.336, 0.098, 0.098, 0.098);
      }
      box(teal, 0, 0.833, -0.329, 1.681, 0.277, 0.131, 0.055);
      box(caramel, 0, 0.493, 0, 1.901, 0.111, 0.817, 0.055);
      box(upholstery, 0, 0.589, 0.041, 1.749, 0.173, 0.628, 0.084);
      daisy(0, 0.851, -0.237, 0.125);
    });
    piece("pots", planter);
    for (let i = 0; i < 3; i++) {
      piece("fence" + i, () => {
        for (const y of [0.23, 0.59])
          box(pine, 0, y, 0, 2, 0.119, 0.099, 0.037);
        for (let j = 0; j < 5; j++) {
          const x = (j - 2) * 0.4,
            h = 0.782 + 0.077 * cos((j * PI) / 2);
          box(cream, x, h / 2, 0.081, 0.272, h, 0.14, 0.069);
          oval(cream, x, h - 0.049, 0.081, 0.136, 0.112, 0.069);
          oval(brass, x, 0.575, 0.15, 0.029, 0.029, 0.012);
        }
        daisy(0, 0.401, 0.168, 0.104, rose);
      });
      piece("path" + i, () => {
        box(0xc59367, 0, 0.015, 0, 0.987, 0.066, 0.991, 0.031);
        for (let j = 0; j < 4; j++)
          box(
            [0xe5bc8a, 0xdaa776, 0xf0cd9d][(i + j) % 3],
            ((j % 2) - 0.5) * 0.489,
            0.049,
            (Math.floor(j / 2) - 0.5) * 0.489,
            0.473,
            0.111,
            0.459,
            0.054,
          );
      });
      piece("bloom" + i, () => {
        grounding(0, 0, 0.48, 0.374);
        for (let j = 0; j < 5; j++) {
          const a = i + j * 2.39,
            x = 0.27 * sin(a),
            z = 0.256 * cos(a),
            h = 0.39 + 0.115 * cos(i + j);
          rod(leaf, [x, 0, z], [x, h, z], 0.024);
          leafPair(x, h * 0.48, z, 0.114);
          daisy(x, h, z, 0.129, [cream, rose, honey][(i + j) % 3]);
        }
      });
    }
  }
  if (room !== "landing")
    piece("lamp", () => {
      grounding(0, 0, 0.394, 0.326);
      oval(pine, 0, 0.088, 0, 0.29, 0.097, 0.29);
      rod(caramel, [0, 0.1, 0], [0, 1.032, 0], 0.083, 0.057);
      for (const y of [0.228, 0.914]) oval(honey, 0, y, 0, 0.11, 0.08, 0.11);
      lampShade(0, 1.03, 0);
    });
  if (room !== "yard" && room !== "landing") {
    piece("plant", () => {
      grounding(0, 0, 0.434, 0.397);
      if (trim && room === "lounge") {
        pieces.plant.name = "Christmas tree";
        trim.fir();
      } else bouquet(0, 0.017, 0, 1.32);
    });
    // The ground floor has one front door. The other rooms continue
    // into the same hall instead of each having their own outside steps.
    for (const a of [-1, 1]) {
      if (a === -roomPlan.side(room)) continue;
      const x = 3.849 * a;
      at(
        x,
        1.056,
        0.839,
        () => {
          box(caramel, 0, 0.084, 0, 0.349, 0.221, 1.196, 0.059);
          box(cream, 0, 0.177, 0, 0.398, 0.086, 1.261);
          for (let i = -2; i <= 2; i++) {
            leafPair(0, 0.196, i * 0.237, 0.116);
            daisy(
              0,
              0.35 + 0.068 * cos(i * 3),
              i * 0.237,
              0.147,
              i % 2 ? rose : cream,
            );
          }
        },
        -0.65 * a,
      );
      for (const s of [-1, 1])
        rod(
          pine,
          [4.069 * a, 0.593, 0.839 + s * 0.301],
          [(3.849 - s * 0.192) * a, 1.066, 0.839 + s * 0.251],
          0.044,
        );
      box(pine, a * 2.588, 0.078, 3.19, 3.061, 0.172, 0.181, 0.076);
    }
    if (room === "lounge") {
      box(caramel, 0, 0.012, 3.095, 2.149, 0.058, 0.332, 0.028);
      box(pine, 0, -0.164, 3.438, 2.213, 0.152, 0.362, 0.069);
      box(caramel, 0, -0.268, 3.648, 2.439, 0.15, 0.365, 0.071);
      box(accent, 0, 0.033, 2.778, 1.603, 0.033, 0.411);
      for (const a of [-1, 1])
        box(cream, 0.669 * a, 0.049, 2.778, 0.029, 0.012, 0.399);
      at(0, 0.054, 2.778, () => daisy(0, 0, 0, 0.159), 0, -PI / 2);
    }
  }
  if (room !== "landing") arrange(roomPlan.layout(room, decor));
  kit.finish();
  function move(t, night = 0) {
    for (const f of callbacks) f(t, night);
  }
  function dispose() {
    root.removeFromParent();
    const materials = new Set();
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.isInstancedMesh) obj.dispose();
      obj.geometry.dispose();
      materials.add(obj.material);
    });
    for (const m of materials) {
      m.map?.dispose();
      m.dispose();
    }
    callbacks.length = 0;
    root.clear();
  }
  return {
    root,
    spots,
    blocked,
    seats,
    seatAngles,
    pieces,
    arrange,
    showEditFloor,
    preview: (id, at) => position(id, at, true),
    move,
    dispose,
  };
}
