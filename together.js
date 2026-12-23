const panel = $("#panel"),
  statusLine = $("#status"),
  copy = $("#copy"),
  game = $("#game"),
  entry = $("#entry"),
  issue = $("#issue"),
  mammaModel = me,
  pappaModel = partner;
let peer, link, hosting, code, nickname, deadline, copyTimer, activeValley;
const webInvite = location.protocol === "https:";
const inviteLabel = webInvite ? "Copy invite link" : "Copy room code";
const roomPattern = /^[a-f0-9]{20}$/;
const hostsPapa = (id) => parseInt(id[0], 16) >= 8;

// Keep the room secret in a fragment, out of server requests and referrers.
// An invite only pre-fills the lobby. Joining always takes a user gesture.
function acceptInvite() {
  const id = new URLSearchParams(location.hash.slice(1)).get("room");
  if (!id || !roomPattern.test(id) || !webInvite) return;
  history.replaceState(null, "", location.pathname);
  if (entrance.hidden) return;
  $("#code").value = id;
  if (!entry.elements.character.value)
    $(hostsPapa(id) ? "#mamma" : "#pappa").checked = true;
  if (!$("#username").value) $("#username").focus({ preventScroll: true });
  report("");
}
window.addEventListener("hashchange", acceptInvite);
acceptInvite();

// Separate from voice controls. Muting the valley never silences a friend.
const effects = $("#effects");
try {
  effects.checked = localStorage.getItem("moomin-space.effects") !== "off";
} catch {
  // A private browsing session may have no storage.
}
effects.onchange = () => {
  valleySounds.enable(effects.checked);
  if (effects.checked) {
    resumeAudio();
    valleySounds.chime();
  } else soundState();
  try {
    localStorage.setItem(
      "moomin-space.effects",
      effects.checked ? "on" : "off",
    );
  } catch {
    // The preference still works for the current walk.
  }
};

$("#room").onclick = () => {
  resetInput();
  panel.showModal();
};
$("#close").onclick = () => panel.close();
function roomToStand(x, z, radius) {
  for (const { state } of guests.values()) {
    if (!state) continue;
    const seat = state.ride;
    if (seat) {
      const pad = pond.pads[seat.id];
      if (hypot(pad.x + seat.x - x, pad.z + seat.z - z) < radius) return false;
    } else if (hypot(state.x - x, state.z - z) < radius) return false;
  }
  return true;
}
$("#leave").onclick = () => {
  $("#code").value = "";
  end();
};

function regroup(slot = 1) {
  if (!other) return;
  const g = [...guests.values()].find((g) => g.state === other);
  if (g && life.meet(g)) return;
  const afloat = other.swim > 0.5 || !!other.ride;
  for (let i = 0; i < 64; i++) {
    const n = (slot + i - 1) % 64;
    const angle = n * 2.4,
      r = 1.04 + 0.45 * Math.sqrt(n);
    const x = other.x + r * cos(angle),
      z = other.z + r * sin(angle);
    if (
      valid(x, z, afloat) &&
      (!afloat || floor(x, z, true) === 0) &&
      roomToStand(x, z, 0.87)
    ) {
      place(x, z, afloat);
      break;
    }
  }
}
$("#meet").onclick = () => {
  regroup();
  panel.close();
};

function invitation(text, disabled = false, copied = false) {
  clearTimeout(copyTimer);
  copy.disabled = disabled;
  copy.classList.toggle("copied", copied);
  $("#copy span").textContent = text;
  copy.setAttribute("aria-label", text);
  copy.title = text;
  $("#copy use").setAttribute("href", copied ? "#tick" : "#copy-icon");
}
copy.onclick = async () => {
  if (activeValley) return valleyHome.invite(activeValley);
  if (!peer) return openRoom();
  const invite = webInvite
    ? location.origin + location.pathname + "#room=" + code
    : code;
  try {
    await navigator.clipboard.writeText(invite);
    invitation(webInvite ? "Link copied" : "Code copied", false, true);
    copyTimer = setTimeout(() => invitation(inviteLabel), 1800);
  } catch {
    prompt("Share this invitation privately", invite);
  }
};

