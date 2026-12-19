// The special entrance travels with an invitation. Ordinary rooms stay quiet.
const stillParty = matchMedia("(prefers-reduced-motion: reduce)");
const birthdayLink =
  new URLSearchParams(location.search).get("birthday")?.toLowerCase() ===
  "andrius";
const birthdayName = (name) => /^andrius(?:\s|$)/i.test(name.trim());
const partyButton = $("#celebrate"),
  greeting = $("#birthday-wish"),
  paperShower = $("#confetti");
if (birthdayLink) {
  $("legend").textContent = "Su gimtadieniu, Andriau!";
  document.title = "Su gimtadieniu, Andriau! • Moomin space";
}

let feast,
  celebrating = false,
  wishTimer,
  lastBurst = -Infinity;
function partyMode(enabled) {
  celebrating = enabled;
  partyButton.hidden = !enabled;
  if (enabled && !feast) feast = birthdayPicnic();
  if (feast) feast.root.visible = enabled;
  if (!enabled) {
    greeting.hidden = true;
    paperShower.replaceChildren();
    clearTimeout(wishTimer);
    lastBurst = -Infinity;
  }
}
function celebrate() {
  if (!celebrating || performance.now() - lastBurst < 1200) return;
  lastBurst = performance.now();
  clearTimeout(wishTimer);
  greeting.hidden = false;
  paperShower.replaceChildren();
  if (!stillParty.matches) {
    greeting.animate(
      [
        { transform: "translate(-50%, -40%) scale(.6)", opacity: 0 },
        {
          transform: "translate(-50%, 0) scale(1.09)",
          offset: 0.09,
          opacity: 1,
        },
        { transform: "translate(-50%, 0) scale(1)", offset: 0.15, opacity: 1 },
        { transform: "translate(-50%, 0) scale(1)", offset: 0.88, opacity: 1 },
        { transform: "translate(-50%, -15%) scale(.98)", opacity: 0 },
      ],
      { duration: 6700, easing: "ease-out" },
    );
    const colors = [
      "#ff658c",
      "#ffcb47",
      "#69e3bf",
      "#ff9169",
      "#c2a0ff",
      "#fffad7",
      "#66cfff",
    ];
    for (let i = 0; i < 96; i++) {
      const flake = document.createElement("i");
      flake.style.left = Math.random() * 100 + "%";
      flake.style.background = colors[i % colors.length];
      if (i % 3 === 0) flake.style.borderRadius = "50%";
      paperShower.append(flake);
      const drift = (Math.random() - 0.5) * 38;
      flake.animate(
        Array.from({ length: 9 }, (_, j) => {
          const x = (drift * j) / 8 + sin(j * 1.7 + i) * 3;
          return {
            transform:
              "translate(" +
              x +
              "vw," +
              (j * 14 - 4) +
              "vh) rotate(" +
              ((i % 2 ? 1 : -1) * j * 62 + i * 30) +
              "deg) rotateY(" +
              j * 110 +
              "deg)",
          };
        }),
        { duration: 3200 + Math.random() * 1800, delay: Math.random() * 1500 },
      );
    }
  }
  wishTimer = setTimeout(() => {
    greeting.hidden = true;
    paperShower.replaceChildren();
  }, 6700);
}
partyButton.onclick = () => {
  celebrate();
  if (link?.open) link.send({ kind: "confetti" });
};

