# Clover Bay

A little 3D walk for Moominmamma and Moominpappa. Explore the meadow, cross the river, or follow the shore toward the lighthouse. A day lasts 30 minutes. At dusk, the fireflies and lanterns come out.

![Two walkers in the meadow](views/day.png)

[Meet the two walkers](views/front.png) · [Rest by the river](views/river.png) · [Cross the bridge](views/bridge.png) · [Visit the cottage](views/cottage.png) · [Follow the moonlit coast](views/coast.png)

## Start a walk

1. On each computer, [download the ZIP](https://github.com/gigagiova/moomin/archive/refs/heads/main.zip), extract the whole folder, and open **index.html** in a recent desktop Chrome or Edge with WebGL 2 and hardware acceleration enabled.
2. One player selects **Walk together**, chooses a character, and clicks **Create a walk**. Copy the invitation code and send it privately to your partner. You can close the dialog while waiting.
3. The second player opens **Walk together**, pastes the code into the field, and clicks **Join**. The second player gets the other character.
4. For a call, each player clicks **Start video** and allows camera and microphone access. Walking works without media permissions. Use headphones to prevent feedback.

If your browser restricts local files, run `python3 play.py` or, on Windows, `py play.py` inside the extracted folder. It opens a local address on your own computer. Each person runs their own copy. Close the terminal to stop it.

Try stopping side by side near the birches and dragging the view around to see the two walkers turn toward each other. In daylight, look for bees visiting the daisies. At night, follow the warm glow from the bridge up to the cottage.

## Controls

| Action | Control |
|---|---|
| Walk | WASD or up/down |
| Run | Hold left Shift while walking |
| Turn the camera | Drag or use left/right arrows |
| Zoom | Mouse wheel |
| Show or hide the control hints | H |
| Jump ahead 15 minutes | Sun or moon button (host) |
| Regroup | Together → Find my partner |
| End the session | Together → Leave walk or close the tab |

![Lanterns after dark](views/night.png)

## Connection and privacy

No account, save file, installation of JavaScript packages, or deployment is required. The world runs locally. Internet access is needed for multiplayer. PeerJS Cloud introduces the two browsers, and WebRTC carries movement, clock updates, and optional media. The code grants access to the first guest, so share it only with someone you trust. Peer connections may expose network addresses to the other player. The game does not record calls.

If a connection fails, try a fresh code with both tabs open. Some firewalls, VPNs and restricted networks block WebRTC. This project has no dedicated TURN relay or guaranteed signaling service. Try a different network if direct connections fail.

## Development

- `world.js` creates the renderer, shared textures and lights. If the frame rate stays low, the game reduces the drawing resolution and restores it when there is enough headroom.
- `terrain.js` shapes the hills, paths and riverbanks. `stones.js` places the rocks and lighthouse island. `weather.js` uses their outlines to draw foam and ripples.
- `village.js` builds the cottage, bridge and lighthouse.
- `meadow.js` and `woods.js` grow the plants. `garden.js` batches repeated shapes and switches fine details out in the distance. `bees.js` flies bees between pairs of daisy heads.
- `puppets.js` sculpts continuous surfaces for both walkers and animates their skeletons, fur, expressions and accessories.
- `lens.js` softens distant scenery, shades small creases and adds a glow around bright lights.
- `walk.js` moves the walkers, frames the pair and advances the shared sky.
- `together.js` manages the two-player connection and call controls.
- `vendor/` includes Three.js 0.180.0 and PeerJS 1.5.5 with their licenses.

The optional tests use Python Playwright and Chromium. Install the Playwright Python package and its Chromium browser first. Set `CHROMIUM` to override the browser path.

- `python tests/walk.py` checks walking, time sync, bridge traversal and two-way calls using fake media devices and local signaling. It skips drawing the frames.
- `python tests/views.py` renders seven in-game screenshots in `views/` with scripted player positions and checks for WebGL errors.

An unofficial personal fan project. The procedural characters are adapted from a supplied reference. Moomin characters belong to their respective rights holders.
