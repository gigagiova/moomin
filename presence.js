// Only the incoming stream has a playback element. It stays muted so
// the remote voice reaches the speakers exclusively through the panner.
const badge = $("#badge"),
  locket = $(".locket"),
  theirs = $("#theirs"),
  partnerName = $("#partner-name"),
  sound = $("#sound"),
  mic = $("#mic"),
  cam = $("#cam"),
  stop = $("#stop");
const headPoint = vec(),
  earPoint = vec();
let context,
  voice,
  source,
  incoming,
  outgoing,
  stream,
  requesting,
  publishTimer;
let remoteVideo = false;

function setupAudio() {
  // Start during the Enter room gesture, before asynchronous signaling.
  if (!window.AudioContext || !window.PannerNode) return;
  context = new AudioContext();
  voice = new PannerNode(context, {
    panningModel: "HRTF",
    distanceModel: "inverse",
    refDistance: 3,
    rolloffFactor: 0.35,
    maxDistance: 45,
  });
  voice.connect(context.destination);
  context.onstatechange = soundState;
  context.resume().catch(soundState);
}
function soundState() {
  sound.hidden = !source || context.state === "running";
}
sound.onclick = () =>
  context
    ?.resume()
    .catch(() => notify("Allow sound for this page to hear your partner."));

function updatePresence() {
  // Listen from the local walker's head, facing along the camera's yaw.
  // Orbiting changes left and right. Zooming never changes the volume.
  if (source && context.state === "running") {
    me.head.getWorldPosition(earPoint);
    partner.head.getWorldPosition(headPoint);
    const listener = context.listener,
      now = context.currentTime;
    for (const [key, axis] of [
      ["positionX", "x"],
      ["positionY", "y"],
      ["positionZ", "z"],
    ]) {
      listener[key].setTargetAtTime(earPoint[axis], now, 0.035);
      voice[key].setTargetAtTime(headPoint[axis], now, 0.035);
    }
    listener.forwardX.setTargetAtTime(-sin(yaw), now, 0.035);
    listener.forwardZ.setTargetAtTime(-cos(yaw), now, 0.035);
  }
  camera.updateMatrixWorld();
  const point = partner.crownAnchor.getWorldPosition(headPoint).project(camera);
  badge.hidden =
    !partner.root.visible ||
    !partnerName.textContent ||
    abs(point.z) > 1 ||
    abs(point.x) > 1.05 ||
    point.y < -1 ||
    point.y > 1.05;
  if (badge.hidden) return;
  const x = ((1 + point.x) * innerWidth) / 2,
    y = ((1 - point.y) * innerHeight) / 2 - 5;
  const height = badge.offsetHeight;
  const scale = clamp((y - 10) / height, 0.57, 1);
  const border = (badge.offsetWidth * scale) / 2 + 8;
  // When the camera gets right up against a tree or a slope there may
  // be no headroom. Move the frame beside the hat until it fits again.
  const shift =
    y < height * scale
      ? (x < innerWidth * 0.5 ? 1 : -1) * (border + innerHeight * 0.12)
      : 0;
  const left = clamp(x + shift, border, innerWidth - border);
  const bottom = max(y, height * scale + 6);
  badge.style.transform =
    "translate3d(" +
    left +
    "px," +
    bottom +
    "px,0) translate(-50%,-100%) scale(" +
    scale +
    ")";
}

function showVideo() {
  locket.hidden = !(
    remoteVideo &&
    theirs.srcObject &&
    theirs.videoWidth &&
    !theirs.paused
  );
}
theirs.onplaying = showVideo;
theirs.onresize = showVideo;
function remoteSharing(d) {
  remoteVideo = d.video === true;
  $("#quiet").hidden = d.audio === true;
  showVideo();
}
function clearIncoming() {
  const old = incoming;
  incoming = null;
  old?.close();
  source?.disconnect();
  source = null;
  sound.hidden = locket.hidden = true;
  theirs.srcObject = null;
}
function receive(connection) {
  clearIncoming();
  incoming = connection;
  connection.on("stream", (remote) => {
    if (incoming !== connection || remote === theirs.srcObject) return;
    theirs.muted = true;
    theirs.srcObject = remote;
    theirs.play().catch(() => {
      if (connection === incoming) notify("Your browser paused the video.");
    });
    if (remote.getAudioTracks().length) {
      if (voice) {
        source?.disconnect();
        source = context.createMediaStreamSource(remote);
        source.connect(voice);
        soundState();
      } else notify("This browser needs Web Audio to play voices.");
    }
  });
  for (const event of ["close", "error"])
    connection.on(event, () => {
      if (incoming === connection) clearIncoming();
    });
  // Independent, one-way calls let either person keep listening even if
  // their own camera is blocked, switched off, or not connected.
  connection.answer();
}

