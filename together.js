const panel = $("#panel"),
  statusLine = $("#status"),
  copy = $("#copy"),
  game = $("#game"),
  entry = $("#entry"),
  issue = $("#issue"),
  mammaModel = me,
  pappaModel = partner;
let peer, link, hosting, code, nickname, deadline, copyTimer;
const webInvite = location.protocol === "https:";
const inviteLabel = webInvite ? "Copy invite link" : "Copy room code";
const roomPattern = /^[a-f0-9]{20}$/;
const hostsPapa = (id) => parseInt(id[0], 16) >= 8;

// Keep the room secret in a fragment, out of server requests and referrers.
// An invite only pre-fills the lobby. Joining always takes a user gesture.
function acceptInvite() {
  const id = new URLSearchParams(location.hash.slice(1)).get("room");
  if (!id || !roomPattern.test(id) || !webInvite) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (entrance.hidden) return;
  $("#code").value = id;
  $(hostsPapa(id) ? "#mamma" : "#pappa").checked = true;
  $("#name").focus({ preventScroll: true });
  report("");
}
window.addEventListener("hashchange", acceptInvite);
acceptInvite();

$("#room").onclick = () => {
  resetInput();
  panel.showModal();
};
$("#close").onclick = () => panel.close();
$("#leave").onclick = () => {
  $("#code").value = "";
  end();
};
function regroup() {
  if (other) {
    for (const dx of [1.64, -1.64, 1, -1, 0.5, -0.5, 0]) {
      if (valid(other.x + dx, other.z)) {
        place(other.x + dx, other.z);
        break;
      }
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
  $("#copy use").setAttribute("href", copied ? "#tick" : "#copy-icon");
}
copy.onclick = async () => {
  if (!peer) return openRoom();
  const invite = webInvite
    ? location.origin +
      location.pathname +
      (celebrating ? "?birthday=Andrius" : "") +
      "#room=" +
      code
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
  if (partnerName.textContent) $("#code").value = "";
  peer = link = null;
  sendState = () => {};
  clearTimeout(deadline);
  clearTimeout(copyTimer);
  clearTimeout(toastTimer);
  partyMode(false);
  resetPresence();
  old?.destroy();
  other = null;
  partner.root.visible = false;
  panel.close();
  resetInput();
  game.hidden = true;
  entrance.hidden = false;
  report(message);
}
function connect(c) {
  link = c;
  for (const event of ["error", "close"])
    c.on(event, () => {
      if (c === link)
        end("Your partner disconnected. Enter again to start a new room.");
    });
  c.on("open", () => {
    if (link !== c) return c.close();
    c.send({ kind: "hello", name: nickname, birthday: celebrating });
  });
  c.on("data", (d) => {
    if (c !== link || !d) return;
    if (d.kind === "hello") {
      if (
        partnerName.textContent ||
        typeof d.name !== "string" ||
        !d.name.trim()
      )
        return;
      clearTimeout(deadline);
      partnerName.textContent = d.name.trim().slice(0, 24);
      if (
        celebrating ||
        d.birthday === true ||
        birthdayName(partnerName.textContent)
      ) {
        partyMode(true);
        celebrate();
      }
      statusLine.textContent = "Walking with " + partnerName.textContent;
      copy.hidden = true;
      $("#meet").hidden = mic.hidden = cam.hidden = false;
      sharingControls();
      if ($("#with-media").checked) requestMedia(true, true);
      let lastSent = -1000;
      sendState = (now, p, r, s) => {
        if (c.open && now - lastSent >= 50) {
          lastSent = now;
          c.send({ x: p.x, z: p.z, r, s, time: cycle() });
        }
      };
      return;
    }
    if (!partnerName.textContent) return;
    if (d.kind === "confetti") return celebrate();
    if (d.kind === "sharing") return remoteSharing(d);
    if (
      ![d.x, d.z, d.r, d.s, d.time].every(Number.isFinite) ||
      abs(d.x) > 40 ||
      abs(d.z) > 40 ||
      d.s < 0 ||
      d.s > 6.01
    )
      return;
    if (!hosting) offset = d.time * 1800 - 370 - (Date.now() - start) / 1000;
    const arriving = !other;
    other = d;
    if (arriving) {
      partner.root.visible = true;
      partner.root.position.set(d.x, floor(d.x, d.z), d.z);
      partner.root.rotation.y = d.r;
      if (!hosting) regroup();
    }
  });
}

// Keep one bit for the host's character so both choices are explicit
// and a guest can fix a duplicate choice before a connection is opened.
function makeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  bytes[0] = (bytes[0] & 127) | (me === pappaModel ? 128 : 0);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
function unavailable(message) {
  if (!hosting || link) return end(message);
  const old = peer;
  peer = null;
  clearTimeout(deadline);
  old?.destroy();
  invitation("Reconnect");
  statusLine.textContent = "Offline. Reconnect to invite your partner.";
  notify("You can still walk. Reconnect to invite your partner.");
}
function openRoom() {
  copy.hidden = false;
  $("#meet").hidden = true;
  $("#time").hidden = !hosting;
  invitation(hosting ? "Creating room…" : "Joining room…", true);
  statusLine.textContent = hosting
    ? "Creating your room…"
    : "Joining your partner…";
  const prefix = "moomin-space-";
  const local = new Peer(prefix + (hosting ? code : crypto.randomUUID()), {
    secure: true,
  });
  peer = local;
  deadline = setTimeout(
    () => unavailable("Couldn’t connect. Check the code and your network."),
    25000,
  );
  local.on("open", () => {
    if (peer !== local) return;
    if (hosting) {
      clearTimeout(deadline);
      invitation(inviteLabel);
      statusLine.textContent =
        "Share your invitation privately. Your room code is " + code;
    } else
      connect(
        local.connect(prefix + code, {
          reliable: true,
          metadata: { character: entry.elements.character.value },
        }),
      );
  });
  local.on("connection", (c) => {
    const allowed = me === mammaModel ? "pappa" : "mamma";
    if (
      peer !== local ||
      !hosting ||
      link ||
      c.metadata?.character !== allowed
    ) {
      c.on("open", () => c.close());
      return;
    }
    deadline = setTimeout(
      () => end("Your partner couldn’t connect. Try again."),
      25000,
    );
    connect(c);
  });
  local.on("call", (m) => {
    if (peer === local && link?.open && m.peer === link.peer) receive(m);
    else m.close();
  });
  local.on("error", (e) => {
    if (peer === local && !link?.open)
      unavailable(
        e.type === "peer-unavailable"
          ? "Room not found. Check the code with your partner."
          : "The room service is unavailable. Try again.",
      );
  });
  local.on("disconnected", () => {
    if (peer === local && !link?.open)
      unavailable("Connection lost. Try again.");
  });
}

entry.oninput = () => report("");
entry.onsubmit = (e) => {
  e.preventDefault();
  const role = entry.elements.character.value;
  nickname = $("#name").value.trim();
  const id = $("#code").value.trim().toLowerCase();
  if (!role) return report("Choose Male or Female to pick your character.");
  if (!nickname) return report("Enter your name to start.");
  if (id && !roomPattern.test(id))
    return report("Paste the 20-character code from your partner.");
  const pappa = role === "pappa";
  if (id && hostsPapa(id) === pappa)
    return report(
      pappa
        ? "Papa is already here. Choose Female to play as Mama."
        : "Mama is already here. Choose Male to play as Papa.",
    );
  hosting = !id;
  me = pappa ? pappaModel : mammaModel;
  partner = pappa ? mammaModel : pappaModel;
  me.root.visible = true;
  partner.root.visible = false;
  me.root.rotation.y = yaw = lift = 0;
  pitch = 0.115;
  zoom = previousDistance = 5.08;
  framing = undefined;
  place(-0.85, 13.8);
  offset = -(Date.now() - start) / 1000;
  code = id || makeCode();
  resetInput();
  entrance.hidden = true;
  game.hidden = false;
  $("aside").hidden = true;
  showHints();
  partyMode(birthdayLink || birthdayName(nickname));
  if (celebrating) celebrate();
  try {
    setupAudio();
  } catch {
    notify("Your browser couldn’t start spatial audio.");
  }
  openRoom();
};
window.addEventListener("pagehide", () => end());
$("#action").textContent = "Enter room";
$("#enter").disabled = false;
