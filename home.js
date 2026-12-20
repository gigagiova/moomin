// The profile is local to this app installation. A room code, invite link
// or media stream must never become part of the next launch.
const deviceProfile = (() => {
  const username = document.querySelector("#username");
  const media = document.querySelector("#with-media");
  const roles = document.querySelector("#entry").elements.character;
  const forget = document.querySelector("#forget");
  const title = document.querySelector("#greeting");
  const key = "moomin-space.profile";
  function remembered(on) {
    title.textContent = on ? "Welcome back!" : "Who are you?";
    forget.hidden = !on;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (
      saved &&
      typeof saved.username === "string" &&
      saved.username.trim() &&
      ["pappa", "mamma"].includes(saved.character)
    ) {
      username.value = saved.username.slice(0, 24);
      roles.value = saved.character;
      if (saved.media === false) media.checked = false;
      remembered(true);
    }
  } catch {
    // Storage can be disabled or cleared independently of the game.
  }
  forget.onclick = () => {
    try {
      localStorage.removeItem(key);
    } catch {
      document.querySelector("#issue").textContent =
        "Your browser blocked access. Clear this site's data in browser settings.";
      document.querySelector("#issue").hidden = false;
      return;
    }
    username.value = "";
    for (const input of roles) input.checked = false;
    media.checked = false;
    remembered(false);
    username.focus();
  };
  return {
    save(handle) {
      username.value = handle;
      try {
        localStorage.setItem(
          key,
          JSON.stringify({
            username: handle,
            character: roles.value,
            media: media.checked,
          }),
        );
        remembered(true);
      } catch {
        // Keep room entry working even when storage is unavailable.
      }
    },
  };
})();

(() => {
  if (!isSecureContext || location.protocol === "file:") return;
  const install = document.querySelector("#install");
  const standalone = matchMedia("(display-mode: standalone)");
  const ios =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let prompt;
  function refresh() {
    install.hidden = standalone.matches || !!navigator.standalone;
  }
  refresh();
  standalone.addEventListener?.("change", refresh);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    prompt = event;
    refresh();
  });
  window.addEventListener("appinstalled", () => {
    prompt = null;
    install.hidden = true;
  });
  install.onclick = async () => {
    if (prompt) {
      const request = prompt;
      prompt = null;
      try {
        await request.prompt();
        return;
      } catch {
        // The browser may have expired this one-time prompt.
      }
    }
    document.querySelector("#install-steps").textContent = ios
      ? "Open this page in Safari. Tap Share, then Add to Home Screen. If you see Open as Web App, leave it on and tap Add."
      : /Android/.test(navigator.userAgent)
        ? "In Chrome, tap the three dots, then Add to Home screen. Choose Install and confirm."
        : "In Chrome or Edge, choose Install Moomin space in the address bar or browser menu. In Safari on Mac, choose File, then Add to Dock.";
    document.querySelector("#install-guide").showModal();
  };
  if ("serviceWorker" in navigator) {
    window.addEventListener(
      "load",
      () => {
        navigator.serviceWorker.register("./service-worker.js").catch(() => {
          // Web views and some private sessions don't allow service workers.
        });
      },
      { once: true },
    );
  }
})();
