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
  if (entrance.hidden && !$("dialog").open) {
    keys.add(e.code);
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
const stickVelocity = vec(),
  pointers = new Map();
let steering = null;
const touchScreen =
  navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches;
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
  if (move.lengthSq()) move.setLength(down("ShiftLeft") ? runSpeed : walkSpeed);
  else move.copy(stickVelocity);
  return move.applyAxisAngle(up, yaw);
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
canvas.onpointerdown = (e) => {
  if (entrance.hidden && !$("dialog").open && pointers.size < 2) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  }
};
canvas.onpointermove = (e) => {
  const last = pointers.get(e.pointerId);
  if (!last) return;
  pointers.set(e.pointerId, e);
  if (pointers.size === 2) {
    const [a, b] = pointers.values();
    const fixed = a === e ? b : a;
    const span = (p) =>
      max(12, hypot(fixed.clientX - p.clientX, fixed.clientY - p.clientY));
    zoom = clamp((zoom * span(last)) / span(e), view.closest, view.farthest);
  } else {
    const sensitivity =
      e.pointerType === "touch" ? clamp(4 / innerWidth, 0.006, 0.011) : 0.006;
    yaw -= (e.clientX - last.clientX) * sensitivity;
    pitch = clamp(pitch + (e.clientY - last.clientY) * 0.005, -0.24, 1.12);
  }
};
canvas.onpointerup =
  canvas.onpointercancel =
  canvas.onlostpointercapture =
    (e) => pointers.delete(e.pointerId);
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
  keys.clear();
  pointers.clear();
  releaseStick();
}
window.addEventListener("blur", resetInput);
window.addEventListener("resize", resetInput);
document.addEventListener("visibilitychange", resetInput);
