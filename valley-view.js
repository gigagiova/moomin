// The editing camera uses the live world and lighting. One small moving mesh
// draws the grid. Markers are a second shared batch rebuilt only on input.
const valleyView = (() => {
  let span = 14,
    overlay,
    lines,
    tiles,
    ghost,
    ghostKind,
    building = false,
    layer = null,
    lastX,
    lastZ;
  const centre = vec(),
    ray = new T.Raycaster(),
    cursor = new T.Vector2();
  const size = 60;
  function makeGrid() {
    overlay = group();
    overlay.name = "Garden plans";
    const geo = new T.PlaneGeometry(size, size, size * 2, size * 2).rotateX(
      -PI / 2,
    );
    const mat = new T.ShaderMaterial({
      uniforms: { origin: { value: centre }, reach: { value: 16 } },
      vertexShader:
        "varying vec3 pos; void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec3 pos;uniform vec3 origin;uniform float reach;void main(){ vec2 p=pos.xz;vec2 f=abs(fract(p)-.5)/max(fwidth(p),vec2(.0001));float edge=1.-smoothstep(.15,1.05,min(f.x,f.y));float dotAtCorner=1.-smoothstep(1.,2.,length(f));float fade=1.-smoothstep(reach*.56,reach,length(p-origin.xz));gl_FragColor=vec4(1.,.945,.685,(.31*edge+.37*dotAtCorner)*fade);}",
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
    lines = new T.Mesh(geo, mat);
    lines.frustumCulled = false;
    lines.renderOrder = 5;
    overlay.add(lines);
    const mark = new T.PlaneGeometry(1, 1, 1, 1).rotateX(-PI / 2);
    const color = new T.ShaderMaterial({
      uniforms: { ink: { value: rgb(0x66ffd4) } },
      vertexShader:
        "varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 tex;uniform vec3 ink;void main(){vec2 p=abs(tex-.5)-.38;float d=length(max(p,0.))+min(max(p.x,p.y),0.)-.088;float f=max(fwidth(d),.001);float a=1.-smoothstep(-f,f,d);float rim=1.-smoothstep(.5*f,1.65*f,abs(d+.025));gl_FragColor=vec4(mix(ink,vec3(1.,.99,.84),.55*rim),a*(.36+.61*rim));}",
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    tiles = new T.InstancedMesh(mark, color, 128);
    tiles.frustumCulled = false;
    tiles.renderOrder = 12;
    tiles.count = 0;
    overlay.add(tiles);
  }
  function invalidate() {
    lastX = lastZ = undefined;
  }
  function buildView(enabled, pin = null) {
    if (building === enabled && layer === pin) return;
    building = enabled;
    layer = pin;
    voxels.slice(pin);
    invalidate();
    frame();
  }
  function grid() {
    const x = Math.round(centre.x),
      z = Math.round(centre.z);
    const reach = clamp(span * 1.14, 10, 28);
    lines.material.uniforms.reach.value = reach;
    const slack = min(5, size / 2 - reach);
    if (abs(lastX - x) <= slack && abs(lastZ - z) <= slack) return;
    const attr = lines.geometry.attributes.position;
    for (let i = 0; i < attr.count; i++) {
      const a = x - size / 2 + (i % (size * 2 + 1)) * 0.5,
        b = z - size / 2 + Math.floor(i / (size * 2 + 1)) * 0.5;
      attr.setXYZ(
        i,
        a,
        max(layer === null ? 0 : (layer + 1) * worldPlan.step, ground(a, b)) +
          0.025,
        b,
      );
    }
    attr.needsUpdate = true;
    lastX = x;
    lastZ = z;
  }
  function frame() {
    const distance =
      span / (2 * Math.tan((camera.fov * PI) / 360) * min(camera.aspect, 1.44));
    // Keep the eye steady as a stack grows under the pencil.
    centre.y = max(
      terrainFloor(centre.x, centre.z),
      layer === null ? 0 : (layer + 1) * worldPlan.step,
    );
    // A little extra space below the focal tile leaves the tray clear.
    camera.position.set(
      centre.x,
      centre.y + 0.8660254 * distance,
      centre.z + 0.5 * distance,
    );
    camera.lookAt(centre);
    camera.updateMatrixWorld();
    return distance;
  }
  function jump(id) {
    if (id === "coast") return focus(28, 27, id);
    const p = id === "player" ? me.root.position : valleyPlots.get(id);
    if (!p) return;
    // At a jetty, frame the buildable meadow just behind the planks.
    const pier = id === "player" && coast.pier(p.x, p.z);
    if (pier) {
      const meadow = pier.point(0, 9);
      return focus(meadow.x, meadow.z, id);
    }
    focus(p.x, p.z, id);
  }
  function focus(x, z, id) {
    span = id === "house" ? 24 : id === "lighthouse" ? 21 : 14;
    centre.set(x, 0, z + (id === "house" ? 1.5 : 0));
    frame();
  }
  function pan(dx, dy) {
    const rect = gameCanvas.getBoundingClientRect();
    const scale = span / max(1, min(rect.width, rect.height * 1.44));
    centre.x -= dx * scale;
    centre.z -= (dy * scale) / 0.866;
    const r = hypot(centre.x, centre.z);
    if (r > valleyRadius - 2) {
      centre.x *= (valleyRadius - 2) / r;
      centre.z *= (valleyRadius - 2) / r;
    }
    frame();
  }
  function zoom(factor) {
    span = clamp(span / factor, 6.4, 29);
    frame();
  }
  function open() {
    if (!overlay) makeGrid();
    overlay.visible = true;
    invalidate();
    jump("player");
  }
  function clearGhost() {
    if (!ghost) return;
    ghost.removeFromParent();
    // Geometry and finishes are shared. Only a native tree's small
    // per-instance matrix and colour buffers belong to this preview.
    ghost.traverse((part) => {
      if (part.isInstancedMesh) part.dispose();
    });
    ghost = ghostKind = null;
  }
  function hide() {
    cottageShell.visible = towerShell.visible = true;
    clearGhost();
    if (tiles) tiles.count = 0;
  }
  function close() {
    buildView(false);
    hide();
    if (overlay) overlay.visible = false;
  }
  function pick(clientX, clientY) {
    const r = gameCanvas.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    cursor.set(
      (2 * (clientX - r.left)) / r.width - 1,
      1 - (2 * (clientY - r.top)) / r.height,
    );
    ray.setFromCamera(cursor, camera);
    const { origin: o, direction: v } = ray.ray;
    if (v.y >= -0.1) return null;
    if (building) {
      if (layer !== null) {
        const distance = ((layer + 1) * worldPlan.step - o.y) / v.y;
        const x = Math.round(o.x + distance * v.x),
          z = Math.round(o.z + distance * v.z);
        return inValley(x, z) ? { x, z } : null;
      }
      const touched = voxels.pick(ray.ray);
      if (touched) return touched;
    }
    let h = centre.y,
      a,
      b;
    for (let i = 0; i < 6; i++) {
      const d = (h - o.y) / v.y;
      a = o.x + v.x * d;
      b = o.z + v.z * d;
      h = terrainFloor(a, b);
    }
    // A ray to the top of a tall piece can land several squares behind its base.
    let id,
      best = -Infinity;
    function test(key, x, z, rx, rz, height) {
      const base = voxels.surface(x, z);
      const n = 1 + (v.x * v.x) / (v.y * v.y) + (v.z * v.z) / (v.y * v.y);
      const lift = clamp(
        ((x - a) * v.x + (z - b) * v.z) / v.y / (n - 1 || 1),
        base - h,
        base - h + height,
      );
      const u = (a + (lift * v.x) / v.y - x) / rx,
        w = (b + (lift * v.z) / v.y - z) / rz;
      const miss = u * u + w * w;
      if (miss > 1.15) return;
      const score = lift - miss * 0.42;
      if (score > best) {
        id = key;
        best = score;
      }
    }
    for (const key of Object.keys(landmarks.defaults)) {
      const p = valleyPlots.get(key);
      const meta = valleyPlots.catalogue()[key];
      for (const f of valleyPlots.footprint(key, p))
        test(
          key,
          f.x,
          f.z,
          f.r + 0.15,
          f.r + 0.15,
          f.r > 2 ? meta.height : 1.55,
        );
    }
    for (const t of tallAt(a, b)) {
      if (!t.treeId) continue;
      const radius = clamp(t[2] * 1.47, 0.74, 1.46);
      test(
        t.treeId,
        t[0],
        t[1],
        radius,
        radius,
        clamp((t[2] - 0.2) * 17, 3.8, 11),
      );
    }
    for (const { id: key, site: p } of valleyPlots.extras) {
      const [w, d] = valleyPlots.dimensions(p);
      const height = gardenArt.kinds[p.kind].height || 0.87;
      test(key, p.x, p.z, w * 0.56, d * 0.56, height);
    }
    const top = !building && voxels.pick(ray.ray);
    if (top) return { ...top, id };
    const x = Math.round(a),
      z = Math.round(b);
    return inValley(x, z) || id ? { x, z, id } : null;
  }
  const m = new T.Matrix4();
  function preview(edit, patch, bad) {
    if (!overlay?.visible) return;
    if (!edit) {
      hide();
      return;
    }
    tiles.count = 0;
    cottageShell.visible = towerShell.visible = true;
    // See the sculpture through its footprint. Keep blocked cells readable
    // above obstructions and let the land brush show even through treetops.
    tiles.material.depthTest = !bad && !edit.tool;
    const shade = bad
      ? 0xff735f
      : edit.tool === "water"
        ? 0x63dfff
        : edit.tool === "block"
          ? voxels.colors[edit.paint] || 0xff896b
          : 0x47f8b1;
    tiles.material.uniforms.ink.value.setHex(shade);
    function put(x, z, height = ground) {
      if (tiles.count >= tiles.instanceMatrix.count) return;
      m.makeTranslation(x, max(0.01, height(x, z)) + 0.08, z);
      tiles.setMatrixAt(tiles.count++, m);
    }
    if (edit.tool) {
      hide();
      let predicted = ground;
      if (edit.tool === "block") {
        predicted = (x, z) =>
          max(
            ground(x, z),
            (voxels.layer(x, z, !edit.paint, edit.layer) + 1) * worldPlan.step,
          );
      } else if (!bad && edit.tool !== "paint" && softGround.preview) {
        const cells = { ...valleyPlots.state().cells };
        for (const [key, value] of Object.entries(patch.cells))
          if (value) cells[key] = value;
          else delete cells[key];
        predicted = softGround.preview(cells);
      }
      for (const [x, z] of edit.cells)
        if (bad || Object.hasOwn(patch.cells, x + "," + z))
          put(x, z, predicted);
    } else {
      const { x, z, turn, kind, id } = valleyPlots.centre(edit);
      const [w, d] = valleyPlots.dimensions(edit);
      for (let i = 0; i < w; i++)
        for (let j = 0; j < d; j++)
          put(x + i - (w - 1) / 2, z + j - (d - 1) / 2, voxels.surface);
      if (kind === "house" || kind === "lighthouse") {
        const door = landmarks.footprint(id, x, z, turn).at(-1);
        put(door.x, door.z);
      }
      const old = id && valleyPlots.get(id);
      if (old && valleyPlots.same(old, edit)) {
        if (ghost) ghost.visible = false;
      } else {
        cottageShell.visible = kind !== "house";
        towerShell.visible = kind !== "lighthouse";
        const model = kind === "tree" ? id : kind;
        if (!ghost || ghostKind !== model) {
          clearGhost();
          ghostKind = model;
          ghost =
            kind === "tree"
              ? nativeGrove.preview(id)
              : gardenArt.kinds[kind]
                ? gardenArt.preview(kind)
                : landmarks.preview(kind);
          overlay.add(ghost);
        }
        ghost.visible = true;
        ghost.position.set(x, max(0, voxels.surface(x, z)) + 0.045, z);
        ghost.rotation.y = (turn * PI) / 2;
      }
    }
    tiles.instanceMatrix.needsUpdate = true;
  }
  return {
    open,
    buildView,
    close,
    jump,
    focus,
    zoom,
    pan,
    frame,
    grid,
    pick,
    preview,
    centre,
    invalidate,
  };
})();
