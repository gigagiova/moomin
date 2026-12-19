const panel = $("#panel"),
  statusLine = $("#status"),
  copy = $("#copy"),
  call = $("#call"),
  mine = $("#mine"),
  theirs = $("#theirs"),
  mic = $("#mic"),
  cam = $("#cam");
let peer,
  link,
  media,
  stream,
  hosting = false,
  code,
  deadline,
  ready = false,
  videoTimer;
$("#invite").onclick = () => {
  keys.clear();
  panel.showModal();
};
$("#close").onclick = () => panel.close();
$("#leave").onclick = () => location.reload();
$("#meet").onclick = () => {
  if (other) {
    for (let dx of [1.64, -1.64, 1, -1, 0.5, -0.5, 0])
      if (valid(other.x + dx, other.z)) {
        place(other.x + dx, other.z);
        break;
      }
  }
  panel.close();
};
copy.onclick = async () => {
  try {
    await navigator.clipboard.writeText(code);
    copy.textContent = "Copied!";
    setTimeout(() => (copy.textContent = "Copy · " + code), 1400);
  } catch {
    prompt("Copy your walk code", code);
  }
};
function stopVideo() {
  clearTimeout(videoTimer);
  const old = media;
  media = null;
  old?.close();
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  for (let el of [mine, theirs]) {
    el.srcObject = null;
    el.style.display = "none";
  }
  mic.hidden = cam.hidden = $("#sound").hidden = true;
  call.textContent = "Start video";
  if (link?.open) link.send({ video: false });
}
function attach(m) {
  media = m;
  videoTimer = setTimeout(() => {
    if (!theirs.srcObject) {
      stopVideo();
      notify("Video timed out. Try again.");
    }
  }, 25000);
  m.on("stream", (s) => {
    if (media !== m) return;
    clearTimeout(videoTimer);
    theirs.srcObject = s;
    theirs.style.display = "block";
    theirs.play().catch(() => ($("#sound").hidden = false));
  });
  for (let event of ["close", "error"])
    m.on(event, () => {
      if (m === media) stopVideo();
    });
}
$("#sound").onclick = async () => {
  await theirs.play();
  $("#sound").hidden = true;
};
function dial() {
  if (hosting && stream && ready && !media)
    attach(peer.call(link.peer, stream));
}
call.onclick = async () => {
  if (stream) return stopVideo();
  call.disabled = true;
  try {
    const local = await navigator.mediaDevices.getUserMedia({
      video: { width: 480, height: 360 },
      audio: { echoCancellation: true },
    });
    if (!link?.open) {
      local.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = local;
    mine.srcObject = stream;
    mine.style.display = "block";
    mic.hidden = cam.hidden = false;
    mic.textContent = "Mute";
    cam.textContent = "Camera off";
    call.textContent = "End video";
    link.send({ video: true });
    dial();
    if (!ready) notify("Waiting for your partner to start video");
  } catch {
    stopVideo();
    notify("Check camera and mic permissions. You can still walk.");
  } finally {
    call.disabled = false;
  }
};
function toggle(track, btn, on, off) {
  track.enabled = !track.enabled;
  btn.textContent = track.enabled ? on : off;
}
mic.onclick = () => toggle(stream.getAudioTracks()[0], mic, "Mute", "Unmute");
cam.onclick = () =>
  toggle(stream.getVideoTracks()[0], cam, "Camera off", "Camera on");
function end(message) {
  const old = peer;
  peer = null;
  link = null;
  ready = false;
  stopVideo();
  old?.destroy();
  clearTimeout(deadline);
  other = null;
  partner.root.visible = false;
  call.hidden = true;
  sendState = () => {};
  $("#setup").hidden = false;
  $("#room").hidden = true;
  $("#label").textContent = "Walk together";
  $("#time").hidden = false;
  if (!panel.open) panel.showModal();
  $("dialog > small").textContent =
    message + " You can create a new walk or try joining again.";
}
function connect(c) {
  link = c;
  c.on("error", () => {
    if (c === link) end("Connection failed.");
  });
  c.on("close", () => {
    if (c === link) end("Your partner disconnected.");
  });
  c.on("open", () => {
    if (link !== c) return c.close();
    clearTimeout(deadline);
    panel.close();
    notify("Together in Clover Bay");
    $("#label").textContent = "Together";
    $("#meet").hidden = call.hidden = false;
    copy.hidden = true;
    statusLine.textContent = "Your partner is here.";
    $("#time").hidden = !hosting;
    let lastSent = -1000;
    sendState = (now, p, r, s) => {
      if (c.open && now - lastSent >= 50) {
        lastSent = now;
        c.send({ x: p.x, z: p.z, r, s, time: cycle() });
      }
    };
  });
  c.on("data", (d) => {
    if (c !== link || !d) return;
    if (typeof d.video === "boolean") {
      ready = d.video;
      if (ready) {
        if (!stream) notify("Your partner is ready. Click Start video.");
        dial();
      } else if (media || stream) stopVideo();
      return;
    }
    if (
      ![d.x, d.z, d.r, d.s, d.time].every(Number.isFinite) ||
      abs(d.x) > 40 ||
      abs(d.z) > 40
    )
      return;
    if (!hosting) offset = d.time * 1800 - 370 - (Date.now() - start) / 1000;
    if (!other) {
      partner.root.visible = true;
      partner.root.position.set(d.x, floor(d.x, d.z), d.z);
    }
    other = d;
    if (!hosting && !c.placed) {
      c.placed = true;
      $("#meet").click();
    }
  });
}
function choose(mamma) {
  $("#mamma").setAttribute("aria-pressed", mamma);
  $("#pappa").setAttribute("aria-pressed", !mamma);
  $("#role").textContent =
    "Your partner will be " + (mamma ? "Moominpappa." : "Moominmamma.");
  if (me !== (mamma ? mammaModel : pappaModel)) {
    let p = me.root.position.clone();
    [me, partner] = [partner, me];
    partner.root.visible = false;
    me.root.visible = true;
    me.root.position.copy(p);
  }
}
$("#mamma").onclick = () => choose(true);
$("#pappa").onclick = () => choose(false);
function openWalk(id) {
  hosting = !id;
  if (id) choose(parseInt(id[0], 16) >= 8);
  code =
    id ||
    Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  if (!id)
    code =
      ((parseInt(code[0], 16) % 8) + (me === mammaModel ? 0 : 8)).toString(16) +
      code.slice(1);
  $("#setup").hidden = true;
  $("#room").hidden = false;
  $("#meet").hidden = copy.hidden = true;
  statusLine.textContent = "Connecting…";
  const local = new Peer("clover-" + (id ? crypto.randomUUID() : code), {
    secure: true,
  });
  peer = local;
  deadline = setTimeout(
    () => end("Could not connect. Check the code and network."),
    30000,
  );
  local.on("open", () => {
    if (peer !== local) return;
    if (id) connect(local.connect("clover-" + id, { reliable: true }));
    else {
      clearTimeout(deadline);
      statusLine.textContent =
        "Waiting for your partner. Share this code privately, then close this window to walk.";
      copy.textContent = "Copy · " + code;
      copy.hidden = false;
      $("#label").textContent = "Invite code";
    }
  });
  local.on("connection", (c) => {
    if (peer !== local || !hosting || link) {
      c.on("open", () => c.close());
      return;
    }
    connect(c);
  });
  local.on("call", (m) => {
    if (
      peer === local &&
      !hosting &&
      link?.open &&
      m.peer === link.peer &&
      stream &&
      !media
    ) {
      attach(m);
      m.answer(stream);
    } else m.close();
  });
  local.on("error", (e) => {
    if (peer === local && !link?.open)
      end(
        e.type === "peer-unavailable"
          ? "Walk not found."
          : "PeerJS is unavailable.",
      );
  });
  local.on("disconnected", () => {
    if (peer === local && !link?.open) end("Signaling disconnected.");
  });
}
const mammaModel = me,
  pappaModel = partner;
$("#host").onclick = () => openWalk();
$("form").onsubmit = (e) => {
  e.preventDefault();
  let id = $("input").value.trim().toLowerCase();
  if (/^[a-f0-9]{20}$/.test(id)) openWalk(id);
  else
    $("dialog > small").textContent =
      "Enter the 20-character code copied by your partner.";
};
window.addEventListener("pagehide", () => {
  stopVideo();
  peer?.destroy();
});
