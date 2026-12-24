const keys = new Set(),
  entrance = $("#entrance"),
  canvas = renderer.domElement;
let hintsTimer;
function showHints() {
  document.body.classList.remove("walking");
  clearTimeout(hintsTimer);
  hintsTimer = setTimeout(() => {
    document.body.classList.add("walking");
    hintsTimer = null;
  }, 6000);
}
onkeydown = (e) => {
  if (entrance.hidden && !valleyEditor.active && !$("dialog[open]")) {
    if (e.defaultPrevented) return;
    if (life.pose === "dance") {
      if (
        e.code === "Escape" ||
        (e.code === "KeyE" && life.context?.id !== "pair")
      ) {
        e.preventDefault();
        if (!e.repeat) life.stop();
        return;
      }
      if (/^Digit[1-5]$/.test(e.code)) {
        if (!e.repeat) life.danceStep(Number(e.code.slice(-1)) - 1);
        return;
      }
    }
    if (!e.repeat && e.code === "KeyB") {
      activities.main();
      return;
    }
    if (!e.repeat && e.code === "KeyE") {
      activities.hideActions();
      life.use();
      return;
    }
    keys.add(e.code);
    if (
      e.code === "Space" &&
      !$("#hop").hidden &&
      (!e.target.closest?.("button:focus-visible") || e.target.id === "hop")
    ) {
      e.preventDefault();
      if (!e.repeat) swimming.jump();
    }
    if (e.code === "KeyH" && !e.repeat) {
      clearTimeout(hintsTimer);
      hintsTimer = null;
      document.body.classList.toggle("walking");
    }
  }
};
onkeyup = (e) => keys.delete(e.code);
const down = (k) => (keys.has(k) ? 1 : 0);
const stick = $("#stick"),
  thumb = $("#thumb");
const keyDirection = vec(),
  stickVelocity = vec(),
  pointers = new Map();
let steering = null,
  followTime = 0,
  movementYaw;
if (touchScreen) document.body.classList.add("touch");
else
  window.addEventListener(
    "touchstart",
    () => document.body.classList.add("touch"),
    { once: true, passive: true },
  );

function walkingVelocity() {
  const move = vec(
    down("KeyD") - down("KeyA"),
    0,
    down("KeyS") - down("KeyW") + down("ArrowDown") - down("ArrowUp"),
  );
  // A new key direction or thumb push starts relative to the current view.
  // Keep that reference while held so the following camera can't steer us
  // into a circle. Changes in stick angle still steer within the same push.
  if (!move.equals(keyDirection)) {
    keyDirection.copy(move);
    movementYaw = undefined;
  }
  if (move.lengthSq()) move.setLength(down("ShiftLeft") ? runSpeed : walkSpeed);
  else move.copy(stickVelocity);
  if (!move.lengthSq()) {
    movementYaw = undefined;
    return move;
  }
  if (life.mode === "tower") return move;
  if (!life.room && !life.mode && saunaSite.inside(me.root.position))
    movementYaw = PI;
  movementYaw ??= yaw;
  return move.applyAxisAngle(up, movementYaw);
}

// A manual turn steers both the view and the held direction. Give the
// player time to look around before the camera starts following again.
const lookPause = 0.9;
function turnView(delta) {
  if (life.room) return;
  yaw += delta;
  if (movementYaw !== undefined) movementYaw += delta;
  followTime = -lookPause;
}

