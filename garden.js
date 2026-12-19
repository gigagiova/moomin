const nearby = [];
// Keep nearby instances together so the frustum can discard whole groves.
for (let [geo, all] of batches) {
  const material = geo.finish || geo.spray || new T.MeshLambertMaterial();
  const chunks = new Map();
  for (const entry of all) {
    const m = entry[0].elements;
    const size = geo.blades || geo === rock ? 8 : 22;
    const key =
      !geo.distant && all.length < 500
        ? "one"
        : Math.floor(m[12] / size) + "," + Math.floor(m[14] / size);
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(entry);
  }
  for (const items of chunks.values()) {
    const obj = new T.InstancedMesh(geo, material, items.length);
    items.forEach(([mat, c], i) => {
      obj.setMatrixAt(i, mat);
      obj.setColorAt(i, c);
    });
    obj.castShadow = !geo.spray && geo !== rock && geo !== stone;
    obj.receiveShadow = true;
    if (geo.distant) {
      obj.computeBoundingSphere();
      obj.full = geo;
      nearby.push(obj);
    }
    scene.add(obj);
  }
}
batches.clear();

function cullMeadow(eye) {
  for (const item of nearby) {
    const bounds = item.boundingSphere;
    const d = bounds.center.distanceTo(eye);
    item.visible = !item.full.blades || d < bounds.radius + 34;
    item.geometry =
      d < (item.full.lodRange || (item.full.blades ? 11 : 21))
        ? item.full
        : item.full.distant;
  }
}

seed = 1879066967;
