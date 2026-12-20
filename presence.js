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
let context, stream, requesting, wakeCheck;
const guests = new Map();
const badgeTemplate = badge.cloneNode(true);
// On iPhone the default Web Audio session can follow the ringer switch.
// Use the media volume for listening and allow recording only for a call.
function audioMode(type) {
  try {
    const session = navigator.audioSession;
    if (session && session.type !== type) session.type = type;
  } catch {
    // Audio session selection is optional. Still unlock Web Audio below.
  }
}
function setupAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return notify("This browser doesn’t support game audio.");
  if (effects.checked) audioMode("playback");
  context = new Audio();
  context.onstatechange = soundState;
  resumeAudio();
}
function soundState() {
  if (!context) return;
  const listen = effects.checked || [...guests.values()].some((g) => g.source);
  const record = requesting?.audio || activeTrack("audio");
  audioMode(record ? "play-and-record" : listen ? "playback" : "auto");
  sound.hidden = !listen || context.state === "running";
}
function resumeAudio() {
  if (!context || context.state === "closed" || document.hidden) return;
  soundState();
  // WebKit can report "interrupted" after the lock screen or a phone call.
  // Keep the manual control available even if resume() never settles.
  if (context.state !== "running")
    context.resume().then(soundState, soundState);
}
sound.onclick = () => {
  resumeAudio();
  valleySounds.chime();
};
function retryAudio(event) {
  if (!sound.hidden && event.target !== sound) resumeAudio();
}
function restoreAudio() {
  clearTimeout(wakeCheck);
  if (!context || document.hidden) return;
  resumeAudio();
  // WebKit can also come back "running" with a frozen rendering clock.
  // Check once on return. Leave a healthy call and its routing untouched.
  const current = context;
  const time = current.currentTime;
  wakeCheck = setTimeout(() => {
    if (
      context !== current ||
      document.hidden ||
      current.state !== "running" ||
      current.currentTime !== time
    )
      return;
    current.suspend().then(() => {
      if (context === current) resumeAudio();
    }, soundState);
  }, 400);
}
// A joystick drag may never generate a click. Its touchend still counts
// as a user gesture in Safari.
window.addEventListener("touchend", retryAudio, { passive: true });
window.addEventListener("keydown", retryAudio);
document.addEventListener("visibilitychange", restoreAudio);
window.addEventListener("pageshow", restoreAudio);
window.addEventListener("focus", restoreAudio);