function report(message) {
  issue.hidden = !message;
  issue.textContent = message;
}
function end(message = "") {
  const old = peer;
  if (typeof life !== "undefined") life.reset();
  activeValley = null;
  if (guests.size) $("#code").value = "";
  peer = link = null;
  connections.clear();
  for (const id of [...guests.keys()]) removeGuest(id);
  sendState = () => {};
  clearTimeout(deadline);
  clearTimeout(copyTimer);
  clearTimeout(toastTimer);
  resetPresence();
  lilies.reset();
  wildlife.reset();
  valleySounds.reset();
  old?.destroy();
  other = null;
  partner.root.visible = false;
  panel.close();
  resetInput();
  game.hidden = true;
  entrance.hidden = false;
  if (!valleyHome?.finish(message)) report(message);
}

const connections = new Map(),
  poolOfWalkers = [mammaModel, pappaModel];
let startSharingOnJoin = false;
// A connecting browser must finish its hello before receiving any room traffic.
// This keeps simultaneous joins from arriving out of order ahead of the roster.
function broadcast(message, except) {
  for (const c of connections.values())
    if (c.open && c.peer !== except && guests.has(c.peer)) c.send(message);
}
function roomLabel() {
  tableGames.updateInvites();
  const n = guests.size;
  for (const g of guests.values()) g.fitVideo();
  // Make space for the portrait and keep inviting available in the room menu.
  if (n) $("#meet").before(copy);
  else $("#sound").before(copy);
  joinVideo.hidden = !n || !!stream;
  statusLine.textContent = activeValley
    ? activeValley.title + (n ? " · " + (n + 1) + " here" : " · Just you")
    : (n ? n + 1 + " people here. " : "") + "Room code " + code;
  $("#meet").hidden = !n;
  mic.hidden = cam.hidden = !n;
}
function focusGuest() {
  let first;
  for (const g of guests.values())
    if (g.state) {
      first = g;
      break;
    }
  other = first?.state || null;
  if (first) partner = first.model;
}
function removeGuest(id) {
  const g = guests.get(id);
  if (!g) return;
  arranger.release(id);
  piano.release(id);
  tableGames.depart(id);
  guests.delete(id);
  g.destroy();
  g.model.root.visible = false;
  if (hosting) broadcast({ kind: "left", id });
  focusGuest();
  roomLabel();
  if (!guests.size) stopSharing();
}
function addGuest(info) {
  const { id, name, mamma } = info;
  if (
    typeof id !== "string" ||
    id === peer.id ||
    guests.has(id) ||
    typeof name !== "string" ||
    !name.trim()
  )
    return;
  let model = poolOfWalkers.find(
    (m) =>
      m !== me &&
      !m.root.visible &&
      m.mamma === mamma &&
      ![...guests.values()].some((g) => g.model === m),
  );
  if (!model) {
    model = walker(mamma === true);
    model.root.visible = false;
    poolOfWalkers.push(model);
  }
  let card = badge;
  if ([...guests.values()].some((g) => g.badge === badge)) {
    card = badgeTemplate.cloneNode(true);
    card.removeAttribute("id");
    card.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    badge.after(card);
  }
  const guest = Object.assign(presence(id, model, card), {
    id,
    name: name.trim().slice(0, 24),
    mamma,
    model,
    state: null,
  });
  guests.set(id, guest);
  guest.partnerName.textContent = guest.name;
  roomLabel();
  if (startSharingOnJoin) {
    startSharingOnJoin = false;
    requestMedia(true, true);
  }
  return guest;
}
function describe(id = peer.id, name = nickname, mamma = me === mammaModel) {
  return { kind: "join", id, name, mamma };
}
function onPacket(id, d) {
  const guest = guests.get(id);
  if (!guest) return;
  if (d.kind === "land") return worldEdit.receive(id, d);
  if (d.kind === "steam") {
    if (sauna.receive(guest) && hosting)
      broadcast({ kind: "steam", from: id }, id);
    return;
  }
  if (d.kind === "arrange") return arranger.receive(id, d);
  if (d.kind === "puzzle") {
    if (d.to === peer.id) return tableGames.receive(id, d);
    // Guest-to-guest duets use the star connection. The host supplies
    // the sender identity and forwards only to the intended player.
    if (hosting && d.to !== id && guests.has(d.to)) {
      const target = connections.get(d.to);
      if (target?.open) target.send({ ...d, from: id });
    }
    return;
  }
  if (d.kind === "piano") {
    if (!piano.receive(guest, d)) return;
    if (hosting)
      broadcast(
        {
          kind: "piano",
          from: id,
          note: d.note,
          down: d.down,
          velocity: d.velocity ?? 0.84,
          held: d.held ?? false,
        },
        id,
      );
    return;
  }
  if (d.kind === "household") {
    diary.incoming();
    return;
  }
  if (d.kind === "gesture") {
    life.receive(id, d);
    return;
  }
  if (d.kind === "ready") {
    guest.start();
    return;
  }
  if (d.kind === "sharing") {
    guest.remoteSharing(d);
    return;
  }
  if (
    ![d.x, d.z, d.r, d.s, d.time].every(Number.isFinite) ||
    !life.validPacket(d.h) ||
    d.x * d.x + d.z * d.z > (valleyRadius + 1) ** 2 ||
    d.s < 0 ||
    d.s > 6.01
  )
    return;
  if (d.ride && !lilies.validSeat(d.ride)) delete d.ride;
  if (d.ride) guest.lastPush = performance.now();
  if (!hosting && id === link.peer) {
    if (d.pads) lilies.receive(d.pads);
    offset = d.time * 1800 - 370 - (Date.now() - start) / 1000;
  }
  if (
    !guest.state ||
    guest.state.h?.room !== d.h?.room ||
    guest.state.h?.mode !== d.h?.mode
  ) {
    guest.model.root.visible = true;
    guest.model.root.position.set(
      d.x,
      d.h?.room || d.h?.mode
        ? d.h.y
        : floor(d.x, d.z, d.swim > 0 || !!d.ride || d.air > 0),
      d.z,
    );
    guest.model.root.rotation.y = d.r;
    if (d.h?.room || d.h?.mode) guest.model.water = swimming.make();
    else swimming.reset(guest.model);
  }
  if (guest.state?.h?.room === "lounge" && d.h?.room !== "lounge")
    piano.release(id);
  guest.dance = ballet.receive(guest.dance, d.h?.ballet);
  guest.state = d;
  focusGuest();
  if (!hosting && id === link.peer && arrivalSlot) {
    regroup(arrivalSlot);
    arrivalSlot = 0;
  }
}
let arrivalSlot = 0;
function connect(c) {
  const id = c.peer;
  if (connections.has(id)) return c.close();
  connections.set(id, c);
  if (!hosting) link = c;
  function lost() {
    if (connections.get(id) !== c) return;
    connections.delete(id);
    if (!hosting)
      return end(
        activeValley
          ? "That walk ended. Tap Enter valley to start another."
          : "The host left. Enter again to start a new room.",
      );
    removeGuest(id);
  }
  for (const event of ["close", "error"]) c.on(event, lost);
  c.on("open", () => {
    if (connections.get(id) !== c) return c.close();
    if (!hosting)
      c.send({
        ...describe(),
        kind: "hello",
        ...(activeValley && { proof: activeValley.proof.slice(0, 32) }),
      });
  });
  c.on("data", (d) => {
    if (connections.get(id) !== c || !d || typeof d !== "object") return;
    if (hosting) {
      if (d.kind === "hello") {
        // Private walk credentials travel only over the data channel. Check
        // membership before sending a roster, movement, or requesting media.
        if (
          activeValley &&
          (!activeValley.proof || d.proof !== activeValley.proof.slice(0, 32))
        )
          return c.close();
        if (guests.has(id) || typeof d.mamma !== "boolean") return;
        const roster = [
          describe(),
          ...[...guests.values()].map((g) => describe(g.id, g.name, g.mamma)),
        ];
        const g = addGuest({ ...d, id });
        if (!g) return;
        c.send({
          kind: "welcome",
          roster,
          pads: lilies.snapshot(),
          plans: arranger.snapshot(),
          ...(!activeValley &&
            diary.decor.world && { world: diary.decor.world }),
          ...(activeValley && { proof: activeValley.proof.slice(32) }),
        });
        broadcast(describe(id, g.name, g.mamma), id);
        return;
      }
      if (!guests.has(id)) return;
      if (d.kind === "ready") {
        if (d.to) {
          const recipient = connections.get(d.to);
          if (recipient?.open && guests.has(d.to))
            recipient.send({ kind: "ready", from: id });
          return;
        }
        c.send({ kind: "ready" });
        sharingControls();
      }
      onPacket(id, d);
      if (
        ["ready", "sharing", "household", "gesture", undefined].includes(d.kind)
      )
        broadcast({ ...d, from: id }, id);
    } else {
      if (d.kind === "welcome" && !guests.size && Array.isArray(d.roster)) {
        if (activeValley && d.proof !== activeValley.proof.slice(32))
          return end("Couldn’t verify this walk. Try joining again.");
        clearTimeout(deadline);
        arrivalSlot = d.roster.length;
        lilies.receive(d.pads, true);
        arranger.restore(d.plans);
        if (!activeValley && d.world) diary.importWorld(d.world);
        // Data and media use separate transports. Start calls only after
        // both ends have installed the other player's locket and audio node.
        d.roster.forEach(addGuest);
        invitation(activeValley ? "Invite" : inviteLabel);
        c.send({ kind: "ready" });
        sharingControls();
        return;
      }
      if (activeValley && !guests.size) return;
      if (d.kind === "join") {
        if (addGuest(d)) {
          c.send({ kind: "ready", to: d.id });
          sharingControls();
        }
        return;
      }
      if (d.kind === "left") return removeGuest(d.id);
      onPacket(d.from || id, d);
    }
  });
}
function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  bytes[0] = (bytes[0] & 127) | (me === pappaModel ? 128 : 0);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function unavailable(message) {
  if (activeValley) return end(message);
  if (!hosting) return end(message);
  if (guests.size) return;
  const old = peer;
  peer = null;
  clearTimeout(deadline);
  old?.destroy();
  invitation("Reconnect");
  statusLine.textContent = "Offline. Reconnect to invite your friends.";
  notify("You can still walk. Reconnect to invite your friends.");
}
function openRoom() {
  // Idle walkers only need an occasional clock and position update. Send
  // immediately on a group change, a clock jump, or coming to a stop.
  let lastSent = -1000,
    previous;
  sendState = (now, p, r, s) => {
    if (!guests.size || now - lastSent < 50) return;
    const time = cycle();
    const pads = hosting && lilies.changes();
    const ride = me.water.ride;
    if (
      !s &&
      previous &&
      !previous.s &&
      !pads &&
      !ride?.u &&
      !ride?.v &&
      previous.pad === ride?.id &&
      !previous.pushing &&
      previous.swim === me.water.swim &&
      previous.x === p.x &&
      previous.z === p.z &&
      previous.r === r &&
      previous.size === guests.size &&
      previous.version === life.version &&
      previous.y === p.y &&
      abs(previous.time - time) < 0.01 &&
      now - lastSent < 700
    )
      return;
    lastSent = now;
    previous = {
      version: life.version,
      y: p.y,
      x: p.x,
      z: p.z,
      r,
      s,
      time,
      size: guests.size,
      swim: me.water.swim,
      pad: ride?.id,
      pushing: !!(ride?.u || ride?.v),
    };
    const message = {
      x: p.x,
      z: p.z,
      r,
      s,
      time,
      ...swimming.packet(me.water),
      h: life.packet(),
    };
    if (pads) message.pads = pads;
    broadcast(message);
  };
  copy.hidden = activeValley ? !activeValley.owner : false;
  $("#meet").hidden = true;
  $("#time").hidden = !hosting;
  invitation(hosting ? "Creating room…" : "Joining room…", true);
  statusLine.textContent = hosting
    ? "Creating your room…"
    : "Joining your friends…";
  const walk = activeValley;
  const prefix = walk ? "moomin-valley-" : "moomin-space-";
  if (walk) {
    $("#time").hidden = true;
    invitation("Connecting…", true);
    statusLine.textContent = "Opening " + walk.title + "…";
  }
  const local = new Peer(
    prefix + (walk ? walk.localPeer : hosting ? code : crypto.randomUUID()),
    {
      secure: true,
    },
  );
  peer = local;
  deadline = setTimeout(
    () =>
      unavailable(
        walk
          ? "Couldn’t connect. Check your network and try entering again."
          : "Couldn’t connect. Check the code and your network.",
      ),
    25000,
  );
  local.on("open", async () => {
    if (peer !== local) return;
    if (walk) {
      try {
        if (!(await valleyHome.connectWalk(walk, nickname)) || peer !== local)
          return;
      } catch (e) {
        if (peer === local) end(e.message);
        return;
      }
      hosting = !!walk.hosting;
      $("#time").hidden = !hosting;
      roomLabel();
      if (hosting) {
        clearTimeout(deadline);
        invitation("Invite");
        return;
      }
    }
    if (hosting) {
      clearTimeout(deadline);
      invitation(inviteLabel);
      statusLine.textContent =
        "Share your invitation privately. Your room code is " + code;
    } else
      connect(
        local.connect(prefix + (walk ? walk.peer : code), {
          reliable: true,
          metadata: { character: entry.elements.character.value },
        }),
      );
  });
  local.on("connection", (c) => {
    if (peer !== local || !hosting) return c.close();
    connect(c);
  });
  local.on("call", (m) => {
    const g = guests.get(m.peer);
    if (peer !== local || !g) return m.close();
    g.receive(m);
    g.start();
  });
  local.on("error", (e) => {
    if (peer === local && !guests.size)
      unavailable(
        e.type === "peer-unavailable"
          ? walk
            ? "Your friend’s device is offline. Try again in a minute."
            : "Room not found. Check the code with your friends."
          : "The room service is unavailable. Try again.",
      );
  });
  local.on("disconnected", () => {
    if (peer === local && !guests.size)
      unavailable("Connection lost. Try again.");
  });
}

