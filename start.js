// Only the fragment carries an invite. Keep old lobby links and shares clean.
if (location.protocol === "https:" && location.search) {
  history.replaceState(history.state, "", location.pathname + location.hash);
}

// Test the same canvas the renderer will use before loading the 3D scene.
const gameCanvas = document.createElement("canvas");
function noGraphics() {
  const form = document.querySelector("#entry");
  document.querySelector("#valley-home").hidden = true;
  form.hidden = false;
  form.classList.add("no-graphics");
  form.querySelector("fieldset").disabled = true;
  form.querySelector("legend").textContent = "Play together";
  const issue = form.querySelector("#issue");
  const button = form.querySelector("#enter");
  const action = form.querySelector("#action");
  const web = location.protocol === "https:";
  issue.hidden = false;
  issue.textContent =
    "This browser has WebGL 2 turned off. Open " +
    (web ? "the link" : "the game") +
    " in Safari, Chrome or Edge with graphics acceleration enabled.";
  button.disabled = false;
  action.textContent = web ? "Copy game link" : "Try again";
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!web) return location.reload();
    try {
      await navigator.clipboard.writeText(location.href);
      action.textContent = "Link copied";
    } catch {
      prompt("Copy the game link", location.href);
    }
  };
}
if (gameCanvas.getContext("webgl2", { alpha: true, antialias: false })) {
  // Classic scripts need to share scope when run from a downloaded file.
  for (const name of [
    "vendor/three",
    "vendor/peer",
    "world",
    "server/world-plan",
    "ground-chunks",
    "coast",
    "atlas",
    "terrain",
    "voxels",
    "weather",
    "lens",
    "puppets",
    "village",
    "landmarks",
    "meadow",
    "woods",
    "stones",
    "storybook",
    "camp",
    "teatime",
    "seaside",
    "observatory",
    "fartrails",
    "magic",
    "trail",
    "pond",
    "pavilion",
    "skating",
    "sauna",
    "harbour",
    "settlements",
    "garden",
    "bees",
    "critters",
    "sounds",
    "wildlife",
    "lilies",
    "swimming",
    "input",
    "studio",
    "adventure-props",
    "server/plan",
    "interiors",
    "garden-art",
    "outings",
    "lighthouse",
    "christmas",
    "diary",
    "scrapbook",
    "life",
    "ballet",
    "piano",
    "puzzles",
    "puzzle-art",
    "table-games",
    "activities",
    "arrange",
    "valley-plots",
    "valley-view",
    "world-edit",
    "valley-editor",
    "walk",
    "presence",
    "together",
  ]) {
    const s = document.createElement("script");
    s.async = false;
    s.src = name + ".js";
    s.onerror = () => {
      document.querySelector("#issue").hidden = false;
      document.querySelector("#issue").textContent =
        "Part of the game didn’t load. Refresh the page to try again.";
    };
    document.body.append(s);
  }
} else noGraphics();
