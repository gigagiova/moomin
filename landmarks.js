// A location is a transform, not an object's identity. Doors, notes, stairs,
// seasonal trim and the creatures' collision grid all use the same anchors.
const landmarks = (() => {
  const defaults = {
    house: { kind: "house", x: 11, z: -22, turn: 0 },
    lighthouse: {
      kind: "lighthouse",
      x: originalBeaconSite.x,
      z: originalBeaconSite.z,
      turn: 0,
    },
    post: { kind: "post", x: 8.7, z: -14.75, turn: 0 },
    garden: { kind: "garden", x: 14.5, z: -14.3, turn: 0 },
  };
  const sites = {},
    colliders = {};
  const porch = {};
  const scale = { post: 1.24, garden: 1.17 };
  const gardenRotation = new T.Quaternion();
  // Separate circles follow the curved walls and porch. The last circle
  // on a building reserves its threshold for walkers and never blocks them.
  const shapes = {
    house: [
      [0, 0, 4.285],
      [0, 4.41, 1.877],
      [-1.21, 4.395, 0.97],
      [1.21, 4.395, 0.97],
      [-1.21, 5.416, 0.929],
      [1.21, 5.416, 0.929],
      [0, 7.25, 0.84],
    ],
    lighthouse: [
      [0, 0, 2.72],
      [
        sin(originalBeaconSite.yaw) * 3.42,
        cos(originalBeaconSite.yaw) * 3.42,
        0.84,
      ],
    ],
    post: [[0, 0, 0.47]],
    garden: [
      [-0.51, 0, 0.72],
      [0.51, 0, 0.72],
    ],
  };
  function local(site, side, front) {
    const a = (site.turn * PI) / 2;
    return {
      x: site.x + front * sin(a) + side * cos(a),
      z: site.z + front * cos(a) - side * sin(a),
    };
  }
  function footprint(id, x, z, turn = 0) {
    return shapes[id].map(([side, front, r]) => ({
      ...local({ x, z, turn }, side, front),
      r,
    }));
  }
  for (const [id, d] of Object.entries(defaults)) {
    sites[id] = { ...d };
    colliders[id] = [];
    const n = id === "garden" ? 0 : id === "post" ? 1 : shapes[id].length - 1;
    for (let i = 0; i < n; ++i) {
      const o = Object.assign([0, 0, shapes[id][i][2]], { landmark: id });
      colliders[id].push(o);
      obstacles.push(o);
    }
  }

  function isOriginal(id) {
    const p = sites[id],
      d = defaults[id];
    return p.x === d.x && p.z === d.z && !p.turn;
  }

  function soil(site, side, front) {
    const p = local(site, side, front);
    return ground(p.x, p.z);
  }
  const porchLift = soil(defaults.house, 0, 0) - soil(defaults.house, 0, 5.95);

  // The cutaway reveals the entire floor, even the side facing uphill.
  // Rest the plinth above the highest part of the footprint so meadow
  // never shows through the floorboards. Only recomputed on world edits.
  function towerFloor() {
    const b = beaconSite;
    const front = b.point(b.doorRadius + 0.16);
    let h = ground(front.x, front.z);
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        if (i * i + j * j <= 5) h = max(h, ground(b.x + i, b.z + j));
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      h = max(h, ground(b.x + 2.17 * cos(a), b.z + 2.17 * sin(a)));
    }
    return h;
  }

  function apply(objects = {}) {
    let moved = false;
    const oldYaw = beaconSite.yaw;
    for (const id of Object.keys(defaults)) {
      const current = sites[id],
        next = objects[id] || defaults[id];
      if (
        current.x !== next.x ||
        current.z !== next.z ||
        current.turn !== next.turn
      )
        moved = true;
      current.x = next.x;
      current.z = next.z;
      current.turn = next.turn;
      for (let i = 0; i < colliders[id].length; i++) {
        const [u, v] = shapes[id][i],
          p = local(current, u, v);
        colliders[id][i][0] = p.x;
        colliders[id][i][1] = p.z;
      }
    }
    const { house, garden, lighthouse: tower } = sites;
    const yard = local(house, 0, 4.6);
    Object.assign(porch, local(house, 0, 7.25), { turn: house.turn });
    // Set the bottom step into the soil at the threshold. On gentle slopes
    // the stone plinth takes up the difference at the back of the house.
    const y = soil(house, 0, 5.95) + (isOriginal("house") ? porchLift : 0.225);
    cottageShell.position.set(house.x, y, house.z);
    cottageShell.rotation.y = (house.turn * PI) / 2;
    beaconSite.x = tower.x;
    beaconSite.z = tower.z;
    beaconSite.yaw = originalBeaconSite.yaw + (tower.turn * PI) / 2;
    beaconSite.y = towerFloor() - beaconSite.plinth;
    towerShell.position.set(tower.x, beaconSite.floor, tower.z);
    towerShell.rotation.y = (tower.turn * PI) / 2;
    waterMat.uniforms.toLamp.value.set(tower.x, tower.z);
    buildingShade.value[0].set(house.x, house.z);
    buildingShade.value[1].set(yard.x, yard.z);
    buildingShade.value[2].set(tower.x, tower.z);
    // Let the shallow flower bed follow the soil on both local axes.
    const pitch = Math.atan2(
      soil(garden, 0, -0.55) - soil(garden, 0, 0.55),
      1.1,
    );
    const roll = Math.atan2(
      soil(garden, 0.95, 0) - soil(garden, -0.95, 0),
      1.9,
    );
    gardenRotation.setFromEuler(
      new T.Euler(pitch, (garden.turn * PI) / 2, roll, "YXZ"),
    );
    if (moved) life.relocateLandmarks(beaconSite.yaw - oldYaw);
    return moved;
  }
  apply();

  // Share the baked buffers, using only the far mesh for each LOD in
  // an edit preview. Never clone the animated lighthouse beam.
  const previews = {};
  function preview(id) {
    if (!previews[id]) {
      const root = (previews[id] = new T.Group());
      if (id === "post" || id === "garden") {
        const model = makeKeepsake(id === "post" ? "post" : "patch");
        model.root.scale.setScalar(scale[id]);
        root.add(model.root);
      } else {
        const model = id === "house" ? cottageShell : towerShell;
        root.scale.copy(model.scale);
        function copy(source, target) {
          const children = source.isLOD
            ? [source.levels.at(-1).object]
            : source.children;
          for (const obj of children) {
            if (obj === sweepLight) continue;
            const part = obj.isMesh ? obj.clone(false) : new T.Group();
            part.position.copy(obj.position);
            part.quaternion.copy(obj.quaternion);
            part.scale.copy(obj.scale);
            part.visible = true;
            part.castShadow = part.receiveShadow = false;
            target.add(part);
            copy(obj, part);
          }
        }
        copy(model, root);
      }
    }
    return previews[id].clone();
  }
  return {
    defaults,
    sites,
    scale,
    porch,
    post: sites.post,
    garden: sites.garden,
    gardenRotation,
    local,
    footprint,
    preview,
    apply,
    isOriginal,
  };
})();