function updatePresence() {
  camera.updateMatrixWorld();
  if (context?.state === "running") {
    me.head.getWorldPosition(earPoint);
    const listener = context.listener,
      now = context.currentTime;
    listener.positionX.setTargetAtTime(earPoint.x, now, 0.035);
    listener.positionY.setTargetAtTime(earPoint.y, now, 0.035);
    listener.positionZ.setTargetAtTime(earPoint.z, now, 0.035);
    listener.forwardX.setTargetAtTime(-sin(yaw), now, 0.035);
    listener.forwardZ.setTargetAtTime(-cos(yaw), now, 0.035);
  }
  for (const g of guests.values()) if (g.state) g.update();
}
function presence(id, partner, card) {
  const badge = card,
    locket = card.querySelector(".locket"),
    theirs = card.querySelector("video"),
    partnerName = card.querySelector("bdi"),
    quiet = card.querySelector(".quiet");
  let incoming,
    outgoing,
    source,
    publishTimer,
    remoteVideo = false,
    ready = false;
  const voice = context?.createPanner();
  if (voice) {
    Object.assign(voice, {
      panningModel: "HRTF",
      distanceModel: "inverse",
      refDistance: 3,
      rolloffFactor: 0.35,
      maxDistance: 45,
    });
    voice.connect(context.destination);
  }
  function update() {
    // Listen from the local walker's head, facing along the camera's yaw.
    // Orbiting changes left and right. Zooming never changes the volume.
    if (source && context.state === "running") {
      if (partner.root.visible) partner.head.getWorldPosition(headPoint);
      else headPoint.copy(earPoint);
      const now = context.currentTime;
      voice.positionX.setTargetAtTime(headPoint.x, now, 0.035);
      voice.positionY.setTargetAtTime(headPoint.y, now, 0.035);
      voice.positionZ.setTargetAtTime(headPoint.z, now, 0.035);
    }
    const point = partner.crownAnchor
      .getWorldPosition(headPoint)
      .project(camera);
    badge.hidden =
      !partner.root.visible ||
      !partnerName.textContent ||
      abs(point.z) > 1 ||
      abs(point.x) > 1.05 ||
      point.y < -1 ||
      point.y > 1.05;
    if (badge.hidden) return;
    const x = ((1 + point.x) * viewport.width) / 2,
      y = ((1 - point.y) * viewport.height) / 2 - 5;
    const height = badge.offsetHeight;
    const headroom = y - safeArea.top;
    const scale = clamp(
      (headroom - 10) / height,
      0.57,
      guests.size > 2 ? 0.76 : 1,
    );
    const border = (badge.offsetWidth * scale) / 2 + 8;
    // When the camera gets right up against a tree or a slope there may
    // be no headroom. Move the frame beside the hat until it fits again.
    const shift =
      headroom < height * scale
        ? (x < viewport.width * 0.5 ? 1 : -1) *
          (border + viewport.height * 0.12)
        : 0;
    const left = clamp(
      x + shift,
      safeArea.left + border,
      viewport.width - safeArea.right - border,
    );
    const bottom = clamp(
      y,
      safeArea.top + height * scale + 6,
      viewport.height - safeArea.bottom,
    );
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
    quiet.hidden = d.audio === true;
    showVideo();
  }
  function clearIncoming() {
    const old = incoming;
    incoming = null;
    old?.close();
    source?.disconnect();
    source = null;
    locket.hidden = true;
    soundState();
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
          resumeAudio();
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

  function closeOutgoing() {
    clearTimeout(publishTimer);
    const old = outgoing;
    outgoing = null;
    old?.close();
  }
  // Divide a modest upload budget among video senders as friends arrive.
  // Browsers without sender parameters can keep their automatic bitrate.
  async function fitVideo() {
    const sender = outgoing?.peerConnection
      ?.getSenders()
      .find((s) => s.track?.kind === "video");
    if (!sender?.getParameters || !sender.setParameters) return;
    const params = sender.getParameters();
    if (!params.encodings?.length) return;
    const count = max(1, guests.size);
    for (const layer of params.encodings) {
      layer.maxBitrate = clamp(Math.round(1800000 / count), 90000, 650000);
      layer.maxFramerate = count > 5 ? 12 : count > 2 ? 18 : 24;
    }
    try {
      await sender.setParameters(params);
    } catch {
      // The call can end or renegotiate while its constraints are pending.
    }
  }
  function publish() {
    if (!stream || !ready) return;
    closeOutgoing();
    let call;
    function dropped() {
      if (outgoing !== call) return;
      closeOutgoing();
      if (guests.has(id))
        notify("Couldn’t send media to " + partnerName.textContent + ".");
    }
    try {
      call = peer.call(id, stream);
    } catch {
      call = null;
    }
    outgoing = call;
    if (!call) return dropped();
    const connection = call.peerConnection;
    if (connection)
      connection.addEventListener("connectionstatechange", () => {
        if (outgoing === call && connection.connectionState === "connected")
          fitVideo();
      });
    call.on("error", dropped);
    call.on("close", dropped);
    publishTimer = setTimeout(() => {
      if (!call.open) dropped();
    }, 20000);
  }

  return {
    badge,
    partnerName,
    theirs,
    locket,
    receive,
    remoteSharing,
    update,
    publish,
    fitVideo,
    closeOutgoing,
    get source() {
      return source;
    },
    get outgoing() {
      return outgoing;
    },
    voice,
    start() {
      if (!ready) {
        ready = true;
        publish();
      }
    },
    destroy() {
      clearIncoming();
      closeOutgoing();
      voice?.disconnect();
      badge.hidden = true;
      remoteSharing({});
      partnerName.textContent = "";
      theirs.onplaying = theirs.onresize = null;
      if (!badge.id) badge.remove();
    },
  };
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
  soundState();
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
  broadcast(state);
}
function stopSharing() {
  requesting = null;
  for (const g of guests.values()) g.closeOutgoing();
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  sharingControls();
}
stop.onclick = () => {
  stopSharing();
  $("#panel").close();
};
async function requestMedia(audio, video) {
  if (!guests.size || requesting) return;
  const ticket = (requesting = { audio });
  sharingControls();
  try {
    const local = await navigator.mediaDevices.getUserMedia({
      audio: audio && tracks.audio,
      video: video && tracks.video,
    });
    if (requesting !== ticket || !guests.size) {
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
    for (const g of guests.values()) g.publish();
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
      resumeAudio();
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
  clearTimeout(wakeCheck);
  stopSharing();
  if (context) {
    context.onstatechange = null;
    context.close();
  }
  audioMode("auto");
  context = null;
  sound.hidden = mic.hidden = cam.hidden = true;
}