entry.oninput = () => report("");
entry.onsubmit = (e) => {
  e.preventDefault();
  const role = entry.elements.character.value;
  const handle = $("#username").value.trim().replace(/^@+/, "").trim();
  const id = $("#code").value.trim().toLowerCase();
  if (!role) return report("Choose Male or Female to pick your character.");
  if (!handle) return report("Enter a username to start.");
  if (id && !roomPattern.test(id))
    return report("Paste the 20-character code from your friends.");
  deviceProfile.save(handle);
  if (valleyHome?.saveProfile()) return;
  startWalk(handle, id, null);
};
function startWalk(handle, id, walk) {
  nickname = handle;
  activeValley = walk;
  const pappa = entry.elements.character.value === "pappa";
  hosting = !id;
  startSharingOnJoin = !walk?.fromPush && $("#with-media").checked;
  callView.reset(!!walk?.fromPush);
  me = pappa ? pappaModel : mammaModel;
  partner = pappa ? mammaModel : pappaModel;
  me.light.visible = true;
  me.root.visible = true;
  partner.root.visible = false;
  me.root.rotation.y = yaw = lift = 0;
  pitch = view.pitch;
  zoom = previousDistance = view.distance;
  framing = undefined;
  place(-0.85, 13.8);
  offset = -(Date.now() - start) / 1000;
  code = walk ? null : id || makeCode();
  $("#room-title").textContent = walk ? "Your valley" : "Your room";
  $("#leave").textContent = walk ? "Leave walk" : "Leave room";
  resetInput();
  entry.querySelector("input:focus")?.blur();
  entrance.hidden = true;
  game.hidden = false;
  restoreGameOrigin();
  resize();
  $("aside").hidden = true;
  showHints();
  try {
    setupAudio();
    valleySounds.enable(effects.checked);
    valleySounds.chime();
  } catch {
    if (!context) audioMode("auto");
    notify("Your browser couldn’t start audio.");
  }
  if (typeof life !== "undefined") life.startTrip(walk);
  openRoom();
}
window.addEventListener("pagehide", () => {
  if (entrance.hidden) end();
});
$("#action").textContent = "Enter room";
$("#enter").disabled = false;

valleyHome?.ready();
