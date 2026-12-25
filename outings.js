// Named destinations and small wayside discoveries share coordinates with
// the editable ground. They don't own land, loads or a separate save.
const outings = (() => {
  const labels = {
    honeycomb: "Gather honey",
    clay: "Dig clay",
    snow: "Roll snow",
    apples: "Pick apples",
    silk: "Wind ribbon",
    blooms: "Pick blooms",
    shells: "Find shells",
    wood: "Gather wood",
    berries: "Pick berries",
  };
  // Each cottage offers a local activity and the ingredients to try it.
  // prettier-ignore
  const stops = [
    ["press","Apple press","🍎",["apples"],["cider","pie"],"Shake down some apples. Two make a jug of fresh juice."],
    ["honey","Honey garden","🍯",["honeycomb","blooms"],["taper","pie"],"Leave the bees a few flowers. Take honey home for a pie."],
    ["kiln","Potter’s cottage","🏺",["clay"],["bluepot","pinkpot"],"Try petals for a blue glaze or crushed berries for rose."],
    ["basket","Cloud meadow","🎈",["silk"],["kite"],"Launch a balloon over Pine Sound. Steer with the walking controls."],
    ["tent","The kite makers","🪁",["silk","wood"],["kite"],"Tie a ribbon tail to a driftwood frame. Run with your kite on the beach."],
    ["snow","Winter cabin","⛄",["snow","wood"],["snowfriend"],"Roll two snowballs and gather a twig for a snow friend."],
    ["tea","Tea at the cape","🫖",["berries","blooms"],["tart","posy"],"Spread a picnic by the water. Bring honey for a berry tart."],
    ["mill","Windmill garden","🌾",["wood","blooms"],["loveseat"],"Build a seat for two under the sails."],
    ["pier","Sardine quay","🎣",["wood"],["supper"],"Cast from the quay. Reel in a fish when you feel a bite."],
    ["stall","Bluebell market","🧺",["apples","silk"],["posy","cider"],"Take a ribbon for a bouquet or press a jug of juice."],
    ["rose","Rose net loft","🌷",["silk","blooms"],["posy"],"Tie up a bunch of flowers for someone close."],
    ["blue","Blue net loft","🪢",["shells","silk"],["beacon","kite"],"Look for shells caught in the fishing nets."],
    ["yellow","Chandlery","🕯️",["wood","shells"],["beacon","taper"],"Build a little light for your own porch."],
    ["picnic","Explorers’ table","🧺",["berries","apples"],["tart","pie"],"Spread a picnic under the western pines."],
    ["lighthouse","Moon beach","🌙",["shells","wood"],["beacon"],"Carry a little of the lighthouse glow back to your garden."],
  ].map(([id,name,icon,items,recipes,story])=>({id,name,icon,items,recipes,story,major:true}));

  // Curated clearings, coves and overlooks, including the paths between
  // distant destinations. A wet or occupied stop yields to the players.
  // prettier-ignore
  const walks = [
    ["The garden path", "blooms", 17,-6, 23,-12, 21,26, -8,28, 12,33],
    ["The orchard wall","apples", 74,12, 83,7, 86,-6, 94,-4, 115,11, 104,27, 119,-22],
    ["Moon beach","shells", 38,-48, 34,-54, 41,-43, 48,-64, 81,14, 113,31, 24,-14, 30,18],
    ["The beachcombers’ trail","wood", 63,-35, 54,-32, 90,-44, 80,-57, 78,-73, 83,-94, 95,-61, 110,18, 123,-30, 103,-15],
    ["The ribbon trail","silk", 70,-38, 67,-48, 75,-89, 84,-63, 18,-99, 34,-102, -107,62, -116,50, -69,65],
    ["Sunflower terraces","honeycomb", 49,49, 56,40, 63,46, 70,56, 83,61, 98,66, 107,57, 91,75, 38,52],
    ["The honey path","blooms", 34,30, 38,25, 45,62, 55,73, 48,83, 55,99, 68,102, 87,73, 70,69],
    ["Blackberry hollow","berries", 46,98, 36,105, 50,73, 92,53, 117,-8, -23,23, -8,47, -64,80, -86,64, -108,-57],
    ["The potter’s trail","clay", 120,4, 106,13, 95,20, 125,-12, 116,-38, 86,-16, 97,1, -56,-60, -74,-53, -127,-23],
    ["Winter woods","snow", -16,90, -26,105, -36,111, -46,113, -6,119, 8,127, 15,118, 2,93, -20,126],
    ["The ice road","wood", -13,53, -10,69, -17,81, -20,98, -32,113, -2,130, 15,85, -70,86, -91,78, -99,87],
    ["The herb trail","blooms", -47,58, -43,73, -55,81, -62,70, -75,59, -90,52, -101,50, -78,91],
    ["Starfall ridge","berries", -32,-98, -19,-106, -15,-120, 1,-111, 12,-122, 31,-117, 41,-101, 50,-91, 48,-118, -39,-109],
    ["The northern shore","shells", -7,-84, 23,-101, 37,-127, -46,-104, -63,-104, -90,-87, -101,-72, -28,20, -45,24],
    ["The west woods","wood", -41,-51, -54,-73, -71,-90, -87,-67, -93,-48, -110,-37, -125,-11, -101,15, -114,23, -90,12],
    ["Wild apple hill","apples", -87,-40, -60,-45, -112,-19, -82,-12, -48,-11, -39,-70, -58,-93, -3,-62, -14,-31],
    ["Bluebell glade","honeycomb", -42,-20, -103,-47, -86,-24, -120,13, -94,20, -66,-62, -10,-56, -11,-24],
  ];
  const spots = walks.flatMap(([name, item, ...points]) => {
    const result = [];
    for (let i = 0; i < points.length; i += 2)
      result.push({
        name,
        items: [item],
        icon: worldPlan.supplies[item][1],
        ox: points[i],
        oz: points[i + 1],
        id: item + i + "-" + name,
        recipes: [],
      });
    return result;
  });
  const all = [...stops, ...spots];
  let cacheX = Infinity,
    cacheZ = Infinity;
  const batches = new Map(),
    dummy = new T.Object3D();
  function dry(x, z) {
    return (
      ground(x, z) > 0.12 &&
      !voxels.stack(x, z) &&
      !coast.pier(x, z, 0.6) &&
      !icePond.covers(x, z, 1) &&
      !saunaSite.covers(x, z, 1) &&
      !balletSite.covers(x, z, 1) &&
      !onBridge(x, z) &&
      valid(x, z, false, 0)
    );
  }
  function free(x, z) {
    return (
      dry(x, z) &&
      lawnEdge(x, z) > 0.3 &&
      !atlas.retained(x, z) &&
      !atlas.covers(x, z, 0.56) &&
      !valleyPlots.reserved.some((p) => hypot(x - p.x, z - p.z) < p.r + 0.6) &&
      !tallAt(x, z).some(
        ([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 < (r + 0.55) ** 2,
      ) &&
      !lowAt(x, z).some(
        ([a, b, r]) => (a - x) ** 2 + (b - z) ** 2 < (r + 0.45) ** 2,
      )
    );
  }
  function refresh() {
    cacheX = Infinity;
    for (const entry of stops) {
      const site = atlas.lots[entry.id];
      const p = site ? { x: site[0], z: site[1] } : beaconSite.point(3.2);
      entry.active = !site || site.active;
      entry.x = p.x;
      entry.z = p.z;
      entry.reach = site ? site[2] + 2.65 : 4.7;
    }
    const selected = [];
    const cells = valleyPlots.state().cells;
    const vacant = (x, z) =>
      free(x, z) &&
      !cells[Math.round(x) + "," + Math.round(z)] &&
      !valleyPlots.extras.some((o) => hypot(o.site.x - x, o.site.z - z) < 2);
    for (const entry of spots) {
      const {
        ox,
        oz,
        items: [kind],
      } = entry;
      entry.active = false;
      for (let i = 0; i < 56; i++) {
        const d = 0.58 * Math.sqrt(i),
          x = ox + d * sin(2.4 * i),
          z = oz + d * cos(2.4 * i);
        if (
          !vacant(x, z) ||
          atlas.distance(x, z) < 0.97 ||
          selected.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 18)
        )
          continue;
        if (
          ![
            [-0.46, 0],
            [0.46, 0],
            [0, -0.46],
            [0, 0.46],
          ].every(([dx, dz]) => ground(x + dx, z + dz) > 0.055)
        )
          continue;
        entry.x = x;
        entry.z = z;
        entry.reach = 2.2;
        entry.active = true;
        selected.push(entry);
        const angle = (x + z) * 0.41;
        const cluster = (entry.dressing = [[kind, x, z, 0.45 * sin(angle), 1]]);
        // Plant small companion groups into the slope individually.
        const border =
          kind === "snow"
            ? "fir"
            : kind === "berries"
              ? "mushroom"
              : kind === "clay"
                ? "tulips"
                : kind === "shells"
                  ? "stepping"
                  : kind === "honeycomb"
                    ? "tulips"
                    : kind === "wood"
                      ? "mushroom"
                      : "hydrangea";
        for (let j = 0; j < 4; j++) {
          const a = angle + j * 1.76,
            u = x + sin(a) * (1.26 + 0.2 * j),
            v = z + cos(a) * (1.26 + 0.2 * j);
          if (atlas.distance(u, v) < 1 || !vacant(u, v)) continue;
          const part =
            j === 2 && cos(angle) > 0.44
              ? "lantern"
              : j === 1
                ? "tulips"
                : border;
          if (ground(u, v) > 0.18)
            cluster.push([
              part,
              u,
              v,
              a,
              part === "fir" ? 0.42 : 0.57 + 0.14 * cos(a),
            ]);
        }
        break;
      }
    }
  }
  // One instanced draw per visible design. Rebuild just the short local list
  // when walking into a new area, never a mesh or a timer for every flower.
  function move() {
    const p = valleyEditor.active ? valleyView.centre : me.root.position;
    if ((p.x - cacheX) ** 2 + (p.z - cacheZ) ** 2 < 4) return;
    cacheX = p.x;
    cacheZ = p.z;
    for (const m of batches.values()) m.count = 0;
    for (const q of spots) {
      if (!q.active) continue;
      const d = (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
      if (d > 32 ** 2) continue;
      for (const [kind, x, z, yaw, size] of q.dressing) {
        if (size < 1 && d > 18 ** 2) continue;
        let m = batches.get(kind);
        if (!m) {
          const sample = gardenArt.trailModel(kind);
          m = new T.InstancedMesh(sample.geometry, sample.material, 64);
          m.name = "Trail · " + kind;
          m.frustumCulled = false;
          m.count = 0;
          m.receiveShadow = true;
          batches.set(kind, m);
          scene.add(m);
        }
        if (m.count >= 64) continue;
        dummy.position.set(x, ground(x, z) - 0.029, z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        m.setMatrixAt(m.count++, dummy.matrix);
      }
    }
    for (const m of batches.values()) {
      m.visible = !!m.count;
      if (m.visible) m.instanceMatrix.needsUpdate = true;
    }
  }
  function near(p = me.root.position) {
    if (
      life.mode ||
      life.room ||
      p.y <= 0 ||
      me.water.swim ||
      me.water.hop ||
      me.water.pad
    )
      return;
    let best,
      d = Infinity;
    for (const site of all) {
      if (!site.active) continue;
      const r = hypot(site.x - p.x, site.z - p.z);
      if (r <= site.reach && r < d) {
        best = site;
        d = r;
      }
    }
    return best;
  }
  function visit(site) {
    if (!site.active) return notify("This clearing is in use.");
    for (let i = 0; i < 106; i++) {
      const d = site.reach * (0.88 - (0.77 * i) / 106),
        a = i * 2.4;
      const x = site.x + sin(a) * d,
        z = site.z + cos(a) * d;
      if (
        !dry(x, z) ||
        !roomToStand(x, z, 0.85) ||
        all.some(
          (q) =>
            q !== site &&
            q.active &&
            hypot(q.x - x, q.z - z) < Math.min(d, q.reach),
        )
      )
        continue;
      life.travel("", x, z);
      yaw = me.root.rotation.y = a;
      return;
    }
    notify("There’s no clear path. Try the next stop.");
  }
  function closest(item) {
    const p = me.root.position;
    return all
      .filter((s) => s.active && s.items.includes(item))
      .sort(
        (a, b) => hypot(p.x - a.x, p.z - a.z) - hypot(p.x - b.x, p.z - b.z),
      )[0];
  }
  function nearby() {
    const site = near();
    if (site)
      return {
        id: "outing",
        subject: site,
        label: site.major ? site.name : labels[site.items[0]],
      };
  }
  return { stops, spots, move, refresh, visit, near, nearby, closest, labels };
})();
