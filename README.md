# Moomin space

[**Play Moomin space online**](https://moomin-space.orange-sole-6240.chatgpt.site/)

A 3D walk for two. Pick Moominpappa in his top hat or Moominmamma in her pink princess dress. Stroll through the wildflowers, cross the river and follow the coast to the lighthouse. A day lasts 30 minutes. At dusk, the fireflies and lanterns come out.

![Choose a character and enter a room in Moomin space](views/entry.png)

## Enter a room

1. [Open the game](https://moomin-space.orange-sole-6240.chatgpt.site/) on a phone, tablet or computer in a browser with WebGL 2 enabled.
2. Choose **Male** for Moominpappa or **Female** for Moominmamma. Enter your name, leave **Room code** blank and select **Enter room**.
3. Use **Copy invite link** in the top right and send it privately to your partner. Keep your game open.
4. Your partner opens the invitation, which fills in the room code and picks the available character. They enter their name and select **Enter room**.

The public game link opens the lobby. Anyone with the private invite can take the second spot. The room closes when either player leaves.

**Join with camera & mic** starts sharing when your partner connects and the browser has permission. Switch it off before entering to start with both devices off. You can still see and hear your partner if they share. Use headphones for the clearest sense of direction.

While you walk, your partner’s name and video follow their character. Turn to face them and their voice moves toward the center. Walk farther away and it gets quieter. Zooming has no effect on volume. You never see your own video or hear your own microphone in the game.

![The partner's video frame over Moominpappa, with a test card in place of a face](views/day.png)

*The “Hi!” card is a simulated camera feed for this screenshot. In your room, the frame shows your partner’s live video. When their camera is off, only their name and mic status remain.*

[Meet the walkers](views/front.png) · [Rest by the river](views/river.png) · [Cross the bridge](views/bridge.png) · [Visit the cottage](views/cottage.png) · [Walk after dark](views/night.png) · [Follow the moonlit coast](views/coast.png)

## Controls

**On a phone or tablet**, drag the [flower in the lower right](views/mobile.png) in the direction you want to go. Push it toward the rim to run. Lift your thumb to stop. Swipe the scenery with your other thumb to turn the camera, or pinch with two fingers on the scenery to zoom. Tap **…** to see the controls again.

**On a computer**, use WASD to walk, hold left Shift to run, drag to look around and scroll to zoom. The up and down arrow keys walk forward and back, and the left and right arrows turn the camera. Press H to toggle the hints.

| Action | Control |
|---|---|
| Jump ahead 15 minutes | Sun or moon button (host) |
| Toggle your camera or microphone | Camera or mic button |
| Regroup | … → Find my partner |
| Stop sending media | … → Stop sharing camera & mic |
| Leave | … → Leave room or close the tab |

## Connection and privacy

No account, save file or package installation is required. The world runs locally. To play without the hosted site, [download the ZIP](https://github.com/gigagiova/moomin/archive/refs/heads/main.zip) on both computers, extract it and open **index.html**. Use **Copy room code** and paste the code into the second player's entrance form. If your browser restricts local files, run `python3 play.py` or, on Windows, `py play.py` inside the extracted folder. It opens a local address on your own computer. Close the terminal to stop it.

Multiplayer requires internet access. PeerJS Cloud introduces the browsers, and WebRTC carries the names, movement, clock updates and optional media. The code grants access to the first guest, so only share it with someone you trust. Peer connections may expose network addresses to the other player. The game does not record calls.

If you lose the connection, create a fresh room. Some firewalls, VPNs and restricted networks block WebRTC. This project has no dedicated TURN relay or guaranteed signaling service. Try a different network if direct connections fail.

## Development

- `start.js` checks WebGL 2 availability before loading the game. `world.js` creates the renderer, shared textures and lights. If the frame rate stays low, the game reduces the drawing resolution and restores it when there is enough headroom.
- `terrain.js` shapes the hills, paths and riverbanks. `stones.js` places the rocks and lighthouse island. `weather.js` uses their outlines to draw foam and ripples.
- `village.js` builds the cottage, bridge and lighthouse.
- `meadow.js` and `woods.js` grow the plants. `garden.js` batches repeated shapes and switches fine details out in the distance. `bees.js` flies bees between pairs of daisy heads.
- `puppets.js` sculpts continuous surfaces and animates the walkers, their fur, expressions and accessories.
- `lens.js` softens distant scenery, shades small creases and adds a glow around bright lights.
- `input.js` handles keyboard, mouse and multi-touch gestures. `walk.js` moves the walkers, frames the pair and advances the shared sky.
- `together.js` manages the room and the two-player connection.
- `presence.js` anchors the video frame to the partner’s head and positions the voice using Web Audio.
- `art/` contains the entrance artwork rendered from the game models and the daisy.
- `vendor/` includes Three.js 0.180.0, PeerJS 1.5.5 and the Caprasimo and Nunito fonts with their licenses.

The optional tests use Python Playwright and Chromium. Install the Playwright Python package and its Chromium browser first. Set `CHROMIUM` to override the browser path. To test the live invite flow, set `GAME_URL` to the published HTTPS address and `LIVE_SIGNALING=1` to use PeerJS Cloud.

- `python tests/walk.py` checks room entry, walking between touch and desktop players, time sync, bridge traversal, spatial stereo output, permissions and two-way calls using fake media devices and local signaling. It skips drawing the frames.
- `python tests/touch.py` checks portrait and landscape controls with emulated touch input. Set `TOUCH_VIEWS` to an output folder to save screenshots.
- `python tests/views.py` renders the entrance and seven scripted views in `views/` and checks for WebGL errors.

An unofficial personal fan project. The procedural characters are adapted from a supplied reference. Moomin characters belong to their respective rights holders.
