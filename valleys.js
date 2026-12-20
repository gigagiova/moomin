// Optional hosted lobby. The downloaded game and quick rooms still use plain
// PeerJS. Quick room codes and live camera and microphone streams stay off this API.
const valleyHome = (() => {
  if (!document.documentElement.hasAttribute("data-valleys")) return null;
  const $ = (id) => document.getElementById(id);
  const entry = $("entry"),
    home = $("valley-home"),
    list = $("v-list"),
    media = $("with-media"),
    dialog = $("v-sheet"),
    input = $("v-value"),
    form = $("v-form");
  const keyName = "moomin-space.valley-key";
  const hex = (n) =>
    Array.from(crypto.getRandomValues(new Uint8Array(n)), (x) =>
      x.toString(16).padStart(2, "0"),
    ).join("");
  const profile = () =>
    !!($("username").value.trim() && entry.elements.character.value);
  const handle = () => $("username").value.trim().replace(/^@+/, "").trim();
  let privateKey,
    ready = false,
    mode = "profile",
    pendingLink,
    current,
    version = 0,
    rendered;
  let publicKey,
    subscriptionChecked = false,
    sheetNumber = 0,
    submission,
    syncing = null;
  const rooms = new Map();
  function device() {
    if (!privateKey) {
      try {
        let key = localStorage.getItem(keyName);
        if (!/^[a-f0-9]{64}$/.test(key)) {
          key = hex(32);
          localStorage.setItem(keyName, key);
        }
        privateKey = key;
      } catch {
        throw new Error(
          "Allow storage on this device to save your valleys. Quick rooms still work.",
        );
      }
    }
    return privateKey;
  }
  async function api(action, payload = {}) {
    const keepalive = action === "release";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch("./api/valley/" + action, {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        keepalive,
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, key: device() }),
      });
      const result = await response.json();
      if (!response.ok)
        throw Object.assign(new Error(result.error || "Please try again."), {
          status: response.status,
        });
      return result;
    } catch (error) {
      if (error.status || error.message.startsWith("Allow storage"))
        throw error;
      throw new Error(
        "Couldn’t reach your valleys. Check your connection and try again.",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
  function message(text = "", retry = false) {
    $("v-message").textContent = text;
    $("v-message").hidden = !text;
    $("v-retry").hidden = !retry;
  }
  function sheet({
    title,
    detail,
    label = "",
    value = "",
    submit,
    cancel = "Cancel",
    action,
    readOnly = false,
    danger = false,
  }) {
    sheetNumber++;
    $("v-title").textContent = title;
    $("v-detail").textContent = detail;
    $("v-label").textContent = label;
    $("v-field").hidden = !label;
    input.readOnly = readOnly;
    input.value = value;
    input.maxLength = label === "Valley name" ? 36 : 512;
    $("v-submit").textContent = submit;
    $("v-submit").disabled = !action;
    $("v-submit").classList.toggle("danger", danger);
    $("v-cancel").textContent = cancel;
    $("v-error").hidden = true;
    submission = action;
    if (!dialog.open) dialog.showModal();
    if (label && !readOnly) {
      input.focus();
      input.select();
    } else $("v-cancel").focus();
    return sheetNumber;
  }
  $("v-cancel").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    sheetNumber++;
    input.value = "";
    submission = null;
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!submission || $("v-submit").disabled) return;
    const ticket = sheetNumber;
    $("v-submit").disabled = true;
    try {
      await submission(input.value.trim());
      if (ticket === sheetNumber) dialog.close();
    } catch (e) {
      if (ticket !== sheetNumber) return;
      $("v-error").textContent = e.message;
      $("v-error").hidden = false;
    } finally {
      if (ticket === sheetNumber) $("v-submit").disabled = false;
    }
  };
  function profileScreen(quick) {
    mode = quick ? "quick" : "profile";
    $("code").closest("label").hidden = !quick;
    if (!quick) $("code").value = "";
    home.hidden = true;
    entry.hidden = false;
    $("issue").hidden = true;
    $("v-back").hidden = !quick;
    $("action").textContent = ready
      ? quick
        ? "Enter room"
        : "Your valleys"
      : "Growing wildflowers…";
    $("v-back").textContent = "Your valleys";
    $("forget").textContent = "Clear username";
    $("v-invited").hidden = !pendingLink;
    $("entrance").scrollTop = 0;
  }
  function showHome(note = "") {
    if (!profile()) {
      profileScreen(false);
      return;
    }
    mode = "home";
    entry.hidden = true;
    home.hidden = false;
    $("v-profile").querySelector("img").src =
      "art/" + entry.elements.character.value + ".webp";
    $("v-profile").querySelector("span").textContent = "@" + handle();
    $("v-camera").hidden = !media.checked;
    $("v-install").hidden = $("install").hidden;
    $("entrance").scrollTop = 0;
    message(note);
    if (!rendered) list.textContent = "Finding your valleys…";
    refresh();
    if (pendingLink) {
      const token = pendingLink;
      pendingLink = null;
      accept(token);
    }
  }
  $("v-install").onclick = () => $("install").click();
  new MutationObserver(
    () => ($("v-install").hidden = $("install").hidden),
  ).observe($("install"), { attributes: true, attributeFilter: ["hidden"] });
  $("v-profile").onclick = () => profileScreen(false);
  $("v-room").onclick = () => profileScreen(true);
  $("v-back").onclick = () => {
    $("code").value = "";
    profileScreen(false);
    if (profile() && ready) entry.requestSubmit();
  };
  $("v-retry").onclick = () => {
    message();
    refresh();
  };
  function render(rows) {
    const snapshot = JSON.stringify(rows);
    if (rendered === snapshot) return;
    rendered = snapshot;
    rooms.clear();
    list.replaceChildren();
    $("v-notifications").hidden = !rows.length;
    home.classList.toggle("has-valleys", !!rows.length);
    $("v-create").classList.toggle("primary", !rows.length);
    $("v-create").textContent = rows.length
      ? "+ New valley"
      : "Create a valley";
    if (!rows.length) {
      list.innerHTML =
        '<div class="v-new"><div class="v-art"></div><p>Make a private place to meet, or use an invite from a friend.</p></div>';
      return;
    }
    for (const room of rows) {
      rooms.set(room.id, room);
      const el = document.createElement("article");
      el.className = "v-card";
      el.innerHTML = `<div class="v-art"></div><h3 dir="auto"></h3><p></p>
        <button class="primary" type="button"></button>
        <button class="v-invite" type="button"><svg class="icon" viewBox="0 0 24 24"><use href="#copy-icon"/></svg>Invite</button>
        <button class="v-manage" type="button"><svg class="icon" viewBox="0 0 24 24" stroke-width="4"><path d="M5 12h.1m6.9 0h.1m6.9 0h.1"/></svg></button>`;
      el.querySelector("h3").textContent = room.title;
      const status = el.querySelector("p");
      status.classList.toggle("v-active", !!room.active);
      status.textContent = room.active
        ? "@" + room.active + " is here"
        : room.members === 1
          ? "Just you so far · Invite a friend"
          : room.members + " members · All quiet";
      const go = el.querySelector(".primary");
      go.textContent = !ready
        ? "Growing wildflowers…"
        : room.active
          ? "Join @" + room.active
          : "Enter valley";
      go.disabled = !ready;
      go.onclick = () => begin(room);
      const share = el.querySelector(".v-invite");
      share.hidden = !room.owner;
      share.onclick = () => invite(room);
      const manage = el.querySelector(".v-manage");
      manage.setAttribute("aria-label", "Manage " + room.title);
      manage.onclick = () => manageRoom(room);
      list.append(el);
    }
  }
  async function refresh() {
    if (mode !== "home" || current || document.hidden) return;
    const seq = ++version;
    try {
      const result = await api("list");
      if (seq !== version || mode !== "home" || current) return;
      if (!$("v-retry").hidden) message();
      publicKey = result.publicKey;
      if (!result.valleys.length) subscriptionChecked = false;
      else if (!result.enabled && subscriptionChecked)
        subscriptionChecked = false;
      else if (
        !subscriptionChecked &&
        window.Notification?.permission === "granted"
      ) {
        syncAlerts();
      } else if (
        result.enabled &&
        window.Notification?.permission === "denied"
      ) {
        api("unsubscribe").catch(() => {});
      }
      render(result.valleys);
      consumeTap();
    } catch (e) {
      if (seq !== version || mode !== "home" || current) return;
      if (!rendered) list.textContent = "";
      message(e.message, true);
    }
  }
  setInterval(() => {
    if (rooms.size) refresh();
  }, 15000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refresh();
      if (current?.hosting) renew(current);
    }
  });
  async function mutation(action, payload) {
    if (action === "create" && !payload.title)
      throw new Error("Give your valley a name.");
    const permission = action === "remove" ? null : askOnFirstVisit();
    await api(action, payload);
    if (permission)
      permission.then((allowed) => {
        if (allowed) syncAlerts();
      });
    message();
    await refresh();
    $("entrance").scrollTop = 0;
  }
  $("v-create").onclick = () =>
    sheet({
      title: "A new valley",
      detail:
        "Invite friends once. When you enter an empty valley, they’ll get an alert.",
      label: "Valley name",
      value: "Our little valley",
      submit: "Create valley",
      action: (title) => mutation("create", { title }),
    });
  function tokenFrom(url) {
    const raw = url.split("#valley=").pop();
    if (!/^[a-f0-9]{64}$/.test(raw))
      throw new Error("Paste your full valley invitation.");
    return raw;
  }
  function accept(token = "") {
    sheet({
      title: "Join a valley",
      detail:
        "Friends can get an alert when you enter. On iPhone, use this invite in the Home Screen app.",
      label: token ? "" : "Invite link",
      submit: "Join valley",
      action: (value) =>
        mutation("accept", { invite: token || tokenFrom(value) }),
    });
  }
  $("v-paste").onclick = () => accept();
  async function invite(room) {
    const title = "Invite a friend";
    const ticket = sheet({
      title,
      detail: "Making a private link…",
      submit: "Copy invite",
    });
    try {
      const { invite } = await api("invite", { id: room.id });
      if (!dialog.open || ticket !== sheetNumber) return;
      const url = location.origin + location.pathname + "#valley=" + invite;
      sheet({
        title,
        detail:
          "Share privately. This link works once for 24 hours. On iPhone, paste it into “Use an invite” in the Home Screen app.",
        label: "One-time invite",
        value: url,
        readOnly: true,
        submit: "Copy invite",
        action: async () => {
          try {
            await navigator.clipboard.writeText(url);
          } catch {
            input.focus();
            input.select();
            throw new Error("Copy the selected link to share it.");
          }
          $("v-submit").textContent = "Copied!";
          if (current) notify("Invite copied");
          else message("Invite copied. Send it privately to your friend.");
        },
      });
    } catch (e) {
      if (ticket !== sheetNumber) return;
      $("v-detail").textContent = e.message;
      $("v-submit").disabled = true;
    }
  }
  function manageRoom(room) {
    sheet({
      title: room.title,
      detail:
        (room.members === 1 ? "1 member" : room.members + " members") +
        ". " +
        (room.owner
          ? "Deleting this valley removes it for everyone and cancels all invitations."
          : "If you leave, you’ll need a new invite to come back."),
      submit: room.owner ? "Delete for everyone" : "Leave valley",
      danger: true,
      action: () => mutation("remove", { id: room.id }),
    });
  }

  // Trigger the OS prompt directly in the first Create or Join gesture.
  // Never gate a walk on a device permission, or prompt on a passive launch.
  function askOnFirstVisit() {
    try {
      if (
        !("Notification" in window) ||
        !("PushManager" in window) ||
        !navigator.serviceWorker
      )
        return;
      if (
        Notification.permission !== "default" ||
        localStorage.getItem("moomin-space.alert-prompt")
      )
        return;
      const decision = Notification.requestPermission();
      localStorage.setItem("moomin-space.alert-prompt", "shown");
      return decision.then(
        (answer) => answer === "granted",
        () => false,
      );
    } catch {
      return;
    }
  }
  function syncAlerts(force = false) {
    if (syncing) return syncing;
    if (subscriptionChecked && !force) return Promise.resolve();
    syncing = registerAlerts()
      .catch((error) => {
        if (force) throw error;
        message(
          "Alerts need attention. Tap Notifications to check this device.",
        );
      })
      .finally(() => {
        syncing = null;
      });
    return syncing;
  }
  async function registerAlerts() {
    if (!publicKey || !navigator.serviceWorker)
      throw new Error(
        "The notification service isn’t available. Reopen the app and try again.",
      );
    let timeout;
    try {
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => {
          timeout = setTimeout(
            () =>
              reject(
                new Error("The app is still installing. Close and reopen it."),
              ),
            8000,
          );
        }),
      ]);
      if (!reg.pushManager)
        throw new Error(
          "Open Moomin space from the Home Screen to set up alerts.",
        );
      let sub = await reg.pushManager.getSubscription();
      const bytes = atob(publicKey.replace(/-/g, "+").replace(/_/g, "/") + "=");
      const applicationServerKey = Uint8Array.from(bytes, (c) =>
        c.charCodeAt(0),
      );
      if (
        sub?.options?.applicationServerKey &&
        new Uint8Array(sub.options.applicationServerKey).some(
          (b, i) => b !== applicationServerKey[i],
        )
      ) {
        await sub.unsubscribe();
        sub = null;
      }
      if (!sub)
        sub = await reg.pushManager.subscribe({
          applicationServerKey,
          userVisibleOnly: true,
        });
      await api("subscribe", { subscription: sub.toJSON() });
      subscriptionChecked = true;
      return sub;
    } finally {
      clearTimeout(timeout);
    }
  }
  let pendingTest;
  navigator.serviceWorker?.addEventListener("message", (event) => {
    if (
      event.data?.kind !== "test-received" ||
      !pendingTest ||
      pendingTest.id !== event.data.testId ||
      pendingTest.sheet !== sheetNumber ||
      !dialog.open
    )
      return;
    pendingTest = null;
    sheet({
      title: "Test received",
      detail:
        "This device received the alert. If you didn’t see a banner, check Notification Center and Focus settings.",
      submit: "Done",
      cancel: "Close",
      action: () => {},
    });
  });
  $("v-notifications").onclick = () => {
    const available =
      "Notification" in window &&
      "PushManager" in window &&
      !!navigator.serviceWorker;
    const permission = available ? Notification.permission : "unsupported";
    const blocked = permission === "denied",
      unsupported = permission === "unsupported";
    const detail = unsupported
      ? "On iPhone, add this game to the Home Screen from Safari on iOS 16.4 or newer. Open the installed icon to get alerts."
      : blocked
        ? "This device has blocked notifications. Allow Moomin space in Settings under Notifications, then return to test."
        : permission === "default"
          ? "Allow notifications on this phone to hear when a friend starts a walk. Your phone will ask for permission."
          : "Permission is on. You get an alert when a friend starts a new walk. This test goes only to your device.";
    sheet({
      title: "Notifications",
      detail,
      submit:
        unsupported || blocked
          ? "Got it"
          : permission === "default"
            ? "Allow and test"
            : "Test this device",
      cancel: "Close",
      action: async () => {
        if (unsupported || blocked) return;
        if (
          Notification.permission !== "granted" &&
          (await Notification.requestPermission()) !== "granted"
        ) {
          throw new Error(
            "No permission yet. Check notifications in your device settings.",
          );
        }
        const ticket = sheetNumber;
        const sub = await syncAlerts(true);
        if (ticket !== sheetNumber || !dialog.open) return;
        const testId = hex(16);
        pendingTest = { id: testId, sheet: ticket };
        let { result } = await api("test-alert", { testId });
        if (result === "expired" && sub) {
          await sub.unsubscribe();
          subscriptionChecked = false;
          await syncAlerts(true);
          if (ticket !== sheetNumber || !dialog.open) return;
          result = (await api("test-alert", { testId })).result;
        }
        if (result !== "accepted")
          throw new Error(
            "The test could not reach your phone (" +
              result +
              "). Please try again.",
          );
        if (ticket !== sheetNumber || !dialog.open) return;
        pendingTest.sheet = sheet({
          title: "Test sent",
          detail:
            "Your push service accepted the alert. Waiting for this device to confirm delivery. You can close this window at any time.",
          submit: "Done",
          cancel: "Close",
          action: () => {},
        });
        setTimeout(() => {
          if (
            pendingTest?.id === testId &&
            pendingTest.sheet === sheetNumber &&
            dialog.open
          )
            $("v-detail").textContent =
              "Your push service accepted the test. This device hasn’t confirmed it yet. Check Notification Center, then reopen the Home Screen app and test again if needed.";
        }, 15000);
      },
    });
  };

  $("v-save-invite").onclick = async () => {
    if (!pendingLink) return;
    const url = location.origin + location.pathname + "#valley=" + pendingLink;
    try {
      await navigator.clipboard.writeText(url);
      $("v-save-invite").textContent = "Copied!";
    } catch {
      prompt("Copy your invite to use in the installed app", url);
    }
  };
  function inspectLink() {
    if ($("entrance").hidden) return;
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.has("room")) {
      pendingLink = null;
      profileScreen(true);
      return;
    }
    const link = params.get("valley");
    if (link) {
      history.replaceState(null, "", location.pathname);
      pendingLink = link;
    }
    if (profile()) showHome();
    else profileScreen(false);
  }
  // An external URL can open an invite, never join an active walk. Only the
  // service worker writes an intent after a genuine system notification tap.
  let readingTap = false;
  async function consumeTap() {
    if (!ready || current || readingTap || mode !== "home") return;
    readingTap = true;
    try {
      const cache = await caches.open("valley-taps");
      const response = await cache.match("./arrival");
      if (!response || !(await cache.delete("./arrival"))) return;
      const intent = await response.json();
      const room = rooms.get(intent.id);
      if (
        !room ||
        current ||
        Date.now() - intent.time > 90000 ||
        dialog.open ||
        mode !== "home"
      )
        return;
      begin(room, intent.visit);
    } catch {
      /* Notification taps are optional in storage-restricted browsers. */
    } finally {
      readingTap = false;
    }
  }
  navigator.serviceWorker?.addEventListener("message", (event) => {
    if (event.data !== "valley-arrival") return;
    if (!$("entrance").hidden && profile()) showHome();
    else if ($("entrance").hidden)
      notify("Leave this walk to join your friend.");
  });
  window.addEventListener("hashchange", inspectLink);
  if (!profile()) media.checked = false;
  inspectLink();

  function begin(room, visit) {
    if (current || !ready || !profile() || $("entrance").hidden) return;
    if (!visit)
      askOnFirstVisit()?.then((allowed) => {
        if (allowed) syncAlerts();
      });
    current = {
      ...room,
      visit,
      localPeer: hex(16),
      hosting: false,
      fromPush: !!visit,
    };
    message();
    startWalk(handle(), "", current);
  }
  async function connectWalk(walk, username) {
    const row = await api("enter", {
      id: walk.id,
      visit: walk.visit,
      peer: walk.localPeer,
      username,
    });
    Object.assign(walk, row);
    if (current !== walk) {
      release(walk);
      return false;
    }
    if (walk.hosting) {
      walk.lastRenewed = Date.now();
      walk.timer = setInterval(() => renew(walk), 16000);
    }
    return true;
  }
  async function renew(walk) {
    if (walk.renewing || current !== walk) return;
    walk.renewing = true;
    try {
      await api("renew", { id: walk.id, visit: walk.visit });
      walk.lastRenewed = Date.now();
    } catch (e) {
      if (
        current === walk &&
        (e.status === 410 || Date.now() - walk.lastRenewed > 52000)
      )
        end("You lost the connection. Enter the valley again.");
    } finally {
      walk.renewing = false;
    }
  }
  function release(walk) {
    clearInterval(walk.timer);
    if (walk.hosting && walk.visit)
      api("release", { id: walk.id, visit: walk.visit })
        .then(refresh)
        .catch(() => {});
  }
  return {
    inside(action, payload = {}) {
      if (!current)
        return Promise.reject(new Error("Enter a shared valley to save this."));
      return api(action, { ...payload, id: current.id });
    },
    connectWalk,
    invite,
    ready() {
      ready = true;
      if (mode === "home") {
        if (rendered) {
          rendered = null;
          render([...rooms.values()]);
          consumeTap();
        } else refresh();
      } else
        $("action").textContent =
          mode === "quick" ? "Enter room" : "Your valleys";
    },
    saveProfile() {
      if (mode === "quick") return false;
      showHome();
      return true;
    },
    finish(note) {
      const old = current;
      current = null;
      if (old) release(old);
      if (mode === "home" || mode === "quick") {
        showHome(note);
        return true;
      }
      return false;
    },
  };
})();
