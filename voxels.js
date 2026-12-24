// The continuous ground is a solid column. Above it each half-height slot
// is independent, including air beneath a roof or over a channel. Sparse
// chunk data outlives the meshes. No per-block scene nodes or frame callbacks.
const voxels = (() => {
  const { size, step, slot, chunk, limits } = worldPlan;
  const tiles = new Map(),
    dirty = new Set();
  const colors = [0, 0xe5a366, 0x93bd57, 0xb5afad, 0xe98170];
  let previous = {},
    last,
    cut = limits.layers,
    count = 0;
  let full, far, mat;
  function materials() {
    if (mat) return;
    full = roundedBoard(1, step, 1, 0.073);
    far = new T.BoxGeometry(1, step, 1);
    mat = new T.MeshStandardMaterial({ roughness: 0.93 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.grainMap = { value: grainMap };
      s.vertexShader =
        "varying vec3 localBlock;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nlocalBlock=position;",
        );
      s.fragmentShader =
        "varying vec3 localBlock;uniform sampler2D grainMap;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec3 p=localBlock;
        float u=abs(p.x)>abs(p.z)?p.z:p.x;
        vec3 grain=texture2D(grainMap,vec2(p.x+p.z,p.y+.13*p.z)*vec2(.51,1.43)).rgb;
        vec3 tint=diffuseColor.rgb;
        float y=p.y+.021*(grain.y-.5);
        float side=smoothstep(.372,.49,max(abs(p.x),abs(p.z)));
        if(tint.g>tint.r*1.14){
          float turf=smoothstep(.06,.085,y+.024*sin(u*22.));
          tint=mix(vec3(.48,.235,.103),tint,turf);
        }else if(tint.r>tint.g*2.52){
          float scallop=1.-smoothstep(.003,.012,abs(y-.087-.032*cos(u*18.85)));
          tint+=vec3(.23,.135,.048)*scallop*side;
        }else if(tint.r>tint.g*1.46){
          float grainLine=sin((p.y+.11*grain.x)*91.+sin(u*6.));
          tint*=1.+grainLine*.044*side;
          float nail=1.-smoothstep(.017,.032,length(vec2(abs(u)-.366,y)));
          tint*=1.-.49*nail*side;
        }else tint*=.86+.25*grain.b;
        diffuseColor.rgb=tint*(.85+.22*grain.r+.12*grain.b)*(.75+.31*smoothstep(-.25,.25,y));`,
        );
    };
  }
  function stack(x, z) {
    if (!count) return "";
    x = Math.round(x);
    z = Math.round(z);
    return tiles.get(chunk(x, z))?.cells.get(slot(x, z))?.[3] || "";
  }
  function baseLayer(x, z) {
    return max(0, Math.floor((ground(x, z) + 0.16) / step));
  }
  // Props on a platform use its top surface. Empty columns keep the
  // actual terrain height, even for an original object at the waterline.
  function surface(x, z) {
    const height = stack(x, z).length;
    return height ? max(ground(x, z), height * step) : ground(x, z);
  }
  function layer(x, z, erase, pinned) {
    if (pinned != null) return pinned;
    const height = stack(x, z).length;
    return erase ? height - 1 : max(height, baseLayer(x, z));
  }
  function edit(x, z, paint, pinned) {
    const y = layer(x, z, !paint, pinned);
    if (
      !Number.isInteger(y) ||
      y < 0 ||
      y >= limits.layers ||
      (paint && y < baseLayer(x, z))
    )
      return;
    const old = stack(x, z);
    if ((Number(old[y]) || 0) === paint) return;
    return (old.slice(0, y).padEnd(y, "0") + paint + old.slice(y + 1)).replace(
      /0+$/,
      "",
    );
  }
  // Step up one half block or walk below higher blocks where there is
  // headroom. A failed support test blocks movement at the wall.
  function footing(x, z, base, from) {
    const s = stack(x, z);
    if (!s) return base;
    let y = base;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === "0") continue;
      const top = (i + 1) * step;
      // The soft soil can be a little below the nearest half layer.
      if (top <= from + step + 0.17) y = max(y, top);
      else if (i * step < y + 1.6) return null;
      else break;
    }
    return y;
  }
  function release(tile) {
    if (!tile.obj) return;
    tile.obj.removeFromParent();
    tile.obj.dispose();
    tile.obj = null;
  }
  function build(tile, detail) {
    tile.detail = detail;
    release(tile);
    if (!detail || !tile.blocks) return;
    materials();
    const obj = new T.InstancedMesh(
      detail === 2 ? full : far,
      mat,
      tile.blocks,
    );
    obj.name = "Building blocks";
    obj.castShadow = detail === 2;
    obj.receiveShadow = true;
    const m = new T.Matrix4(),
      color = new T.Color();
    let n = 0;
    for (const [k, v] of tile.cells) {
      const s = v[3];
      if (!s) continue;
      const x = tile.x + (k % size),
        z = tile.z + Math.floor(k / size);
      const foot = baseLayer(x, z);
      for (let y = 0; y < min(s.length, cut); y++) {
        const type = Number(s[y]);
        if (!type) continue;
        if (
          y + 1 < cut &&
          +s[y + 1] &&
          +s[y - 1] &&
          +stack(x - 1, z)[y] &&
          +stack(x + 1, z)[y] &&
          +stack(x, z - 1)[y] &&
          +stack(x, z + 1)[y]
        )
          continue;
        let bottom = y * step;
        if (y === foot) bottom = min(bottom, ground(x, z) - 0.093);
        bottom = max(-0.24, bottom);
        const top = (y + 1) * step;
        m.makeScale(1, (top - bottom) / step, 1);
        m.setPosition(x, (bottom + top) * 0.5, z);
        obj.setMatrixAt(n, m);
        obj.setColorAt(
          n++,
          color
            .setHex(colors[type])
            .multiplyScalar(0.942 + 0.115 * noise(x + 0.37 * y, z + 0.07)),
        );
      }
    }
    obj.count = n;
    obj.computeBoundingSphere();
    tile.obj = obj;
    scene.add(obj);
  }
  function focus(x, z) {
    const id = chunk(x, z);
    if (id === last && !dirty.size) return;
    last = id;
    const cx = Math.floor(x / size) * size,
      cz = Math.floor(z / size) * size;
    for (const [key, tile] of tiles) {
      if (!tile.blocks && !tile.obj) continue;
      const d = max(abs(cx - tile.x), abs(cz - tile.z));
      const detail = d <= 2 * size ? 2 : d <= 6 * size ? 1 : 0;
      if (tile.detail !== detail || dirty.has(key)) build(tile, detail);
    }
    dirty.clear();
  }
  const total = (v) => v?.[3]?.replaceAll("0", "").length || 0;
  function apply(cells) {
    if (cells === previous) return false;
    let blocksChanged = false;
    // Grading can reach the foot of a post in a neighbouring chunk.
    if (count)
      for (const { x, end, z } of softGround.changed) {
        for (let i = Math.floor(x / size); i <= Math.floor(end / size); i++)
          dirty.add(i + "," + Math.floor(z / size));
      }
    for (const key of new Set([
      ...Object.keys(previous),
      ...Object.keys(cells),
    ])) {
      const old = previous[key],
        next = cells[key];
      if (old === next || String(old) === String(next)) continue;
      const [x, z] = key.split(",").map(Number),
        id = chunk(x, z);
      let tile = tiles.get(id);
      if (!tile) {
        tile = {
          x: Math.floor(x / size) * size,
          z: Math.floor(z / size) * size,
          cells: new Map(),
          blocks: 0,
        };
        tiles.set(id, tile);
      }
      if (next) tile.cells.set(slot(x, z), next);
      else tile.cells.delete(slot(x, z));
      if (old?.[3] !== next?.[3]) {
        const delta = total(next) - total(old);
        count += delta;
        tile.blocks += delta;
        blocksChanged = true;
        dirty.add(id);
        for (const [a, b] of [
          [x - 1, z],
          [x + 1, z],
          [x, z - 1],
          [x, z + 1],
        ])
          dirty.add(chunk(a, b));
      }
      if (!tile.cells.size) {
        release(tile);
        tiles.delete(id);
      }
    }
    previous = cells;
    return blocksChanged;
  }
  function slice(layer) {
    const n = layer == null ? limits.layers : layer + 1;
    if (n === cut) return;
    cut = n;
    for (const [id, t] of tiles) if (t.blocks) dirty.add(id);
  }
  function pick(ray) {
    if (!count) return;
    const { origin: o, direction: v } = ray;
    // Cross the next grid plane along the ray. Thin side faces between
    // two layer tops should select the wall rather than the soil behind.
    const start = max(0, (cut * step - o.y) / v.y);
    let x = Math.round(o.x + start * v.x),
      z = Math.round(o.z + start * v.z);
    let i = min(cut - 1, Math.floor((o.y + start * v.y) / step));
    const sx = Math.sign(v.x),
      sz = Math.sign(v.z);
    const dx = abs(1 / v.x),
      dz = abs(1 / v.z),
      dy = -step / v.y;
    let a = sx ? (x + 0.5 * sx - o.x) / v.x : Infinity,
      b = sz ? (z + 0.5 * sz - o.z) / v.z : Infinity,
      c = (i * step - o.y) / v.y;
    while (i >= 0) {
      if (+stack(x, z)[i]) return { x, z };
      const d = min(a, b, c);
      if (d === a) {
        a += dx;
        x += sx;
      }
      if (d === b) {
        b += dz;
        z += sz;
      }
      if (d === c) {
        c += dy;
        i--;
      }
    }
  }
  return {
    apply,
    focus,
    stack,
    surface,
    baseLayer,
    layer,
    edit,
    footing,
    slice,
    pick,
    colors,
    get cutHeight() {
      return cut * step;
    },
    get count() {
      return count;
    },
  };
})();