// A scalloped strawberry shortcake and a bunch of bobbing balloons beside the path.
function birthdayPicnic() {
  const root = group(),
    candles = [],
    balloons = [];
  root.position.set(1.85, ground(1.85, 9.6), 9.6);
  const cream = 0xfff0cf,
    rose = 0xff8a94,
    berry = 0xde2946,
    gold = 0xffc258;
  const bits = [];
  function dollop(color, x, y, z, w, h, d = w, tilt = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, 0, tilt);
    dummy.updateMatrix();
    bits.push([dummy.matrix.clone(), rgb(color)]);
  }
  tube(root, 0x408773, 0, 0.4, 0, 0.29, 1.15);
  dollop(0x67baa2, 0, 0.17, 0, 0.62, 0.19);
  dollop(0x67baa2, 0, 0.85, 0, 1.04, 0.17);
  dollop(gold, 0, 0.91, 0, 1.045, 0.085);
  dollop(cream, 0, 0.975, 0, 1.02, 0.08);
  for (const [y, c, r, h] of [
    [1.23, rose, 0.83, 0.48],
    [1.23, cream, 0.84, 0.105],
    [1.68, cream, 0.55, 0.49],
    [1.72, rose, 0.556, 0.1],
  ])
    tube(root, c, 0, y, 0, r, h);
  for (const [r, y, n] of [
    [0.83, 1.47, 24],
    [0.55, 1.94, 16],
  ]) {
    dollop(cream, 0, y, 0, r + 0.04, 0.105);
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n,
        x = cos(a),
        z = sin(a);
      dollop(
        cream,
        r * 0.92 * x,
        y - 0.031,
        r * 0.92 * z,
        0.131,
        i % 2 ? 0.13 : 0.18,
      );
      if (i % 2 === 0) {
        dollop(
          berry,
          (r - 0.12) * x,
          y + 0.137,
          (r - 0.12) * z,
          0.093,
          0.119,
          0.093,
          -0.32 * x,
        );
        dollop(
          0x68a848,
          (r - 0.12) * x,
          y + 0.24,
          (r - 0.12) * z,
          0.076,
          0.033,
          0.075,
          0.22 * x,
        );
      }
    }
  }
  const sprinkles = new T.InstancedMesh(
    sphere,
    new T.MeshStandardMaterial({ roughness: 0.72 }),
    bits.length,
  );
  bits.forEach(([m, c], i) => {
    sprinkles.setMatrixAt(i, m);
    sprinkles.setColorAt(i, c);
  });
  sprinkles.castShadow = true;
  root.add(sprinkles);
  const flame = new T.MeshBasicMaterial({ color: 0xffdd71 });
  for (let i = -1; i <= 1; i++) {
    const y = 2.28 - 0.11 * abs(i);
    tube(root, [0x57caba, gold, rose][i + 1], i * 0.24, y, 0, 0.048, 0.5);
    candles.push(
      ball(root, flame, i * 0.24, y + 0.335, 0, 0.068, 0.134, 0.068),
    );
  }
  for (const [x, y, z, c] of [
    [-0.52, 3.49, -0.58, 0xff6582],
    [0.53, 3.36, -0.37, 0x53cbbd],
    [0.11, 4.19, -0.65, 0xffc448],
  ]) {
    const knot = group(root);
    knot.position.set(0.66, 0.86, -0.38);
    const dx = x - 0.66,
      dz = z + 0.38,
      dy = y - 0.86;
    const silk = new T.MeshStandardMaterial({ color: c, roughness: 0.33 });
    ball(knot, silk, dx, dy, dz, 0.43, 0.53, 0.43);
    ball(knot, silk, dx, dy - 0.53, dz, 0.063, 0.071, 0.063);
    const line = new T.CatmullRomCurve3([
      vec(),
      vec(0.12 + dx * 0.32, dy * 0.4, dz * 0.32),
      vec(dx, dy - 0.55, dz),
    ]);
    mesh(knot, new T.TubeGeometry(line, 14, 0.01, 5, false), cream, 0, 0, 0);
    balloons.push(knot);
  }
  return {
    root,
    update(t) {
      root.visible =
        me.root.position.distanceToSquared(root.position) < 65 * 65;
      if (!root.visible) return;
      if (stillParty.matches) return;
      balloons.forEach(
        (b, i) => (b.rotation.z = 0.055 * sin(t * 1.3 + i * 0.7)),
      );
      candles.forEach((s, i) => (s.scale.y = 0.126 + 0.021 * sin(t * 9 + i)));
    },
  };
}