const tracks = {
  audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 },
  video: {
    width: { ideal: 480 },
    height: { ideal: 360 },
    frameRate: { ideal: 24 },
  },
};
function activeTrack(kind) {
  return stream
    ?.getTracks()
    .find((t) => t.kind === kind && t.readyState === "live");
}
function sharingControls() {
  const state = { kind: "sharing" };
  for (const [kind, button, on, off] of [
    ["audio", mic, "Mute microphone", "Turn on microphone"],
    ["video", cam, "Turn off camera", "Turn on camera"],
  ]) {
    const enabled = !!activeTrack(kind)?.enabled;
    state[kind] = enabled;
    button.setAttribute("aria-pressed", enabled);
    button.title = enabled ? on : off;
    button.setAttribute("aria-label", button.title);
    button.disabled = !!requesting;
  }
  stop.hidden = !stream && !requesting;
  if (link?.open) link.send(state);
}
function closeOutgoing() {
  clearTimeout(publishTimer);
  const old = outgoing;
  outgoing = null;
  old?.close();
}
function stopSharing() {
  requesting = null;
  closeOutgoing();
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  sharingControls();
}
stop.onclick = () => {
  stopSharing();
  $("#panel").close();
};
function publish() {
  closeOutgoing();
  let call;
  function dropped() {
    if (outgoing !== call) return;
    stopSharing();
    notify("Sharing stopped. Use the mic or camera button to try again.");
  }
  try {
    call = peer.call(link.peer, stream);
  } catch {
    call = null;
  }
  outgoing = call;
  if (!call) return dropped();
  call.on("error", dropped);
  call.on("close", dropped);
  publishTimer = setTimeout(() => {
    if (!call.open) dropped();
  }, 20000);
}
async function requestMedia(audio, video) {
  if (!link?.open || requesting) return;
  const ticket = (requesting = {});
  sharingControls();
  try {
    const local = await navigator.mediaDevices.getUserMedia({
      audio: audio && tracks.audio,
      video: video && tracks.video,
    });
    if (requesting !== ticket || !link?.open) {
      local.getTracks().forEach((t) => t.stop());
      return;
    }
    stream ||= new MediaStream();
    for (const track of local.getTracks()) {
      stream.addTrack(track);
      track.onended = () => {
        if (!stream?.getTracks().includes(track)) return;
        stream.removeTrack(track);
        if (!stream.getTracks().length) stopSharing();
        else sharingControls();
      };
    }
    publish();
  } catch {
    if (requesting === ticket)
      notify(
        "Couldn’t open the " +
          (audio && video
            ? "camera and mic. Try either button to share."
            : audio
              ? "mic. Check microphone access."
              : "camera. Check camera access."),
      );
  } finally {
    if (requesting === ticket) {
      requesting = null;
      sharingControls();
    }
  }
}
function toggleTrack(kind) {
  const track = activeTrack(kind);
  if (!track) return requestMedia(kind === "audio", kind === "video");
  track.enabled = !track.enabled;
  if (!stream.getTracks().some((t) => t.enabled)) stopSharing();
  else sharingControls();
}
mic.onclick = () => toggleTrack("audio");
cam.onclick = () => toggleTrack("video");
function resetPresence() {
  stopSharing();
  clearIncoming();
  voice?.disconnect();
  context?.close();
  voice = context = null;
  badge.hidden = mic.hidden = cam.hidden = true;
  partnerName.textContent = "";
  remoteSharing({});
}