// Only the first finger on the flower steers. Keep its capture even
// outside the ring so a long push can run without rotating the camera.
function steer(e) {
  if (e.pointerId !== steering?.id) return;
  const dx = e.clientX - steering.x,
    dz = e.clientY - steering.y;
  const distance = hypot(dx, dz);
  const reach = distance / steering.radius;
  const travel = 0.59 / max(1, reach);
  thumb.style.transform =
    "translate(" + dx * travel + "px," + dz * travel + "px)";
  // Ignore a resting thumb, give walking a generous band, then accelerate.
  const speed =
    walkSpeed * clamp((reach - 0.11) / 0.41, 0, 1) +
    (runSpeed - walkSpeed) * smooth((reach - 0.7) / 0.34);
  stickVelocity.set(dx, 0, dz).setLength(speed);
  if (!speed && !keyDirection.lengthSq()) movementYaw = undefined;
  stick.classList.toggle("running", speed > walkSpeed);
}
stick.onpointerdown = (e) => {
  if (steering || e.button !== 0 || $("dialog").open) return;
  const bounds = stick.getBoundingClientRect();
  steering = {
    id: e.pointerId,
    x: bounds.left + bounds.width / 2,
    y: bounds.top + bounds.height / 2,
    radius: bounds.width / 2,
  };
  stick.setPointerCapture(e.pointerId);
  stick.classList.add("active");
  steer(e);
};
stick.onpointermove = steer;
function releaseStick() {
  steering = null;
  if (!keyDirection.lengthSq()) movementYaw = undefined;
  stickVelocity.set(0, 0, 0);
  thumb.style.transform = "";
  stick.classList.remove("active", "running");
}
stick.onpointerup =
  stick.onpointercancel =
  stick.onlostpointercapture =
    (e) => {
      if (e.pointerId === steering?.id) releaseStick();
    };

// Count only fingers on the scenery for pinch zoom. One thumb can
// steer while a second finger independently turns the camera.
let tapStart;
canvas.onpointerdown = (e) => {
  if (
    entrance.hidden &&
    !valleyEditor.active &&
    !$("dialog[open]") &&
    pointers.size < 2
  ) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    tapStart = pointers.size === 1 ? e : null;
  }
};
canvas.onpointermove = (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  if (
    tapStart &&
    hypot(tapStart.clientX - e.clientX, tapStart.clientY - e.clientY) > 9
  )
    tapStart = null;
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) {
    const [a, b] = pointers.values();
    const fixed = a === e ? b : a;
    const span = (p) =>
      max(12, hypot(fixed.clientX - p.clientX, fixed.clientY - p.clientY));
    zoom = clamp((zoom * span(last)) / span(e), view.closest, view.farthest);
  } else {
    const sensitivity =
      e.pointerType === "touch"
        ? clamp(4 / viewport.width, 0.006, 0.011)
        : 0.006;
    turnView((last.clientX - e.clientX) * sensitivity);
    pitch = clamp(pitch + (e.clientY - last.clientY) * 0.005, -0.24, 1.12);
  }
};
canvas.onpointerup = (e) => {
  if (
    tapStart?.pointerId === e.pointerId &&
    e.button === 0 &&
    hypot(tapStart.clientX - e.clientX, tapStart.clientY - e.clientY) <= 9
  ) {
    if (!life.mode && !life.room) swimming.tap(e);
    else if (life.room === "lounge" && !arranger.active) {
      if (!tableGames.tap(e)) piano.tap(e);
    } else if (life.room === "attic" && !arranger.active)
      activities.tapAlbum(e);
  }
  tapStart = null;
  pointers.delete(e.pointerId);
};
canvas.onpointercancel = canvas.onlostpointercapture = (e) =>
  pointers.delete(e.pointerId);
canvas.onwheel = (e) =>
  (zoom = clamp(
    zoom * Math.exp(e.deltaY * 0.0012),
    view.closest,
    view.farthest,
  ));
canvas.oncontextmenu = stick.oncontextmenu = (e) => e.preventDefault();
// Keep a quick flick from consuming the next tap on a room button.
for (const surface of [stick, canvas])
  surface.addEventListener("touchstart", (e) => e.preventDefault(), {
    passive: false,
  });

function resetInput() {
  tapStart = null;
  keys.clear();
  pointers.clear();
  keyDirection.set(0, 0, 0);
  followTime = 0;
  releaseStick();
}
window.addEventListener("blur", resetInput);
window.addEventListener("resize", resetInput);
document.addEventListener("visibilitychange", resetInput);
