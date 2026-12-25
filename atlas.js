// Coastlines drawn in the same half-metre coordinates as the terrain.
// A curve describes a shore, not a zone. Boats and feet use one elevation
// field, including the river, the moorings and every player-dug canal.
const atlas = (() => {
  // prettier-ignore
  const shores=[
    // West country. The river divides this long peninsula at the theatre
    // and orchard bridges. A deep inlet cuts back towards the observatory.
    [[-135,13],[-141,-4],[-131,-10],[-134,-24],[-128,-39],[-118,-40],
     [-121,-54],[-107,-62],[-111,-72],[-95,-80],[-81,-76],[-89,-92],
     [-75,-101],[-69,-110],[-52,-111],[-51,-99],[-65,-91],[-57,-86],
     [-42,-83],[-34,-71],[-41,-62],[-30,-53],[-31,-44],[-22,-36],
     [-24,-21],[-31,-20],[-36,-9],[-30,6],[-37,18],[-34,28],
     [-45,33],[-60,28],[-65,16],[-61,2],[-65,-10],[-60,-21],[-72,-30],
     [-82,-23],[-78,-12],[-82,-3],[-76,8],[-82,18],[-75,24],
     [-91,31],[-110,24],[-122,31],[-128,26],[-122,17]],
    // Home down to the water meadows. Follow the fjord up to the north woods.
    [[-20,-17],[-13,-30],[-18,-38],[-10,-44],[-22,-55],[-17,-69],
     [-9,-74],[2,-68],[15,-73],[23,-65],[16,-50],[9,-44],[12,-37],
     [20,-40],[26,-34],[22,-23],[20,-17],[29,-17],[34,-29],[39,-27],
     [37,-17],[38,-10],[34,-6],[23,-8],[20,1],[25,14],[22,32],[17,39],
     [10,35],[-2,40],[-8,32],[-22,31],[-21,22],[-27,15],[-21,7],[-23,-1],[-29,-8],[-27,-15]],
    // Northern uplands, with the old windmill and a crescent harbour.
    [[-41,-117],[-30,-131],[-18,-128],[-6,-137],[17,-139],[25,-128],
     [40,-133],[63,-122],[67,-107],[52,-101],[60,-91],[51,-80],[37,-83],
     [23,-92],[14,-82],[1,-82],[-16,-78],[-28,-86],[-38,-88],[-42,-99],[-28,-111]],
    // Beacon cape. The low point faces the original swimming approach.
    [[29,-60],[32,-67],[28,-75],[35,-78],[48,-73],[54,-65],[56,-55],
     [51,-53],[47,-48],[37,-49],[32,-52]],
    // Pine sound. An inlet curls around the wheelhouse and the lookout ridge.
    [[47.5,-17],[53,-27],[48,-36],[55,-43],[68,-41],[65,-56],
     [59,-67],[66,-87],[74,-86],[75,-106],[84,-106],[95,-96],[98,-83],
     [89,-70],[100,-64],[98,-53],[108,-46],[106,-32],[98,-29],
     [82,-37],[78,-29],[70,-32],[64,-25],[66,-16],[56,-8],[48,-10]],
    // East orchard. A narrow, sheltered cove runs up behind the cider stall.
    [[68,-18],[78,-24],[98,-19],[112,-32],[112,-51],[123,-56],
     [135,-35],[127,-25],[139,-18],[142,-6],[128,2],[135,15],[122,25],
     [116,40],[100,39],[94,29],[102,23],[104,10],[94,9],[83,18],
     [73,18],[64,9],[60,8],[66,-1],[73,-5]],
    // Bluebell Harbour reaches the honey fields around the west side of
    // the lagoon. Leave a sea lane all the way from Apple to Sunflower.
    [[31,18],[34,11],[43,10],[51,6],[59,13],[55,19],[70,23],
     [68,28],[53,26],[47,32],[39,28],[34,36],[37,47],[45,45],[57,39],
     [70,44],[73,50],[78,48],[83,39],[95,52],[113,49],[119,59],[111,75],[96,74],[92,63],
     [86,76],[74,78],[64,67],[56,80],[62,91],[76,93],[77,104],
     [68,114],[53,106],[40,119],[28,111],[34,96],[26,80],[32,69],
     [23,56],[26,48],[24,40],[30,31]],
    // The snow country behind the pavilion, with its own inland lake.
    [[-25,57],[-21,47],[-4,46],[8,43],[17,55],[12,64],[2,62],
     [0,74],[17,76],[25,90],[20,104],[28,121],[21,137],[8,137],
     [-1,142],[-19,136],[-17,125],[-38,117],[-50,122],[-59,112],
     [-47,100],[-30,105],[-25,89],[-13,78],[-21,70]],
    // Saffron coast, the herb garden and a hooked western sand spit.
    [[-125,43],[-112,40],[-105,49],[-100,39],[-87,42],[-74,37],
     [-66,41],[-54,38],[-46,44],[-38,43],[-34,51],[-29,62],[-37,77],
     [-30,85],[-36,94],[-52,90],[-64,100],[-77,109],[-92,92],[-82,75],
     [-96,71],[-99,83],[-111,77],[-117,66],[-107,57],[-122,54]]
  ];
  // Trails start behind each jetty. Their distance field drives both the
  // sandy track in the shader and the planting along its edges.
  // prettier-ignore
  const trails=[
    [[42,10],[42,16],[44,20],[39,23],[34,30],[31,39],[33,51],[42,53],[44,47]],
    [[43,19],[49,16],[54,13]],
    [[43,53],[52,55],[56,50],[67,51],[78,60],[84,57],[92,54],[106,62]],
    [[50,54],[44,66],[47,76],[41,89],[48,99],[58,101],[66,97]],
    [[55,-10],[55,-14],[59,-19],[56,-31],[62,-36],[73,-39],[80,-47],[76,-56],[84,-61],[82,-78],[89,-90]],
    [[78,-44],[90,-43],[98,-38]],
    [[76,17],[76,12],[80,9],[84,2],[92,-3],[107,2],[114,12],[111,24],[103,32]],
    [[88,0],[86,-11],[96,-14],[112,-16],[117,-28],[120,-41]],
    [[13,-90],[24,-103],[37,-105],[49,-93],[51,-87]],
    [[0,-96],[-13,-98],[-21,-108],[-30,-120]],
    [[11,97],[13,112],[6,118],[0,115],[-12,118],[-22,109],[-40,111]],
    [[-54,59],[-60,68],[-77,65],[-83,57],[-89,49]],
    [[-77,-53],[-92,-47],[-104,-42],[-118,-34],[-125,-19],[-127,4]],
    [[-53,-55],[-63,-70],[-75,-77],[-73,-91],[-63,-99]],
    [[37,-53],[33,-51],[32,-47],[34,-44],[37,-47]],
    [[79,10],[88,13],[92,20],[98,22],[105,28]],
    [[109,7],[118,5],[126,2],[125,-9],[116,-14]],
    [[53,52],[60,47],[62,39],[55,36],[51,41],[50,47]],
    [[64,52],[69,61],[77,65],[85,62],[94,65],[99,72],[95,80],[88,76],[85,65]],
    [[-11,49],[-12,61],[-8,71],[-16,78],[-20,86],[-18,101],[-13,110]],
    [[-61,68],[-61,76],[-68,85],[-79,89],[-89,83],[-102,86],[-95,77],[-91,64],[-86,53]],
    [[-90,-49],[-83,-58],[-93,-68],[-92,-81],[-93,-87]],
    [[-128,10],[-116,14],[-118,24],[-109,28],[-99,19],[-93,11]],
    [[-15,-99],[-8,-116],[3,-126],[14,-125],[24,-118],[29,-106]],
    [[-42,-101],[-39,-111],[-31,-118],[-24,-118]],
    [[17,32],[17,39],[12,35]],
    [[21,-12],[26,-12],[30,-10],[31,-14],[31,-19],[33,-24]]
  ];
  function trace(points, closed, step, visit) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, z]) => vec(x, 0, z)),
      closed,
    );
    curve.arcLengthDivisions = points.length * 32;
    const length = curve.getLength(),
      n = Math.ceil(length / step),
      p = vec();
    for (let i = 0; i <= n; i++) {
      curve.getPointAt(i / n, p);
      visit(p.x, p.z, i);
    }
  }
  let paths, width, origin, scale;
  function distance(x, z) {
    const i = Math.round((x - origin) * scale),
      j = Math.round((z - origin) * scale);
    return paths[i + j * width] * 0.05;
  }
  function shape(land, old, w, h, x0, z0, step) {
    width = w + 1;
    origin = x0;
    scale = 1 / step;
    paths = new Uint8Array(land.length).fill(255);
    const dist = new Float32Array(land.length).fill(30);
    const inside = new Uint8Array(land.length);
    // Rasterise splines at half-grid resolution. Only the shoreline uses
    // a signed distance transform, with a single forward and reverse pass.
    for (const loop of shores) {
      let a, b;
      trace(loop, true, 0.26, (x, z, i) => {
        const u = (x - x0) / step,
          v = (z - z0) / step;
        if (i && Math.ceil(b) !== Math.ceil(v)) {
          const j = Math.ceil(min(b, v));
          const n = Math.ceil(a + ((u - a) * (j - b)) / (v - b));
          inside[j * width + n] ^= 1;
        }
        a = u;
        b = v;
        for (let l = Math.floor(v); l <= Math.ceil(v); l++)
          for (let m = Math.floor(u); m <= Math.ceil(u); m++) {
            const k = l * width + m;
            dist[k] = min(dist[k], step * hypot(l - v, m - u));
          }
      });
    }
    for (const d of [1, -1]) {
      const dz = d * width;
      for (let j = 1; j < h; j++) {
        let k = (d === 1 ? j : h - j) * width + (d === 1 ? 1 : w - 1);
        for (let i = 1; i < w; i++, k += d) {
          dist[k] = min(
            dist[k],
            min(dist[k - d], dist[k - dz]) + step,
            min(dist[k - dz - 1], dist[k - dz + 1]) + step * Math.SQRT2,
          );
        }
      }
    }
    for (const line of trails)
      trace(line, false, 0.32, (x, z) => {
        const u = (x - x0) / step,
          v = (z - z0) / step;
        for (let j = Math.round(v) - 9; j <= v + 9; j++)
          for (let i = Math.round(u) - 9; i <= u + 9; i++) {
            const k = i + j * width;
            paths[k] = min(
              paths[k],
              Math.round(step * 20 * hypot(i - u, j - v)),
            );
          }
      });
    let wet = 1;
    const field = new Float32Array(land.length);
    for (let k = 0; k < field.length; k++) {
      const x = x0 + (k % width) * step,
        z = z0 + Math.floor(k / width) * step;
      wet ^= inside[k];
      const edge = dist[k] * (wet ? -1 : 1);
      const tide =
        0.51 * sin(0.84 * x + 0.53 * z) +
        0.27 * sin(1.34 * x - 0.79 * z) +
        0.15 * cos(1.93 * z + 0.44 * x) +
        0.7 * cos(0.35 * z - 0.4 * x);
      const height = (edge + tide) * 0.136;
      const fold =
        2.35 +
        1.06 * sin(0.121 * x + 0.039 * z) +
        0.59 * cos(0.143 * z - 0.06 * x) +
        0.45 * sin(0.25 * x + 0.12 * z);
      let y = min(height, fold, 0.136 * (144 - hypot(x, z)));
      if (x < 24) {
        // Soften the transition out of the old sea cliff. Keep the
        // valley's bridges, river, lawns and lily pond at their exact heights.
        const inlet =
          smooth((x - 17) / 7) * smooth((-z - 6) / 5) * smooth((z + 23) / 7);
        const upland = smooth((x - 14) / 9) * smooth((-z - 83) / 9);
        y += (min(y, land[k]) - y) * (1 - max(inlet, upland));
        // Let the river flow on through the southern and western bridges.
        if (abs(z) < 8 && abs(across(x, z)) < 3.6) y = land[k];
      }
      if (x >= 23 && hypot(x - 40, z + 59) < 14) {
        const d = hypot(x - 40, z + 59);
        y = land[k] + (max(land[k], y) - land[k]) * smooth((d - 5) / 6);
      }
      if (
        abs(x) < 17 &&
        z > 91 &&
        z < 126 &&
        (icePond.covers(x, z, 2.1) || saunaSite.covers(x, z, 1.3))
      )
        y = land[k];
      if (abs(x - 12) < 5 && abs(z - 28.5) < 5) y = land[k];
      // Room for a hull to round the tip of Home landing. The two
      // neighbouring slopes would otherwise meet in the middle of the cove.
      if (x > 23 && x < 34 && z < -12 && z > -38)
        y = min(y, 0.136 * (hypot(x - 28.6, z - clamp(z, -30, -20)) - 2.8));
      // Keep the original sea-level approaches and the narrow docking shelves.
      if (coast.pier(x, z, 1.2)) y = old[k];
      field[k] = max(-1.22, y);
    }
    // Preserve the gentle old building plots and the entire winter tarn.
    for (const [x, z, r, y] of [
      [-24.8, -11.8, 1, 0.25],
      [35, -13, 2.4, 0.48],
      [34, -19, 1.82, 0.34],
      [35, -24, 1.8, 0.365],
      [51, -18, 2.4, 0.455],
      [-32, -32, 9, 0.88],
      [-76, -58, 7, 0.82],
      [-97, -34, 5, 0.64],
      [-2, -58, 6, 0.68],
      [4, -91, 6, 0.82],
      [-51, 57, 6, 1],
      [42, 20, 5, 0.62],
      [79, 4, 8, 0.74],
      [81, -40, 8, 1],
      [43, 56, 6, 0.8],
      [48, -86, 5, 0.61],
      [icePond.x, icePond.z, 11.8, icePond.y],
      [saunaSite.x, saunaSite.z, 5.8, saunaSite.y],
    ]) {
      const winter = z > 90;
      for (
        let j = Math.ceil((z - z0) / step - 55);
        j <= (z - z0) / step + 55;
        j++
      )
        for (
          let i = Math.ceil((x - x0) / step - 55);
          i <= (x - x0) / step + 55;
          i++
        ) {
          const k = j * width + i,
            fall =
              0.139 * max(0, hypot(x0 + i * step - x, z0 + j * step - z) - r);
          field[k] = winter
            ? max(field[k], min(land[k], y - fall))
            : clamp(field[k], y - fall, y + fall);
        }
    }
    return field;
  }
  // Feather the new spits into the existing relief. Their maximum grade is
  // below the half-grid limit on both axes, including the scalloped margins.
  function extend(field, skip = []) {
    worldPlan.headlands.forEach(([a, b, r], index) => {
      if (skip.includes(index)) return;
      const n = r + 11;
      for (
        let j = Math.ceil((b - n - origin) * scale);
        j <= (b + n - origin) * scale;
        j++
      )
        for (
          let i = Math.ceil((a - n - origin) * scale);
          i <= (a + n - origin) * scale;
          i++
        ) {
          const x = origin + i / scale,
            z = origin + j / scale;
          const d = hypot(x - a, z - b);
          if (d > n) continue;
          const rim =
            0.47 * sin(0.66 * x + 0.41 * z) +
            0.27 * cos(0.82 * z - 0.44 * x) +
            0.58 * sin(0.38 * x - 0.23 * z);
          const height = 0.108 * (r - d + rim * smooth(d / r));
          const k = i + j * width;
          if (!coast.pier(x, z, 1.3))
            field[k] = max(field[k], min(height, 0.117 * (144 - hypot(x, z))));
        }
    });
    return smoothGrades(field, width - 1, width - 1, 1 / scale);
  }
  // Reserve only the actual footprints. The same records keep trunks
  // out of doorways, and give older gardens priority over new scenery.
  // prettier-ignore
  const lots={
    rose:[35,-11,2.46], blue:[34,-17,2.56], yellow:[35,-23,2.26],
    mill:[51,-18,3.05], press:[79,5,2.3], honey:[52,51,2.1],
    basket:[83,-45,1.5], snow:[-16,112,2.55],
    tent:[-89,53,2.4], kiln:[108,6,2.4], stall:[47,18,2.2],
    tea:[41,94,2.4], picnic:[-115,-35,2.1], pier:[35,-6.5,1.4]
  };
  const plots = Object.values(lots);
  for (const plot of plots) plot.active = true;
  function covers(x, z, r = 0) {
    for (const plot of plots)
      if (
        plot.active &&
        abs(plot[0] - x) < plot[2] + r &&
        (plot[0] - x) ** 2 + (plot[1] - z) ** 2 < (plot[2] + r) ** 2
      )
        return true;
    return false;
  }
  // Only previous boards can need this mask. Build it on a valley change,
  // then placement checks cost one lookup even in a heavily edited garden.
  let saved,
    sitesOnChart = [];
  function retained(x, z) {
    return (
      !!saved && saved[Math.round(x) + 160 + (Math.round(z) + 160) * 320] === 1
    );
  }
  function protect(sites) {
    sitesOnChart = sites;
    saved = sites.length ? new Uint8Array(320 * 320) : null;
    for (const code of sites) {
      const x = (code & 255) - 128,
        z = ((code >> 8) & 255) - 128;
      const r = (code >> 16) & 15;
      const n = r > 6 ? r : 3;
      for (let j = -n; j <= n; j++)
        for (let i = -n; i <= n; i++)
          if (i * i + j * j <= n * n)
            saved[x + i + 160 + (z + j + 160) * 320] = 1;
    }
    for (const plot of plots) {
      const [x, z, r] = plot;
      const active = !sites.some(
        (code) =>
          (x - (code & 255) + 128) ** 2 + (z - ((code >> 8) & 255) + 128) ** 2 <
          (r + ((code >> 16) & 15) + 1) ** 2,
      );
      if (active === plot.active) continue;
      plot.active = active;
      if (plot.shell) plot.shell.visible = active;
      for (const entry of plot.blocks || []) {
        const i = lowObstacles.indexOf(entry);
        if (!active && i !== -1) lowObstacles.splice(i, 1);
        if (active && i === -1) lowObstacles.push(entry);
      }
    }
  }
  return {
    shape,
    extend,
    distance,
    trace,
    trails,
    lots,
    covers,
    protect,
    retained,
    get foundations() {
      return sitesOnChart;
    },
  };
})();
